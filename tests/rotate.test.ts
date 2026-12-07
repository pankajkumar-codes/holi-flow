import { describe, expect, it, vi } from 'vitest';
import { pauseReasons, watchRotate } from '../src/game/rotate';

describe('sideways phone pause (QA3-7)', () => {
  it('runs again only when every reason to pause is gone', () => {
    const pause = vi.fn();
    const resume = vi.fn();
    const p = pauseReasons(pause, resume);
    p.hold('rotate');
    p.hold('ad');
    expect(pause).toHaveBeenCalledTimes(1);
    p.release('ad'); // the ad ends while the phone is still sideways
    expect(resume).not.toHaveBeenCalled();
    expect(p.paused).toBe(true);
    p.release('rotate');
    expect(resume).toHaveBeenCalledTimes(1);
    p.release('rotate'); // a repeat does nothing
    expect(resume).toHaveBeenCalledTimes(1);
    expect(p.paused).toBe(false);
  });

  it('reports the starting orientation and every change', () => {
    let listener: ((e: { matches: boolean }) => void) | undefined;
    const mq = { matches: true, addEventListener: (_: string, f: typeof listener) => (listener = f) } as unknown as MediaQueryList;
    const seen: boolean[] = [];
    watchRotate((s) => seen.push(s), mq);
    listener!({ matches: false });
    listener!({ matches: true });
    expect(seen).toEqual([true, false, true]);
  });

  it('does nothing where matchMedia is missing', () => {
    expect(() => watchRotate(() => {}, null)).not.toThrow();
  });
});
