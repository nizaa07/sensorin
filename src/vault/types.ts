import { z } from 'zod';
import {
  DetectionFindingSchema,
  EnforcementActionSchema,
  EnforcementModeSchema,
} from '@/src/shared/types';

export const VaultMetadataSchema = z.object({
  version: z.literal(1),
  kdfIterations: z.number().int().positive(),
  publicKeyJwk: z.record(z.string(), z.unknown()),
  encryptedPrivateKey: z.string().min(1),
  salt: z.string().min(1),
  iv: z.string().min(1),
});
export type VaultMetadata = z.infer<typeof VaultMetadataSchema>;

export const DecryptedHistoryPayloadSchema = z.object({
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
export type DecryptedHistoryPayload = z.infer<typeof DecryptedHistoryPayloadSchema>;

export const EncryptedHistoryRecordSchema = z.object({
  id: z.string().min(1),
  createdAt: z.number(),
  version: z.literal(1),
  encryptedKey: z.string().min(1),
  iv: z.string().min(1),
  ciphertext: z.string().min(1),
});
export type EncryptedHistoryRecord = z.infer<typeof EncryptedHistoryRecordSchema>;

export interface DecryptedHistoryEntry {
  readonly id: string;
  readonly createdAt: number;
  readonly payload: DecryptedHistoryPayload;
}
