import { fsAddFile, fsNode } from './fs';
import { useStore } from './store';
import type { DownloadItem } from './types';
import { sanitizeFileName, uid } from './util';

const DOWNLOADS_FOLDER = 'fld-downloads';

export function triggerDeviceDownload(name: string, blob: Blob): void {
  try {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = sanitizeFileName(name);
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  } catch (err) {
    console.warn('[fenix] download falhou', err);
  }
}

/**
 * Salva o arquivo no sistema de arquivos virtual (pasta Downloads), registra no
 * gerenciador de downloads e, opcionalmente, exporta para o dispositivo.
 */
export async function saveToDownloads(
  name: string,
  blob: Blob,
  opts: { source: string; mime?: string; exportToDevice?: boolean }
): Promise<DownloadItem> {
  const node = await fsAddFile(DOWNLOADS_FOLDER, sanitizeFileName(name), blob, opts.mime ?? blob.type);
  const item: DownloadItem = {
    id: uid('dl'),
    name: node.name,
    size: node.size,
    mime: node.mime,
    nodeId: node.id,
    source: opts.source,
    time: Date.now()
  };
  useStore.getState().addDownload(item);
  if (opts.exportToDevice) triggerDeviceDownload(node.name, blob);
  return item;
}

export async function exportDownloadItem(item: DownloadItem): Promise<boolean> {
  const node = fsNode(item.nodeId);
  if (!node?.blob) return false;
  triggerDeviceDownload(node.name, node.blob);
  return true;
}
