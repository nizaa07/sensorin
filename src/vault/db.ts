import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { vaultMetadataStorage } from './crypto';
import type { EncryptedHistoryRecord } from './types';

export const VAULT_DB_NAME = 'sensorin_vault';
export const VAULT_DB_VERSION = 1;
export const HISTORY_STORE = 'history';

interface SensorinVaultDB extends DBSchema {
  history: {
    key: string;
    value: EncryptedHistoryRecord;
    indexes: {
      'by-createdAt': number;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<SensorinVaultDB>> | null = null;

function getDb(): Promise<IDBPDatabase<SensorinVaultDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SensorinVaultDB>(VAULT_DB_NAME, VAULT_DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(HISTORY_STORE)) {
          const store = db.createObjectStore(HISTORY_STORE, { keyPath: 'id' });
          store.createIndex('by-createdAt', 'createdAt');
        }
      },
    });
  }
  return dbPromise;
}

export async function saveEncryptedRecord(
  record: EncryptedHistoryRecord,
): Promise<void> {
  const db = await getDb();
  await db.put(HISTORY_STORE, record);
}

/**
 * Lists all encrypted history records sorted newest-first.
 */
export async function listEncryptedRecords(): Promise<EncryptedHistoryRecord[]> {
  const db = await getDb();
  const tx = db.transaction(HISTORY_STORE, 'readonly');
  const index = tx.store.index('by-createdAt');
  const records: EncryptedHistoryRecord[] = [];

  let cursor = await index.openCursor(null, 'prev');
  while (cursor) {
    records.push(cursor.value);
    cursor = await cursor.continue();
  }

  await tx.done;
  return records;
}

export async function deleteRecord(id: string): Promise<void> {
  const db = await getDb();
  await db.delete(HISTORY_STORE, id);
}

export async function clearAllRecords(): Promise<void> {
  const db = await getDb();
  await db.clear(HISTORY_STORE);
}

/**
 * Automatically prunes oldest entries when total count exceeds maxItems.
 */
export async function enforceRetentionLimit(maxItems: number): Promise<number> {
  const limit = Math.max(1, maxItems);
  const db = await getDb();
  const total = await db.count(HISTORY_STORE);
  if (total <= limit) return 0;

  let toDelete = total - limit;
  let deleted = 0;

  const tx = db.transaction(HISTORY_STORE, 'readwrite');
  const index = tx.store.index('by-createdAt');
  let cursor = await index.openCursor(null, 'next');

  while (cursor && toDelete > 0) {
    await cursor.delete();
    deleted += 1;
    toDelete -= 1;
    cursor = await cursor.continue();
  }

  await tx.done;
  return deleted;
}

/**
 * Destructive recovery flow: wipes all encrypted records in IndexedDB
 * and removes vault key metadata from extension storage.
 */
export async function resetVault(): Promise<void> {
  await clearAllRecords();
  await vaultMetadataStorage.setValue(null);
}
