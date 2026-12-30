// DOM → particle point-cloud sampling. Three layers: rim, text glyphs, icons and lattice dust.
import { roundRectPerimeter } from './engine';

export type SampleLayer = 'rim' | 'text' | 'icon' | 'lattice';

export interface SamplePoint {
  x: number;
  y: number;
  c: string;
  layer: SampleLayer;
  /** deterministic per-point phase 0..1 for staggered motion */
  r: number;
}

export interface SampleBox {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}

export interface SampleOptions {
  accent?: string;
  textColor?: string;
  rim?: boolean;
  text?: boolean;
  lattice?: boolean;
  icons?: boolean;
  rimSpacing?: number;
  latticeSpacing?: number;
  textStep?: number;
  maxPoints?: number;
}

export interface SampleResult {
  points: SamplePoint[];
  box: SampleBox;
  accent: string;
}

function viewportBox(el: Element): SampleBox {
  const r = el.getBoundingClientRect();
  let rad = 0;
  try {
    const cs = getComputedStyle(el);
    rad = parseFloat(cs.borderTopLeftRadius) || 0;
  } catch {
    /* ignore */
  }
  rad = Math.min(rad, r.width / 2, r.height / 2);
  return { x: r.left, y: r.top, w: r.width, h: r.height, r: rad };
}

export function samplePerimeter(box: SampleBox, color: string, spacing = 5, layer: SampleLayer = 'rim'): SamplePoint[] {
  const pts = roundRectPerimeter(box.w, box.h, box.r, spacing);
  return pts.map((p, i) => ({
    x: box.x + p.x,
    y: box.y + p.y,
    c: color,
    layer,
    r: (i * 0.6180339887) % 1,
  }));
}

export function sampleLattice(box: SampleBox, color: string, spacing = 18, density = 0.28): SamplePoint[] {
  const out: SamplePoint[] = [];
  const inset = 5;
  let row = 0;
  for (let y = box.y + inset; y < box.y + box.h - inset; y += spacing) {
    let col = 0;
    for (let x = box.x + inset; x < box.x + box.w - inset; x += spacing) {
      const jx = x + ((row * 37 + col * 53) % 7) - 3;
      const jy = y + ((row * 29 + col * 17) % 7) - 3;
      if (((row * 31 + col * 17 + row * col * 3) % 100) / 100 < density) {
        out.push({ x: jx, y: jy, c: color, layer: 'lattice', r: Math.abs(Math.sin(row * 12.9898 + col * 78.233)) % 1 });
      }
      col++;
    }
    row++;
  }
  return out;
}

/** Rasterise `text` with a CSS font string and return viewport coordinates of glyph pixels. */
export function sampleStringPoints(
  text: string,
  font: string,
  left: number,
  top: number,
  width: number,
  height: number,
  color: string,
  step = 2,
  maxPoints = 420,
): SamplePoint[] {
  const str = text.replace(/\s+/g, ' ').trim();
  if (!str) return [];
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.font = font;
  const mw = Math.max(1, Math.ceil(ctx.measureText(str).width));
  const sizeMatch = /(\d+(?:\.\d+)?)px/.exec(font);
  const fs = sizeMatch ? parseFloat(sizeMatch[1]) : 14;
  const th = Math.ceil(fs * 1.6);
  c.width = mw;
  c.height = th;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.font = font;
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  g.fillText(str, 0, th / 2 + fs * 0.04);
  const data = g.getImageData(0, 0, mw, th).data;
  const out: SamplePoint[] = [];
  for (let y = 1; y < th; y += step) {
    for (let x = 0; x < mw; x += step) {
      const a = data[(y * mw + x) * 4 + 3];
      if (a > 80) {
        out.push({
          x: left + (x / mw) * width,
          y: top + (y / th) * height,
          c: color,
          layer: 'text',
          r: ((x * 0.713 + y * 0.371) % 1 + 1) % 1,
        });
      }
    }
  }
  if (out.length > maxPoints) {
    const stride = out.length / maxPoints;
    const sub: SamplePoint[] = [];
    for (let i = 0; i < maxPoints; i++) sub.push(out[Math.floor(i * stride)]);
    return sub;
  }
  return out;
}

function collectTextPoints(el: HTMLElement, textColor: string | undefined, step: number, budget: number): SamplePoint[] {
  const out: SamplePoint[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;

  while ((node = walker.nextNode())) {
    if (out.length >= budget) break;
    const text = node.nodeValue || '';
    if (!text.trim()) continue;
    const parent = node.parentElement;
    if (!parent) continue;
    const cs = getComputedStyle(parent);
    if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) continue;
    const fontSize = parseFloat(cs.fontSize) || 14;
    const font = `${cs.fontStyle} ${cs.fontWeight} ${fontSize}px ${cs.fontFamily}`;
    const color = textColor || cs.color || '#e5edf7';
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = Array.from(range.getClientRects()).filter((r) => r.width > 2 && r.height > 2);
    const single = rects.length <= 1 && text.trim().length > 0 && range.getBoundingClientRect().height < fontSize * 1.9;

    if (single && rects.length === 1) {
      const r = rects[0];
      ctx.font = font;
      const mw = Math.max(1, Math.ceil(ctx.measureText(text.replace(/\s+/g, ' ').trim()).width));
      const th = Math.ceil(fontSize * 1.6);
      canvas.width = mw;
      canvas.height = th;
      const g = canvas.getContext('2d', { willReadFrequently: true })!;
      g.font = font;
      g.textBaseline = 'middle';
      g.fillStyle = '#fff';
      g.fillText(text.replace(/\s+/g, ' ').trim(), 0, th / 2 + fontSize * 0.04);
      const data = g.getImageData(0, 0, mw, th).data;
      for (let y = 1; y < th && out.length < budget; y += step) {
        for (let x = 0; x < mw && out.length < budget; x += step) {
          if (data[(y * mw + x) * 4 + 3] > 85) {
            out.push({
              x: r.left + (x / mw) * r.width,
              y: r.top + (y / th) * r.height,
              c: color,
              layer: 'text',
              r: ((x * 0.713 + y * 0.371) % 1 + 1) % 1,
            });
          }
        }
      }
    } else {
      // Multi-line paragraph: stochastic glyph-like dust following each line box.
      for (const r of rects) {
        if (out.length >= budget) break;
        const stepY = Math.max(3, fontSize * 0.22);
        const stepX = Math.max(4, fontSize * 0.3);
        for (let y = r.top + 2; y < r.bottom - 1 && out.length < budget; y += stepY) {
          for (let x = r.left + 1; x < r.right - 1 && out.length < budget; x += stepX) {
            const h = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
            if (Math.abs(h) < 0.36) {
              out.push({
                x: x + Math.abs(h) * 4,
                y: y + Math.abs(h) * 2,
                c: color,
                layer: 'text',
                r: Math.abs(h),
              });
            }
          }
        }
      }
    }
  }
  return out;
}

/** Sample an element's rendered box: rounded rim, text glyphs, icons and interior dust. */
export function sampleElement(el: HTMLElement, opts: SampleOptions = {}): SampleResult {
  const box = viewportBox(el);
  const accent = opts.accent || '#38f8ff';
  const points: SamplePoint[] = [];
  const rim = opts.rim !== false;
  const text = opts.text !== false;
  const icons = opts.icons !== false;
  const lattice = opts.lattice !== false;

  if (rim && box.w > 4 && box.h > 4) {
    points.push(...samplePerimeter(box, accent, opts.rimSpacing ?? 5));
  }
  if (icons) {
    const svgs = Array.from(el.querySelectorAll('svg'));
    for (const svg of svgs) {
      const r = svg.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const rad = Math.min(r.width, r.height) * 0.42;
      const n = 14;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        points.push({ x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad, c: accent, layer: 'icon', r: i / n });
      }
      // small inner sparkle cross
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        points.push({
          x: cx + Math.cos(a) * rad * 0.45,
          y: cy + Math.sin(a) * rad * 0.45,
          c: accent,
          layer: 'icon',
          r: (i + 0.5) / 4,
        });
      }
    }
  }
  if (text) {
    points.push(...collectTextPoints(el, opts.textColor, opts.textStep ?? 2, 460));
  }
  if (lattice && box.w > 12 && box.h > 12) {
    points.push(...sampleLattice(box, accent, opts.latticeSpacing ?? 19, 0.26));
  }

  let result = points;
  const max = opts.maxPoints ?? 1100;
  if (result.length > max) {
    // Keep priorities: rim > text > icon > lattice, randomly subsample within priority tiers.
    const tiers: SampleLayer[] = ['rim', 'text', 'icon', 'lattice'];
    const sub: SamplePoint[] = [];
    const quotas: Record<SampleLayer, number> = { rim: 0.46, text: 0.34, icon: 0.08, lattice: 0.12 };
    for (const layer of tiers) {
      const list = result.filter((p) => p.layer === layer);
      const cap = Math.floor(max * quotas[layer]);
      if (list.length <= cap) sub.push(...list);
      else {
        const stride = list.length / cap;
        for (let i = 0; i < cap; i++) sub.push(list[Math.floor(i * stride)]);
      }
    }
    result = sub;
  }
  return { points: result, box, accent };
}

export function boxCenter(box: SampleBox): { x: number; y: number } {
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
}