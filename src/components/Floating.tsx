import { useEffect } from 'react';
import { Icon } from './Icon';
import { useStore } from '../os/store';
import { useUi } from '../os/ui';
import { formatDateTime, formatTime } from '../os/util';

export function Toasts() {
  const toasts = useUi((s) => s.toasts);
  const dismiss = useUi((s) => s.dismissToast);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timers = toasts.map((t) => window.setTimeout(() => dismiss(t.id), 5200));
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [toasts, dismiss]);

  if (toasts.length === 0) return null;
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone}`} onPointerDown={() => dismiss(t.id)} role="status">
          <b>{t.title}</b>
          {t.body ? <p>{t.body}</p> : null}
        </div>
      ))}
    </div>
  );
}

export function ContextMenu() {
  const menu = useUi((s) => s.ctxMenu);
  const close = useUi((s) => s.closeCtxMenu);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu, close]);

  if (!menu) return null;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = 200;
  const height = Math.min(420, 14 + menu.items.length * 36);
  const x = Math.min(menu.x, Math.max(6, vw - width - 6));
  const y = Math.min(menu.y, Math.max(6, vh - height - 6));
  return (
    <>
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 79 }}
        onPointerDown={close}
        onContextMenu={(e) => {
          e.preventDefault();
          close();
        }}
      />
      <div className="ctx-menu" style={{ left: x, top: y }} role="menu">
        {menu.items.map((item, idx) => (
          <button
            key={idx}
            disabled={item.disabled}
            className={item.danger ? 'danger' : undefined}
            onClick={() => {
              close();
              item.action();
            }}
            role="menuitem"
          >
            {item.icon ? <Icon name={item.icon} size={15} /> : null}
            {item.label}
          </button>
        ))}
      </div>
    </>
  );
}

export function NotificationsPanel() {
  const notifications = useStore((s) => s.notifications);
  const markRead = useStore((s) => s.markNotificationRead);
  const markAll = useStore((s) => s.markAllNotificationsRead);
  const clear = useStore((s) => s.clearNotifications);
  const setNotifOpen = useUi((s) => s.setNotifOpen);

  return (
    <div className="panel-float" role="dialog" aria-label="Notificações">
      <div className="panel-head">
        <h3>Notificações</h3>
        <div className="row">
          <button className="btn small ghost" onClick={markAll} disabled={notifications.length === 0}>
            Marcar todas como lidas
          </button>
          <button className="btn icon small ghost" onClick={() => setNotifOpen(false)} aria-label="Fechar notificações">
            <Icon name="close" size={14} />
          </button>
        </div>
      </div>
      <div className="panel-scroll">
        {notifications.length === 0 ? (
          <div className="empty-state" style={{ padding: '18px 8px' }}>
            <Icon name="bell" size={22} />
            <span className="small-text">Nenhuma notificação por aqui.</span>
          </div>
        ) : (
          notifications.map((n) => (
            <button key={n.id} className={`notif-item ${n.read ? '' : 'unread'}`} onClick={() => markRead(n.id)}>
              <span className={`dot ${n.tone}`} />
              <span className="grow">
                <b>{n.title}</b>
                {n.body ? <p>{n.body}</p> : null}
                <time title={formatDateTime(n.time)}>{formatTime(n.time)}</time>
              </span>
            </button>
          ))
        )}
      </div>
      {notifications.length > 0 ? (
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn small danger" onClick={clear}>
            <Icon name="trash" size={13} /> Limpar tudo
          </button>
        </div>
      ) : null}
    </div>
  );
}
