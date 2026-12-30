// Full-viewport particle sweep: a radial wavefront of glowing embers that masks a theme flip.
import {
  FxRuntime,
  TAU,
  clamp,
  createViewportCanvas,
  disposeViewportCanvas,
  drawGlow,
  drawParticles,
  drawShockwave,
  easeOutCubic,
  easeOutQuint,
  getSprite,
  prefersReducedMotion,
  rnd,
  spawn,
  Particle,
} from './engine';

export type SweepDirection = 'radial' | 'top' | 'bottom' | 'left' | 'right';

export interface SweepOptions {
  x?: number;
  y?: number;
  direction?: SweepDirection;
  colors?: string[];
  duration?: number;
  driveMask?: boolean;
  onReveal?: () => void;
  onDone?: () => void;
}

const DARK_PALETTE = ['#38e8ff', '#7c6bff', '#34f5c2', '#ff7aa8', '#ffc857', '#ffffff'];
const LIGHT_PALETTE = ['#0284c7', '#6d28d9', '#0d9488', '#d97706', '#db2777', '#1e293b'];

let current: { rt: FxRuntime; stop: () => void } | null = null;

interface Sweeper {
  p: Particle;
  angle: number;
  spin: number;
  r0: number;
  r1: number;
  seed: number;
  tw: number;
  lx: number;
  ly: number;
  core: boolean;
}

export function triggerSweep(opts: SweepOptions = {}): void {
  if (typeof window === 'undefined') return;
  if (current) {
    current.stop();
    current = null;
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dir = opts.direction || 'radial';
  let ox = opts.x ?? w / 2;
  let oy = opts.y ?? h / 2;
  if (opts.x === undefined && opts.y === undefined) {
    if (dir === 'top') {
      ox = w / 2;
      oy = -60;
    } else if (dir === 'bottom') {
      ox = w / 2;
      oy = h + 60;
    } else if (dir === 'left') {
      ox = -60;
      oy = h / 2;
    } else if (dir === 'right') {
      ox = w + 60;
      oy = h / 2;
    }
  }

  const isLight = document.documentElement.dataset.puiTheme === 'light';
  const palette = opts.colors && opts.colors.length ? opts.colors : isLight ? LIGHT_PALETTE : DARK_PALETTE;
  const reduced = prefersReducedMotion();
  const duration = reduced ? 380 : opts.duration ?? 1180;
  const maxR =
    Math.max(
      Math.hypot(ox, oy),
      Math.hypot(w - ox, oy),
      Math.hypot(ox, h - oy),
      Math.hypot(w - ox, h - oy),
    ) + 90;

  const rt = createViewportCanvas('pn-sweep-canvas', 2147483000);

  // reduced motion: reveal almost immediately, light dust only
  const particles: Sweeper[] = [];
  const count = reduced ? 220 : 2300;
  for (let i = 0; i < count; i++) {
    const core = Math.random() < 0.22;
    const angle = Math.random() * TAU;
    const r0 = core ? rnd(0, 0.12) : rnd(0.05, 0.6);
    const r1 = core ? rnd(0.18, 0.84) : rnd(0.9, 1.14);
    const kindRoll = Math.random();
    const kind = kindRoll < 0.1 ? 'star' : kindRoll < 0.18 ? 'bokeh' : 'orb';
    const p = spawn([], {
      x: ox,
      y: oy,
      max: 1,
      life: 0.5,
      fadeIn: 0,
      fadeOut: 0,
      size: core ? rnd(0.7, 1.8) : rnd(0.8, 2.4),
      color: palette[Math.floor(Math.random() * palette.length)],
      kind,
      alpha: 0,
      trail: 0.055,
      prism: core ? 0 : 0.75,
    });
    particles.push({
      p,
      angle,
      spin: rnd(-0.35, 0.35),
      r0,
      r1,
      seed: rnd(0, 100),
      tw: rnd(0.3, 1),
      lx: ox,
      ly: oy,
      core,
    });
  }

  const heads = particles.map((s) => s.p);

  let revealed = false;
  let elapsed = 0;
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    disposeViewportCanvas(rt);
  };

  rt.setFrame((dt, t) => {
    if (stopped) return;
    elapsed += dt * 1000;
    const u = clamp(elapsed / duration, 0, 1);
    rt.fade(0.34);
    const ctx = rt.ctx;

    // reveal DOM theme about a third into the wave
    if (!revealed && u >= (reduced ? 0.12 : 0.3)) {
      revealed = true;
      opts.onReveal?.();
    }

    const front = easeOutCubic(u) * maxR;
    const frontInner = easeOutQuint(u) * maxR;

    // Soft wash disc following the front (subtle, additive)
    if (!reduced && front > 0) {
      const g = ctx.createRadialGradient(ox, oy, Math.max(0, front * 0.2), ox, oy, Math.max(1, front * 1.03));
      const c0 = palette[0];
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.72, hexA(c0, 0.02));
      g.addColorStop(0.93, hexA(c0, 0.12));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ox, oy, Math.max(1, front * 1.03), 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    const fadeOutK = 1 - Math.pow(clamp((u - 0.72) / 0.28, 0, 1), 1.6);
    const alphaEnv = Math.min(1, u / 0.07) * fadeOutK;

    for (let i = 0; i < particles.length; i++) {
      const s = particles[i];
      const r = s.core ? maxR * (s.r0 + (s.r1 - s.r0) * easeOutCubic(u)) : maxR * (s.r0 + (s.r1 - s.r0) * (0.35 * easeOutCubic(u) + 0.65 * easeOutQuint(u)));
      const ang = s.angle + s.spin * u;
      const x = ox + Math.cos(ang) * r;
      const y = oy + Math.sin(ang) * r;
      const p = s.p;
      p.vx = (x - s.lx) / Math.max(dt, 0.001);
      p.vy = (y - s.ly) / Math.max(dt, 0.001);
      p.px = x;
      p.py = y;
      p.x = x;
      p.y = y;
      s.lx = x;
      s.ly = y;
      const twinkle = 0.72 + 0.28 * Math.sin(t * 22 * s.tw + s.seed);
      const edgeBoost = s.core ? 0.75 : 1;
      p.alpha = alphaEnv * twinkle * edgeBoost;
    }

    drawParticles(ctx, heads, t);

    if (!reduced) {
      drawGlow(ctx, ox, oy, 30 + 110 * (1 - u), palette[0], Math.max(0, 0.55 - u * 0.8));
      drawShockwave(ctx, ox, oy, front, palette[0], Math.max(0, 1 - u) * 0.75, 2.4);
      drawShockwave(ctx, ox, oy, frontInner * 0.94, palette[1 % palette.length], Math.max(0, 0.8 - u) * 0.45, 1.4);
    }

    if (u >= 1 && elapsed > duration + 90) {
      rt.stop();
      disposeViewportCanvas(rt);
      current = null;
      opts.onDone?.();
    }
  });

  current = { rt, stop };
  rt.kick();
}

function hexA(hex: string, a: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${a})`;
}

/** Theme transition helper: wavefront sweeps, then commit flips the theme mid-flight. */
export function sweepTo(origin: { x: number; y: number }, next: 'dark' | 'light', commit: () => void): void {
  triggerSweep({
    x: origin.x,
    y: origin.y,
    direction: 'radial',
    colors: next === 'light' ? LIGHT_PALETTE : DARK_PALETTE,
    duration: 1180,
    onReveal: commit,
  });
}