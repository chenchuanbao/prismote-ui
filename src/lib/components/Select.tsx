import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useFloatingPanel } from '../hooks/useFloatingPanel';

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
}

export interface ParticleSelectProps {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  label?: string;
  placeholder?: string;
  onChange?: (value: string) => void;
  className?: string;
}

const CORE = '#3ee6ff';
const ALT = '#8b7bff';

export function Select({
  options,
  value,
  defaultValue,
  label,
  placeholder = '请选择…',
  onChange,
  className = '',
}: ParticleSelectProps) {
  const [open, setOpen] = useState(false);
  const [internal, setInternal] = useState(defaultValue ?? '');
  const curVal = value !== undefined ? value : internal;
  const current = options.find((o) => o.value === curVal);
  const [activeIdx, setActiveIdx] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const fx = useFloatingPanel(panelRef, () => ({
    canvasClass: 'pn-select-canvas',
    tone: CORE,
    alt: ALT,
    anchor: triggerRef.current,
    maxPoints: 1050,
    ambient: true,
  }));

  useLayoutEffect(() => {
    if (open) {
      setActiveIdx(Math.max(0, options.findIndex((o) => o.value === curVal)));
      fx.open();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        fx.close({ origin: { x: (e as PointerEvent).clientX, y: (e as PointerEvent).clientY } });
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const r = triggerRef.current?.getBoundingClientRect();
        fx.close({ origin: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined, tone: CORE, alt: ALT });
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

  const pickOption = (o: SelectOption, e?: React.MouseEvent) => {
    if (value === undefined) setInternal(o.value);
    onChange?.(o.value);
    const origin = e ? { x: e.clientX, y: e.clientY } : undefined;
    fx.close({ origin, tone: '#36f2c2', alt: '#3ee6ff' });
    setOpen(false);
  };

  const onTriggerKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(options.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault();
      pickOption(options[activeIdx]);
    }
  };

  return (
    <div ref={rootRef} className={`pn-select${open ? ' is-open' : ''}${className ? ' ' + className : ''}`} data-tone="sky">
      {label && <span className="pn-select-label">{label}</span>}
      <button
        ref={triggerRef}
        type="button"
        className="pn-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onTriggerKey}
      >
        <span className={`pn-select-value${current ? '' : ' is-placeholder'}`}>
          {current ? current.label : placeholder}
        </span>
        <span className="pn-select-chevron" aria-hidden="true">
          <ChevronDown size={16} strokeWidth={2.2} />
        </span>
        <span className="pn-select-edge" aria-hidden="true" />
      </button>
      {open && (
        <div ref={panelRef} className="pn-float pn-select-panel" role="listbox" tabIndex={-1}>
          <span className="pn-float-glass" aria-hidden="true" />
          {options.map((o, i) => {
            const sel = o.value === curVal;
            return (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={sel}
                className={`pn-select-option${sel ? ' is-selected' : ''}${i === activeIdx ? ' is-active' : ''}`}
                onPointerEnter={() => setActiveIdx(i)}
                onClick={(e) => pickOption(o, e)}
              >
                <span className="pn-select-opt-copy">
                  <span className="pn-select-opt-label">{o.label}</span>
                  {o.hint && <span className="pn-select-opt-hint">{o.hint}</span>}
                </span>
                {sel && (
                  <span className="pn-select-opt-check" aria-hidden="true">
                    <Check size={14} strokeWidth={2.8} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}