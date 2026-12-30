import React, { useEffect, useRef, useState } from 'react';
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
  lerp,
  rnd,
  setPathVelocity,
  spawn,
  stepParticles,
} from '../core/engine';
import { useFx } from '../hooks/useFx';

export interface ParticleCheckboxProps {
  checked?: boolean;
  defaultChecked?: boolean;
  label?: React.ReactNode;
  description?: string;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
  className?: string;
}

const ACCENT = '#36f2c2';
const ALT = '#3ee6ff';

interface Forge {
  p: Particle;
  tx: number;
  ty: number;
  cx: number;
  cy: number;
  a0: number;
  r0: number;
  spin: number;
  delay: number;
  dur: number;
  age: number;
  lx: number;
  ly: number;
  size0: number;
}

function checkPathPoints(boxX: number, boxY: number, s: number, n = 26): Array<{ x: number; y: number }> {
  // check polyline in normalized coordinates
  const a = { x: 0.22, y: 0.54 };
  const b = { x: 0.42, y: 0.74 };
  const c = { x: 0.8, y: 0.28 };
  const out: Array<{ x: number; y: number }> = [];
  const len1 = Math.hypot(b.x - a.x, b.y - a.y);
  const len2 = Math.hypot(c.x - b.x, c.y - b.y);
  const total = len1 + len2;
  for (let i = 0; i < n; i++) {
    let d = (i / (n - 1)) * total;
    let p: { x: number; y: number };
    if (d <= len1) {
      const u = d / len1;
      p = { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) };
    } else {
      const u = (d - len1) / len2;
      p = { x: lerp(b.x, c.x, u), y: lerp(b.y, c.y, u) };
    }
    out.push({ x: boxX + p.x * s, y: boxY + p.y * s });
  }
  return out;
}

export function Checkbox({
  checked,
  defaultChecked = false,
  label,
  description,
  disabled = false,
  onChange,
  className = '',
}: ParticleCheckboxProps) {
  const [internal, setInternal] = useState(defaultChecked);
  const on = checked !== undefined ? checked : internal;
  const btnRef = useRef<HTMLButtonElement>(null);
  const boxRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [shake, setShake] = useState(false);
  const st = useRef({
    on,
    ps: [] as Particle[],
    forge: [] as Forge[],
    pendingBurst: null as null | { x: number; y: number },
    rings: [] as Array<{ x: number; y: number; life: number; max: number; maxR: number; color: string }>,
  }).current;
  st.on = on;

  const toggle = () => {
    if (disabled) return;
    const next = !on;
    if (checked === undefined) setInternal(next);
    onChange?.(next);
  };

  const boxMetrics = () => {
    const cv = canvasRef.current;
    const box = boxRef.current;
    if (!cv || !box) return null;
    const cr = cv.getBoundingClientRect();
    const br = box.getBoundingClientRect();
    return { cr, bx: br.left - cr.left, by: br.top - cr.top, bw: br.width, bh: br.height };
  };

  const prevOn = useRef(on);
  useEffect(() => {
    if (prevOn.current === on) return;
    prevOn.current = on;
    const m = boxMetrics();
    if (!m) return;
    const { cr, bx, by, bw, bh } = m;
    const cx = bx + bw / 2;
    const cy = by + bh / 2;
    void cr;
    if (on) {
      // 96 forge particles spiral in from outside onto the check path
      const targets = checkPathPoints(bx, by, Math.min(bw, bh));
      for (let i = 0; i < 58; i++) {
        const tp = targets[i % targets.length];
        const a0 = Math.random() * TAU;
        const r0 = rnd(26, 62);
        const p = spawn([], {
          x: cx + Math.cos(a0) * r0,
          y: cy + Math.sin(a0) * r0,
          max: 1,
          life: 0.5,
          fadeIn: 0,
          fadeOut: 0,
          size: rnd(0.75, 1.55),
          color: i % 5 === 0 ? ALT : i % 14 === 0 ? '#ffffff' : ACCENT,
          kind: Math.random() < 0.28 ? 'star' : 'orb',
          prism: Math.random() < 0.28 ? rnd(0.4, 0.9) : 0,
          trail: 0.032,
          alpha: 0,
        });
        st.forge.push({
          p,
          tx: tp.x + rnd(-1.5, 1.5),
          ty: tp.y + rnd(-1.5, 1.5),
          cx,
          cy,
          a0,
          r0,
          spin: rnd(-2.6, 2.6),
          delay: rnd(0, 70),
          dur: rnd(400, 560),
          age: 0,
          lx: p.x,
          ly: p.y,
          size0: p.size,
        });
      }
      st.pendingBurst = { x: cx, y: cy };
      st.rings.push({ x: cx, y: cy, life: 0, max: 0.46, maxR: 44, color: ACCENT });
    } else {
      // uncheck: shatter the check path outward
      st.pendingBurst = null;
      const pts = checkPathPoints(bx, by, Math.min(bw, bh), 20);
      for (let i = 0; i < 62; i++) {
        const tp = pts[i % pts.length];
        const ang = Math.random() * TAU;
        const spd = rnd(60, 300);
        spawn(st.ps, {
          x: tp.x + rnd(-1.5, 1.5),
          y: tp.y + rnd(-1.5, 1.5),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - rnd(10, 70),
          max: rnd(0.35, 0.72),
          size: rnd(0.75, 1.55),
          color: Math.random() < 0.3 ? '#ff7aa8' : Math.random() < 0.4 ? ALT : ACCENT,
          kind: Math.random() < 0.25 ? 'star' : 'orb',
          drag: 2.5,
          flow: rnd(14, 40),
          gravity: 70,
          prism: Math.random() < 0.32 ? rnd(0.4, 0.9) : 0,
          fadeIn: 0.03,
          fadeOut: 0.55,
          trail: 0.03,
        });
      }
      st.rings.push({ x: cx, y: cy, life: 0, max: 0.36, maxR: 34, color: '#ff7aa8' });
      setShake(true);
      window.setTimeout(() => setShake(false), 280);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);

  useFx(canvasRef, (rt: FxRuntime, dt: number, t: number) => {
    const ctx = rt.ctx;
    rt.fade(0.36);
    const m = boxMetrics();
    if (!m) return;
    const { bx, by, bw, bh } = m;
    const cx = bx + bw / 2;
    const cy = by + bh / 2;

    if (st.on) {
      drawGlow(ctx, cx, cy, 26, ACCENT, 0.2 + 0.06 * Math.sin(t * 3));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const a = t * 1.8 + (i / 6) * TAU;
        const x = cx + Math.cos(a) * 19;
        const y = cy + Math.sin(a) * 15;
        const spr = getSprite(i % 3 === 0 ? ALT : ACCENT, i % 3 === 0 ? 'star' : 'orb');
        const s = i % 3 === 0 ? 3.6 : 1.9;
        ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 3 + i);
        ctx.drawImage(spr, x - s, y - s, s * 2, s * 2);
      }
      ctx.restore();
    } else {
      // subtle twinkle glints at corners so the control still feels alive
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const a = t * 0.8 + (i / 4) * TAU;
        const x = cx + Math.cos(a) * (bw * 0.55);
        const y = cy + Math.sin(a) * (bh * 0.55);
        ctx.globalAlpha = 0.18 + 0.14 * Math.sin(t * 2 + i);
        const s = 1.6;
        ctx.drawImage(getSprite('#9fb3c8', 'orb'), x - s, y - s, s * 2, s * 2);
      }
      ctx.restore();
    }

    const list: Particle[] = [];
    for (let i = st.forge.length - 1; i >= 0; i--) {
      const f = st.forge[i];
      f.age += dt * 1000;
      const age = f.age - f.delay;
      if (age < 0) continue;
      const u = Math.min(1, age / f.dur);
      const e = easeOutCubic(u);
      const rr = lerp(f.r0, 0, e);
      const ang = f.a0 + f.spin * e * 2.2;
      const x = lerp(f.cx + Math.cos(ang) * rr, f.tx, e * e * (3 - 2 * e));
      const y = lerp(f.cy + Math.sin(ang) * rr, f.ty, e * e * (3 - 2 * e));
      const p = f.p;
      setPathVelocity(p, x, y, f.lx, f.ly, dt, 160);
      p.x = x;
      p.y = y;
      p.size = f.size0 * lerp(1.2, 0.85, e);
      const hold = u > 0.76 ? 1 - (u - 0.76) / 0.24 : 1;
      p.alpha = Math.min(1, age / 45) * Math.max(0, hold);
      f.lx = x;
      f.ly = y;
      if (u >= 1) {
        st.forge.splice(i, 1);
        continue;
      }
      list.push(p);
    }

    if (st.pendingBurst && st.forge.length === 0) {
      const pb = st.pendingBurst;
      emitBurst(st.ps, {
        x: pb.x,
        y: pb.y,
        count: 28,
        color: ACCENT,
        alt: ALT,
        speed: [50, 210],
        size: [0.75, 1.6],
        life: [0.32, 0.6],
        prism: 0.65,
        drag: 2.4,
      });
      st.pendingBurst = null;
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
      drawShockwave(ctx, r.x, r.y, 4 + easeOutCubic(k) * r.maxR, r.color, (1 - k) * 0.5, 1.3);
    }
  });

  return (
    <div
      className={`pn-check-row${disabled ? ' is-disabled' : ''}${on ? ' is-on' : ''}${className ? ' ' + className : ''}`}
      onClick={toggle}
    >
      <button
        ref={btnRef}
        type="button"
        role="checkbox"
        aria-checked={on}
        aria-label={typeof label === 'string' ? label : 'checkbox'}
        disabled={disabled}
        className={`pn-check${on ? ' is-checked' : ''}${shake ? ' is-shake' : ''}`}
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
      >
        <canvas ref={canvasRef} className="pn-check-fx" aria-hidden="true" />
        <span ref={boxRef} className="pn-check-box" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="pn-check-svg">
            <path d="M5.2 12.6l4.3 4.2L18.9 7.4" />
          </svg>
        </span>
      </button>
      {(label || description) && (
        <span className="pn-check-copy">
          {label && <span className="pn-check-label">{label}</span>}
          {description && <span className="pn-check-desc">{description}</span>}
        </span>
      )}
    </div>
  );
}