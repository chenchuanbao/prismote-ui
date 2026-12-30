import React, { useCallback, useRef, useState } from 'react';
import {
  FxRuntime,
  Particle,
  clamp,
  drawGlow,
  drawParticles,
  drawShockwave,
  easeOutCubic,
  emitBurst,
  getSprite,
  rnd,
  spawn,
  stepParticles,
} from '../core/engine';
import { useFx } from '../hooks/useFx';

export interface ParticleSliderProps {
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  unit?: string;
  showValue?: boolean;
  onChange?: (value: number) => void;
  className?: string;
  tone?: string;
}

interface Ring {
  x: number;
  y: number;
  life: number;
  max: number;
  maxR: number;
  color: string;
}

const PAD = 28;

export function Slider({
  value,
  defaultValue,
  min = 0,
  max = 100,
  step = 1,
  label,
  unit = '',
  showValue = true,
  onChange,
  className = '',
  tone = 'sky',
}: ParticleSliderProps) {
  const [internal, setInternal] = useState(defaultValue ?? Math.round((min + max) / 2));
  const val = value !== undefined ? value : internal;
  const pct = clamp(((val - min) / (max - min || 1)) * 100, 0, 100);
  const [dragging, setDragging] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const st = useRef({
    pct,
    ps: [] as Particle[],
    rings: [] as Ring[],
    lastEmit: 0,
    dragging: false,
    accent: '#3ee6ff',
    alt: '#8b7bff',
  }).current;
  st.pct = pct;
  st.dragging = dragging;

  const commit = useCallback(
    (next: number, clientX?: number, clientY?: number) => {
      const snapped = Math.round(next / step) * step;
      const clamped = clamp(Number(snapped.toFixed(6)), min, max);
      if (clamped === val) return;
      if (value === undefined) setInternal(clamped);
      onChange?.(clamped);
      const cv = canvasRef.current;
      const tr = trackRef.current;
      if (cv && tr) {
        const cr = cv.getBoundingClientRect();
        const rr = tr.getBoundingClientRect();
        const x = rr.left - cr.left + (rr.width * (clamped - min)) / (max - min || 1);
        const y = rr.top - cr.top + rr.height / 2;
        st.rings.push({ x, y, life: 0, max: 0.42, maxR: 30, color: st.accent });
        emitBurst(st.ps, {
          x,
          y,
          count: 14,
          color: st.accent,
          alt: st.alt,
          speed: [40, 170],
          size: [0.8, 1.9],
          life: [0.3, 0.6],
          prism: 0.7,
          drag: 2.4,
          gravity: -20,
        });
      }
      void clientX;
      void clientY;
    },
    [max, min, onChange, step, st, val, value],
  );

  const fromPointer = (clientX: number, fire = true) => {
    const tr = trackRef.current;
    if (!tr) return;
    const r = tr.getBoundingClientRect();
    const ratio = clamp((clientX - r.left) / r.width, 0, 1);
    const next = min + ratio * (max - min);
    if (fire) commit(next, clientX);
    else st.pct = ratio * 100;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragging(true);
    fromPointer(e.clientX);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    fromPointer(e.clientX);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (!dragging) return;
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
    setDragging(false);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    let delta = 0;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') delta = step;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') delta = -step;
    if (e.key === 'Home') delta = min - val;
    if (e.key === 'End') delta = max - val;
    if (delta) {
      e.preventDefault();
      commit(val + delta);
    }
  };

  useFx(canvasRef, (rt: FxRuntime, dt: number, t: number) => {
    const ctx = rt.ctx;
    rt.fade(0.32);
    const cv = rt.canvas;
    const tr = trackRef.current;
    const th = thumbRef.current;
    if (!tr || !th) return;
    const cr = cv.getBoundingClientRect();
    const rr = tr.getBoundingClientRect();
    const hr = th.getBoundingClientRect();
    const tx = rr.left - cr.left;
    const ty = rr.top - cr.top + rr.height / 2;
    const tw = rr.width;
    const thumbX = hr.left - cr.left + hr.width / 2;
    const thumbY = hr.top - cr.top + hr.height / 2;
    const accent = st.accent;
    const alt = st.alt;

    // flowing stream along the filled track
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flowCount = 30;
    for (let i = 0; i < flowCount; i++) {
      const u = ((t * 0.34 + i / flowCount) % 1 + 1) % 1;
      const x = tx + u * (thumbX - tx);
      const wobble = Math.sin(u * 12 + t * 3 + i) * (2 + 1.8 * Math.sin(i * 1.7));
      const y = ty + wobble;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.4 + i * 1.1));
      const spr = getSprite(i % 4 === 0 ? alt : accent, i % 6 === 0 ? 'star' : 'orb');
      const s = (i % 6 === 0 ? 3.8 : 2.2) * (0.7 + 0.3 * tw);
      ctx.globalAlpha = clamp(0.62 * tw * Math.sin(Math.min(1, u * 6) * Math.PI * 0.5), 0, 1);
      ctx.drawImage(spr, x - s, y - s, s * 2, s * 2);
    }
    ctx.restore();

    // thumb glow + orbit ring
    drawGlow(ctx, thumbX, thumbY, 26, accent, st.dragging ? 0.42 : 0.24 + 0.06 * Math.sin(t * 3));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < (st.dragging ? 12 : 6); i++) {
      const a = t * (st.dragging ? 3.4 : 1.6) + (i / (st.dragging ? 12 : 6)) * Math.PI * 2;
      const rx = 19;
      const ry = 14;
      const x = thumbX + Math.cos(a) * rx;
      const y = thumbY + Math.sin(a) * ry;
      const spr = getSprite(i % 3 === 0 ? alt : accent, i % 4 === 0 ? 'star' : 'orb');
      const s = 1.7 + (i % 2) * 0.8;
      ctx.globalAlpha = 0.7;
      ctx.drawImage(spr, x - s, y - s, s * 2, s * 2);
    }
    ctx.restore();

    // drag / change emission
    if (st.dragging) {
      st.lastEmit += dt;
      if (st.lastEmit > 0.045) {
        st.lastEmit = 0;
        for (let i = 0; i < 2; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = rnd(30, 130);
          spawn(st.ps, {
            x: thumbX + rnd(-6, 6),
            y: thumbY + rnd(-8, 8),
            vx: Math.cos(a) * spd - 40,
            vy: Math.sin(a) * spd - rnd(10, 50),
            max: rnd(0.32, 0.62),
            size: rnd(0.8, 1.8),
            color: i === 0 ? accent : alt,
            kind: Math.random() < 0.3 ? 'star' : 'orb',
            drag: 2.2,
            flow: 20,
            prism: Math.random() < 0.5 ? 0.8 : 0,
            fadeIn: 0.04,
            fadeOut: 0.55,
            trail: 0.04,
          });
        }
      }
    }

    stepParticles(st.ps, dt, t);
    drawParticles(ctx, st.ps, t);

    for (let i = st.rings.length - 1; i >= 0; i--) {
      const r = st.rings[i];
      r.life += dt;
      const k = r.life / r.max;
      if (k >= 1) {
        st.rings.splice(i, 1);
        continue;
      }
      drawShockwave(ctx, r.x, r.y, 4 + easeOutCubic(k) * r.maxR, r.color, (1 - k) * 0.5, 1.4);
    }
    void PAD;
  });

  return (
    <div className={`pn-slider${dragging ? ' is-dragging' : ''}${className ? ' ' + className : ''}`} data-tone={tone}>
      {(label || showValue) && (
        <div className="pn-slider-head">
          {label && <span className="pn-slider-label">{label}</span>}
          {showValue && (
            <span className="pn-slider-val">
              {val}
              {unit}
            </span>
          )}
        </div>
      )}
      <div ref={wrapRef} className="pn-slider-trackwrap">
        <canvas ref={canvasRef} className="pn-slider-fx" aria-hidden="true" />
        <div
          ref={trackRef}
          className="pn-slider-track"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <span className="pn-slider-rail" aria-hidden="true" />
          <span className="pn-slider-fill" style={{ width: `${pct}%` }} aria-hidden="true" />
          <span className="pn-slider-ticks" aria-hidden="true" />
          <div
            ref={thumbRef}
            className="pn-slider-thumb"
            style={{ left: `${pct}%` }}
            tabIndex={0}
            role="slider"
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={val}
            aria-label={label || 'slider'}
            onKeyDown={onKeyDown}
          >
            {showValue && (
              <span className={`pn-slider-bubble${dragging ? ' is-on' : ''}`} aria-hidden="true">
                {val}
                {unit}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}