// Shared theme store for Prismote UI components (Obsidian Dark <-> Ceramic Light).
// Components subscribe through `useIsLight` / `useTheme`; ThemeToggle drives `sweepTo`.
import { useSyncExternalStore } from 'react';

export type PuiTheme = 'dark' | 'light';

const listeners = new Set<() => void>();

export function readTheme(): PuiTheme {
  if (typeof document === 'undefined') return 'dark';
  const el = document.documentElement;
  if (el.dataset.puiTheme === 'light') return 'light';
  if (el.dataset.puiTheme === 'dark') return 'dark';
  try {
    const saved = window.localStorage.getItem('pu-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    /* storage unavailable */
  }
  return 'dark';
}

/** Reflect the theme on <html>, persist it and notify subscribers. */
export function commitTheme(theme: PuiTheme): void {
  if (typeof document === 'undefined') return;
  const el = document.documentElement;
  el.dataset.puiTheme = theme;
  el.dataset.theme = theme;
  el.style.colorScheme = theme;
  try {
    window.localStorage.setItem('pu-theme', theme);
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((fn) => fn());
}

export function subscribeTheme(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useIsLight(): boolean {
  return useSyncExternalStore(
    subscribeTheme,
    () => readTheme() === 'light',
    () => false,
  );
}

export function useTheme(): PuiTheme {
  return useSyncExternalStore(
    subscribeTheme,
    () => readTheme(),
    () => 'dark',
  );
}