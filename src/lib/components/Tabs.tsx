import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  FxRuntime,
  Particle,
  TAU,
  clamp,
  drawParticles,
  drawShockwave,
  easeOutCubic,
  getSprite,
  hexA,
  lerp,
  rnd,
  roundRectPerimeter,
  setPathVelocity,
  spawn,
  stepParticles,
} from '../core/engine';
import { useFx } from '../hooks/useFx';

export interface ParticleTabItem {
  value: string;
  label: React.ReactNode;
  badge?: React.ReactNode;
}

export interface ParticleTabsProps {
  items: ParticleTabItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  className?: string;
}

interface Fly {
  p: Particle;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  cx: number;
  cy: number;
  dx: number;
  dy: number;
  delay: number;
  dur: number;
  age: number;
  lx: number;
  ly: number;
  size0: number;
}

interface Scan {
  x: number;
  y0: number;
  y1: number;
  age: number;
  max: number;
  color: string;
}

const PAD = 70;
const CORE = '#3ee6ff';
const ALT = '#8b7bff';

export function Tabs({ items, value, defaultValue, onChange, className = '' }: ParticleTabsProps) {
  const [internal, setInternal] = useState(defaultValue ?? items[0]?.value ?? '');
  const active = value !== undefined ? value : internal;
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const prevRect = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const st = useRef({
    thumb: { x: 0, y: 0, w: 0, h: 0 },
    ps: [] as Particle[],
    flies: [] as Fly[],
    scans: [] as Scan[],
    rings: [] as Array<{ x: number; y: number; life: number; max: number; maxR: number; color: string }>,
    hover: -1,
  }).current;

  const measure = useCallback(() => {
    const root = rootRef.current;
    const idx = items.findIndex((it) => it.value === active);
    const btn = btnRefs.current[idx];
    if (!root || !btn) return;
    const rr = root.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    const next = { x: br.left - rr.left, y: br.top - rr.top, w: br.width, h: br.height };
    st.thumb = next;
    if (thumbRef.current) {
      thumbRef.current.style.width = `${next.w}px`;
      thumbRef.current.style.height = `${next.h}px`;
      thumbRef.current.style.transform = `translate(${next.x}px, ${next.y}px)`;
    }
  }, [active, items, st]);

  useLayoutEffect(() => {
    measure();
  }, [measure]);

  useEffect(() => {
    const ro = new ResizeObserver(() => measure());
    if (rootRef.current) ro.observe(rootRef.current);
    return () => ro.disconnect();
  }, [measure]);

  /* Emit particle migration whenever the active tab changes */
  const first = useRef(true);
  useEffect(() => {
    const prev = prevRect.current;
    const cur = st.thumb;
    if (first.current) {
      first.current = false;
      prevRect.current = { ...cur };
      return;
    }
    if (!prev || cur.w < 1) {
      prevRect.current = { ...cur };
      return;
    }
    const cv = canvasRef.current;
    if (!cv) return;
    const cr = cv.getBoundingClientRect();
    const from = { x: prev.x + PAD, y: prev.y + PAD, w: prev.w, h: prev.h };
    const to = { x: cur.x + PAD, y: cur.y + PAD, w: cur.w, h: cur.h };
    const movingRight = to.x >= from.x;

    // 1) arcing flow from old pill to new pill
    for (let i = 0; i < 42; i++) {
      const u0 = Math.random();
      const ax = from.x + u0 * from.w;
      const ay = from.y + from.h * rnd(0.15, 0.85);
      const dx = to.x + Math.random() * to.w;
      const dy = to.y + to.h * rnd(0.15, 0.85);
      const peak = rnd(-1, 1) * (movingRight ? 1 : -1) * rnd(30, 96);
      const p = spawn([], {
        x: ax,
        y: ay,
        max: 1,
        life: 0.5,
        fadeIn: 0,
        fadeOut: 0,
        size: rnd(0.65, 1.45),
        color: Math.random() < 0.3 ? ALT : Math.random() < 0.05 ? '#ffffff' : CORE,
        kind: Math.random() < 0.26 ? 'star' : Math.random() < 0.12 ? 'bokeh' : 'orb',
        prism: Math.random() < 0.3 ? rnd(0.4, 0.9) : 0,
        trail: 0.036,
        alpha: 0,
      });
      st.flies.push({
        p,
        ax,
        ay,
        bx: lerp(ax, dx, 0.33),
        by: lerp(ay, dy, 0.33) + peak,
        cx: lerp(ax, dx, 0.72),
        cy: lerp(ay, dy, 0.8) + peak * 0.55,
        dx,
        dy,
        delay: rnd(0, 90),
        dur: rnd(420, 620),
        age: 0,
        lx: ax,
        ly: ay,
        size0: p.size,
      });
    }
    // 2) burst around new tab rim
    const rimPts = roundRectPerimeter(to.w, to.h, Math.min(15, to.h / 2), 7);
    for (let i = 0; i < 24; i++) {
      const pt = rimPts[i % rimPts.length];
      const x = to.x + pt.x;
      const y = to.y + pt.y;
      const ang = Math.atan2(pt.y - to.h / 2, pt.x - to.w / 2) + rnd(-0.3, 0.3);
      const spd = rnd(40, 190);
      spawn(st.ps, {
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - rnd(0, 24),
        max: rnd(0.32, 0.62),
        size: rnd(0.65, 1.4),
        color: i % 4 === 0 ? ALT : CORE,
        kind: Math.random() < 0.3 ? 'star' : 'orb',
        drag: 2.6,
        flow: 24,
        prism: Math.random() < 0.25 ? 0.7 : 0,
        fadeIn: 0.05,
        fadeOut: 0.55,
        trail: 0.028,
      });
    }
    // 3) vertical scan line across new tab
    st.scans.push({ x: 0, y0: to.y - 16, y1: to.y + to.h + 16, age: 0, max: 0.44, color: CORE });
    st.rings.push({ x: to.x + to.w / 2, y: to.y + to.h / 2, life: 0, max: 0.5, maxR: Math.max(to.w, to.h) * 0.95 + 26, color: CORE });
    prevRect.current = { ...cur };
    void cr;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const select = (v: string, idx: number) => {
    if (v === active) return;
    if (value === undefined) setInternal(v);
    st.hover = idx;
    onChange?.(v);
  };

  const rtRef = useFx(canvasRef, (rt: FxRuntime, dt: number, t: number) => {
    const ctx = rt.ctx;
    rt.fade(0.33);
    const cr = rt.canvas.getBoundingClientRect();
    const th = st.thumb;
    if (th.w < 1) return;
    const x = th.x + PAD;
    const y = th.y + PAD;

    // ambient embers orbiting the active pill
    const per = roundRectPerimeter(th.w, th.h, Math.min(15, th.h / 2), 4);
    if (per.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) {
        const u = ((t * (i % 3 === 0 ? 26 : 12) + i * 41.3) % per.length + per.length) % per.length;
        const pt = per[Math.floor(u) % per.length];
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.8 + i * 1.3));
        const spr = getSprite(i % 4 === 0 ? ALT : CORE, i % 5 === 0 ? 'star' : 'orb');
        const s = i % 5 === 0 ? 4.2 : 2.3;
        ctx.globalAlpha = 0.42 * tw;
        ctx.drawImage(spr, x + pt.x - s, y + pt.y - s, s * 2, s * 2);
      }
      ctx.restore();
    }

    // scanning laser
    for (let i = st.scans.length - 1; i >= 0; i--) {
      const sc = st.scans[i];
      sc.age += dt;
      const k = sc.age / sc.max;
      if (k >= 1) {
        st.scans.splice(i, 1);
        continue;
      }
      const px = x + (th.w + 26) * k - 13;
      const grad = ctx.createLinearGradient(sc.y0, 0, sc.y1, 0);
      grad.addColorStop(0, hexA(sc.color, 0));
      grad.addColorStop(0.5, hexA(sc.color, (1 - k) * 0.9));
      grad.addColorStop(1, hexA(sc.color, 0));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px, sc.y0);
      ctx.lineTo(px, sc.y1);
      ctx.stroke();
      ctx.restore();
    }

    // flying arc particles
    const list: Particle[] = [];
    for (let i = st.flies.length - 1; i >= 0; i--) {
      const f = st.flies[i];
      f.age += dt * 1000;
      const age = f.age - f.delay;
      if (age < 0) continue;
      const u = Math.min(1, age / f.dur);
      const e = easeOutCubic(u);
      const m = 1 - e;
      const nx = m * m * m * f.ax + 3 * m * m * e * f.bx + 3 * m * e * e * f.cx + e * e * e * f.dx;
      const ny = m * m * m * f.ay + 3 * m * m * e * f.by + 3 * m * e * e * f.cy + e * e * e * f.dy;
      const p = f.p;
      setPathVelocity(p, nx, ny, f.lx, f.ly, dt, 170);
      p.x = nx;
      p.y = ny;
      p.size = f.size0 * lerp(1.15, 0.8, e);
      p.alpha = Math.min(1, age / 60) * (u > 0.8 ? 1 - (u - 0.8) / 0.2 : 1);
      f.lx = nx;
      f.ly = ny;
      if (u >= 1) {
        st.flies.splice(i, 1);
        continue;
      }
      list.push(p);
    }

    stepParticles(st.ps, dt, t);
    drawParticles(ctx, st.ps, t);
    if (list.length) drawParticles(ctx, list, t);

    for (let i = st.rings.length - 1; i >= 0; i--) {
      const r = st.rings[i];
      r.life += dt;
      const k = r.life / r.max;
      if (k >= 1) {
        st.rings.splice(i, 1);
        continue;
      }
      drawShockwave(ctx, r.x, r.y, 6 + easeOutCubic(k) * (r.maxR - 6), r.color, (1 - k) * 0.5, 1.4);
    }
  });

  return (
    <div ref={rootRef} className={`pn-tabs${className ? ' ' + className : ''}`} role="tablist">
      <canvas ref={canvasRef} className="pn-tabs-fx" aria-hidden="true" />
      <span ref={thumbRef} className="pn-tabs-thumb" aria-hidden="true" />
      {items.map((it, i) => {
        const on = it.value === active;
        return (
          <button
            key={it.value}
            ref={(el) => {
              btnRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={on}
            className={`pn-tab${on ? ' is-active' : ''}`}
            onPointerEnter={() => {
              st.hover = i;
            }}
            onPointerLeave={() => {
              if (st.hover === i) st.hover = -1;
            }}
            onClick={() => select(it.value, i)}
          >
            <span className="pn-tab-label">{it.label}</span>
            {it.badge !== undefined && <span className="pn-tab-badge">{it.badge}</span>}
          </button>
        );
      })}
    </div>
  );
}