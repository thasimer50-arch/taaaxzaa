# Fênix Gamer OS

Um **desktop funcional que roda no navegador**: área de trabalho com atalhos, janelas que podem ser movidas/redimensionadas/minimizadas/maximizadas, barra de tarefas, Menu Iniciar, notificações, explorador de arquivos persistente, navegador integrado (Fênix Browser), central de programas e jogos, configurações completas, contas com sincronização e PWA opcional.

O projeto foi feito para funcionar em **Windows, Linux, macOS, Android (incluindo Android 11) e tablets**, com foco em simplicidade e baixo consumo de memória: React + TypeScript + Vite no cliente, Express no servidor, IndexedDB no dispositivo para o modo visitante e um banco simples no servidor (JSON ou SQLite) para as contas.

## Arquitetura

```
Navegador (cliente React/TS)
 ├─ Kernel (src/os/)
 │   ├─ store.ts      estado global persistido em IndexedDB (zustand + persist) — preferências, atalhos, janelas, apps instalados, favoritos, histórico, downloads, sessão
 │   ├─ idb.ts        camada de acesso ao IndexedDB (sem dependências externas)
 │   ├─ fs.ts         sistema de arquivos virtual (pastas do sistema, arquivos, busca, uso de espaço)
 │   ├─ defaults.ts   papéis de parede originais (CSS), cores de destaque, atalhos padrão
 │   ├─ catalog.ts    catálogo de programas/jogos com estado real: cadastrado, instalável, executável
 │   ├─ launch.ts     abre apps, atalhos, pastas e URLs
 │   ├─ sync.ts       API de contas, merge sem duplicação (atalhos, favoritos, histórico, apps, preferências)
 │   ├─ backup.ts     exportar/importar backup (.fenixbackup) + reset
 │   ├─ ui.ts/notify.ts/floating: toasts, notificações persistentes, menu de contexto
 │   └─ audio.ts      sons do sistema sintetizados (Web Audio API, sem arquivos externos)
 ├─ Shell (src/components/)
 │   ├─ Desktop.tsx   ícones/atalhos, arrastar, menu de contexto, fundo de tela
 │   ├─ Window.tsx    janelas arrastáveis/redimensionáveis, minimizar/maximizar/fechar
 │   ├─ Taskbar.tsx   barra de tarefas (posição, alinhamento, opacidade, compacta, relógio)
 │   ├─ StartMenu.tsx menu iniciar com busca, fixos, todos os apps e atalhos recém-criados
 │   ├─ Floating.tsx  painel de notificações, toasts, menu de contexto
 │   └─ Widgets.tsx   relógio, monitor do sistema, notas rápidas
 └─ Aplicativos (src/apps/)
     ├─ AppHost.tsx   roteia appId → componente real (nada de tela falsa)
     ├─ Explorer.tsx  explorador de arquivos (pastas Documentos, Imagens, Downloads, Jogos, Programas, Pessoais)
     ├─ Browser.tsx   Fênix Browser: abas, endereço/pesquisa, favoritos, histórico, downloads, modo leitor
     ├─ Store.tsx     Central de programas e jogos (instalar/desinstalar de verdade)
     ├─ Settings.tsx  Configurações do sistema (conta, aparência, barra, widgets, sons, backup, sistema)
     ├─ WebApp.tsx    executa aplicativos Web instalados (iframe com aviso de bloqueio + modo leitor)
     ├─ Compat.tsx    painel de compatibilidade e limites técnicos
     ├─ Snake.tsx     Fênix Cobra (jogo HTML5 jogável)
     └─ Breakout.tsx  Fênix Blocos (jogo HTML5 jogável)

Servidor (server/)
 ├─ index.mjs         sobe o Express em 0.0.0.0:$PORT
 ├─ app.mjs           rotas: /api/health, /api/auth/*, /api/state, /api/reader, estáticos de dist/
 ├─ auth.mjs          senhas com scrypt + salt, sessões, cookies HttpOnly/SameSite
 ├─ reader.mjs        modo leitor: busca páginas públicas e bloqueia destinos internos (anti-SSRF)
 ├─ storage.mjs       escolhe JSON (server/storage-json.mjs) ou SQLite (server/storage-sqlite.mjs)
 └─ storage-*.mjs     persistência de usuários, sessões e estado sincronizado
```

## Tecnologias

- **HTML, CSS e TypeScript** (React 19 + Vite 8 + zustand) — cliente
- **Node.js + Express 5** — servidor da API e dos arquivos estáticos
- **IndexedDB** — armazenamento local do modo visitante (preferências, sistema de arquivos, backups)
- **Banco no servidor** — adapter JSON embutido (zero dependências) ou SQLite quando `node:sqlite` está disponível (`FENIX_DB_TYPE=sqlite`)
- **PWA** — `public/manifest.webmanifest`, `public/sw.js` e ícones em `public/icons/`

## Como rodar

Requisitos: Node.js 20 ou mais novo.

```bash
npm install
npm run build      # tsc --noEmit && vite build
npm start          # servidor Express em http://localhost:3000 (usa PORT se definido)
```

Desenvolvimento com HMR:

```bash
npm run dev:server   # API em http://127.0.0.1:8787
npm run dev          # Vite em http://127.0.0.1:5173 com proxy /api
```

Variáveis de ambiente opcionais:

- `PORT` — porta HTTP do servidor (padrão `3000`; a plataforma de hospedagem define).
- `FENIX_DB` — caminho do arquivo de banco (padrão `data/fenix.db`).
- `FENIX_DB_TYPE` — `json` ou `sqlite` para forçar o adaptador.
- `FENIX_EFFORT` — custo do scrypt (padrão `16384`).

## Testes

```bash
npm test          # suíte de API (health, cadastro/login, estado, anti-SSRF do leitor)
npm run check     # tsc + build + testes de API
```

## Recursos e como funcionam

### Área de trabalho e janelas

- Atalhos na área de trabalho (arraste, clique duplo/toque duplo, menu de contexto, adicionar/remover, ordenar).
- Janelas reais: arraste pelo título, redimensione pelos cantos/bordas, minimize, maximize/restaure, feche; foco e ordem Z.
- Barra de tarefas com botões de janelas abertas, Menu Iniciar, notificações, relógio e configuração de posição/alinhamento/opacidade/compactação.

### Fênix Browser

- Abas múltiplas, barra de endereço e pesquisa.
- Sites reais em iframe quando o site permite; quando um site recusa exibição em iframe (X-Frame-Options/CSP), o Fênix detecta e oferece **abrir em nova aba** ou **usar o modo leitor**.
- **Modo leitor** (`/api/reader`): o servidor busca a página pública (com proteção anti-SSRF, bloqueando `localhost`, faixas privadas e `file://`) e devolve título e texto limpos.
- Favoritos, histórico e gerenciador de downloads (arquivos baixados ficam salvos na pasta Downloads do explorador).
- Busca aberta (Wikipedia) quando o texto digitado não é uma URL.

### Central de programas e jogos

- Catálogo com pesquisa e categorias (programas, jogos, streaming, etc.).
- **Instalar** cria de fato o atalho na área de trabalho e no Menu Iniciar e registra o app como instalado; **desinstalar** remove o registro, o atalho e fecha janelas abertas daquele app.
- Estados diferentes e visíveis: **cadastrado** (existe no catálogo), **instalado** (ganhou atalho executável), **executável** (realmente roda neste dispositivo).
- Nada é marcado como instalado/executável sem funcionar de verdade; itens que dependem do futuro (streaming externo, apps Windows/Linux) são exibidos com o estado real e explicação.

### Contas e armazenamento

- **Modo visitante**: nada de cadastro; tudo salvo no IndexedDB do dispositivo; ao voltar o desktop é restaurado.
- **Modo com conta**: cadastro/login por e-mail e senha (scrypt), sessão por cookie `HttpOnly`; sincronização de preferências, atalhos, apps instalados, favoritos e histórico.
- **Migração sem duplicação**: ao criar/entrar na conta, o cliente mescla o estado local com o da conta usando chaves estáveis (ids de atalhos, appIds, URLs de favoritos), enviando o resultado ao servidor. O que existe nos dois lados vira um único registro.
- **Backup**: exportar `.fenixbackup` (preferências, atalhos, biblioteca, favoritos, histórico, downloads e arquivos do explorador com limites) e importar mesclando sem duplicar. Também é possível apagar todos os dados locais.

### Personalização

- Papéis de parede originais (CSS puro, sem rede) + importar imagens do dispositivo.
- Temas claro/escuro, cor de destaque, estilo e tamanho de ícones, estilo do cursor, sons do sistema (ligar/desligar e volume), barra de tarefas (posição, alinhamento, modo compacto, opacidade, relógio) e widgets (relógio, monitor do sistema, notas — com conteúdo das notas editável).

### Explorador de arquivos

- Pastas do sistema: Documentos, Imagens, Downloads, Jogos, Programas e Arquivos pessoais.
- Criar pasta, importar arquivos do dispositivo, exportar/baixar, renomear, excluir, mover, visualizar imagem/texto, busca global por nome, uso de espaço.
- Respeita as permissões do navegador: o acesso a arquivos só acontece por seletor/arraste do usuário; não existe acesso irrestrito ao disco.

## Limitações técnicas (honestas)

- O Fênix roda dentro do navegador: sites externos podem recusar exibição em iframe; nesses casos use abrir em nova aba ou o modo leitor (que depende do servidor conseguir buscar a página).
- **Jogos de PC e aplicativos Windows/Linux não executam nativamente no navegador.** O Fênix não promete executar The Sims 4 ou similares. A arquitetura foi preparada para uma futura versão nativa com **Wine** (camada de compatibilidade Windows) e **Box64** (tradução ARM→x86_64), documentada na Central e no painel de compatibilidade — mas isso exigiria um runtime nativo fora do escopo de um site.
- Contas sincronizam dados de preferências/browser/atalhos (limite de ~2 MB por envio no servidor); arquivos do explorador ficam locais e viajam pelo backup.
- Downloads ficam na pasta Downloads do explorador e podem ser exportados para o dispositivo pelo navegador.
- O modo leitor depende de acesso à internet a partir do servidor; em hospedagens sem saída de rede ele não funciona.
- PWA/instalação opcional depende do suporte do navegador (`beforeinstallprompt`); iOS usa "Adicionar à Tela de Início".

## Organização e publicação

- Todo o código está em módulos pequenos e comentados (`src/os`, `src/components`, `src/apps`, `server`).
- O repositório pode ser tornado público futuramente; o README documenta instalação e funcionamento.
