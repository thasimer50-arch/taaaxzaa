import { getCatalogItem, webAppId } from './catalog';
import { DEFAULT_SETTINGS } from './defaults';
import type { AccountUser, InstalledApp, OsSettings, Shortcut } from './types';
import { useStore, type BrowserCollections, type SyncSnapshot } from './store';
import { notify } from './notify';

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(code: string, status: number) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(path, {
    method: init.method ?? 'GET',
    credentials: 'same-origin',
    headers: init.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined
  });
  let data: unknown = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const code = (data as { error?: string } | null)?.error ?? `http_${res.status}`;
    throw new ApiError(code, res.status);
  }
  return data as T;
}

export function describeError(code: string): string {
  switch (code) {
    case 'invalid_email':
      return 'Informe um e-mail válido.';
    case 'weak_password':
      return 'A senha precisa ter pelo menos 8 caracteres.';
    case 'email_in_use':
      return 'Este e-mail já está cadastrado.';
    case 'invalid_credentials':
      return 'E-mail ou senha incorretos.';
    case 'rate_limited':
      return 'Muitas tentativas. Aguarde alguns minutos.';
    case 'state_too_large':
      return 'Os dados sincronizados excedem o limite do servidor.';
    case 'unauthenticated':
      return 'Sessão expirada. Entre novamente.';
    default:
      return code.startsWith('http_') || code === 'network_error'
        ? 'Não foi possível falar com o servidor agora. Tente novamente.'
        : `Falha: ${code}`;
  }
}

function shortcutKey(s: Shortcut): string {
  if (s.target.type === 'app') return `app:${s.target.appId}`;
  if (s.target.type === 'url') return `url:${s.target.url}`;
  return `folder:${s.target.folderId}`;
}

function mergeSettings(local: OsSettings, remote: OsSettings | undefined): OsSettings {
  if (!remote) return local;
  return {
    ...DEFAULT_SETTINGS,
    ...remote,
    ...local,
    taskbar: { ...DEFAULT_SETTINGS.taskbar, ...remote.taskbar, ...local.taskbar },
    widgets: { ...DEFAULT_SETTINGS.widgets, ...remote.widgets, ...local.widgets },
    sounds: { ...DEFAULT_SETTINGS.sounds, ...remote.sounds, ...local.sounds }
  };
}

/** União sem duplicações: local tem prioridade em conflitos. */
export function mergeSnapshots(local: SyncSnapshot, remote: SyncSnapshot | null): SyncSnapshot {
  if (!remote) return local;
  const remoteTouched = remote.touchedAt ?? 0;
  const localTouched = local.touchedAt ?? 0;

  // Em um dispositivo novo (touchedAt = 0) as preferências remotas valem.
  const settings =
    localTouched === 0 && remoteTouched > 0 ? mergeSettings(remote.settings, local.settings) : mergeSettings(local.settings, remote.settings);

  const shortcutMap = new Map<string, Shortcut>();
  for (const s of [...(remote.shortcuts ?? []), ...(local.shortcuts ?? [])]) {
    const key = shortcutKey(s);
    if (!shortcutMap.has(key)) shortcutMap.set(key, s);
  }

  const installed: Record<string, InstalledApp> = {};
  const remoteInstalled = remote.installed ?? {};
  const localInstalled = local.installed ?? {};
  for (const id of new Set([...Object.keys(remoteInstalled), ...Object.keys(localInstalled)])) {
    if (!getCatalogItem(id)) continue;
    const a = localInstalled[id];
    const b = remoteInstalled[id];
    const picked = a && b ? (a.installedAt <= b.installedAt ? a : b) : (a ?? b);
    if (picked) installed[id] = picked;
  }

  const favoriteMap = new Map<string, BrowserCollections['favorites'][number]>();
  for (const f of [...(local.browser?.favorites ?? []), ...(remote.browser?.favorites ?? [])]) {
    if (!favoriteMap.has(f.url)) favoriteMap.set(f.url, f);
  }
  const favorites = Array.from(favoriteMap.values()).sort((a, b) => b.time - a.time).slice(0, 200);

  const historyMap = new Map<string, BrowserCollections['history'][number]>();
  for (const h of [...(local.browser?.history ?? []), ...(remote.browser?.history ?? [])]) {
    if (!historyMap.has(h.id)) historyMap.set(h.id, h);
  }
  const history = Array.from(historyMap.values()).sort((a, b) => b.time - a.time).slice(0, 400);

  return {
    settings,
    shortcuts: Array.from(shortcutMap.values()),
    installed,
    browser: { favorites, history },
    touchedAt: Math.max(localTouched, remoteTouched)
  };
}

function sanitizeSnapshot(input: unknown): SyncSnapshot | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Partial<SyncSnapshot>;
  return {
    settings: mergeSettings(DEFAULT_SETTINGS, raw.settings as OsSettings | undefined),
    shortcuts: Array.isArray(raw.shortcuts) ? raw.shortcuts.filter((s) => s && s.target) : [],
    installed: raw.installed && typeof raw.installed === 'object' ? raw.installed : {},
    browser: {
      favorites: Array.isArray(raw.browser?.favorites) ? raw.browser.favorites : [],
      history: Array.isArray(raw.browser?.history) ? raw.browser.history : []
    },
    touchedAt: typeof raw.touchedAt === 'number' ? raw.touchedAt : 0
  };
}

async function pushSnapshot(snapshot: SyncSnapshot): Promise<void> {
  await api<{ revision: number }>('/api/state', { method: 'PUT', body: { state: snapshot } });
}

let unsubscribe: (() => void) | null = null;
let timer: number | null = null;
let lastPushed = '';

function setError(err: unknown): void {
  const code = err instanceof ApiError ? err.code : 'network_error';
  useStore.getState().setSync({ status: 'error', error: code });
}

function scheduleAutoSync(): void {
  if (timer !== null) window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    timer = null;
    void syncNow(true);
  }, 2200);
}

export function startAutoSync(): void {
  stopAutoSync();
  lastPushed = JSON.stringify(useStore.getState().collectSyncSnapshot());
  unsubscribe = useStore.subscribe((state, prev) => {
    if (!state.user) return;
    if (
      state.settings === prev.settings &&
      state.shortcuts === prev.shortcuts &&
      state.installed === prev.installed &&
      state.browser === prev.browser
    ) {
      return;
    }
    scheduleAutoSync();
  });
}

export function stopAutoSync(): void {
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }
  if (timer !== null) {
    window.clearTimeout(timer);
    timer = null;
  }
}

export interface MergeReport {
  hadRemote: boolean;
  importedShortcuts: number;
  importedInstalled: number;
  importedFavorites: number;
  importedHistory: number;
}

/** Baixa o estado da conta, une com o estado local sem duplicar e envia de volta. */
export async function pullAndMerge(silent = true): Promise<MergeReport> {
  const store = useStore.getState();
  store.setSync({ status: 'syncing', error: null });
  try {
    const res = await api<{ state: unknown }>('/api/state');
    const local = store.collectSyncSnapshot();
    const remote = sanitizeSnapshot(res.state);
    if (!remote) {
      await pushSnapshot(local);
      store.setSync({ status: 'synced', lastSyncAt: Date.now(), error: null });
      lastPushed = JSON.stringify(local);
      return { hadRemote: false, importedShortcuts: 0, importedInstalled: 0, importedFavorites: 0, importedHistory: 0 };
    }
    const merged = mergeSnapshots(local, remote);
    store.applySyncSnapshot(merged);
    await pushSnapshot(merged);
    lastPushed = JSON.stringify(merged);
    store.setSync({ status: 'synced', lastSyncAt: Date.now(), error: null });
    const report: MergeReport = {
      hadRemote: true,
      importedShortcuts: Math.max(0, merged.shortcuts.length - local.shortcuts.length),
      importedInstalled: Math.max(0, Object.keys(merged.installed).length - Object.keys(local.installed).length),
      importedFavorites: Math.max(0, merged.browser.favorites.length - local.browser.favorites.length),
      importedHistory: Math.max(0, merged.browser.history.length - local.browser.history.length)
    };
    if (!silent) notify('Sincronização concluída', `Conta atualizada. ${report.importedShortcuts} atalhos, ${report.importedFavorites} favoritos importados.`, 'success');
    return report;
  } catch (err) {
    setError(err);
    if (!silent) notify('Falha ao sincronizar', describeError(err instanceof ApiError ? err.code : 'network_error'), 'error');
    throw err;
  }
}

export async function syncNow(silent = true): Promise<boolean> {
  const store = useStore.getState();
  if (!store.user) return false;
  const snapshot = store.collectSyncSnapshot();
  const serialized = JSON.stringify(snapshot);
  if (serialized === lastPushed) {
    store.setSync({ status: 'synced', error: null });
    return true;
  }
  store.setSync({ status: 'syncing', error: null });
  try {
    await pushSnapshot(snapshot);
    lastPushed = serialized;
    store.setSync({ status: 'synced', lastSyncAt: Date.now(), error: null });
    if (!silent) notify('Sincronizado', 'Preferências, atalhos e biblioteca salvos na sua conta.', 'success');
    return true;
  } catch (err) {
    setError(err);
    if (!silent) notify('Falha ao sincronizar', describeError(err instanceof ApiError ? err.code : 'network_error'), 'error');
    return false;
  }
}

async function afterAuth(user: AccountUser): Promise<MergeReport> {
  useStore.getState().setUser(user);
  startAutoSync();
  return pullAndMerge(true);
}

export async function registerAccount(email: string, password: string): Promise<MergeReport> {
  const res = await api<{ user: AccountUser }>('/api/auth/register', { method: 'POST', body: { email, password } });
  const report = await afterAuth(res.user);
  notify(
    'Conta criada',
    report.hadRemote
      ? 'Dados do visitante migrados para a conta e unidos aos dados já existentes, sem duplicações.'
      : 'Seus dados de visitante foram enviados para a conta.',
    'success'
  );
  return report;
}

export async function loginAccount(email: string, password: string): Promise<MergeReport> {
  const res = await api<{ user: AccountUser }>('/api/auth/login', { method: 'POST', body: { email, password } });
  const report = await afterAuth(res.user);
  notify('Sessão iniciada', 'Preferências do visitante foram unidas à conta sem duplicações.', 'success');
  return report;
}

export async function logoutAccount(): Promise<void> {
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } catch {
    /* mesmo offline, encerra a sessão local */
  }
  stopAutoSync();
  useStore.getState().setUser(null);
  useStore.getState().setSync({ status: 'idle', lastSyncAt: null, error: null });
  notify('Sessão encerrada', 'O desktop continua disponível no modo visitante.', 'info');
}

export async function initAccountSession(): Promise<void> {
  try {
    const res = await api<{ user: AccountUser }>('/api/auth/me');
    useStore.getState().setUser(res.user);
    startAutoSync();
    await pullAndMerge(true);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      useStore.getState().setUser(null);
    }
  }
}

/** Garante que atalhos de apps Web instalados existam após importar dados. */
export function ensureShortcutsForInstalled(): void {
  const state = useStore.getState();
  for (const catalogId of Object.keys(state.installed)) {
    const item = getCatalogItem(catalogId);
    if (item?.url && item.installable) {
      state.addShortcut(item.name, item.icon, { type: 'app', appId: webAppId(catalogId) });
    }
  }
}
