import { useStore } from './store';

type SoundKind = 'click' | 'open' | 'close' | 'notify' | 'error' | 'startup' | 'toggle' | 'install';

const RECIPES: Record<SoundKind, { freq: number; freq2?: number; dur: number; type: OscillatorType; gap?: number }> = {
  click: { freq: 880, dur: 0.04, type: 'square' },
  toggle: { freq: 660, dur: 0.05, type: 'triangle' },
  open: { freq: 520, freq2: 780, dur: 0.09, type: 'sine' },
  close: { freq: 620, freq2: 320, dur: 0.09, type: 'sine' },
  notify: { freq: 980, freq2: 1320, dur: 0.12, type: 'sine', gap: 0.09 },
  error: { freq: 220, freq2: 160, dur: 0.18, type: 'sawtooth' },
  startup: { freq: 392, freq2: 784, dur: 0.5, type: 'triangle' },
  install: { freq: 523, freq2: 1046, dur: 0.18, type: 'sine', gap: 0.06 }
};

let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!audioCtx) audioCtx = new Ctor();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

/** Sons sintetizados via WebAudio — não dependem de arquivos externos. */
export function playSound(kind: SoundKind, opts?: { force?: boolean }): void {
  try {
    const settings = useStore.getState().settings;
    if (!settings.sounds.enabled && !opts?.force) return;
    const volume = Math.max(0, Math.min(1, settings.sounds.volume));
    if (volume <= 0) return;
    const ctx = getContext();
    if (!ctx) return;
    const recipe = RECIPES[kind];
    const start = ctx.currentTime + 0.01;
    const playNote = (freq: number, offset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = recipe.type;
      osc.frequency.setValueAtTime(freq, start + offset);
      gain.gain.setValueAtTime(0.0001, start + offset);
      gain.gain.exponentialRampToValueAtTime(0.16 * volume, start + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start + offset);
      osc.stop(start + offset + duration + 0.02);
    };
    playNote(recipe.freq, 0, recipe.dur);
    if (recipe.freq2) playNote(recipe.freq2, recipe.gap ?? recipe.dur * 0.6, recipe.dur);
  } catch {
    /* som é acessório: nunca deve quebrar o fluxo */
  }
}

export type { SoundKind };
