import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CornerDownLeft, Search as SearchIcon, X } from 'lucide-react';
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
import { useFloatingPanel } from '../hooks/useFloatingPanel';

export interface SearchItem {
  value: string;
  label: string;
  category?: string;
}

export interface ParticleSearchProps {
  value?: string;
  defaultValue?: string;
  items: SearchItem[];
  placeholder?: string;
  onChange?: (value: string) => void;
  onSelect?: (item: SearchItem) => void;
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

const PAD = 26;
const CORE = '#3ee6ff';
const ALT = '#8b7bff';
const EMERALD = '#36f2c2';

export function Search({
  value,
  defaultValue = '',
  items,
  placeholder = '搜索…',
  onChange,
  onSelect,
  className = '',
}: ParticleSearchProps) {
  const [internal, setInternal] = useState(defaultValue);
  const val = value !== undefined ? value : internal;
  const q = val.trim().toLowerCase();
  const filtered = q
    ? items.filter((it) => it.label.toLowerCase().includes(q) || (it.category || '').toLowerCase().includes(q) || it.value.toLowerCase().includes(q))
    : items;
  const [focused, setFocused] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const showResults = focused && q.length > 0;

  const rootRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const iconRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const fx = useFloatingPanel(panelRef, () => ({
    canvasClass: 'pn-sr-canvas',
    tone: CORE,
    alt: ALT,
    anchor: barRef.current,
    ambient: true,
    maxPoints: 900,
  }));

  const focusFade = useRef(0);
  const st = useRef({
    focused: false,
    ps: [] as Particle[],
    rings: [] as Ring[],
    scan: 0,
    emitAcc: 0,
    val: '',
  }).current;
  st.focused = focused;
  st.val = val;

  // open / close the results floating panel
  const panelOpenRef = useRef(false);
  useLayoutEffect(() => {
    if (showResults && !panelOpenRef.current) {
      panelOpenRef.current = true;
      setActiveIdx(0);
      fx.open();
    } else if (!showResults && panelOpenRef.current) {
      panelOpenRef.current = false;
      const r = barRef.current?.getBoundingClientRect();
      fx.close({ origin: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showResults]);

  // outside pointerdown / Escape close
  useEffect(() => {
    if (!focused) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        if (panelOpenRef.current) {
          panelOpenRef.current = false;
          fx.close({ origin: { x: e.clientX, y: e.clientY } });
        }
        setFocused(false);
      }
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused]);

  const commitValue = (next: string) => {
    if (value === undefined) setInternal(next);
    onChange?.(next);
  };

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    const prevVal = val;
    commitValue(next);
    const cv = canvasRef.current;
    const inp = inputRef.current;
    if (!cv || !inp) return;
    const cr = cv.getBoundingClientRect();
    const ir = inp.getBoundingClientRect();
    const cs = getComputedStyle(inp);
    const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    // vaporise previous text glyphs
    const pts = sampleStringPoints(prevVal, font, ir.left - cr.left, ir.top - cr.top, Math.min(ir.width, 360), ir.height, CORE, 4, 54);
    for (let i = 0; i < Math.min(22, Math.max(8, pts.length)); i++) {
      const p0 = pts.length ? pts[(i * 5) % pts.length] : { x: ir.left - cr.left + rnd(20, 120), y: ir.top - cr.top + ir.height / 2 };
      spawn(st.ps, {
        x: p0.x,
        y: p0.y,
        vx: rnd(-26, 26),
        vy: rnd(-96, -32),
        max: rnd(0.4, 0.72),
        size: rnd(0.75, 1.7),
        color: i % 5 === 0 ? ALT : i % 9 === 0 ? '#ffffff' : CORE,
        kind: Math.random() < 0.24 ? 'star' : 'dust',
        drag: 1.7,
        flow: 26,
        gravity: -40,
        alpha: 0.85,
        fadeIn: 0.04,
        fadeOut: 0.6,
        trail: 0.035,
      });
    }
    // forge sparks at caret
    const c = document.createElement('canvas').getContext('2d')!;
    c.font = font;
    const caretX = ir.left - cr.left + 12 + Math.min(c.measureText(prevVal).width, ir.width - 90);
    const caretY = ir.top - cr.top + ir.height / 2;
    emitBurst(st.ps, {
      x: caretX,
      y: caretY,
      count: 10,
      color: CORE,
      alt: ALT,
      speed: [30, 120],
      size: [0.7, 1.6],
      life: [0.22, 0.42],
      prism: 0.6,
      drag: 2.6,
    });
  };

  const pickItem = (item: SearchItem, e?: React.MouseEvent) => {
    const origin = e ? { x: e.clientX, y: e.clientY } : undefined;
    panelOpenRef.current = false;
    fx.close({ origin, tone: EMERALD, alt: CORE, burst: 70 });
    commitValue(item.label);
    onSelect?.(item);
    setFocused(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      if (panelOpenRef.current) {
        panelOpenRef.current = false;
        const r = barRef.current?.getBoundingClientRect();
        fx.close({ origin: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined });
      }
      setFocused(false);
      inputRef.current?.blur();
      return;
    }
    if (!showResults) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && filtered[activeIdx]) {
      e.preventDefault();
      pickItem(filtered[activeIdx]);
    }
  };

  useFx(canvasRef, (rt: FxRuntime, dt: number, t: number) => {
    const ctx = rt.ctx;
    rt.fade(0.3);
    const bar = barRef.current;
    const icon = iconRef.current;
    if (!bar) return;
    const cr = rt.canvas.getBoundingClientRect();
    const br = bar.getBoundingClientRect();
    const x = br.left - cr.left;
    const y = br.top - cr.top;
    const w = br.width;
    const h = br.height;
    if (w < 2) return;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const rad = h / 2;

    // icon position + orbiting twin stars (always on)
    let ix = x + 26;
    let iy = cy;
    if (icon) {
      const ir = icon.getBoundingClientRect();
      ix = ir.left - cr.left + ir.width / 2;
      iy = ir.top - cr.top + ir.height / 2;
    }
    drawGlow(ctx, ix, iy, st.focused ? 26 : 18, CORE, st.focused ? 0.35 : 0.18 + 0.05 * Math.sin(t * 2));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 2; i++) {
      const speed = st.focused ? 3.4 : 1.9;
      const a = t * speed + i * Math.PI;
      const rx = 13 + i * 4;
      const ry = 8 + i * 2.5;
      const sx = ix + Math.cos(a) * rx;
      const sy = iy + Math.sin(a) * ry;
      const spr = getSprite(i === 0 ? CORE : ALT, 'star');
      const s = 3.6 + i * 1.1;
      ctx.globalAlpha = 0.9;
      ctx.drawImage(spr, sx - s, sy - s, s * 2, s * 2);
      for (let k = 1; k <= 4; k++) {
        const ta = a - k * 0.3 * (i === 0 ? 1 : -1);
        const tx = ix + Math.cos(ta) * rx;
        const ty = iy + Math.sin(ta) * ry;
        ctx.globalAlpha = 0.28 * (1 - k / 5);
        const ss = 1.5;
        ctx.drawImage(getSprite(i === 0 ? CORE : ALT, 'orb'), tx - ss, ty - ss, ss * 2, ss * 2);
      }
    }
    ctx.restore();

    // focused ambient: perimeter responders + inner scan + border glow
    if (st.focused || focusFade.current > 0.01) {
      focusFade.current = st.focused ? Math.min(1, focusFade.current + dt * 5) : Math.max(0, focusFade.current - dt * 3.5);
      const f = focusFade.current;
      const per = roundRectPerimeter(w, h, rad, 4);
      if (per.length) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 38; i++) {
          const dir = i % 2 === 0 ? 1 : -1;
          const u = ((t * (dir > 0 ? 46 : -32) + i * 37.3) % per.length + per.length) % per.length;
          const pt = per[Math.floor(u) % per.length];
          const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i * 1.2));
          const star = i % 7 === 0;
          const spr = getSprite(i % 5 === 0 ? ALT : CORE, star ? 'star' : 'orb');
          const s = (star ? 3.8 : 2) * (0.8 + 0.2 * tw);
          ctx.globalAlpha = clamp(0.62 * f * tw, 0, 1);
          ctx.drawImage(spr, x + pt.x - s, y + pt.y - s, s * 2, s * 2);
        }
        // sweeping inner scan beam
        const scanX = x + ((t * 0.42) % 1) * w;
        const grad = ctx.createLinearGradient(scanX - 46, 0, scanX + 46, 0);
        grad.addColorStop(0, hexA(CORE, 0));
        grad.addColorStop(0.5, hexA(CORE, 0.36 * f));
        grad.addColorStop(1, hexA(CORE, 0));
        ctx.fillStyle = grad;
        ctx.fillRect(scanX - 46, y + 3, 92, h - 6);
        ctx.strokeStyle = hexA('#ffffff', 0.42 * f);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(scanX, y + 4);
        ctx.lineTo(scanX, y + h - 4);
        ctx.stroke();
        ctx.restore();
      }
      drawGlow(ctx, cx, cy, w * 0.42, CORE, 0.07 * f);
    }

    // rings from focus / typing
    for (let i = st.rings.length - 1; i >= 0; i--) {
      const r = st.rings[i];
      r.life += dt;
      const k = r.life / r.max;
      if (k >= 1) {
        st.rings.splice(i, 1);
        continue;
      }
      drawShockwave(ctx, r.x, r.y, 6 + easeOutCubic(k) * r.maxR, r.color, (1 - k) * 0.55, 1.5);
    }

    stepParticles(st.ps, dt, t);
    drawParticles(ctx, st.ps, t);
  });

  return (
    <div ref={rootRef} className={`pn-search${focused ? ' is-focused' : ''}${showResults ? ' is-open' : ''}${className ? ' ' + className : ''}`} data-tone="sky">
      <div ref={barRef} className="pn-search-bar">
        <canvas ref={canvasRef} className="pn-search-fx" aria-hidden="true" />
        <span ref={iconRef} className="pn-search-icon" aria-hidden="true">
          <SearchIcon size={17} strokeWidth={2.2} />
        </span>
        <input
          ref={inputRef}
          className="pn-search-input"
          type="text"
          role="combobox"
          aria-expanded={showResults}
          aria-autocomplete="list"
          spellCheck={false}
          value={val}
          placeholder={placeholder}
          onChange={onInputChange}
          onKeyDown={onKeyDown}
          onFocus={() => {
            setFocused(true);
            const cv = canvasRef.current;
            const bar = barRef.current;
            if (cv && bar) {
              const cr = cv.getBoundingClientRect();
              const br = bar.getBoundingClientRect();
              const cx = br.left - cr.left + br.width / 2;
              const cy = br.top - cr.top + br.height / 2;
              st.rings.push({ x: cx, y: cy, life: 0, max: 0.62, maxR: Math.max(br.width, br.height) * 0.55 + 10, color: CORE });
              emitBurst(st.ps, {
                x: cx,
                y: cy,
                count: 22,
                color: CORE,
                alt: ALT,
                speed: [40, 170],
                size: [0.7, 1.8],
                life: [0.3, 0.55],
                prism: 0.75,
                drag: 2.6,
              });
            }
          }}
          onBlur={() => {
            // pointerdown on result buttons keeps focus handled by pickItem; delay slightly
            window.setTimeout(() => {
              if (document.activeElement !== inputRef.current) setFocused(false);
            }, 0);
          }}
        />
        {val.length > 0 && (
          <button
            type="button"
            className="pn-search-clear"
            aria-label="清除搜索"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              commitValue('');
              inputRef.current?.focus();
              emitBurst(st.ps, {
                x: (barRef.current?.getBoundingClientRect().left ?? 0) - (canvasRef.current?.getBoundingClientRect().left ?? 0) + 80,
                y: artY(canvasRef.current),
                count: 14,
                color: CORE,
                alt: ALT,
                speed: [30, 130],
                size: [0.7, 1.6],
                life: [0.25, 0.45],
                prism: 0.6,
              });
            }}
          >
            <X size={14} strokeWidth={2.4} />
          </button>
        )}
        <span className="pn-search-edge" aria-hidden="true" />
      </div>
      {showResults && (
        <div ref={panelRef} className="pn-float pn-search-results" role="listbox" tabIndex={-1}>
          <span className="pn-float-glass" aria-hidden="true" />
          {filtered.length === 0 ? (
            <div className="pn-search-empty">没有匹配结果</div>
          ) : (
            filtered.map((it, i) => (
              <button
                key={it.value}
                type="button"
                role="option"
                aria-selected={i === activeIdx}
                className={`pn-sr-item${i === activeIdx ? ' is-active' : ''}`}
                onPointerEnter={() => setActiveIdx(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => pickItem(it, e)}
              >
                <span className="pn-sr-icon" aria-hidden="true">
                  <SearchIcon size={13} strokeWidth={2.2} />
                </span>
                <span className="pn-sr-label">{it.label}</span>
                {it.category && <span className="pn-sr-cat">{it.category}</span>}
                <span className="pn-sr-enter" aria-hidden="true">
                  <CornerDownLeft size={12} strokeWidth={2.2} />
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function artY(cv: HTMLCanvasElement | null): number {
  const bar = cv?.parentElement;
  if (!cv || !bar) return 0;
  const cr = cv.getBoundingClientRect();
  const br = bar.getBoundingClientRect();
  return br.top - cr.top + br.height / 2;
}