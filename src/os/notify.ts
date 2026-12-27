import { playSound } from './audio';
import { useStore } from './store';
import type { Tone } from './types';
import { useUi } from './ui';
import { uid } from './util';

/** Registra uma notificação persistente, mostra um toast e toca o som do sistema. */
export function notify(title: string, body = '', tone: Tone = 'info'): void {
  const id = uid('nt');
  useStore.getState().addNotification({ id, title, body, tone, time: Date.now(), read: false });
  useUi.getState().pushToast({ id, title, body, tone });
  window.setTimeout(() => useUi.getState().dismissToast(id), 5200);
  playSound(tone === 'error' ? 'error' : tone === 'success' ? 'install' : 'notify');
}
