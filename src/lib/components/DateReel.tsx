import React, { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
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
import { sampleElement } from '../core/sampler';
import { useFx } from '../hooks/useFx';

export interface ParticleDateReelProps {
  isZh?: boolean;
  className?: string;
}

const CORE = '#3ee6ff';
const ALT = '#b197ff';
const MINT = '#36f2c2';

const MONTHS_ZH = ['1 月', '2 月', '3 月', '4 月', '5 月', '6 月', '7 月', '8 月', '9 月', '10 月', '11 月', '12 月'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEK_ZH = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const WEEK_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function daysInMonth(y: number, m: number): number {
  return new Date(y, m + 1, 0).getDate();
}

interface ColDef {
  key: string;
  values: string[];
  index: number;
  set: (nextIndex: number, base: Date) => Date;
}

export function DateReel({ isZh = true, className = '' }: ParticleDateReelProps) {
  const [date, setDate] = useState<Date>(() => new Date());
  const [warp, setWarp] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLSpanElement>(null);
  const colsRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const warpTimer = useRef<number | null>(null);

  const st = useRef({
    ps: [] as Particle[],
    rings: [] as Array<{ x: number; y: number; life: number; max: number; maxR: number; color: string }>,
    warps: [] as Array<{ life: number; max: number }>,
    date: date,
  }).current;
  st.date = date;

  const monthNames = isZh ? MONTHS_ZH : MONTHS_EN;
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();
  const hour = date.getHours();
  const dim = daysInMonth(year, month);
  const years = [year - 2, year - 1, year, year + 1, year + 2];
  const days = Array.from({ length: dim }, (_, i) => i + 1);

  const columns: ColDef[] = [
    {
      key: 'month',
      values: monthNames,
      index: month,
      set: (i, base) => {
        const m = ((i % 12) + 12) % 12;
        const y = base.getFullYear();
        const d = Math.min(base.getDate(), daysInMonth(y, m));
        return new Date(y, m, d, base.getHours());
      },
    },
    {
      key: 'day',
      values: days.map((d) => String(d).padStart(2, '0')),
      index: day - 1,
      set: (i, base) => {
        const dim2 = daysInMonth(base.getFullYear(), base.getMonth());
        const dd = ((i % dim2) + dim2) % dim2 + 1;
        return new Date(base.getFullYear(), base.getMonth(), dd, base.getHours());
      },
    },
    {
      key: 'year',
      values: years.map(String),
      index: years.indexOf(year),
      set: (i, base) => {
        const yy = years[clamp(i, 0, years.length - 1)];
        return new Date(yy, base.getMonth(), Math.min(base.getDate(), daysInMonth(yy, base.getMonth())), base.getHours());
      },
    },
    {
      key: 'hour',
      values: Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')),
      index: hour,
      set: (i, base) => {
        const hh = ((i % 24) + 24) % 24;
        return new Date(base.getFullYear(), base.getMonth(), base.getDate(), hh);
      },
    },
  ];

  const summary = isZh
    ? `${year} 年 ${month + 1} 月 ${day} 日 · ${WEEK_ZH[date.getDay()]} · ${String(hour).padStart(2, '0')}:00`
    : `${WEEK_EN[date.getDay()]}, ${MONTHS_EN[month]} ${day}, ${year} · ${String(hour).padStart(2, '0')}:00`;

  // position of the column element currently under `key`
  const columnCenter = (key: string) => {
    const cv = canvasRef.current;
    const cols = colsRef.current;
    if (!cv || !cols) return null;
    const el = cols.querySelector(`[data-col="${key}"]`) as HTMLElement | null;
    if (!el) return null;
    const cr = cv.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: r.left - cr.left + r.width / 2, y: r.top - cr.top + r.height / 2, h: r.height };
  };

  const pulseAt = (key: string, color: string, count = 44) => {
    const c = columnCenter(key);
    if (!c) return;
    emitBurst(st.ps, {
      x: c.x,
      y: c.y,
      count,
      color,
      alt: ALT,
      speed: [40, 210],
      size: [0.8, 2],
      life: [0.35, 0.7],
      prism: 0.8,
      drag: 2.2,
    });
    st.rings.push({ x: c.x, y: c.y, life: 0, max: 0.42, maxR: 66, color });
  };

  const shiftColumn = (col: ColDef, delta: number) => {
    const next = col.set(col.index + delta, date);
    setDate(next);
    pulseAt(col.key, CORE, 28);
  };

  const applyPreset = (preset: number) => {
    const cv = canvasRef.current;
    const sum = summaryRef.current;
    if (cv && sum) {
      const cr = cv.getBoundingClientRect();
      const s = sampleElement(sum, { rim: false, lattice: false, icons: false, text: true, accent: CORE, maxPoints: 150 });
      // vaporise the old summary text
      for (const p of s.points) {
        spawn(st.ps, {
          x: p.x - cr.left,
          y: p.y - cr.top,
          vx: rnd(-24, 24),
          vy: rnd(-96, -30),
          max: rnd(0.45, 0.8),
          size: rnd(0.8, 1.8),
          color: p.r < 0.25 ? ALT : CORE,
          kind: Math.random() < 0.26 ? 'star' : 'dust',
          drag: 1.7,
          flow: 30,
          gravity: -36,
          alpha: 0.9,
          fadeIn: 0.03,
          fadeOut: 0.6,
          trail: 0.035,
        });
      }
      // horizontal sweep at the summary line
      const sr = sum.getBoundingClientRect();
      emitBurst(st.ps, {
        x: sr.left - cr.left + sr.width / 2,
        y: sr.top - cr.top + sr.height / 2,
        count: 28,
        color: MINT,
        alt: CORE,
        speed: [50, 240],
        size: [0.8, 1.9],
        life: [0.35, 0.65],
        prism: 0.7,
        drag: 2.4,
      });
      st.rings.push({
        x: sr.left - cr.left + sr.width / 2,
        y: sr.top - cr.top + sr.height / 2,
        life: 0,
        max: 0.5,
        maxR: Math.max(sr.width * 0.6, 110),
        color: MINT,
      });
    }
    const now = new Date();
    let next: Date;
    if (preset === 0) next = now;
    else if (preset === 1) next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 20, 0);
    else if (preset === 2) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9, 0);
      const add = ((1 - d.getDay() + 7) % 7) || 7;
      d.setDate(d.getDate() + add);
      next = d;
    } else {
      next = new Date(now.getFullYear() + 1, 0, 1, 0, 0);
    }
    setDate(next);
    st.warps.push({ life: 0, max: 0.5 });
    setWarp(true);
    if (warpTimer.current) window.clearTimeout(warpTimer.current);
    warpTimer.current = window.setTimeout(() => setWarp(false), 340);
    const c = columnCenter('day');
    if (c) {
      emitBurst(st.ps, { x: c.x, y: c.y, count: 40, color: MINT, alt: ALT, speed: [40, 200], size: [0.8, 1.9], life: [0.3, 0.65], prism: 0.8, drag: 2.2 });
    }
  };

  useFx(canvasRef, (rt: FxRuntime, dt: number, t: number) => {
    const ctx = rt.ctx;
    rt.fade(0.3);
    const cv = rt.canvas;
    const frame = frameRef.current;
    if (!frame) return;
    const cr = cv.getBoundingClientRect();
    const fr = frame.getBoundingClientRect();
    const x = fr.left - cr.left;
    const y = fr.top - cr.top;
    const w = fr.width;
    const h = fr.height;
    if (w < 2) return;

    // 52 permanent orbiters + comets circulating the frame perimeter
    const per = roundRectPerimeter(w, h, 20, 4);
    if (per.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const orbitCount = 48;
      for (let i = 0; i < orbitCount; i++) {
        const isComet = i % 9 === 0;
        const dir = i % 3 === 0 ? 1 : 1;
        const speed = isComet ? 92 : 20 + (i % 5) * 6;
        const u = ((t * speed + i * (per.length / orbitCount) + i * 7.3) % per.length + per.length) % per.length;
        const pt = per[Math.floor(u) % per.length];
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.7 + i * 1.15));
        const off = isComet ? 0 : Math.sin(t + i) * 1.6;
        const spr = getSprite(i % 6 === 0 ? ALT : i % 11 === 0 ? MINT : CORE, isComet || i % 8 === 0 ? 'star' : 'orb');
        const s = (isComet || i % 8 === 0 ? 4.2 : 2.1) * (0.8 + 0.25 * tw);
        if (isComet) {
          for (let k = 1; k <= 6; k++) {
            const ci = ((Math.floor(u) - k * 3 + per.length * 30) % per.length) | 0;
            const cp = per[ci];
            ctx.globalAlpha = ((1 - k / 7) * 0.4) * tw;
            const cs = 2.6 - k * 0.25;
            ctx.drawImage(getSprite(CORE, 'orb'), x + cp.x - cs, y + cp.y - cs, cs * 2, cs * 2);
          }
        }
        ctx.globalAlpha = clamp((i % 9 === 0 ? 0.85 : 0.42) * tw, 0, 1);
        ctx.drawImage(spr, x + pt.x - s, y + pt.y - s + off, s * 2, s * 2);
      }
      ctx.restore();
    }

    // frame corner glows
    drawGlow(ctx, x + 16, y + 16, 34, CORE, 0.14 + 0.04 * Math.sin(t * 2));
    drawGlow(ctx, x + w - 16, y + h - 16, 34, ALT, 0.12 + 0.04 * Math.sin(t * 2 + 1));

    // warp vertical scan lines
    for (let i = st.warps.length - 1; i >= 0; i--) {
      const wp = st.warps[i];
      wp.life += dt;
      const k = wp.life / wp.max;
      if (k >= 1) {
        st.warps.splice(i, 1);
        continue;
      }
      const sx = x + w * easeOutCubic(k);
      const grad = ctx.createLinearGradient(sx - 26, 0, sx + 26, 0);
      grad.addColorStop(0, hexA(CORE, 0));
      grad.addColorStop(0.5, hexA(CORE, (1 - k) * 0.55));
      grad.addColorStop(1, hexA(CORE, 0));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = grad;
      ctx.fillRect(sx - 26, y, 52, h);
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
    void TAU;
  });

  const presets = isZh ? ['现在', '今晚 20:00', '下周一 09:00', '明年元旦'] : ['Now', 'Tonight 20:00', 'Next Mon 09:00', 'New Year'];

  return (
    <div ref={rootRef} className={`pn-reel${warp ? ' is-warp' : ''}${className ? ' ' + className : ''}`} data-tone="sky">
      <canvas ref={canvasRef} className="pn-reel-fx" aria-hidden="true" />
      <div ref={frameRef} className="pn-reel-frame">
        <div className="pn-reel-top">
          <span className="pn-reel-eyebrow">
            <Sparkles size={12} strokeWidth={2.2} aria-hidden="true" /> {isZh ? '日期时间转轮' : 'DATE REEL'}
          </span>
          <span ref={summaryRef} className="pn-reel-summary">
            {summary}
          </span>
        </div>
        <div ref={colsRef} className="pn-reel-cols">
          {columns.map((col) => {
            const n = col.values.length;
            const items: Array<{ off: number; label: string }> = [];
            for (let off = -2; off <= 2; off++) {
              const idx = ((col.index + off) % n + n) % n;
              items.push({ off, label: col.values[idx] });
            }
            return (
              <div
                key={col.key}
                className="pn-reel-col"
                data-col={col.key}
                onWheel={(e) => {
                  e.preventDefault();
                  if (Math.abs(e.deltaY) < 4) return;
                  shiftColumn(col, e.deltaY > 0 ? 1 : -1);
                }}
              >
                <button
                  type="button"
                  className="pn-reel-step is-up"
                  aria-label="上一个"
                  onClick={() => shiftColumn(col, -1)}
                >
                  <ChevronUp size={14} strokeWidth={2.2} />
                </button>
                <div className="pn-reel-wheel">
                  {items.map((it) => (
                    <button
                      key={`${col.key}-${it.off}`}
                      type="button"
                      className={`pn-reel-item is-off-${Math.abs(it.off)}${it.off === 0 ? ' is-active' : ''}`}
                      onClick={() => {
                        if (it.off !== 0) shiftColumn(col, it.off);
                      }}
                    >
                      {it.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="pn-reel-step is-down"
                  aria-label="下一个"
                  onClick={() => shiftColumn(col, 1)}
                >
                  <ChevronDown size={14} strokeWidth={2.2} />
                </button>
              </div>
            );
          })}
        </div>
        <div className="pn-reel-presets">
          {presets.map((p, i) => (
            <button key={p} type="button" className="pn-reel-pill" onClick={() => applyPreset(i)}>
              {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}