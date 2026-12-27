import { useMemo, useState } from 'react';
import { AppIcon, Icon } from '../components/Icon';
import { playSound } from '../os/audio';
import { CATALOG, webAppId, type CatalogItem, type CatalogType } from '../os/catalog';
import { notify } from '../os/notify';
import { useStore } from '../os/store';

type Tab = 'todos' | CatalogType | 'instalados';

const TABS: { id: Tab; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'programa', label: 'Programas' },
  { id: 'jogo', label: 'Jogos' },
  { id: 'streaming', label: 'Streaming' },
  { id: 'compatibilidade', label: 'Compatibilidade' },
  { id: 'instalados', label: 'Instalados' }
];

const TYPE_LABEL: Record<CatalogType, string> = {
  programa: 'Programa',
  jogo: 'Jogo',
  streaming: 'Streaming',
  compatibilidade: 'Compatibilidade'
};

const RUN_LABEL: Record<CatalogItem['run'], string> = {
  builtin: 'Executável local',
  'iframe-web': 'App Web executável',
  'streaming-service': 'Serviço externo',
  'unsupported-browser': 'Fora do navegador'
};

function runTone(run: CatalogItem['run']): string {
  switch (run) {
    case 'builtin':
      return 'ok';
    case 'iframe-web':
      return 'accent';
    case 'streaming-service':
      return 'warn';
    default:
      return 'danger';
  }
}

/**
 * Central de Programas e Jogos. Diferencia com honestidade:
 *  - cadastrado  = existe no catálogo (esta lista);
 *  - instalado   = `installCatalogItem` criou um atalho real no desktop/Menu Iniciar;
 *  - executável  = o modo de execução (local, iframe Web, serviço externo) realmente funciona.
 */
export function StoreApp() {
  const installed = useStore((s) => s.installed);
  const pack = useStore((s) => s.settings.iconPack);
  const openApp = useStore((s) => s.openApp);
  const [tab, setTab] = useState<Tab>('todos');
  const [query, setQuery] = useState('');

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATALOG.filter((item) => {
      if (tab === 'instalados' && !installed[item.id]) return false;
      if (tab !== 'todos' && tab !== 'instalados' && item.type !== tab) return false;
      if (!q) return true;
      return `${item.name} ${item.description} ${item.category} ${item.developer}`.toLowerCase().includes(q);
    });
  }, [tab, query, installed]);

  const installedCount = Object.keys(installed).length;

  const install = (item: CatalogItem) => {
    const ok = useStore.getState().installCatalogItem(item.id);
    if (!ok) {
      notify('Instalação não realizada', 'Este item não é instalável ou já está instalado.', 'warn');
      return;
    }
    playSound('install');
    notify(
      'Instalado de verdade',
      `${item.name} agora tem um atalho executável no desktop e no Menu Iniciar. A janela abre o site oficial ${item.url ?? ''} em iframe, com Modo leitor e abertura externa.`,
      'success'
    );
  };

  const uninstall = (item: CatalogItem) => {
    useStore.getState().uninstallCatalogItem(item.id);
    notify('Aplicativo removido', `O atalho e as janelas de ${item.name} foram removidos.`, 'info');
  };

  const open = (item: CatalogItem) => {
    if (item.run === 'builtin' && item.builtinAppId) {
      openApp(item.builtinAppId);
      return;
    }
    if (installed[item.id]) {
      openApp(webAppId(item.id));
      return;
    }
    if (item.url && item.run !== 'unsupported-browser') {
      openApp('browser', { url: item.url });
      return;
    }
    openApp('compat');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <div className="app-toolbar">
        <div className="cat-tabs">
          {TABS.map((t) => (
            <button key={t.id} className={`cat-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        <span className="grow" />
        <input
          className="input"
          placeholder="Pesquisar por nome, categoria…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ maxWidth: 220 }}
          aria-label="Pesquisar na Central"
        />
      </div>

      <div className="panel-scroll" style={{ padding: '10px 14px 16px' }}>
        <div className="row" style={{ marginBottom: 10 }}>
          <span className="small-text muted">
            {list.length} item(ns) no filtro · {installedCount} instalado(s) como atalho real · {CATALOG.length} cadastrado(s)
            no catálogo
          </span>
        </div>

        {list.length === 0 ? (
          <div className="empty-state">
            <Icon name="store" size={26} />
            <span className="small-text">
              {tab === 'instalados'
                ? 'Nenhum aplicativo instalado ainda. Abra um app Web instalável e use “Instalar atalho”.'
                : 'Nada encontrado com esses filtros.'}
            </span>
          </div>
        ) : (
          <div className="grid-cards">
            {list.map((item) => {
              const isInstalled = Boolean(installed[item.id]);
              return (
                <div key={item.id} className="store-card">
                  <div className="store-card-head">
                    <AppIcon name={item.icon} size={36} pack={pack} />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <h4>{item.name}</h4>
                      <small className="muted">
                        {item.developer} · {TYPE_LABEL[item.type]} · {item.sizeLabel}
                      </small>
                    </div>
                  </div>
                  <p>{item.description}</p>
                  <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                    <span className={`chip ${runTone(item.run)}`}>{RUN_LABEL[item.run]}</span>
                    {isInstalled ? (
                      <span className="chip ok">
                        <Icon name="check" size={11} /> Instalado
                      </span>
                    ) : null}
                    <span className="chip">{item.category}</span>
                  </div>
                  <div className="store-card-foot">
                    {item.run === 'builtin' && item.builtinAppId ? (
                      <button className="btn small primary" onClick={() => open(item)}>
                        <Icon name="play" size={13} /> Abrir
                      </button>
                    ) : item.installable ? (
                      isInstalled ? (
                        <>
                          <button className="btn small primary" onClick={() => open(item)}>
                            <Icon name="play" size={13} /> Abrir
                          </button>
                          <button className="btn small danger" onClick={() => uninstall(item)}>
                            <Icon name="trash" size={13} /> Desinstalar
                          </button>
                        </>
                      ) : (
                        <button className="btn small primary" onClick={() => install(item)}>
                          <Icon name="download" size={13} /> Instalar atalho
                        </button>
                      )
                    ) : item.run === 'streaming-service' && item.url ? (
                      <button className="btn small" onClick={() => open(item)}>
                        <Icon name="external" size={13} /> Abrir site oficial
                      </button>
                    ) : (
                      <button className="btn small ghost" onClick={() => open(item)}>
                        <Icon name="info" size={13} /> Ver compatibilidade
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
