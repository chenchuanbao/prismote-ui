// Theme sweep overlay host. The sweep canvas is created on demand by triggerSweep / sweepTo.
export { triggerSweep, sweepTo } from '../core/sweep';
export type { SweepDirection, SweepOptions } from '../core/sweep';

/** Kept as a declarative marker so apps can mount it once at the root. */
export function ThemeSweepOverlay(): null {
  return null;
}