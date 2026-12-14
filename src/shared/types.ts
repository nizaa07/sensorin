import { z } from 'zod';

export const EnforcementModeSchema = z.enum(['strict', 'middle', 'low']);
export type EnforcementMode = z.infer<typeof EnforcementModeSchema>;

export const DetectionCategorySchema = z.enum([
  'id_pii',
  'financial',
  'credential',
  'qr_code',
  'custom',
]);
export type DetectionCategory = z.infer<typeof DetectionCategorySchema>;

export const SeveritySchema = z.enum(['high', 'medium', 'low']);
export type Severity = z.infer<typeof SeveritySchema>;

export const BoundingBoxSchema = z.object({
  x0: z.number(),
  y0: z.number(),
  x1: z.number(),
  y1: z.number(),
});
export type BoundingBox = z.infer<typeof BoundingBoxSchema>;

export const FaceBoxSchema = BoundingBoxSchema.extend({
  confidence: z.number().min(0).max(1),
});
export type FaceBox = z.infer<typeof FaceBoxSchema>;

export const DetectionFindingSchema = z.object({
  id: z.string().min(1),
  ruleId: z.string().min(1),
  category: DetectionCategorySchema,
  label: z.string().min(1),
  severity: SeveritySchema,
  maskedValue: z.string(),
  confidence: z.number().min(0).max(1),
  bbox: BoundingBoxSchema.optional(),
  startIndex: z.number().int().nonnegative().optional(),
  endIndex: z.number().int().nonnegative().optional(),
});
export type DetectionFinding = z.infer<typeof DetectionFindingSchema>;

export const ImageDimensionsSchema = z.object({
  width: z.number().int().nonnegative(),
  height: z.number().int().nonnegative(),
});
export type ImageDimensions = z.infer<typeof ImageDimensionsSchema>;

export const ScanResultSchema = z.object({
  hasSensitiveData: z.boolean(),
  findings: z.array(DetectionFindingSchema),
  scanDurationMs: z.number().nonnegative(),
  imageDimensions: ImageDimensionsSchema,
  faces: z.array(FaceBoxSchema).optional(),
  detectedOrientation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
});
export type ScanResult = z.infer<typeof ScanResultSchema>;

export const EnabledCategoriesSchema = z.object({
  id_pii: z.boolean(),
  financial: z.boolean(),
  credential: z.boolean(),
  qr_code: z.boolean(),
  custom: z.boolean(),
});
export type EnabledCategories = z.infer<typeof EnabledCategoriesSchema>;

export const ExtensionSettingsSchema = z.object({
  enabled: z.boolean(),
  mode: EnforcementModeSchema,
  strictAllowAutoBlur: z.boolean(),
  scanTextPaste: z.boolean().default(true),
  detectSelfieKtp: z.boolean().default(true),
  autoBlurFaces: z.boolean().default(true),
  enabledCategories: EnabledCategoriesSchema,
  whitelistedDomains: z.array(z.string()),
  historyRetentionLimit: z.number().int().min(1).max(500),
  vaultAutoLockMinutes: z.number().int().min(1).max(120),
});
export type ExtensionSettings = z.infer<typeof ExtensionSettingsSchema>;

export const DEFAULT_SETTINGS: ExtensionSettings = {
  enabled: true,
  mode: 'middle',
  strictAllowAutoBlur: false,
  scanTextPaste: true,
  detectSelfieKtp: true,
  autoBlurFaces: true,
  enabledCategories: {
    id_pii: true,
    financial: true,
    credential: true,
    qr_code: true,
    custom: true,
  },
  whitelistedDomains: [],
  historyRetentionLimit: 50,
  vaultAutoLockMinutes: 5,
};

export const EnforcementActionSchema = z.enum([
  'blocked',
  'redacted',
  'bypassed',
  'notified',
]);
export type EnforcementAction = z.infer<typeof EnforcementActionSchema>;

export const ExtensionStatsSchema = z.object({
  totalBlocked: z.number().int().nonnegative(),
  totalRedacted: z.number().int().nonnegative(),
  totalBypassed: z.number().int().nonnegative(),
  totalNotified: z.number().int().nonnegative(),
});
export type ExtensionStats = z.infer<typeof ExtensionStatsSchema>;

export const DEFAULT_STATS: ExtensionStats = {
  totalBlocked: 0,
  totalRedacted: 0,
  totalBypassed: 0,
  totalNotified: 0,
};
