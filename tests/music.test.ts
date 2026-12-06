import { describe, expect, it } from 'vitest';
import { KEHERWA, STEP, BPM, stepsBetween, voicesFor } from '../src/game/music';

describe('dhol music loop', () => {
  it('plays keherwa: eight bols, starting on dha', () => {
    expect(KEHERWA).toHaveLength(8);
    expect(KEHERWA[0]).toBe('dha');
    expect(STEP).toBeCloseTo(60 / BPM / 2);
  });

  it('gives every bol a sound and only the heavy bols a bass', () => {
    for (const b of KEHERWA) {
      const v = voicesFor(b);
      expect(v.bass + v.ring + v.click).toBeGreaterThan(0);
    }
    expect(voicesFor('dha').bass).toBeGreaterThan(0);
    expect(voicesFor('na').bass).toBe(0);
  });

  it('schedules each step once across back-to-back windows', () => {
    const start = 10;
    const a = stepsBetween(start, 10, 10.6);
    const b = stepsBetween(start, 10.6, 11.2);
    const steps = [...a, ...b].map((s) => s.step);
    expect(steps).toEqual([...Array(steps.length).keys()]);
    for (const s of [...a, ...b]) expect(s.time).toBeCloseTo(start + s.step * STEP);
  });

  it('never schedules before the loop starts', () => {
    expect(stepsBetween(5, 0, 5)).toEqual([]);
    expect(stepsBetween(5, 0, 5.01)[0]).toEqual({ step: 0, time: 5 });
  });
});
