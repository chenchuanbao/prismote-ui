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

export interface ButtonGroupItem {
  value: string;
  label: React.ReactNode;
}

export interface ParticleButtonGroupProps {
  items: ButtonGroupItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onSelect?: (value: string) => void;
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

const PAD = 64;
const CORE = '#3ee6ff';
const ALT = '#36f2c2';

export function ButtonGroup({
  items,
  value,
  defaultValue,
  onChange,
  onSelect,
  className = '',
}: ParticleButtonGroupProps) {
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
    scans: [] as Array<{ y0: number; y1: number; age: number; max: number }>,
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
    const from = { x: prev.x + PAD, y: prev.y + PAD, w: prev.w, h: prev.h };
    const to = { x: cur.x + PAD, y: cur.y + PAD, w: cur.w, h: cur.h };
    const right = to.x >= from.x;

    // arc migration above the pill row
    for (let i = 0; i < 36; i++) {
      const ax = from.x + Math.random() * from.w;
      const ay = from.y + from.h * rnd(0.2, 0.8);
      const dx = to.x + Math.random() * to.w;
      const dy = to.y + to.h * rnd(0.2, 0.8);
      const peak = -rnd(26, 86) * (right ? 1 : -1);
      const p = spawn([], {
        x: ax,
        y: ay,
        max: 1,
        life: 0.5,
        fadeIn: 0,
        fadeOut: 0,
        size: rnd(0.65, 1.4),
        color: Math.random() < 0.34 ? ALT : Math.random() < 0.05 ? '#ffffff' : CORE,
        kind: Math.random() < 0.24 ? 'star' : 'orb',
        prism: Math.random() < 0.28 ? rnd(0.4, 0.9) : 0,
        trail: 0.034,
        alpha: 0,
      });
      st.flies.push({
        p,
        ax,
        ay,
        bx: lerp(ax, dx, 0.33),
        by: lerp(ay, dy, 0.33) + peak,
        cx: lerp(ax, dx, 0.74),
        cy: lerp(ay, dy, 0.82) + peak * 0.5,
        dx,
        dy,
        delay: rnd(0, 80),
        dur: rnd(380, 560),
        age: 0,
        lx: ax,
        ly: ay,
        size0: p.size,
      });
    }
    // burst at new pill rim
    const rim = roundRectPerimeter(to.w, to.h, Math.min(14, to.h / 2), 8);
    for (let i = 0; i < 22; i++) {
      const pt = rim[i % rim.length];
      const px = to.x + pt.x;
      const py = to.y + pt.y;
      const ang = Math.atan2(pt.y - to.h / 2, pt.x - to.w / 2) + rnd(-0.35, 0.35);
      const spd = rnd(36, 170);
      spawn(st.ps, {
        x: px,
        y: py,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd + rnd(-10, 20),
        max: rnd(0.3, 0.56),
        size: rnd(0.65, 1.35),
        color: i % 4 === 0 ? ALT : CORE,
        kind: Math.random() < 0.3 ? 'star' : 'orb',
        drag: 2.6,
        flow: 22,
        prism: Math.random() < 0.4 ? 0.8 : 0,
        fadeIn: 0.04,
        fadeOut: 0.55,
        trail: 0.028,
      });
    }
    st.scans.push({ y0: to.y - 14, y1: to.y + to.h + 14, age: 0, max: 0.42 });
    st.rings.push({ x: to.x + to.w / 2, y: to.y + to.h / 2, life: 0, max: 0.46, maxR: Math.max(to.w, to.h) + 30 });
    prevRect.current = { ...cur };
  }, [active, st]);

  const select = (v: string, i: number) => {
    if (v === active) return;
    void i;
    if (value === undefined) setInternal(v);
    onChange?.(v);
    onSelect?.(v);
  };

  useFx(canvasRef, (rt: FxRuntime, dt: number, t: number) => {
    const ctx = rt.ctx;
    rt.fade(0.33);
    const th = st.thumb;
    if (th.w < 1) return;
    const x = th.x + PAD;
    const y = th.y + PAD;

    // ambient rim embers
    const per = roundRectPerimeter(th.w, th.h, Math.min(14, th.h / 2), 4);
    if (per.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i++) {
        const u = ((t * (i % 2 === 0 ? 22 : 11) + i * 37.1) % per.length + per.length) % per.length;
        const pt = per[Math.floor(u) % per.length];
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.9 + i * 1.1));
        const spr = getSprite(i % 4 === 0 ? ALT : CORE, i % 5 === 0 ? 'star' : 'orb');
        const s = i % 5 === 0 ? 4 : 2.2;
        ctx.globalAlpha = 0.4 * tw;
        ctx.drawImage(spr, x + pt.x - s, y + pt.y - s, s * 2, s * 2);
      }
      ctx.restore();
    }

    for (let i = st.scans.length - 1; i >= 0; i--) {
      const sc = st.scans[i];
      sc.age += dt;
      const k = sc.age / sc.max;
      if (k >= 1) {
        st.scans.splice(i, 1);
        continue;
      }
      const px = x + (th.w + 22) * k - 11;
      const grad = ctx.createLinearGradient(0, sc.y0, 0, sc.y1);
      grad.addColorStop(0, hexA(CORE, 0));
      grad.addColorStop(0.5, hexA(CORE, (1 - k) * 0.9));
      grad.addColorStop(1, hexA(CORE, 0));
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
      p.size = f.size0 * lerp(1.12, 0.82, e);
      p.alpha = Math.min(1, age / 55) * (u > 0.8 ? 1 - (u - 0.8) / 0.2 : 1);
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
      drawShockwave(ctx, r.x, r.y, 6 + easeOutCubic(k) * (r.maxR - 6), CORE, (1 - k) * 0.5, 1.4);
    }
  });

  return (
    <div ref={rootRef} className={`pn-bg${className ? ' ' + className : ''}`} role="group">
      <canvas ref={canvasRef} className="pn-bg-fx" aria-hidden="true" />
      <span ref={thumbRef} className="pn-bg-thumb" aria-hidden="true" />
      {items.map((it, i) => {
        const on = it.value === active;
        return (
          <button
            key={it.value}
            ref={(el) => {
              btnRefs.current[i] = el;
            }}
            type="button"
            aria-pressed={on}
            className={`pn-bg-item${on ? ' is-active' : ''}`}
            onClick={() => select(it.value, i)}
          >
            {it.label}
          </button>
        );
      })}
    </div>
  );
}