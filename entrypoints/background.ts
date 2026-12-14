import { OffscreenInitError } from '@/src/shared/errors';
import { logger } from '@/src/shared/logger';
import {
  BridgeRequestSchema,
  BridgeResponseSchema,
  OFFSCREEN_MESSAGE_TARGET,
  PORT_CONTENT_TO_BG,
  type BridgeRequest,
  type BridgeResponse,
  type RecordEnforcementPayload,
} from '@/src/shared/messaging';
import {
  getValidatedSettings,
  getValidatedStats,
  preVaultLogsStorage,
  statsStorage,
} from '@/src/shared/storage';
import {
  encryptHistoryEntry,
  getVaultPublicKeyJwk,
} from '@/src/vault/crypto';
import { enforceRetentionLimit, saveEncryptedRecord } from '@/src/vault/db';

const OFFSCREEN_DOCUMENT_PATH = '/offscreen.html';
let creatingOffscreenPromise: Promise<void> | null = null;

/**
 * Ensures the MV3 Offscreen Document is created idempotently.
 * Uses a singleton promise lock to prevent concurrent creation races.
 */
export async function ensureOffscreenDocument(): Promise<void> {
  const offscreenUrl = chrome.runtime.getURL(OFFSCREEN_DOCUMENT_PATH);
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    documentUrls: [offscreenUrl],
  });

  if (existingContexts.length > 0) {
    return;
  }

  if (creatingOffscreenPromise) {
    await creatingOffscreenPromise;
    return;
  }

  creatingOffscreenPromise = (async () => {
    try {
      await chrome.offscreen.createDocument({
        url: OFFSCREEN_DOCUMENT_PATH,
        reasons: [
          chrome.offscreen.Reason.DOM_PARSER,
          chrome.offscreen.Reason.BLOBS,
        ],
        justification:
          'Menjalankan OCR, pemindaian QR/barcode, dan preprocessing gambar secara lokal tanpa akses jaringan.',
      });
      logger.info('Background', 'Offscreen Document berhasil dibuat.');
    } catch (error) {
      throw new OffscreenInitError(
        'Gagal membuat Offscreen Document untuk pemindaian lokal.',
        { cause: error },
      );
    } finally {
      creatingOffscreenPromise = null;
    }
  })();

  await creatingOffscreenPromise;
}

async function forwardToOffscreen(request: BridgeRequest): Promise<BridgeResponse> {
  await ensureOffscreenDocument();

  let enrichedRequest = request;
  if (request.action === 'SCAN_IMAGE') {
    const settings = await getValidatedSettings();
    enrichedRequest = {
      ...request,
      payload: {
        ...request.payload,
        enabledCategories:
          request.payload.enabledCategories ?? settings.enabledCategories,
        detectSelfieKtp:
          request.payload.detectSelfieKtp ?? settings.detectSelfieKtp,
      },
    };
  }

  const forwardedPayload: BridgeRequest = {
    ...enrichedRequest,
    target: OFFSCREEN_MESSAGE_TARGET,
  };

  const rawResponse: unknown = await chrome.runtime.sendMessage(forwardedPayload);
  const parsed = BridgeResponseSchema.safeParse(rawResponse);

  if (!parsed.success) {
    return {
      requestId: request.requestId,
      ok: false,
      action: request.action,
      errorCode: 'INVALID_OFFSCREEN_RESPONSE',
      errorMessage: 'Respons dari Offscreen Document tidak sesuai skema.',
    };
  }

  return parsed.data;
}

async function handleRecordEnforcement(
  payload: RecordEnforcementPayload,
): Promise<void> {
  const stats = await getValidatedStats();
  const next = { ...stats };
  if (payload.actionTaken === 'blocked') next.totalBlocked += 1;
  else if (payload.actionTaken === 'redacted') next.totalRedacted += 1;
  else if (payload.actionTaken === 'bypassed') next.totalBypassed += 1;
  else if (payload.actionTaken === 'notified') next.totalNotified += 1;

  await statsStorage.setValue(next);

  // Zero-Knowledge Vault: encrypt raw image + findings while locked if initialized
  const publicKeyJwk = await getVaultPublicKeyJwk();
  if (publicKeyJwk) {
    const [encryptedRecord, settings] = await Promise.all([
      encryptHistoryEntry(publicKeyJwk, payload),
      getValidatedSettings(),
    ]);
    await saveEncryptedRecord(encryptedRecord);
    await enforceRetentionLimit(settings.historyRetentionLimit);
  } else {
    // Store masked-only metadata (no raw image, no plaintext secret) until Vault setup
    const existing = await preVaultLogsStorage.getValue();
    const sanitized = {
      contentType: payload.contentType,
      findings: payload.findings,
      pageUrl: `https://${payload.hostname}`,
      hostname: payload.hostname,
      actionTaken: payload.actionTaken,
      mode: payload.mode,
      detectedAt: payload.detectedAt,
    };
    const nextLogs = [sanitized, ...existing].slice(0, 50);
    await preVaultLogsStorage.setValue(nextLogs);
  }

  if (payload.actionTaken === 'notified') {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icon/128.png'),
      title: 'Sensorin — Data Sensitif Terdeteksi',
      message: `Ditemukan ${payload.findings.length} temuan sensitif pada gambar di ${payload.hostname}.`,
    });
  }
}

export default defineBackground(() => {
  logger.info('Background', 'Service Worker Sensorin aktif.');

  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== PORT_CONTENT_TO_BG) {
      return;
    }

    port.onMessage.addListener((rawMessage: unknown) => {
      const parsed = BridgeRequestSchema.safeParse(rawMessage);
      if (!parsed.success) {
        const requestId =
          typeof (rawMessage as Record<string, unknown> | null)?.requestId === 'string'
            ? ((rawMessage as Record<string, unknown>).requestId as string)
            : 'unknown';

        const errorResponse: BridgeResponse = {
          requestId,
          ok: false,
          action: 'PING_SCAN',
          errorCode: 'VALIDATION_ERROR',
          errorMessage: 'Format permintaan tidak valid.',
        };
        port.postMessage(errorResponse);
        return;
      }

      const request = parsed.data;

      if (request.action === 'RECORD_ENFORCEMENT') {
        void handleRecordEnforcement(request.payload)
          .then(() => {
            port.postMessage({
              requestId: request.requestId,
              ok: true,
              action: 'RECORD_ENFORCEMENT',
              data: { recorded: true },
            } satisfies BridgeResponse);
          })
          .catch((error: unknown) => {
            port.postMessage({
              requestId: request.requestId,
              ok: false,
              action: 'RECORD_ENFORCEMENT',
              errorCode: 'RECORD_ERROR',
              errorMessage:
                error instanceof Error ? error.message : 'Gagal mencatat aksi.',
            } satisfies BridgeResponse);
          });
        return;
      }

      void forwardToOffscreen(request)
        .then((response) => {
          port.postMessage(response);
        })
        .catch((error: unknown) => {
          const message =
            error instanceof Error
              ? error.message
              : 'Terjadi kesalahan saat meneruskan pemindaian.';
          const errorResponse: BridgeResponse = {
            requestId: request.requestId,
            ok: false,
            action: request.action,
            errorCode: 'BRIDGE_FORWARD_ERROR',
            errorMessage: message,
          };
          port.postMessage(errorResponse);
        });
    });
  });
});
