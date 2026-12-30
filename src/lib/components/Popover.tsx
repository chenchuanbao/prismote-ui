import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useFloatingPanel } from '../hooks/useFloatingPanel';

export type PopoverPlacement = 'top' | 'bottom' | 'left' | 'right';

export interface ParticlePopoverProps {
  triggerLabel?: React.ReactNode;
  trigger?: React.ReactNode;
  title?: React.ReactNode;
  placement?: PopoverPlacement;
  children?: React.ReactNode;
  className?: string;
}

const CORE = '#3ee6ff';
const ALT = '#8b7bff';

export function Popover({
  triggerLabel,
  trigger,
  title,
  placement = 'top',
  children,
  className = '',
}: ParticlePopoverProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const fx = useFloatingPanel(panelRef, () => ({
    canvasClass: 'pn-pop-canvas',
    tone: CORE,
    alt: ALT,
    anchor: triggerRef.current,
    ambient: true,
  }));

  useLayoutEffect(() => {
    if (open) fx.open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        fx.close({ origin: { x: e.clientX, y: e.clientY } });
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const r = triggerRef.current?.getBoundingClientRect();
        fx.close({ origin: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined });
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <div ref={rootRef} className={`pn-pop${open ? ' is-open' : ''}${className ? ' ' + className : ''}`} data-tone="sky">
      {trigger ? (
        <span className="pn-pop-trigger-wrap" onClick={() => setOpen((o) => !o)}>
          {trigger}
        </span>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          className="pn-pop-trigger"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <span>{triggerLabel}</span>
          <ChevronDown size={15} strokeWidth={2.2} className="pn-pop-chevron" aria-hidden="true" />
          <span className="pn-pop-edge" aria-hidden="true" />
        </button>
      )}
      {open && (
        <div className={`pn-pop-pos is-${placement}`}>
          <div ref={panelRef} className="pn-float pn-pop-panel" role="dialog" tabIndex={-1}>
            <span className="pn-float-glass" aria-hidden="true" />
            {title && <div className="pn-pop-title">{title}</div>}
            <div className="pn-pop-body">{children}</div>
            <span className="pn-pop-arrow" aria-hidden="true" />
          </div>
        </div>
      )}
    </div>
  );
}