import { resolveAppMeta } from '../os/apps-meta';
import { WEB_APP_PREFIX } from '../os/catalog';
import type { OsWindow } from '../os/types';
import { BreakoutApp } from './Breakout';
import { BrowserApp } from './Browser';
import { CompatApp } from './Compat';
import { ExplorerApp } from './Explorer';
import { SettingsApp } from './Settings';
import { SnakeApp } from './Snake';
import { StoreApp } from './Store';
import { WebApp } from './WebApp';

/** Decide qual aplicativo real roda dentro de uma janela do Fênix. */
export function AppHost({ win }: { win: OsWindow }) {
  if (win.appId.startsWith(WEB_APP_PREFIX)) return <WebApp win={win} />;
  switch (win.appId) {
    case 'explorer':
      return <ExplorerApp win={win} />;
    case 'browser':
      return <BrowserApp win={win} />;
    case 'store':
      return <StoreApp />;
    case 'settings':
      return <SettingsApp win={win} />;
    case 'compat':
      return <CompatApp />;
    case 'snake':
      return <SnakeApp />;
    case 'breakout':
      return <BreakoutApp />;
    default: {
      const meta = resolveAppMeta(win.appId);
      return (
        <div className="empty-state" style={{ padding: 28 }}>
          <h3>Aplicativo não disponível</h3>
          <p className="small-text">
            {meta ? `“${meta.name}” não tem um executável registrado neste sistema.` : 'Este atalho aponta para um aplicativo que não existe.'}
          </p>
        </div>
      );
    }
  }
}
