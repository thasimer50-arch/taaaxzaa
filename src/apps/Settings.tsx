import { useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from '../components/Icon';
import { ConfirmDialog, Modal } from '../components/Modal';
import { playSound } from '../os/audio';
import { exportBackup, importBackup, resetLocalData, type ImportResult } from '../os/backup';
import { ACCENT_PRESETS, WALLPAPERS } from '../os/defaults';
import { formatBytes, fsUsage } from '../os/fs';
import { notify } from '../os/notify';
import { useStore } from '../os/store';
import {
  describeError,
  loginAccount,
  logoutAccount,
  registerAccount,
  syncNow
} from '../os/sync';
import type { CursorStyle, IconPack, IconSize, OsWindow, ThemeMode, WallpaperSetting } from '../os/types';

type Section = 'account' | 'appearance' | 'desktop' | 'taskbar' | 'widgets' | 'sounds' | 'backup' | 'system';

const SECTIONS: { id: Section; label: string; icon: IconName }[] = [
  { id: 'account', label: 'Conta e sincronização', icon: 'account' },
  { id: 'appearance', label: 'Aparência', icon: 'palette' },
  { id: 'desktop', label: 'Área de trabalho', icon: 'window' },
  { id: 'taskbar', label: 'Barra de tarefas', icon: 'grid' },
  { id: 'widgets', label: 'Widgets e notas', icon: 'clock' },
  { id: 'sounds', label: 'Sons e cursor', icon: 'volume' },
  { id: 'backup', label: 'Backup e dados', icon: 'download' },
  { id: 'system', label: 'Sistema', icon: 'system' }
];

function Row({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="set-row">
      <div style={{ minWidth: 0 }}>
        <div className="set-row-title">{title}</div>
        {hint ? <div className="small-text">{hint}</div> : null}
      </div>
      <div className="set-row-ctl">{children}</div>
    </div>
  );
}

function Seg<T extends string>({
  value,
  options,
  onChange
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg" role="group">
      {options.map((o) => (
        <button
          key={o.value}
          className={o.value === value ? 'on' : ''}
          onClick={() => onChange(o.value)}
          aria-pressed={o.value === value}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      className={`switch ${on ? 'on' : ''}`}
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
    />
  );
}

export function SettingsApp({ win }: { win: OsWindow }) {
  const settings = useStore((s) => s.settings);
  const user = useStore((s) => s.user);
  const sync = useStore((s) => s.sync);
  const updateSettings = useStore((s) => s.updateSettings);
  const setWallpaper = useStore((s) => s.setWallpaper);
  const openApp = useStore((s) => s.openApp);

  const initial = (win.params?.section as Section | undefined) ?? 'account';
  const [section, setSection] = useState<Section>(SECTIONS.some((s) => s.id === initial) ? initial : 'account');
  const [installPrompt, setInstallPrompt] = useState<{ prompt: () => Promise<void> } | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as unknown as { prompt: () => Promise<void> });
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  return (
    <div className="set-layout">
      <nav className="set-nav" aria-label="Seções de configurações">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            className={`set-nav-item ${section === s.id ? 'active' : ''}`}
            onClick={() => setSection(s.id)}
          >
            <Icon name={s.icon} size={16} />
            <span>{s.label}</span>
          </button>
        ))}
      </nav>

      <div className="set-body">
        {section === 'account' ? <AccountSection /> : null}
        {section === 'appearance' ? <AppearanceSection /> : null}
        {section === 'desktop' ? <DesktopSection /> : null}
        {section === 'taskbar' ? <TaskbarSection /> : null}
        {section === 'widgets' ? <WidgetsSection /> : null}
        {section === 'sounds' ? <SoundsSection /> : null}
        {section === 'backup' ? <BackupSection /> : null}
        {section === 'system' ? (
          <SystemSection
            installPrompt={installPrompt}
            openApp={openApp}
            settings={settings}
            user={user}
            sync={sync}
            updateSettings={updateSettings}
            setWallpaper={setWallpaper}
          />
        ) : null}
      </div>
    </div>
  );
}

/* ----------------------------- Conta ----------------------------- */

function AccountSection() {
  const user = useStore((s) => s.user);
  const sync = useStore((s) => s.sync);
  const setUser = useStore((s) => s.setUser);
  const setSync = useStore((s) => s.setSync);

  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setError('');
    setBusy(true);
    try {
      const report = mode === 'register' ? await registerAccount(email.trim(), password) : await loginAccount(email.trim(), password);
      setPassword('');
      const parts: string[] = [];
      if (report.importedShortcuts) parts.push(`${report.importedShortcuts} atalho(s)`);
      if (report.importedInstalled) parts.push(`${report.importedInstalled} app(s) instalado(s)`);
      if (report.importedFavorites) parts.push(`${report.importedFavorites} favorito(s)`);
      if (report.importedHistory) parts.push(`${report.importedHistory} item(ns) de histórico`);
      notify(
        mode === 'register' ? 'Conta criada' : 'Sessão iniciada',
        report.hadRemote && parts.length
          ? `Dados da conta mesclados com este dispositivo: ${parts.join(', ')}.`
          : 'Suas preferências e atalhos deste dispositivo foram enviados para a conta.',
        'success'
      );
    } catch (err) {
      const code = (err as { code?: string; message?: string })?.code ?? (err as Error)?.message ?? 'erro';
      setError(describeError(code));
    } finally {
      setBusy(false);
    }
  }

  async function handleSync() {
    setError('');
    setBusy(true);
    try {
      const ok = await syncNow(false);
      if (ok) notify('Sincronização concluída', 'Preferências, atalhos e biblioteca estão atualizados.', 'success');
      else setError(describeError(useStore.getState().sync.error ?? 'network_error'));
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    try {
      await logoutAccount();
      notify('Sessão encerrada', 'O desktop voltou para o modo visitante neste dispositivo.', 'info');
    } catch {
      setUser(null);
      setSync({ status: 'idle', error: null });
    } finally {
      setBusy(false);
    }
  }

  if (user) {
    const statusLabel =
      sync.status === 'syncing'
        ? 'Sincronizando…'
        : sync.status === 'synced'
          ? 'Tudo sincronizado'
          : sync.status === 'error'
            ? `Falha na sincronização: ${describeError(sync.error ?? 'network_error')}`
            : 'Aguardando sincronização';
    return (
      <>
        <section className="set-section">
          <h3>Conta conectada</h3>
          <div className="row" style={{ gap: 10, alignItems: 'center' }}>
            <div className="account-avatar" aria-hidden="true">
              <Icon name="user" size={18} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 13.5 }}>{user.email}</div>
              <div className="small-text">Conta Fênix sincronizada entre dispositivos.</div>
            </div>
          </div>
          <div className="set-row">
            <div>
              <div className="set-row-title">Estado da sincronização</div>
              <div className="small-text">
                {statusLabel}
                {sync.lastSyncAt ? ` · último envio em ${new Date(sync.lastSyncAt).toLocaleString('pt-BR')}` : ''}
              </div>
            </div>
            <div className="set-row-ctl">
              <button className="btn" onClick={handleSync} disabled={busy || sync.status === 'syncing'}>
                <Icon name="refresh" size={14} /> Sincronizar agora
              </button>
            </div>
          </div>
          <div className="set-row">
            <div>
              <div className="set-row-title">Sair da conta</div>
              <div className="small-text">
                O que está neste dispositivo continua salvo no modo visitante; ao entrar novamente os dados são mesclados sem duplicar.
              </div>
            </div>
            <div className="set-row-ctl">
              <button className="btn ghost" onClick={handleLogout} disabled={busy}>
                <Icon name="logout" size={14} /> Sair
              </button>
            </div>
          </div>
        </section>
      </>
    );
  }

  return (
    <section className="set-section">
      <h3>Modo visitante · criar conta</h3>
      <p className="small-text" style={{ margin: 0, lineHeight: 1.55 }}>
        Você está usando o Fênix como visitante: tudo fica salvo neste navegador (IndexedDB). Ao criar uma conta ou entrar, suas
        preferências, atalhos, biblioteca, tema, papel de parede, favoritos e histórico deste dispositivo são mesclados com os
        dados da conta — sem duplicar registros.
      </p>
      <div className="seg" role="tablist" aria-label="Entrar ou criar conta">
        <button className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')} role="tab" aria-selected={mode === 'register'}>
          Criar conta
        </button>
        <button className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')} role="tab" aria-selected={mode === 'login'}>
          Entrar
        </button>
      </div>
      <div className="field">
        <label htmlFor="acc-email">E-mail</label>
        <input
          id="acc-email"
          className="input"
          type="email"
          autoComplete="email"
          value={email}
          placeholder="voce@exemplo.com"
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="acc-pass">Senha</label>
        <input
          id="acc-pass"
          className="input"
          type="password"
          autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
          value={password}
          placeholder="Mínimo de 8 caracteres"
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void submit();
          }}
        />
      </div>
      {error ? (
        <div className="small-text" role="alert" style={{ color: 'var(--danger)' }}>
          {error}
        </div>
      ) : null}
      <div className="row" style={{ gap: 8 }}>
        <button className="btn primary" onClick={submit} disabled={busy || !email.trim() || password.length < 8}>
          {busy ? 'Aguarde…' : mode === 'register' ? 'Criar conta e sincronizar' : 'Entrar e sincronizar'}
        </button>
      </div>
      <p className="small-text" style={{ margin: 0 }}>
        A conta guarda apenas preferências, atalhos, biblioteca e dados do navegador Fênix (até ~2 MB). Arquivos do explorador
        continuam locais neste dispositivo — use o backup para transferi-los.
      </p>
    </section>
  );
}

function AccountAvatar() {
  return (
    <div className="account-avatar" aria-hidden="true">
      <Icon name="user" size={18} />
    </div>
  );
}

/* --------------------------- Aparência --------------------------- */

function AppearanceSection() {
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const setWallpaper = useStore((s) => s.setWallpaper);
  const [customError, setCustomError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  async function importWallpaper(file: File) {
    setCustomError('');
    if (!file.type.startsWith('image/')) {
      setCustomError('Escolha um arquivo de imagem (PNG, JPG, WebP, GIF).');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setCustomError('Imagem muito grande: use até 4 MB para o papel de parede.');
      return;
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('read_error'));
      reader.readAsDataURL(file);
    }).catch(() => '');
    if (!dataUrl) {
      setCustomError('Não foi possível ler a imagem.');
      return;
    }
    setWallpaper({ id: `custom-${Date.now()}`, name: file.name.replace(/\.[^.]+$/, ''), kind: 'custom', value: dataUrl });
    notify('Papel de parede alterado', `Imagem “${file.name}” aplicada à área de trabalho.`, 'success');
  }

  return (
    <>
      <section className="set-section">
        <h3>Tema</h3>
        <Row title="Modo de cor" hint="Escolha entre o tema escuro e o tema claro.">
          <Seg<ThemeMode>
            value={settings.theme}
            onChange={(v) => updateSettings({ theme: v })}
            options={[
              { value: 'dark', label: 'Escuro' },
              { value: 'light', label: 'Claro' }
            ]}
          />
        </Row>
        <Row title="Cor de destaque" hint="Aplicada em botões, foco de janelas e realces.">
          <div className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            {ACCENT_PRESETS.map((hex) => (
              <button
                key={hex}
                className={`acc-dot ${settings.accent.toLowerCase() === hex.toLowerCase() ? 'on' : ''}`}
                style={{ background: hex }}
                aria-label={`Cor ${hex}`}
                aria-pressed={settings.accent.toLowerCase() === hex.toLowerCase()}
                onClick={() => updateSettings({ accent: hex })}
              />
            ))}
            <input
              className="input"
              type="color"
              aria-label="Cor de destaque personalizada"
              value={settings.accent}
              style={{ width: 40, height: 30, padding: 2 }}
              onChange={(e) => updateSettings({ accent: e.target.value })}
            />
          </div>
        </Row>
      </section>

      <section className="set-section">
        <h3>Papéis de parede</h3>
        <div className="wp-grid">
          {WALLPAPERS.map((wp) => (
            <button
              key={wp.id}
              className={`wp-card ${settings.wallpaper.id === wp.id ? 'on' : ''}`}
              onClick={() => setWallpaper(wp)}
              aria-pressed={settings.wallpaper.id === wp.id}
            >
              <span className="wp-swatch" style={{ backgroundImage: wp.value }} />
              <span className="wp-name">{wp.name}</span>
            </button>
          ))}
          {settings.wallpaper.kind === 'custom' ? (
            <button className="wp-card on" aria-pressed="true" title={settings.wallpaper.name}>
              <span className="wp-swatch" style={{ backgroundImage: `url("${settings.wallpaper.value}")`, backgroundSize: 'cover' }} />
              <span className="wp-name">Imagem importada</span>
            </button>
          ) : null}
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            <Icon name="image" size={14} /> Importar imagem do dispositivo
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void importWallpaper(f);
            }}
          />
          {settings.wallpaper.kind === 'custom' ? (
            <button className="btn ghost" onClick={() => setWallpaper(WALLPAPERS[0])}>
              Remover imagem importada
            </button>
          ) : null}
        </div>
        {customError ? (
          <div className="small-text" role="alert" style={{ color: 'var(--danger)' }}>
            {customError}
          </div>
        ) : null}
      </section>

      <section className="set-section">
        <h3>Ícones</h3>
        <Row title="Estilo dos ícones">
          <Seg<IconPack>
            value={settings.iconPack}
            onChange={(v) => updateSettings({ iconPack: v })}
            options={[
              { value: 'aurum', label: 'Aurum' },
              { value: 'flat', label: 'Plano' },
              { value: 'glass', label: 'Vidro' }
            ]}
          />
        </Row>
        <Row title="Tamanho dos ícones">
          <Seg<IconSize>
            value={settings.iconSize}
            onChange={(v) => updateSettings({ iconSize: v })}
            options={[
              { value: 'sm', label: 'Pequeno' },
              { value: 'md', label: 'Médio' },
              { value: 'lg', label: 'Grande' }
            ]}
          />
        </Row>
      </section>
    </>
  );
}

/* ----------------------- Área de trabalho ----------------------- */

function DesktopSection() {
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  return (
    <section className="set-section">
      <h3>Área de trabalho</h3>
      <Row title="Mostrar ícones e atalhos no desktop" hint="Atalhos continuam disponíveis no Menu Iniciar mesmo quando ocultos.">
        <Switch on={settings.showDesktopIcons} onChange={(v) => updateSettings({ showDesktopIcons: v })} label="Mostrar ícones no desktop" />
      </Row>
      <Row title="Abrir atalhos com dois toques">
        <span className="small-text">No celular/tablet, toque duas vezes para abrir um atalho; no desktop, um clique duplo.</span>
      </Row>
    </section>
  );
}

/* ------------------------ Barra de tarefas ------------------------ */

function TaskbarSection() {
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  return (
    <section className="set-section">
      <h3>Barra de tarefas</h3>
      <Row title="Posição">
        <Seg<'bottom' | 'top'>
          value={settings.taskbar.position}
          onChange={(v) => updateSettings({ taskbar: { position: v } })}
          options={[
            { value: 'bottom', label: 'Inferior' },
            { value: 'top', label: 'Superior' }
          ]}
        />
      </Row>
      <Row title="Alinhamento" hint="Onde ficam os ícones fixos e os botões de janela.">
        <Seg<'left' | 'center'>
          value={settings.taskbar.align}
          onChange={(v) => updateSettings({ taskbar: { align: v } })}
          options={[
            { value: 'left', label: 'Esquerda' },
            { value: 'center', label: 'Centro' }
          ]}
        />
      </Row>
      <Row title="Modo compacto" hint="Barra mais fina, com mais espaço para as janelas.">
        <Switch on={settings.taskbar.compact} onChange={(v) => updateSettings({ taskbar: { compact: v } })} label="Barra compacta" />
      </Row>
      <Row title="Relógio" hint="Mostra hora e data na barra de tarefas.">
        <Switch on={settings.taskbar.showClock} onChange={(v) => updateSettings({ taskbar: { showClock: v } })} label="Mostrar relógio" />
      </Row>
      <Row title="Opacidade da barra">
        <div className="row" style={{ gap: 8, alignItems: 'center' }}>
          <input
            type="range"
            min={0.4}
            max={1}
            step={0.02}
            value={settings.taskbar.opacity}
            aria-label="Opacidade da barra de tarefas"
            onChange={(e) => updateSettings({ taskbar: { opacity: Number(e.target.value) } })}
          />
          <span className="small-text" style={{ width: 38, textAlign: 'right' }}>
            {Math.round(settings.taskbar.opacity * 100)}%
          </span>
        </div>
      </Row>
    </section>
  );
}

/* ------------------------- Widgets e notas ------------------------- */

function WidgetsSection() {
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  return (
    <section className="set-section">
      <h3>Widgets</h3>
      <Row title="Relógio" hint="Relógio e data por extenso no painel de widgets.">
        <Switch on={settings.widgets.clock} onChange={(v) => updateSettings({ widgets: { clock: v } })} label="Widget relógio" />
      </Row>
      <Row title="Monitor do sistema" hint="Uso de memória do navegador, armazenamento local e contagem de janelas.">
        <Switch on={settings.widgets.system} onChange={(v) => updateSettings({ widgets: { system: v } })} label="Widget sistema" />
      </Row>
      <Row title="Notas rápidas" hint="Salvas automaticamente no dispositivo e sincronizadas com a conta.">
        <Switch on={settings.widgets.notes} onChange={(v) => updateSettings({ widgets: { notes: v } })} label="Widget notas" />
      </Row>
      <div className="field">
        <label htmlFor="set-notes">Conteúdo das notas</label>
        <textarea
          id="set-notes"
          className="input"
          rows={4}
          maxLength={4000}
          style={{ resize: 'vertical', height: 'auto', padding: 10 }}
          value={settings.notes}
          placeholder="Escreva lembretes, builds favoritos, atalhos…"
          onChange={(e) => updateSettings({ notes: e.target.value })}
        />
      </div>
    </section>
  );
}

/* -------------------------- Sons e cursor -------------------------- */

function SoundsSection() {
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  return (
    <>
      <section className="set-section">
        <h3>Sons</h3>
        <Row title="Efeitos sonoros" hint="Sons sintetizados pelo sistema (sem arquivos externos).">
          <Switch on={settings.sounds.enabled} onChange={(v) => updateSettings({ sounds: { enabled: v } })} label="Sons do sistema" />
        </Row>
        <Row title="Volume">
          <div className="row" style={{ gap: 8, alignItems: 'center' }}>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sounds.volume}
              aria-label="Volume dos sons do sistema"
              onChange={(e) => updateSettings({ sounds: { volume: Number(e.target.value) } })}
            />
            <span className="small-text" style={{ width: 38, textAlign: 'right' }}>
              {Math.round(settings.sounds.volume * 100)}%
            </span>
          </div>
        </Row>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn" disabled={!settings.sounds.enabled} onClick={() => playSound('notify')}>
            <Icon name="volume" size={14} /> Testar som
          </button>
        </div>
      </section>
      <section className="set-section">
        <h3>Cursor</h3>
        <Row title="Estilo do ponteiro">
          <Seg<CursorStyle>
            value={settings.cursor}
            onChange={(v) => updateSettings({ cursor: v })}
            options={[
              { value: 'default', label: 'Padrão' },
              { value: 'ember', label: 'Brasa' },
              { value: 'contrast', label: 'Contraste' }
            ]}
          />
        </Row>
      </section>
    </>
  );
}

/* ------------------------- Backup e dados ------------------------- */

function BackupSection() {
  const [busy, setBusy] = useState('');
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleExport() {
    setError('');
    setBusy('export');
    try {
      await exportBackup();
      notify('Backup exportado', 'O arquivo .fenixbackup foi enviado para os downloads do seu dispositivo.', 'success');
    } catch {
      setError('Não foi possível gerar o backup.');
    } finally {
      setBusy('');
    }
  }

  async function handleImport(file: File) {
    setError('');
    setImportResult(null);
    setBusy('import');
    try {
      const result = await importBackup(file);
      setImportResult(result);
      notify('Backup restaurado', `${result.filesRestored} arquivo(s) restaurado(s) no explorador.`, 'success');
    } catch (err) {
      const code = (err as Error).message;
      setError(
        code === 'invalid_backup'
          ? 'Arquivo inválido: selecione um backup exportado pelo Fênix Gamer OS.'
          : code === 'unsupported_backup'
            ? 'Este backup foi criado por uma versão mais nova e não pode ser lido aqui.'
            : 'Não foi possível importar o backup.'
      );
    } finally {
      setBusy('');
    }
  }

  async function handleReset() {
    setBusy('reset');
    try {
      await resetLocalData();
      notify('Dados locais apagados', 'O Fênix voltou ao estado inicial de visitante. Recarregando…', 'warn');
      window.setTimeout(() => window.location.reload(), 900);
    } catch {
      setBusy('');
      setError('Não foi possível apagar os dados locais.');
    }
  }

  return (
    <>
      <section className="set-section">
        <h3>Backup do modo visitante</h3>
        <p className="small-text" style={{ margin: 0, lineHeight: 1.55 }}>
          O backup inclui preferências, atalhos, aplicativos instalados, favoritos, histórico, downloads e os arquivos do
          explorador (com limites de tamanho). Use para guardar o desktop ou levar para outra conta/dispositivo.
        </p>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn primary" onClick={handleExport} disabled={busy !== ''}>
            <Icon name="download" size={14} /> {busy === 'export' ? 'Gerando…' : 'Exportar backup'}
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()} disabled={busy !== ''}>
            <Icon name="upload" size={14} /> {busy === 'import' ? 'Importando…' : 'Importar backup'}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".fenixbackup,.json,application/json"
            hidden
            aria-label="Arquivo de backup"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void handleImport(f);
            }}
          />
        </div>
        {importResult ? (
          <div className="small-text" style={{ color: 'var(--text)' }}>
            Arquivos restaurados: {importResult.filesRestored} · ignorados por já existirem: {importResult.filesSkipped}
            {importResult.truncatedInBackup ? ' · o backup excedia o limite e foi truncado' : ''}. Preferências e atalhos foram
            mesclados sem duplicar.
          </div>
        ) : null}
        {error ? (
          <div className="small-text" role="alert" style={{ color: 'var(--danger)' }}>
            {error}
          </div>
        ) : null}
      </section>

      <section className="set-section">
        <h3>Zona de risco</h3>
        <Row title="Apagar dados locais" hint="Remove preferências, atalhos, contas locais, explorador e histórico deste dispositivo.">
          <button className="btn danger" onClick={() => setConfirmReset(true)} disabled={busy !== ''}>
            <Icon name="trash" size={14} /> Limpar dados
          </button>
        </Row>
      </section>

      {confirmReset ? (
        <ConfirmDialog
          title="Limpar dados locais"
          message="Isso apaga tudo o que está salvo neste navegador: preferências, biblioteca instalada, arquivos do explorador, favoritos e histórico. A conta no servidor não é afetada. Deseja continuar?"
          confirmLabel="Apagar tudo"
          danger
          onConfirm={handleReset}
          onClose={() => setConfirmReset(false)}
        />
      ) : null}
    </>
  );
}

/* ------------------------------- Sistema ------------------------------- */

function SystemSection({
  installPrompt
}: {
  installPrompt: { prompt: () => Promise<void> } | null;
  openApp: (id: string, params?: Record<string, unknown>) => string | null;
  settings: ReturnType<typeof useStore.getState>['settings'];
  user: ReturnType<typeof useStore.getState>['user'];
  sync: ReturnType<typeof useStore.getState>['sync'];
  updateSettings: ReturnType<typeof useStore.getState>['updateSettings'];
  setWallpaper: ReturnType<typeof useStore.getState>['setWallpaper'];
}) {
  const [usage, setUsage] = useState(() => fsUsage());
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const t = window.setInterval(() => setUsage(fsUsage()), 4000);
    return () => window.clearInterval(t);
  }, []);

  const standalone = window.matchMedia?.('(display-mode: standalone)').matches ?? false;

  async function installPwa() {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
    } catch {
      /* o navegador decide se aceita */
    }
    setInstalled(true);
  }

  return (
    <>
      <section className="set-section">
        <h3>Fênix Gamer OS 0.1.0</h3>
        <Row title="Armazenamento local" hint="Dados persistidos no IndexedDB deste navegador.">
          <span className="small-text">
            {formatBytes(usage.bytes)} em {usage.files} arquivo(s) · {usage.folders} pasta(s)
          </span>
        </Row>
        <Row title="Instalar como aplicativo" hint="Instala o Fênix na tela inicial/área de trabalho como PWA (quando o navegador permite).">
          {standalone ? (
            <span className="badge ok">Executando como app instalado</span>
          ) : installPrompt ? (
            <button className="btn primary" onClick={installPwa} disabled={installed}>
              <Icon name="download" size={14} /> {installed ? 'Solicitado' : 'Instalar Fênix'}
            </button>
          ) : (
            <span className="small-text">
              Use o menu do navegador → “Instalar aplicativo” ou “Adicionar à tela inicial”.
            </span>
          )}
        </Row>
        <Row title="Compatibilidade" hint="Veja o que roda no navegador e o que depende de tecnologias nativas futuras.">
          <button className="btn" onClick={() => openApp('compat')}>
            <Icon name="compat" size={14} /> Abrir painel
          </button>
        </Row>
        <Row title="Central de programas e jogos" hint="Instale aplicativos Web compatíveis e veja o catálogo disponível.">
          <button className="btn" onClick={() => openApp('store')}>
            <Icon name="store" size={14} /> Abrir Central
          </button>
        </Row>
        <Row title="Explorador de arquivos">
          <button className="btn" onClick={() => openApp('explorer')}>
            <Icon name="explorer" size={14} /> Abrir
          </button>
        </Row>
      </section>
      <section className="set-section">
        <h3>Limites técnicos</h3>
        <p className="small-text" style={{ margin: 0, lineHeight: 1.55 }}>
          O Fênix roda inteiramente no navegador: sites externos podem recusar exibição em iframe, e nesses casos o Fênix
          oferece abrir em nova aba ou usar o modo leitor. Jogos de PC e aplicativos Windows/Linux não executam nativamente aqui
          — o painel de compatibilidade explica a arquitetura preparada para o futuro.
        </p>
      </section>
    </>
  );
}
