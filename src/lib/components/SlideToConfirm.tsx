import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ArrowRight, Check, LoaderCircle } from 'lucide-react';
import {
  FxRuntime,
  Particle,
  TAU,
  clamp,
  drawGlow,
  drawParticles,
  emitBurst,
  getSprite,
  rnd,
  roundRectPerimeter,
  spawn,
  stepParticles,
} from '../core/engine';
import { useFx } from '../hooks/useFx';

export interface ParticleSlideToConfirmProps {
  label?: string;
  pendingLabel?: string;
  confirmedLabel?: string;
  onConfirm?: () => Promise<unknown> | unknown;
  onConfirmed?: () => void;
  className?: string;
}

export interface ParticleSlideToConfirmHandle {
  reset: () => void;
}

type Phase = 'idle' | 'pending' | 'confirmed';

const CORE = '#3ee6ff';
const ALT = '#8b7bff';
const EMERALD = '#36f2c2';
const INSET = 4;

export const SlideToConfirm = forwardRef<ParticleSlideToConfirmHandle, ParticleSlideToConfirmProps>(
  function SlideToConfirm(
    { label = '向右滑动确认', pendingLabel = '处理中…', confirmedLabel = '已完成', onConfirm, onConfirmed, className = '' },
    ref,
  ) {
    const [offset, setOffsetState] = useState(0);
    const [phase, setPhase] = useState<Phase>('idle');
    const [dragging, setDragging] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const thumbRef = useRef<HTMLButtonElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const offsetRef = useRef(0);
    const runId = useRef(0);
    const drag = useRef({ startX: 0, startOffset: 0, lastX: 0, lastT: 0, active: false });
    const timers = useRef<number[]>([]);
    const st = useRef({
      phase: 'idle' as Phase,
      ps: [] as Particle[],
      emitAcc: 0,
      thumbVx: 0,
    }).current;
    st.phase = phase;

    const setOffset = (v: number) => {
      offsetRef.current = v;
      setOffsetState(v);
    };

    const measureMax = () => {
      const tr = trackRef.current;
      const th = thumbRef.current;
      if (!tr || !th) return 260;
      return Math.max(1, tr.clientWidth - th.offsetWidth - INSET * 2);
    };

    const clearTimers = () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
    };

    const reset = () => {
      runId.current += 1;
      clearTimers();
      drag.current.active = false;
      st.thumbVx = 0;
      setPhase('idle');
      setDragging(false);
      setOffset(0);
    };

    useEffect(
      () => () => {
        runId.current += 1;
        clearTimers();
      },
      [],
    );

    useImperativeHandle(ref, () => ({ reset }));

    const burstAtThumb = (
      count: number,
      color: string,
      alt: string,
      speed: [number, number],
      size: [number, number],
      life: [number, number],
      gravity: number,
    ) => {
      const cv = canvasRef.current;
      const th = thumbRef.current;
      if (!cv || !th) return;
      const cr = cv.getBoundingClientRect();
      const hr = th.getBoundingClientRect();
      const x = clamp(hr.left - cr.left + hr.width / 2, 8, Math.max(8, cr.width - 8));
      const y = clamp(hr.top - cr.top + hr.height / 2, 8, Math.max(8, cr.height - 8));
      emitBurst(st.ps, { x, y, count, color, alt, speed, size, life, prism: 0.85, gravity });
    };

    const finish = async () => {
      const token = ++runId.current;
      clearTimers();
      drag.current.active = false;
      st.thumbVx = 0;
      setOffset(measureMax());
      setPhase('pending');
      setDragging(false);
      burstAtThumb(56, CORE, ALT, [60, 260], [0.85, 2], [0.35, 0.72], 110);
      try {
        await (onConfirm ? onConfirm() : undefined);
        if (token !== runId.current) return;
        setPhase('confirmed');
        burstAtThumb(110, EMERALD, '#d8fff5', [80, 330], [0.9, 2.2], [0.45, 0.9], 34);
        burstAtThumb(28, CORE, '#a7ffdf', [30, 140], [1, 1.8], [0.5, 0.9], 0);
        onConfirmed?.();
        timers.current.push(
          window.setTimeout(() => {
            if (token !== runId.current) return;
            setPhase('idle');
            setOffset(0);
          }, 1150),
        );
      } catch {
        if (token !== runId.current) return;
        setPhase('idle');
        setOffset(0);
      }
    };

    const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
      if (phase !== 'idle') return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = {
        startX: e.clientX,
        startOffset: offsetRef.current,
        lastX: e.clientX,
        lastT: performance.now(),
        active: true,
      };
      setDragging(true);
    };

    const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!drag.current.active || phase !== 'idle') return;
      const max = measureMax();
      const next = clamp(drag.current.startOffset + (e.clientX - drag.current.startX), 0, max);
      const now = performance.now();
      const dt = Math.max(1, now - drag.current.lastT);
      st.thumbVx = ((e.clientX - drag.current.lastX) / dt) * 1000;
      drag.current.lastX = e.clientX;
      drag.current.lastT = now;
      setOffset(next);
    };

    const settleBack = () => {
      const cv = canvasRef.current;
      const th = thumbRef.current;
      if (cv && th) {
        const cr = cv.getBoundingClientRect();
        const hr = th.getBoundingClientRect();
        emitBurst(st.ps, {
          x: clamp(hr.left - cr.left + hr.width / 2, 8, Math.max(8, cr.width - 8)),
          y: clamp(hr.top - cr.top + hr.height / 2, 8, Math.max(8, cr.height - 8)),
          count: 12,
          color: CORE,
          alt: ALT,
          speed: [20, 90],
          size: [0.65, 1.4],
          life: [0.22, 0.42],
          prism: 0.45,
          drag: 2.6,
        });
      }
      setOffset(0);
    };

    const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!drag.current.active) return;
      drag.current.active = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        /* noop */
      }
      setDragging(false);
      const max = measureMax();
      if (offsetRef.current / max >= 0.88) {
        finish();
      } else {
        settleBack();
      }
    };

    const onPointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!drag.current.active) return;
      drag.current.active = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        /* noop */
      }
      setDragging(false);
      settleBack();
    };

    useFx(canvasRef, (rt: FxRuntime, dt: number, t: number) => {
      const ctx = rt.ctx;
      rt.fade(0.34);
      const tr = trackRef.current;
      const th = thumbRef.current;
      if (!tr || !th) return;
      const trR = tr.getBoundingClientRect();
      const hR = th.getBoundingClientRect();
      const x0 = 0;
      const y0 = 0;
      const tw = trR.width;
      const thh = trR.height;
      const cy = thh / 2;
      const thumbX = hR.left - trR.left + hR.width / 2;
      const thumbY = hR.top - trR.top + hR.height / 2;
      const max = Math.max(1, tw - hR.width - INSET * 2);
      const progress = clamp(offsetRef.current / max, 0, 1);
      const active = phase !== 'idle';

      // Ambient energy streak running along the centre line of the pill.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const streamCount = 26;
      for (let i = 0; i < streamCount; i++) {
        const u = ((t * (phase === 'pending' ? 0.56 : 0.28) + i / streamCount) % 1 + 1) % 1;
        const x = x0 + 30 + u * Math.max(1, tw - 60);
        const wob = Math.sin(u * 9 + t * 1.8 + i * 0.7) * 2.2;
        const y = cy + wob;
        const inside = u <= progress + 0.015;
        const twk = 0.45 + 0.55 * Math.abs(Math.sin(t * 2 + i * 1.1));
        const col = active ? EMERALD : i % 4 === 0 ? ALT : CORE;
        const spr = getSprite(col, i % 7 === 0 ? 'star' : 'orb');
        const sz = (i % 7 === 0 ? 2.6 : 1.6) * (inside ? 1 : 0.78);
        ctx.globalAlpha = clamp((inside ? 0.52 : 0.16) * twk, 0, 1);
        ctx.drawImage(spr, x - sz, y - sz, sz * 2, sz * 2);
      }
      ctx.restore();

      // Pending: sparse satellites glide along the pill's own rounded-rectangle rim.
      if (phase === 'pending') {
        const per = roundRectPerimeter(tw - 6, thh - 6, (thh - 6) / 2, 4);
        if (per.length) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 16; i++) {
            const u = ((t * 42 + i * 23.3) % per.length + per.length) % per.length;
            const pt = per[Math.floor(u) % per.length];
            const spr = getSprite(i % 4 === 0 ? '#eafffb' : EMERALD, i % 5 === 0 ? 'star' : 'orb');
            const s = i % 5 === 0 ? 3 : 1.8;
            ctx.globalAlpha = 0.45 + 0.25 * Math.sin(t * 4.4 + i);
            ctx.drawImage(spr, x0 + 3 + pt.x - s, y0 + 3 + pt.y - s, s * 2, s * 2);
          }
          ctx.restore();
        }
        drawGlow(ctx, thumbX, thumbY, 40, EMERALD, 0.22 + 0.05 * Math.sin(t * 5));
      } else if (phase === 'confirmed') {
        drawGlow(ctx, thumbX, thumbY, 44, EMERALD, 0.26 + 0.07 * Math.sin(t * 5));
      }

      // Drag trail: fine sparks peeling off the trailing edge of the thumb.
      if (drag.current.active && phase === 'idle') {
        st.emitAcc += dt;
        if (st.emitAcc > 0.03) {
          st.emitAcc = 0;
          const pull = clamp(st.thumbVx * 0.09, -120, 120);
          for (let i = 0; i < 2; i++) {
            const a = Math.random() * TAU;
            const spd = rnd(14, 78);
            spawn(st.ps, {
              x: thumbX - rnd(2, 16),
              y: thumbY + rnd(-11, 11),
              vx: Math.cos(a) * spd - pull,
              vy: Math.sin(a) * spd * 0.55 - rnd(0, 18),
              max: rnd(0.28, 0.52),
              size: rnd(0.7, 1.55),
              color: i === 0 ? CORE : ALT,
              kind: Math.random() < 0.22 ? 'star' : 'orb',
              drag: 2.6,
              flow: 18,
              prism: Math.random() < 0.45 ? 0.7 : 0,
              fadeIn: 0.04,
              fadeOut: 0.6,
              trail: 0.028,
            });
          }
        }
      }

      stepParticles(st.ps, dt, t);
      drawParticles(ctx, st.ps, t);
    });

    const maxForFill = (() => {
      if (trackRef.current && thumbRef.current) {
        return Math.max(1, trackRef.current.clientWidth - thumbRef.current.offsetWidth - INSET * 2);
      }
      return 260;
    })();
    const progressPct = phase === 'pending' || phase === 'confirmed' ? 100 : (offset / maxForFill) * 100;
    const shownLabel = phase === 'pending' ? pendingLabel : phase === 'confirmed' ? confirmedLabel : label;
    const textClass =
      phase === 'idle'
        ? dragging
          ? ' is-dim'
          : ''
        : phase === 'pending'
          ? ' is-pending'
          : ' is-confirmed';

    return (
      <div
        ref={rootRef}
        className={`pn-slide is-${phase}${dragging ? ' is-dragging' : ''}${className ? ' ' + className : ''}`}
        data-tone={phase === 'idle' ? 'sky' : 'emerald'}
      >
        <div ref={trackRef} className="pn-slide-track">
          <span className="pn-slide-fill" style={{ width: `${clamp(progressPct, 0, 100)}%` }} aria-hidden="true" />
          <canvas ref={canvasRef} className="pn-slide-fx" aria-hidden="true" />
          <span className={`pn-slide-text${textClass}`}>{shownLabel}</span>
          <button
            ref={thumbRef}
            type="button"
            className="pn-slide-thumb"
            aria-label={label}
            disabled={phase !== 'idle'}
            style={{ transform: `translateX(${offset}px)` }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
          >
            {phase === 'pending' ? (
              <LoaderCircle size={18} strokeWidth={2.4} className="pn-spin" />
            ) : phase === 'confirmed' ? (
              <Check size={19} strokeWidth={2.8} />
            ) : (
              <ArrowRight size={19} strokeWidth={2.6} />
            )}
          </button>
        </div>
      </div>
    );
  },
);
