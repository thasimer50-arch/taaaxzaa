import { useEffect, useState } from 'react';
import { fsUsage, formatBytes } from '../os/fs';
import { useStore } from '../os/store';
import { Icon } from './Icon';

function ClockWidget() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);
  return (
    <div className="widget">
      <div className="w-time">{now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
      <div className="w-date">{now.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}</div>
    </div>
  );
}

function SystemWidget() {
  const user = useStore((s) => s.user);
  const sync = useStore((s) => s.sync);
  const [usage, setUsage] = useState(() => fsUsage());
  useEffect(() => {
    const t = window.setInterval(() => setUsage(fsUsage()), 4000);
    return () => window.clearInterval(t);
  }, []);
  const mb = usage.bytes / (5 * 1024 * 1024);
  const pct = Math.min(100, Math.round(mb * 100));
  return (
    <div className="widget">
      <div className="w-row">
        <b>Fênix Gamer OS</b>
        <span className="chip ok">ativo</span>
      </div>
      <div className="w-row small-text">
        <span className="muted">{user ? 'Conta sincronizada' : 'Modo visitante'}</span>
        <span className="muted">{sync.status === 'error' ? 'erro de sincronização' : user ? 'sync ' + sync.status : 'local'}</span>
      </div>
      <div className="w-row small-text">
        <span className="muted">Armazenamento local</span>
        <b>{formatBytes(usage.bytes)}</b>
      </div>
      <div className="w-bar" title="Uso aproximado do espaço reservado (5 MB)">
        <i style={{ width: `${pct}%` }} />
      </div>
      <div className="w-row small-text muted">
        <span>{usage.files} arquivos</span>
        <span>{usage.folders} pastas</span>
      </div>
    </div>
  );
}

function NotesWidget() {
  const notes = useStore((s) => s.settings.notes);
  const updateSettings = useStore((s) => s.updateSettings);
  const [value, setValue] = useState(notes);
  useEffect(() => setValue(notes), [notes]);
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (value !== useStore.getState().settings.notes) updateSettings({ notes: value });
    }, 500);
    return () => window.clearTimeout(t);
  }, [value, updateSettings]);
  return (
    <div className="widget">
      <div className="w-row">
        <b>Bloco de notas</b>
        <Icon name="edit" size={14} />
      </div>
      <textarea
        className="input"
        style={{ width: '100%', height: 82, padding: 8, resize: 'none', lineHeight: 1.5 }}
        placeholder="Anotações rápidas…"
        value={value}
        maxLength={2000}
        onChange={(e) => setValue(e.target.value)}
      />
    </div>
  );
}

export function Widgets() {
  const widgets = useStore((s) => s.settings.widgets);
  if (!widgets.clock && !widgets.system && !widgets.notes) return null;
  return (
    <aside className="widgets-col" aria-label="Widgets">
      {widgets.clock ? <ClockWidget /> : null}
      {widgets.system ? <SystemWidget /> : null}
      {widgets.notes ? <NotesWidget /> : null}
    </aside>
  );
}
