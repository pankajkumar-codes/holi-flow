import { describe, expect, it } from 'vitest';
import { VISIONS, deltaELab, seenDiff, simulate } from '../src/core/cvd';
import { MASTER_PALETTE } from '../src/core/palette';
import levels from '../src/levels/levels.json';
import festivals from '../src/levels/festivals.json';
import type { LevelData } from '../src/core/types';
import { dailyLevel, dailyNumber } from '../src/core/daily';

/**
 * Launch rule: colour-blind mode must pass protanopia, deuteranopia and tritanopia
 * simulations. Symbols carry the meaning, but colours should still look clearly different.
 */
const PALETTE_MIN = 9; // any two master colours, any vision type (CIEDE2000)
// Any two colours painted in the same level or Daily, any vision type. Daily pictures can pair
// magenta with orange (9.2 for tritanopia), the palette's closest pair, so this matches PALETTE_MIN.
const LEVEL_MIN = 9;

describe('colour-blind simulation', () => {
  it('matches published CIEDE2000 test data', () => {
    // Sharma, Wu & Dalal (2005), pairs 1, 7 and 17.
    expect(deltaELab([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 3);
    expect(deltaELab([50, 0, 0], [50, -1, 2])).toBeCloseTo(2.3669, 3);
    expect(deltaELab([50, 2.5, 0], [56, -27, -3])).toBeCloseTo(31.903, 2);
  });

  it('simulates the classic confusions', () => {
    // Red and green look much closer to a deuteranope than to normal vision.
    const red = '#d62728';
    const green = '#5a8f29';
    expect(seenDiff(red, green, 'deutan')).toBeLessThan(seenDiff(red, green, 'normal') / 2);
    // Greys are unchanged.
    expect(simulate('#808080', 'protan').map((c) => Math.round(c * 255))).toEqual([128, 128, 128]);
  });

  it(`keeps every pair of master colours at least ${PALETTE_MIN} apart for every vision type`, () => {
    const keys = Object.keys(MASTER_PALETTE);
    const bad: string[] = [];
    for (let i = 0; i < keys.length; i++)
      for (let j = i + 1; j < keys.length; j++)
        for (const v of VISIONS) {
          const d = seenDiff(MASTER_PALETTE[keys[i]].hex, MASTER_PALETTE[keys[j]].hex, v);
          if (d < PALETTE_MIN) bad.push(`${keys[i]}-${keys[j]} ${v} ${d.toFixed(1)}`);
        }
    expect(bad).toEqual([]);
  });

  it(`keeps colours within each level (festival packs too), and the next 400 Daily Rangs, at least ${LEVEL_MIN} apart for every vision type`, () => {
    const bad: string[] = [];
    const today = dailyNumber();
    const dailies = Array.from({ length: 400 }, (_, i) => dailyLevel(today + i));
    [...(levels as LevelData[]), ...(festivals as LevelData[]), ...dailies].forEach((l) => {
      const used = [...new Set(l.pixels.filter((c) => c >= 0))];
      for (let i = 0; i < used.length; i++)
        for (let j = i + 1; j < used.length; j++)
          for (const v of VISIONS) {
            const d = seenDiff(l.palette[used[i]], l.palette[used[j]], v);
            if (d < LEVEL_MIN) bad.push(`${l.id} ${l.palette[used[i]]}-${l.palette[used[j]]} ${v} ${d.toFixed(1)}`);
          }
    });
    expect(bad).toEqual([]);
  });

  it('gives every colour its own symbol', () => {
    const symbols = Object.values(MASTER_PALETTE).map((p) => p.symbol);
    expect(new Set(symbols).size).toBe(symbols.length);
  });
});
