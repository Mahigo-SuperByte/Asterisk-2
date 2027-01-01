import type { AsterArchive, StoredOsFile, UserRecord } from '../types/os';

const DB_NAME = 'asterisk2-citrus-db';
const DB_VERSION = 2;
const STORE_PROFILE = 'profiles';
const STORE_ASTERS = 'asters';
const STORE_META = 'meta';
const STORE_FILES = 'files';

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_PROFILE)) {
          db.createObjectStore(STORE_PROFILE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_ASTERS)) {
          db.createObjectStore(STORE_ASTERS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORE_FILES)) {
          db.createObjectStore(STORE_FILES, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveUserToIndexedDb(user: UserRecord): Promise<boolean> {
  const db = await openDatabase();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction([STORE_PROFILE, STORE_ASTERS, STORE_META], 'readwrite');
      tx.objectStore(STORE_PROFILE).put(user);
      tx.objectStore(STORE_META).put({ key: 'lastUserId', value: user.id, savedAt: Date.now() });
      const asterStore = tx.objectStore(STORE_ASTERS);
      for (const ast of user.installedAsters) {
        asterStore.put({ id: `${user.id}:${ast.metadata.id}`, userId: user.id, archive: ast });
      }
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function loadLastUserFromIndexedDb(): Promise<UserRecord | null> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction([STORE_PROFILE, STORE_META], 'readonly');
      const metaReq = tx.objectStore(STORE_META).get('lastUserId');
      metaReq.onsuccess = () => {
        const lastId = metaReq.result?.value;
        if (!lastId) {
          resolve(null);
          return;
        }
        const profileReq = tx.objectStore(STORE_PROFILE).get(lastId);
        profileReq.onsuccess = () => resolve((profileReq.result as UserRecord) ?? null);
        profileReq.onerror = () => resolve(null);
      };
      metaReq.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadSavedAccountsFromIndexedDb(): Promise<UserRecord[]> {
  const db = await openDatabase();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_PROFILE, 'readonly');
      const req = tx.objectStore(STORE_PROFILE).getAll();
      req.onsuccess = () => resolve((req.result as UserRecord[]) ?? []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function saveAsterArchiveToIndexedDb(
  userId: string,
  archive: AsterArchive,
): Promise<boolean> {
  const db = await openDatabase();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_ASTERS, 'readwrite');
      tx.objectStore(STORE_ASTERS).put({
        id: `${userId}:${archive.metadata.id}`,
        userId,
        archive,
      });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function clearLastUserFromIndexedDb(): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).delete('lastUserId');
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function saveOsFileToIndexedDb(file: StoredOsFile): Promise<boolean> {
  const db = await openDatabase();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_FILES, 'readwrite');
      tx.objectStore(STORE_FILES).put(file);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function loadOsFilesFromIndexedDb(userId: string): Promise<StoredOsFile[]> {
  const db = await openDatabase();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_FILES, 'readonly');
      const req = tx.objectStore(STORE_FILES).getAll();
      req.onsuccess = () => {
        const all = (req.result as StoredOsFile[]) ?? [];
        resolve(all.filter((item) => item.userId === userId));
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function deleteOsFileFromIndexedDb(fileId: string): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_FILES, 'readwrite');
      tx.objectStore(STORE_FILES).delete(fileId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearOsFilesForUserFromIndexedDb(userId: string): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_FILES, 'readwrite');
      const store = tx.objectStore(STORE_FILES);
      const req = store.getAll();
      req.onsuccess = () => {
        const all = (req.result as StoredOsFile[]) ?? [];
        for (const item of all) {
          if (item.userId === userId) store.delete(item.id);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

