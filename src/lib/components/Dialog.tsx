import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { FloatHandle, floatIn, floatOut } from '../core/float';

export interface ParticleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  kicker?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

const CORE = '#3ee6ff';
const ALT = '#8b7bff';

export function Dialog({ open, onOpenChange, title, kicker, children, footer, className = '' }: ParticleDialogProps) {
  const [mounted, setMounted] = useState(open);
  const panelRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<FloatHandle | null>(null);
  const originRef = useRef<{ x: number; y: number } | null>(null);
  const startedRef = useRef(false);
  const wasOpen = useRef(false);

  // Mount / unmount + dissolve on close
  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    if (wasOpen.current) {
      handleRef.current?.stop();
      handleRef.current = null;
      startedRef.current = false;
      const el = panelRef.current;
      if (el) {
        let origin = originRef.current;
        if (!origin) {
          const r = el.getBoundingClientRect();
          origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        }
        floatOut(el, {
          canvasClass: 'pn-dialog-canvas',
          tone: CORE,
          alt: ALT,
          origin,
          burst: 72,
          duration: 820,
        });
      }
      setMounted(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Start the materialise animation right after the portal renders
  useLayoutEffect(() => {
    if (open && mounted && panelRef.current && !startedRef.current) {
      startedRef.current = true;
      const el = panelRef.current;
      const r = el.getBoundingClientRect();
      const origin = { x: r.left + r.width / 2, y: r.top + r.height * 0.55 };
      originRef.current = null;
      handleRef.current = floatIn(el, {
        canvasClass: 'pn-dialog-canvas',
        tone: CORE,
        alt: ALT,
        origin,
        maxPoints: 1150,
        ambient: true,
      });
    }
    if (open) wasOpen.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mounted]);

  // Esc to close + scroll lock while open
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const r = panelRef.current?.getBoundingClientRect();
        if (r) originRef.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        onOpenChange(false);
      }
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    return () => {
      handleRef.current?.stop();
      handleRef.current = null;
    };
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div className="pn-dialog-root">
      <div
        className="pn-dialog-backdrop"
        onClick={(e) => {
          originRef.current = { x: e.clientX, y: e.clientY };
          onOpenChange(false);
        }}
      />
      <div className="pn-dialog-stage">
        <div
          ref={panelRef}
          className={`pn-float pn-dialog-panel${className ? ' ' + className : ''}`}
          role="dialog"
          aria-modal="true"
          onPointerDown={(e) => {
            originRef.current = { x: e.clientX, y: e.clientY };
          }}
        >
          <span className="pn-float-glass" aria-hidden="true" />
          <button
            type="button"
            className="pn-dialog-close"
            aria-label="关闭对话框"
            onClick={(e) => {
              originRef.current = { x: e.clientX, y: e.clientY };
              onOpenChange(false);
            }}
          >
            <X size={16} strokeWidth={2.2} />
          </button>
          {kicker && <div className="pn-dialog-kicker">{kicker}</div>}
          {title && <h2 className="pn-dialog-title">{title}</h2>}
          <div className="pn-dialog-body">{children}</div>
          {footer && <div className="pn-dialog-footer">{footer}</div>}
          <span className="pn-dialog-shine" aria-hidden="true" />
        </div>
      </div>
    </div>,
    document.body,
  );
}