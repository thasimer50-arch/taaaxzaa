import { create } from 'zustand';
import type { Tone } from './types';

export interface Toast {
  id: string;
  title: string;
  body: string;
  tone: Tone;
}

export interface CtxMenuItem {
  label: string;
  icon?: string;
  danger?: boolean;
  disabled?: boolean;
  action: () => void;
}

export interface CtxMenuState {
  x: number;
  y: number;
  items: CtxMenuItem[];
}

/** Estado de interface não persistido (toasts, menus abertos, boot). */
interface UiStore {
  booted: boolean;
  bootMessage: string;
  startOpen: boolean;
  notifOpen: boolean;
  toasts: Toast[];
  ctxMenu: CtxMenuState | null;
  setBooted: (booted: boolean) => void;
  setBootMessage: (message: string) => void;
  setStartOpen: (open: boolean) => void;
  toggleStart: () => void;
  setNotifOpen: (open: boolean) => void;
  pushToast: (toast: Toast) => void;
  dismissToast: (id: string) => void;
  openCtxMenu: (menu: CtxMenuState) => void;
  closeCtxMenu: () => void;
}

export const useUi = create<UiStore>((set) => ({
  booted: false,
  bootMessage: 'Iniciando Fênix Gamer OS…',
  startOpen: false,
  notifOpen: false,
  toasts: [],
  ctxMenu: null,
  setBooted: (booted) => set({ booted }),
  setBootMessage: (bootMessage) => set({ bootMessage }),
  setStartOpen: (startOpen) => set({ startOpen, ctxMenu: null }),
  toggleStart: () => set((s) => ({ startOpen: !s.startOpen, notifOpen: false, ctxMenu: null })),
  setNotifOpen: (notifOpen) => set({ notifOpen, startOpen: false }),
  pushToast: (toast) => set((s) => ({ toasts: [...s.toasts.slice(-3), toast] })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  openCtxMenu: (ctxMenu) => set({ ctxMenu, startOpen: false }),
  closeCtxMenu: () => set({ ctxMenu: null })
}));
