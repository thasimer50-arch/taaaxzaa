import { useMemo, useState } from 'react';
import { playSound } from '../os/audio';
import { WEB_APP_PREFIX } from '../os/catalog';
import { launchShortcut } from '../os/launch';
import { notify } from '../os/notify';
import { useStore } from '../os/store';
import { useUi } from '../os/ui';
import { uid } from '../os/util';
import { AppIcon, Icon } from './Icon';
import { Modal } from './Modal';

function desktopBackground(): React.CSSProperties {
  const wp = useStore.getState().settings.wallpaper;
  if (wp.kind === 'custom') {
    return { backgroundImage: `url("${wp.value}")`, backgroundSize: 'cover', backgroundPosition: 'center' };
  }
  return { backgroundImage: wp.value };
}

export function Desktop() {
  const shortcuts = useStore((s) => s.shortcuts);
  const settings = useStore((s) => s.settings);
  const addShortcut = useStore((s) => s.addShortcut);
  const removeShortcut = useStore((s) => s.removeShortcut);
  const sortShortcuts = useStore((s) => s.sortShortcuts);
  const openApp = useStore((s) => s.openApp);
  const openCtxMenu = useUi((s) => s.openCtxMenu);
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');

  const bg = useMemo(() => desktopBackground(), [settings.wallpaper.id, settings.wallpaper.kind, settings.wallpaper.value]);

  function createShortcut() {
    const cleanUrl = url.trim();
    if (!label.trim() || !cleanUrl) return;
    const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(cleanUrl) ? cleanUrl : `https://${cleanUrl}`;
    if (!/^https?:\/\//i.test(withScheme)) {
      notify('Endereço inválido', 'Use um endereço http:// ou https://.', 'warn');
      return;
    }
    const ok = addShortcut(label.trim(), 'globe', { type: 'url', url: withScheme });
    if (!ok) {
      notify('Atalho não criado', 'Limite de 24 atalhos atingido ou endereço já existente.', 'warn');
      return;
    }
    playSound('toggle');
    setAdding(false);
    setLabel('');
    setUrl('');
  }

  return (
    <div
      className="desktop"
      style={bg}
      onContextMenu={(e) => {
        if ((e.target as HTMLElement).closest('.dsk-shortcut')) return;
        e.preventDefault();
        openCtxMenu({
          x: e.clientX,
          y: e.clientY,
          items: [
            { label: 'Novo atalho…', icon: 'plus', action: () => setAdding(true) },
            { label: 'Mudar papel de parede', icon: 'palette', action: () => openApp('settings', { page: 'appearance' }) },
            { label: 'Organizar atalhos', icon: 'grid', action: () => sortShortcuts() },
            { label: 'Abrir Central de Programas', icon: 'store', action: () => openApp('store') }
          ]
        });
      }}
    >
      <div className="desktop-icons">
        {shortcuts.map((s) => (
          <button
            key={s.id}
            className="dsk-shortcut"
            title={`${s.label}${s.target.type === 'url' ? ' — ' + s.target.url : ''}`}
            onClick={() => {
              playSound('open');
              const winId = launchShortcut(s);
              if (!winId) notify('Não foi possível abrir', 'O destino deste atalho não está disponível.', 'warn');
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              openCtxMenu({
                x: e.clientX,
                y: e.clientY,
                items: [
                  { label: 'Abrir', icon: 'play', action: () => launchShortcut(s) },
                  {
                    label: 'Abrir no Fênix Browser',
                    icon: 'browser',
                    disabled: s.target.type !== 'url' || !s.target.url,
                    action: () => openApp('browser', { url: s.target.type === 'url' ? s.target.url : '' })
                  },
                  { label: 'Remover atalho do desktop', icon: 'trash', danger: true, action: () => removeShortcut(s.id) }
                ]
              });
            }}
          >
            <AppIcon name={s.icon} size={46} pack={settings.iconPack} />
            <span>{s.label}</span>
          </button>
        ))}
        {shortcuts.length === 0 ? (
          <div className="muted small-text" style={{ padding: 12, maxWidth: 220 }}>
            Nenhum atalho no desktop. Clique com o botão direito sobre a área de trabalho para criar um.
          </div>
        ) : null}
      </div>

      {adding ? (
        <Modal
          title="Novo atalho na área de trabalho"
          onClose={() => setAdding(false)}
          footer={
            <>
              <button className="btn ghost" onClick={() => setAdding(false)}>
                Cancelar
              </button>
              <button className="btn primary" onClick={createShortcut} disabled={!label.trim() || !url.trim()}>
                <Icon name="plus" size={14} /> Criar atalho
              </button>
            </>
          }
        >
          <p className="small-text muted" style={{ margin: 0 }}>
            O atalho abre um endereço da internet no Fênix Browser. Endereços de apps já instalados ficam no Menu Iniciar.
          </p>
          <div className="field">
            <label htmlFor="sc-label">Nome</label>
            <input id="sc-label" className="input" value={label} maxLength={28} onChange={(e) => setLabel(e.target.value)} placeholder="Ex.: Wikipedia" />
          </div>
          <div className="field">
            <label htmlFor="sc-url">Endereço (URL)</label>
            <input id="sc-url" className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://pt.wikipedia.org" />
          </div>
        </Modal>
      ) : null}
      <span className="desktop-tag" aria-hidden="true">
        {WEB_APP_PREFIX ? uid('') && '' : ''}
      </span>
    </div>
  );
}
