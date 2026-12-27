import { useEffect, useRef } from 'react';
import { Desktop } from './components/Desktop';
import { ContextMenu, NotificationsPanel, Toasts } from './components/Floating';
import { Icon } from './components/Icon';
import { StartMenu } from './components/StartMenu';
import { Taskbar } from './components/Taskbar';
import { Widgets } from './components/Widgets';
import { WindowFrame } from './components/Window';
import { playSound } from './os/audio';
import { TASKBAR_HEIGHT } from './os/defaults';
import { fsInit } from './os/fs';
import { initAccountSession, syncNow } from './os/sync';
import { useStore } from './os/store';
import { useUi } from './os/ui';

const ACCENT_SOFT: Record<string, string> = {};

function accentSoft(hex: string): string {
  const m = hex.replace('#', '');
  if (m.length !== 6) return 'rgba(255,122,47,0.18)';
  const r = parseInt(m.slice(0, 2), 16);
  const g = parseInt(m.slice(2, 4), 16);
  const b = parseInt(m.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, 0.2)`;
}

export default function App() {
  const booted = useUi((s) => s.booted);
  const bootMessage = useUi((s) => s.bootMessage);
  const setBootMessage = useUi((s) => s.setBootMessage);
  const setBooted = useUi((s) => s.setBooted);
  const startOpen = useUi((s) => s.startOpen);
  const notifOpen = useUi((s) => s.notifOpen);
  const setStartOpen = useUi((s) => s.setStartOpen);
  const setNotifOpen = useUi((s) => s.setNotifOpen);

  const settings = useStore((s) => s.settings);
  const windows = useStore((s) => s.windows);
  const focusedWindowId = useStore((s) => s.focusedWindowId);
  const clampWindows = useStore((s) => s.clampWindows);
  const user = useStore((s) => s.user);

  const bootStarted = useRef(false);

  useEffect(() => {
    if (bootStarted.current) return;
    bootStarted.current = true;
    let cancelled = false;
    const run = async () => {
      try {
        setBootMessage('Montando sistema de arquivos local…');
        await fsInit();
        if (cancelled) return;
        setBootMessage('Carregando preferências e conta…');
        await initAccountSession();
        if (cancelled) return;
        setBootMessage('Pronto.');
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        useStore.getState().clampWindows(vw, vh);
      } catch (err) {
        console.error('[Fênix] falha no boot:', err);
        if (!cancelled) setBootMessage('Iniciando em modo compatível…');
      }
      await new Promise((r) => window.setTimeout(r, 420));
      if (cancelled) return;
      setBooted(true);
      playSound('startup');
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [setBootMessage, setBooted]);

  useEffect(() => {
    const onResize = () => clampWindows(window.innerWidth, window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [clampWindows]);

  useEffect(() => {
    if (!booted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStartOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [booted, setStartOpen, setNotifOpen]);

  useEffect(() => {
    const onOnline = () => {
      if (useStore.getState().user) void syncNow();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  useEffect(() => {
    if (!booted || !user) return;
    const t = window.setTimeout(() => void syncNow(), 1200);
    return () => window.clearTimeout(t);
  }, [booted, user?.id]);

  const accent = settings.accent || '#ff7a2f';
  const tbHeight = settings.taskbar.compact ? TASKBAR_HEIGHT - 8 : TASKBAR_HEIGHT;

  return (
    <div
      className="fenix-root"
      data-theme={settings.theme}
      data-cursor={settings.cursor}
      data-iconsize={settings.iconSize}
      data-tbpos={settings.taskbar.position}
      data-tbcompact={settings.taskbar.compact ? 'true' : 'false'}
      data-tbalign={settings.taskbar.align}
      style={
        {
          '--accent': accent,
          '--accent-soft': accentSoft(accent),
          '--tb': `${tbHeight}px`
        } as React.CSSProperties
      }
    >
      {!booted ? (
        <div className="boot-screen" role="status" aria-live="polite">
          <div className="boot-logo">
            <Icon name="flame" size={46} />
          </div>
          <div className="boot-title">FÊNIX GAMER OS</div>
          <div className="boot-msg">{bootMessage}</div>
          <div className="boot-bar">
            <i />
          </div>
        </div>
      ) : (
        <>
          <Desktop />
          <Widgets />
          <div className="window-layer">
            {windows
              .filter((w) => !w.minimized)
              .sort((a, b) => a.z - b.z)
              .map((w) => (
                <WindowFrame key={w.id} win={w} focused={w.id === focusedWindowId} />
              ))}
          </div>
          <Taskbar />
          {startOpen ? <StartMenu /> : null}
          {notifOpen ? <NotificationsPanel /> : null}
          <Toasts />
          <ContextMenu />
        </>
      )}
    </div>
  );
}
