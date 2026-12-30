import React, { useRef } from 'react';
import {
  FxRuntime,
  Particle,
  TAU,
  clamp,
  curl,
  drawParticles,
  drawShockwave,
  getSprite,
  hexA,
  rnd,
  seeded,
  spawn,
  stepParticles,
} from '../core/engine';
import { useFx } from '../hooks/useFx';

export interface ParticleCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'starfield' | 'lattice';
  accent?: string;
  interactive?: boolean;
  children?: React.ReactNode;
}

interface Star {
  nx: number;
  ny: number;
  z: number;
  phase: number;
  speed: number;
  size: number;
  warm: boolean;
}

const STAR_ALT = '#a78bfa';

export function Card({
  variant = 'starfield',
  accent = '#38bdf8',
  interactive = false,
  children,
  className = '',
  onPointerMove,
  onPointerLeave,
  ...rest
}: ParticleCardProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const st = useRef({
    variant,
    accent,
    interactive,
    pointer: { x: -999, y: -999, on: false },
    stars: [] as Star[],
    ps: [] as Particle[],
    ripples: [] as Array<{ x: number; y: number; life: number; max: number }>,
    emitAcc: 0,
  }).current;
  st.variant = variant;
  st.accent = accent;
  st.interactive = interactive;
  if (!st.stars.length) {
    const rng = seeded(20261230);
    for (let i = 0; i < 96; i++) {
      st.stars.push({
        nx: rng(),
        ny: rng(),
        z: 0.25 + rng() * 0.85,
        phase: rng() * TAU,
        speed: 0.4 + rng() * 1.8,
        size: 0.55 + rng() * 1.5,
        warm: rng() < 0.24,
      });
    }
  }

  useFx(canvasRef, (rt: FxRuntime, dt: number, t: number) => {
    const ctx = rt.ctx;
    const w = rt.w;
    const h = rt.h;
    if (w < 2 || h < 2) return;
    rt.fade(st.variant === 'starfield' ? 0.42 : 0.5);
    const ptr = st.pointer;

    if (st.variant === 'starfield') {
      const stars = st.stars;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pts: Array<{ x: number; y: number; a: number }> = [];
      const px = ptr.on ? ptr.x : w * 0.5;
      const py = ptr.on ? ptr.y : h * 0.5;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const drift = t * 0.006 * s.z;
        let nx = ((s.nx + drift) % 1 + 1) % 1;
        const ny = s.ny;
        // gentle parallax toward the pointer
        const par = (ptr.on ? 1 : 0.25) * (s.z - 0.5) * 14;
        let x = nx * w + ((px / w - 0.5) * par);
        let y = ny * h + ((py / h - 0.5) * par);
        const tw = 0.42 + 0.58 * Math.abs(Math.sin(t * s.speed + s.phase));
        let boost = 1;
        if (ptr.on) {
          const d = Math.hypot(x - px, y - py);
          boost = 1 + clamp(1 - d / 130, 0, 1) * 1.1;
        }
        const col = s.warm ? STAR_ALT : i % 5 === 0 ? '#ffffff' : st.accent;
        const spr = getSprite(col, s.z > 0.85 && i % 7 === 0 ? 'star' : 'orb');
        const sz = s.size * (0.7 + s.z * 0.7) * (0.85 + 0.25 * tw) * boost;
        ctx.globalAlpha = clamp(0.42 * tw * (0.5 + s.z * 0.5) * boost, 0, 1);
        ctx.drawImage(spr, x - sz * 2, y - sz * 2, sz * 4, sz * 4);
        if (i < 46) pts.push({ x, y, a: tw });
      }
      // constellation filaments
      ctx.lineWidth = 0.6;
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dx = pts[i].x - pts[j].x;
          const dy = pts[i].y - pts[j].y;
          const d = Math.hypot(dx, dy);
          if (d < 88) {
            ctx.strokeStyle = hexA(st.accent, (1 - d / 88) * 0.16 * Math.min(pts[i].a, pts[j].a));
            ctx.beginPath();
            ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(pts[j].x, pts[j].y);
            ctx.stroke();
          }
        }
      }
      if (ptr.on) {
        for (let i = 0; i < pts.length; i++) {
          const d = Math.hypot(pts[i].x - px, pts[i].y - py);
          if (d < 120) {
            ctx.strokeStyle = hexA(st.accent, (1 - d / 120) * 0.34);
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(pts[i].x, pts[i].y);
            ctx.stroke();
          }
        }
        const glow = getSprite(st.accent, 'orb');
        const gs = 40;
        ctx.globalAlpha = 0.35;
        ctx.drawImage(glow, px - gs, py - gs, gs * 2, gs * 2);
      }
      ctx.restore();
    } else {
      // ---------------- lattice: 3D projected wave grid ----------------
      const gap = 26;
      const cols = Math.max(3, Math.floor(w / gap));
      const rows = Math.max(3, Math.floor(h / gap));
      const startX = (w - (cols - 1) * gap) / 2;
      const startY = (h - (rows - 1) * gap) / 2 + 6;
      const ptrActive = ptr.on;
      const grid: Array<Array<{ x: number; y: number; z: number; hl: number }>> = [];
      for (let r = 0; r < rows; r++) {
        const row: Array<{ x: number; y: number; z: number; hl: number }> = [];
        for (let c = 0; c < cols; c++) {
          const gx = startX + c * gap;
          const gy = startY + r * gap;
          let distortion = 0;
          if (ptrActive) {
            const d = Math.hypot(gx - ptr.x, gy - ptr.y);
            distortion = Math.exp(-(d * d) / 5200) * 22;
          }
          const z =
            Math.sin(gx * 0.022 + t * 1.15) * 5.2 +
            Math.cos(gy * 0.026 - t * 0.9) * 4.4 +
            Math.sin((gx + gy) * 0.012 + t * 0.6) * 2.2 -
            distortion * 0.55;
          // isometric-ish tilt
          const rx = (gx - w / 2) * 0.98 + (gy - h / 2) * 0.16;
          const ry = (gy - h / 2) * 0.62 - z * 1.45;
          const x = rx + w / 2 - ((h / 2) * 0.16);
          const y = ry + h / 2 + 6;
          const hl = distortion / 22;
          row.push({ x, y, z, hl });
        }
        grid.push(row);
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // mesh lines
      ctx.lineWidth = 0.65;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const a = grid[r][c];
          const aAlpha = clamp(0.08 + (a.z + 10) / 42 + a.hl * 0.45, 0, 0.55);
          if (c + 1 < cols) {
            const b = grid[r][c + 1];
            ctx.strokeStyle = hexA(a.hl > 0.15 || b.hl > 0.15 ? '#ffffff' : st.accent, aAlpha * 0.6);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
          if (r + 1 < rows) {
            const b = grid[r + 1][c];
            ctx.strokeStyle = hexA(a.hl > 0.15 || b.hl > 0.15 ? '#ffffff' : st.accent, aAlpha * 0.45);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      // nodes
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const n = grid[r][c];
          const k = clamp((n.z + 10) / 20, 0.08, 1);
          const pulse = 0.65 + 0.35 * Math.sin(t * 2 + r * 0.6 + c * 0.45);
          const col = n.hl > 0.2 ? '#ffffff' : c % 5 === 0 && r % 4 === 0 ? '#7cf5c8' : st.accent;
          const spr = getSprite(col, n.hl > 0.35 || (c % 5 === 0 && r % 4 === 0 && k > 0.66) ? 'star' : 'orb');
          const sz = (1.1 + k * 2.1 + n.hl * 2.6) * (0.85 + 0.15 * pulse);
          ctx.globalAlpha = clamp(0.28 + k * 0.5 + n.hl * 0.4, 0, 1);
          ctx.drawImage(spr, n.x - sz * 2, n.y - sz * 2, sz * 4, sz * 4);
        }
      }
      ctx.restore();
    }

    // pointer interaction particles / ripples
    if (interactive && st.variant === 'starfield') {
      if (ptr.on) {
        st.emitAcc += dt;
        if (st.emitAcc > 0.03) {
          st.emitAcc = 0;
          spawn(st.ps, {
            x: ptr.x + rnd(-8, 8),
            y: ptr.y + rnd(-8, 8),
            vx: rnd(-36, 36),
            vy: rnd(-36, 24),
            max: rnd(0.4, 0.85),
            size: rnd(0.7, 1.6),
            color: Math.random() < 0.35 ? STAR_ALT : st.accent,
            kind: Math.random() < 0.25 ? 'star' : 'dust',
            flow: 34,
            drag: 1.8,
            alpha: 0.85,
            fadeIn: 0.05,
            fadeOut: 0.55,
          });
        }
      }
      for (let i = st.ripples.length - 1; i >= 0; i--) {
        const r = st.ripples[i];
        r.life += dt;
        const k = r.life / r.max;
        if (k >= 1) {
          st.ripples.splice(i, 1);
          continue;
        }
        drawShockwave(ctx, r.x, r.y, 4 + k * 86, st.accent, (1 - k) * 0.45, 1.3);
      }
      stepParticles(st.ps, dt, t);
      if (st.ps.length) drawParticles(ctx, st.ps, t);
    }
    void curl;
  });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const cv = canvasRef.current;
    if (cv) {
      const cr = cv.getBoundingClientRect();
      const x = e.clientX - cr.left;
      const y = e.clientY - cr.top;
      const prev = st.pointer;
      st.pointer = { x, y, on: true };
      if (interactive && variant === 'starfield') {
        if (!prev.on || Math.hypot(x - prev.x, y - prev.y) > 46) {
          st.ripples.push({ x, y, life: 0, max: 0.62 });
          if (st.ripples.length > 4) st.ripples.shift();
        }
      }
    }
    onPointerMove?.(e);
  };

  const handleLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    st.pointer = { ...st.pointer, on: false };
    onPointerLeave?.(e);
  };

  return (
    <div
      ref={rootRef}
      className={`pn-card is-${variant}${interactive ? ' is-interactive' : ''}${className ? ' ' + className : ''}`}
      style={{ ['--pn-accent' as string]: accent }}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      {...rest}
    >
      <canvas ref={canvasRef} className="pn-card-fx" aria-hidden="true" />
      <div className="pn-card-glow" aria-hidden="true" />
      <div className="pn-card-body">{children}</div>
      <span className="pn-card-rim" aria-hidden="true" />
    </div>
  );
}