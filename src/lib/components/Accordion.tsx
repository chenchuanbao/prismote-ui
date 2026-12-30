import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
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
  spawn,
  stepParticles,
} from '../core/engine';
import { useFx } from '../hooks/useFx';

export interface AccordionItem {
  value: string;
  title: React.ReactNode;
  content: React.ReactNode;
}

export interface ParticleAccordionProps {
  items: AccordionItem[];
  defaultOpen?: string;
  className?: string;
}

interface Scan {
  y: number;
  y2: number;
  x0: number;
  x1: number;
  life: number;
  max: number;
}

const PAD = 58;
const CORE = '#3ee6ff';
const VIOLET = '#b197ff';
const MINT = '#36f2c2';

export function Accordion({ items, defaultOpen, className = '' }: ParticleAccordionProps) {
  const [open, setOpen] = useState<string | null>(defaultOpen ?? null);
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const triggerRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const innerRefs = useRef<Array<HTMLDivElement | null>>([]);
  const st = useRef({
    ps: [] as Particle[],
    rings: [] as Array<{ x: number; y: number; life: number; max: number; maxR: number; color: string }>,
    scans: [] as Scan[],
    beams: [] as Array<{ y: number; x0: number; x1: number; life: number; max: number; color: string }>,
    openIdx: -1,
  }).current;

  const metrics = (idx: number) => {
    const cv = canvasRef.current;
    const item = itemRefs.current[idx];
    const trig = triggerRefs.current[idx];
    const inner = innerRefs.current[idx];
    if (!cv || !item || !trig) return null;
    const cr = cv.getBoundingClientRect();
    const ir = item.getBoundingClientRect();
    const tr = trig.getBoundingClientRect();
    const left = ir.left - cr.left;
    const width = ir.width;
    const seamY = tr.bottom - cr.top + PAD - PAD; // tr.bottom is viewport; recompute below
    const localSeam = tr.bottom - cr.top;
    const contentH = inner ? inner.scrollHeight : 120;
    void seamY;
    return { cr, left, width, seamY: localSeam, contentH, trigH: tr.height };
  };

  const prevOpen = useRef<string | null>(defaultOpen ?? null);
  useEffect(() => {
    const prev = prevOpen.current;
    prevOpen.current = open;
    if (prev === open) return;

    if (open) {
      const idx = items.findIndex((it) => it.value === open);
      if (idx < 0) return;
      // measure after DOM applied
      requestAnimationFrame(() => {
        const m = metrics(idx);
        if (!m) return;
        const x0 = m.left + 6;
        const x1 = m.left + m.width - 6;
        const y = m.seamY - 2;
        // downward fountain of sparks from the seam
        for (let i = 0; i < 110; i++) {
          const px = x0 + Math.random() * (x1 - x0);
          const edge = 1 - Math.min(1, Math.abs(px - (x0 + x1) / 2) / ((x1 - x0) / 2 + 1));
          const vy = rnd(40, 240) * (0.55 + edge * 0.7);
          spawn(st.ps, {
            x: px,
            y: y + rnd(-3, 3),
            vx: rnd(-34, 34),
            vy: vy - 26,
            max: rnd(0.45, 0.95),
            size: rnd(0.7, 1.65),
            color: Math.random() < 0.24 ? MINT : Math.random() < 0.08 ? '#ffffff' : CORE,
            kind: Math.random() < 0.24 ? 'star' : 'orb',
            drag: 1.9,
            flow: rnd(10, 34),
            gravity: 150,
            prism: Math.random() < 0.45 ? rnd(0.4, 1) : 0,
            fadeIn: 0.04,
            fadeOut: 0.5,
            trail: 0.024,
          });
        }
        st.rings.push({ x: x0 + (x1 - x0) / 2, y: y + 20, life: 0, max: 0.55, maxR: (x1 - x0) * 0.5, color: CORE });
        st.beams.push({ y, x0, x1, life: 0, max: 0.42, color: CORE });
        st.scans.push({ y, y2: y + Math.min(360, m.contentH + 12), x0, x1, life: 0, max: 0.52 });
        st.openIdx = idx;
      });
    } else if (prev) {
      const idx = items.findIndex((it) => it.value === prev);
      const m = idx >= 0 ? metrics(idx) : null;
      if (m) {
        const x0 = m.left + 6;
        const x1 = m.left + m.width - 6;
        const y = m.seamY;
        const areaH = Math.max(80, m.contentH);
        // violet particles sucked back into the seam
        for (let i = 0; i < 88; i++) {
          const px = x0 + Math.random() * (x1 - x0);
          const py = y + rnd(8, areaH);
          const dx = px - (x0 + x1) / 2;
          spawn(st.ps, {
            x: px,
            y: py,
            vx: -dx * rnd(0.8, 2.0) + rnd(-20, 20),
            vy: -(py - y) * rnd(2.4, 4.0) - rnd(20, 90),
            max: rnd(0.4, 0.72),
            size: rnd(0.7, 1.6),
            color: i % 4 === 0 ? CORE : i % 10 === 0 ? '#ffffff' : VIOLET,
            kind: Math.random() < 0.25 ? 'star' : 'orb',
            drag: 1.2,
            flow: rnd(8, 22),
            prism: Math.random() < 0.45 ? rnd(0.4, 1) : 0,
            fadeIn: 0.04,
            fadeOut: 0.45,
            trail: 0.024,
          });
        }
        st.beams.push({ y, x0, x1, life: 0, max: 0.36, color: VIOLET });
      }
      st.openIdx = -1;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useFx(canvasRef, (rt: FxRuntime, dt: number, t: number) => {
    const ctx = rt.ctx;
    rt.fade(0.4);
    const root = rootRef.current;
    if (!root) return;
    const cr = rt.canvas.getBoundingClientRect();
    const rr = root.getBoundingClientRect();
    const rx = rr.left - cr.left;
    const ry = rr.top - cr.top;
    const rw = rr.width;

    // subtle listening glints along top/bottom edges
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 10; i++) {
      const u = ((t * 16 + i * 51.7) % (rw || 1)) / (rw || 1);
      const x = rx + u * rw;
      const y = ry + (i % 2 === 0 ? 0 : rr.height);
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + i * 1.2));
      ctx.globalAlpha = 0.22 * tw;
      const s = 1.9;
      ctx.drawImage(getSprite(i % 4 === 0 ? VIOLET : CORE, 'orb'), x - s, y - s, s * 2, s * 2);
    }
    ctx.restore();

    // seam beams
    for (let i = st.beams.length - 1; i >= 0; i--) {
      const b = st.beams[i];
      b.life += dt;
      const k = b.life / b.max;
      if (k >= 1) {
        st.beams.splice(i, 1);
        continue;
      }
      const a = (1 - k) * 0.9;
      const grad = ctx.createLinearGradient(b.x0, 0, b.x1, 0);
      grad.addColorStop(0, hexA(b.color, 0));
      grad.addColorStop(0.18, hexA(b.color, a * 0.8));
      grad.addColorStop(0.5, hexA('#ffffff', a));
      grad.addColorStop(0.82, hexA(b.color, a * 0.8));
      grad.addColorStop(1, hexA(b.color, 0));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(b.x0 + (b.x1 - b.x0) * (k * 0.12), b.y);
      ctx.lineTo(b.x1 - (b.x1 - b.x0) * (k * 0.12), b.y);
      ctx.stroke();
      const glow = ctx.createLinearGradient(b.x0, b.y - 9, b.x0, b.y + 9);
      glow.addColorStop(0, hexA(b.color, 0));
      glow.addColorStop(0.5, hexA(b.color, a * 0.35));
      glow.addColorStop(1, hexA(b.color, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(b.x0, b.y - 9, b.x1 - b.x0, 18);
      ctx.restore();
    }

    // expanding horizontal scan inside content
    for (let i = st.scans.length - 1; i >= 0; i--) {
      const sc = st.scans[i];
      sc.life += dt;
      const k = sc.life / sc.max;
      if (k >= 1) {
        st.scans.splice(i, 1);
        continue;
      }
      const y = sc.y + (sc.y2 - sc.y) * easeOutCubic(k);
      const grad = ctx.createLinearGradient(sc.x0, 0, sc.x1, 0);
      grad.addColorStop(0, hexA(CORE, 0));
      grad.addColorStop(0.5, hexA(CORE, (1 - k) * 0.6));
      grad.addColorStop(1, hexA(CORE, 0));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sc.x0, y);
      ctx.lineTo(sc.x1, y);
      ctx.stroke();
      const gg = ctx.createLinearGradient(sc.x0, y - 14, sc.x0, y + 14);
      gg.addColorStop(0, hexA(CORE, 0));
      gg.addColorStop(0.5, hexA(CORE, (1 - k) * 0.16));
      gg.addColorStop(1, hexA(CORE, 0));
      ctx.fillStyle = gg;
      ctx.fillRect(sc.x0, y - 14, sc.x1 - sc.x0, 28);
      ctx.restore();
    }

    // glow at open chevron region
    const oi = items.findIndex((it) => it.value === open);
    if (oi >= 0) {
      const trig = triggerRefs.current[oi];
      const chev = trig?.querySelector('.pn-acc-chev') as HTMLElement | null;
      if (chev) {
        const chr = chev.getBoundingClientRect();
        const gx = chr.left - cr.left + chr.width / 2;
        const gy = chr.top - cr.top + chr.height / 2;
        drawGlow(ctx, gx, gy, 24, CORE, 0.22 + 0.08 * Math.sin(t * 3.4));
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
      drawShockwave(ctx, r.x, r.y, 8 + easeOutCubic(k) * r.maxR, r.color, (1 - k) * 0.36, 1.3);
    }
    void clamp;
    void emitBurst;
    void useLayoutEffect;
  });

  return (
    <div ref={rootRef} className={`pn-acc${className ? ' ' + className : ''}`}>
      <canvas ref={canvasRef} className="pn-acc-fx" aria-hidden="true" />
      {items.map((it, i) => {
        const on = it.value === open;
        return (
          <div
            key={it.value}
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            className={`pn-acc-item${on ? ' is-open' : ''}`}
          >
            <button
              ref={(el) => {
                triggerRefs.current[i] = el;
              }}
              type="button"
              className="pn-acc-trigger"
              aria-expanded={on}
              onClick={() => setOpen((cur) => (cur === it.value ? null : it.value))}
            >
              <span className="pn-acc-title">{it.title}</span>
              <span className="pn-acc-chev" aria-hidden="true">
                <ChevronDown size={16} strokeWidth={2.2} />
              </span>
              <span className="pn-acc-glowline" aria-hidden="true" />
            </button>
            <div className="pn-acc-panel" style={{ gridTemplateRows: on ? '1fr' : '0fr' }}>
              <div
                ref={(el) => {
                  innerRefs.current[i] = el;
                }}
                className="pn-acc-panel-inner"
              >
                <div className="pn-acc-content">{it.content}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}