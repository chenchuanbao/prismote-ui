import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Info, LoaderCircle, Sparkles, X, XCircle } from 'lucide-react';
import { FloatHandle, floatIn, floatOut } from '../core/float';

export type ToastTone = 'info' | 'success' | 'warning' | 'error' | 'loading' | 'chrome';
export type ToastPosition = 'top-right' | 'top-left' | 'top-center' | 'bottom-right' | 'bottom-left' | 'bottom-center';

export interface ToastAction {
  label: string;
  onClick?: () => void;
}

export interface ToastOptions {
  id?: string;
  tone?: ToastTone;
  title?: React.ReactNode;
  message?: React.ReactNode;
  action?: ToastAction;
  duration?: number;
  position?: ToastPosition;
  closable?: boolean;
}

export interface ToastRecord {
  id: string;
  rev: number;
  tone: ToastTone;
  title: React.ReactNode;
  message?: React.ReactNode;
  action?: ToastAction;
  duration: number;
  position: ToastPosition;
  closable: boolean;
  phase: 'enter' | 'visible' | 'leave';
  origin?: { x: number; y: number };
}

export interface ToastContainerProps {
  className?: string;
}

/* -------------------------------------------------------------------------- */
/* Store                                                                      */
/* -------------------------------------------------------------------------- */

let records: ToastRecord[] = [];
let seq = 0;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((fn) => fn());
}
function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function getSnapshot(): ToastRecord[] {
  return records;
}

export function toast(input: ToastOptions | string): string {
  const opts: ToastOptions = typeof input === 'string' ? { title: input } : input;
  const id = opts.id || `pn-toast-${++seq}`;
  const existing = records.find((r) => r.id === id);
  const rec: ToastRecord = {
    id,
    rev: (existing?.rev ?? 0) + 1,
    tone: opts.tone || 'info',
    title: opts.title ?? '',
    message: opts.message,
    action: opts.action,
    duration: opts.duration ?? 4200,
    position: opts.position || 'top-right',
    closable: opts.closable !== false,
    phase: 'enter',
  };
  records = [rec, ...records.filter((r) => r.id !== id)];
  emit();
  return id;
}

export function updateToast(id: string, patch: Partial<ToastOptions>): void {
  records = records.map((r) =>
    r.id === id
      ? {
          ...r,
          ...patch,
          rev: r.rev + 1,
          title: patch.title ?? r.title,
          phase: 'enter',
          origin: undefined,
        }
      : r,
  );
  emit();
}

export function dismissToast(id: string, origin?: { x: number; y: number }): void {
  const rec = records.find((r) => r.id === id);
  if (!rec || rec.phase === 'leave') return;
  records = records.map((r) => (r.id === id ? { ...r, phase: 'leave', origin } : r));
  emit();
  window.setTimeout(() => {
    records = records.filter((r) => r.id !== id);
    emit();
  }, 760);
}

/* -------------------------------------------------------------------------- */
/* Tone table                                                                 */
/* -------------------------------------------------------------------------- */

const TONE_TABLE: Record<ToastTone, { css: string; core: string; alt: string; icon: React.ReactNode }> = {
  info: { css: 'sky', core: '#3ee6ff', alt: '#8b7bff', icon: <Info size={16} strokeWidth={2.2} /> },
  success: { css: 'emerald', core: '#36f2c2', alt: '#3ee6ff', icon: <CheckCircle2 size={16} strokeWidth={2.2} /> },
  warning: { css: 'amber', core: '#ffc857', alt: '#ff8a3d', icon: <AlertTriangle size={16} strokeWidth={2.2} /> },
  error: { css: 'rose', core: '#ff4d6d', alt: '#ff7aa8', icon: <XCircle size={16} strokeWidth={2.2} /> },
  loading: { css: 'violet', core: '#b197ff', alt: '#3ee6ff', icon: <LoaderCircle size={16} strokeWidth={2.2} className="pn-spin" /> },
  chrome: { css: 'chrome', core: '#dbe6f5', alt: '#9fb3c8', icon: <Sparkles size={16} strokeWidth={2.1} /> },
};

/* -------------------------------------------------------------------------- */
/* Item                                                                       */
/* -------------------------------------------------------------------------- */

function defaultOrigin(position: ToastPosition, rect: DOMRect): { x: number; y: number } {
  if (position.startsWith('top')) return { x: position === 'top-left' ? rect.left : position === 'top-right' ? rect.right : rect.left + rect.width / 2, y: 0 };
  return { x: position === 'bottom-left' ? rect.left : position === 'bottom-right' ? rect.right : rect.left + rect.width / 2, y: window.innerHeight };
}

function ToastItem({ rec }: { rec: ToastRecord }) {
  const tone = TONE_TABLE[rec.tone] || TONE_TABLE.info;
  const surfaceRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<FloatHandle | null>(null);
  const startedRef = useRef(false);
  const leftRef = useRef(false);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const remainRef = useRef(rec.duration);
  const startAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  // Enter animation
  useLayoutEffect(() => {
    const el = surfaceRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const origin = rec.origin || defaultOrigin(rec.position, rect);
    handleRef.current = floatIn(el, {
      canvasClass: 'pn-toast-canvas',
      tone: tone.core,
      alt: tone.alt,
      origin,
      maxPoints: 560,
      ambient: true,
      onReady: () => setVisible(true),
    });
    return () => {
      handleRef.current?.stop();
      handleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Leave animation
  useEffect(() => {
    if (rec.phase !== 'leave' || leftRef.current) return;
    leftRef.current = true;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    const el = surfaceRef.current;
    handleRef.current?.stop();
    handleRef.current = null;
    if (el) {
      const rect = el.getBoundingClientRect();
      const origin = rec.origin || defaultOrigin(rec.position, rect);
      floatOut(el, {
        canvasClass: 'pn-toast-canvas',
        tone: tone.core,
        alt: tone.alt,
        origin,
        burst: 58,
        duration: 700,
      });
    }
    setVisible(false);
  }, [rec.phase, rec.origin, rec.position, tone.core, tone.alt]);

  // Auto-dismiss timer with pause on hover
  const duration = rec.duration;
  useEffect(() => {
    if (duration <= 0 || rec.phase === 'leave') return;
    const tick = () => {
      startAtRef.current = performance.now();
      timerRef.current = window.setTimeout(() => {
        dismissToast(rec.id);
      }, remainRef.current);
    };
    if (!paused && visible) tick();
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (paused && startAtRef.current) remainRef.current = Math.max(200, remainRef.current - (performance.now() - startAtRef.current));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, visible, duration, rec.phase, rec.id]);

  return (
    <div className={`pn-toast-slot is-pos-${rec.position}${visible ? ' is-visible' : ''}${rec.phase === 'leave' ? ' is-leaving' : ''}`}>
      <div
        ref={surfaceRef}
        className={`pn-float pn-toast pn-toast-${rec.tone}${paused ? ' is-paused' : ''}`}
        data-tone={tone.css}
        role="status"
        aria-live="polite"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <span className="pn-float-glass" aria-hidden="true" />
        <span className="pn-toast-icon" aria-hidden="true">
          {tone.icon}
        </span>
        <div className="pn-toast-body">
          <div className="pn-toast-title">{rec.title}</div>
          {rec.message && <div className="pn-toast-message">{rec.message}</div>}
        </div>
        {rec.action && (
          <button
            type="button"
            className="pn-toast-action"
            onClick={() => {
              rec.action?.onClick?.();
              dismissToast(rec.id);
            }}
          >
            {rec.action.label}
          </button>
        )}
        {rec.closable && (
          <button
            type="button"
            className="pn-toast-close"
            aria-label="关闭通知"
            onClick={(e) => dismissToast(rec.id, { x: e.clientX, y: e.clientY })}
          >
            <X size={14} strokeWidth={2.3} />
          </button>
        )}
        {duration > 0 && (
          <span className="pn-toast-progress" aria-hidden="true">
            <i style={{ animationDuration: `${duration}ms` }} />
          </span>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Container                                                                  */
/* -------------------------------------------------------------------------- */

const POSITIONS: ToastPosition[] = [
  'top-left',
  'top-center',
  'top-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
];

export function ToastContainer({ className = '' }: ToastContainerProps) {
  const list = useSyncExternalStore(subscribe, getSnapshot, () => records as ToastRecord[]);
  return createPortal(
    <div className={`pn-toast-container${className ? ' ' + className : ''}`}>
      {POSITIONS.map((pos) => {
        const group = list.filter((r) => r.position === pos);
        return (
          <div key={pos} className={`pn-toast-viewport is-pos-${pos}`}>
            <div className="pn-toast-stack">
              {group.map((r) => (
                <ToastItem key={`${r.id}-${r.rev}`} rec={r} />
              ))}
            </div>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}