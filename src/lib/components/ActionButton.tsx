import React, { useEffect, useRef, useState } from 'react';
import { Check, LoaderCircle, X } from 'lucide-react';
import {
  FxRuntime,
  Particle,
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
  setPathVelocity,
  spawn,
  stepParticles,
} from '../core/engine';
import { sampleElement } from '../core/sampler';
import { useFx } from '../hooks/useFx';
import { useIsLight } from '../hooks/useParticleTheme';

export type ActionStatus = 'idle' | 'pending' | 'success' | 'error';

export interface ParticleActionButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'children'> {
  label: React.ReactNode;
  pendingLabel?: React.ReactNode;
  successLabel?: React.ReactNode;
  errorLabel?: React.ReactNode;
  action: () => Promise<unknown> | unknown;
  resetDelay?: number;
  onStatusChange?: (status: ActionStatus) => void;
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

interface Fly {
  p: Particle;
  tx: number;
  ty: number;
  sx: number;
  sy: number;
  phase: number;
  delay: number;
  dur: number;
  age: number;
  lx: number;
  ly: number;
  size0: number;
}

const PAD = 76;

export function ActionButton({
  label,
  pendingLabel,
  successLabel,
  errorLabel,
  action,
  resetDelay,
  onStatusChange,
  className = '',
  disabled,
  ...rest
}: ParticleActionButtonProps) {
  const [status, setStatus] = useState<ActionStatus>('idle');
  const btnRef = useRef<HTMLButtonElement>(null);
  const innerRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isLight = useIsLight();
  const statusRef = useRef<ActionStatus>('idle');
  const busyRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const st = useRef({
    ps: [] as Particle[],
    fly: [] as Fly[],
    rings: [] as Ring[],
    status: 'idle' as ActionStatus,
    isLight,
    layout: { ox: 0, oy: 0, w: 0, h: 0 },
    labelKey: '' as string,
  }).current;
  st.status = status;
  st.isLight = isLight;

  const setStatusSafe = (next: ActionStatus) => {
    statusRef.current = next;
    if (mountedRef.current) setStatus(next);
    onStatusChange?.(next);
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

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
    const core = statusRef.current === 'success' ? '#36f2c2' : statusRef.current === 'error' ? '#ff4d6d' : '#3ee6ff';
    const rim = roundRectPerimeter(w, h, Math.min(16, h / 2), 6)
      .filter((_, i) => i % 2 === 0)
      .map((p, i) => ({ x: ox + p.x, y: oy + p.y, c: i % 5 === 0 ? '#ffffff' : core }));
    let txt: Array<{ x: number; y: number; c: string }> = [];
    const inner = innerRef.current;
    if (inner) {
      const s = sampleElement(inner, {
        rim: false,
        lattice: false,
        accent: core,
        textColor: st.isLight ? '#0b1220' : '#f7fbff',
        textStep: 2,
        maxPoints: 220,
      });
      txt = s.points.map((p) => ({ x: p.x - cr.left, y: p.y - cr.top, c: p.r < 0.16 ? core : p.c }));
    }
    return { rim, txt, ox, oy, w, h };
  };

  const converge = (dur = 620, delaySpread = 110) => {
    const t = buildTargets();
    if (!t) return;
    const all = [...t.rim.map((p) => ({ ...p, layer: 0 })), ...t.txt.map((p) => ({ ...p, layer: 1 }))];
    for (let i = 0; i < all.length; i++) {
      const pt = all[i];
      const a0 = Math.random() * TAU;
      const rr = rnd(36, 140);
      const p = spawn([], {
        x: pt.x + Math.cos(a0) * rr,
        y: pt.y + Math.sin(a0) * rr,
        max: 1,
        life: 0.5,
        fadeIn: 0,
        fadeOut: 0,
        size: pt.layer === 0 ? rnd(1, 2) : rnd(0.85, 1.5),
        color: pt.c,
        kind: Math.random() < 0.24 ? 'star' : 'orb',
        prism: Math.random() < 0.45 ? rnd(0.4, 1) : 0,
        trail: 0.05,
        alpha: 0,
      });
      st.fly.push({
        p,
        tx: pt.x,
        ty: pt.y,
        sx: pt.x + Math.cos(a0) * rr,
        sy: pt.y + Math.sin(a0) * rr,
        phase: a0 + rnd(-0.9, 0.9),
        delay: (i % 7) * 12 + rnd(0, delaySpread * 0.4),
        dur: dur * rnd(0.85, 1.15),
        age: 0,
        lx: pt.x,
        ly: pt.y,
        size0: p.size,
      });
    }
  };

  const onTrigger = (kind: ActionStatus) => {
    const cv = canvasRef.current;
    const btn = btnRef.current;
    if (!cv || !btn) return;
    const cr = cv.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    const ox = br.left - cr.left;
    const oy = br.top - cr.top;
    const w = br.width;
    const h = br.height;
    const cx = ox + w / 2;
    const cy = oy + h / 2;
    const core = kind === 'success' ? '#36f2c2' : kind === 'error' ? '#ff4d6d' : '#3ee6ff';
    const alt = kind === 'error' ? '#ff2e88' : '#a78bfa';

    if (kind === 'pending') {
      emitBurst(st.ps, { x: cx, y: cy, count: 26, color: core, alt, speed: [60, 240], size: [0.85, 1.9], life: [0.35, 0.65], prism: 0.8 });
    } else if (kind === 'success') {
      converge(640, 120);
      emitBurst(st.ps, { x: cx, y: cy, count: 90, color: '#36f2c2', alt: '#3ee6ff', speed: [110, 420], size: [1.1, 2.7], life: [0.5, 0.95], prism: 0.9 });
      st.rings.push({ x: cx, y: cy, r: 6, maxR: Math.max(w, h) * 0.95, life: 0, max: 0.65, color: '#36f2c2' });
      st.rings.push({ x: cx, y: cy, r: 2, maxR: Math.max(w, h) * 0.62, life: 0, max: 0.5, color: '#3ee6ff' });
      if (resetDelay !== 0) {
        timerRef.current = window.setTimeout(() => {
          if (statusRef.current === 'success') setStatusSafe('idle');
        }, resetDelay ?? 1800);
      }
    } else if (kind === 'error') {
      emitBurst(st.ps, {
        x: cx,
        y: cy,
        count: 72,
        color: '#ff4d6d',
        alt: '#ff2e88',
        speed: [90, 380],
        size: [1, 2.5],
        life: [0.45, 0.85],
        prism: 0.8,
        gravity: 220,
      });
      st.rings.push({ x: cx, y: cy, r: 4, maxR: Math.max(w, h) * 0.85, life: 0, max: 0.5, color: '#ff4d6d' });
      timerRef.current = window.setTimeout(() => {
        if (statusRef.current === 'error') setStatusSafe('idle');
      }, 1500);
    }
  };

  const prevStatus = useRef<ActionStatus>('idle');
  useEffect(() => {
    if (prevStatus.current !== status) {
      prevStatus.current = status;
      // pending is a calm "working" state: border comet arcs + helix only, no heavy converge stream
      if (status !== 'pending') converge(520, 80);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const rtRef = useFx(canvasRef, (rt: FxRuntime, dt: number, t: number) => {
    const ctx = rt.ctx;
    rt.fade(0.32);
    const cr = rt.canvas.getBoundingClientRect();
    const btn = btnRef.current;
    let { ox, oy, w, h } = st.layout;
    if (btn) {
      const br = btn.getBoundingClientRect();
      ox = br.left - cr.left;
      oy = br.top - cr.top;
      w = br.width;
      h = br.height;
      st.layout = { ox, oy, w, h };
    }
    if (w < 1) return;
    const cx = ox + w / 2;
    const cy = oy + h / 2;
    const s = st.status;
    const core = s === 'success' ? '#36f2c2' : s === 'error' ? '#ff4d6d' : s === 'pending' ? '#3ee6ff' : st.isLight ? '#0284c7' : '#9fd8ff';
    const alt = s === 'error' ? '#ff2e88' : '#b197ff';
    const rad = Math.min(16, h / 2);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    if (s === 'pending') {
      // twin comet arcs hugging the button's rounded-rect border (never a detached ellipse)
      const pad = 3;
      const per = roundRectPerimeter(w + pad * 2, h + pad * 2, rad + pad * 0.6, 2.5);
      const n = per.length;
      if (n > 8) {
        const seg = Math.max(10, Math.floor(n * 0.22));
        for (let arc = 0; arc < 2; arc++) {
          const dir = arc === 0 ? 1 : -1;
          const base = t * 150 * dir + (arc === 0 ? 0 : n * 0.5);
          const col = arc === 0 ? core : alt;
          for (let k = 0; k < seg; k++) {
            const i0 = (((Math.round(base + dir * k) % n) + n) % n);
            const i1 = (((Math.round(base + dir * (k + 1)) % n) + n) % n);
            const a = per[i0];
            const b = per[i1];
            ctx.strokeStyle = hexA(col, Math.pow(1 - k / seg, 1.5) * 0.7);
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
        for (let i = 0; i < 8; i++) {
          const u = ((t * 22 + i * (n / 8)) % n + n) % n;
          const p = per[Math.floor(u) % n];
          const sz = 1.7 + (i % 2) * 0.6;
          ctx.globalAlpha = 0.28 + 0.26 * Math.abs(Math.sin(t * 2.4 + i));
          ctx.drawImage(getSprite(i % 3 === 0 ? alt : core, 'orb'), ox - pad + p.x - sz, oy - pad + p.y - sz, sz * 2, sz * 2);
          ctx.globalAlpha = 1;
        }
      }
      // dual helix streams confined inside the pill
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < 14; i++) {
          const u = ((t * 0.85 + i / 14) % 1 + 1) % 1;
          const inset = 16;
          const x = ox + inset + u * (w - inset * 2);
          const env = Math.sin(u * Math.PI);
          const y = cy + side * env * (h * 0.28) * Math.sin(u * 16 + t * 6);
          const spr = getSprite(side > 0 ? core : alt, 'orb');
          const sz = 0.95 + env * 0.95;
          ctx.globalAlpha = env * 0.4;
          ctx.drawImage(spr, x - sz, y - sz, sz * 2, sz * 2);
          ctx.globalAlpha = 1;
        }
      }
    } else {
      // subtle rim glints for idle / success / error
      const per = roundRectPerimeter(w, h, rad, 4);
      const cnt = s === 'idle' ? 14 : 20;
      for (let i = 0; i < cnt; i++) {
        const speed = s === 'idle' ? 12 : 30;
        const u = ((t * speed + i * 53.1) % per.length + per.length) % per.length;
        const p = per[Math.floor(u) % per.length];
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.5 + i * 1.4));
        const col = s === 'idle' ? core : s === 'success' ? core : '#ff7a90';
        const isStar = i % 6 === 0;
        const spr = getSprite(isStar && s === 'idle' ? alt : col, isStar ? 'star' : 'orb');
        const sz = (isStar ? 4 : 2.2) * (s === 'idle' ? 0.9 : 1.15);
        ctx.globalAlpha = clamp((s === 'idle' ? 0.4 : 0.55) * tw, 0, 1);
        ctx.drawImage(spr, ox + p.x - sz, oy + p.y - sz, sz * 2, sz * 2);
      }
      if (s === 'success') {
        drawGlow(ctx, cx, cy, w * 0.36, '#36f2c2', 0.16 + 0.06 * Math.sin(t * 4));
      }
    }
    ctx.restore();

    // converging flyers
    const drawList: Particle[] = [];
    for (let i = st.fly.length - 1; i >= 0; i--) {
      const f = st.fly[i];
      f.age += dt * 1000;
      const age = f.age - f.delay;
      if (age < 0) continue;
      const u = Math.min(1, age / f.dur);
      const e = easeOutCubic(u);
      const mx = (f.sx + f.tx) / 2;
      const my = (f.sy + f.ty) / 2;
      const swirl = 46 * Math.sin(f.phase + t * 2.6);
      const nx = -(f.ty - f.sy);
      const ny = f.tx - f.sx;
      const nl = Math.hypot(nx, ny) || 1;
      const qx = mx + (nx / nl) * swirl;
      const qy = my + (ny / nl) * swirl;
      const m = 1 - e;
      const x = m * m * f.sx + 2 * m * e * qx + e * e * f.tx;
      const y = m * m * f.sy + 2 * m * e * qy + e * e * f.ty;
      const p = f.p;
      setPathVelocity(p, x, y, f.lx, f.ly, dt, 160);
      p.x = x;
      p.y = y;
      p.size = f.size0 * lerp(1.25, 0.85, e);
      p.alpha = Math.min(1, age / 60) * (u > 0.84 ? 1 - (u - 0.84) / 0.16 : 1) * 0.95;
      f.lx = x;
      f.ly = y;
      if (u >= 1) {
        st.fly.splice(i, 1);
        continue;
      }
      drawList.push(p);
    }

    stepParticles(st.ps, dt, t);
    drawParticles(ctx, st.ps, t);
    if (drawList.length) drawParticles(ctx, drawList, t);

    for (let i = st.rings.length - 1; i >= 0; i--) {
      const r = st.rings[i];
      r.life += dt;
      const k = r.life / r.max;
      if (k >= 1) {
        st.rings.splice(i, 1);
        continue;
      }
      drawShockwave(ctx, r.x, r.y, 4 + easeOutCubic(k) * r.maxR, r.color, (1 - k) * 0.6, 1.7);
    }
  });

  const handleClick = async () => {
    if (busyRef.current || disabled || statusRef.current === 'pending') return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    busyRef.current = true;
    setStatusSafe('pending');
    onTrigger('pending');
    try {
      await action();
      if (!mountedRef.current) return;
      busyRef.current = false;
      setStatusSafe('success');
      onTrigger('success');
    } catch {
      if (!mountedRef.current) return;
      busyRef.current = false;
      setStatusSafe('error');
      onTrigger('error');
    }
  };

  const shownLabel = status === 'pending' ? pendingLabel ?? label : status === 'success' ? successLabel ?? label : status === 'error' ? errorLabel ?? label : label;

  return (
    <button
      ref={btnRef}
      type="button"
      className={`pn-action-btn${status !== 'idle' ? ` is-${status}` : ''}${className ? ' ' + className : ''}`}
      data-tone={status === 'success' ? 'emerald' : status === 'error' ? 'rose' : 'sky'}
      onClick={handleClick}
      disabled={disabled || status === 'pending'}
      {...rest}
    >
      <canvas ref={canvasRef} className="pn-action-btn-fx" aria-hidden="true" />
      <span className="pn-action-btn-inner" ref={innerRef}>
        <span className="pn-action-btn-icon" aria-hidden="true">
          {status === 'pending' && <LoaderCircle size={15} strokeWidth={2.2} className="pn-spin" />}
          {status === 'success' && <Check size={16} strokeWidth={2.6} />}
          {status === 'error' && <X size={16} strokeWidth={2.6} />}
        </span>
        <span className="pn-action-btn-text">{shownLabel}</span>
      </span>
    </button>
  );
}