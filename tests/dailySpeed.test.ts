import { describe, expect, it } from 'vitest';
import { DAILY_PICTURES, dailyLevel } from '../src/core/daily';
import { solve } from '../src/core/solver';
import seeds from '../src/levels/dailySeeds.json';

describe('Daily Rang build speed (staff review of PR 33)', () => {
  it('every Daily picture has known-good seeds (npm run daily-seeds)', () => {
    for (const p of DAILY_PICTURES) expect((seeds as Record<string, number[]>)[p.id]?.length ?? 0, p.id).toBeGreaterThan(0);
  });

  it('each of days 1 to 1100 builds in under 20 ms (the worker rebuilds it on every submission)', () => {
    let worst = { n: 0, ms: 0 };
    for (let n = 1; n <= 1100; n++) {
      const a = performance.now();
      dailyLevel(n);
      const ms = performance.now() - a;
      if (ms > worst.ms) worst = { n, ms };
    }
    expect(worst.ms, `day ${worst.n}`).toBeLessThan(20);
  });

  it('the first month of Dailies can all be won', () => {
    for (let n = 1; n <= 30; n++) expect(solve(dailyLevel(n), 20_000).solved, `day ${n}`).toBe(true);
  });
});
