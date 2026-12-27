import { fsClearAll, fsDeleteRecord, fsLoadAll, fsPut } from './idb';
import type { FsNode } from './types';

export const FS_ROOT_ID = 'root';

export interface SystemFolder {
  id: string;
  name: string;
  icon: string;
}

export const SYSTEM_FOLDERS: SystemFolder[] = [
  { id: 'fld-docs', name: 'Documentos', icon: 'file' },
  { id: 'fld-images', name: 'Imagens', icon: 'image' },
  { id: 'fld-downloads', name: 'Downloads', icon: 'download' },
  { id: 'fld-games', name: 'Jogos', icon: 'flame' },
  { id: 'fld-programs', name: 'Programas', icon: 'app' },
  { id: 'fld-personal', name: 'Arquivos Pessoais', icon: 'folder' }
];

const cache = new Map<string, FsNode>();
const listeners = new Set<() => void>();
let initialized = false;

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function emit(): void {
  for (const listener of listeners) listener();
}

export function fsSubscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isFsReady(): boolean {
  return initialized;
}

export async function fsInit(): Promise<void> {
  if (initialized) return;
  const stored = await fsLoadAll();
  for (const node of stored) cache.set(node.id, node);
  if (cache.size === 0) {
    await seedFs();
  }
  initialized = true;
  emit();
}

async function putNode(node: FsNode): Promise<FsNode> {
  cache.set(node.id, node);
  await fsPut(node);
  emit();
  return node;
}

async function seedFs(): Promise<void> {
  const now = Date.now();
  const root: FsNode = {
    id: FS_ROOT_ID,
    parentId: null,
    name: 'Fênix',
    type: 'folder',
    mime: '',
    size: 0,
    createdAt: now,
    modifiedAt: now,
    system: true
  };
  cache.set(root.id, root);
  await fsPut(root);
  for (const folder of SYSTEM_FOLDERS) {
    const node: FsNode = {
      id: folder.id,
      parentId: FS_ROOT_ID,
      name: folder.name,
      type: 'folder',
      mime: '',
      size: 0,
      createdAt: now,
      modifiedAt: now,
      system: true
    };
    cache.set(node.id, node);
    await fsPut(node);
  }
  const welcome = `Bem-vindo ao Fênix Gamer OS!

Este é um arquivo de verdade, salvo no sistema de arquivos virtual do navegador (IndexedDB).
Você pode editá-lo, renomeá-lo, exportá-lo para o seu dispositivo ou excluí-lo pelo Explorador.

Dicas rápidas:
- Clique com o botão direito na área de trabalho para abrir as configurações e trocar o papel de parede.
- Use a Central de Programas e Jogos para instalar atalhos de aplicativos Web e abrir jogos HTML5.
- No Fênix Browser, sites que bloqueiam incorporação em iframe abrem no "Modo leitor" (texto) ou em uma aba externa.
- Seus dados ficam salvos neste dispositivo. Crie uma conta nas Configurações para sincronizar preferências e biblioteca.
`;
  const blob = new Blob([welcome], { type: 'text/plain' });
  const docsNote: FsNode = {
    id: uid('file'),
    parentId: 'fld-docs',
    name: 'Bem-vindo.txt',
    type: 'file',
    mime: 'text/plain',
    size: blob.size,
    blob,
    createdAt: now,
    modifiedAt: now
  };
  cache.set(docsNote.id, docsNote);
  await fsPut(docsNote);
}

function sortNodes(nodes: FsNode[]): FsNode[] {
  return nodes.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
    return a.name.localeCompare(b.name, 'pt-BR', { numeric: true, sensitivity: 'base' });
  });
}

export function fsNode(id: string): FsNode | undefined {
  return cache.get(id);
}

export function fsChildren(parentId: string): FsNode[] {
  const out: FsNode[] = [];
  for (const node of cache.values()) {
    if (node.parentId === parentId) out.push(node);
  }
  return sortNodes(out);
}

export function fsPath(id: string): FsNode[] {
  const chain: FsNode[] = [];
  let current = cache.get(id);
  let guard = 0;
  while (current && guard < 50) {
    chain.unshift(current);
    current = current.parentId ? cache.get(current.parentId) : undefined;
    guard += 1;
  }
  return chain;
}

function splitExt(name: string): [string, string] {
  const idx = name.lastIndexOf('.');
  if (idx <= 0) return [name, ''];
  return [name.slice(0, idx), name.slice(idx)];
}

function uniqueName(parentId: string, desired: string): string {
  const siblings = fsChildren(parentId);
  const taken = new Set(siblings.map((n) => n.name.toLowerCase()));
  if (!taken.has(desired.toLowerCase())) return desired;
  const [base, ext] = splitExt(desired);
  for (let i = 1; i < 500; i += 1) {
    const candidate = `${base} (${i})${ext}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return `${base}-${Date.now()}${ext}`;
}

function validateName(name: string): string {
  const clean = name.replace(/[\\/:*?"<>|]/g, '-').trim();
  if (!clean) throw new Error('Nome inválido');
  return clean.slice(0, 120);
}

export async function fsCreateFolder(parentId: string, name: string): Promise<FsNode> {
  const parent = cache.get(parentId);
  if (!parent || parent.type !== 'folder') throw new Error('Pasta de destino não encontrada');
  const finalName = uniqueName(parentId, validateName(name));
  const now = Date.now();
  return putNode({
    id: uid('fld'),
    parentId,
    name: finalName,
    type: 'folder',
    mime: '',
    size: 0,
    createdAt: now,
    modifiedAt: now
  });
}

export async function fsAddFile(parentId: string, name: string, blob: Blob, mime?: string): Promise<FsNode> {
  const parent = cache.get(parentId);
  if (!parent || parent.type !== 'folder') throw new Error('Pasta de destino não encontrada');
  const finalName = uniqueName(parentId, validateName(name));
  const now = Date.now();
  return putNode({
    id: uid('file'),
    parentId,
    name: finalName,
    type: 'file',
    mime: mime || blob.type || 'application/octet-stream',
    size: blob.size,
    blob,
    createdAt: now,
    modifiedAt: now
  });
}

export async function fsWriteText(parentId: string, name: string, text: string, mime = 'text/plain'): Promise<FsNode> {
  return fsAddFile(parentId, name, new Blob([text], { type: `${mime};charset=utf-8` }), mime);
}

export async function fsRename(id: string, newName: string): Promise<FsNode> {
  const node = cache.get(id);
  if (!node) throw new Error('Item não encontrado');
  if (node.system) throw new Error('Itens do sistema não podem ser renomeados');
  const parentId = node.parentId ?? FS_ROOT_ID;
  const siblings = fsChildren(parentId).filter((n) => n.id !== id);
  const clean = validateName(newName);
  if (siblings.some((n) => n.name.toLowerCase() === clean.toLowerCase())) {
    throw new Error('Já existe um item com esse nome nesta pasta');
  }
  return putNode({ ...node, name: clean, modifiedAt: Date.now() });
}

export async function fsDelete(id: string): Promise<void> {
  const node = cache.get(id);
  if (!node) return;
  if (node.system) throw new Error('Itens do sistema não podem ser excluídos');
  const children = fsChildren(id);
  for (const child of children) await fsDelete(child.id);
  cache.delete(id);
  await fsDeleteRecord(id);
  emit();
}

export function fsSearch(query: string): FsNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const out: FsNode[] = [];
  for (const node of cache.values()) {
    if (node.id === FS_ROOT_ID) continue;
    if (node.name.toLowerCase().includes(q)) out.push(node);
  }
  return sortNodes(out).slice(0, 200);
}

export function fsUsage(): { files: number; folders: number; bytes: number } {
  let files = 0;
  let folders = 0;
  let bytes = 0;
  for (const node of cache.values()) {
    if (node.id === FS_ROOT_ID) continue;
    if (node.type === 'folder') folders += 1;
    else {
      files += 1;
      bytes += node.size || 0;
    }
  }
  return { files, folders, bytes };
}

export function fsListAll(): FsNode[] {
  return Array.from(cache.values());
}

export async function fsReset(): Promise<void> {
  cache.clear();
  await fsClearAll();
  initialized = false;
  await fsInit();
}

export async function fsImportNode(parentId: string, node: FsNode): Promise<FsNode> {
  const now = Date.now();
  const baseName = uniqueName(parentId, validateName(node.name));
  const id = cache.has(node.id) ? uid('file') : node.id;
  const restored: FsNode = {
    ...node,
    id,
    parentId,
    name: baseName,
    createdAt: node.createdAt || now,
    modifiedAt: node.modifiedAt || now,
    system: false
  };
  if (restored.type === 'folder') {
    restored.blob = undefined;
    restored.size = 0;
  }
  return putNode(restored);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** idx;
  return `${value.toFixed(value >= 10 || idx === 0 ? 0 : 1)} ${units[idx]}`;
}
