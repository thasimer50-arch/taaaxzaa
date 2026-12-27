/**
 * Catálogo da Central de Programas e Jogos.
 *
 * Campos importantes:
 *  - run: como o item é executado de verdade
 *      'builtin'             → código do próprio Fênix Gamer OS (executável)
 *      'iframe-web'          → aplicativo Web carregado no Fênix Browser (iframe) ou modo leitor
 *      'streaming-service'   → serviço externo de streaming de jogos (assinatura + site oficial)
 *      'unsupported-browser' → não pode ser executado pelo navegador (exige camada nativa)
 *  - installable: se "instalar" cria um atalho real e executável no sistema
 */

export type CatalogType = 'programa' | 'jogo' | 'streaming' | 'compatibilidade';
export type RunMode = 'builtin' | 'iframe-web' | 'streaming-service' | 'unsupported-browser';

export interface CatalogItem {
  id: string;
  name: string;
  icon: string;
  description: string;
  type: CatalogType;
  category: string;
  developer: string;
  version: string;
  sizeLabel: string;
  url?: string;
  builtinAppId?: string;
  run: RunMode;
  installable: boolean;
  compat: {
    browser: string;
    android11: string;
    notes: string;
  };
}

export const CATALOG: CatalogItem[] = [
  // ── Programas Web (instaláveis como atalhos reais) ───────────────────────────
  {
    id: 'wikipedia',
    name: 'Wikipédia',
    icon: 'globe',
    description: 'Enciclopédia livre. Abre no Fênix Browser com abas, favoritos e histórico.',
    type: 'programa',
    category: 'Referência',
    developer: 'Wikimedia Foundation',
    version: 'Web',
    sizeLabel: '0 KB (atalho Web)',
    url: 'https://pt.wikipedia.org',
    run: 'iframe-web',
    installable: true,
    compat: {
      browser: 'Executável em iframe ou modo leitor',
      android11: 'Compatível (consome memória conforme a página)',
      notes: 'Se o site recusar incorporação, o Fênix Browser oferece o Modo leitor e a abertura em aba externa.'
    }
  },
  {
    id: 'openstreetmap',
    name: 'OpenStreetMap',
    icon: 'globe',
    description: 'Mapas colaborativos. Costuma permitir incorporação e funciona bem em iframe.',
    type: 'programa',
    category: 'Mapas',
    developer: 'OpenStreetMap Foundation',
    version: 'Web',
    sizeLabel: '0 KB (atalho Web)',
    url: 'https://www.openstreetmap.org',
    run: 'iframe-web',
    installable: true,
    compat: {
      browser: 'Executável em iframe',
      android11: 'Compatível; mapas interativos podem consumir mais CPU',
      notes: 'Requer internet. Mapas usam tiles externos.'
    }
  },
  {
    id: 'github',
    name: 'GitHub',
    icon: 'file',
    description: 'Repositórios de código. Instala um atalho que abre o site no navegador integrado.',
    type: 'programa',
    category: 'Desenvolvimento',
    developer: 'GitHub, Inc.',
    version: 'Web',
    sizeLabel: '0 KB (atalho Web)',
    url: 'https://github.com',
    run: 'iframe-web',
    installable: true,
    compat: {
      browser: 'Modo leitor garantido; iframe depende do site',
      android11: 'Compatível',
      notes: 'O GitHub bloqueia incorporação em iframe — use o Modo leitor ou a aba externa.'
    }
  },
  {
    id: 'youtube',
    name: 'YouTube',
    icon: 'play',
    description: 'Vídeos na web. Página inicial bloqueia iframe; vídeos individuais podem ser lidos em modo texto.',
    type: 'programa',
    category: 'Mídia',
    developer: 'Google LLC',
    version: 'Web',
    sizeLabel: '0 KB (atalho Web)',
    url: 'https://www.youtube.com',
    run: 'iframe-web',
    installable: true,
    compat: {
      browser: 'Iframe restrito pelo site; abertura externa recomendada',
      android11: 'Compatível com restrições de reprodução',
      notes: 'Reprodução de vídeo dentro do iframe depende da política do site.'
    }
  },
  {
    id: 'photopea',
    name: 'Photopea',
    icon: 'image',
    description: 'Editor de imagens e PSD no navegador. Um dos apps Web mais pesados do catálogo.',
    type: 'programa',
    category: 'Criação',
    developer: 'Ivan Kutskir',
    version: 'Web',
    sizeLabel: '0 KB (atalho Web)',
    url: 'https://www.photopea.com',
    run: 'iframe-web',
    installable: true,
    compat: {
      browser: 'Executável em iframe quando permitido',
      android11: 'Limitado em tablets; recomendo telas maiores',
      notes: 'Usa bastante memória e CPU — feche janelas pesadas antes de usar.'
    }
  },
  {
    id: 'excalidraw',
    name: 'Excalidraw',
    icon: 'edit',
    description: 'Quadro branco para diagramas. Bom exemplo de app Web leve instalável.',
    type: 'programa',
    category: 'Criação',
    developer: 'Excalidraw',
    version: 'Web',
    sizeLabel: '0 KB (atalho Web)',
    url: 'https://excalidraw.com',
    run: 'iframe-web',
    installable: true,
    compat: {
      browser: 'Executável em iframe',
      android11: 'Compatível',
      notes: 'Atalho abre o Fênix Browser diretamente no aplicativo.'
    }
  },
  {
    id: 'spotify',
    name: 'Spotify Web',
    icon: 'volume',
    description: 'Streaming de música. Exige conta do serviço e pode bloquear iframe.',
    type: 'programa',
    category: 'Mídia',
    developer: 'Spotify AB',
    version: 'Web',
    sizeLabel: '0 KB (atalho Web)',
    url: 'https://open.spotify.com',
    run: 'iframe-web',
    installable: true,
    compat: {
      browser: 'Iframe provavelmente bloqueado; use aba externa',
      android11: 'Compatível com o serviço em si',
      notes: 'A reprodução depende da licença e da conta do usuário no serviço externo.'
    }
  },

  // ── Jogos incluídos (executáveis de verdade, código do próprio OS) ───────────
  {
    id: 'fenix-snake',
    name: 'Fênix Cobra',
    icon: 'snake',
    description: 'Jogo de cobra em HTML5 Canvas, escrito para o Fênix Gamer OS. Setas/WASD e controles na tela.',
    type: 'jogo',
    category: 'Arcade',
    developer: 'Fênix Gamer OS',
    version: '1.0',
    sizeLabel: 'Incluído no sistema',
    builtinAppId: 'snake',
    run: 'builtin',
    installable: false,
    compat: {
      browser: 'Executável (Canvas 2D)',
      android11: 'Compatível com D-pad na tela',
      notes: 'Rodando localmente, sem internet.'
    }
  },
  {
    id: 'fenix-breakout',
    name: 'Fênix Blocos',
    icon: 'breakout',
    description: 'Breakout em HTML5 Canvas com raquete, fases e vidas. Mouse, toque ou teclado.',
    type: 'jogo',
    category: 'Arcade',
    developer: 'Fênix Gamer OS',
    version: '1.0',
    sizeLabel: 'Incluído no sistema',
    builtinAppId: 'breakout',
    run: 'builtin',
    installable: false,
    compat: {
      browser: 'Executável (Canvas 2D)',
      android11: 'Compatível com toque',
      notes: 'Rodando localmente, sem internet.'
    }
  },

  // ── Streaming de jogos (serviços externos, não executáveis localmente) ───────
  {
    id: 'xbox-cloud',
    name: 'Xbox Cloud Gaming',
    icon: 'flame',
    description: 'Streaming de jogos Xbox da nuvem. Requer conta e assinatura do serviço.',
    type: 'streaming',
    category: 'Streaming de jogos',
    developer: 'Microsoft',
    version: 'Web',
    sizeLabel: 'Serviço externo',
    url: 'https://www.xbox.com/play',
    run: 'streaming-service',
    installable: false,
    compat: {
      browser: 'Requer navegador/região suportados; não é executado localmente',
      android11: 'Suporte depende do navegador do dispositivo',
      notes: 'O Fênix Gamer OS apenas abre o site oficial no Fênix Browser. A execução do jogo acontece nos servidores do provedor.'
    }
  },
  {
    id: 'geforce-now',
    name: 'NVIDIA GeForce NOW',
    icon: 'flame',
    description: 'Streaming de jogos da NVIDIA. Requer conta, biblioteca conectada e assinatura.',
    type: 'streaming',
    category: 'Streaming de jogos',
    developer: 'NVIDIA',
    version: 'Web',
    sizeLabel: 'Serviço externo',
    url: 'https://play.geforcenow.com',
    run: 'streaming-service',
    installable: false,
    compat: {
      browser: 'Depende do navegador; a execução ocorre na nuvem',
      android11: 'Suporte depende do navegador do dispositivo',
      notes: 'O Fênix Gamer OS não executa os jogos: apenas abre o site oficial.'
    }
  },
  {
    id: 'amazon-luna',
    name: 'Amazon Luna',
    icon: 'flame',
    description: 'Streaming de jogos da Amazon. Serviço regional, com assinatura própria.',
    type: 'streaming',
    category: 'Streaming de jogos',
    developer: 'Amazon',
    version: 'Web',
    sizeLabel: 'Serviço externo',
    url: 'https://luna.amazon.com',
    run: 'streaming-service',
    installable: false,
    compat: {
      browser: 'Depende do navegador e da região',
      android11: 'Suporte depende do navegador do dispositivo',
      notes: 'A execução ocorre nos servidores da Amazon, não no Fênix Gamer OS.'
    }
  },

  // ── Compatibilidade: não executável no navegador ────────────────────────────
  {
    id: 'sims4',
    name: 'The Sims 4 (Windows)',
    icon: 'compat',
    description: 'Jogo nativo para Windows/EA App. Não é executado no navegador.',
    type: 'compatibilidade',
    category: 'Windows',
    developer: 'Maxis / Electronic Arts',
    version: 'Windows x64',
    sizeLabel: 'Fora do navegador',
    run: 'unsupported-browser',
    installable: false,
    compat: {
      browser: 'Não executável no navegador',
      android11: 'Não executável',
      notes:
        'Executáveis Windows (.exe) precisam de um host nativo (Wine/Proton) sobre o mesmo hardware ou de tradução de arquitetura (Box64 para ARM). Nenhum desses caminhos roda dentro de uma aba. Para usar no Fênix, seria necessário um agente nativo no computador ou uma versão em streaming.'
    }
  },
  {
    id: 'windows-x86',
    name: 'Aplicativos Windows (x86/x64)',
    icon: 'compat',
    description: 'Arquitetura futura: camada de compatibilidade nativa via Wine/Proton + Box64.',
    type: 'compatibilidade',
    category: 'Windows',
    developer: 'Estudo de arquitetura',
    version: 'planejado',
    sizeLabel: 'Fora do navegador',
    run: 'unsupported-browser',
    installable: false,
    compat: {
      browser: 'Não executável no navegador',
      android11: 'Não executável',
      notes:
        'Plano: um shell nativo (Linux) executaria Wine sobre Box64 para traduzir x86->ARM, e o Fênix Gamer OS no navegador só exibiria a janela via streaming/desktop remoto. Sem esse shell nativo, não há execução.'
    }
  },
  {
    id: 'linux-native',
    name: 'Aplicativos Linux nativos',
    icon: 'system',
    description: 'Integração futura com Linux (ELF) usando Box64/FEX e execução no host.',
    type: 'compatibilidade',
    category: 'Linux',
    developer: 'Estudo de arquitetura',
    version: 'planejado',
    sizeLabel: 'Fora do navegador',
    run: 'unsupported-browser',
    installable: false,
    compat: {
      browser: 'Não executável no navegador',
      android11: 'Não executável',
      notes:
        'Binários ELF não são executados por JavaScript. A integração futura prevê um agente Linux local (Box64 para x86_64 em ARM, FEX para x86) expondo janelas ao Fênix.'
    }
  },
  {
    id: 'steam-client',
    name: 'Steam (cliente nativo)',
    icon: 'compat',
    description: 'Cliente desktop da Steam. A versão Web acessa catálogo e comunidade.',
    type: 'compatibilidade',
    category: 'Windows',
    developer: 'Valve',
    version: 'Nativo',
    sizeLabel: 'Fora do navegador',
    run: 'unsupported-browser',
    installable: false,
    compat: {
      browser: 'Não executável no navegador (cliente)',
      android11: 'Não executável',
      notes: 'O site https://store.steampowered.com pode ser aberto no Fênix Browser normalmente; o cliente nativo não.'
    }
  }
];

export function getCatalogItem(id: string): CatalogItem | undefined {
  return CATALOG.find((item) => item.id === id);
}

export const CATALOG_TYPES: { id: CatalogType | 'todos'; label: string }[] = [
  { id: 'todos', label: 'Tudo' },
  { id: 'programa', label: 'Programas' },
  { id: 'jogo', label: 'Jogos' },
  { id: 'streaming', label: 'Streaming' },
  { id: 'compatibilidade', label: 'Compatibilidade' }
];

/** Web apps instaláveis aparecem no OS com o appId `web:<catalogId>`. */
export const WEB_APP_PREFIX = 'web:';

export function webAppId(catalogId: string): string {
  return `${WEB_APP_PREFIX}${catalogId}`;
}
