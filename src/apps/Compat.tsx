import { CATALOG, type RunMode } from '../os/catalog';
import { AppIcon } from '../components/Icon';

const RUN_LABEL: Record<RunMode, string> = {
  builtin: 'Executável nativo do Fênix',
  'iframe-web': 'Aplicativo Web real (iframe ou aba externa)',
  'streaming-service': 'Jogo por streaming (requer serviço externo)',
  'unsupported-browser': 'Não executável no navegador'
};

const RUN_CHIP: Record<RunMode, string> = {
  builtin: 'chip ok',
  'iframe-web': 'chip accent',
  'streaming-service': 'chip warn',
  'unsupported-browser': 'chip danger'
};

export function CompatApp() {
  const modes = Object.entries(RUN_LABEL) as [RunMode, string][];
  const unsupported = CATALOG.filter((i) => i.run === 'unsupported-browser');
  const native = CATALOG.filter((i) => i.run === 'streaming-service');

  return (
    <div className="app-main" style={{ padding: 14 }}>
      <div className="col" style={{ gap: 14, maxWidth: 980, margin: '0 auto' }}>
        <div className="set-section">
          <h3>Compatibilidade &amp; arquitetura</h3>
          <p className="small-text" style={{ lineHeight: 1.55 }}>
            O Fênix Gamer OS distingue três estados reais: <b>cadastrado</b> (existe no catálogo),{' '}
            <b>instalado</b> (ganhou atalho executável na área de trabalho e no Menu Iniciar) e{' '}
            <b>executável</b> (roda de fato neste dispositivo). Nada é marcado como instalado sem criar o
            atalho de verdade, e nenhum item é apresentado como executável se o navegador não consegue rodá-lo.
          </p>
        </div>

        <div className="set-section">
          <h3>Como cada categoria executa</h3>
          <div className="grid-cards">
            {modes.map(([mode, label]) => (
              <div key={mode} className="store-card">
                <div className="store-card-head">
                  <span className={RUN_CHIP[mode]}>{RUN_LABEL[mode]}</span>
                </div>
                <p>
                  {mode === 'builtin' &&
                    'O aplicativo faz parte do próprio sistema (janela, armazenamento e UI locais). Funciona offline depois de carregado.'}
                  {mode === 'iframe-web' &&
                    'É um site real aberto dentro de uma janela. Alguns sites exibem X-Frame-Options/CSP e recusam iframe; nesses casos o Fênix oferece o Modo leitor (via servidor) ou abrir em aba externa.'}
                  {mode === 'streaming-service' &&
                    'Depende de um serviço de streaming autorizado com conta e catálogo próprio. O Fênix apenas abre o endereço oficial do serviço no navegador.'}
                  {mode === 'unsupported-browser' &&
                    'Não existe execução realista dentro das limitações de um navegador. O item fica no catálogo apenas como documentação de compatibilidade.'}
                </p>
                <span className="small-text">{CATALOG.filter((i) => i.run === mode).length} item(ns) no catálogo</span>
              </div>
            ))}
          </div>
        </div>

        <div className="set-section">
          <h3>Catálogo com informações de compatibilidade</h3>
          <div className="col" style={{ gap: 8 }}>
            {CATALOG.map((item) => (
              <div key={item.id} className="set-row" style={{ alignItems: 'flex-start' }}>
                <AppIcon name={item.icon} size={38} />
                <div className="grow">
                  <b style={{ fontSize: 13 }}>{item.name}</b>
                  <small>{item.compat.browser}</small>
                  <small>Android 11: {item.compat.android11}</small>
                  <small style={{ marginTop: 4, lineHeight: 1.5 }}>{item.compat.notes}</small>
                </div>
                <div className="col" style={{ gap: 4, alignItems: 'flex-end' }}>
                  <span className={RUN_CHIP[item.run]}>{item.run === 'builtin' ? 'Executável' : item.run === 'unsupported-browser' ? 'Não executável' : 'Web / externo'}</span>
                  <span className="small-text">
                    {item.type} · {item.developer}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="set-section">
          <h3>Plano para Linux e Windows (estudo, não promessa)</h3>
          <div className="set-row" style={{ alignItems: 'flex-start' }}>
            <div className="grow">
              <b>Wine + Box64 (futura versão nativa)</b>
              <small>
                Um jogo ou programa de PC como The Sims 4 <b>não funciona diretamente no navegador</b>. O caminho
                estudado é um shell nativo Linux que execute Wine (camada de compatibilidade Windows) sobre Box64
                (tradução x86-64 → ARM) e exponha a janela ao Fênix via streaming de baixa latência. Enquanto esse
                shell não existir, esses itens permanecem apenas cadastrados como compatibilidade.
              </small>
            </div>
          </div>
          <p className="small-text">
            {native.length} item(ns) dependem de serviço externo e {unsupported.length} estão fora do alcance do navegador.
          </p>
        </div>
      </div>
    </div>
  );
}
