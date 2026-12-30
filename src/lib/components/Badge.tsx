import React, { useRef } from 'react';
import {
  FxRuntime,
  TAU,
  clamp,
  drawGlow,
  drawShockwave,
  easeOutCubic,
  getSprite,
  rnd,
  roundRectPerimeter,
} from '../core/engine';
import { toneOf } from '../core/tones';
import { useFx } from '../hooks/useFx';

export interface ParticleBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: string;
  dot?: boolean;
  pulse?: boolean;
  children?: React.ReactNode;
}

const PAD = 22;

export function Badge({ tone = 'chrome', dot = true, pulse = false, children, className = '', ...rest }: ParticleBadgeProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const def = toneOf(tone);
  const st = useRef({ def, pulse, dot }).current;
  st.def = def;
  st.pulse = pulse;
  st.dot = dot;

  useFx(canvasRef, (rt: FxRuntime, _dt: number, t: number) => {
    const ctx = rt.ctx;
    rt.fade(0.3);
    const root = rootRef.current;
    if (!root) return;
    const cr = rt.canvas.getBoundingClientRect();
    const rr = root.getBoundingClientRect();
    const ox = rr.left - cr.left;
    const oy = rr.top - cr.top;
    const w = rr.width;
    const h = rr.height;
    if (w < 2) return;
    const d = st.def;
    const rad = h / 2;

    // perimeter orbiters — slow glints travelling around the capsule
    const per = roundRectPerimeter(w, h, rad, 4);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (per.length) {
      const count = st.pulse ? 16 : 9;
      for (let i = 0; i < count; i++) {
        const speed = st.pulse ? 26 : 14;
        const u = ((t * speed + i * 46.7) % per.length + per.length) % per.length;
        const pt = per[Math.floor(u) % per.length];
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (st.pulse ? 3 : 1.4) + i * 1.3));
        const star = i % 5 === 0;
        const spr = getSprite(star && st.pulse ? d.alt : d.core, star ? 'star' : 'orb');
        const s = star ? 4 : 2.1;
        ctx.globalAlpha = clamp((st.pulse ? 0.6 : 0.4) * tw, 0, 1);
        ctx.drawImage(spr, ox + pt.x - s, oy + pt.y - s, s * 2, s * 2);
      }
    }
    ctx.restore();

    // dot pulse rings / orbiters
    const dotEl = dotRef.current;
    if (st.dot && dotEl) {
      const dr = dotEl.getBoundingClientRect();
      const dx = dr.left - cr.left + dr.width / 2;
      const dy = dr.top - cr.top + dr.height / 2;
      if (st.pulse) {
        drawGlow(ctx, dx, dy, 17, d.core, 0.34 + 0.12 * Math.sin(t * 4));
        for (let k = 0; k < 2; k++) {
          const ph = ((t * 0.75 + k * 0.5) % 1 + 1) % 1;
          drawShockwave(ctx, dx, dy, 4 + easeOutCubic(ph) * 18, d.core, (1 - ph) * 0.55, 1.2);
        }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 2; i++) {
          const a = t * 2.6 + i * Math.PI;
          const rx = 13 + i * 2.5;
          const x = dx + Math.cos(a) * rx;
          const y = dy + Math.sin(a) * rx * 0.72;
          const spr = getSprite(i === 0 ? d.alt : '#ffffff', 'star');
          const s = 3.6 + (i === 0 ? 0 : 1.2);
          ctx.globalAlpha = 0.9;
          ctx.drawImage(spr, x - s, y - s, s * 2, s * 2);
          // tiny trail
          for (let j = 1; j <= 3; j++) {
            const ta = a - j * 0.28 * (i === 0 ? 1 : -1);
            const sx = dx + Math.cos(ta) * rx;
            const sy = dy + Math.sin(ta) * rx * 0.72;
            ctx.globalAlpha = 0.3 * (1 - j / 4);
            const ss = 1.6;
            ctx.drawImage(getSprite(d.core, 'orb'), sx - ss, sy - ss, ss * 2, ss * 2);
          }
        }
        ctx.restore();
      } else {
        drawGlow(ctx, dx, dy, 9, d.core, 0.3 + 0.1 * Math.sin(t * 2.2));
      }
    }

    // occasional upper shimmer sparks
    const cyc = (t * 0.45) % 1;
    if (cyc < 0.5) {
      const k = cyc / 0.5;
      const sx = ox + w * (0.25 + 0.5 * k);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const s = 2.2 * (1 - k * 0.4);
      ctx.globalAlpha = Math.sin(k * Math.PI) * 0.55;
      ctx.drawImage(getSprite('#ffffff', 'star'), sx - s * 2, oy + 2 - s * 2, s * 4, s * 4);
      ctx.restore();
    }
    void rnd;
  }, { maxDpr: 2 });

  return (
    <span ref={rootRef} className={`pn-badge${pulse ? ' is-pulse' : ''}${className ? ' ' + className : ''}`} data-tone={tone} {...rest}>
      <canvas ref={canvasRef} className="pn-badge-fx" aria-hidden="true" />
      {dot && <span ref={dotRef} className="pn-badge-dot" aria-hidden="true" />}
      <span className="pn-badge-text">{children}</span>
      <span className="pn-badge-edge" aria-hidden="true" />
    </span>
  );
}