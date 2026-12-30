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

export interface ParticleSwitchProps {
  checked?: boolean;
  defaultChecked?: boolean;
  label?: string;
  description?: string;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
  className?: string;
}

interface Helix {
  p: Particle;
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  side: number;
  turns: number;
  amp: number;
  delay: number;
  dur: number;
  age: number;
  lx: number;
  ly: number;
  size0: number;
}

const ACCENT = '#3ee6ff';
const ALT = '#36f2c2';

export function Switch({
  checked,
  defaultChecked = false,
  label,
  description,
  disabled = false,
  onChange,
  className = '',
}: ParticleSwitchProps) {
  const [internal, setInternal] = useState(defaultChecked);
  const on = checked !== undefined ? checked : internal;
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const st = useRef({
    on,
    ps: [] as Particle[],
    helix: [] as Helix[],
    rings: [] as Array<{ x: number; y: number; life: number; max: number; maxR: number }>,
  }).current;
  st.on = on;

  const toggle = () => {
    if (disabled) return;
    const next = !on;
    if (checked === undefined) setInternal(next);
    onChange?.(next);
  };

  const prevOn = useRef(on);
  useEffect(() => {
    if (prevOn.current === on) return;
    prevOn.current = on;
    const cv = canvasRef.current;
    const btn = btnRef.current;
    const thumb = thumbRef.current;
    if (!cv || !btn || !thumb) return;
    const cr = cv.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    const tr = thumb.getBoundingClientRect();
    const ox = br.left - cr.left;
    const oy = br.top - cr.top;
    const cxOld = on ? ox + 15 : ox + br.width - 15;
    const cxNew = on ? ox + br.width - 15 : ox + 15;
    const cy = oy + br.height / 2;
    // double-helix energy stream from old thumb to new thumb
    for (let i = 0; i < 58; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const p = spawn([], {
        x: cxOld,
        y: cy,
        max: 1,
        life: 0.5,
        fadeIn: 0,
        fadeOut: 0,
        size: rnd(0.85, 1.9),
        color: i % 5 === 0 ? ALT : i % 7 === 0 ? '#ffffff' : ACCENT,
        kind: Math.random() < 0.28 ? 'star' : 'orb',
        prism: Math.random() < 0.5 ? rnd(0.4, 1) : 0,
        trail: 0.045,
        alpha: 0,
      });
      st.helix.push({
        p,
        sx: cxOld,
        sy: cy,
        ex: cxNew,
        ey: cy,
        side,
        turns: rnd(1.4, 2.3),
        amp: rnd(7, 13),
        delay: rnd(0, 90),
        dur: rnd(380, 560),
        age: 0,
        lx: cxOld,
        ly: cy,
        size0: p.size,
      });
    }
    emitBurst(st.ps, {
      x: cxNew,
      y: cy,
      count: 30,
      color: on ? ALT : ALT,
      alt: '#ffffff',
      speed: [50, 190],
      size: [0.8, 1.9],
      life: [0.3, 0.6],
      prism: 0.7,
      drag: 2.4,
    });
    st.rings.push({ x: cxNew, y: cy, life: 0, max: 0.46, maxR: 46 });
    void tr;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);

  useFx(canvasRef, (rt: FxRuntime, dt: number, t: number) => {
    const ctx = rt.ctx;
    rt.fade(0.3);
    const cv = rt.canvas;
    const btn = btnRef.current;
    const thumb = thumbRef.current;
    if (!btn || !thumb) return;
    const cr = cv.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    const tr = thumb.getBoundingClientRect();
    const tx = tr.left - cr.left + tr.width / 2;
    const ty = tr.top - cr.top + tr.height / 2;

    // soft glow around thumb + orbiting sparks
    drawGlow(ctx, tx, ty, 22, st.on ? ALT : ACCENT, 0.22 + 0.07 * Math.sin(t * 3));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < (st.on ? 8 : 5); i++) {
      const a = t * (st.on ? 2.1 : 1.2) + (i / (st.on ? 8 : 5)) * TAU;
      const rx = 15;
      const ry = 11;
      const x = tx + Math.cos(a) * rx;
      const y = ty + Math.sin(a) * ry;
      const spr = getSprite(i % 3 === 0 ? ALT : ACCENT, i % 4 === 0 ? 'star' : 'orb');
      const s = 1.5 + (i % 2) * 0.7;
      ctx.globalAlpha = 0.55 + 0.3 * Math.sin(t * 4 + i);
      ctx.drawImage(spr, x - s, y - s, s * 2, s * 2);
    }
    ctx.restore();

    const list: Particle[] = [];
    for (let i = st.helix.length - 1; i >= 0; i--) {
      const h = st.helix[i];
      h.age += dt * 1000;
      const age = h.age - h.delay;
      if (age < 0) continue;
      const u = Math.min(1, age / h.dur);
      const e = easeOutCubic(u);
      const pinch = Math.sin(u * Math.PI);
      const x = lerp(h.sx, h.ex, e);
      const phi = u * Math.PI * h.turns;
      const y = h.ey + h.side * Math.sin(phi) * h.amp * (0.35 + pinch) + Math.cos(phi) * 2;
      const p = h.p;
      setPathVelocity(p, x, y, h.lx, h.ly, dt, 150);
      p.x = x;
      p.y = y;
      p.size = h.size0 * (0.75 + 0.35 * Math.abs(Math.sin(phi)));
      p.alpha = Math.min(1, age / 50) * (u > 0.8 ? 1 - (u - 0.8) / 0.2 : 1);
      h.lx = x;
      h.ly = y;
      if (u >= 1) {
        st.helix.splice(i, 1);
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
      drawShockwave(ctx, r.x, r.y, 4 + easeOutCubic(k) * r.maxR, ALT, (1 - k) * 0.45, 1.3);
    }
  });

  return (
    <div
      ref={rootRef}
      className={`pn-switch-row${disabled ? ' is-disabled' : ''}${on ? ' is-on' : ''}${className ? ' ' + className : ''}`}
      onClick={toggle}
    >
      <button
        ref={btnRef}
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label || 'toggle'}
        disabled={disabled}
        className="pn-switch"
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
      >
        <canvas ref={canvasRef} className="pn-switch-fx" aria-hidden="true" />
        <span className="pn-switch-track" aria-hidden="true">
          <span className="pn-switch-track-glow" aria-hidden="true" />
        </span>
        <span ref={thumbRef} className="pn-switch-thumb" aria-hidden="true">
          <span className="pn-switch-thumb-core" aria-hidden="true" />
        </span>
      </button>
      {(label || description) && (
        <span className="pn-switch-copy">
          {label && <span className="pn-switch-label">{label}</span>}
          {description && <span className="pn-switch-desc">{description}</span>}
        </span>
      )}
    </div>
  );
}