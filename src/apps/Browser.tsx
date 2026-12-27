import { useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from '../components/Icon';
import { exportDownloadItem, saveToDownloads } from '../os/downloads';
import { notify } from '../os/notify';
import { useStore } from '../os/store';
import type { DownloadItem, OsWindow } from '../os/types';
import { formatDateTime, hostnameOf, sanitizeFileName, uid } from '../os/util';

type TabMode = 'home' | 'web' | 'search' | 'reader';
type Panel = 'favs' | 'history' | 'downloads' | null;

interface ReaderResult {
  url: string;
  title: string;
  text: string;
  length: number;
}

interface Tab {
  id: string;
  mode: TabMode;
  url: string;
  title: string;
  query?: string;
  reader?: ReaderResult;
  readerLoading?: boolean;
  readerError?: string;
  back: string[];
  fwd: string[];
}

interface SearchHit {
  title: string;
  desc: string;
  url: string;
}

const QUICK_LINKS: { label: string; url: string; icon: IconName }[] = [
  { label: 'Wikipedia', url: 'https://pt.wikipedia.org/', icon: 'book' },
  { label: 'DuckDuckGo', url: 'https://duckduckgo.com/', icon: 'search' },
  { label: 'OpenStreetMap', url: 'https://www.openstreetmap.org/', icon: 'globe' },
  { label: 'GitHub', url: 'https://github.com/', icon: 'app' },
  { label: 'YouTube', url: 'https://www.youtube.com/', icon: 'play' },
  { label: 'Internet Archive', url: 'https://archive.org/', icon: 'file' }
];

function looksLikeUrl(value: string): boolean {
  const v = value.trim();
  if (!v || /\s/.test(v)) return false;
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return true;
  return /^[^\s/]+\.[a-z]{2,}(\/|$|\?)/i.test(v);
}

function normalizeUrl(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) {
    try {
      return new URL(v).href;
    } catch {
      return null;
    }
  }
  if (looksLikeUrl(v)) {
    try {
      return new URL(`https://${v}`).href;
    } catch {
      return null;
    }
  }
  return null;
}

function addrOf(tab: Tab): string {
  if (tab.mode === 'web' || tab.mode === 'reader') return tab.url;
  if (tab.mode === 'search') return tab.query ?? '';
  return '';
}

function makeHomeTab(): Tab {
  return { id: uid('tab'), mode: 'home', url: '', title: 'Nova aba', back: [], fwd: [] };
}

function makeWebTab(url: string): Tab {
  return { id: uid('tab'), mode: 'web', url, title: hostnameOf(url), back: [], fwd: [] };
}

function describeReader(code: string): string {
  switch (code) {
    case 'blocked_host':
      return 'O endereço aponta para uma rede privada ou local e foi bloqueado por segurança.';
    case 'host_not_found':
      return 'O site não foi encontrado (DNS). Confira o endereço digitado.';
    case 'unsupported_content':
      return 'O conteúdo dessa página não é texto/HTML legível (pode ser imagem, vídeo, PDF ou binário).';
    case 'unsupported_scheme':
    case 'invalid_url':
      return 'Endereço inválido. Use http:// ou https://.';
    case 'rate_limited':
      return 'Muitas leituras em pouco tempo. Aguarde alguns segundos e tente novamente.';
    case 'timeout':
      return 'O site demorou demais para responder.';
    case 'too_many_redirects':
    case 'invalid_redirect':
      return 'O site redirecionou de forma inválida ou repetida.';
    default:
      return 'Não foi possível ler a página agora. Verifique sua conexão ou abra o site em uma aba externa.';
  }
}

async function fetchReader(url: string): Promise<ReaderResult> {
  const res = await fetch(`/api/reader?url=${encodeURIComponent(url)}`);
  const data = (await res.json().catch(() => null)) as (ReaderResult & { error?: string }) | null;
  if (!res.ok || !data || typeof data.text !== 'string') {
    throw new Error(describeReader(data?.error ?? 'unknown'));
  }
  return data;
}

/** Extrai a página via /api/reader ou informa o motivo real da falha. */
function ReaderView({
  tab,
  onRetry,
  onBackToSite,
  onSaveText
}: {
  tab: Tab;
  onRetry: () => void;
  onBackToSite: () => void;
  onSaveText: () => void;
}) {
  if (tab.readerLoading) {
    return (
      <div className="br-error">
        <Icon name="book" size={26} />
        <span className="small-text">Extraindo o conteúdo legível da página…</span>
      </div>
    );
  }
  if (tab.readerError) {
    return (
      <div className="br-error">
        <Icon name="warning" size={26} />
        <h3 style={{ margin: 0 }}>Não foi possível ler a página</h3>
        <span className="small-text" style={{ maxWidth: 440, textAlign: 'center' }}>{tab.readerError}</span>
        <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
          <button className="btn small primary" onClick={onRetry}><Icon name="refresh" size={13} /> Tentar novamente</button>
          <button className="btn small ghost" onClick={onBackToSite}><Icon name="globe" size={13} /> Voltar ao site</button>
          <button className="btn small ghost" onClick={() => window.open(tab.url, '_blank', 'noopener,noreferrer')}><Icon name="external" size={13} /> Abrir fora</button>
        </div>
      </div>
    );
  }
  const reader = tab.reader;
  if (!reader) {
    return (
      <div className="br-error">
        <Icon name="info" size={26} />
        <span className="small-text">Modo leitor indisponível para esta aba.</span>
      </div>
    );
  }
  return (
    <div className="br-reader">
      <article>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap' }}>
          <span className="small-text muted">{hostnameOf(reader.url)} · {reader.length} caracteres</span>
          <div className="row">
            <button className="btn small ghost" onClick={onSaveText}><Icon name="download" size={13} /> Salvar página (.txt)</button>
            <button className="btn small ghost" onClick={() => window.open(reader.url, '_blank', 'noopener,noreferrer')}><Icon name="external" size={13} /> Abrir site</button>
          </div>
        </div>
        <h1>{reader.title || hostnameOf(reader.url)}</h1>
        <p style={{ color: 'var(--muted)', fontSize: 12.5 }}>
          Conteúdo extraído pelo leitor do Fênix Browser (texto legível da página original em {reader.url}).
        </p>
        {reader.text.split(/\n{2,}/).map((para, i) => (
          <p key={i}>{para}</p>
        ))}
      </article>
    </div>
  );
}

function WebView({
  tab,
  reloadKey,
  onReader,
  onReload
}: {
  tab: Tab;
  reloadKey: number;
  onReader: () => void;
  onReload: () => void;
}) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    const timer = window.setTimeout(() => setSlow(true), 5000);
    return () => window.clearTimeout(timer);
  }, [tab.url, reloadKey]);
  return (
    <>
      <iframe
        key={`${tab.url}:${reloadKey}`}
        className="br-frame"
        src={tab.url}
        title={tab.title}
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
        referrerPolicy="no-referrer"
      />
      {slow ? (
        <div className="br-blocked">
          <Icon name="warning" size={15} />
          <span className="grow">
            O site pode ter recusado a incorporação em iframe (restrição do próprio site) ou a conexão está lenta.
          </span>
          <button className="btn small primary" onClick={onReader}><Icon name="book" size={13} /> Modo leitor</button>
          <button className="btn small ghost" onClick={() => window.open(tab.url, '_blank', 'noopener,noreferrer')}><Icon name="external" size={13} /> Abrir fora</button>
          <button className="btn small ghost" onClick={onReload}><Icon name="refresh" size={13} /> Recarregar</button>
        </div>
      ) : null}
    </>
  );
}

function SearchResults({ query, onOpen }: { query: string; onOpen: (url: string) => void }) {
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setHits([]);
    const tryLang = async (lang: string) => {
      const res = await fetch(
        `https://${lang}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=8&format=json&origin=*`
      );
      if (!res.ok) throw new Error('http');
      const data = (await res.json()) as [string, string[], string[], string[]];
      return { titles: data[1] ?? [], descs: data[2] ?? [], urls: data[3] ?? [] };
    };
    const run = async () => {
      let out = await tryLang('pt');
      if (!out.titles.length) out = await tryLang('en');
      return out;
    };
    run()
      .then((out) => {
        if (cancelled) return;
        const list: SearchHit[] = [];
        out.titles.forEach((title, i) => {
          const url = out.urls[i] ?? '';
          if (url) list.push({ title, desc: out.descs[i] ?? '', url });
        });
        setHits(list);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError('A busca aberta não pôde ser concluída agora. Você pode abrir o DuckDuckGo ou digitar um endereço na barra acima.');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  return (
    <div className="br-home">
      <div className="col" style={{ gap: 10, maxWidth: 780, width: '100%', margin: '0 auto' }}>
        <div className="row">
          <Icon name="search" size={16} />
          <h3 style={{ margin: 0, fontSize: 15 }} className="grow">Pesquisa: “{query}”</h3>
          <button className="btn small" onClick={() => onOpen(`https://duckduckgo.com/?q=${encodeURIComponent(query)}`)}>
            <Icon name="external" size={13} /> Abrir busca no DuckDuckGo
          </button>
        </div>
        <span className="small-text muted">
          Resultados abertos da Wikipedia (API pública, funciona sem chave). Para qualquer outro site, digite o endereço completo na barra acima.
        </span>
        {loading ? <span className="small-text">Pesquisando…</span> : null}
        {error ? <span className="small-text" style={{ color: 'var(--warn, #f5a623)' }}>{error}</span> : null}
        {!loading && !error && hits.length === 0 ? <span className="small-text muted">Nenhum resultado encontrado para “{query}”.</span> : null}
        <div className="col" style={{ gap: 6 }}>
          {hits.map((hit) => (
            <button key={hit.url} className="br-list-row" onClick={() => onOpen(hit.url)}>
              <Icon name="book" size={15} />
              <span className="grow">
                <b>{hit.title}</b>
                <small>{hit.desc || hostnameOf(hit.url)}</small>
              </span>
              <Icon name="external" size={13} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function BrowserApp({ win }: { win: OsWindow }) {
  const favorites = useStore((s) => s.browser.favorites);
  const history = useStore((s) => s.browser.history);
  const downloads = useStore((s) => s.downloads);

  const initialUrl = typeof win.params?.url === 'string' ? normalizeUrl(win.params.url) : null;
  const [tabs, setTabs] = useState<Tab[]>(() => [initialUrl ? makeWebTab(initialUrl) : makeHomeTab()]);
  const [activeId, setActiveId] = useState<string>(() => tabs[0].id);
  const [addr, setAddr] = useState<string>(initialUrl ?? '');
  const [panel, setPanel] = useState<Panel>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const lastParamUrl = useRef<string | null>(initialUrl);

  const active = tabs.find((t) => t.id === activeId) ?? tabs[0];
  const isFav = Boolean(active.url && favorites.some((f) => f.url === active.url));

  const updateTab = (id: string, patch: Partial<Tab>) => {
    setTabs((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const recordHistory = (url: string, title: string) => {
    useStore.getState().pushHistory(url, title);
  };

  function navigate(raw: string, tabId: string = activeId) {
    const value = raw.trim();
    const tab = tabs.find((t) => t.id === tabId);
    if (!tab) return;
    const url = normalizeUrl(value);
    if (!url) {
      updateTab(tabId, {
        mode: 'search',
        url: '',
        query: value,
        title: value ? `Pesquisa: ${value}` : 'Nova aba',
        reader: undefined,
        readerError: undefined
      });
      if (tabId === activeId) setAddr(value);
      return;
    }
    const back = tab.mode === 'web' || tab.mode === 'reader' ? [...tab.back, tab.url].slice(-50) : tab.back;
    updateTab(tabId, {
      mode: 'web',
      url,
      title: hostnameOf(url),
      query: undefined,
      reader: undefined,
      readerError: undefined,
      back,
      fwd: []
    });
    if (tabId === activeId) setAddr(url);
    recordHistory(url, hostnameOf(url));
  }

  async function loadReader(tabId: string, url: string) {
    updateTab(tabId, { mode: 'reader', readerLoading: true, readerError: undefined, reader: undefined });
    try {
      const result = await fetchReader(url);
      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId
            ? { ...t, readerLoading: false, reader: result, title: result.title || hostnameOf(url), readerError: undefined }
            : t
        )
      );
      recordHistory(result.url, result.title || hostnameOf(url));
    } catch (err) {
      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId
            ? { ...t, readerLoading: false, readerError: err instanceof Error ? err.message : describeReader('unknown') }
            : t
        )
      );
    }
  }

  // Navega quando outra parte do sistema abre o browser com uma URL (ex.: atalho).
  useEffect(() => {
    const p = typeof win.params?.url === 'string' ? normalizeUrl(win.params.url) : null;
    if (p && p !== lastParamUrl.current) {
      lastParamUrl.current = p;
      navigate(p);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win.params?.url]);

  useEffect(() => {
    if (initialUrl) recordHistory(initialUrl, hostnameOf(initialUrl));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function newTab(raw?: string) {
    const url = raw ? normalizeUrl(raw) : null;
    const tab = url ? makeWebTab(url) : makeHomeTab();
    setTabs((prev) => [...prev, tab]);
    setActiveId(tab.id);
    setAddr(url ?? '');
    if (url) recordHistory(url, hostnameOf(url));
  }

  function activate(id: string) {
    setActiveId(id);
    const t = tabs.find((x) => x.id === id);
    if (t) setAddr(addrOf(t));
  }

  function closeTab(id: string) {
    const idx = tabs.findIndex((t) => t.id === id);
    const next = tabs.filter((t) => t.id !== id);
    if (next.length === 0) {
      const fresh = makeHomeTab();
      setTabs([fresh]);
      setActiveId(fresh.id);
      setAddr('');
      return;
    }
    setTabs(next);
    if (id === activeId) {
      const pick = next[Math.min(idx, next.length - 1)];
      setActiveId(pick.id);
      setAddr(addrOf(pick));
    }
  }

  function goBack() {
    if (!active || active.back.length === 0) return;
    const prev = active.back[active.back.length - 1];
    const canPush = active.mode === 'web' || active.mode === 'reader';
    updateTab(active.id, {
      mode: 'web',
      url: prev,
      title: hostnameOf(prev),
      query: undefined,
      reader: undefined,
      readerError: undefined,
      back: active.back.slice(0, -1),
      fwd: canPush && active.url ? [active.url, ...active.fwd] : active.fwd
    });
    setAddr(prev);
    recordHistory(prev, hostnameOf(prev));
  }

  function goForward() {
    if (!active || active.fwd.length === 0) return;
    const next = active.fwd[0];
    const canPush = active.mode === 'web' || active.mode === 'reader';
    updateTab(active.id, {
      mode: 'web',
      url: next,
      title: hostnameOf(next),
      query: undefined,
      reader: undefined,
      readerError: undefined,
      fwd: active.fwd.slice(1),
      back: canPush && active.url ? [...active.back, active.url].slice(-50) : active.back
    });
    setAddr(next);
    recordHistory(next, hostnameOf(next));
  }

  function openHome() {
    if (!active) return;
    updateTab(active.id, { mode: 'home', url: '', title: 'Nova aba', query: undefined, reader: undefined, readerError: undefined });
    setAddr('');
  }

  function reload() {
    if (active.mode === 'reader' && active.url) {
      void loadReader(active.id, active.url);
    } else if (active.mode === 'web' || active.mode === 'reader') {
      setReloadKey((k) => k + 1);
    }
  }

  function openReader() {
    if (active.url) void loadReader(active.id, active.url);
  }

  function toggleFavorite() {
    const url = active.url;
    if (!url) return;
    if (isFav) {
      useStore.getState().removeFavoriteByUrl(url);
      notify('Favorito removido', hostnameOf(url), 'info');
    } else {
      useStore.getState().addFavorite(active.title || hostnameOf(url), url);
      notify('Favorito adicionado', hostnameOf(url), 'success');
    }
  }

  async function savePageText() {
    const reader = active.reader;
    if (!reader) return;
    const base = sanitizeFileName(reader.title || hostnameOf(reader.url)) || 'pagina';
    const blob = new Blob([`${reader.title}\n${reader.url}\n\n${reader.text}`], { type: 'text/plain;charset=utf-8' });
    try {
      await saveToDownloads(`${base}.txt`, blob, { source: reader.url, exportToDevice: true });
      notify('Página salva em texto', `“${base}.txt” foi salva em Downloads e enviada ao dispositivo.`, 'success');
    } catch (err) {
      notify('Falha ao salvar', err instanceof Error ? err.message : 'Erro desconhecido', 'error');
    }
  }

  async function exportFromDownloads(item: DownloadItem) {
    const ok = await exportDownloadItem(item);
    if (ok) notify('Arquivo exportado', `“${item.name}” foi enviado ao dispositivo.`, 'success');
    else notify('Arquivo indisponível', 'O arquivo original foi removido do armazenamento local.', 'warn');
  }

  return (
    <div className="col" style={{ height: '100%', minHeight: 0, gap: 0 }}>
      <div className="br-tabs">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            className={`br-tab ${tab.id === activeId ? 'active' : ''}`}
            onClick={() => activate(tab.id)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') activate(tab.id);
            }}
          >
            <Icon name={tab.mode === 'home' ? 'home' : tab.mode === 'search' ? 'search' : tab.mode === 'reader' ? 'book' : 'globe'} size={13} />
            <b title={tab.title}>{tab.title}</b>
            <button
              className="x"
              onClick={(e) => {
                e.stopPropagation();
                closeTab(tab.id);
              }}
              aria-label={`Fechar aba ${tab.title}`}
            >
              <Icon name="close" size={11} />
            </button>
          </div>
        ))}
        <button className="btn icon small ghost" style={{ flex: 'none' }} onClick={() => newTab()} aria-label="Nova aba" title="Nova aba">
          <Icon name="plus" size={15} />
        </button>
      </div>

      <div className="br-bar">
        <button className="btn icon small ghost" onClick={goBack} disabled={!active.back.length} title="Voltar" aria-label="Voltar">
          <Icon name="back" size={15} />
        </button>
        <button className="btn icon small ghost" onClick={goForward} disabled={!active.fwd.length} title="Avançar" aria-label="Avançar">
          <Icon name="forward" size={15} />
        </button>
        <button className="btn icon small ghost" onClick={reload} title="Recarregar" aria-label="Recarregar">
          <Icon name="refresh" size={15} />
        </button>
        <button className="btn icon small ghost" onClick={openHome} title="Página inicial" aria-label="Página inicial">
          <Icon name="home" size={15} />
        </button>
        <form
          className="br-url"
          onSubmit={(e) => {
            e.preventDefault();
            navigate(addr);
          }}
        >
          <Icon name={active.mode === 'search' ? 'search' : 'globe'} size={14} />
          <input
            value={addr}
            onChange={(e) => setAddr(e.target.value)}
            placeholder="Pesquise ou digite um endereço da Web…"
            aria-label="Barra de endereço"
            spellCheck={false}
            autoCapitalize="none"
          />
        </form>
        <button
          className="btn icon small ghost"
          onClick={toggleFavorite}
          disabled={!active.url}
          title={isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
          aria-label={isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
          style={isFav ? { color: 'var(--accent)' } : undefined}
        >
          <Icon name="star" size={15} />
        </button>
        <button className="btn icon small ghost" onClick={openReader} disabled={!active.url} title="Modo leitor" aria-label="Modo leitor">
          <Icon name="book" size={15} />
        </button>
        <button
          className={`btn small ${panel === 'favs' ? 'primary' : 'ghost'}`}
          onClick={() => setPanel(panel === 'favs' ? null : 'favs')}
          title="Favoritos"
          aria-label="Gerenciador de favoritos"
        >
          <Icon name="star" size={14} />
        </button>
        <button
          className={`btn small ${panel === 'history' ? 'primary' : 'ghost'}`}
          onClick={() => setPanel(panel === 'history' ? null : 'history')}
          title="Histórico"
          aria-label="Histórico"
        >
          <Icon name="history" size={14} />
        </button>
        <button
          className={`btn small ${panel === 'downloads' ? 'primary' : 'ghost'}`}
          onClick={() => setPanel(panel === 'downloads' ? null : 'downloads')}
          title="Downloads"
          aria-label="Gerenciador de downloads"
        >
          <Icon name="download" size={14} />
        </button>
      </div>

      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        <div className="br-view" style={{ flex: 1, minWidth: 0 }}>
          {active.mode === 'home' ? (
            <div className="br-home">
              <div className="br-home-hero">
                <h2>Fênix Browser</h2>
                <span className="small-text muted">Navegador integrado do Fênix Gamer OS</span>
                <form
                  className="br-big-search"
                  onSubmit={(e) => {
                    e.preventDefault();
                    navigate(addr);
                  }}
                >
                  <Icon name="search" size={15} />
                  <input
                    value={addr}
                    onChange={(e) => setAddr(e.target.value)}
                    placeholder="Pesquise ou digite um endereço…"
                    aria-label="Pesquisa ou endereço"
                    spellCheck={false}
                    autoCapitalize="none"
                  />
                  <button className="btn small primary" type="submit">Ir</button>
                </form>
              </div>
              <div className="small-text muted">Atalhos rápidos</div>
              <div className="br-quick">
                {QUICK_LINKS.map((q) => (
                  <button key={q.url} onClick={() => navigate(q.url)}>
                    <Icon name={q.icon} size={15} />
                    <span>{q.label}</span>
                  </button>
                ))}
              </div>
              <span className="small-text muted" style={{ maxWidth: 620, textAlign: 'center' }}>
                Dica: muitos sites bloqueiam a exibição dentro de iframes (restrição do próprio site). Use o <b>Modo leitor</b> para extrair o texto da página ou abra em uma aba externa.
              </span>
            </div>
          ) : null}

          {active.mode === 'search' ? (
            <SearchResults query={active.query ?? ''} onOpen={(url) => navigate(url, active.id)} />
          ) : null}

          {active.mode === 'reader' ? (
            <ReaderView
              tab={active}
              onRetry={openReader}
              onBackToSite={() =>
                updateTab(active.id, { mode: 'web', reader: undefined, readerError: undefined })
              }
              onSaveText={() => void savePageText()}
            />
          ) : null}

          {active.mode === 'web' ? (
            <WebView key={active.id} tab={active} reloadKey={reloadKey} onReader={openReader} onReload={reload} />
          ) : null}
        </div>

        {panel ? (
          <aside
            style={{
              width: 278,
              flex: 'none',
              borderLeft: '1px solid var(--line)',
              background: 'var(--panel-solid)',
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0
            }}
          >
            <div className="row" style={{ padding: '8px 10px', borderBottom: '1px solid var(--line)' }}>
              <b className="small-text grow">{panel === 'favs' ? 'Favoritos' : panel === 'history' ? 'Histórico' : 'Downloads'}</b>
              {panel === 'history' && history.length > 0 ? (
                <button
                  className="btn small ghost"
                  onClick={() => {
                    useStore.getState().clearHistory();
                    notify('Histórico limpo', 'Todo o histórico de navegação foi removido.', 'info');
                  }}
                >
                  Limpar
                </button>
              ) : null}
              {panel === 'downloads' && downloads.length > 0 ? (
                <button className="btn small ghost" onClick={() => useStore.getState().clearDownloads()}>
                  Limpar
                </button>
              ) : null}
              <button className="btn icon small ghost" onClick={() => setPanel(null)} aria-label="Fechar painel">
                <Icon name="close" size={13} />
              </button>
            </div>
            <div style={{ padding: 6, overflow: 'auto', flex: 1, minHeight: 0 }}>
              {panel === 'favs' ? (
                favorites.length === 0 ? (
                  <span className="small-text muted">Nenhum favorito ainda. Use a estrela na barra para guardar páginas.</span>
                ) : (
                  <div className="col" style={{ gap: 4 }}>
                    {favorites.map((f) => (
                      <div key={f.id} className="row" style={{ gap: 2 }}>
                        <button
                          className="br-list-row grow"
                          onClick={() => {
                            navigate(f.url);
                            setPanel(null);
                          }}
                        >
                          <Icon name="globe" size={14} />
                          <span className="grow">
                            <b>{f.title}</b>
                            <small>{f.url}</small>
                          </span>
                        </button>
                        <button
                          className="btn icon small ghost"
                          onClick={() => useStore.getState().removeFavoriteByUrl(f.url)}
                          aria-label={`Remover favorito ${f.title}`}
                          title="Remover"
                        >
                          <Icon name="trash" size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )
              ) : null}

              {panel === 'history' ? (
                history.length === 0 ? (
                  <span className="small-text muted">Nenhuma página visitada ainda.</span>
                ) : (
                  <div className="col" style={{ gap: 4 }}>
                    {history.map((h) => (
                      <div key={h.id} className="row" style={{ gap: 2 }}>
                        <button
                          className="br-list-row grow"
                          onClick={() => {
                            navigate(h.url);
                            setPanel(null);
                          }}
                        >
                          <Icon name="history" size={14} />
                          <span className="grow">
                            <b>{h.title}</b>
                            <small>{hostnameOf(h.url)} · {formatDateTime(h.time)}</small>
                          </span>
                        </button>
                        <button
                          className="btn icon small ghost"
                          onClick={() => useStore.getState().removeHistory(h.id)}
                          aria-label={`Remover do histórico ${h.title}`}
                          title="Remover"
                        >
                          <Icon name="trash" size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )
              ) : null}

              {panel === 'downloads' ? (
                downloads.length === 0 ? (
                  <span className="small-text muted">Nenhum download ainda. Arquivos baixados pelo Explorador e pelo Modo leitor aparecem aqui.</span>
                ) : (
                  <div className="col" style={{ gap: 4 }}>
                    {downloads.map((d) => (
                      <div key={d.id} className="row" style={{ gap: 2 }}>
                        <button className="br-list-row grow" onClick={() => void exportFromDownloads(d)} title="Salvar novamente no dispositivo">
                          <Icon name="download" size={14} />
                          <span className="grow">
                            <b>{d.name}</b>
                            <small>{formatDateTime(d.time)} · envie ao dispositivo novamente</small>
                          </span>
                        </button>
                        <button
                          className="btn icon small ghost"
                          onClick={() => useStore.getState().removeDownloadRecord(d.id)}
                          aria-label={`Remover registro ${d.name}`}
                          title="Remover registro"
                        >
                          <Icon name="trash" size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )
              ) : null}
            </div>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
