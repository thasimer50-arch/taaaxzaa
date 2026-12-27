import { useEffect, useMemo, useState } from 'react';
import { BUILTIN_APPS } from '../os/apps-meta';
import { playSound } from '../os/audio';
import { useStore } from '../os/store';
import { useUi } from '../os/ui';
import { formatTime } from '../os/util';
import { AppIcon, Icon } from './Icon';

const PINNED = ['explorer', 'browser', 'store', 'settings'];

function useClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 10000);
    return () => window.clearInterval(t);
  }, []);
  return now;
}

export function Taskbar() {
  const windows = useStore((s) => s.windows);
  const focusedWindowId = useStore((s) => s.focusedWindowId);
  const openApp = useStore((s) => s.openApp);
  const toggleFromTaskbar = useStore((s) => s.toggleFromTaskbar);
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const notifications = useStore((s) => s.notifications);
  const user = useStore((s) => s.user);
  const toasts = useUi((s) => s.toasts);
  const startOpen = useUi((s) => s.startOpen);
  const toggleStart = useUi((s) => s.toggleStart);
  const notifOpen = useUi((s) => s.notifOpen);
  const setNotifOpen = useUi((s) => s.setNotifOpen);
  const now = useClock();

  const unread = notifications.filter((n) => !n.read).length;
  const toastCount = toasts.filter((t) => t.tone === 'error' || t.tone === 'warn').length;

  const items = useMemo(() => {
    const ids: string[] = [...PINNED];
    for (const w of windows) if (!ids.includes(w.appId)) ids.push(w.appId);
    return ids;
  }, [windows]);

  function clickApp(appId: string) {
    const list = useStore
      .getState()
      .windows.filter((w) => w.appId === appId)
      .sort((a, b) => b.z - a.z);
    if (list.length === 0) {
      openApp(appId);
      return;
    }
    const top = list.find((w) => !w.minimized && w.id === focusedWindowId) ?? list.find((w) => w.id === focusedWindowId) ?? list[0];
    toggleFromTaskbar(top.id);
  }

  const dateLabel = new Date(now).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });

  return (
    <footer className="taskbar" role="toolbar" aria-label="Barra de tarefas">
      <button
        className={`tb-start ${startOpen ? 'open' : ''}`}
        onClick={() => {
          playSound('click');
          toggleStart();
        }}
        aria-label="Menu Iniciar"
        aria-expanded={startOpen}
      >
        <AppIcon name="flame" size={26} pack={settings.iconPack} />
        <span>Iniciar</span>
      </button>

      <div className="tb-apps">
        {items.map((appId) => {
          const running = windows.filter((w) => w.appId === appId);
          const active = running.some((w) => w.id === focusedWindowId && !w.minimized);
          const meta = appId.startsWith('web:')
            ? { name: windows.find((w) => w.appId === appId)?.title ?? 'App Web', icon: 'globe' }
            : BUILTIN_APPS.find((a) => a.id === appId) ?? { name: windows.find((w) => w.appId === appId)?.title ?? appId, icon: 'app' };
          const title = running[0]?.title ?? meta.name;
          return (
            <button
              key={appId}
              className={`tb-app ${running.length ? 'running' : ''} ${active ? 'active' : ''}`}
              onClick={() => clickApp(appId)}
              title={title}
              aria-label={title}
            >
              <AppIcon name={meta.icon} size={26} pack={settings.iconPack} />
              <span>{meta.name}</span>
              {running.length > 0 ? <i /> : null}
            </button>
          );
        })}
      </div>

      <div className="tb-right">
        <button
          className="tb-btn"
          title={settings.sounds.enabled ? 'Sons ligados — clique para silenciar' : 'Sons desligados — clique para ativar'}
          aria-label="Alternar sons"
          onClick={() => {
            updateSettings({ sounds: { enabled: !settings.sounds.enabled } });
            playSound('toggle');
          }}
        >
          <Icon name="volume" size={17} />
          {!settings.sounds.enabled ? <span className="badge">off</span> : null}
        </button>
        <button
          className="tb-btn"
          title="Notificações"
          aria-label={`Notificações (${unread} não lidas)`}
          onClick={() => {
            playSound('click');
            setNotifOpen(!notifOpen);
          }}
        >
          <Icon name="bell" size={17} />
          {unread > 0 ? <span className="badge">{unread > 9 ? '9+' : unread}</span> : toastCount > 0 ? <span className="badge">!</span> : null}
        </button>
        {settings.taskbar.showClock ? (
          <div className="tb-clock" title={new Date(now).toLocaleString('pt-BR')}>
            <b>{formatTime(now)}</b>
            <small>{dateLabel}</small>
          </div>
        ) : null}
        <button
          className="tb-btn"
          title={user ? `Conta: ${user.email}` : 'Modo visitante'}
          aria-label="Conta"
          onClick={() => openApp('settings', { page: 'account' })}
        >
          <Icon name={user ? 'user' : 'account'} size={17} />
        </button>
      </div>
    </footer>
  );
}
