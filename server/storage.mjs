import path from 'node:path';
import { createJsonStorage } from './storage-json.mjs';

/**
 * Escolhe o adaptador de banco:
 *  - caminho .json → adaptador JSON (dev/testes)
 *  - caso contrário tenta node:sqlite; se indisponível, cai para JSON com o mesmo nome.
 */
export async function createStorage(dbPath) {
  const file = path.resolve(dbPath);
  if (file.endsWith('.json')) {
    return createJsonStorage(file);
  }
  try {
    const { createSqliteStorage } = await import('./storage-sqlite.mjs');
    return await createSqliteStorage(file);
  } catch (err) {
    console.warn(`[fenix] SQLite indisponível (${err.code || err.message}); usando banco JSON.`);
    return createJsonStorage(file);
  }
}
