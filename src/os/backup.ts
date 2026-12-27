import { saveToDownloads } from './downloads';
import { fsAddFile, fsChildren, fsCreateFolder, fsListAll, FS_ROOT_ID, SYSTEM_FOLDERS } from './fs';
import { notify } from './notify';
import { mergeSnapshots, syncNow } from './sync';
import { useStore, type SyncSnapshot } from './store';
import type { FsNode } from './types';
import { base64ToBlob, blobToBase64, uid } from './util';

export interface BackupFileNode {
  id: string;
  parentId: string | null;
  name: string;
  type: 'folder' | 'file';
  mime: string;
  size: number;
  createdAt: number;
  modifiedAt: number;
  data?: string;
}

export interface BackupFile {
  app: 'fenix-gamer-os';
  version: 1;
  exportedAt: number;
  snapshot: SyncSnapshot;
  files: BackupFileNode[];
  filesTruncated: boolean;
}

const MAX_TOTAL_BLOB_BYTES = 8 * 1024 * 1024;
const MAX_SINGLE_BLOB_BYTES = 4 * 1024 * 1024;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export async function buildBackup(): Promise<BackupFile> {
  const snapshot = useStore.getState().collectSyncSnapshot();
  const nodes = fsListAll();
  const out: BackupFileNode[] = [];
  let totalBlob = 0;
  let truncated = false;
  for (const node of nodes) {
    if (node.id === FS_ROOT_ID) continue;
    const base: BackupFileNode = {
      id: node.id,
      parentId: node.parentId,
      name: node.name,
      type: node.type,
      mime: node.mime,
      size: node.size,
      createdAt: node.createdAt,
      modifiedAt: node.modifiedAt
    };
    if (node.type === 'file') {
      if (!node.blob) {
        truncated = true;
        out.push(base);
        continue;
      }
      if (node.blob.size > MAX_SINGLE_BLOB_BYTES || totalBlob + node.blob.size > MAX_TOTAL_BLOB_BYTES) {
        truncated = true;
        out.push(base);
        continue;
      }
      base.data = await blobToBase64(node.blob);
      totalBlob += node.blob.size;
    }
    out.push(base);
  }
  return {
    app: 'fenix-gamer-os',
    version: 1,
    exportedAt: Date.now(),
    snapshot,
    files: out,
    filesTruncated: truncated
  };
}

export async function exportBackup(): Promise<void> {
  const backup = await buildBackup();
  const now = new Date();
  const fileName = `fenix-backup-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.json`;
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  await saveToDownloads(fileName, blob, { source: 'Configurações › Backup', mime: 'application/json', exportToDevice: true });
  notify(
    'Backup exportado',
    backup.filesTruncated
      ? 'Arquivo salvo em Downloads e enviado ao dispositivo. Arquivos acima de 4 MB não foram incluídos no backup.'
      : 'Arquivo salvo em Downloads e enviado ao dispositivo.',
    'success'
  );
}

export interface ImportResult {
  filesRestored: number;
  filesSkipped: number;
  truncatedInBackup: boolean;
}

function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('O arquivo selecionado não é um JSON válido.');
  }
  if (!raw || typeof raw !== 'object') throw new Error('Backup inválido.');
  const backup = raw as Partial<BackupFile>;
  if (backup.app !== 'fenix-gamer-os' || backup.version !== 1) {
    throw new Error('Este arquivo não é um backup do Fênix Gamer OS (versão 1).');
  }
  if (!backup.snapshot || typeof backup.snapshot !== 'object') throw new Error('Backup sem estado do sistema.');
  return {
    app: 'fenix-gamer-os',
    version: 1,
    exportedAt: backup.exportedAt ?? Date.now(),
    snapshot: backup.snapshot,
    files: Array.isArray(backup.files) ? backup.files : [],
    filesTruncated: Boolean(backup.filesTruncated)
  };
}

export async function importBackup(file: File): Promise<ImportResult> {
  const backup = parseBackup(await file.text());
  const store = useStore.getState();
  const local = store.collectSyncSnapshot();
  const merged = mergeSnapshots(local, backup.snapshot);
  store.applySyncSnapshot(merged);

  const systemFolderIds = new Set(SYSTEM_FOLDERS.map((f) => f.id));
  const idMap = new Map<string, string>();
  idMap.set(FS_ROOT_ID, FS_ROOT_ID);
  let filesRestored = 0;
  let filesSkipped = 0;

  const folders = backup.files.filter((n) => n.type === 'folder');
  const files = backup.files.filter((n) => n.type === 'file');

  for (const folder of folders) {
    if (folder.id === FS_ROOT_ID) continue;
    const parent = folder.parentId ? idMap.get(folder.parentId) ?? FS_ROOT_ID : FS_ROOT_ID;
    if (systemFolderIds.has(folder.id)) {
      idMap.set(folder.id, folder.id);
      continue;
    }
    try {
      const created = await fsCreateFolder(parent, folder.name);
      idMap.set(folder.id, created.id);
    } catch {
      idMap.set(folder.id, parent);
    }
  }

  for (const node of files) {
    if (!node.data) {
      filesSkipped += 1;
      continue;
    }
    const parent = node.parentId ? idMap.get(node.parentId) ?? FS_ROOT_ID : FS_ROOT_ID;
    try {
      const blob = base64ToBlob(node.data, node.mime || 'application/octet-stream');
      await fsAddFile(parent, node.name || `arquivo-${uid('f')}`, blob, node.mime);
      filesRestored += 1;
    } catch {
      filesSkipped += 1;
    }
  }

  store.touch();
  if (store.user) void syncNow(true);
  notify(
    'Backup importado',
    `${filesRestored} arquivo(s) restaurado(s)${filesSkipped ? `, ${filesSkipped} ignorado(s)` : ''}. Preferências e biblioteca unidas sem duplicar.`,
    filesSkipped > 0 ? 'warn' : 'success'
  );
  return { filesRestored, filesSkipped, truncatedInBackup: backup.filesTruncated };
}

/** Apaga todos os dados locais (estado do OS e arquivos) e recarrega. */
export async function resetLocalData(): Promise<void> {
  const { wipeLocalDatabase } = await import('./idb');
  await wipeLocalDatabase();
  try {
    localStorage.removeItem('fenix-gamer-os:best');
  } catch {
    /* ignora */
  }
  window.location.reload();
}

export function listRootFolders(): FsNode[] {
  return fsChildren(FS_ROOT_ID);
}
