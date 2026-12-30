import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  FxRuntime,
  Particle,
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

export interface MenuItem {
  value: string;
  label: React.ReactNode;
  meta?: React.ReactNode;
}

export interface ParticleMenuProps {
  items: MenuItem[];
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

interface Shoot {
  p: Particle;
  x0: number;
  y0: number;
  delay: number;
  dur: number;
  age: number;
  vx: number;
  vy: number;
  lx: number;
  ly: number;
}

const PAD = 48;
const CORE = '#3ee6ff';
const ALT = '#8b7bff';
const MINT = '#36f2c2';

export function Menu({ items, value, defaultValue, onChange, className = '' }: ParticleMenuProps) {
  const [internal, setInternal] = useState(defaultValue ?? items[0]?.value ?? '');
  const active = value !== undefined ? value : internal;
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const railRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const prevRect = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const st = useRef({
    rect: { x: 0, y: 0, w: 0, h: 0 },
    ps: [] as Particle[],
    flies: [] as Fly[],
    shoots: [] as Shoot[],
    scans: [] as Array<{ x0: number; y0: number; y1: number; age: number; max: number }>,
    rings: [] as Array<{ x: number; y: number; life: number; max: number; maxR: number }>,
  }).current;

  const measure = useCallback(() => {
    const root = rootRef.current;
    const idx = items.findIndex((it) => it.value === active);
    const btn = btnRefs.current[idx];
    if (!root || !btn) return;
    const rr = root.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    const next = { x: br.left - rr.left, y: br.top - rr.top, w: br.width, h: br.height };
    st.rect = next;
    if (railRef.current) {
      railRef.current.style.height = `${next.h}px`;
      railRef.current.style.transform = `translateY(${next.y}px)`;
    }
  }, [active, items, st]);

  useLayoutEffect(() => measure(), [measure]);
  useEffect(() => {
    const ro = new ResizeObserver(() => measure());
    if (rootRef.current) ro.observe(rootRef.current);
    return () => ro.disconnect();
  }, [measure]);

  const first = useRef(true);
  useEffect(() => {
    const prev = prevRect.current;
    const cur = st.rect;
    if (first.current) {
      first.current = false;
      prevRect.current = { ...cur };
      return;
    }
    if (!prev || cur.w < 1) {
      prevRect.current = { ...cur };
      return;
    }
    const from = { x: prev.x + PAD, y: prev.y + PAD, w: prev.w, h: prev.h };
    const to = { x: cur.x + PAD, y: cur.y + PAD, w: cur.w, h: cur.h };
    const down = to.y >= from.y;

    // rail particles flow from old item to new item along curved arcs
    for (let i = 0; i < 44; i++) {
      const ax = from.x + rnd(4, from.w - 4);
      const ay = from.y + Math.random() * from.h;
      const dx = to.x + rnd(2, to.w - 2);
      const dy = to.y + Math.random() * to.h;
      const side = i % 2 === 0 ? 1 : -1;
      const bow = side * rnd(12, 46);
      const p = spawn([], {
        x: ax,
        y: ay,
        max: 1,
        life: 0.5,
        fadeIn: 0,
        fadeOut: 0,
        size: rnd(0.65, 1.4),
        color: Math.random() < 0.35 ? ALT : Math.random() < 0.05 ? '#ffffff' : CORE,
        kind: Math.random() < 0.25 ? 'star' : 'orb',
        prism: Math.random() < 0.28 ? rnd(0.4, 0.9) : 0,
        trail: 0.032,
        alpha: 0,
      });
      st.flies.push({
        p,
        ax,
        ay,
        bx: lerp(ax, dx, 0.33) + bow,
        by: lerp(ay, dy, 0.33),
        cx: lerp(ax, dx, 0.72) + bow * 0.6,
        cy: lerp(ay, dy, 0.8),
        dx,
        dy,
        delay: rnd(0, 70),
        dur: rnd(380, 540),
        age: 0,
        lx: ax,
        ly: ay,
        size0: p.size,
      });
    }
    // shoot particles dashing to the right from the new item
    for (let i = 0; i < 20; i++) {
      const p = spawn([], {
        x: to.x + to.w,
        y: to.y + rnd(6, to.h - 6),
        max: 1,
        life: 0.5,
        fadeIn: 0,
        fadeOut: 0,
        size: rnd(0.65, 1.45),
        color: i % 3 === 0 ? MINT : i % 5 === 0 ? '#ffffff' : CORE,
        kind: i % 6 === 0 ? 'star' : 'orb',
        prism: 0.9,
        trail: 0.045,
        alpha: 0,
      });
      st.shoots.push({
        p,
        x0: to.x + to.w - rnd(0, 30),
        y0: to.y + rnd(6, to.h - 6),
        delay: rnd(0, 120),
        dur: rnd(320, 520),
        age: 0,
        vx: rnd(280, 520),
        vy: rnd(-22, 22),
        lx: to.x + to.w,
        ly: to.y,
      });
    }
    // burst on new rail corners
    const rim = roundRectPerimeter(to.w, to.h, 12, 8);
    for (let i = 0; i < 18; i++) {
      const pt = rim[i % rim.length];
      spawn(st.ps, {
        x: to.x + pt.x,
        y: to.y + pt.y,
        vx: Math.cos(Math.atan2(pt.y - to.h / 2, pt.x - to.w / 2)) * rnd(30, 130),
        vy: Math.sin(Math.atan2(pt.y - to.h / 2, pt.x - to.w / 2)) * rnd(30, 130),
        max: rnd(0.3, 0.55),
        size: rnd(0.65, 1.35),
        color: i % 4 === 0 ? ALT : CORE,
        kind: Math.random() < 0.3 ? 'star' : 'orb',
        drag: 2.6,
        flow: 20,
        prism: Math.random() < 0.4 ? 0.8 : 0,
        fadeIn: 0.04,
        fadeOut: 0.55,
        trail: 0.028,
      });
    }
    st.scans.push({ x0: to.x - 10, x1: to.x + to.w + 10, y0: to.y - 8, y1: to.y + to.h + 8, age: 0, max: 0.42 } as never);
    st.rings.push({ x: to.x + to.w / 2, y: to.y + to.h / 2, life: 0, max: 0.46, maxR: Math.max(to.w, to.h) + 30 });
    prevRect.current = { ...cur };
    void down;
  }, [active, st]);

  const select = (v: string) => {
    if (v === active) return;
    if (value === undefined) setInternal(v);
    onChange?.(v);
  };

  useFx(canvasRef, (rt: FxRuntime, dt: number, t: number) => {
    const ctx = rt.ctx;
    rt.fade(0.32);
    const r = st.rect;
    if (r.w < 1) return;
    const x = r.x + PAD;
    const y = r.y + PAD;

    // orbiting embers on the active rail
    const per = roundRectPerimeter(r.w, r.h, 12, 4);
    if (per.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) {
        const u = ((t * (i % 3 === 0 ? 24 : 11) + i * 41.3) % per.length + per.length) % per.length;
        const pt = per[Math.floor(u) % per.length];
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.8 + i * 1.3));
        const spr = getSprite(i % 4 === 0 ? ALT : CORE, i % 5 === 0 ? 'star' : 'orb');
        const s = i % 5 === 0 ? 4 : 2.2;
        ctx.globalAlpha = 0.42 * tw;
        ctx.drawImage(spr, x + pt.x - s, y + pt.y - s, s * 2, s * 2);
      }
      ctx.restore();
    }

    // horizontal laser scan across the new option
    for (let i = st.scans.length - 1; i >= 0; i--) {
      const sc = st.scans[i] as unknown as { x0: number; x1: number; y0: number; y1: number; age: number; max: number };
      sc.age += dt;
      const k = sc.age / sc.max;
      if (k >= 1) {
        st.scans.splice(i, 1);
        continue;
      }
      const sy = sc.y0 + (sc.y1 - sc.y0) * k;
      const grad = ctx.createLinearGradient(sc.x0, 0, sc.x1, 0);
      grad.addColorStop(0, hexA(CORE, 0));
      grad.addColorStop(0.5, hexA(CORE, (1 - k) * 0.9));
      grad.addColorStop(1, hexA(CORE, 0));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sc.x0, sy);
      ctx.lineTo(sc.x1, sy);
      ctx.stroke();
      ctx.restore();
    }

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
      p.alpha = Math.min(1, age / 55) * (u > 0.8 ? 1 - (u - 0.8) / 0.2 : 1);
      f.lx = nx;
      f.ly = ny;
      if (u >= 1) {
        st.flies.splice(i, 1);
        continue;
      }
      list.push(p);
    }
    for (let i = st.shoots.length - 1; i >= 0; i--) {
      const s = st.shoots[i];
      s.age += dt * 1000;
      const age = s.age - s.delay;
      if (age < 0) continue;
      const u = Math.min(1, age / s.dur);
      const e = easeOutCubic(u);
      const nx = s.x0 + s.vx * e * (s.dur / 1000);
      const ny = s.y0 + s.vy * e * (s.dur / 1000) + Math.sin(u * 3 + i) * 4;
      const p = s.p;
      setPathVelocity(p, nx, ny, s.lx, s.ly, dt, 240);
      p.x = nx;
      p.y = ny;
      p.size = 0.9 + 1.1 * (1 - u);
      p.alpha = Math.min(1, age / 40) * Math.pow(1 - u, 1.2);
      s.lx = nx;
      s.ly = ny;
      if (u >= 1) {
        st.shoots.splice(i, 1);
        continue;
      }
      list.push(p);
    }

    stepParticles(st.ps, dt, t);
    drawParticles(ctx, st.ps, t);
    if (list.length) drawParticles(ctx, list, t);

    for (let i = st.rings.length - 1; i >= 0; i--) {
      const rg = st.rings[i];
      rg.life += dt;
      const k = rg.life / rg.max;
      if (k >= 1) {
        st.rings.splice(i, 1);
        continue;
      }
      drawShockwave(ctx, rg.x, rg.y, 6 + easeOutCubic(k) * (rg.maxR - 6), CORE, (1 - k) * 0.5, 1.4);
    }
  });

  return (
    <div ref={rootRef} className={`pn-menu${className ? ' ' + className : ''}`} role="menu">
      <canvas ref={canvasRef} className="pn-menu-fx" aria-hidden="true" />
      <span ref={railRef} className="pn-menu-rail" aria-hidden="true" />
      {items.map((it, i) => {
        const on = it.value === active;
        return (
          <button
            key={it.value}
            ref={(el) => {
              btnRefs.current[i] = el;
            }}
            type="button"
            role="menuitemradio"
            aria-checked={on}
            className={`pn-menu-item${on ? ' is-active' : ''}`}
            onClick={() => select(it.value)}
          >
            <span className="pn-menu-label">{it.label}</span>
            {it.meta !== undefined && <span className="pn-menu-meta">{it.meta}</span>}
          </button>
        );
      })}
    </div>
  );
}