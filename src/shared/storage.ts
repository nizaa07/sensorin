import { storage } from 'wxt/utils/storage';
import type { DecryptedHistoryPayload } from '@/src/vault/types';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
  ExtensionSettingsSchema,
  ExtensionStatsSchema,
  type ExtensionSettings,
  type ExtensionStats,
} from './types';

export const settingsStorage = storage.defineItem<ExtensionSettings>('local:sensorin_settings', {
  fallback: DEFAULT_SETTINGS,
});

export const statsStorage = storage.defineItem<ExtensionStats>('local:sensorin_stats', {
  fallback: DEFAULT_STATS,
});

/**
 * Stores masked-only audit metadata (zero raw images, zero plaintext secrets)
 * before the user initializes their Master Password, so entries can be migrated
 * into the encrypted Vault upon setup.
 */
export const preVaultLogsStorage = storage.defineItem<DecryptedHistoryPayload[]>(
  'local:sensorin_pre_vault_logs',
  { fallback: [] },
);

export async function getValidatedSettings(): Promise<ExtensionSettings> {
  const raw = await settingsStorage.getValue();
  const parsed = ExtensionSettingsSchema.safeParse(raw);
  if (!parsed.success) {
    return DEFAULT_SETTINGS;
  }
  return parsed.data;
}

export async function updateSettings(
  patch: Partial<ExtensionSettings>,
): Promise<ExtensionSettings> {
  const current = await getValidatedSettings();
  const next = ExtensionSettingsSchema.parse({ ...current, ...patch });
  await settingsStorage.setValue(next);
  return next;
}

export async function getValidatedStats(): Promise<ExtensionStats> {
  const raw = await statsStorage.getValue();
  const parsed = ExtensionStatsSchema.safeParse(raw);
  if (!parsed.success) {
    return DEFAULT_STATS;
  }
  return parsed.data;
}
