import type { OsSettings, Shortcut, WallpaperSetting } from './types';

/**
 * Papéis de parede originais criados em CSS (sem dependência de rede).
 * Também existe a opção de importar uma imagem do dispositivo.
 */
export const WALLPAPERS: WallpaperSetting[] = [
  {
    id: 'aurora-fenix',
    name: 'Aurora Fênix',
    kind: 'builtin',
    value:
      'radial-gradient(120% 90% at 18% 12%, rgba(255,122,47,0.55) 0%, rgba(255,122,47,0) 55%), radial-gradient(110% 80% at 82% 88%, rgba(255,64,129,0.38) 0%, rgba(255,64,129,0) 55%), linear-gradient(160deg, #070a14 0%, #111a30 48%, #1b1224 100%)'
  },
  {
    id: 'brasas',
    name: 'Brasas',
    kind: 'builtin',
    value:
      'radial-gradient(90% 70% at 50% 110%, rgba(255,170,61,0.55) 0%, rgba(255,170,61,0) 60%), radial-gradient(60% 50% at 22% 22%, rgba(255,84,56,0.35) 0%, rgba(255,84,56,0) 60%), linear-gradient(200deg, #12070a 0%, #1d0f12 45%, #2a1712 100%)'
  },
  {
    id: 'circuitos',
    name: 'Circuitos',
    kind: 'builtin',
    value:
      'repeating-linear-gradient(0deg, rgba(120,190,255,0.08) 0px, rgba(120,190,255,0.08) 1px, transparent 1px, transparent 46px), repeating-linear-gradient(90deg, rgba(120,190,255,0.08) 0px, rgba(120,190,255,0.08) 1px, transparent 1px, transparent 46px), radial-gradient(80% 60% at 70% 20%, rgba(56,189,248,0.30) 0%, rgba(56,189,248,0) 60%), linear-gradient(140deg, #050a18 0%, #0b1730 55%, #0a1230 100%)'
  },
  {
    id: 'ocaso',
    name: 'Ocaso Digital',
    kind: 'builtin',
    value:
      'radial-gradient(100% 80% at 80% 10%, rgba(168,85,247,0.45) 0%, rgba(168,85,247,0) 58%), radial-gradient(100% 80% at 10% 90%, rgba(251,146,60,0.45) 0%, rgba(251,146,60,0) 58%), linear-gradient(135deg, #0b0618 0%, #1a0f2e 60%, #2a1226 100%)'
  },
  {
    id: 'gelo',
    name: 'Gelo Claro',
    kind: 'builtin',
    value:
      'radial-gradient(100% 80% at 15% 10%, rgba(56,189,248,0.30) 0%, rgba(56,189,248,0) 55%), radial-gradient(100% 80% at 85% 90%, rgba(129,140,248,0.28) 0%, rgba(129,140,248,0) 55%), linear-gradient(160deg, #f4f7ff 0%, #e7edfb 50%, #dfe7f5 100%)'
  },
  {
    id: 'areia',
    name: 'Areia Lunar',
    kind: 'builtin',
    value:
      'radial-gradient(100% 80% at 20% 15%, rgba(251,191,36,0.30) 0%, rgba(251,191,36,0) 55%), radial-gradient(100% 80% at 80% 85%, rgba(244,114,182,0.22) 0%, rgba(244,114,182,0) 55%), linear-gradient(160deg, #fdf8f1 0%, #f4ece2 55%, #ece3d6 100%)'
  }
];

export const ACCENT_PRESETS = ['#ff7a2f', '#ff4d6d', '#a855f7', '#38bdf8', '#22c55e', '#eab308'];

export const DEFAULT_SETTINGS: OsSettings = {
  theme: 'dark',
  accent: '#ff7a2f',
  wallpaper: WALLPAPERS[0],
  iconPack: 'aurum',
  iconSize: 'md',
  showDesktopIcons: true,
  taskbar: {
    position: 'bottom',
    align: 'left',
    compact: false,
    opacity: 0.82,
    showClock: true
  },
  widgets: {
    clock: true,
    system: true,
    notes: true
  },
  notes: '',
  sounds: {
    enabled: true,
    volume: 0.5
  },
  cursor: 'default'
};

export const DEFAULT_SHORTCUTS: Shortcut[] = [
  { id: 'sc-browser', label: 'Fênix Browser', icon: 'browser', target: { type: 'app', appId: 'browser' }, createdAt: 0 },
  { id: 'sc-explorer', label: 'Explorador', icon: 'explorer', target: { type: 'app', appId: 'explorer' }, createdAt: 1 },
  { id: 'sc-store', label: 'Central', icon: 'store', target: { type: 'app', appId: 'store' }, createdAt: 2 },
  { id: 'sc-settings', label: 'Configurações', icon: 'settings', target: { type: 'app', appId: 'settings' }, createdAt: 3 },
  { id: 'sc-snake', label: 'Fênix Cobra', icon: 'snake', target: { type: 'app', appId: 'snake' }, createdAt: 4 },
  { id: 'sc-breakout', label: 'Fênix Blocos', icon: 'breakout', target: { type: 'app', appId: 'breakout' }, createdAt: 5 },
  { id: 'sc-compat', label: 'Compatibilidade', icon: 'compat', target: { type: 'app', appId: 'compat' }, createdAt: 6 }
];

export const TASKBAR_HEIGHT = 54;
