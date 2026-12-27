import type { CSSProperties, ReactNode } from 'react';

const ICONS: Record<string, ReactNode> = {
  flame: (
    <path d="M12 2c1 3.5 5.5 5.8 5.5 10.5A5.5 5.5 0 0 1 12 18a5.5 5.5 0 0 1-5.5-5.5C6.5 9.5 8.6 8 9.6 5.4 10 8 12 8.6 12 2Z" />
  ),
  explorer: (
    <>
      <path d="M3 7.5A2 2 0 0 1 5 5.5h3.6l1.8 2H19a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
    </>
  ),
  browser: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.6 2.6 15.4 0 18M12 3c-2.6 2.6-2.6 15.4 0 18" />
    </>
  ),
  store: (
    <>
      <path d="M4 9.5 5.6 4.5h12.8L20 9.5" />
      <path d="M4 9.5a2.6 2.6 0 0 0 5.2 0 2.6 2.6 0 0 0 5.2 0 2.6 2.6 0 0 0 5.2 0" />
      <path d="M5.2 12v7.2h13.6V12" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 5V4a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.4.9Z" />
    </>
  ),
  compat: (
    <>
      <rect x="3" y="4" width="8" height="8" rx="2" />
      <rect x="13" y="12" width="8" height="8" rx="2" />
      <path d="M7 12v3a2 2 0 0 0 2 2h4" />
    </>
  ),
  snake: (
    <>
      <path d="M4 17h9a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h8" />
      <circle cx="17" cy="5" r="1.4" />
    </>
  ),
  breakout: (
    <>
      <rect x="3" y="5" width="6" height="3.4" rx="1" />
      <rect x="10" y="5" width="6" height="3.4" rx="1" />
      <rect x="17" y="5" width="4" height="3.4" rx="1" />
      <circle cx="12" cy="13" r="1.8" />
      <rect x="7" y="18" width="10" height="2.6" rx="1.3" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.6 2.6 15.4 0 18M12 3c-2.6 2.6-2.6 15.4 0 18" />
    </>
  ),
  file: (
    <>
      <path d="M6 3h7l5 5v13H6Z" />
      <path d="M13 3v5h5" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="8.5" cy="10" r="1.5" />
      <path d="m4 17 5-4 4 3 3-2 4 3" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v10m0 0 4-4m-4 4-4-4" />
      <path d="M4 19h16" />
    </>
  ),
  upload: (
    <>
      <path d="M12 16V6m0 0 4 4m-4-4-4 4" />
      <path d="M4 19h16" />
    </>
  ),
  folder: <path d="M3 7.5A2 2 0 0 1 5 5.5h3.6l1.8 2H19a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />,
  app: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
    </>
  ),
  play: <path d="M8 5.5v13l10.5-6.5Z" />,
  edit: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16Z" />
      <path d="m13.5 6.5 4 4" />
    </>
  ),
  system: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
  volume: (
    <>
      <path d="M4 10v4h3l4 3V7l-4 3Z" />
      <path d="M15 9.5a4 4 0 0 1 0 5M17.6 7a7 7 0 0 1 0 10" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  minimize: <path d="M5 12h14" />,
  maximize: <rect x="5" y="5" width="14" height="14" rx="2" />,
  restore: (
    <>
      <rect x="4" y="8" width="11" height="11" rx="2" />
      <path d="M8 8V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 4.5 4.5" />
    </>
  ),
  back: <path d="M15 5 8 12l7 7" />,
  forward: <path d="m9 5 7 7-7 7" />,
  refresh: (
    <>
      <path d="M20 12a8 8 0 1 1-2.6-5.9" />
      <path d="M20 4v5h-5" />
    </>
  ),
  home: (
    <>
      <path d="M4 11 12 4l8 7" />
      <path d="M6 10v10h12V10" />
    </>
  ),
  star: <path d="m12 4 2.5 5.2 5.5.7-4 3.9 1 5.6-5-2.8-5 2.8 1-5.6-4-3.9 5.5-.7Z" />,
  history: (
    <>
      <path d="M4 12a8 8 0 1 0 2.4-5.7" />
      <path d="M4 4v4h4M12 8v4l3 2" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  trash: (
    <>
      <path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13M10 11v6M14 11v6" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3" />
    </>
  ),
  check: <path d="m5 13 4 4 10-10" />,
  bell: (
    <>
      <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2.5h-15Z" />
      <path d="M10 19a2 2 0 0 0 4 0" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>
  ),
  logout: (
    <>
      <path d="M14 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h8" />
      <path d="m16 8 4 4-4 4M20 12h-9" />
    </>
  ),
  cloud: (
    <>
      <path d="M7 18h10a4 4 0 0 0 .6-7.9A6 6 0 0 0 6 9.6 4.2 4.2 0 0 0 7 18Z" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  warning: (
    <>
      <path d="M12 4 3 20h18Z" />
      <path d="M12 10v4M12 17h.01" />
    </>
  ),
  external: (
    <>
      <path d="M14 4h6v6M20 4l-9 9" />
      <path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  power: (
    <>
      <path d="M12 4v8" />
      <path d="M7.5 7a7 7 0 1 0 9 0" />
    </>
  ),
  book: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5Z" />
      <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20" />
    </>
  ),
  bookOpen: (
    <>
      <path d="M12 6.5C10.5 5 8 4.5 4 5v13c4-.5 6.5 0 8 1.5 1.5-1.5 4-2 8-1.5V5c-4-.5-6.5 0-8 1.5Z" />
      <path d="M12 6.5V19.5" />
    </>
  ),
  shield: <path d="M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6Z" />,
  arrowUp: <path d="M12 19V5m0 0-6 6m6-6 6 6" />,
  arrowDown: <path d="M12 5v14m0 0 6-6m-6 6-6-6" />,
  arrowLeft: <path d="M19 12H5m0 0 6-6m-6 6 6 6" />,
  arrowRight: <path d="M5 12h14m0 0-6-6m6 6-6 6" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  palette: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.5 0 2.2-1 2.2-2 0-1.2-1-1.8-1-2.8 0-.8.7-1.2 1.6-1.2H16a5 5 0 0 0 5-5c0-3.9-4-7-9-7Z" />
      <circle cx="8" cy="10" r="1.1" />
      <circle cx="12" cy="7.5" r="1.1" />
      <circle cx="16" cy="10" r="1.1" />
    </>
  ),
  window: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9h18" />
    </>
  ),
  hardDrive: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M7 12h.01M11 12h6" />
    </>
  ),
  account: <circle cx="12" cy="12" r="9" />,
  cloudSync: (
    <>
      <path d="M7 17h10a4 4 0 0 0 .6-7.9A6 6 0 0 0 6 8.6 4.2 4.2 0 0 0 7 17Z" />
      <path d="M12 10v4m0 0 2-2m-2 2-2-2" />
    </>
  )
};

export type IconName = keyof typeof ICONS | string;

export function Icon({
  name,
  size = 18,
  fill = false,
  style,
  className
}: {
  name: IconName;
  size?: number;
  fill?: boolean;
  style?: CSSProperties;
  className?: string;
}) {
  const node = ICONS[name] ?? ICONS.app;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flex: 'none', ...style }}
      className={className}
      aria-hidden="true"
    >
      {node}
    </svg>
  );
}

/** Ícone de aplicativo com cor de gradiente própria. */
const ICON_TONES: Record<string, [string, string]> = {
  explorer: ['#fbbf24', '#f97316'],
  browser: ['#38bdf8', '#6366f1'],
  store: ['#34d399', '#0ea5e9'],
  settings: ['#94a3b8', '#475569'],
  compat: ['#a855f7', '#ec4899'],
  snake: ['#4ade80', '#16a34a'],
  breakout: ['#fb7185', '#f59e0b'],
  globe: ['#38bdf8', '#3b82f6'],
  file: ['#94a3b8', '#64748b'],
  image: ['#fb7185', '#a855f7'],
  download: ['#34d399', '#0d9488'],
  folder: ['#fbbf24', '#eab308'],
  flame: ['#ff9948', '#ff4d6d'],
  play: ['#f43f5e', '#7c3aed'],
  edit: ['#22d3ee', '#3b82f6']
};

export function AppIcon({
  name,
  size = 46,
  pack,
  radius,
  fontSize
}: {
  name: string;
  size?: number;
  pack?: string;
  radius?: number;
  fontSize?: number;
}) {
  const tone = ICON_TONES[name] ?? ['#818cf8', '#4f46e5'];
  return (
    <span
      className="app-icon"
      data-pack={pack ?? 'aurum'}
      style={{
        width: size,
        height: size,
        borderRadius: pack === 'glass' ? '50%' : radius ?? Math.round(size * 0.28),
        fontSize: fontSize ?? Math.round(size * 0.48),
        background:
          pack === 'glass'
            ? `radial-gradient(120% 120% at 30% 20%, ${tone[0]}cc, ${tone[1]}66)`
            : pack === 'flat'
              ? undefined
              : `linear-gradient(150deg, ${tone[0]}, ${tone[1]})`
      }}
    >
      <Icon name={name} size={Math.round(size * 0.55)} />
    </span>
  );
}
