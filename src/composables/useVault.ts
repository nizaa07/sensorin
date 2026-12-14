import { onMounted, onUnmounted, ref } from 'vue';
import {
  changeMasterPassword,
  decryptHistoryEntry,
  encryptHistoryEntry,
  getVaultPublicKeyJwk,
  initializeVault,
  isVaultInitialized,
  unlockVault,
} from '@/src/vault/crypto';
import {
  clearAllRecords,
  deleteRecord,
  listEncryptedRecords,
  resetVault,
  saveEncryptedRecord,
} from '@/src/vault/db';
import { preVaultLogsStorage } from '@/src/shared/storage';
import { VaultSessionManager } from '@/src/vault/session';
import type { DecryptedHistoryEntry } from '@/src/vault/types';

export type VaultStatus = 'loading' | 'uninitialized' | 'locked' | 'unlocked';
export type EntriesState = 'idle' | 'loading' | 'error' | 'ready';

export function useVault(getAutoLockMinutes: () => number) {
  const status = ref<VaultStatus>('loading');
  const entriesState = ref<EntriesState>('idle');
  const entries = ref<DecryptedHistoryEntry[]>([]);
  const errorMessage = ref<string | null>(null);
  const remainingSeconds = ref(0);

  const session = new VaultSessionManager();
  let countdownTimer: ReturnType<typeof setInterval> | null = null;

  function wipeMemoryAndLock(): void {
    entries.value = [];
    entriesState.value = 'idle';
    remainingSeconds.value = 0;
    if (status.value === 'unlocked') {
      status.value = 'locked';
    }
  }

  session.setOnLock(wipeMemoryAndLock);

  async function refreshStatus(): Promise<void> {
    const initialized = await isVaultInitialized();
    if (!initialized) {
      status.value = 'uninitialized';
      return;
    }
    status.value = session.isUnlocked() ? 'unlocked' : 'locked';
  }

  async function loadAndDecryptEntries(): Promise<void> {
    const privateKey = session.getPrivateKey();
    if (!privateKey) return;

    entriesState.value = 'loading';
    errorMessage.value = null;

    try {
      const encrypted = await listEncryptedRecords();
      const decrypted: DecryptedHistoryEntry[] = [];
      for (const rec of encrypted) {
        const payload = await decryptHistoryEntry(privateKey, rec);
        decrypted.push({ id: rec.id, createdAt: rec.createdAt, payload });
      }
      entries.value = decrypted;
      entriesState.value = 'ready';
    } catch (err) {
      entriesState.value = 'error';
      errorMessage.value =
        err instanceof Error
          ? err.message
          : 'Gagal mendekripsi riwayat Vault.';
    }
  }

  async function setupVault(password: string): Promise<void> {
    errorMessage.value = null;
    await initializeVault(password);

    const pendingLogs = await preVaultLogsStorage.getValue();
    if (pendingLogs.length > 0) {
      const publicKeyJwk = await getVaultPublicKeyJwk();
      if (publicKeyJwk) {
        for (const entry of pendingLogs) {
          const encrypted = await encryptHistoryEntry(publicKeyJwk, entry);
          await saveEncryptedRecord(encrypted);
        }
        await preVaultLogsStorage.setValue([]);
      }
    }

    const key = await unlockVault(password);
    session.unlock(key, getAutoLockMinutes());
    remainingSeconds.value = session.getRemainingSeconds();
    status.value = 'unlocked';
    await loadAndDecryptEntries();
  }

  async function unlock(password: string): Promise<void> {
    errorMessage.value = null;
    const key = await unlockVault(password);
    session.unlock(key, getAutoLockMinutes());
    remainingSeconds.value = session.getRemainingSeconds();
    status.value = 'unlocked';
    await loadAndDecryptEntries();
  }

  function lockNow(): void {
    session.lock();
  }

  function touchActivity(): void {
    if (session.isUnlocked()) {
      session.touch();
      remainingSeconds.value = session.getRemainingSeconds();
    }
  }

  async function removeEntry(id: string): Promise<void> {
    touchActivity();
    await deleteRecord(id);
    entries.value = entries.value.filter((e) => e.id !== id);
  }

  async function clearHistory(): Promise<void> {
    touchActivity();
    await clearAllRecords();
    entries.value = [];
  }

  async function resetAllVault(): Promise<void> {
    session.lock();
    await resetVault();
    entries.value = [];
    entriesState.value = 'idle';
    status.value = 'uninitialized';
  }

  async function updateMasterPassword(
    oldPassword: string,
    newPassword: string,
  ): Promise<void> {
    await changeMasterPassword(oldPassword, newPassword);
    if (session.isUnlocked()) {
      const key = await unlockVault(newPassword);
      session.unlock(key, getAutoLockMinutes());
      remainingSeconds.value = session.getRemainingSeconds();
    }
  }

  function handleWindowUnload(): void {
    session.lock();
  }

  onMounted(async () => {
    await refreshStatus();
    countdownTimer = setInterval(() => {
      if (session.isUnlocked()) {
        remainingSeconds.value = session.getRemainingSeconds();
      }
    }, 1000);
    window.addEventListener('beforeunload', handleWindowUnload);
    window.addEventListener('pagehide', handleWindowUnload);
  });

  onUnmounted(() => {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
    window.removeEventListener('beforeunload', handleWindowUnload);
    window.removeEventListener('pagehide', handleWindowUnload);
    session.lock();
  });

  return {
    status,
    entriesState,
    entries,
    errorMessage,
    remainingSeconds,
    refreshStatus,
    loadAndDecryptEntries,
    setupVault,
    unlock,
    lockNow,
    touchActivity,
    removeEntry,
    clearHistory,
    resetAllVault,
    updateMasterPassword,
  };
}
