import { useEffect, useState } from 'react';
import { useStore } from '../os/store';
import { useUi } from '../os/ui';
import { formatDateTime } from '../os/util';
import { AppIcon, Icon } from './Icon';

const CORE_PINNED = ['explorer', 'browser', 'store', 'settings'];

function useNow(intervalMs = 15000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function Taskbar() {
  const windows = useStore((s) => s.windows);
  const focusedId = useStore((s) => s.focusedWindowId);
  const openApp = useStore((s) => s.openApp);
  const toggleFromTaskbar = useStore((s) => s.toggleFromTaskbar);
  const settings = useStore((s) => s.settings);
  const unread = useStore((s) => s.notifications.filter((n) => !n.read).length);
  const user = useStore((s) => s.user);

  const startOpen = useUi((s) => s.startOpen);
  const toggleStart = useUi((s) => s.toggleStart);
  const notifOpen = useUi((s) => s.notifOpen);
  const setNotifOpen = useUi((s) => s.setNotifOpen);

  const now = useNow();
  const tb = settings.taskbar;
  const timeStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });

  const otherWindows = windows.filter((w) => !CORE_PINNED.includes(w.appId));

  return (
    <footer
      className={`taskbar pos-${tb.position} align-${tb.align} ${tb.compact ? 'compact' : ''}`}
      style={{ ['--tb-opacity' as string]: tb.opacity }}
      role="toolbar"
      aria-label="Barra de tarefas"
    >
      <button
        className={`start-btn ${startOpen ? 'active' : ''}`}
        onClick={toggleStart}
        aria-label="Menu Iniciar"
        aria-expanded={startOpen}
      >
        <Icon name="flame" size={20} />
        {!tb.compact ? <span>Iniciar</span> : null}
      </button>

      <div className="tb-apps">
        {CORE_PINNED.map((appId) => {
          const win = windows.find((w) => w.appId === appId);
          const active = win && focusedId === win.id && !win.minimized;
          return (
            <button
              key={appId}
              className={`tb-pin ${active ? 'active' : ''} ${win ? 'running' : ''}`}
              onClick={() => (win ? toggleFromTaskbar(win.id) : openApp(appId))}
              title={appId}
              aria-label={`Abrir ${appId}`}
            >
              <AppIcon name={appId} size={26} pack={settings.iconPack} />
            </button>
          );
        })}
      </div>

      {otherWindows.length > 0 ? <div className="tb-sep" /> : null}

      <div className="tb-windows">
        {otherWindows.map((win) => {
          const active = focusedId === win.id && !win.minimized;
          return (
            <button
              key={win.id}
              className={`tb-win ${active ? 'active' : ''} ${win.minimized ? 'minimized' : ''}`}
              onClick={() => toggleFromTaskbar(win.id)}
              title={win.title}
            >
              <AppIcon name={win.appId.startsWith('web:') ? 'globe' : win.appId} size={22} pack={settings.iconPack} />
              {!tb.compact ? <span className="tb-win-label">{win.title}</span> : null}
            </button>
          );
        })}
      </div>

      <div className="tb-spacer" />

      <button
        className="tb-tray-btn"
        onClick={() => useStore.getState().updateSettings({ sounds: { enabled: !settings.sounds.enabled } })}
        title={settings.sounds.enabled ? 'Sons ativados' : 'Sons desativados'}
        aria-label="Alternar sons"
      >
        <Icon name="volume" size={17} />
      </button>

      <button
        className={`tb-tray-btn ${notifOpen ? 'active' : ''}`}
        onClick={() => setNotifOpen(!notifOpen)}
        aria-label={`Notificações (${unread} não lidas)`}
        title="Notificações"
      >
        <Icon name="bell" size={17} />
        {unread > 0 ? <span className="tb-badge">{unread > 9 ? '9+' : unread}</span> : null}
      </button>

      {tb.showClock ? (
        <div className="tb-clock" title={formatDateTime(now)}>
          <b>{timeStr}</b>
          <span>{dateStr}</span>
        </div>
      ) : null}

      <button
        className="tb-user"
        onClick={() => {
          useUi.getState().setStartOpen(false);
          openApp('settings', { section: 'account' });
        }}
        title={user ? user.email : 'Modo visitante'}
        aria-label="Conta"
      >
        <Icon name={user ? 'user' : 'account'} size={17} />
      </button>
    </footer>
  );
}
