import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { resolveAppMeta } from './apps-meta';
import { webAppId, getCatalogItem } from './catalog';
import { DEFAULT_SETTINGS, DEFAULT_SHORTCUTS, TASKBAR_HEIGHT } from './defaults';
import { idbStateStorage } from './idb';
import type {
  AccountUser,
  DownloadItem,
  FavoriteItem,
  HistoryItem,
  InstalledApp,
  OsNotification,
  OsSettings,
  OsWindow,
  Shortcut,
  ShortcutTarget,
  Tone,
  WallpaperSetting
} from './types';
import { clamp, uid } from './util';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface SyncMeta {
  status: SyncStatus;
  lastSyncAt: number | null;
  error: string | null;
}

export interface BrowserCollections {
  favorites: FavoriteItem[];
  history: HistoryItem[];
}

/** Dados que viajam entre dispositivos / contas. */
export interface SyncSnapshot {
  settings: OsSettings;
  shortcuts: Shortcut[];
  installed: Record<string, InstalledApp>;
  browser: BrowserCollections;
  touchedAt: number;
}

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object ? Partial<T[K]> : T[K];
};

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface OsStore {
  settings: OsSettings;
  shortcuts: Shortcut[];
  windows: OsWindow[];
  focusedWindowId: string | null;
  nextZ: number;
  nextWindowSeq: number;
  installed: Record<string, InstalledApp>;
  notifications: OsNotification[];
  browser: BrowserCollections;
  downloads: DownloadItem[];
  user: AccountUser | null;
  sync: SyncMeta;
  /** Marca a última alteração local em dados sincronizáveis. */
  touchedAt: number;

  openApp: (appId: string, params?: Record<string, unknown>) => string | null;
  closeWindow: (id: string) => void;
  focusWindow: (id: string) => void;
  minimizeWindow: (id: string) => void;
  toggleFromTaskbar: (id: string) => void;
  toggleMaximize: (id: string) => void;
  setWindowBounds: (id: string, rect: Partial<Rect>) => void;
  setWindowTitle: (id: string, title: string) => void;
  minimizeAll: () => void;
  clampWindows: (vw: number, vh: number) => void;

  addShortcut: (label: string, icon: string, target: ShortcutTarget) => boolean;
  removeShortcut: (id: string) => void;
  removeShortcutByTarget: (target: ShortcutTarget) => void;
  sortShortcuts: () => void;

  installCatalogItem: (catalogId: string) => boolean;
  uninstallCatalogItem: (catalogId: string) => void;

  updateSettings: (patch: DeepPartial<OsSettings>) => void;
  setWallpaper: (wallpaper: WallpaperSetting) => void;

  addNotification: (notification: OsNotification) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;

  addFavorite: (title: string, url: string) => void;
  removeFavoriteByUrl: (url: string) => void;
  pushHistory: (url: string, title: string) => void;
  removeHistory: (id: string) => void;
  clearHistory: () => void;

  addDownload: (item: DownloadItem) => void;
  removeDownloadRecord: (id: string) => void;
  clearDownloads: () => void;

  setUser: (user: AccountUser | null) => void;
  setSync: (patch: Partial<SyncMeta>) => void;
  collectSyncSnapshot: () => SyncSnapshot;
  applySyncSnapshot: (snapshot: SyncSnapshot) => void;
  touch: () => void;
}

function targetKey(target: ShortcutTarget): string {
  if (target.type === 'app') return `app:${target.appId}`;
  if (target.type === 'url') return `url:${target.url}`;
  return `folder:${target.folderId}`;
}

function clampRect(rect: Rect, minW: number, minH: number, vw: number, vh: number): Rect {
  const maxW = Math.max(280, vw);
  const maxH = Math.max(220, vh - TASKBAR_HEIGHT);
  const w = clamp(rect.w, Math.min(minW, maxW), maxW);
  const h = clamp(rect.h, Math.min(minH, maxH), maxH);
  const x = clamp(rect.x, -w + 100, Math.max(0, vw - 100));
  const y = clamp(rect.y, 0, Math.max(0, vh - TASKBAR_HEIGHT - 36));
  return { x, y, w, h };
}

function persistFields(state: OsStore) {
  return {
    settings: state.settings,
    shortcuts: state.shortcuts,
    windows: state.windows,
    focusedWindowId: state.focusedWindowId,
    nextZ: state.nextZ,
    nextWindowSeq: state.nextWindowSeq,
    installed: state.installed,
    notifications: state.notifications,
    browser: state.browser,
    downloads: state.downloads,
    user: state.user,
    touchedAt: state.touchedAt
  };
}

export const useStore = create<OsStore>()(
  persist(
    (set, get) => ({
      settings: DEFAULT_SETTINGS,
      shortcuts: DEFAULT_SHORTCUTS,
      windows: [],
      focusedWindowId: null,
      nextZ: 10,
      nextWindowSeq: 0,
      installed: {},
      notifications: [],
      browser: { favorites: [], history: [] },
      downloads: [],
      user: null,
      sync: { status: 'idle', lastSyncAt: null, error: null },
      touchedAt: 0,

      openApp: (appId, params) => {
        const meta = resolveAppMeta(appId);
        if (!meta) return null;
        const state = get();
        const signature = JSON.stringify(params ?? {});
        const existing = state.windows.find(
          (w) => w.appId === appId && JSON.stringify(w.params ?? {}) === signature
        );
        if (existing) {
          const z = state.nextZ + 1;
          set({
            windows: state.windows.map((w) =>
              w.id === existing.id ? { ...w, minimized: false, z } : w
            ),
            focusedWindowId: existing.id,
            nextZ: z
          });
          return existing.id;
        }
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
        const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
        const mobile = vw < 720;
        const desiredW = Math.min(meta.defaultSize.w, Math.max(320, vw - 24));
        const desiredH = Math.min(meta.defaultSize.h, Math.max(260, vh - TASKBAR_HEIGHT - 24));
        const count = state.windows.length;
        const offset = (count % 6) * 26;
        const rect = mobile
          ? { x: 0, y: 0, w: vw, h: vh - TASKBAR_HEIGHT }
          : clampRect(
              {
                x: Math.round((vw - desiredW) / 2) - 60 + offset,
                y: Math.max(16, Math.round((vh - TASKBAR_HEIGHT - desiredH) / 3)) + offset,
                w: desiredW,
                h: desiredH
              },
              meta.minSize?.w ?? 320,
              meta.minSize?.h ?? 240,
              vw,
              vh
            );
        const seq = state.nextWindowSeq + 1;
        const win: OsWindow = {
          id: `win-${seq}`,
          appId,
          title: meta.name,
          ...rect,
          minimized: false,
          maximized: mobile,
          z: state.nextZ + 1,
          params
        };
        set({
          windows: [...state.windows, win],
          focusedWindowId: win.id,
          nextZ: state.nextZ + 1,
          nextWindowSeq: seq
        });
        return win.id;
      },

      closeWindow: (id) => {
        const state = get();
        const remaining = state.windows.filter((w) => w.id !== id);
        const visible = remaining.filter((w) => !w.minimized);
        const top = visible.sort((a, b) => b.z - a.z)[0] ?? null;
        set({
          windows: remaining,
          focusedWindowId: state.focusedWindowId === id ? top?.id ?? null : state.focusedWindowId
        });
      },

      focusWindow: (id) => {
        const state = get();
        const win = state.windows.find((w) => w.id === id);
        if (!win) return;
        const z = state.nextZ + 1;
        set({
          windows: state.windows.map((w) =>
            w.id === id ? { ...w, minimized: false, z } : w
          ),
          focusedWindowId: id,
          nextZ: z
        });
      },

      minimizeWindow: (id) => {
        const state = get();
        const windows = state.windows.map((w) => (w.id === id ? { ...w, minimized: true } : w));
        let focused = state.focusedWindowId;
        if (focused === id) {
          const top = windows
            .filter((w) => !w.minimized)
            .sort((a, b) => b.z - a.z)[0];
          focused = top?.id ?? null;
        }
        set({ windows, focusedWindowId: focused });
      },

      toggleFromTaskbar: (id) => {
        const state = get();
        const win = state.windows.find((w) => w.id === id);
        if (!win) return;
        if (!win.minimized && state.focusedWindowId === id) {
          get().minimizeWindow(id);
        } else {
          get().focusWindow(id);
        }
      },

      toggleMaximize: (id) => {
        const state = get();
        const z = state.nextZ + 1;
        set({
          windows: state.windows.map((w) =>
            w.id === id ? { ...w, maximized: !w.maximized, minimized: false, z } : w
          ),
          focusedWindowId: id,
          nextZ: z
        });
      },

      setWindowBounds: (id, rect) => {
        set((state) => ({
          windows: state.windows.map((w) => (w.id === id ? { ...w, ...rect } : w))
        }));
      },

      setWindowTitle: (id, title) => {
        set((state) => ({
          windows: state.windows.map((w) => (w.id === id && w.title !== title ? { ...w, title } : w))
        }));
      },

      minimizeAll: () => {
        set((state) => ({
          windows: state.windows.map((w) => ({ ...w, minimized: true })),
          focusedWindowId: null
        }));
      },

      clampWindows: (vw, vh) => {
        const mobile = vw < 720;
        set((state) => ({
          windows: state.windows.map((w) => {
            const meta = resolveAppMeta(w.appId);
            if (mobile) {
              return { ...w, maximized: true, x: 0, y: 0, w: vw, h: vh - TASKBAR_HEIGHT };
            }
            if (w.maximized) return w;
            const rect = clampRect(
              { x: w.x, y: w.y, w: w.w, h: w.h },
              meta?.minSize?.w ?? 320,
              meta?.minSize?.h ?? 240,
              vw,
              vh
            );
            return { ...w, ...rect };
          })
        }));
      },

      addShortcut: (label, icon, target) => {
        const state = get();
        if (state.shortcuts.some((s) => targetKey(s.target) === targetKey(target))) return false;
        const shortcut: Shortcut = { id: uid('sc'), label, icon, target, createdAt: Date.now() };
        set({ shortcuts: [...state.shortcuts, shortcut], touchedAt: Date.now() });
        return true;
      },

      removeShortcut: (id) => {
        set((state) => ({
          shortcuts: state.shortcuts.filter((s) => s.id !== id),
          touchedAt: Date.now()
        }));
      },

      removeShortcutByTarget: (target) => {
        const key = targetKey(target);
        set((state) => ({
          shortcuts: state.shortcuts.filter((s) => targetKey(s.target) !== key),
          touchedAt: Date.now()
        }));
      },

      sortShortcuts: () => {
        set((state) => ({
          shortcuts: [...state.shortcuts].sort((a, b) =>
            a.label.localeCompare(b.label, 'pt-BR', { sensitivity: 'base' })
          ),
          touchedAt: Date.now()
        }));
      },

      installCatalogItem: (catalogId) => {
        const item = getCatalogItem(catalogId);
        const state = get();
        if (!item || !item.installable || !item.url || state.installed[catalogId]) return false;
        const installedApp: InstalledApp = { catalogId, installedAt: Date.now() };
        const nextShortcuts = state.shortcuts.some(
          (s) => targetKey(s.target) === `app:${webAppId(catalogId)}`
        )
          ? state.shortcuts
          : [
              ...state.shortcuts,
              {
                id: uid('sc'),
                label: item.name,
                icon: item.icon,
                target: { type: 'app', appId: webAppId(catalogId) },
                createdAt: Date.now()
              } satisfies Shortcut
            ];
        set({
          installed: { ...state.installed, [catalogId]: installedApp },
          shortcuts: nextShortcuts,
          touchedAt: Date.now()
        });
        return true;
      },

      uninstallCatalogItem: (catalogId) => {
        const state = get();
        if (!state.installed[catalogId]) return;
        const nextInstalled = { ...state.installed };
        delete nextInstalled[catalogId];
        const appId = webAppId(catalogId);
        const remainingWindows = state.windows.filter((w) => w.appId !== appId);
        const top = remainingWindows
          .filter((w) => !w.minimized)
          .sort((a, b) => b.z - a.z)[0];
        set({
          installed: nextInstalled,
          shortcuts: state.shortcuts.filter((s) => targetKey(s.target) !== `app:${appId}`),
          windows: remainingWindows,
          focusedWindowId:
            state.focusedWindowId && remainingWindows.some((w) => w.id === state.focusedWindowId)
              ? state.focusedWindowId
              : top?.id ?? null,
          touchedAt: Date.now()
        });
      },

      updateSettings: (patch) => {
        set((state) => ({
          settings: {
            ...state.settings,
            ...patch,
            taskbar: { ...state.settings.taskbar, ...(patch.taskbar ?? {}) },
            widgets: { ...state.settings.widgets, ...(patch.widgets ?? {}) },
            sounds: { ...state.settings.sounds, ...(patch.sounds ?? {}) },
            wallpaper: patch.wallpaper
              ? ({ ...state.settings.wallpaper, ...patch.wallpaper } as WallpaperSetting)
              : state.settings.wallpaper
          },
          touchedAt: Date.now()
        }));
      },

      setWallpaper: (wallpaper) => {
        set((state) => ({
          settings: { ...state.settings, wallpaper },
          touchedAt: Date.now()
        }));
      },

      addNotification: (notification) => {
        set((state) => ({
          notifications: [notification, ...state.notifications].slice(0, 60)
        }));
      },

      markNotificationRead: (id) => {
        set((state) => ({
          notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n))
        }));
      },

      markAllNotificationsRead: () => {
        set((state) => ({ notifications: state.notifications.map((n) => ({ ...n, read: true })) }));
      },

      clearNotifications: () => set({ notifications: [] }),

      addFavorite: (title, url) => {
        const state = get();
        if (state.browser.favorites.some((f) => f.url === url)) return;
        const fav: FavoriteItem = { id: uid('fav'), title, url, time: Date.now() };
        set({
          browser: { ...state.browser, favorites: [fav, ...state.browser.favorites].slice(0, 200) },
          touchedAt: Date.now()
        });
      },

      removeFavoriteByUrl: (url) => {
        set((state) => ({
          browser: {
            ...state.browser,
            favorites: state.browser.favorites.filter((f) => f.url !== url)
          },
          touchedAt: Date.now()
        }));
      },

      pushHistory: (url, title) => {
        const state = get();
        const last = state.browser.history[0];
        if (last && last.url === url && Date.now() - last.time < 8000) return;
        const entry: HistoryItem = { id: uid('his'), url, title, time: Date.now() };
        set({
          browser: { ...state.browser, history: [entry, ...state.browser.history].slice(0, 400) },
          touchedAt: Date.now()
        });
      },

      removeHistory: (id) => {
        set((state) => ({
          browser: { ...state.browser, history: state.browser.history.filter((h) => h.id !== id) },
          touchedAt: Date.now()
        }));
      },

      clearHistory: () => {
        set((state) => ({ browser: { ...state.browser, history: [] }, touchedAt: Date.now() }));
      },

      addDownload: (item) => {
        set((state) => ({ downloads: [item, ...state.downloads].slice(0, 200) }));
      },

      removeDownloadRecord: (id) => {
        set((state) => ({ downloads: state.downloads.filter((d) => d.id !== id) }));
      },

      clearDownloads: () => set({ downloads: [] }),

      setUser: (user) => set({ user }),

      setSync: (patch) => set((state) => ({ sync: { ...state.sync, ...patch } })),

      collectSyncSnapshot: () => {
        const state = get();
        return {
          settings: state.settings,
          shortcuts: state.shortcuts,
          installed: state.installed,
          browser: state.browser,
          touchedAt: state.touchedAt
        };
      },

      applySyncSnapshot: (snapshot) => {
        set((state) => ({
          settings: {
            ...state.settings,
            ...snapshot.settings,
            taskbar: { ...state.settings.taskbar, ...snapshot.settings.taskbar },
            widgets: { ...state.settings.widgets, ...snapshot.settings.widgets },
            sounds: { ...state.settings.sounds, ...snapshot.settings.sounds }
          },
          shortcuts: snapshot.shortcuts,
          installed: snapshot.installed,
          browser: snapshot.browser,
          touchedAt: snapshot.touchedAt
        }));
      },

      touch: () => set({ touchedAt: Date.now() })
    }),
    {
      name: 'fenix-state',
      version: 1,
      storage: createJSONStorage(() => idbStateStorage),
      partialize: (state) => persistFields(state) as unknown as OsStore,
      merge: (persisted, current) => {
        const base = current as OsStore;
        const p = (persisted ?? {}) as Partial<ReturnType<typeof persistFields>>;
        const settings: OsSettings = {
          ...DEFAULT_SETTINGS,
          ...(p.settings ?? {}),
          taskbar: { ...DEFAULT_SETTINGS.taskbar, ...(p.settings?.taskbar ?? {}) },
          widgets: { ...DEFAULT_SETTINGS.widgets, ...(p.settings?.widgets ?? {}) },
          sounds: { ...DEFAULT_SETTINGS.sounds, ...(p.settings?.sounds ?? {}) },
          wallpaper: p.settings?.wallpaper ?? DEFAULT_SETTINGS.wallpaper
        };
        return {
          ...base,
          settings,
          shortcuts: p.shortcuts ?? DEFAULT_SHORTCUTS,
          windows: p.windows ?? [],
          focusedWindowId: p.focusedWindowId ?? null,
          nextZ: p.nextZ ?? 10,
          nextWindowSeq: p.nextWindowSeq ?? 0,
          installed: p.installed ?? {},
          notifications: p.notifications ?? [],
          browser: {
            favorites: p.browser?.favorites ?? [],
            history: p.browser?.history ?? []
          },
          downloads: p.downloads ?? [],
          user: p.user ?? null,
          touchedAt: p.touchedAt ?? 0
        };
      }
    }
  )
);

export type { Tone };
