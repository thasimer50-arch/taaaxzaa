import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { AppHost } from '../apps/AppHost';
import { TASKBAR_HEIGHT } from '../os/defaults';
import { useStore, type Rect } from '../os/store';
import type { OsWindow } from '../os/types';
import { clamp } from '../os/util';
import { AppIcon, Icon } from './Icon';

type DragState =
  | { kind: 'move'; startX: number; startY: number; rect: Rect; pointerId: number }
  | { kind: 'resize'; edge: string; startX: number; startY: number; rect: Rect; pointerId: number };

const EDGES = ['n', 's', 'w', 'e', 'nw', 'ne', 'sw', 'se'] as const;

export function WindowFrame({ win, focused }: { win: OsWindow; focused: boolean }) {
  const focusWindow = useStore((s) => s.focusWindow);
  const closeWindow = useStore((s) => s.closeWindow);
  const minimizeWindow = useStore((s) => s.minimizeWindow);
  const toggleMaximize = useStore((s) => s.toggleMaximize);
  const setWindowBounds = useStore((s) => s.setWindowBounds);
  const settings = useStore((s) => s.settings);

  const [live, setLive] = useState<Rect | null>(null);
  const dragRef = useRef<DragState | null>(null);

  const rect: Rect = live ?? { x: win.x, y: win.y, w: win.w, h: win.h };
  const bounds = () => ({
    vw: window.innerWidth,
    vh: window.innerHeight,
    minW: 300,
    minH: 200
  });

  function beginDrag(e: ReactPointerEvent, kind: 'move' | 'resize', edge?: string) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (win.maximized) return;
    focusWindow(win.id);
    const target = e.currentTarget as HTMLElement;
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      /* alguns navegadores móveis não suportam captura */
    }
    dragRef.current = {
      kind,
      edge: edge ?? '',
      startX: e.clientX,
      startY: e.clientY,
      rect: { x: win.x, y: win.y, w: win.w, h: win.h },
      pointerId: e.pointerId
    } as DragState;
    setLive({ x: win.x, y: win.y, w: win.w, h: win.h });
  }

  function onMove(e: ReactPointerEvent) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const { vw, vh, minW, minH } = bounds();
    const maxH = Math.max(200, vh - TASKBAR_HEIGHT);
    if (drag.kind === 'move') {
      const x = clamp(drag.rect.x + dx, -drag.rect.w + 140, Math.max(0, vw - 140));
      const y = clamp(drag.rect.y + dy, settings.taskbar.position === 'top' ? -2 : 0, Math.max(0, vh - TASKBAR_HEIGHT - 36));
      setLive({ x, y, w: drag.rect.w, h: drag.rect.h });
      return;
    }
    const edge = drag.edge;
    let { x, y, w, h } = drag.rect;
    if (edge.includes('e')) w = clamp(drag.rect.w + dx, Math.min(minW, vw), vw - x);
    if (edge.includes('s')) h = clamp(drag.rect.h + dy, Math.min(minH, maxH), maxH - Math.max(0, y));
    if (edge.includes('w')) {
      const newX = clamp(drag.rect.x + dx, 0, drag.rect.x + drag.rect.w - Math.min(minW, vw));
      w = drag.rect.w + (drag.rect.x - newX);
      x = newX;
    }
    if (edge.includes('n')) {
      const topLimit = settings.taskbar.position === 'top' ? TASKBAR_HEIGHT : 0;
      const newY = clamp(drag.rect.y + dy, topLimit, drag.rect.y + drag.rect.h - Math.min(minH, maxH));
      h = drag.rect.h + (drag.rect.y - newY);
      y = newY;
    }
    setLive({ x, y, w, h });
  }

  function endDrag(e: ReactPointerEvent) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    if (live) setWindowBounds(win.id, live);
    setLive(null);
  }

  const style: React.CSSProperties = win.maximized
    ? {
        left: 0,
        right: 0,
        top: settings.taskbar.position === 'top' ? TASKBAR_HEIGHT : 0,
        bottom: settings.taskbar.position === 'top' ? 0 : TASKBAR_HEIGHT,
        zIndex: win.z
      }
    : { left: rect.x, top: rect.y, width: rect.w, height: rect.h, zIndex: win.z };

  return (
    <section
      className={`os-window ${focused ? 'focused' : ''} ${win.maximized ? 'maximized' : ''}`}
      style={{ ...style, display: win.minimized ? 'none' : 'flex' }}
      onPointerDown={() => focusWindow(win.id)}
      aria-label={win.title}
    >
      <header
        className="win-bar"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          beginDrag(e, 'move');
        }}
        onPointerMove={onMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={() => toggleMaximize(win.id)}
      >
        <AppIcon name={win.appId.startsWith('web:') ? 'globe' : win.appId} size={22} pack={settings.iconPack} />
        <span className="win-title">{win.title}</span>
        <button className="win-ctl" onClick={() => minimizeWindow(win.id)} aria-label="Minimizar">
          <Icon name="minimize" size={14} />
        </button>
        <button className="win-ctl" onClick={() => toggleMaximize(win.id)} aria-label="Maximizar ou restaurar">
          <Icon name={win.maximized ? 'restore' : 'maximize'} size={13} />
        </button>
        <button className="win-ctl close" onClick={() => closeWindow(win.id)} aria-label="Fechar">
          <Icon name="close" size={14} />
        </button>
      </header>
      <div className="win-body">
        <AppHost win={win} />
      </div>
      {!win.maximized
        ? EDGES.map((edge) => (
            <div
              key={edge}
              className={`rsz ${edge}`}
              onPointerDown={(e) => beginDrag(e, 'resize', edge)}
              onPointerMove={onMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            />
          ))
        : null}
    </section>
  );
}
