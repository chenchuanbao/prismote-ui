// Floating-panel choreography: sample a real DOM panel and materialise / dissolve it in particles.
import {
  FxRuntime,
  Particle,
  createViewportCanvas,
  disposeViewportCanvas,
  drawGlow,
  drawParticles,
  drawShockwave,
  easeOutCubic,
  emitBurst,
  getSprite,
  prefersReducedMotion,
  rnd,
  roundRectPerimeter,
  setPathVelocity,
  spawn,
  stepParticles,
} from './engine';
import { SampleBox, SamplePoint, sampleElement, samplePerimeter } from './sampler';

export interface FloatInOptions {
  canvasClass?: string;
  tone?: string;
  alt?: string;
  origin?: { x: number; y: number };
  anchor?: HTMLElement | null;
  textColor?: string;
  maxPoints?: number;
  ambient?: boolean;
  zIndex?: number;
  onReady?: () => void;
}

export interface FloatHandle {
  stop: () => void;
  canvas: HTMLCanvasElement;
}

interface Flyer {
  p: Particle;
  fx: number;
  fy: number;
  t: number;
  dur: number;
  delay: number;
  hold: number;
  tx: number;
  ty: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  cx: number;
  cy: number;
  dx: number;
  dy: number;
  lx: number;
  ly: number;
  active: boolean;
  soft: boolean;
}

function bez(a: number, b: number, c: number, d: number, u: number): number {
  const m = 1 - u;
  return m * m * m * a + 3 * m * m * u * b + 3 * m * u * u * c + u * u * u * d;
}

function centerOf(el: HTMLElement): { x: number; y: number } {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function isLightTheme(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset.puiTheme === 'light';
}

/**
 * Materialise a panel: particles stream out of the anchor and assemble the panel's
 * rim, text, icons and lattice; DOM fades in behind them, then rim embers keep orbiting.
 */
export function floatIn(panel: HTMLElement, opts: FloatInOptions = {}): FloatHandle {
  const accent = opts.tone || '#38f8ff';
  const alt = opts.alt || '#a78bfa';
  const light = isLightTheme();
  const textColor = opts.textColor || (light ? '#0f172a' : '#eef6ff');
  const reduced = prefersReducedMotion();

  panel.classList.add('is-entering');
  const revealTimer = window.setTimeout(() => {
    panel.classList.remove('is-entering');
    panel.classList.add('is-open');
    opts.onReady?.();
  }, reduced ? 0 : 320);

  const sample = sampleElement(panel, { accent, textColor, maxPoints: opts.maxPoints ?? 600, textStep: 3 });
  const box = sample.box;
  const origin = opts.origin || (opts.anchor ? centerOf(opts.anchor) : { x: box.x + box.w / 2, y: box.y + box.h * 0.55 });
  const canvas = opts.canvasClass ? createViewportCanvas(opts.canvasClass, opts.zIndex) : createViewportCanvas('', opts.zIndex);
  const rt: FxRuntime = canvas;

  // Stop handle
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    window.clearTimeout(revealTimer);
    disposeViewportCanvas(rt);
  };

  if (reduced) {
    // Static path: no particles, just reveal.
    window.setTimeout(() => {
      panel.classList.remove('is-entering');
      panel.classList.add('is-open');
      opts.onReady?.();
    }, 0);
    return { stop, canvas: rt.canvas };
  }

  /* ------------------------------------------------------------------ */
  /* Build converging flyers                                             */
  /* ------------------------------------------------------------------ */
  const ps: Particle[] = [];
  const flyers: Flyer[] = [];
  const layerDur: Record<string, number> = { rim: 640, icon: 600, text: 700, lattice: 760 };

  for (let i = 0; i < sample.points.length; i++) {
    const sp: SamplePoint = sample.points[i];
    const tdx = sp.x - origin.x;
    const tdy = sp.y - origin.y;
    const dist = Math.hypot(tdx, tdy) || 1;
    const ux = tdx / dist;
    const uy = tdy / dist;
    const px = -uy;
    const py = ux;
    const layer = sp.layer;

    let sx: number;
    let sy: number;
    const nearMode = layer === 'lattice' ? 0.45 : layer === 'rim' ? 0.24 : 0.12;
    if (Math.random() < nearMode) {
      // halo around the destination — gives the panel a dense silhouette early
      const a = Math.random() * Math.PI * 2;
      const rr = rnd(40, 150);
      sx = sp.x + Math.cos(a) * rr;
      sy = sp.y + Math.sin(a) * rr;
    } else if (layer === 'text') {
      sx = sp.x - ux * rnd(60, 190) + px * rnd(-70, 70);
      sy = sp.y - uy * rnd(60, 190) + py * rnd(-70, 70);
    } else {
      const a = Math.random() * Math.PI * 2;
      const rr = rnd(0, layer === 'rim' ? 54 : 110);
      sx = origin.x + Math.cos(a) * rr;
      sy = origin.y + Math.sin(a) * rr;
    }

    const swirl = rnd(-1, 1) * Math.min(170, dist * 0.5);
    const c1x = origin.x + ux * dist * 0.25 + px * swirl;
    const c1y = origin.y + uy * dist * 0.25 + py * swirl;
    const c2x = sp.x - ux * dist * 0.18 - px * swirl * 0.55;
    const c2y = sp.y - uy * dist * 0.18 - py * swirl * 0.55;

    const isText = layer === 'text';
    const isRim = layer === 'rim';
    const isIcon = layer === 'icon';
    const kind = isRim
      ? Math.random() < 0.32
        ? 'star'
        : 'orb'
      : isText
        ? Math.random() < 0.22
          ? 'star'
          : 'orb'
        : layer === 'lattice'
          ? Math.random() < 0.14
            ? 'bokeh'
            : 'dust'
          : 'orb';

    const textRoll = Math.random();
    const p = spawn(ps, {
      x: sx,
      y: sy,
      max: 1,
      life: 0.5,
      fadeIn: 0,
      fadeOut: 0,
      size: isText ? rnd(0.7, 1.2) : isRim ? rnd(1.05, 1.9) : isIcon ? rnd(1, 1.7) : rnd(0.65, 1.15),
      color: isText ? (textRoll < 0.12 ? '#ffffff' : textRoll < 0.42 ? alt : accent) : sp.c,
      kind,
      prism: isText ? 0 : Math.random() < 0.45 ? rnd(0.35, 0.85) : 0,
      trail: 0.022,
      alpha: 0.16,
    });

    const dur = layerDur[layer] * rnd(0.85, 1.12);
    const delay = (isText ? sp.r * 130 + 30 : isRim ? sp.r * 90 : sp.r * 160) + (isIcon ? 50 : 0);
    flyers.push({
      p,
      fx: sx,
      fy: sy,
      t: 0,
      dur,
      delay,
      hold: rnd(40, 110),
      soft: isText,
      tx: sp.x,
      ty: sp.y,
      ax: sx,
      ay: sy,
      bx: c1x,
      by: c1y,
      cx: c2x,
      cy: c2y,
      dx: sp.x,
      dy: sp.y,
      lx: sx,
      ly: sy,
      active: false,
    });
  }

  /* ------------------------------------------------------------------ */
  /* Burst at origin + shockwave                                         */
  /* ------------------------------------------------------------------ */
  const sparks: Particle[] = [];
  emitBurst(sparks, {
    x: origin.x,
    y: origin.y,
    count: 44,
    color: accent,
    alt,
    speed: [55, 280],
    size: [0.85, 1.9],
    life: [0.32, 0.7],
    prism: 0.7,
    drag: 2.6,
  });

  // Base distance to panel far corner defines ring radius
  const ringMax = Math.max(
    Math.hypot(box.x - origin.x, box.y - origin.y),
    Math.hypot(box.x + box.w - origin.x, box.y - origin.y),
    Math.hypot(box.x - origin.x, box.y + box.h - origin.y),
    Math.hypot(box.x + box.w - origin.x, box.y + box.h - origin.y),
  );

  /* ------------------------------------------------------------------ */
  /* Ambient rim embers (persist while panel stays open)                  */
  /* ------------------------------------------------------------------ */
  const ambient = opts.ambient !== false;
  const rimPath = roundRectPerimeter(box.w, box.h, box.r, 4);
  interface Ember {
    u: number;
    speed: number;
    ox: number;
    oy: number;
    size: number;
    color: string;
    seed: number;
    kind: 'orb' | 'star' | 'bokeh';
    comet: boolean;
  }
  const embers: Ember[] = [];
  const dust: Particle[] = [];
  let ambientBuilt = false;
  const buildAmbient = () => {
    ambientBuilt = true;
    const count = Math.min(46, Math.max(26, Math.round((box.w + box.h) / 22)));
    for (let i = 0; i < count; i++) {
      const isComet = i < 4;
      embers.push({
        u: Math.random() * rimPath.length,
        speed: (isComet ? -rnd(120, 180) : rnd(18, 56)) / 4,
        ox: rnd(-3, 3),
        oy: rnd(-3, 3),
        size: isComet ? rnd(1.6, 2.2) : rnd(0.7, 1.7),
        color: i % 7 === 0 ? alt : accent,
        seed: rnd(0, 100),
        kind: isComet ? 'star' : Math.random() < 0.25 ? 'star' : Math.random() < 0.2 ? 'bokeh' : 'orb',
        comet: isComet,
      });
    }
    for (let i = 0; i < 14; i++) {
      spawn(dust, {
        x: box.x + rnd(8, box.w - 8),
        y: box.y + rnd(8, box.h - 8),
        vx: rnd(-8, 8),
        vy: rnd(-12, -2),
        max: rnd(2.5, 5),
        size: rnd(0.6, 1.25),
        color: i % 4 === 0 ? alt : accent,
        kind: 'dust',
        alpha: 0.55,
        flow: 10,
        drag: 0.25,
        fadeIn: 0.25,
        fadeOut: 0.35,
      });
    }
  };

  const t0 = performance.now();
  let elapsed = 0;
  let lastReveal = false;

  rt.setFrame((dt, t) => {
    if (stopped) return;
    elapsed += dt * 1000;
    rt.fade(0.46);

    const ctx = rt.ctx;
    let active = 0;

    // Flyers
    for (let i = 0; i < flyers.length; i++) {
      const f = flyers[i];
      const age = elapsed - f.delay;
      if (age < 0) {
        f.p.alpha = 0;
        continue;
      }
      active++;
      const u = Math.min(1, age / f.dur);
      const e = easeOutCubic(u);
      let x: number;
      let y: number;
      let alpha: number;
      if (u < 1) {
        x = bez(f.ax, f.bx, f.cx, f.dx, e);
        y = bez(f.ay, f.by, f.cy, f.dy, e);
        const settle = u > 0.82 ? 1 - (u - 0.82) / 0.18 * 0.8 : 1;
        alpha = Math.min(1, age / 60) * settle * (f.soft ? 0.56 : 0.76);
      } else {
        const holdAge = age - f.dur;
        if (holdAge >= f.hold) {
          f.p.alpha = 0;
          continue;
        }
        const k = holdAge / f.hold;
        x = f.tx + Math.sin(t * 20 + i) * (1 - k) * 0.5;
        y = f.ty + Math.cos(t * 17 + i * 1.7) * (1 - k) * 0.5;
        alpha = (1 - k) * 0.45;
      }
      setPathVelocity(f.p, x, y, f.lx, f.ly, dt, 160);
      f.p.x = x;
      f.p.y = y;
      f.p.alpha = alpha;
      f.lx = x;
      f.ly = y;
      f.active = true;
    }

    drawParticles(ctx, ps, t);

    // Origin flash (restrained; shockwave rings are intentionally disabled)
    if (elapsed < 480) {
      const k = elapsed / 480;
      drawGlow(ctx, origin.x, origin.y, 34 + k * 64, accent, (1 - k) * 0.32);
      drawShockwave(ctx, origin.x, origin.y, 14 + easeOutCubic(k) * ringMax * 0.92, accent, (1 - k) * 0.5, 1.7);
    }

    // Sparks
    if (sparks.length) {
      stepParticles(sparks, dt, t);
      drawParticles(ctx, sparks, t);
    }

    if (ambient && ambientBuilt) {
      // embers along rim + comets
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const em of embers) {
        em.u += em.speed * dt * 14;
        if (em.u < 0) em.u += rimPath.length;
        if (em.u >= rimPath.length) em.u -= rimPath.length;
        const idx = Math.floor(em.u) % rimPath.length;
        const pt = rimPath[idx];
        const alpha = 0.45 + 0.4 * Math.sin(t * 3 + em.seed);
        const x = box.x + pt.x + em.ox;
        const y = box.y + pt.y + em.oy;
        if (em.comet) {
          for (let k = 1; k <= 9; k++) {
            const ci = ((Math.floor(em.u) - k * Math.sign(em.speed) + rimPath.length * 20) | 0) % rimPath.length;
            const cp = rimPath[ci];
            ctx.globalAlpha = ((1 - k / 10) * 0.38) * alpha;
            const s = em.size * (2.6 - k * 0.16);
            ctx.drawImage(getSprite(em.color, 'orb'), box.x + cp.x + em.ox - s, box.y + cp.y + em.oy - s, s * 2, s * 2);
          }
        }
        const spr = getSprite(em.color, em.kind);
        const s = em.size * 3.2;
        ctx.globalAlpha = Math.min(1, alpha * 0.9);
        ctx.drawImage(spr, x - s, y - s, s * 2, s * 2);
      }
      ctx.restore();

      // drifting dust inside panel
      if (dust.length < 14) {
        spawn(dust, {
          x: box.x + rnd(8, Math.max(9, box.w - 8)),
          y: box.y + rnd(box.h * 0.3, box.h - 6),
          vx: rnd(-8, 8),
          vy: rnd(-14, -3),
          max: rnd(2.5, 5),
          size: rnd(0.6, 1.25),
          color: Math.random() < 0.3 ? alt : accent,
          kind: 'dust',
          alpha: 0.5,
          flow: 12,
          drag: 0.25,
          fadeIn: 0.25,
          fadeOut: 0.35,
        });
      }
      stepParticles(dust, dt, t);
      drawParticles(ctx, dust, t);
    }

    if (elapsed > 900 && ambient && !ambientBuilt) buildAmbient();

    if (!ambient && active === 0 && elapsed > 1700) {
      rt.stop();
    }
  });

  rt.kick();
  void t0;
  return { stop, canvas: rt.canvas };
}

export interface FloatOutOptions {
  canvasClass?: string;
  tone?: string;
  alt?: string;
  origin?: { x: number; y: number };
  /** used when the panel DOM was already unmounted */
  rect?: SampleBox | null;
  zIndex?: number;
  z?: number;
  onDone?: () => void;
  burst?: number;
  speed?: number;
  duration?: number;
}

/** Dissolve a panel into drifting particles; the caller hides the DOM. */
export function floatOut(panel: HTMLElement | null, opts: FloatOutOptions = {}): void {
  const accent = opts.tone || '#38f8ff';
  const alt = opts.alt || '#a78bfa';
  const reduced = prefersReducedMotion();

  let points: SamplePoint[] = [];
  let box: SampleBox | null = opts.rect ?? null;
  if (panel) {
    const sample = sampleElement(panel, { accent, maxPoints: 720 });
    points = sample.points;
    box = sample.box;
  } else if (box) {
    points = samplePerimeter(box, accent, 6);
  }

  const origin = opts.origin || (box ? { x: box.x + box.w / 2, y: box.y + box.h / 2 } : { x: innerWidth / 2, y: innerHeight / 2 });

  if (reduced) {
    opts.onDone?.();
    return;
  }

  const rt = createViewportCanvas(opts.canvasClass || '', opts.zIndex);
  const ps: Particle[] = [];
  const duration = opts.duration ?? 780;
  const speedScale = opts.speed ?? 1;

  for (const sp of points) {
    const dx = sp.x - origin.x;
    const dy = sp.y - origin.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    const outward = rnd(40, 260) * speedScale;
    const a = Math.atan2(uy, ux) + rnd(-0.55, 0.55) * (Math.random() < 0.3 ? 1.6 : 0.6);
    const spd = outward + rnd(0, 110);
    const layer = sp.layer;
    spawn(ps, {
      x: sp.x,
      y: sp.y,
      vx: Math.cos(a) * spd + ux * 30,
      vy: Math.sin(a) * spd + uy * 30 - rnd(0, 45),
      max: (duration / 1000) * rnd(0.65, 1.2),
      size: layer === 'text' ? rnd(0.9, 1.6) : rnd(1.05, 2.3),
      color: layer === 'text' ? (Math.random() < 0.2 ? accent : sp.c) : sp.c,
      kind: Math.random() < 0.24 ? 'star' : layer === 'lattice' ? 'dust' : 'orb',
      drag: rnd(1.8, 3.4),
      flow: rnd(18, 52),
      gravity: -rnd(0, 26),
      prism: Math.random() < 0.5 ? rnd(0.4, 1) : 0,
      alpha: layer === 'lattice' ? 0.6 : 0.95,
      fadeIn: 0,
      fadeOut: 0.62,
      trail: 0.045,
    });
  }

  // Origin sparks and ring
  emitBurst(ps, {
    x: origin.x,
    y: origin.y,
    count: opts.burst ?? 56,
    color: accent,
    alt,
    speed: [90, 380],
    size: [1, 2.6],
    life: [0.4, 0.85],
    prism: 0.9,
    drag: 2.6,
  });

  let elapsed = 0;
  let stopAt = 0;
  const maxLife = Math.max(duration + 420, ...ps.map((p) => p.max * 1000));
  stopAt = maxLife + 180;

  rt.setFrame((dt, t) => {
    elapsed += dt * 1000;
    rt.fade(0.24);
    const ctx = rt.ctx;
    stepParticles(ps, dt, t);
    drawParticles(ctx, ps, t);
    if (elapsed < 520) {
      const k = elapsed / 520;
      drawShockwave(ctx, origin.x, origin.y, 10 + easeOutCubic(k) * 190, accent, (1 - k) * 0.55, 1.8);
    }
    if (elapsed > stopAt) {
      rt.stop();
      disposeViewportCanvas(rt);
      opts.onDone?.();
    }
  });
  rt.kick();
}

export type { SampleBox };