import { computed, onMounted, ref } from 'vue';
import type { ExtensionSettings } from '@/src/shared/types';

export function useCurrentTab(
  settingsRef: { value: ExtensionSettings },
  patchSettings: (patch: Partial<ExtensionSettings>) => Promise<void>,
) {
  const currentHostname = ref<string | null>(null);
  const tabLoading = ref(true);

  onMounted(async () => {
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const activeUrl = tabs[0]?.url;
      if (activeUrl) {
        const parsed = new URL(activeUrl);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          currentHostname.value = parsed.hostname.toLowerCase();
        }
      }
    } catch {
      currentHostname.value = null;
    } finally {
      tabLoading.value = false;
    }
  });

  const isWhitelisted = computed(() => {
    const host = currentHostname.value;
    if (!host) return false;
    return settingsRef.value.whitelistedDomains.some(
      (d) => d.trim().toLowerCase() === host,
    );
  });

  async function toggleWhitelist(): Promise<void> {
    const host = currentHostname.value;
    if (!host) return;

    const existing = settingsRef.value.whitelistedDomains.map((d) =>
      d.trim().toLowerCase(),
    );
    const next = existing.includes(host)
      ? existing.filter((d) => d !== host)
      : [...existing, host];

    await patchSettings({ whitelistedDomains: next });
  }

  return {
    currentHostname,
    tabLoading,
    isWhitelisted,
    toggleWhitelist,
  };
}
