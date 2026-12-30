import { useEffect, useRef, type RefObject } from 'react';
import { FxRuntime } from '../core/engine';

export interface UseFxOptions {
  /** Element whose size drives the canvas; defaults to canvas.parentElement. */
  resizeTarget?: RefObject<HTMLElement | null>;
  autoStart?: boolean;
  maxDpr?: number;
}

/**
 * Mounts an FxRuntime on a <canvas> ref and keeps the latest frame callback in sync.
 * Returns a ref to the runtime for imperative kick()/stop() calls.
 */
export function useFx(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  frame: (rt: FxRuntime, dt: number, t: number) => void,
  opts: UseFxOptions = {},
): RefObject<FxRuntime | null> {
  const frameRef = useRef(frame);
  frameRef.current = frame;
  const rtRef = useRef<FxRuntime | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const rt = new FxRuntime(cv, { maxDpr: optsRef.current.maxDpr ?? 2 });
    rt.attachResize(optsRef.current.resizeTarget?.current ?? cv.parentElement);
    rt.setFrame((dt, t) => frameRef.current(rt, dt, t));
    rtRef.current = rt;
    if (optsRef.current.autoStart !== false) rt.kick();
    return () => {
      rt.dispose();
      rtRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return rtRef;
}