// Nova Particle Engine — a small, dependency-free Canvas 2D particle runtime.
// Everything here is written from scratch for Prismote UI.
import { parseColor, toRgba } from './tones';

export const TAU = Math.PI * 2;

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeInCubic = (t: number) => Math.pow(clamp(t, 0, 1), 3);
export const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const easeOutQuint = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 5);
export const easeOutBack = (t: number) => {
  const c1 = 1.4;
  const c3 = c1 + 1;
  const x = clamp(t, 0, 1);
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

export const rnd = (a = 1, b?: number) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const rndInt = (a: number, b: number) => Math.floor(rnd(a, b + 1));
export const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

/** Small deterministic PRNG (mulberry32) for stable ambient layouts. */
export function seeded(seed = 1): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth incompressible-looking flow direction used by drifting dust / dissolve. */
export function flowAngle(x: number, y: number, t: number): number {
  return (
    Math.sin(x * 0.012 + t * 0.8) * 1.6 +
    Math.cos(y * 0.014 - t * 0.65) * 1.3 +
    Math.sin((x + y) * 0.007 + t * 0.35) * 0.9
  );
}

export function curl(x: number, y: number, t: number): [number, number] {
  const a = flowAngle(x, y, t);
  return [Math.cos(a), Math.sin(a)];
}

export function hexA(hex: string, a: number): string {
  return toRgba(hex, clamp(a, 0, 1));
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/* -------------------------------------------------------------------------- */
/* Sprite cache                                                               */
/* -------------------------------------------------------------------------- */

export type SpriteKind = 'orb' | 'star' | 'bokeh' | 'dust';

const SPRITE = 64;
const spriteCache = new Map<string, HTMLCanvasElement>();

function buildSprite(color: string, kind: SpriteKind): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = SPRITE;
  c.height = SPRITE;
  const g = c.getContext('2d')!;
  const [r, gg, b] = parseColor(color);
  const rgba = (a: number) => `rgba(${r},${gg},${b},${a})`;
  const white = (a: number) => `rgba(255,255,255,${a})`;
  const mid = SPRITE / 2;

  if (kind === 'orb') {
    const grad = g.createRadialGradient(mid, mid, 0, mid, mid, mid);
    grad.addColorStop(0, white(1));
    grad.addColorStop(0.12, rgba(0.98));
    grad.addColorStop(0.3, rgba(0.62));
    grad.addColorStop(0.58, rgba(0.2));
    grad.addColorStop(0.82, rgba(0.05));
    grad.addColorStop(1, rgba(0));
    g.fillStyle = grad;
    g.fillRect(0, 0, SPRITE, SPRITE);
    return c;
  }

  if (kind === 'dust') {
    const grad = g.createRadialGradient(mid, mid, 0, mid, mid, mid);
    grad.addColorStop(0, rgba(0.9));
    grad.addColorStop(0.28, rgba(0.4));
    grad.addColorStop(0.62, rgba(0.1));
    grad.addColorStop(1, rgba(0));
    g.fillStyle = grad;
    g.fillRect(0, 0, SPRITE, SPRITE);
    return c;
  }

  if (kind === 'bokeh') {
    const grad = g.createRadialGradient(mid, mid, 0, mid, mid, mid);
    grad.addColorStop(0, rgba(0));
    grad.addColorStop(0.52, rgba(0.04));
    grad.addColorStop(0.68, rgba(0.55));
    grad.addColorStop(0.78, rgba(0.95));
    grad.addColorStop(0.86, rgba(0.32));
    grad.addColorStop(1, rgba(0));
    g.fillStyle = grad;
    g.fillRect(0, 0, SPRITE, SPRITE);
    return c;
  }

  // star — soft core plus a 4-point lens flare
  const core = g.createRadialGradient(mid, mid, 0, mid, mid, 14);
  core.addColorStop(0, white(1));
  core.addColorStop(0.35, rgba(0.9));
  core.addColorStop(1, rgba(0));
  g.fillStyle = core;
  g.fillRect(0, 0, SPRITE, SPRITE);

  g.save();
  g.translate(mid, mid);
  g.globalCompositeOperation = 'lighter';
  for (let axis = 0; axis < 2; axis++) {
    g.save();
    g.rotate((axis * Math.PI) / 2);
    // wide faint blade
    const wide = g.createLinearGradient(-30, 0, 30, 0);
    wide.addColorStop(0, rgba(0));
    wide.addColorStop(0.35, rgba(0.35));
    wide.addColorStop(0.5, rgba(0.85));
    wide.addColorStop(0.65, rgba(0.35));
    wide.addColorStop(1, rgba(0));
    g.fillStyle = wide;
    g.beginPath();
    g.moveTo(-30, 0);
    g.quadraticCurveTo(0, -3.4, 30, 0);
    g.quadraticCurveTo(0, 3.4, -30, 0);
    g.fill();
    // hot thin spike
    const hot = g.createLinearGradient(-31, 0, 31, 0);
    hot.addColorStop(0, white(0));
    hot.addColorStop(0.4, white(0.55));
    hot.addColorStop(0.5, white(1));
    hot.addColorStop(0.6, white(0.55));
    hot.addColorStop(1, white(0));
    g.fillStyle = hot;
    g.fillRect(-31, -0.85, 62, 1.7);
    g.restore();
  }
  g.restore();
  return c;
}

export function getSprite(color: string, kind: SpriteKind = 'orb'): HTMLCanvasElement {
  const key = `${color}|${kind}`;
  let s = spriteCache.get(key);
  if (!s) {
    s = buildSprite(color, kind);
    spriteCache.set(key, s);
  }
  return s;
}

/* -------------------------------------------------------------------------- */
/* Runtime — DPR aware canvas + on-demand rAF loop                            */
/* -------------------------------------------------------------------------- */

export class FxRuntime {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  w = 0;
  h = 0;
  dpr = 1;
  time = 0;
  private raf: number | null = null;
  private last = 0;
  private frame: ((dt: number, t: number) => void) | null = null;
  private ro: ResizeObserver | null = null;
  private roTarget: HTMLElement | null = null;
  private maxDpr: number;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, opts?: { maxDpr?: number }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true })!;
    this.maxDpr = opts?.maxDpr ?? 2;
    this.resize();
  }

  get running(): boolean {
    return this.raf !== null;
  }

  resize = (): void => {
    if (this.disposed) return;
    const c = this.canvas;
    const w = Math.max(1, c.clientWidth || c.parentElement?.clientWidth || 1);
    const h = Math.max(1, c.clientHeight || c.parentElement?.clientHeight || 1);
    const dpr = Math.min(this.maxDpr, window.devicePixelRatio || 1);
    if (w === this.w && h === this.h && dpr === this.dpr) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return;
    }
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    c.width = Math.max(1, Math.round(w * dpr));
    c.height = Math.max(1, Math.round(h * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  attachResize(target?: HTMLElement | null): void {
    const t = target ?? (this.canvas.parentElement as HTMLElement | null);
    this.roTarget = t;
    if (!t || typeof ResizeObserver === 'undefined') return;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(t);
  }

  setFrame(fn: ((dt: number, t: number) => void) | null): void {
    this.frame = fn;
  }

  kick(): void {
    if (this.raf !== null || this.disposed || !this.frame) return;
    this.last = performance.now();
    const tick = (now: number) => {
      if (this.disposed) {
        this.raf = null;
        return;
      }
      const dt = clamp((now - this.last) / 1000, 0.001, 0.05);
      this.last = now;
      this.time += dt;
      this.resize();
      this.raf = requestAnimationFrame(tick);
      this.frame?.(dt, this.time);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop(): void {
    if (this.raf !== null) {
      cancelAnimationFrame(this.raf);
      this.raf = null;
    }
  }

  clear(): void {
    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.restore();
  }

  /** Fade everything left on the canvas by `alpha` (0..1) — cheap motion trails. */
  fade(alpha: number): void {
    const c = this.ctx;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = `rgba(0,0,0,${alpha})`;
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    c.restore();
  }

  dispose(): void {
    this.stop();
    this.disposed = true;
    this.frame = null;
    this.ro?.disconnect();
    this.ro = null;
  }
}

/** Creates a fixed, full-viewport canvas appended to <body>; caller owns disposal. */
export function createViewportCanvas(className: string, zIndex = 2147482000): FxRuntime {
  const canvas = document.createElement('canvas');
  canvas.className = `pn-fx-canvas ${className}`.trim();
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    zIndex: String(zIndex),
  } as CSSStyleDeclaration);
  document.body.appendChild(canvas);
  return new FxRuntime(canvas);
}

export function disposeViewportCanvas(rt: FxRuntime): void {
  rt.dispose();
  rt.canvas.remove();
}

/* -------------------------------------------------------------------------- */
/* Particle model & helpers                                                   */
/* -------------------------------------------------------------------------- */

export interface Particle {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  alt?: string;
  kind: SpriteKind;
  drag: number;
  gravity: number;
  flow: number;
  alpha: number;
  fadeIn: number;
  fadeOut: number;
  prism: number;
  trail: number;
  twinkle: number;
  seed: number;
  /** when true, particle ignores life-based fade-out until remove() */
  gy?: number;
  gx?: number;
}

export interface ParticleInit extends Partial<Particle> {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  life?: number;
  max?: number;
  size?: number;
  color?: string;
  kind?: SpriteKind;
  alpha?: number;
}

export function spawn(ps: Particle[], init: ParticleInit): Particle {
  const p: Particle = {
    px: init.x,
    py: init.y,
    vx: 0,
    vy: 0,
    life: 0,
    max: 1.2,
    size: 3,
    color: '#ffffff',
    kind: 'orb',
    drag: 1.6,
    gravity: 0,
    flow: 0,
    alpha: 1,
    fadeIn: 0.08,
    fadeOut: 0.35,
    prism: 0,
    trail: 0.035,
    twinkle: 0,
    seed: Math.random() * 100,
    ...init,
  };
  ps.push(p);
  return p;
}

/**
 * Derive a particle's trail velocity from its latest path step without letting
 * fast bezier arcs turn into screen-long additive streaks.
 */
export function setPathVelocity(
  p: Particle,
  x: number,
  y: number,
  prevX: number,
  prevY: number,
  dt: number,
  maxSpeed = 170,
): void {
  const inv = 1 / Math.max(dt, 0.001);
  let vx = (x - prevX) * inv;
  let vy = (y - prevY) * inv;
  const speed = Math.hypot(vx, vy);
  if (speed > maxSpeed && speed > 0) {
    const k = maxSpeed / speed;
    vx *= k;
    vy *= k;
  }
  p.vx = vx;
  p.vy = vy;
}

export interface BurstOptions {
  x: number;
  y: number;
  count: number;
  color: string;
  alt?: string;
  speed?: [number, number];
  size?: [number, number];
  life?: [number, number];
  angle?: number;
  spread?: number;
  kind?: SpriteKind;
  prism?: number;
  flow?: number;
  gravity?: number;
  drag?: number;
  alpha?: number;
}

export function emitBurst(ps: Particle[], o: BurstOptions): void {
  const [s0, s1] = o.speed ?? [80, 360];
  const [z0, z1] = o.size ?? [1.2, 3.4];
  const [l0, l1] = o.life ?? [0.45, 0.95];
  const angle = o.angle ?? 0;
  const spread = o.spread ?? TAU;
  for (let i = 0; i < o.count; i++) {
    const a = angle + (spread >= TAU ? Math.random() * TAU : (Math.random() - 0.5) * spread);
    const v = rnd(s0, s1);
    spawn(ps, {
      x: o.x + rnd(-2, 2),
      y: o.y + rnd(-2, 2),
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      max: rnd(l0, l1),
      size: rnd(z0, z1),
      color: o.alt && Math.random() < 0.26 ? o.alt : o.color,
      kind: o.kind ?? (Math.random() < 0.22 ? 'star' : 'orb'),
      drag: o.drag ?? 2.2,
      gravity: o.gravity ?? 0,
      flow: o.flow ?? rnd(0, 26),
      prism: o.prism ?? (Math.random() < 0.35 ? 0.9 : 0),
      alpha: o.alpha ?? 1,
      fadeIn: 0.04,
      fadeOut: 0.5,
    });
  }
}

export function emitRing(
  ps: Particle[],
  o: {
    x: number;
    y: number;
    radius: number;
    count: number;
    color: string;
    alt?: string;
    speed?: number;
    size?: [number, number];
    life?: [number, number];
    mode?: 'out' | 'in' | 'orbit';
    prism?: number;
  },
): void {
  const mode = o.mode ?? 'out';
  const speed = o.speed ?? 90;
  const [z0, z1] = o.size ?? [1, 2.6];
  const [l0, l1] = o.life ?? [0.5, 0.95];
  for (let i = 0; i < o.count; i++) {
    const a = (i / o.count) * TAU + rnd(-0.12, 0.12);
    const r = o.radius + rnd(-2, 2);
    const dir = mode === 'in' ? -1 : 1;
    const tangential = mode === 'orbit' ? 1 : 0.15;
    spawn(ps, {
      x: o.x + Math.cos(a) * r,
      y: o.y + Math.sin(a) * r,
      vx: Math.cos(a) * speed * dir - Math.sin(a) * speed * tangential,
      vy: Math.sin(a) * speed * dir + Math.cos(a) * speed * tangential,
      max: rnd(l0, l1),
      size: rnd(z0, z1),
      color: o.alt && i % 5 === 0 ? o.alt : o.color,
      kind: i % 6 === 0 ? 'star' : 'orb',
      drag: mode === 'orbit' ? 0.8 : 2.4,
      prism: o.prism ?? (i % 4 === 0 ? 0.8 : 0),
      fadeIn: 0.05,
      fadeOut: 0.45,
    });
  }
}

export function stepParticles(ps: Particle[], dt: number, t: number): void {
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i];
    p.life += dt;
    if (p.life >= p.max) {
      ps.splice(i, 1);
      continue;
    }
    p.px = p.x;
    p.py = p.y;
    if (p.flow) {
      const a = flowAngle(p.x, p.y, t * 0.7 + p.seed * 0.1);
      p.vx += Math.cos(a) * p.flow * dt * 6;
      p.vy += Math.sin(a) * p.flow * dt * 6;
    }
    if (p.gravity) p.vy += p.gravity * dt;
    if (p.drag) {
      const f = Math.exp(-p.drag * dt);
      p.vx *= f;
      p.vy *= f;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

function particleAlpha(p: Particle, t: number): number {
  const k = p.life / p.max;
  let env = 1;
  if (p.fadeIn > 0) env = Math.min(env, k / p.fadeIn);
  if (p.fadeOut > 0) env = Math.min(env, (1 - k) / p.fadeOut);
  if (env < 0) env = 0;
  let a = p.alpha * env;
  if (p.twinkle) a *= 0.68 + 0.32 * Math.sin(t * 25 + p.seed);
  return a;
}

/** Draw a batch of particles with additive blending, streaks and prism fringes. */
export function drawParticles(ctx: CanvasRenderingContext2D, ps: Particle[], t = 0): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    const a = particleAlpha(p, t);
    if (a <= 0.004) continue;
    const speed = Math.hypot(p.vx, p.vy);
    const isFast = speed > 28 && p.kind !== 'bokeh';

    if (isFast) {
      const trail = clamp(p.trail, 0.012, 0.09);
      const tx = p.x - p.vx * trail;
      const ty = p.y - p.vy * trail;
      ctx.globalAlpha = 1;
      ctx.strokeStyle = toRgba(p.color, clamp(a * 0.62, 0, 1));
      ctx.lineWidth = Math.max(0.7, p.size * 0.82);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      if (p.prism > 0) {
        const inv = 1 / (speed || 1);
        const nx = -p.vy * inv;
        const ny = p.vx * inv;
        const off = p.prism * p.size * 0.95;
        ctx.lineWidth = Math.max(0.5, p.size * 0.4);
        ctx.strokeStyle = `rgba(80,235,255,${clamp(a * 0.34, 0, 1)})`;
        ctx.beginPath();
        ctx.moveTo(tx + nx * off, ty + ny * off);
        ctx.lineTo(p.x + nx * off, p.y + ny * off);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255,90,220,${clamp(a * 0.34, 0, 1)})`;
        ctx.beginPath();
        ctx.moveTo(tx - nx * off, ty - ny * off);
        ctx.lineTo(p.x - nx * off, p.y - ny * off);
        ctx.stroke();
      }
    }

    const spr = getSprite(p.color, p.kind);
    const s = p.size * (isFast ? 2.2 : 2.8);
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.drawImage(spr, p.x - s, p.y - s, s * 2, s * 2);
    if (p.kind === 'star') {
      const spr2 = getSprite(p.color, 'orb');
      const s2 = p.size * 1.6;
      ctx.globalAlpha = clamp(a * 0.7, 0, 1);
      ctx.drawImage(spr2, p.x - s2, p.y - s2, s2 * 2, s2 * 2);
    }
  }
  ctx.restore();
}

/**
 * Legacy expansion hook kept for API compatibility.
 * Expanding shockwave rings were removed from every trigger across the library — callers still
 * invoke this on enter/exit/click, so it intentionally renders nothing.
 */
export function drawShockwave(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number,
  width = 2.4,
): void {
  void ctx;
  void x;
  void y;
  void radius;
  void color;
  void alpha;
  void width;
}

/** Soft ambient glow blob (used behind bursts / panels). */
export function drawGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number,
): void {
  if (alpha <= 0.004 || radius <= 0) return;
  const spr = getSprite(color, 'orb');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(spr, x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

/** Sample N points evenly along a rounded rectangle perimeter (local coordinates). */
export function roundRectPerimeter(
  w: number,
  h: number,
  r: number,
  spacing: number,
  offset = 0,
): Array<{ x: number; y: number; nx: number; ny: number }> {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  const out: Array<{ x: number; y: number; nx: number; ny: number }> = [];
  const straightW = Math.max(0, w - rr * 2);
  const straightH = Math.max(0, h - rr * 2);
  const arc = (Math.PI / 2) * rr;
  const total = straightW * 2 + straightH * 2 + arc * 4;
  const count = Math.max(8, Math.round(total / spacing));
  for (let i = 0; i < count; i++) {
    let d = ((i / count) * total + offset) % total;
    // top edge (left -> right)
    if (d < straightW) {
      out.push({ x: rr + d, y: 0, nx: 0, ny: -1 });
      continue;
    }
    d -= straightW;
    if (d < arc) {
      const a = -Math.PI / 2 + (d / arc) * (Math.PI / 2);
      out.push({ x: w - rr + Math.cos(a) * rr, y: rr + Math.sin(a) * rr, nx: Math.cos(a), ny: Math.sin(a) });
      continue;
    }
    d -= arc;
    if (d < straightH) {
      out.push({ x: w, y: rr + d, nx: 1, ny: 0 });
      continue;
    }
    d -= straightH;
    if (d < arc) {
      const a = (d / arc) * (Math.PI / 2);
      out.push({ x: w - rr + Math.cos(a) * rr, y: h - rr + Math.sin(a) * rr, nx: Math.cos(a), ny: Math.sin(a) });
      continue;
    }
    d -= arc;
    if (d < straightW) {
      out.push({ x: w - rr - d, y: h, nx: 0, ny: 1 });
      continue;
    }
    d -= straightW;
    if (d < arc) {
      const a = Math.PI / 2 + (d / arc) * (Math.PI / 2);
      out.push({ x: rr + Math.cos(a) * rr, y: h - rr + Math.sin(a) * rr, nx: Math.cos(a), ny: Math.sin(a) });
      continue;
    }
    d -= arc;
    if (d < straightH) {
      out.push({ x: 0, y: h - rr - d, nx: -1, ny: 0 });
      continue;
    }
    d -= straightH;
    const a = Math.PI + (d / arc) * (Math.PI / 2);
    out.push({ x: rr + Math.cos(a) * rr, y: rr + Math.sin(a) * rr, nx: Math.cos(a), ny: Math.sin(a) });
  }
  return out;
}

/** Track pointer position inside an element, mapped to local CSS pixels. */
export function localPoint(el: HTMLElement, e: { clientX: number; clientY: number }): { x: number; y: number } {
  const r = el.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}