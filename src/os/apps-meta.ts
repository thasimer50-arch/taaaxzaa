import { getCatalogItem, WEB_APP_PREFIX } from './catalog';
import type { AppMeta } from './types';

/** Aplicativos do próprio Fênix Gamer OS (já instalados e executáveis). */
export const BUILTIN_APPS: AppMeta[] = [
  {
    id: 'explorer',
    name: 'Explorador de Arquivos',
    icon: 'explorer',
    description: 'Gerencia pastas e arquivos salvos no navegador.',
    category: 'Sistema',
    defaultSize: { w: 940, h: 600 },
    minSize: { w: 520, h: 360 },
    singleton: true
  },
  {
    id: 'browser',
    name: 'Fênix Browser',
    icon: 'browser',
    description: 'Navegador integrado com abas, favoritos, histórico e downloads.',
    category: 'Internet',
    defaultSize: { w: 1080, h: 700 },
    minSize: { w: 420, h: 340 },
    singleton: false
  },
  {
    id: 'store',
    name: 'Central de Programas e Jogos',
    icon: 'store',
    description: 'Biblioteca de programas, jogos e serviços com instalação real de atalhos.',
    category: 'Sistema',
    defaultSize: { w: 1040, h: 660 },
    minSize: { w: 520, h: 380 },
    singleton: true
  },
  {
    id: 'settings',
    name: 'Configurações do Sistema',
    icon: 'settings',
    description: 'Temas, papel de parede, barra de tarefas, widgets, sons, conta e backup.',
    category: 'Sistema',
    defaultSize: { w: 920, h: 620 },
    minSize: { w: 520, h: 380 },
    singleton: true
  },
  {
    id: 'compat',
    name: 'Compatibilidade & Arquitetura',
    icon: 'compat',
    description: 'Como cada tipo de aplicativo executa e o plano para Linux/Windows (Wine, Box64).',
    category: 'Sistema',
    defaultSize: { w: 880, h: 600 },
    minSize: { w: 420, h: 340 },
    singleton: true
  },
  {
    id: 'snake',
    name: 'Fênix Cobra',
    icon: 'snake',
    description: 'Jogo HTML5 local (Canvas 2D).',
    category: 'Jogos',
    defaultSize: { w: 640, h: 620 },
    minSize: { w: 360, h: 420 },
    singleton: true
  },
  {
    id: 'breakout',
    name: 'Fênix Blocos',
    icon: 'breakout',
    description: 'Jogo HTML5 local (Canvas 2D).',
    category: 'Jogos',
    defaultSize: { w: 720, h: 620 },
    minSize: { w: 360, h: 420 },
    singleton: true
  }
];

export function getBuiltinApp(appId: string): AppMeta | undefined {
  return BUILTIN_APPS.find((app) => app.id === appId);
}

/** Resolve metadados de um appId, incluindo atalhos Web instalados (`web:<id>`). */
export function resolveAppMeta(appId: string): AppMeta | null {
  if (appId.startsWith(WEB_APP_PREFIX)) {
    const item = getCatalogItem(appId.slice(WEB_APP_PREFIX.length));
    if (!item || !item.url) return null;
    return {
      id: appId,
      name: item.name,
      icon: item.icon,
      description: item.description,
      category: item.category,
      defaultSize: { w: 1040, h: 680 },
      minSize: { w: 420, h: 340 },
      singleton: false
    };
  }
  return getBuiltinApp(appId) ?? null;
}
