import { describe, expect, it } from 'vitest';
import { starTotal, starsFor } from '../src/core/stars';
import { mergeProgress, sanitizeProgress } from '../src/core/progress';

describe('stars', () => {
  it('gives one for finishing, one for no help, one for never filling the track', () => {
    expect(starsFor({ helped: false, maxOnTrack: 2, slots: 3, relax: false }).stars).toBe(3);
    expect(starsFor({ helped: true, maxOnTrack: 2, slots: 3, relax: false }).stars).toBe(2);
    expect(starsFor({ helped: false, maxOnTrack: 3, slots: 3, relax: false }).stars).toBe(2);
    expect(starsFor({ helped: true, maxOnTrack: 3, slots: 3, relax: false }).stars).toBe(1);
    // Relax mode has room for everything, so the track star isn't on offer there.
    expect(starsFor({ helped: false, maxOnTrack: 2, slots: 99, relax: true }).stars).toBe(2);
  });

  it('counts saves from before stars as one star each', () => {
    const completed = { a: { stars: 3 }, b: {}, c: { stars: 2 } };
    expect(starTotal(['a', 'b', 'c', 'd'], completed)).toEqual({ got: 6, max: 12 });
  });

  it('keeps stars through account sync, at their best on either device', () => {
    const a = sanitizeProgress({ completed: { l1: { bestTicks: 50, at: '', stars: 3 }, l2: { bestTicks: 80, at: '', stars: 9 } } });
    expect(a.completed.l1.stars).toBe(3);
    expect(a.completed.l2.stars).toBeUndefined(); // out of range is dropped
    const b = sanitizeProgress({ completed: { l1: { bestTicks: 40, at: '', stars: 1 } } });
    const m = mergeProgress(a, b);
    expect(m.completed.l1).toMatchObject({ bestTicks: 40, stars: 3 });
  });
});
