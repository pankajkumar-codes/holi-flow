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

  it('rejects broken optional parts: drums, clouds, mixes, jodi, festival and toli rounds', () => {
    const all = levels as any[];
    const drumLevel = all.find((l) => l.drums?.length);
    const toliLevel = all.find((l) => l.lanes.some((lane: any[]) => lane.some((p) => p.toli)));
    expect(drumLevel && toliLevel).toBeTruthy();
    const bad = (base: any, f: (l: any) => void) => {
      const l = structuredClone(base);
      f(l);
      return isLevelData(l);
    };
    const plain = all[0];
    const empty = plain.pixels.indexOf(-1);
    // drums: cell in range and painted, base a real colour
    expect(bad(drumLevel, (l) => (l.drums[0].cell = l.pixels.length))).toBe(false);
    if (empty >= 0) expect(bad(plain, (l) => (l.drums = [{ cell: empty, base: 0 }]))).toBe(false);
    expect(bad(drumLevel, (l) => (l.drums[0].base = 99))).toBe(false);
    // clouds: cells in range
    expect(bad(plain, (l) => (l.clouds = [-1]))).toBe(false);
    expect(bad(plain, (l) => (l.clouds = [l.pixels.length]))).toBe(false);
    // mixes and jodi: real colours
    expect(bad(plain, (l) => (l.mixes = [{ a: 0, b: 0, result: 99 }]))).toBe(false);
    expect(bad(plain, (l) => (l.jodi = [{ a: 99, b: 0, result: 0 }]))).toBe(false);
    // festival: a known pack only
    expect(bad(plain, (l) => (l.festival = 'not-a-festival'))).toBe(false);
    // toli: starts with its colour and fires whole rounds
    const toli = (l: any) => l.lanes.flat().find((p: any) => p.toli);
    expect(bad(toliLevel, (l) => (toli(l).shots += 1))).toBe(false);
    expect(bad(toliLevel, (l) => (toli(l).color = toli(l).toli[1]))).toBe(false);
  });
});
