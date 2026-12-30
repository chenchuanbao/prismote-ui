// Nova particle engine — palette definitions shared by CSS (data-tone) and canvas code.
export type ToneName = 'chrome' | 'sky' | 'emerald' | 'rose' | 'amber' | 'violet' | 'crimson' | 'slate';

export interface ToneDef {
  /** primary luminous colour */
  core: string;
  /** secondary / companion hue used for prism fringes and gradients */
  alt: string;
  /** deep shaded colour for glass borders / gradient ends */
  deep: string;
}

export const TONES: Record<ToneName, ToneDef> = {
  chrome: { core: '#e6edf7', alt: '#93a4bd', deep: '#5b6b82' },
  sky: { core: '#3ee6ff', alt: '#7c6bff', deep: '#0e7490' },
  emerald: { core: '#36f2c2', alt: '#22d3ee', deep: '#047857' },
  rose: { core: '#ff7aa8', alt: '#ff4d6d', deep: '#be123c' },
  amber: { core: '#ffc857', alt: '#ff8a3d', deep: '#b45309' },
  violet: { core: '#b197ff', alt: '#e879f9', deep: '#6d28d9' },
  crimson: { core: '#ff4d6d', alt: '#ff2e88', deep: '#9f1239' },
  slate: { core: '#9fb3c8', alt: '#64748b', deep: '#334155' },
};

export function toneOf(name?: string): ToneDef {
  if (name && name in TONES) return TONES[name as ToneName];
  return TONES.chrome;
}

export function toneCore(name?: string): string {
  return toneOf(name).core;
}

/** Normalise '#abc' / '#aabbcc' to [r,g,b]. */
export function parseColor(hex: string): [number, number, number] {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return [255, 255, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function toRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseColor(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function mixHex(a: string, b: string, t: number): string {
  const ca = parseColor(a);
  const cb = parseColor(b);
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}