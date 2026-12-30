import React, { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { Inbox, Trash2, X } from 'lucide-react';
import {
  FxRuntime,
  Particle,
  TAU,
  clamp,
  createViewportCanvas,
  disposeViewportCanvas,
  drawGlow,
  drawParticles,
  drawShockwave,
  easeInOutCubic,
  easeOutCubic,
  emitBurst,
  getSprite,
  lerp,
  rnd,
  setPathVelocity,
  spawn,
  stepParticles,
} from '../core/engine';
import { sampleElement } from '../core/sampler';
import { toneCore, toneOf } from '../core/tones';
import { useFloatingPanel } from '../hooks/useFloatingPanel';

export interface DockItem {
  id: string;
  title: React.ReactNode;
  meta?: string;
  status?: string;
  tone?: string;
}

export interface AbsorbOptions {
  tone?: string;
  duration?: number;
  hideSource?: boolean;
  restoreSourceDelay?: number;
}

export interface DockHandle {
  absorb: (sourceEl: HTMLElement | null, item?: Partial<DockItem>, opts?: AbsorbOptions) => Promise<void>;
  openPanel: () => void;
  closePanel: () => void;
  clearAllItems: () => void;
}

export interface ParticleDockProps {
  items?: DockItem[];
  label?: string;
  panelTitle?: string;
  clearLabel?: string;
  emptyText?: string;
  tone?: string;
  placement?: 'bottom' | 'top';
  onItemsChange?: (items: DockItem[]) => void;
  onAbsorbed?: (item: DockItem) => void;
  onRemove?: (item: DockItem) => void;
  onClear?: () => void;
  className?: string;
}

interface AbsorbFly {
  p: Particle;
  sx: number;
  sy: number;
  cx1: number;
  cy1: number;
  cx2: number;
  cy2: number;
  tx: number;
  ty: number;
  delay: number;
  dur: number;
  lx: number;
  ly: number;
  size0: number;
}

export const Dock = forwardRef<DockHandle, ParticleDockProps>(function Dock(
  {
    items: controlledItems,
    label = '任务中心',
    panelTitle = '任务队列',
    clearLabel = '清空',
    emptyText = '暂无任务',
    tone = 'sky',
    placement = 'bottom',
    onItemsChange,
    onAbsorbed,
    onRemove,
    onClear,
    className = '',
  },
  ref,
) {
  const [internalItems, setInternalItems] = useState<DockItem[]>([]);
  const items = controlledItems !== undefined ? controlledItems : internalItems;
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const toneDef = toneOf(tone);
  const accent = placement === 'bottom' ? toneDef.core : toneDef.core;
  const alt = toneDef.alt;

  const updateItems = (next: DockItem[]) => {
    if (controlledItems === undefined) setInternalItems(next);
    onItemsChange?.(next);
  };

  const fx = useFloatingPanel(panelRef, () => ({
    canvasClass: 'pn-dock-panel-canvas',
    tone: accent,
    alt,
    anchor: triggerRef.current,
    ambient: true,
    maxPoints: 950,
  }));

  useLayoutEffect(() => {
    if (open) fx.open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useImperativeHandle(ref, () => ({
    openPanel: () => setOpen(true),
    closePanel: () => {
      if (!open) return;
      const r = triggerRef.current?.getBoundingClientRect();
      fx.close({ origin: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined });
      setOpen(false);
    },
    clearAllItems: () => {
      updateItems([]);
      onClear?.();
    },
    absorb: (sourceEl, item, opts) => {
      return new Promise<void>((resolve) => {
        const trigger = triggerRef.current;
        const target0 = trigger?.getBoundingClientRect();
        const target = target0
          ? { x: target0.left + target0.width / 2, y: target0.top + target0.height / 2 }
          : { x: window.innerWidth / 2, y: window.innerHeight - 40 };
        const optTone = opts?.tone ? toneOf(opts.tone) : toneDef;
        const aCore = optTone.core;
        const aAlt = optTone.alt;
        const durationScale = clamp((opts?.duration ?? 1050) / 1050, 0.4, 2);
        const light = document.documentElement.dataset.puiTheme === 'light';

        // sample the source DOM
        let sample = null as ReturnType<typeof sampleElement> | null;
        if (sourceEl) {
          try {
            sample = sampleElement(sourceEl, {
              accent: aCore,
              textColor: light ? '#0f172a' : '#f1f7ff',
              maxPoints: 380,
              textStep: 3,
              latticeSpacing: 17,
            });
          } catch {
            sample = null;
          }
        }

        // hide / dim source
        let restoreTimer: number | null = null;
        if (sourceEl && opts?.hideSource !== false) {
          const prevTransition = sourceEl.style.transition;
          const prevOpacity = sourceEl.style.opacity;
          sourceEl.style.transition = 'opacity .4s ease';
          sourceEl.style.opacity = '0.14';
          restoreTimer = window.setTimeout(
            () => {
              sourceEl.style.opacity = prevOpacity || '1';
              window.setTimeout(() => {
                sourceEl.style.transition = prevTransition;
              }, 420);
            },
            Math.max(360, (opts?.restoreSourceDelay ?? 520) * durationScale),
          );
        }

        const rt = createViewportCanvas('pn-dock-overlay-canvas', 2147482500);
        const ps: Particle[] = [];
        const flies: AbsorbFly[] = [];
        const srcBox = sample?.box;

        if (sample && sample.points.length) {
          for (let i = 0; i < sample.points.length; i++) {
            const sp = sample.points[i];
            const dx = target.x - sp.x;
            const dy = target.y - sp.y;
            const dist = Math.hypot(dx, dy) || 1;
            const nx = -dy / dist;
            const ny = dx / dist;
            // sweep arc: control points lift particles along a wide curve before diving into the dock
            const bow = Math.sign(ny || 1) * rnd(50, 210) * (placement === 'bottom' ? -1 : 1);
            const c1x = sp.x + nx * bow + dx * 0.18;
            const c1y = sp.y + ny * bow + dy * 0.18 + (placement === 'bottom' ? -rnd(20, 90) : rnd(20, 90));
            const c2x = target.x + nx * rnd(-90, 90) - dx * 0.12;
            const c2y = target.y + ny * rnd(-60, 60) - dy * 0.1 + (placement === 'bottom' ? -rnd(20, 70) : rnd(20, 70));
            const p = spawn([], {
              x: sp.x,
              y: sp.y,
              max: 1,
              life: 0.5,
              fadeIn: 0,
              fadeOut: 0,
              size: sp.layer === 'text' ? rnd(0.7, 1.25) : rnd(0.9, 1.8),
              color: sp.layer === 'text' ? (sp.r < 0.1 ? '#ffffff' : sp.r < 0.4 ? aAlt : aCore) : sp.r < 0.16 ? aAlt : sp.c,
              kind: Math.random() < 0.24 ? 'star' : sp.layer === 'lattice' ? 'dust' : 'orb',
              prism: Math.random() < 0.28 ? rnd(0.35, 0.85) : 0,
              trail: 0.036,
              alpha: 0,
            });
            flies.push({
              p,
              sx: sp.x,
              sy: sp.y,
              cx1: c1x,
              cy1: c1y,
              cx2: c2x,
              cy2: c2y,
              tx: target.x + rnd(-4, 4),
              ty: target.y + rnd(-4, 4),
              delay: (i / sample.points.length) * 190 + rnd(0, 90),
              dur: rnd(680, 960) * durationScale,
              lx: sp.x,
              ly: sp.y,
              size0: p.size,
            });
          }
        } else if (sourceEl && srcBox) {
          // fallback: perimeter points even if sampling failed
          for (let i = 0; i < 40; i++) {
            const a = (i / 40) * TAU;
            const sx = srcBox.x + srcBox.w / 2 + Math.cos(a) * srcBox.w * 0.5;
            const sy = srcBox.y + srcBox.h / 2 + Math.sin(a) * srcBox.h * 0.5;
            const p = spawn([], { x: sx, y: sy, max: 1, life: 0.5, fadeIn: 0, fadeOut: 0, size: rnd(1, 2.2), color: aCore, kind: 'orb', prism: 0.7, trail: 0.036, alpha: 0 });
            flies.push({ p, sx, sy, cx1: sx, cy1: sy - 60, cx2: target.x, cy2: target.y - 60, tx: target.x, ty: target.y, delay: i * 4, dur: 760 * durationScale, lx: sx, ly: sy, size0: p.size });
          }
        }

        // burst sparks at source on launch
        if (sample?.box) {
          emitBurst(ps, {
            x: sample.box.x + sample.box.w / 2,
            y: sample.box.y + sample.box.h / 2,
            count: 26,
            color: aCore,
            alt: aAlt,
            speed: [40, 200],
            size: [0.7, 1.6],
            life: [0.35, 0.7],
            prism: 0.8,
            drag: 2.4,
          });
        }

        const maxFinish = flies.reduce((m, f) => Math.max(m, f.delay + f.dur), 0) || 620;
        let elapsed = 0;
        let arrived = false;
        let stopAt = maxFinish + 420;
        let ring = { life: 0, max: 0.6, r: 4, maxR: 130 };

        const addItemNow = () => {
          arrived = true;
          const fallbackTitle = (sourceEl?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 20) || '已吸收节点';
          const rec: DockItem = {
            id: item?.id || `dock-${Date.now()}`,
            title: item?.title ?? fallbackTitle,
            meta: item?.meta ?? '来自 DOM 采样流',
            status: item?.status ?? '待处理',
            tone: item?.tone ?? tone,
          };
          const next = [rec, ...itemsRef.current];
          updateItems(next);
          onAbsorbed?.(rec);
          if (!open) setOpen(true);
          // arrival burst from the trigger
          emitBurst(ps, {
            x: target.x,
            y: target.y,
            count: 48,
            color: aCore,
            alt: aAlt,
            speed: [90, 380],
            size: [0.8, 1.9],
            life: [0.4, 0.85],
            prism: 0.9,
            drag: 2.2,
          });
          ring = { life: 0, max: 0.65, r: 4, maxR: 150 };
        };

        rt.setFrame((dt, t) => {
          elapsed += dt * 1000;
          rt.fade(0.4);
          const ctx = rt.ctx;

          // guide beam from source to trigger (subtle)
          if (sample?.box && elapsed < maxFinish * 0.9) {
            const bx = sample.box.x + sample.box.w / 2;
            const by = sample.box.y + sample.box.h / 2;
            const k = clamp(elapsed / (maxFinish * 0.9), 0, 1);
            const a = Math.sin(k * Math.PI) * 0.35;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = `rgba(120,230,255,${a})`;
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 9]);
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(lerp(bx, target.x, k), lerp(by, target.y, k));
            ctx.stroke();
            ctx.restore();
          }

          const list: Particle[] = [];
          for (let i = flies.length - 1; i >= 0; i--) {
            const f = flies[i];
            const age = elapsed - f.delay;
            if (age < 0) continue;
            const u = Math.min(1, age / f.dur);
            const e = easeInOutCubic(u);
            const m = 1 - e;
            const nx = m * m * m * f.sx + 3 * m * m * e * f.cx1 + 3 * m * e * e * f.cx2 + e * e * e * f.tx;
            const ny = m * m * m * f.sy + 3 * m * m * e * f.cy1 + 3 * m * e * e * f.cy2 + e * e * e * f.ty;
            const p = f.p;
            setPathVelocity(p, nx, ny, f.lx, f.ly, dt, 190);
            p.x = nx;
            p.y = ny;
            const pull = easeInOutCubic(u);
            p.size = f.size0 * lerp(1.15, 0.55, pull);
            p.alpha = Math.min(1, age / 70) * (u > 0.86 ? (1 - (u - 0.86) / 0.14) * 0.75 : 0.8);
            f.lx = nx;
            f.ly = ny;
            if (u >= 1) {
              flies.splice(i, 1);
              continue;
            }
            list.push(p);
          }

          if (!arrived && elapsed >= maxFinish * 0.78) addItemNow();

          stepParticles(ps, dt, t);
          drawParticles(ctx, list, t);
          drawParticles(ctx, ps, t);

          // trigger glow + pulse ring
          const pulse = 0.26 + 0.14 * Math.sin(t * 4);
          drawGlow(ctx, target.x, target.y, 44, aCore, elapsed < maxFinish ? pulse * 0.7 : pulse * 0.35);
          ring.life += dt;
          if (ring.life < ring.max) {
            const k = ring.life / ring.max;
            drawShockwave(ctx, target.x, target.y, ring.r + easeOutCubic(k) * ring.maxR, aCore, (1 - k) * 0.65, 1.8);
          }

          if (elapsed > stopAt && flies.length === 0) {
            rt.stop();
            disposeViewportCanvas(rt);
            if (restoreTimer) window.clearTimeout(restoreTimer);
            resolve();
          }
        });
        rt.kick();
      });
    },
  }));

  // Esc closes panel
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const r = triggerRef.current?.getBoundingClientRect();
        fx.close({ origin: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined });
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const toggle = () => {
    if (open) {
      const r = triggerRef.current?.getBoundingClientRect();
      fx.close({ origin: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined });
      setOpen(false);
    } else {
      setOpen(true);
    }
  };

  const removeItem = (it: DockItem) => {
    updateItems(items.filter((x) => x.id !== it.id));
    onRemove?.(it);
  };

  const clearAll = () => {
    updateItems([]);
    onClear?.();
  };

  return (
    <div ref={rootRef} className={`pn-dock is-${placement}${open ? ' is-open' : ''}${className ? ' ' + className : ''}`} data-tone={tone}>
      {open && (
        <div className="pn-dock-panel-wrap">
          <div ref={panelRef} className="pn-float pn-dock-panel" role="dialog" aria-label={panelTitle}>
            <span className="pn-float-glass" aria-hidden="true" />
            <div className="pn-dock-panel-head">
              <span className="pn-dock-panel-title">
                {panelTitle}
                <span className="pn-dock-count">{items.length}</span>
              </span>
              <button type="button" className="pn-dock-clear" disabled={items.length === 0} onClick={clearAll}>
                <Trash2 size={12} strokeWidth={2.2} aria-hidden="true" />
                {clearLabel}
              </button>
            </div>
            <div className="pn-dock-list">
              {items.length === 0 ? (
                <div className="pn-dock-empty">{emptyText}</div>
              ) : (
                items.map((it) => (
                  <div key={it.id} className="pn-dock-item" data-tone={it.tone || tone}>
                    <span className="pn-dock-item-core" aria-hidden="true" />
                    <div className="pn-dock-item-copy">
                      <div className="pn-dock-item-title">{it.title}</div>
                      {it.meta && <div className="pn-dock-item-meta">{it.meta}</div>}
                    </div>
                    {it.status && <span className="pn-dock-item-status">{it.status}</span>}
                    <button type="button" className="pn-dock-item-x" aria-label="移除任务" onClick={() => removeItem(it)}>
                      <X size={12} strokeWidth={2.4} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      <button
        ref={triggerRef}
        type="button"
        className="pn-dock-trigger"
        aria-expanded={open}
        onClick={toggle}
      >
        <span className="pn-dock-trigger-icon" aria-hidden="true">
          <Inbox size={16} strokeWidth={2.2} />
        </span>
        <span className="pn-dock-trigger-label">{label}</span>
        <span className="pn-dock-trigger-count">{items.length}</span>
        <span className="pn-dock-trigger-dot" aria-hidden="true" />
        <span className="pn-dock-trigger-edge" aria-hidden="true" />
      </button>
    </div>
  );
});

void toneCore;