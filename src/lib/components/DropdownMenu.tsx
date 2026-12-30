import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useFloatingPanel } from '../hooks/useFloatingPanel';

export interface DropdownItem {
  id?: string;
  label?: string;
  divider?: boolean;
  danger?: boolean;
  shortcut?: string;
}

export interface ParticleDropdownProps {
  triggerLabel: React.ReactNode;
  items: DropdownItem[];
  onSelect?: (item: DropdownItem, e: React.MouseEvent) => void;
  className?: string;
  align?: 'left' | 'right';
}

const CORE = '#3ee6ff';
const ALT = '#8b7bff';

export function DropdownMenu({ triggerLabel, items, onSelect, className = '', align = 'left' }: ParticleDropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const fx = useFloatingPanel(panelRef, () => ({
    canvasClass: 'pn-dd-canvas',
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

  const pick = (it: DropdownItem, e: React.MouseEvent) => {
    if (it.divider) return;
    onSelect?.(it, e);
    const origin = { x: e.clientX, y: e.clientY };
    fx.close(
      it.danger
        ? { origin, tone: '#ff4d6d', alt: '#ff7aa8', burst: 86, duration: 900 }
        : { origin, tone: '#36f2c2', alt: CORE, burst: 64 },
    );
    setOpen(false);
  };

  return (
    <div ref={rootRef} className={`pn-dd${open ? ' is-open' : ''}${className ? ' ' + className : ''}`} data-tone="sky">
      <button
        ref={triggerRef}
        type="button"
        className="pn-dd-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span>{triggerLabel}</span>
        <ChevronDown size={15} strokeWidth={2.2} className="pn-dd-chevron" aria-hidden="true" />
        <span className="pn-dd-edge" aria-hidden="true" />
      </button>
      {open && (
        <div ref={panelRef} className={`pn-float pn-dd-panel is-${align}`} role="menu" tabIndex={-1}>
          <span className="pn-float-glass" aria-hidden="true" />
          {items.map((it, i) =>
            it.divider ? (
              <div key={`div-${i}`} className="pn-dd-divider" role="separator" />
            ) : (
              <button
                key={it.id || it.label || i}
                type="button"
                role="menuitem"
                className={`pn-dd-item${it.danger ? ' is-danger' : ''}`}
                onClick={(e) => pick(it, e)}
              >
                <span className="pn-dd-item-label">{it.label}</span>
                {it.shortcut && <span className="pn-dd-item-shortcut">{it.shortcut}</span>}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}