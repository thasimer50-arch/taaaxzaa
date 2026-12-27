import { useEffect, useMemo, useRef, useState } from 'react';
import { AppIcon, Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { triggerDeviceDownload } from '../os/downloads';
import {
  FS_ROOT_ID,
  SYSTEM_FOLDERS,
  formatBytes,
  fsAddFile,
  fsChildren,
  fsCreateFolder,
  fsDelete,
  fsInit,
  fsNode,
  fsPath,
  fsRename,
  fsSearch,
  fsSubscribe,
  fsUsage,
  isFsReady
} from '../os/fs';
import { notify } from '../os/notify';
import { useStore } from '../os/store';
import type { FsNode, OsWindow } from '../os/types';

const MAX_IMPORT_BYTES = 64 * 1024 * 1024;

type Dialog =
  | { kind: 'new-folder' }
  | { kind: 'rename'; node: FsNode }
  | { kind: 'delete'; node: FsNode }
  | { kind: 'view'; node: FsNode }
  | null;

type NameDialog = { kind: 'new-folder' } | { kind: 'rename'; node: FsNode };

function iconForNode(node: FsNode): string {
  if (node.type === 'folder') {
    if (node.id === FS_ROOT_ID) return 'home';
    return SYSTEM_FOLDERS.find((f) => f.id === node.id)?.icon ?? 'folder';
  }
  if (node.mime.startsWith('image/')) return 'image';
  if (node.mime.startsWith('audio/') || node.mime.startsWith('video/')) return 'volume';
  return 'file';
}

function isTextMime(mime: string): boolean {
  return mime.startsWith('text/') || mime.includes('json') || mime.includes('xml') || mime.includes('javascript');
}

/** Explorador de arquivos: opera o sistema de arquivos real (IndexedDB). */
export function ExplorerApp({ win }: { win: OsWindow }) {
  const pack = useStore((s) => s.settings.iconPack);
  const [folderId, setFolderId] = useState<string>(() => {
    const p = win.params?.folderId;
    return typeof p === 'string' && p ? p : FS_ROOT_ID;
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [tick, setTick] = useState(0);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [nameInput, setNameInput] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [viewText, setViewText] = useState<string | null>(null);
  const [viewUrl, setViewUrl] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const un = fsSubscribe(() => setTick((t) => t + 1));
    if (!isFsReady()) void fsInit().then(() => setTick((t) => t + 1));
    return un;
  }, []);

  useEffect(() => {
    if (isFsReady() && !fsNode(folderId)) setFolderId(FS_ROOT_ID);
  }, [folderId, tick]);

  useEffect(() => {
    setViewText(null);
    setViewUrl(null);
    if (!dialog || dialog.kind !== 'view') return;
    const node = fsNode(dialog.node.id);
    const blob = node?.blob;
    if (!node || !blob) return;
    if (node.mime.startsWith('image/')) {
      const url = URL.createObjectURL(blob);
      setViewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    if (isTextMime(node.mime)) {
      let cancelled = false;
      void blob
        .text()
        .then((text) => {
          if (!cancelled) setViewText(text.slice(0, 200000));
        })
        .catch(() => {
          if (!cancelled) setViewText(null);
        });
      return () => {
        cancelled = true;
      };
    }
    return;
  }, [dialog]);

  const items = useMemo(() => {
    void tick;
    return query.trim() ? fsSearch(query) : fsChildren(folderId);
  }, [query, folderId, tick]);

  const path = useMemo(() => {
    void tick;
    return fsPath(folderId).slice(1);
  }, [folderId, tick]);

  const usage = useMemo(() => {
    void tick;
    return fsUsage();
  }, [tick]);

  const selected = selectedId ? fsNode(selectedId) ?? null : null;
  const currentFolder = fsNode(folderId);
  const trashDropped = useRef(0);

  const navigate = (id: string) => {
    setFolderId(id);
    setSelectedId(null);
    setQuery('');
  };

  const openItem = (node: FsNode) => {
    if (node.type === 'folder') {
      navigate(node.id);
      return;
    }
    setDialog({ kind: 'view', node });
  };

  const importFiles = (list: FileList | File[]) => {
    const files = Array.from(list);
    if (!files.length) return;
    void (async () => {
      let ok = 0;
      let failed = 0;
      for (const file of files) {
        if (file.size > MAX_IMPORT_BYTES) {
          failed += 1;
          continue;
        }
        try {
          await fsAddFile(folderId, file.name, file, file.type || 'application/octet-stream');
          ok += 1;
        } catch {
          failed += 1;
        }
      }
      if (ok > 0) {
        notify(
          'Importação concluída',
          `${ok} arquivo(s) importado(s)${failed ? `, ${failed} ignorado(s) (muito grande ou inválido)` : ''}.`,
          failed ? 'warn' : 'success'
        );
      } else if (failed > 0) {
        notify('Nada foi importado', 'Arquivos maiores que 64 MB não são suportados no armazenamento do navegador.', 'warn');
      }
    })();
  };

  const submitName = async (d: NameDialog) => {
    const name = nameInput.trim();
    if (!name) {
      setDialogError('Informe um nome.');
      return;
    }
    try {
      if (d.kind === 'new-folder') await fsCreateFolder(folderId, name);
      else await fsRename(d.node.id, name);
      setDialog(null);
      setDialogError('');
    } catch (err) {
      setDialogError(err instanceof Error ? err.message : 'Não foi possível concluir a operação.');
    }
  };

  const confirmDelete = async (node: FsNode) => {
    try {
      await fsDelete(node.id);
      setSelectedId(null);
      setDialog(null);
      notify('Item excluído', `“${node.name}” foi removido do armazenamento local.`, 'info');
    } catch (err) {
      setDialog(null);
      notify('Falha ao excluir', err instanceof Error ? err.message : 'Erro desconhecido', 'error');
    }
  };

  const exportNode = (node: FsNode) => {
    if (node.type === 'file' && node.blob) {
      triggerDeviceDownload(node.name, node.blob);
      return;
    }
    if (node.type === 'folder') {
      const children = fsChildren(node.id);
      const manifest = children.map((c) => ({ name: c.name, type: c.type, size: c.size, mime: c.mime }));
      const blob = new Blob([JSON.stringify({ folder: node.name, exportedAt: Date.now(), children: manifest }, null, 2)], {
        type: 'application/json'
      });
      triggerDeviceDownload(`${node.name}.json`, blob);
    }
  };

  const parentId = currentFolder?.parentId ?? null;

  return (
    <div className="exp-layout" onDragOver={(e) => e.preventDefault()} onDrop={(e) => {
      e.preventDefault();
      if (e.dataTransfer.files.length) importFiles(e.dataTransfer.files);
    }}>
      <aside className="exp-side">
        <button className={folderId === FS_ROOT_ID && !query ? 'active' : ''} onClick={() => navigate(FS_ROOT_ID)}>
          <Icon name="home" size={16} />
          <span>Início</span>
        </button>
        {SYSTEM_FOLDERS.map((folder) => (
          <button
            key={folder.id}
            className={folderId === folder.id && !query ? 'active' : ''}
            onClick={() => navigate(folder.id)}
          >
            <Icon name={folder.icon} size={16} />
            <span>{folder.name}</span>
          </button>
        ))}
        <div className="small-text muted" style={{ marginTop: 'auto', padding: '8px 10px' }}>
          {usage.files} arquivo(s) · {formatBytes(usage.bytes)}
        </div>
      </aside>

      <section className="exp-content">
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          <button className="btn small" disabled={!parentId} onClick={() => parentId && navigate(parentId)}>
            <Icon name="back" size={14} /> Voltar
          </button>
          {!query.trim() ? (
            <div className="row" style={{ gap: 2, flexWrap: 'wrap' }}>
              <button className="btn small ghost" onClick={() => navigate(FS_ROOT_ID)}>
                Início
              </button>
              {path.map((node) => (
                <span key={node.id} className="row" style={{ gap: 2 }}>
                  <span className="muted">/</span>
                  <button className="btn small ghost" onClick={() => navigate(node.id)}>
                    {node.name}
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <span className="small-text muted">Resultados da pesquisa “{query.trim()}”</span>
          )}
          <span className="grow" />
          <input
            className="input"
            placeholder="Pesquisar arquivos…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ maxWidth: 190 }}
            aria-label="Pesquisar arquivos"
          />
          <button
            className="btn small primary"
            onClick={() => {
              setNameInput('Nova pasta');
              setDialogError('');
              setDialog({ kind: 'new-folder' });
            }}
          >
            <Icon name="plus" size={14} /> Nova pasta
          </button>
          <button className="btn small" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" size={14} /> Importar
          </button>
          <input
            ref={fileRef}
            type="file"
            multiple
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files?.length) importFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>

        {selected ? (
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            <span className="small-text" style={{ marginRight: 4 }}>
              <b>{selected.name}</b>
              {selected.type === 'file' ? ` · ${formatBytes(selected.size)}` : ''}
            </span>
            <button className="btn small ghost" onClick={() => exportNode(selected)}>
              <Icon name="download" size={14} /> Exportar
            </button>
            {!selected.system ? (
              <button
                className="btn small ghost"
                onClick={() => {
                  setNameInput(selected.name);
                  setDialogError('');
                  setDialog({ kind: 'rename', node: selected });
                }}
              >
                <Icon name="edit" size={14} /> Renomear
              </button>
            ) : null}
            {!selected.system ? (
              <button className="btn small danger" onClick={() => setDialog({ kind: 'delete', node: selected })}>
                <Icon name="trash" size={14} /> Excluir
              </button>
            ) : null}
          </div>
        ) : null}

        {items.length === 0 ? (
          <div className="empty-state">
            <Icon name="folder" size={26} />
            <span className="small-text">
              {query.trim()
                ? 'Nenhum arquivo encontrado para essa pesquisa.'
                : 'Esta pasta está vazia. Arraste arquivos para cá ou use Importar.'}
            </span>
          </div>
        ) : (
          <div className="exp-grid">
            {items.map((node) => (
              <div
                key={node.id}
                role="button"
                tabIndex={0}
                className={`exp-item ${selectedId === node.id ? 'selected' : ''}`}
                title={node.name}
                onClick={() => setSelectedId(node.id)}
                onDoubleClick={() => openItem(node)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') openItem(node);
                  if (e.key === 'Delete' && !node.system) setDialog({ kind: 'delete', node });
                }}
              >
                <AppIcon name={iconForNode(node)} size={36} pack={pack} />
                <span>{node.name}</span>
                {node.type === 'file' ? (
                  <small className="muted" style={{ fontSize: 10 }}>
                    {formatBytes(node.size)}
                  </small>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {dialog && (dialog.kind === 'new-folder' || dialog.kind === 'rename') ? (
        <Modal
          title={dialog.kind === 'new-folder' ? 'Nova pasta' : 'Renomear item'}
          onClose={() => setDialog(null)}
          width={380}
          footer={
            <>
              <button className="btn ghost" onClick={() => setDialog(null)}>
                Cancelar
              </button>
              <button className="btn primary" onClick={() => void submitName(dialog)}>
                Confirmar
              </button>
            </>
          }
        >
          <div className="field">
            <label htmlFor="exp-name" className="small-text">
              Nome
            </label>
            <input
              id="exp-name"
              className="input"
              value={nameInput}
              autoFocus
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void submitName(dialog);
              }}
            />
            {dialogError ? (
              <span className="small-text" style={{ color: 'var(--danger)' }}>
                {dialogError}
              </span>
            ) : null}
          </div>
        </Modal>
      ) : null}

      {dialog && dialog.kind === 'delete' ? (
        <Modal
          title="Excluir item"
          onClose={() => setDialog(null)}
          width={380}
          footer={
            <>
              <button className="btn ghost" onClick={() => setDialog(null)}>
                Cancelar
              </button>
              <button className="btn danger" onClick={() => void confirmDelete(dialog.node)}>
                <Icon name="trash" size={14} /> Excluir
              </button>
            </>
          }
        >
          <p className="small-text" style={{ margin: 0 }}>
            “{dialog.node.name}”{dialog.node.type === 'folder' ? ' e todo o seu conteúdo' : ''} será excluído
            permanentemente do armazenamento local do navegador.
          </p>
        </Modal>
      ) : null}

      {dialog && dialog.kind === 'view' ? (
        <Modal
          title={dialog.node.name}
          onClose={() => setDialog(null)}
          width={720}
          footer={
            <>
              <button className="btn ghost" onClick={() => setDialog(null)}>
                Fechar
              </button>
              {dialog.node.type === 'file' && dialog.node.blob ? (
                <button className="btn primary" onClick={() => exportNode(dialog.node)}>
                  <Icon name="download" size={14} /> Exportar
                </button>
              ) : null}
            </>
          }
        >
          {viewUrl ? (
            <img
              src={viewUrl}
              alt={dialog.node.name}
              style={{ maxWidth: '100%', maxHeight: '60vh', borderRadius: 10, display: 'block', margin: '0 auto' }}
            />
          ) : null}
          {viewText !== null ? (
            <pre style={{ whiteSpace: 'pre-wrap', userSelect: 'text', fontSize: 12.5, maxHeight: '58vh', overflow: 'auto', margin: 0 }}>
              {viewText}
            </pre>
          ) : null}
          {viewUrl === null && viewText === null ? (
            <p className="small-text" style={{ margin: 0 }}>
              Pré-visualização não disponível para arquivos “{dialog.node.mime || 'desconhecido'}”. Use Exportar para
              salvar no dispositivo e abrir com um aplicativo adequado.
            </p>
          ) : null}
        </Modal>
      ) : null}
    </div>
  );
}
