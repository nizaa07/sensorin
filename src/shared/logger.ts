/**
 * Dev-only safe logger. Never logs in production builds to avoid leaking
 * extracted OCR text, masked/raw secrets, or Base64 image payloads.
 */
const IS_DEV = Boolean(import.meta.env.DEV);

export const logger = {
  info(scope: string, message: string, meta?: Record<string, unknown>): void {
    if (!IS_DEV) return;
    if (meta) {
      console.info(`[Sensorin:${scope}] ${message}`, meta);
    } else {
      console.info(`[Sensorin:${scope}] ${message}`);
    }
  },
  warn(scope: string, message: string, meta?: Record<string, unknown>): void {
    if (!IS_DEV) return;
    if (meta) {
      console.warn(`[Sensorin:${scope}] ${message}`, meta);
    } else {
      console.warn(`[Sensorin:${scope}] ${message}`);
    }
  },
  error(scope: string, message: string, err?: unknown): void {
    if (!IS_DEV) return;
    console.error(`[Sensorin:${scope}] ${message}`, err);
  },
};
