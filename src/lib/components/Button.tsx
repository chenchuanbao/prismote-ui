import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import {
  FxRuntime,
  Particle,
  SpriteKind,
  TAU,
  clamp,
  drawGlow,
  drawParticles,
  drawShockwave,
  easeOutCubic,
  emitBurst,
  getSprite,
  hexA,
  lerp,
  rnd,
  roundRectPerimeter,
  spawn,
  stepParticles,
} from '../core/engine';
import { sampleElement } from '../core/sampler';
import { toneOf } from '../core/tones';
import { useFx } from '../hooks/useFx';
import { useIsLight } from '../hooks/useParticleTheme';

export type ButtonVariant = 'magnetic' | 'constellation' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ParticleButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  variant?: ButtonVariant;
  tone?: string;
  size?: ButtonSize;
  loading?: boolean;
  children?: React.ReactNode;
}

export interface ParticleButtonHandle {
  materialize: () => void;
  shatter: (origin?: { x: number; y: number }) => void;
}

interface Fly {
  p: Particle;
  tx: number;
  ty: number;
  sx: number;
  sy: number;
  sz: number;
  phase: number;
  delay: number;
  dur: number;
  age: number;
  lx: number;
  ly: number;
  cx: number;
  cy: number;
  mode: 'sphere' | 'swirl';
  alpha: number;
  size0: number;
}

interface Ring {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  max: number;
  color: string;
}

const PAD = 90;

export const Button = forwardRef<ParticleButtonHandle, ParticleButtonProps>(function Button(
  {
    variant = 'magnetic',
    tone = 'chrome',
    size = 'md',
    loading = false,
    children,
    className = '',
    onClick,
    onPointerMove,
    onPointerLeave,
    disabled,
    ...rest
  },
  ref,
) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isLight = useIsLight();
  const [shattering, setShattering] = useState(false);
  const shatterTimer = useRef<number | null>(null);

  const def = toneOf(tone);
  const st = useRef({
    ps: [] as Particle[],
    fly: [] as Fly[],
    rings: [] as Ring[],
    sparks: [] as Particle[],
    hover: false,
    px: -999,
    py: -999,
    loading,
    variant,
    tone,
    def,
    isLight,
    emitAcc: 0,
    shootAt: 0,
    shattering: false,
    layout: { ox: 0, oy: 0, w: 0, h: 0 },
  }).current;
  st.loading = loading;
  st.variant = variant;
  st.tone = tone;
  st.def = def;
  st.isLight = isLight;
  st.shattering = shattering;

  const buildTargets = () => {
    const cv = canvasRef.current;
    const btn = btnRef.current;
    if (!cv || !btn) return null;
    const cr = cv.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    const ox = br.left - cr.left;
    const oy = br.top - cr.top;
    const w = br.width;
    const h = br.height;
    st.layout = { ox, oy, w, h };
    const d = st.def;
    const rim = roundRectPerimeter(w, h, Math.min(18, h / 2), 5).map((p, i) => ({
      x: ox + p.x,
      y: oy + p.y,
      c: i % 9 === 0 ? d.alt : i % 4 === 0 ? '#ffffff' : d.core,
      big: true,
      r: (i * 0.618) % 1,
    }));
    let txt: Array<{ x: number; y: number; c: string; big: boolean; r: number }> = [];
    const lbl = labelRef.current;
    if (lbl) {
      const s = sampleElement(lbl, {
        rim: false,
        lattice: false,
        icons: false,
        accent: d.core,
        textColor: st.isLight ? '#0b1220' : d.core,
        textStep: 5,
        maxPoints: 64,
      });
      txt = s.points.map((p) => ({
        x: p.x - cr.left,
        y: p.y - cr.top,
        c: p.r < 0.14 ? d.core : p.c,
        big: false,
        r: p.r,
      }));
    }
    return { rim, txt, ox, oy, w, h };
  };

  const startMaterialize = () => {
    const t = buildTargets();
    if (!t) return;
    const d = st.def;
    const { ox, oy, w, h } = t;
    const cx = ox + w / 2;
    const cy = oy + h / 2;
    const radius = Math.max(w, h) * 0.42;
    const make = (pts: typeof t.rim, layerRim: boolean) => {
      for (const pt of pts) {
        const a = Math.random() * TAU;
        const b = Math.acos(rnd(-1, 1));
        const rr = radius * rnd(0.55, 1.1);
        const sx = Math.sin(b) * Math.cos(a) * rr;
        const sy = Math.cos(b) * rr * 0.72;
        const sz = Math.sin(b) * Math.sin(a) * rr;
        const p = spawn(st.ps, {
          x: cx,
          y: cy,
          max: 1,
          life: 0.5,
          fadeIn: 0,
          fadeOut: 0,
          size: layerRim ? rnd(0.85, 1.5) : rnd(0.65, 1.15),
          color: pt.c,
          kind: layerRim ? (Math.random() < 0.18 ? 'star' : 'orb') : Math.random() < 0.1 ? 'star' : 'orb',
          prism: Math.random() < 0.28 ? rnd(0.3, 0.7) : 0,
          trail: 0,
          alpha: 0,
        });
        // remove from generic system so only flyer draws it
        st.ps.pop();
        st.fly.push({
          p,
          tx: pt.x,
          ty: pt.y,
          sx,
          sy,
          sz,
          phase: rnd(0, TAU),
          delay: layerRim ? pt.r * 60 : 20 + pt.r * 70,
          dur: layerRim ? rnd(320, 440) : rnd(280, 380),
          age: 0,
          lx: cx,
          ly: cy,
          cx,
          cy,
          mode: 'sphere',
          alpha: layerRim ? 0.72 : 0.52,
          size0: p.size,
        });
      }
    };
    make(t.rim, true);
    make(t.txt, false);
    st.rings.push({ x: cx, y: cy, r: 6, maxR: Math.max(w, h) * 0.82 + PAD * 0.5, life: 0, max: 0.62, color: d.core });
  };

  const shatter = (origin?: { x: number; y: number }) => {
    const t = buildTargets();
    if (!t) return;
    const d = st.def;
    const cv = canvasRef.current!;
    const cr = cv.getBoundingClientRect();
    const click = origin
      ? { x: origin.x - cr.left, y: origin.y - cr.top }
      : { x: t.ox + t.w / 2, y: t.oy + t.h / 2 };
    // Keep the click shatter delicate: sample a subset of rim/text points so the
    // flare reads as a thin prismatic shimmer instead of a dense white blob.
    const all = [...t.rim.filter((_, i) => i % 2 === 0), ...t.txt.filter((_, i) => i % 3 === 0)];
    for (const pt of all) {
      const dx = pt.x - click.x;
      const dy = pt.y - click.y;
      const dist = Math.hypot(dx, dy) || 1;
      const spd = rnd(26, 130) + (t.w * 0.1) / (1 + dist * 0.04);
      const ang = Math.atan2(dy, dx) + rnd(-0.35, 0.35);
      spawn(st.ps, {
        x: pt.x,
        y: pt.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - rnd(6, 34),
        max: rnd(0.26, 0.48),
        size: pt.big ? rnd(0.85, 1.55) : rnd(0.7, 1.25),
        color: Math.random() < 0.22 ? d.alt : pt.c,
        kind: Math.random() < 0.2 ? 'star' : 'orb',
        drag: 3.4,
        flow: rnd(6, 20),
        gravity: 46,
        prism: Math.random() < 0.45 ? rnd(0.35, 0.85) : 0,
        fadeIn: 0.02,
        fadeOut: 0.62,
        trail: 0.014,
      });
      // reforming stream
      const a0 = Math.random() * TAU;
      const rr = rnd(18, 58);
      const p2 = spawn([], {
        x: pt.x + Math.cos(a0) * rr,
        y: pt.y + Math.sin(a0) * rr,
        max: 1,
        life: 0.42,
        fadeIn: 0,
        fadeOut: 0,
        size: pt.big ? rnd(0.8, 1.4) : rnd(0.68, 1.15),
        color: pt.c,
        kind: Math.random() < 0.18 ? 'star' : 'orb',
        prism: Math.random() < 0.3 ? 0.6 : 0,
        trail: 0,
        alpha: 0,
      });
      st.fly.push({
        p: p2,
        tx: pt.x,
        ty: pt.y,
        sx: pt.x + Math.cos(a0) * rr,
        sy: pt.y + Math.sin(a0) * rr,
        sz: 0,
        phase: a0 + rnd(-0.6, 0.6),
        delay: 60 + pt.r * 50,
        dur: rnd(300, 400),
        age: 0,
        lx: pt.x,
        ly: pt.y,
        cx: t.ox + t.w / 2,
        cy: t.oy + t.h / 2,
        mode: 'swirl',
        alpha: 0.7,
        size0: p2.size,
      });
    }
    emitBurst(st.sparks, {
      x: click.x,
      y: click.y,
      count: 14,
      color: d.core,
      alt: d.alt,
      speed: [45, 150],
      size: [0.7, 1.55],
      life: [0.2, 0.42],
      prism: 0.85,
      drag: 3,
    });
    st.rings.push({
      x: click.x,
      y: click.y,
      r: 4,
      maxR: Math.max(t.w, t.h) * (variant === 'ghost' ? 0.5 : 0.78),
      life: 0,
      max: 0.45,
      color: d.core,
    });
  };

  useImperativeHandle(ref, () => ({
    materialize: startMaterialize,
    shatter: (origin) => shatter(origin),
  }));

  useEffect(() => {
    startMaterialize();
    return () => {
      if (shatterTimer.current) window.clearTimeout(shatterTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-materialise when loading ends or variant changes
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    startMaterialize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, variant]);

  const rtRef = useFx(canvasRef, (rt: FxRuntime, dt: number, t: number) => {
    const ctx = rt.ctx;
    rt.fade(0.34);
    const cv = rt.canvas;
    const cr = cv.getBoundingClientRect();
    const btn = btnRef.current;
    const d = st.def;

    let ox = st.layout.ox;
    let oy = st.layout.oy;
    let w = st.layout.w;
    let h = st.layout.h;
    if (btn) {
      const br = btn.getBoundingClientRect();
      ox = br.left - cr.left;
      oy = br.top - cr.top;
      w = br.width;
      h = br.height;
      st.layout = { ox, oy, w, h };
    }
    const cx = ox + w / 2;
    const cy = oy + h / 2;
    const rad = Math.min(19, h / 2);

    /* ---------------- ambient layer per variant ---------------- */
    if (st.variant === 'constellation' && w > 0) {
      const per = roundRectPerimeter(w, h, rad, 26);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const nodes = per.map((p, i) => {
        const wob = Math.sin(t * 1.3 + i * 1.7) * 1.2;
        return { x: ox + p.x + wob, y: oy + p.y * 1 + Math.cos(t * 1.1 + i) * 1.2, tw: 0.45 + 0.55 * Math.sin(t * 2.2 + i * 1.3) };
      });
      ctx.lineWidth = 0.7;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        const b = nodes[(i + 1) % nodes.length];
        const dd = Math.hypot(a.x - b.x, a.y - b.y);
        const near = st.hover ? clamp(1 - Math.abs(a.x - st.px) / (w * 0.7), 0.12, 1) : 0.22;
        const alpha = (0.05 + 0.18 * Math.max(near, 0.1)) * (0.45 + 0.55 * a.tw);
        ctx.strokeStyle = hexA(i % 3 === 0 ? d.alt : d.core, Math.min(0.3, alpha));
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        if (st.hover && dd < 130) {
          ctx.strokeStyle = hexA(d.core, 0.16 * a.tw);
          ctx.beginPath();
          ctx.moveTo(st.px, st.py);
          ctx.lineTo(a.x, a.y);
          ctx.stroke();
        }
      }
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const star = i % 4 === 0;
        const spr = getSprite(star ? d.alt : d.core, star ? 'star' : 'orb');
        const nearNode = st.hover && Math.hypot(n.x - st.px, n.y - st.py) < 70;
        const s = (star ? 3.1 : 2.1) + n.tw * (star ? 1.5 : 0.9) + (nearNode ? 0.8 : 0);
        ctx.globalAlpha = clamp(0.3 + 0.36 * n.tw, 0, 1);
        ctx.drawImage(spr, n.x - s, n.y - s, s * 2, s * 2);
      }
      ctx.restore();

      // shooting star occasionally around the rim
      const cycle = t % 2.6;
      if (cycle < 0.55 && per.length > 4) {
        const u = cycle / 0.55;
        const idx = Math.floor(u * (per.length - 1));
        const p = per[idx];
        const tail = per[Math.max(0, idx - 3)];
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = hexA(d.core, (1 - u) * 0.42);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(ox + tail.x, oy + tail.y);
        ctx.lineTo(ox + p.x, oy + p.y);
        ctx.stroke();
        ctx.restore();
      }
    } else {
      // magnetic + ghost + loading: drifting perimeter glints
      const per = roundRectPerimeter(w, h, rad, 4);
      if (per.length > 0) {
        const count = st.variant === 'ghost' ? 12 : 16;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < count; i++) {
          const speed = st.variant === 'ghost' ? 10 : st.hover ? 46 : 14;
          const u = ((t * speed + i * 57.3) % per.length + per.length) % per.length;
          const p = per[Math.floor(u) % per.length];
          const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.6 + i * 1.3));
          const alpha = (st.variant === 'ghost' ? 0.28 : st.hover ? 0.64 : 0.34) * tw;
          const star = i % 6 === 0;
          const spr = getSprite(i % 5 === 0 ? d.alt : d.core, star ? 'star' : 'orb');
          const s = (star ? 3.0 : 1.7) * (st.hover ? 1.1 : 1);
          ctx.globalAlpha = clamp(alpha, 0, 1);
          ctx.drawImage(spr, ox + p.x - s, oy + p.y - s, s * 2, s * 2);
        }
        ctx.restore();
      }
      // pointer hover: magnetic orbit sparks + soft halo
      if (st.hover && !st.loading) {
        drawGlow(ctx, st.px, st.py, 38, d.core, 0.13);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 12; i++) {
          const a = t * (2.4 + (i % 3) * 0.35) + (i / 12) * TAU;
          const rx = 26 + (i % 4) * 8;
          const ry = rx * 0.55;
          const x = st.px + Math.cos(a) * rx;
          const y = st.py + Math.sin(a) * ry;
          const spr = getSprite(i % 4 === 0 ? d.alt : d.core, i % 5 === 0 ? 'star' : 'orb');
          const s = 1.55 + (i % 3) * 0.45;
          ctx.globalAlpha = 0.42 + 0.28 * Math.sin(t * 5 + i);
          ctx.drawImage(spr, x - s, y - s, s * 2, s * 2);
        }
        ctx.restore();
      }
    }

    // loading: twin comet arcs tracing the button border + soft core glow
    if (st.loading && w > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pad = 3;
      const per = roundRectPerimeter(w + pad * 2, h + pad * 2, rad + pad * 0.6, 2.5);
      const n = per.length;
      if (n > 8) {
        const seg = Math.max(10, Math.floor(n * 0.24));
        for (let arc = 0; arc < 2; arc++) {
          const dir = arc === 0 ? 1 : -1;
          const base = t * 160 * dir + (arc === 0 ? 0 : n * 0.5);
          const col = arc === 0 ? d.core : d.alt;
          for (let k = 0; k < seg; k++) {
            const i0 = (((Math.round(base + dir * k) % n) + n) % n);
            const i1 = (((Math.round(base + dir * (k + 1)) % n) + n) % n);
            const a = per[i0];
            const b = per[i1];
            ctx.strokeStyle = hexA(col, Math.pow(1 - k / seg, 1.5) * 0.72);
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(ox - pad + a.x, oy - pad + a.y);
            ctx.lineTo(ox - pad + b.x, oy - pad + b.y);
            ctx.stroke();
          }
          const hi = (((Math.round(base) % n) + n) % n);
          const hp = per[hi];
          const hx = ox - pad + hp.x;
          const hy = oy - pad + hp.y;
          ctx.globalAlpha = 0.95;
          ctx.drawImage(getSprite(col, 'star'), hx - 4.5, hy - 4.5, 9, 9);
          ctx.globalAlpha = 0.9;
          ctx.drawImage(getSprite('#ffffff', 'orb'), hx - 2, hy - 2, 4, 4);
          ctx.globalAlpha = 1;
        }
      }
      ctx.restore();
      drawGlow(ctx, cx, cy, Math.min(w * 0.4, 72), d.core, 0.14 + 0.05 * Math.sin(t * 5));
    }

    /* ---------------- flyers (materialize / reform) ---------------- */
    const drawList: Particle[] = [];
    if (st.fly.length) {
      for (let i = st.fly.length - 1; i >= 0; i--) {
        const f = st.fly[i];
        f.age += dt * 1000;
        const age = f.age - f.delay;
        if (age < 0) continue;
        const u = Math.min(1, age / f.dur);
        const p = f.p;
        let x: number;
        let y: number;
        let alpha: number;
        if (f.mode === 'sphere') {
          const e = easeOutCubic(u);
          const ang = f.phase + t * 1.9;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const x3 = f.sx * ca - f.sz * sa;
          const z3 = f.sx * sa + f.sz * ca;
          const rx = lerp(x3, f.tx - f.cx, e);
          const ry = lerp(f.sy, f.ty - f.cy, e);
          const z = lerp(z3, 0, e);
          const persp = 460 / (460 + z);
          x = f.cx + rx * persp;
          y = f.cy + ry * persp;
          p.size = f.size0 * clamp(persp, 0.42, 1.75);
          alpha = Math.min(1, age / 80) * (1 - Math.pow(clamp((u - 0.82) / 0.18, 0, 1), 1.4)) * f.alpha;
        } else {
          // swirl reform: quadratic curve from start to target with rotating pull
          const e = easeOutCubic(u);
          const mx = (f.sx + f.tx) / 2;
          const my = (f.sy + f.ty) / 2;
          const swirl = 42 * Math.sin(f.phase + t * 2.4);
          const nx = -(f.ty - f.sy);
          const ny = f.tx - f.sx;
          const nl = Math.hypot(nx, ny) || 1;
          const qx = mx + (nx / nl) * swirl;
          const qy = my + (ny / nl) * swirl;
          const m = 1 - e;
          x = m * m * f.sx + 2 * m * e * qx + e * e * f.tx;
          y = m * m * f.sy + 2 * m * e * qy + e * e * f.ty;
          alpha = Math.min(1, age / 70) * (u > 0.86 ? 1 - (u - 0.86) / 0.14 : 1) * f.alpha;
        }
        // Flyers are rendered as crisp points: writing per-frame displacement into
        // vx/vy made drawParticles stretch huge radial streaks into a white blob.
        p.vx = 0;
        p.vy = 0;
        p.x = x;
        p.y = y;
        p.alpha = Math.max(0, alpha);
        f.lx = x;
        f.ly = y;
        if (u >= 1) {
          st.fly.splice(i, 1);
          continue;
        }
        drawList.push(p);
      }
    }

    /* ---------------- burst particles ---------------- */
    stepParticles(st.ps, dt, t);
    stepParticles(st.sparks, dt, t);
    drawParticles(ctx, st.ps, t);
    drawParticles(ctx, st.sparks, t);
    if (drawList.length) drawParticles(ctx, drawList, t);

    /* ---------------- rings ---------------- */
    for (let i = st.rings.length - 1; i >= 0; i--) {
      const r = st.rings[i];
      r.life += dt;
      const k = r.life / r.max;
      if (k >= 1) {
        st.rings.splice(i, 1);
        continue;
      }
      const e = easeOutCubic(k);
      drawShockwave(ctx, r.x, r.y, 4 + e * r.maxR, r.color, (1 - k) * 0.6, 1.6);
    }
  });

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const cv = canvasRef.current;
    if (cv) {
      const cr = cv.getBoundingClientRect();
      st.hover = true;
      st.px = e.clientX - cr.left;
      st.py = e.clientY - cr.top;
      // occasional dust trail
      if (Math.random() < 0.55 && st.variant !== 'constellation') {
        spawn(st.ps, {
          x: st.px + rnd(-4, 4),
          y: st.py + rnd(-4, 4),
          vx: rnd(-26, 26),
          vy: rnd(-34, 10),
          max: rnd(0.35, 0.7),
          size: rnd(0.7, 1.5),
          color: Math.random() < 0.35 ? st.def.alt : st.def.core,
          kind: Math.random() < 0.2 ? 'star' : 'dust',
          flow: 26,
          drag: 2.2,
          alpha: 0.8,
          fadeIn: 0.05,
          fadeOut: 0.6,
        });
      }
    }
    onPointerMove?.(e);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    st.hover = false;
    onPointerLeave?.(e);
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || loading) {
      e.preventDefault();
      return;
    }
    shatter({ x: e.clientX, y: e.clientY });
    setShattering(true);
    if (shatterTimer.current) window.clearTimeout(shatterTimer.current);
    shatterTimer.current = window.setTimeout(() => setShattering(false), 300);
    onClick?.(e);
  };

  return (
    <button
      ref={btnRef}
      type="button"
      className={`pn-btn is-${variant} is-${size}${loading ? ' is-loading' : ''}${shattering ? ' is-shattering' : ''}${className ? ' ' + className : ''}`}
      data-tone={tone}
      disabled={disabled}
      onClick={handleClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      {...rest}
    >
      <canvas ref={canvasRef} className="pn-btn-fx" aria-hidden="true" />
      <span className="pn-btn-sheen" aria-hidden="true" />
      <span className="pn-btn-label" ref={labelRef}>
        {loading && <LoaderCircle className="pn-btn-spinner" size={15} strokeWidth={2.2} aria-hidden="true" />}
        <span className="pn-btn-text">{children}</span>
      </span>
    </button>
  );
});