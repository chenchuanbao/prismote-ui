import React, { useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import {
  FxRuntime,
  Particle,
  TAU,
  drawGlow,
  drawParticles,
  drawShockwave,
  easeOutCubic,
  emitBurst,
  getSprite,
  roundRectPerimeter,
  stepParticles,
} from '../core/engine';
import { commitTheme, useIsLight } from '../hooks/useParticleTheme';
import { sweepTo } from '../core/sweep';
import { useFx } from '../hooks/useFx';

export interface ParticleThemeToggleProps {
  showLabel?: boolean;
  darkLabel?: string;
  lightLabel?: string;
  className?: string;
}

const MOON_A = '#8b9bff';
const MOON_B = '#b197ff';
const SUN_A = '#ffc857';
const SUN_B = '#ff8a3d';

export function ThemeToggle({
  showLabel = false,
  darkLabel = '深空黑',
  lightLabel = '陶瓷白',
  className = '',
}: ParticleThemeToggleProps) {
  const isLight = useIsLight();
  const [hover, setHover] = useState(false);
  const [pressed, setPressed] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hoverRef = useRef(false);
  hoverRef.current = hover;
  const pressedRef = useRef(false);

  const st = useRef({
    ps: [] as Particle[],
    rings: [] as Array<{ x: number; y: number; life: number; max: number; maxR: number; color: string }>,
    flash: 0,
  }).current;

  const accent = isLight ? SUN_A : MOON_A;
  const alt = isLight ? SUN_B : MOON_B;

  useFx(canvasRef, (rt: FxRuntime, dt: number, t: number) => {
    const ctx = rt.ctx;
    rt.fade(0.3);
    const cv = rt.canvas;
    const btn = btnRef.current;
    if (!btn) return;
    const cr = cv.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    const w = br.width;
    const h = br.height;
    const x0 = br.left - cr.left;
    const y0 = br.top - cr.top;
    if (w < 4 || h < 4) return;
    st.flash = Math.max(0, st.flash - dt * 3.4);

    const per = roundRectPerimeter(w, h, h / 2, 4);
    const hoverK = hoverRef.current ? 1 : 0.45;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Perimeter embers + comets
    const count = 30;
    for (let i = 0; i < count; i++) {
      const isComet = i % 8 === 0;
      const speed = isComet ? 110 : 24 + (i % 5) * 9;
      const u = (((t * speed + i * (per.length / count) + i * 9.7) % per.length) + per.length) % per.length;
      const pt = per[Math.floor(u) % per.length];
      const off = isComet ? 0 : Math.sin(t * 1.6 + i * 1.3) * 1.5;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 2.2 + i * 1.7));
      const col = i % 5 === 0 ? alt : accent;
      if (isComet) {
        for (let k = 1; k <= 5; k++) {
          const ci = ((Math.floor(u) - k * 3 + per.length * 30) % per.length) | 0;
          const cp = per[ci];
          ctx.globalAlpha = (1 - k / 6) * 0.38 * hoverK * tw;
          const cs = 2.6 - k * 0.3;
          ctx.drawImage(getSprite(col, 'orb'), x0 + cp.x - cs, y0 + cp.y - cs, cs * 2, cs * 2);
        }
      }
      const spr = getSprite(col, isComet || i % 7 === 0 ? 'star' : 'orb');
      const s = (isComet || i % 7 === 0 ? 4.2 : 2.2) * (0.85 + 0.25 * tw);
      ctx.globalAlpha = Math.min(1, (isComet || i % 7 === 0 ? 0.85 : 0.46) * hoverK + st.flash * 0.4);
      ctx.drawImage(spr, x0 + pt.x - s, y0 + pt.y - s + off, s * 2, s * 2);
    }
    ctx.restore();

    // Hover halo behind the icon
    const cx = x0 + w / 2 - (showLabel ? w * 0.22 : 0);
    const cy = y0 + h / 2;
    drawGlow(ctx, cx, cy, (showLabel ? 34 : 30) + st.flash * 22, accent, (hoverRef.current ? 0.3 : 0.14) + st.flash * 0.35);

    // two orbiting stars around the sun/moon glyph
    const orbR = Math.min(w, h) * 0.36;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const act = pressedRef.current ? 2.2 : 1;
    for (let j = 0; j < 2; j++) {
      const a = t * 1.9 * act + j * Math.PI;
      const ox = cx + Math.cos(a) * orbR;
      const oy = cy + Math.sin(a) * orbR * 0.72;
      const sr = 2.6;
      ctx.globalAlpha = 0.9;
      ctx.drawImage(getSprite(j === 0 ? accent : alt, 'star'), ox - sr * 2, oy - sr * 2, sr * 4, sr * 4);
      for (let k = 1; k <= 4; k++) {
        const ak = a - k * 0.16 * act * Math.sign(1);
        ctx.globalAlpha = (1 - k / 5) * 0.4;
        const px = cx + Math.cos(ak) * orbR;
        const py = cy + Math.sin(ak) * orbR * 0.72;
        const ss = 1.8 - k * 0.2;
        ctx.drawImage(getSprite(j === 0 ? accent : alt, 'orb'), px - ss, py - ss, ss * 2, ss * 2);
      }
    }
    ctx.restore();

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
      drawShockwave(ctx, r.x, r.y, 6 + easeOutCubic(k) * r.maxR, r.color, (1 - k) * 0.55, 1.7);
    }
    void TAU;
  });

  const onEnter = () => {
    setHover(true);
    st.flash = 1;
    const cv = canvasRef.current;
    const btn = btnRef.current;
    if (!cv || !btn) return;
    const cr = cv.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    const cx = br.left - cr.left + br.width / 2 - (showLabel ? br.width * 0.22 : 0);
    const cy = br.top - cr.top + br.height / 2;
    emitBurst(st.ps, {
      x: cx,
      y: cy,
      count: 18,
      color: accent,
      alt,
      speed: [30, 130],
      size: [0.7, 1.7],
      life: [0.3, 0.6],
      prism: 0.8,
      drag: 2.4,
    });
    st.rings.push({ x: cx, y: cy, life: 0, max: 0.5, maxR: 34, color: accent });
  };

  const onClick = () => {
    const btn = btnRef.current;
    const next: 'dark' | 'light' = isLight ? 'dark' : 'light';
    const r = btn?.getBoundingClientRect();
    const origin = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const cv = canvasRef.current;
    if (cv && r) {
      const cr = cv.getBoundingClientRect();
      const lx = origin.x - cr.left;
      const ly = origin.y - cr.top;
      emitBurst(st.ps, {
        x: lx,
        y: ly,
        count: 34,
        color: accent,
        alt,
        speed: [50, 220],
        size: [0.9, 2],
        life: [0.35, 0.7],
        prism: 0.9,
        drag: 2.2,
      });
      st.rings.push({ x: lx, y: ly, life: 0, max: 0.6, maxR: 60, color: accent });
    }
    pressedRef.current = true;
    setPressed(true);
    window.setTimeout(() => {
      pressedRef.current = false;
      setPressed(false);
    }, 1150);
    sweepTo(origin, next, () => commitTheme(next));
  };

  return (
    <button
      ref={btnRef}
      type="button"
      className={`pn-theme-toggle${isLight ? ' is-light' : ' is-dark'}${hover ? ' is-hover' : ''}${pressed ? ' is-sweeping' : ''}${showLabel ? ' has-label' : ''}${className ? ' ' + className : ''}`}
      aria-label={isLight ? `切换到${darkLabel}` : `切换到${lightLabel}`}
      title={isLight ? darkLabel : lightLabel}
      onPointerEnter={onEnter}
      onPointerLeave={() => setHover(false)}
      onClick={onClick}
    >
      <canvas ref={canvasRef} className="pn-theme-canvas" aria-hidden="true" />
      <span className="pn-theme-orb" aria-hidden="true">
        {isLight ? <Sun size={15} strokeWidth={2.1} /> : <Moon size={15} strokeWidth={2.1} />}
      </span>
      {showLabel && <span className="pn-theme-label">{isLight ? lightLabel : darkLabel}</span>}
      <span className="pn-theme-rim" aria-hidden="true" />
    </button>
  );
}