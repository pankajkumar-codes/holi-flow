import { load } from './storage';

/** Vibration patterns in ms, kept short: a tap you feel, never a rattle. */
const PATTERNS = { deploy: 12, win: [30, 60, 30, 60, 60], lose: 70, blocked: [15, 40, 15] } as const;
export type Buzz = keyof typeof PATTERNS;

/** True where the browser can vibrate (most Android browsers; not iOS Safari or desktops). */
export function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

/** A short vibration, if the device supports it and the player has not switched it off. */
export function buzz(kind: Buzz): void {
  if (!canVibrate() || !load().settings.vibration) return;
  try {
    navigator.vibrate(PATTERNS[kind] as number | number[]);
  } catch {
    /* some browsers throw before the first user gesture */
  }
}

/** The player's OS asks for less motion: keep effects short and still. */
export function reducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * How a sheet comes on screen: a slide up from `fromY` normally, or a quick fade in place
 * when the player asked for less motion.
 */
export function sheetIn(fromY: number, still = reducedMotion()): { y: number; alpha: number; tween: Record<string, unknown> } {
  return still
    ? { y: 0, alpha: 0, tween: { alpha: 1, duration: 120 } }
    : { y: fromY, alpha: 1, tween: { y: 0, duration: 240, ease: 'Cubic.Out' } };
}

/** The matching way off screen. */
export function sheetOut(toY: number, still = reducedMotion()): Record<string, unknown> {
  return still ? { alpha: 0, duration: 100 } : { y: toY, duration: 200, ease: 'Cubic.In' };
}
