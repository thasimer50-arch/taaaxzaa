import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { getCatalogItem, WEB_APP_PREFIX } from '../os/catalog';
import { notify } from '../os/notify';
import { useStore } from '../os/store';
import type { OsWindow } from '../os/types';
import { hostnameOf } from '../os/util';

/**
 * Janela de um aplicativo Web instalado pela Central (atalho real `web:<id>`).
 * Abre o site em iframe; se o site recusar incorporação, oferece alternativas reais.
 */
export function WebApp({ win }: { win: OsWindow }) {
  const catalogId = win.appId.slice(WEB_APP_PREFIX.length);
  const item = getCatalogItem(catalogId);
  const url = item?.url ?? '';
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);
  const installed = useStore((s) => Boolean(s.installed[catalogId]));

  useEffect(() => {
    if (!url) return;
    setLoaded(false);
    setSlow(false);
    const timer = window.setTimeout(() => setSlow(true), 6000);
    return () => window.clearTimeout(timer);
  }, [url, reloadKey]);

  if (!item || !url) {
    return (
      <div className="empty-state" style={{ padding: 28 }}>
        <h3>Atalho Web quebrado</h3>
        <p className="small-text">Este atalho aponta para um aplicativo que não está mais cadastrado no catálogo.</p>
      </div>
    );
  }

  function openInBrowser() {
    useStore.getState().openApp('browser', { url });
    notify('Aberto no Fênix Browser', hostnameOf(url), 'info');
  }

  return (
    <div className="col" style={{ height: '100%', minHeight: 0 }}>
      <div className="app-toolbar">
        <Icon name="globe" size={15} />
        <span className="grow small-text" title={url} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {hostnameOf(url)}
        </span>
        {installed ? <span className="chip ok">Instalado</span> : <span className="chip warn">Sem atalho</span>}
        <button className="btn small ghost" onClick={() => setReloadKey((k) => k + 1)} title="Recarregar">
          <Icon name="minimize" size={13} /> Recarregar
        </button>
        <button className="btn small ghost" onClick={openInBrowser} title="Abrir no Fênix Browser">
          <Icon name="browser" size={13} /> Abrir no navegador
        </button>
        <button className="btn small ghost" onClick={() => window.open(url, '_blank', 'noopener,noreferrer')} title="Abrir em aba externa">
          <Icon name="share" size={13} /> Aba externa
        </button>
      </div>
      <div className="br-view" style={{ position: 'relative', flex: 1, minHeight: 0, padding: 0 }}>
        <iframe
          key={reloadKey}
          ref={frameRef}
          className="br-frame"
          src={url}
          title={item.name}
          onLoad={() => setLoaded(true)}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="no-referrer"
        />
        {!loaded ? (
          <div className="br-blocked" style={{ left: '50%', right: 'auto', transform: 'translateX(-50%)', bottom: 14, maxWidth: '92%' }}>
            <Icon name="globe" size={15} />
            <span className="grow">Carregando {item.name}…</span>
          </div>
        ) : null}
        {slow ? (
          <div className="br-blocked">
            <Icon name="compat" size={15} />
            <span className="grow">
              O site pode estar recusando a incorporação (iframe) ou a conexão está lenta. Isso é uma restrição do próprio site.
            </span>
            <button className="btn small primary" onClick={openInBrowser}>Modo leitor / nova aba</button>
            <button className="btn small ghost" onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}>Abrir fora</button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
