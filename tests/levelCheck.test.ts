import { describe, expect, it } from 'vitest';
import levels from '../src/levels/levels.json';
import festivals from '../src/levels/festivals.json';
import { isLevelData } from '../src/core/levelCheck';
import { dailyLevel } from '../src/core/daily';

describe('isLevelData', () => {
  it('accepts every built-in, festival and Daily level', () => {
    for (const l of levels as unknown[]) expect(isLevelData(l)).toBe(true);
    for (const l of festivals as unknown[]) expect(isLevelData(l)).toBe(true);
    for (let d = 1; d <= 30; d++) expect(isLevelData(dailyLevel(d))).toBe(true);
  });

  it('rejects broken or hand-edited levels', () => {
    const good = structuredClone((levels as any[])[0]);
    const bad = (f: (l: any) => void) => {
      const l = structuredClone(good);
      f(l);
      return isLevelData(l);
    };
    expect(isLevelData(null)).toBe(false);
    expect(isLevelData('level')).toBe(false);
    expect(bad((l) => (l.pixels = l.pixels.slice(1)))).toBe(false);
    expect(bad((l) => (l.pixels[0] = 99))).toBe(false);
    expect(bad((l) => (l.palette = ['red']))).toBe(false);
    expect(bad((l) => (l.lanes = []))).toBe(false);
    expect(bad((l) => (l.lanes[0][0].shots = 0))).toBe(false);
    expect(bad((l) => (l.lanes[0][0].color = 42))).toBe(false);
    expect(bad((l) => (l.width = 1000))).toBe(false);
    expect(bad((l) => delete l.id)).toBe(false);
  });
});
