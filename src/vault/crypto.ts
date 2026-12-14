import { storage } from 'wxt/utils/storage';
import { InvalidCredentialsError, ValidationError } from '@/src/shared/errors';
import {
  DecryptedHistoryPayloadSchema,
  type DecryptedHistoryPayload,
  type EncryptedHistoryRecord,
  VaultMetadataSchema,
  type VaultMetadata,
} from './types';

export const PBKDF2_ITERATIONS = 600_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

export const vaultMetadataStorage = storage.defineItem<VaultMetadata | null>(
  'local:sensorin_vault_meta',
  { fallback: null },
);

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveWrappingKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
  usages: KeyUsage[],
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    usages,
  );
}

async function getValidatedMetadata(): Promise<VaultMetadata | null> {
  const raw = await vaultMetadataStorage.getValue();
  if (!raw) return null;
  const parsed = VaultMetadataSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export async function isVaultInitialized(): Promise<boolean> {
  return (await getValidatedMetadata()) !== null;
}

export async function getVaultPublicKeyJwk(): Promise<JsonWebKey | null> {
  const meta = await getValidatedMetadata();
  return meta ? (meta.publicKeyJwk as JsonWebKey) : null;
}

/**
 * Initializes the Zero-Knowledge Vault with a user Master Password/PIN:
 * - Generates RSA-OAEP 2048-bit keypair
 * - Wraps PKCS8 privateKey using PBKDF2 (600k iterations) + AES-GCM 256-bit
 * - Never persists plaintext password or plaintext privateKey
 */
export async function initializeVault(password: string): Promise<VaultMetadata> {
  if (password.length < 4) {
    throw new ValidationError('Master Password atau PIN minimal 4 karakter.');
  }

  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['encrypt', 'decrypt'],
  );

  const publicKeyJwk = (await crypto.subtle.exportKey(
    'jwk',
    keyPair.publicKey,
  )) as Record<string, unknown>;

  const pkcs8PrivateKey = await crypto.subtle.exportKey(
    'pkcs8',
    keyPair.privateKey,
  );

  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));

  const wrappingKey = await deriveWrappingKey(
    password,
    salt,
    PBKDF2_ITERATIONS,
    ['encrypt'],
  );

  const encryptedPrivateBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    wrappingKey,
    pkcs8PrivateKey,
  );

  const metadata: VaultMetadata = {
    version: 1,
    kdfIterations: PBKDF2_ITERATIONS,
    publicKeyJwk,
    encryptedPrivateKey: toBase64(new Uint8Array(encryptedPrivateBuf)),
    salt: toBase64(salt),
    iv: toBase64(iv),
  };

  await vaultMetadataStorage.setValue(metadata);
  return metadata;
}

/**
 * Encrypts a history payload while the Vault is locked using hybrid encryption:
 * - Ephemeral AES-GCM 256-bit key + fresh 12-byte IV per entry
 * - Wraps the ephemeral AES key using RSA-OAEP publicKey
 */
export async function encryptHistoryEntry(
  publicKeyJwk: JsonWebKey,
  payload: DecryptedHistoryPayload,
): Promise<EncryptedHistoryRecord> {
  const validated = DecryptedHistoryPayloadSchema.parse(payload);

  const rsaPublicKey = await crypto.subtle.importKey(
    'jwk',
    publicKeyJwk,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt'],
  );

  const aesKey = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt'],
  );

  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const plaintextBytes = new TextEncoder().encode(JSON.stringify(validated));

  const ciphertextBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    plaintextBytes,
  );

  const rawAesKey = await crypto.subtle.exportKey('raw', aesKey);
  const encryptedAesKeyBuf = await crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    rsaPublicKey,
    rawAesKey,
  );

  return {
    id: crypto.randomUUID(),
    createdAt: validated.detectedAt,
    version: 1,
    encryptedKey: toBase64(new Uint8Array(encryptedAesKeyBuf)),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(ciphertextBuf)),
  };
}

/**
 * Unlocks the Vault by deriving the wrapping key and decrypting the RSA privateKey.
 * Throws InvalidCredentialsError on wrong password.
 */
export async function unlockVault(
  password: string,
  metaOverride?: VaultMetadata,
): Promise<CryptoKey> {
  const meta = metaOverride ?? (await getValidatedMetadata());
  if (!meta) {
    throw new ValidationError('Vault belum diinisialisasi.');
  }

  const salt = fromBase64(meta.salt);
  const iv = fromBase64(meta.iv);
  const encryptedPrivate = fromBase64(meta.encryptedPrivateKey);

  const wrappingKey = await deriveWrappingKey(
    password,
    salt,
    meta.kdfIterations,
    ['decrypt'],
  );

  let pkcs8Buf: ArrayBuffer;
  try {
    pkcs8Buf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      wrappingKey,
      encryptedPrivate,
    );
  } catch {
    // Light UX delay to slow local brute-force attempts
    await new Promise((r) => setTimeout(r, 300));
    throw new InvalidCredentialsError();
  }

  return crypto.subtle.importKey(
    'pkcs8',
    pkcs8Buf,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    true,
    ['decrypt'],
  );
}

/**
 * Decrypts a single EncryptedHistoryRecord using the unlocked RSA privateKey.
 */
export async function decryptHistoryEntry(
  privateKey: CryptoKey,
  record: EncryptedHistoryRecord,
): Promise<DecryptedHistoryPayload> {
  const encryptedAesKey = fromBase64(record.encryptedKey);
  const iv = fromBase64(record.iv);
  const ciphertext = fromBase64(record.ciphertext);

  const rawAesKeyBuf = await crypto.subtle.decrypt(
    { name: 'RSA-OAEP' },
    privateKey,
    encryptedAesKey,
  );

  const aesKey = await crypto.subtle.importKey(
    'raw',
    rawAesKeyBuf,
    { name: 'AES-GCM' },
    false,
    ['decrypt'],
  );

  const plaintextBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    ciphertext,
  );

  const jsonStr = new TextDecoder().decode(plaintextBuf);
  return DecryptedHistoryPayloadSchema.parse(JSON.parse(jsonStr));
}

/**
 * Re-wraps the RSA privateKey under a new Master Password without
 * invalidating any existing encrypted history entries in IndexedDB.
 */
export async function changeMasterPassword(
  oldPassword: string,
  newPassword: string,
): Promise<VaultMetadata> {
  if (newPassword.length < 4) {
    throw new ValidationError('Master Password baru minimal 4 karakter.');
  }

  const meta = await getValidatedMetadata();
  if (!meta) {
    throw new ValidationError('Vault belum diinisialisasi.');
  }

  const privateKey = await unlockVault(oldPassword, meta);
  const pkcs8PrivateKey = await crypto.subtle.exportKey('pkcs8', privateKey);

  const newSalt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const newIv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const newWrappingKey = await deriveWrappingKey(
    newPassword,
    newSalt,
    PBKDF2_ITERATIONS,
    ['encrypt'],
  );

  const newEncryptedPrivateBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: newIv },
    newWrappingKey,
    pkcs8PrivateKey,
  );

  const updated: VaultMetadata = {
    ...meta,
    kdfIterations: PBKDF2_ITERATIONS,
    encryptedPrivateKey: toBase64(new Uint8Array(newEncryptedPrivateBuf)),
    salt: toBase64(newSalt),
    iv: toBase64(newIv),
  };

  await vaultMetadataStorage.setValue(updated);
  return updated;
}
