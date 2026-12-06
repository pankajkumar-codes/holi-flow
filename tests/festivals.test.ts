import { describe, expect, it } from 'vitest';
import { activeFestival, DIWALI, EID, FESTIVALS, HOLI, istDate, ONAM } from '../src/core/festivals';
import { FESTIVAL_PICTURES } from '../src/levels/festivalPictures';
import festivalLevels from '../src/levels/festivals.json';
import { replay, solve } from '../src/core/solver';
import type { LevelData } from '../src/core/types';

const at = (iso: string) => new Date(iso);

describe('festival seasons', () => {
  it('uses the IST date', () => {
    // 20:00 UTC on 31 Dec is already 1 Jan in India.
    expect(istDate(at('2026-12-31T20:00:00Z'))).toEqual({ y: 2027, m: 1, d: 1 });
  });

  it('picks the right season through the year', () => {
    expect(activeFestival(at('2026-12-06T12:00:00Z'))?.id).toBe('christmas');
    expect(activeFestival(at('2027-01-05T12:00:00Z'))?.id).toBe('christmas');
    expect(activeFestival(at('2027-01-15T12:00:00Z'))?.id).toBe('pongal');
    expect(activeFestival(at('2027-03-08T12:00:00Z'))?.id).toBe('eid');
    expect(activeFestival(at('2027-03-25T12:00:00Z'))?.id).toBe('holi');
    expect(activeFestival(at('2028-03-10T12:00:00Z'))?.id).toBe('holi');
    expect(activeFestival(at('2027-04-02T12:00:00Z'))).toBeNull();
    expect(activeFestival(at('2027-09-05T12:00:00Z'))?.id).toBe('onam');
    expect(activeFestival(at('2027-08-25T12:00:00Z'))).toBeNull();
    expect(activeFestival(at('2027-10-15T12:00:00Z'))).toBeNull();
    expect(activeFestival(at('2027-10-29T12:00:00Z'))?.id).toBe('diwali');
    expect(activeFestival(at('2027-06-15T12:00:00Z'))).toBeNull();
    expect(activeFestival(at('2027-01-08T12:00:00Z'))).toBeNull();
  });

  it('never has two seasons on the same day', () => {
    for (const y of [2026, 2027, 2028, 2029, 2030]) {
      for (let n = 0; n < 366; n++) {
        const t = new Date(Date.UTC(y, 0, 1) + n * 86400000);
        const on = FESTIVALS.filter((f) => f.on(y, t.getUTCMonth() + 1, t.getUTCDate()));
        expect(on.length, t.toISOString()).toBeLessThanOrEqual(1);
      }
    }
  });

  it('ships every festival picture as a winnable level', () => {
    const L = festivalLevels as (LevelData & { festival: string })[];
    for (const f of FESTIVALS) {
      const pics = FESTIVAL_PICTURES[f.id];
      expect(pics.length, f.id).toBeGreaterThanOrEqual(3);
      for (const p of pics) {
        const lvl = L.find((l) => l.id === p.id);
        expect(lvl, p.id).toBeTruthy();
        expect(lvl!.festival).toBe(f.id);
        expect(replay(lvl!, solve(lvl!).moves).status, p.id).toBe('won');
      }
    }
  });

  it('has Holi, Eid, Onam and Diwali dates for this year and the next two', () => {
    const y = new Date().getFullYear();
    for (const t of [HOLI, EID, ONAM, DIWALI]) for (const yr of [y, y + 1, y + 2]) expect(t[yr], `year ${yr}`).toBeDefined();
  });
});
