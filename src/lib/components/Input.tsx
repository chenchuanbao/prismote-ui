import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, X } from 'lucide-react';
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
  rnd,
  roundRectPerimeter,
  spawn,
  stepParticles,
} from '../core/engine';
import { sampleStringPoints } from '../core/sampler';
import { useFx } from '../hooks/useFx';

export type FieldState = 'idle' | 'success' | 'error';

export interface ParticleInputProps {
  value?: string;
  defaultValue?: string;
  label?: string;
  placeholder?: string;
  hint?: string;
  feedback?: string;
  type?: string;
  state?: FieldState;
  clearable?: boolean;
  disabled?: boolean;
  autocomplete?: string;
  onChange?: (value: string) => void;
  onFocus?: React.FocusEventHandler<HTMLInputElement>;
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
  className?: string;
}

interface Ring {
  x: number;
  y: number;
  life: number;
  max: number;
  maxR: number;
  color: string;
}

interface Scan {
  life: number;
  max: number;
  color: string;
}

let uid = 0;

export function Input({
  value,
  defaultValue = '',
  label,
  placeholder,
  hint,
  feedback,
  type = 'text',
  state = 'idle',
  clearable = false,
  disabled = false,
  autocomplete,
  onChange,
  onFocus,
  onBlur,
  className = '',
}: ParticleInputProps) {
  const [internal, setInternal] = useState(defaultValue);
  const val = value !== undefined ? value : internal;
  const [focused, setFocused] = useState(false);
  const [shake, setShake] = useState(false);
  const idRef = useRef(`pn-input-${++uid}`);
  const rootRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const st = useRef({
    focused: false,
    state: 'idle' as FieldState,
    ps: [] as Particle[],
    rings: [] as Ring[],
    scans: [] as Scan[],
    value: '',
    isLight: false,
  }).current;
  st.focused = focused;
  st.state = state;
  st.value = val;

  const caretPoint = () => {
    const cv = canvasRef.current;
    const inp = inputRef.current;
    if (!cv || !inp) return null;
    const cr = cv.getBoundingClientRect();
    const ir = inp.getBoundingClientRect();
    const cs = getComputedStyle(inp);
    const c = document.createElement('canvas').getContext('2d')!;
    c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const prefixW = c.measureText(val).width;
    const padL = parseFloat(cs.paddingLeft) || 0;
    return {
      x: ir.left - cr.left + padL + Math.min(prefixW, ir.width - padL - 16),
      y: ir.top - cr.top + ir.height / 2,
      ir,
      cr,
    };
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    const prevVal = val;
    if (value === undefined) setInternal(next);
    onChange?.(next);
    const cv = canvasRef.current;
    const inp = inputRef.current;
    if (!cv || !inp) return;
    const cr = cv.getBoundingClientRect();
    const ir = inp.getBoundingClientRect();
    const cs = getComputedStyle(inp);
    const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const color = state === 'error' ? '#ff7aa8' : state === 'success' ? '#36f2c2' : '#3ee6ff';
    const pt = caretPoint();
    if (next.length >= prevVal.length) {
      // typing: forge particles converge toward the caret, sparks fly
      if (pt) {
        spawn(st.ps, {
          x: pt.x + rnd(-6, 6),
          y: pt.y + rnd(-6, 6),
          vx: rnd(-20, 20),
          vy: rnd(-20, 20),
          max: 0.4,
          size: rnd(1, 2),
          color,
          kind: Math.random() < 0.3 ? 'star' : 'orb',
          prism: 0.7,
          drag: 1,
          alpha: 0.6,
          fadeIn: 0.05,
          fadeOut: 0.6,
        });
        for (let i = 0; i < 16; i++) {
          const a = Math.random() * TAU;
          const r = rnd(16, 44);
          const sx = pt.x + Math.cos(a) * r;
          const sy = pt.y + Math.sin(a) * r;
          const dx = pt.x - sx;
          const dy = pt.y - sy;
          spawn(st.ps, {
            x: sx,
            y: sy,
            vx: dx * 4.2 + rnd(-20, 20),
            vy: dy * 4.2 + rnd(-20, 20),
            max: rnd(0.22, 0.4),
            size: rnd(0.8, 1.7),
            color: i % 4 === 0 ? '#a78bfa' : color,
            kind: i % 5 === 0 ? 'star' : 'orb',
            drag: 2.4,
            prism: Math.random() < 0.5 ? 0.8 : 0,
            fadeIn: 0.05,
            fadeOut: 0.5,
            trail: 0.04,
          });
        }
        st.rings.push({ x: pt.x, y: pt.y, life: 0, max: 0.34, maxR: 26, color });
      }
    } else {
      // deleting: old characters evaporate upward
      const left = ir.left - cr.left + 8;
      const top = ir.top - cr.top;
      const pts = sampleStringPoints(prevVal, font, left, top, Math.min(cr.width - 24, ir.width - 16), ir.height, color, 4, 60);
      for (let i = 0; i < Math.max(10, Math.min(26, pts.length)); i++) {
        const p0 = pts.length ? pts[(i * 7) % pts.length] : { x: left + rnd(0, 60), y: top + ir.height / 2 };
        spawn(st.ps, {
          x: p0.x,
          y: p0.y,
          vx: rnd(-22, 22),
          vy: rnd(-90, -36),
          max: rnd(0.45, 0.8),
          size: rnd(0.8, 1.8),
          color: i % 5 === 0 ? '#a78bfa' : color,
          kind: Math.random() < 0.25 ? 'star' : 'dust',
          drag: 1.6,
          flow: 26,
          gravity: -40,
          alpha: 0.85,
          fadeIn: 0.04,
          fadeOut: 0.6,
          trail: 0.035,
        });
      }
    }
  };

  const onFocusIn = (e: React.FocusEvent<HTMLInputElement>) => {
    setFocused(true);
    const cv = canvasRef.current;
    const fld = fieldRef.current;
    if (cv && fld) {
      const cr = cv.getBoundingClientRect();
      const fr = fld.getBoundingClientRect();
      const cx = fr.left - cr.left + fr.width / 2;
      const cy = fr.top - cr.top + fr.height / 2;
      st.rings.push({ x: cx, y: cy, life: 0, max: 0.6, maxR: Math.max(fr.width, fr.height) * 0.55 + 12, color: '#3ee6ff' });
      emitBurst(st.ps, { x: cx, y: cy, count: 18, color: '#3ee6ff', alt: '#a78bfa', speed: [40, 150], size: [0.7, 1.7], life: [0.3, 0.55], prism: 0.7, drag: 2.4 });
    }
    onFocus?.(e);
  };

  const onBlurIn = (e: React.FocusEvent<HTMLInputElement>) => {
    setFocused(false);
    onBlur?.(e);
  };

  const clear = () => {
    if (disabled) return;
    if (value === undefined) setInternal('');
    onChange?.('');
    inputRef.current?.focus();
  };

  // state change feedback: scan + corner bursts (+ shake on error)
  const prevState = useRef(state);
  useEffect(() => {
    if (prevState.current === state) return;
    prevState.current = state;
    if (state === 'idle') return;
    const cv = canvasRef.current;
    const fld = fieldRef.current;
    if (!cv || !fld) return;
    const cr = cv.getBoundingClientRect();
    const fr = fld.getBoundingClientRect();
    const x = fr.left - cr.left;
    const y = fr.top - cr.top;
    const w = fr.width;
    const h = fr.height;
    const color = state === 'success' ? '#36f2c2' : '#ff4d6d';
    const alt = state === 'success' ? '#3ee6ff' : '#ff7aa8';
    st.scans.push({ life: 0, max: 0.55, color });
    for (const [cx, cy] of [
      [x, y],
      [x + w, y],
      [x, y + h],
      [x + w, y + h],
    ]) {
      emitBurst(st.ps, { x: cx, y: cy, count: 14, color, alt, speed: [40, 170], size: [0.8, 1.9], life: [0.35, 0.65], prism: 0.8, drag: 2.5 });
    }
    st.rings.push({ x: x + w / 2, y: y + h / 2, life: 0, max: 0.55, maxR: Math.max(w, h) * 0.55 + 14, color });
    if (state === 'error') {
      setShake(true);
      window.setTimeout(() => setShake(false), 320);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  useFx(canvasRef, (rt: FxRuntime, dt: number, t: number) => {
    const ctx = rt.ctx;
    rt.fade(0.28);
    const fld = fieldRef.current;
    if (!fld) return;
    const cr = rt.canvas.getBoundingClientRect();
    const fr = fld.getBoundingClientRect();
    const x = fr.left - cr.left;
    const y = fr.top - cr.top;
    const w = fr.width;
    const h = fr.height;
    if (w < 2) return;
    const accent = st.state === 'error' ? '#ff4d6d' : st.state === 'success' ? '#36f2c2' : '#3ee6ff';
    const alt = '#a78bfa';
    const rad = 14;

    // ambient comets orbiting the field while focused (always some glints when idle)
    const per = roundRectPerimeter(w, h, rad, 4);
    if (per.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (st.focused) {
        // two comets with long tails + perimeter sparks
        for (let c = 0; c < 2; c++) {
          const dir = c === 0 ? 1 : -1;
          const base = ((t * 210 * dir + c * per.length * 0.5) % per.length + per.length) % per.length;
          for (let k = 0; k < 12; k++) {
            const ui = ((base - dir * k * 3.2) % per.length + per.length) % per.length;
            const pt = per[Math.floor(ui) % per.length];
            const a = (1 - k / 12) * 0.75;
            const s = k === 0 ? 4.2 : 2.4 - k * 0.1;
            ctx.globalAlpha = a;
            const spr = getSprite(k === 0 ? (c === 0 ? accent : alt) : accent, k === 0 ? 'star' : 'orb');
            ctx.drawImage(spr, x + pt.x - s, y + pt.y - s, s * 2, s * 2);
          }
        }
        for (let i = 0; i < 10; i++) {
          const u = ((t * 30 + i * 41.7) % per.length + per.length) % per.length;
          const pt = per[Math.floor(u) % per.length];
          const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i));
          ctx.globalAlpha = 0.4 * tw;
          const s = 1.9;
          ctx.drawImage(getSprite(accent, 'orb'), x + pt.x - s, y + pt.y - s, s * 2, s * 2);
        }
      } else {
        for (let i = 0; i < 6; i++) {
          const u = ((t * 9 + i * 53) % per.length + per.length) % per.length;
          const pt = per[Math.floor(u) % per.length];
          ctx.globalAlpha = 0.16 + 0.12 * Math.abs(Math.sin(t * 1.2 + i));
          const s = 1.7;
          ctx.drawImage(getSprite(accent, 'orb'), x + pt.x - s, y + pt.y - s, s * 2, s * 2);
        }
      }
      ctx.restore();
    }

    if (st.focused) {
      drawGlow(ctx, x + w / 2, y + h / 2, w * 0.42, accent, 0.08 + 0.03 * Math.sin(t * 3));
    }

    // scan line across field
    for (let i = st.scans.length - 1; i >= 0; i--) {
      const sc = st.scans[i];
      sc.life += dt;
      const k = sc.life / sc.max;
      if (k >= 1) {
        st.scans.splice(i, 1);
        continue;
      }
      const sx = x + w * easeOutCubic(k);
      const grad = ctx.createLinearGradient(sx - 36, 0, sx + 36, 0);
      grad.addColorStop(0, hexA(sc.color, 0));
      grad.addColorStop(0.5, hexA(sc.color, (1 - k) * 0.85));
      grad.addColorStop(1, hexA(sc.color, 0));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = grad;
      ctx.fillRect(sx - 36, y, 72, h);
      ctx.strokeStyle = hexA(sc.color, (1 - k) * 0.9);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx, y);
      ctx.lineTo(sx, y + h);
      ctx.stroke();
      ctx.restore();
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
  });

  return (
    <div
      ref={rootRef}
      className={`pn-input is-${state}${focused ? ' is-focused' : ''}${disabled ? ' is-disabled' : ''}${shake ? ' is-shake' : ''}${className ? ' ' + className : ''}`}
      data-tone={state === 'error' ? 'rose' : state === 'success' ? 'emerald' : 'sky'}
    >
      {(label || hint) && (
        <div className="pn-input-head">
          {label && (
            <label className="pn-input-label" htmlFor={idRef.current}>
              {label}
            </label>
          )}
          {hint && <span className="pn-input-hint">{hint}</span>}
        </div>
      )}
      <div ref={fieldRef} className="pn-input-field">
        <canvas ref={canvasRef} className="pn-input-fx" aria-hidden="true" />
        <input
          ref={inputRef}
          id={idRef.current}
          className="pn-input-native"
          type={type}
          value={val}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete={autocomplete}
          onChange={handleChange}
          onFocus={onFocusIn}
          onBlur={onBlurIn}
        />
        {clearable && val.length > 0 && !disabled && (
          <button type="button" className="pn-input-clear" aria-label="清除输入" onClick={clear}>
            <X size={13} strokeWidth={2.4} />
          </button>
        )}
        {state !== 'idle' && (
          <span className="pn-input-status" aria-hidden="true">
            {state === 'success' ? <Check size={15} strokeWidth={2.6} /> : <AlertCircle size={15} strokeWidth={2.4} />}
          </span>
        )}
        <span className="pn-input-edge" aria-hidden="true" />
      </div>
      {feedback && <div className="pn-input-feedback">{feedback}</div>}
    </div>
  );
}