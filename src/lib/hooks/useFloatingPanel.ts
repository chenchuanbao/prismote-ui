import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { FloatHandle, FloatInOptions, FloatOutOptions, floatIn, floatOut } from '../core/float';

/**
 * Small controller that ties a DOM panel to the floatIn / floatOut particle choreography.
 * `open()` must be called after the panel has been rendered (e.g. in useLayoutEffect).
 */
export function useFloatingPanel(panelRef: RefObject<HTMLElement | null>, getOptions: () => FloatInOptions) {
  const handle = useRef<FloatHandle | null>(null);
  const optsRef = useRef(getOptions);
  optsRef.current = getOptions;

  const open = useCallback(() => {
    const el = panelRef.current;
    if (!el) return;
    handle.current?.stop();
    const opts = optsRef.current();
    handle.current = floatIn(el, opts);
  }, [panelRef]);

  const close = useCallback(
    (extra?: FloatOutOptions) => {
      handle.current?.stop();
      handle.current = null;
      const el = panelRef.current;
      const base = optsRef.current();
      const merged: FloatOutOptions = {
        canvasClass: base.canvasClass,
        tone: base.tone,
        alt: base.alt,
        ...extra,
      };
      floatOut(el, merged);
    },
    [panelRef],
  );

  useEffect(() => {
    return () => {
      handle.current?.stop();
      handle.current = null;
    };
  }, []);

  return { open, close };
}