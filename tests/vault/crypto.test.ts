import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InvalidCredentialsError } from '@/src/shared/errors';

const memStore = vi.hoisted(() => new Map<string, unknown>());

vi.mock('wxt/utils/storage', () => ({
  storage: {
    defineItem: <T>(key: string, opts: { fallback: T }) => ({
      async getValue(): Promise<T> {
        return memStore.has(key) ? (memStore.get(key) as T) : opts.fallback;
      },
      async setValue(val: T): Promise<void> {
        memStore.set(key, val);
      },
    }),
  },
}));

import {
  changeMasterPassword,
  decryptHistoryEntry,
  encryptHistoryEntry,
  getVaultPublicKeyJwk,
  initializeVault,
  isVaultInitialized,
  unlockVault,
} from '@/src/vault/crypto';
import type { DecryptedHistoryPayload } from '@/src/vault/types';

const SAMPLE_PAYLOAD: DecryptedHistoryPayload = {
  contentType: 'image',
  rawImageDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB',
  findings: [
    {
      id: 'f-1',
      ruleId: 'id-nik-16',
      category: 'id_pii',
      label: 'Nomor Induk Kependudukan (NIK)',
      severity: 'high',
      maskedValue: '3273********0002',
      confidence: 0.97,
      bbox: { x0: 10, y0: 20, x1: 120, y1: 40 },
    },
  ],
  pageUrl: 'https://example.com/upload',
  hostname: 'example.com',
  actionTaken: 'blocked',
  mode: 'strict',
  detectedAt: 1700000000000,
};

describe('Zero-Knowledge Vault Crypto', () => {
  beforeEach(() => {
    memStore.clear();
  });

  it('initializes, encrypts while locked, unlocks, and decrypts round-trip', async () => {
    expect(await isVaultInitialized()).toBe(false);

    const meta = await initializeVault('SandiRahasia123!');
    expect(meta.version).toBe(1);
    expect(meta.kdfIterations).toBe(600_000);
    expect(await isVaultInitialized()).toBe(true);

    const pubJwk = await getVaultPublicKeyJwk();
    expect(pubJwk).not.toBeNull();

    const encrypted = await encryptHistoryEntry(pubJwk!, SAMPLE_PAYLOAD);
    expect(encrypted.ciphertext).not.toContain('3273');
    expect(encrypted.ciphertext).not.toContain('example.com');
    expect(encrypted.ciphertext).not.toContain('data:image/png');

    const privateKey = await unlockVault('SandiRahasia123!');
    const decrypted = await decryptHistoryEntry(privateKey, encrypted);
    expect(decrypted).toEqual(SAMPLE_PAYLOAD);
  });

  it('rejects wrong password with InvalidCredentialsError', async () => {
    await initializeVault('SandiBenar99');
    await expect(unlockVault('SandiSalah00')).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );
  });

  it('changes Master Password while keeping previously encrypted records readable', async () => {
    await initializeVault('OldPassword123');
    const pubJwk = await getVaultPublicKeyJwk();
    const recordBeforeChange = await encryptHistoryEntry(pubJwk!, SAMPLE_PAYLOAD);

    await changeMasterPassword('OldPassword123', 'NewPassword456');

    await expect(unlockVault('OldPassword123')).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );

    const newPrivateKey = await unlockVault('NewPassword456');
    const decrypted = await decryptHistoryEntry(newPrivateKey, recordBeforeChange);
    expect(decrypted).toEqual(SAMPLE_PAYLOAD);
  });
});
