/** Tipos compartilhados pelo kernel do Fênix Gamer OS. */

export type ThemeMode = 'dark' | 'light';
export type IconPack = 'aurum' | 'flat' | 'glass';
export type IconSize = 'sm' | 'md' | 'lg';
export type CursorStyle = 'default' | 'ember' | 'contrast';
export type Tone = 'info' | 'success' | 'warn' | 'error';

export interface WallpaperSetting {
  id: string;
  name: string;
  kind: 'builtin' | 'custom';
  /** CSS de fundo para papéis nativos, ou data URL para imagens importadas. */
  value: string;
}

export interface OsSettings {
  theme: ThemeMode;
  accent: string;
  wallpaper: WallpaperSetting;
  iconPack: IconPack;
  iconSize: IconSize;
  showDesktopIcons: boolean;
  taskbar: {
    position: 'bottom' | 'top';
    align: 'left' | 'center';
    compact: boolean;
    opacity: number;
    showClock: boolean;
  };
  widgets: {
    clock: boolean;
    system: boolean;
    notes: boolean;
  };
  notes: string;
  sounds: {
    enabled: boolean;
    volume: number;
  };
  cursor: CursorStyle;
}

export type ShortcutTarget =
  | { type: 'app'; appId: string }
  | { type: 'url'; url: string }
  | { type: 'folder'; folderId: string };

export interface Shortcut {
  id: string;
  label: string;
  icon: string;
  target: ShortcutTarget;
  createdAt: number;
}

export interface OsWindow {
  id: string;
  appId: string;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minimized: boolean;
  maximized: boolean;
  z: number;
  params?: Record<string, unknown>;
}

export interface OsNotification {
  id: string;
  title: string;
  body: string;
  tone: Tone;
  time: number;
  read: boolean;
}

export interface FavoriteItem {
  id: string;
  title: string;
  url: string;
  time: number;
}

export interface HistoryItem {
  id: string;
  url: string;
  title: string;
  time: number;
}

export interface DownloadItem {
  id: string;
  name: string;
  size: number;
  mime: string;
  nodeId: string;
  source: string;
  time: number;
}

export interface InstalledApp {
  catalogId: string;
  installedAt: number;
}

export interface AccountUser {
  id: string;
  email: string;
  createdAt: number;
}

export interface FsNode {
  id: string;
  parentId: string | null;
  name: string;
  type: 'folder' | 'file';
  mime: string;
  size: number;
  blob?: Blob;
  createdAt: number;
  modifiedAt: number;
  system?: boolean;
}

export interface AppMeta {
  id: string;
  name: string;
  icon: string;
  description: string;
  category: string;
  defaultSize: { w: number; h: number };
  minSize?: { w: number; h: number };
  singleton?: boolean;
}

export interface WindowParams {
  url?: string;
  folderId?: string;
  section?: string;
  [key: string]: unknown;
}
