import type { FsNode } from './types';

/**
 * Camada IndexedDB do Fênix Gamer OS.
 * Bancos:
 *  - kv: estado persistido do sistema (preferências, atalhos, janelas, biblioteca)
 *  - fs: sistema de arquivos virtual (metadados + Blob dos arquivos)
 * Se IndexedDB estiver indisponível (ex.: navegação privada restrita), cai para memória
 * e o app avisa nas Configurações.
 */

const DB_NAME = 'fenix-os';
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase | null> | null = null;
let memoryMode = false;
const memoryKv = new Map<string, unknown>();
const memoryFs = new Map<string, FsNode>();

export function isMemoryMode(): boolean {
  return memoryMode;
}

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      memoryMode = true;
      resolve(null);
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      memoryMode = true;
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('fs')) db.createObjectStore('fs', { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      memoryMode = true;
      resolve(null);
    };
    request.onblocked = () => {
      memoryMode = true;
      resolve(null);
    };
  });
  return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function kvGet<T = unknown>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) return (memoryKv.get(key) as T | undefined) ?? null;
  try {
    const tx = db.transaction('kv', 'readonly');
    const result = await requestToPromise(tx.objectStore('kv').get(key));
    return (result as T) ?? null;
  } catch {
    return null;
  }
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  if (!db) {
    memoryKv.set(key, value);
    return;
  }
  try {
    const tx = db.transaction('kv', 'readwrite');
    tx.objectStore('kv').put(value, key);
    await txDone(tx);
  } catch (err) {
    console.warn('[fenix] kvSet falhou', err);
  }
}

export async function kvDel(key: string): Promise<void> {
  const db = await openDb();
  if (!db) {
    memoryKv.delete(key);
    return;
  }
  try {
    const tx = db.transaction('kv', 'readwrite');
    tx.objectStore('kv').delete(key);
    await txDone(tx);
  } catch {
    /* ignora */
  }
}

export async function fsLoadAll(): Promise<FsNode[]> {
  const db = await openDb();
  if (!db) return Array.from(memoryFs.values());
  try {
    const tx = db.transaction('fs', 'readonly');
    return (await requestToPromise(tx.objectStore('fs').getAll())) as FsNode[];
  } catch {
    return [];
  }
}

export async function fsPut(node: FsNode): Promise<void> {
  const db = await openDb();
  if (!db) {
    memoryFs.set(node.id, node);
    return;
  }
  try {
    const tx = db.transaction('fs', 'readwrite');
    tx.objectStore('fs').put(node);
    await txDone(tx);
  } catch (err) {
    console.warn('[fenix] fsPut falhou', err);
  }
}

export async function fsDeleteRecord(id: string): Promise<void> {
  const db = await openDb();
  if (!db) {
    memoryFs.delete(id);
    return;
  }
  try {
    const tx = db.transaction('fs', 'readwrite');
    tx.objectStore('fs').delete(id);
    await txDone(tx);
  } catch {
    /* ignora */
  }
}

export async function fsClearAll(): Promise<void> {
  const db = await openDb();
  if (!db) {
    memoryFs.clear();
    return;
  }
  try {
    const tx = db.transaction('fs', 'readwrite');
    tx.objectStore('fs').clear();
    await txDone(tx);
  } catch {
    /* ignora */
  }
}

export async function wipeLocalDatabase(): Promise<void> {
  memoryKv.clear();
  memoryFs.clear();
  if (dbPromise) {
    try {
      const db = await dbPromise;
      db?.close();
    } catch {
      /* ignora */
    }
  }
  dbPromise = null;
  await new Promise<void>((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve();
      return;
    }
    try {
      const request = indexedDB.deleteDatabase(DB_NAME);
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
      request.onblocked = () => resolve();
    } catch {
      resolve();
    }
  });
}

/** Adaptador de storage assíncrono para o middleware persist do zustand. */
export const idbStateStorage = {
  async getItem(name: string): Promise<string | null> {
    const value = await kvGet<unknown>(name);
    if (value === null || value === undefined) return null;
    if (typeof value === 'string') return value;
    try {
      return JSON.stringify(value);
    } catch {
      return null;
    }
  },
  async setItem(name: string, value: string): Promise<void> {
    let parsed: unknown = value;
    try {
      parsed = JSON.parse(value);
    } catch {
      parsed = value;
    }
    await kvSet(name, parsed);
  },
  async removeItem(name: string): Promise<void> {
    await kvDel(name);
  }
};
