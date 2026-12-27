import { useEffect, useMemo, useRef, useState } from 'react';
import { BUILTIN_APPS, resolveAppMeta } from '../os/apps-meta';
import { webAppId } from '../os/catalog';
import { launchShortcut, launchTarget } from '../os/launch';
import { useStore } from '../os/store';
import { useUi } from '../os/ui';
import { AppIcon, Icon } from './Icon';

export function StartMenu() {
  const installed = useStore((s) => s.installed);
  const shortcuts = useStore((s) => s.shortcuts);
  const settings = useStore((s) => s.settings);
  const user = useStore((s) => s.user);
  const minimizeAll = useStore((s) => s.minimizeAll);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const apps = useMemo(() => {
    const builtins = BUILTIN_APPS.map((a) => ({ id: a.id, name: a.name, icon: a.icon, category: a.category }));
    const web = Object.keys(installed)
      .map((catalogId) => resolveAppMeta(webAppId(catalogId)))
      .filter((m): m is NonNullable<typeof m> => Boolean(m))
      .map((m) => ({ id: m.id, name: m.name, icon: m.icon, category: m.category }));
    return [...builtins, ...web];
  }, [installed]);

  const q = query.trim().toLowerCase();
  const shownApps = q ? apps.filter((a) => a.name.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)) : apps;
  const shownShortcuts = q
    ? shortcuts.filter((s) => s.label.toLowerCase().includes(q) || s.icon.toLowerCase().includes(q))
    : shortcuts;

  function close() {
    useUi.getState().setStartOpen(false);
  }

  function openApp(appId: string) {
    useStore.getState().openApp(appId);
    close();
  }

  const posClass = settings.taskbar.position === 'top' ? 'top' : 'bottom';

  return (
    <>
      <div className="start-overlay" onPointerDown={close} />
      <aside className={`start-menu ${posClass}`} role="dialog" aria-label="Menu Iniciar">
        <div className="start-search">
          <Icon name="search" size={16} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisar aplicativos e atalhos"
            aria-label="Pesquisar no Menu Iniciar"
            onKeyDown={(e) => {
              if (e.key === 'Escape') close();
              if (e.key === 'Enter' && shownApps.length > 0) openApp(shownApps[0].id);
            }}
          />
        </div>

        <div className="start-scroll">
          <h4 className="start-title">{q ? 'Resultados do sistema' : 'Aplicativos do sistema'}</h4>
          {shownApps.length === 0 ? (
            <p className="small-text">Nenhum aplicativo encontrado.</p>
          ) : (
            <div className="start-app-grid">
              {shownApps.map((app) => (
                <button key={app.id} className="start-app" onClick={() => openApp(app.id)}>
                  <AppIcon name={app.icon} size={34} pack={settings.iconPack} />
                  <span>{app.name}</span>
                </button>
              ))}
            </div>
          )}

          <h4 className="start-title">{q ? 'Atalhos' : 'Atalhos do desktop'}</h4>
          {shownShortcuts.length === 0 ? (
            <p className="small-text">Nenhum atalho correspondente.</p>
          ) : (
            <div className="start-shortcuts">
              {shownShortcuts.map((sc) => (
                <button
                  key={sc.id}
                  className="start-shortcut"
                  onClick={() => {
                    launchShortcut(sc);
                    close();
                  }}
                >
                  <AppIcon name={sc.icon} size={22} pack={settings.iconPack} />
                  <span>{sc.label}</span>
                </button>
              ))}
            </div>
          )}

          {!q ? (
            <>
              <h4 className="start-title">Ir para</h4>
              <div className="start-shortcuts">
                <button className="start-shortcut" onClick={() => openApp('store')}>
                  <AppIcon name="store" size={22} pack={settings.iconPack} />
                  <span>Central de Programas e Jogos</span>
                </button>
                <button className="start-shortcut" onClick={() => openApp('compat')}>
                  <AppIcon name="compat" size={22} pack={settings.iconPack} />
                  <span>Compatibilidade & Arquitetura</span>
                </button>
                <button
                  className="start-shortcut"
                  onClick={() => {
                    launchTarget({ type: 'folder', folderId: 'fld-docs' });
                    close();
                  }}
                >
                  <AppIcon name="folder" size={22} pack={settings.iconPack} />
                  <span>Documentos</span>
                </button>
              </div>
            </>
          ) : null}
        </div>

        <div className="start-footer">
          <button className="start-user" onClick={() => openApp('settings')}>
            <Icon name={user ? 'user' : 'account'} size={17} />
            <span>
              <b>{user ? 'Conta conectada' : 'Modo visitante'}</b>
              <small>{user ? user.email : 'Dados salvos neste dispositivo'}</small>
            </span>
          </button>
          <button
            className="btn icon ghost"
            title="Minimizar todas as janelas"
            aria-label="Minimizar todas as janelas"
            onClick={() => {
              minimizeAll();
              close();
            }}
          >
            <Icon name="minimize" size={16} />
          </button>
          <button
            className="btn icon ghost"
            title="Reiniciar desktop"
            aria-label="Reiniciar desktop"
            onClick={() => {
              close();
              window.location.reload();
            }}
          >
            <Icon name="refresh" size={16} />
          </button>
        </div>
      </aside>
    </>
  );
}
