import { z } from 'zod';
import { MessagingTimeoutError, ValidationError } from './errors';
import {
  DetectionFindingSchema,
  EnabledCategoriesSchema,
  EnforcementActionSchema,
  EnforcementModeSchema,
  ScanResultSchema,
  type ScanResult,
} from './types';

export const PORT_CONTENT_TO_BG = 'sensorin-content-bridge';
export const OFFSCREEN_MESSAGE_TARGET = 'sensorin-offscreen';

export const PingPayloadSchema = z.object({
  source: z.string().min(1),
  sentAt: z.number(),
});
export type PingPayload = z.infer<typeof PingPayloadSchema>;

export const PingResultSchema = z.object({
  ok: z.literal(true),
  responder: z.literal('offscreen'),
  echoSource: z.string(),
  roundTripTimestamp: z.number(),
  offscreenReady: z.boolean(),
});
export type PingResult = z.infer<typeof PingResultSchema>;

export const ScanImagePayloadSchema = z.object({
  imageDataUrl: z.string().startsWith('data:image/'),
  fileName: z.string().min(1),
  mimeType: z.string().min(1),
  enabledCategories: EnabledCategoriesSchema.optional(),
  detectSelfieKtp: z.boolean().optional(),
});
export type ScanImagePayload = z.infer<typeof ScanImagePayloadSchema>;

export const RecordEnforcementPayloadSchema = z.object({
  contentType: z.enum(['image', 'text']).default('image'),
  rawImageDataUrl: z.string().startsWith('data:image/').optional(),
  redactedTextPreview: z.string().optional(),
  findings: z.array(DetectionFindingSchema),
  pageUrl: z.string(),
  hostname: z.string(),
  actionTaken: EnforcementActionSchema,
  mode: EnforcementModeSchema,
  detectedAt: z.number(),
});
export type RecordEnforcementPayload = z.infer<typeof RecordEnforcementPayloadSchema>;

export const RecordAckSchema = z.object({
  recorded: z.literal(true),
});

export const BridgeRequestSchema = z.discriminatedUnion('action', [
  z.object({
    requestId: z.string().min(1),
    target: z.literal(OFFSCREEN_MESSAGE_TARGET).optional(),
    action: z.literal('PING_SCAN'),
    payload: PingPayloadSchema,
  }),
  z.object({
    requestId: z.string().min(1),
    target: z.literal(OFFSCREEN_MESSAGE_TARGET).optional(),
    action: z.literal('SCAN_IMAGE'),
    payload: ScanImagePayloadSchema,
  }),
  z.object({
    requestId: z.string().min(1),
    target: z.literal(OFFSCREEN_MESSAGE_TARGET).optional(),
    action: z.literal('RECORD_ENFORCEMENT'),
    payload: RecordEnforcementPayloadSchema,
  }),
]);
export type BridgeRequest = z.infer<typeof BridgeRequestSchema>;

export const BridgeResponseSchema = z.discriminatedUnion('ok', [
  z.object({
    requestId: z.string().min(1),
    ok: z.literal(true),
    action: z.enum(['PING_SCAN', 'SCAN_IMAGE', 'RECORD_ENFORCEMENT']),
    data: z.union([PingResultSchema, ScanResultSchema, RecordAckSchema]),
  }),
  z.object({
    requestId: z.string().min(1),
    ok: z.literal(false),
    action: z.enum(['PING_SCAN', 'SCAN_IMAGE', 'RECORD_ENFORCEMENT']),
    errorCode: z.string(),
    errorMessage: z.string(),
  }),
]);
export type BridgeResponse = z.infer<typeof BridgeResponseSchema>;

const DEFAULT_REQUEST_TIMEOUT_MS = 45_000;

interface PendingRequest {
  resolve: (response: BridgeResponse) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

/**
 * Typed long-lived Port client for Content Script -> Background -> Offscreen communication.
 * Supports large Base64 Data URLs without hitting chrome.runtime.sendMessage constraints.
 */
export class SensorinPortClient {
  private port: chrome.runtime.Port | null = null;
  private readonly pending = new Map<string, PendingRequest>();

  private ensurePort(): chrome.runtime.Port {
    if (this.port) return this.port;

    const port = chrome.runtime.connect({ name: PORT_CONTENT_TO_BG });
    port.onMessage.addListener((raw: unknown) => {
      const parsed = BridgeResponseSchema.safeParse(raw);
      if (!parsed.success) return;

      const entry = this.pending.get(parsed.data.requestId);
      if (!entry) return;

      clearTimeout(entry.timer);
      this.pending.delete(parsed.data.requestId);
      entry.resolve(parsed.data);
    });

    port.onDisconnect.addListener(() => {
      this.port = null;
      for (const [requestId, entry] of this.pending.entries()) {
        clearTimeout(entry.timer);
        this.pending.delete(requestId);
        entry.reject(
          new MessagingTimeoutError('Koneksi ke layanan pemindaian Sensorin terputus.'),
        );
      }
    });

    this.port = port;
    return port;
  }

  public async ping(source = 'content-script'): Promise<PingResult> {
    const requestId = crypto.randomUUID();
    const res = await this.sendRequest({
      requestId,
      action: 'PING_SCAN',
      payload: {
        source,
        sentAt: Date.now(),
      },
    });
    if (!res.ok) {
      throw new ValidationError(res.errorMessage);
    }
    return PingResultSchema.parse(res.data);
  }

  public async scanImage(payload: ScanImagePayload): Promise<ScanResult> {
    const requestId = crypto.randomUUID();
    const res = await this.sendRequest({
      requestId,
      action: 'SCAN_IMAGE',
      payload,
    });
    if (!res.ok) {
      throw new ValidationError(res.errorMessage);
    }
    return ScanResultSchema.parse(res.data);
  }

  public async recordEnforcement(payload: RecordEnforcementPayload): Promise<void> {
    const requestId = crypto.randomUUID();
    await this.sendRequest({
      requestId,
      action: 'RECORD_ENFORCEMENT',
      payload,
    });
  }

  private sendRequest(
    request: BridgeRequest,
    timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
  ): Promise<BridgeResponse> {
    const port = this.ensurePort();

    return new Promise<BridgeResponse>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(request.requestId);
        reject(new MessagingTimeoutError());
      }, timeoutMs);

      this.pending.set(request.requestId, { resolve, reject, timer });
      port.postMessage(request);
    });
  }

  public disconnect(): void {
    if (this.port) {
      this.port.disconnect();
      this.port = null;
    }
  }
}
