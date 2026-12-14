import { onMounted, onUnmounted, ref } from 'vue';
import {
  getValidatedSettings,
  getValidatedStats,
  settingsStorage,
  statsStorage,
  updateSettings,
} from '@/src/shared/storage';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
  type ExtensionSettings,
  type ExtensionStats,
} from '@/src/shared/types';

export function useSettings() {
  const settings = ref<ExtensionSettings>({ ...DEFAULT_SETTINGS });
  const stats = ref<ExtensionStats>({ ...DEFAULT_STATS });
  const loading = ref(true);

  let unwatchSettings: (() => void) | null = null;
  let unwatchStats: (() => void) | null = null;

  onMounted(async () => {
    try {
      const [loadedSettings, loadedStats] = await Promise.all([
        getValidatedSettings(),
        getValidatedStats(),
      ]);
      settings.value = loadedSettings;
      stats.value = loadedStats;
    } finally {
      loading.value = false;
    }

    unwatchSettings = settingsStorage.watch((next) => {
      if (next) settings.value = next;
    });
    unwatchStats = statsStorage.watch((next) => {
      if (next) stats.value = next;
    });
  });

  onUnmounted(() => {
    unwatchSettings?.();
    unwatchStats?.();
  });

  async function patchSettings(patch: Partial<ExtensionSettings>): Promise<void> {
    settings.value = await updateSettings(patch);
  }

  return {
    settings,
    stats,
    loading,
    patchSettings,
  };
}
