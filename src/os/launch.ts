import { useStore } from './store';
import type { Shortcut, ShortcutTarget } from './types';

/** Abre um atalho ou destino real (app do sistema, URL no Fênix Browser ou pasta). */
export function launchTarget(target: ShortcutTarget): string | null {
  const store = useStore.getState();
  if (target.type === 'app') return store.openApp(target.appId);
  if (target.type === 'url') return store.openApp('browser', { url: target.url });
  return store.openApp('explorer', { folderId: target.folderId });
}

export function launchShortcut(shortcut: Shortcut): string | null {
  return launchTarget(shortcut.target);
}
