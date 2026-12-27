import { useEffect, useMemo, useRef, useState } from 'react';
import { BUILTIN_APPS, resolveAppMeta } from '../os/apps-meta';
import { playSound } from '../os/audio';
import { launchShortcut } from '../os/launch';
import { useStore } from '../os/store';
import { useUi } from '../os/ui';
import { AppIcon, Icon } from './Icon';

interface Entry {
  appId: string;
  name: string;
  icon: string;
  hint: string;
}

export function StartMenu() {
  const installed = useStore((s) => s.installed);
  const shortcuts = useStore((s) => s.shortcuts);
  const settings = useStore((s) => s.settings);
  const user = useStore((s) => s.user);
  const openApp = useStore((s) => s.openApp);
  const minimizeAll = useStore((s) => s.minimizeAll);
  const setStartOpen = useUi((s) => s.setStartOpen);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStartOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setStartOpen]);

  const apps = useMemo<Entry[]>(() => {
    const out: Entry[] = [];
    for (const app of BUILTIN_APPS) {
      out.push({ appId: app.id, name: app.name, icon: app.icon, hint: app.category });
    }
    for (const appId of Object.keys(installed)) {
      if (out.some((e) => e.appId === appId)) continue;
      const meta = resolveAppMeta(appId);
      if (!meta) continue;
      out.push({ appId, name: meta.name, icon: meta.icon, hint: meta.category });
    }
    return out;
  }, [installed]);

  const q = query.trim().toLowerCase();
  const visibleApps = q ? apps.filter((a) => a.name.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q)) : apps;
  const visibleShortcuts = q ? shortcuts.filter((s) => s.label.toLowerCase().includes(q)) : shortcuts;

  function launch(appId: string) {
    playSound('open');
    openApp(appId);
    setStartOpen(false);
  }

  const hasInstalled = Object.keys(installed).length > 0;

  return (
    <>
      <div style={{ position: 'fixed', inset: 0, zIndex: 29 }} onPointerDown={() => setStartOpen(false)} onContextMenu={(e) => e.preventDefault()} />
      <div className="start-menu" role="dialog" aria-label="Menu Iniciar">
        <div className="start-search">
          <Icon name="search" size={15} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisar aplicativos e atalhos…"
            aria-label="Pesquisar no Menu Iniciar"
          />
        </div>

        {visibleApps.length > 0 ? (
          <section className="start-section">
            <h5>{q ? 'Aplicativos' : hasInstalled ? 'Aplicativos e instalados' : 'Aplicativos do sistema'}</h5>
            <div className="start-grid">
              {visibleApps.map((app) => (
                <button key={app.appId} className="start-app" onClick={() => launch(app.appId)} title={`${app.name} — ${app.hint}`}>
                  <AppIcon name={app.icon} size={38} pack={settings.iconPack} />
                  <span>{app.name}</span>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {visibleShortcuts.length > 0 ? (
          <section className="start-section">
            <h5>Atalhos</h5>
            <div className="start-list">
              {visibleShortcuts.map((s) => (
                <button
                  key={s.id}
                  className="start-row"
                  onClick={() => {
                    playSound('open');
                    launchShortcut(s);
                    setStartOpen(false);
                  }}
                >
                  <AppIcon name={s.icon} size={30} pack={settings.iconPack} />
                  <span className="grow">
                    <b>{s.label}</b>
                    <small>{s.target.type === 'url' ? s.target.url : s.target.type === 'app' ? 'Aplicativo' : 'Pasta'}</small>
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {visibleApps.length === 0 && visibleShortcuts.length === 0 ? (
          <div className="empty-state">
            <Icon name="search" size={22} />
            <h3>Nada encontrado</h3>
            <span className="small-text">Tente outro termo ou abra a Central de Programas.</span>
          </div>
        ) : null}

        <footer className="start-footer">
          <button className="start-user" onClick={() => { openApp('settings', { page: 'account' }); setStartOpen(false); }}>
            <AppIcon name={user ? 'user' : 'flame'} size={30} pack={settings.iconPack} />
            <span className="grow">
              <b>{user ? user.email.split('@')[0] : 'Modo visitante'}</b>
              <small>{user ? 'Sincronizado na conta' : 'Dados salvos neste dispositivo'}</small>
            </span>
          </button>
          <button className="btn icon ghost" title="Minimizar todas as janelas" aria-label="Minimizar todas as janelas" onClick={() => { minimizeAll(); setStartOpen(false); }}>
            <Icon name="minimize" size={15} />
          </button>
        </footer>
      </div>
    </>
  );
}
