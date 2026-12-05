import { describe, expect, it } from 'vitest';
import { dailyLevel, dailyNumber, liveStreak, recordDaily, shareText } from '../src/core/daily';
import { solve } from '../src/core/solver';

describe('daily rang', () => {
  it('turns over at midnight IST', () => {
    // 2026-12-01 00:00 IST is 2026-11-30 18:30 UTC.
    expect(dailyNumber(Date.UTC(2026, 10, 30, 18, 29))).toBe(0);
    expect(dailyNumber(Date.UTC(2026, 10, 30, 18, 30))).toBe(1);
    expect(dailyNumber(Date.UTC(2026, 11, 5, 14, 0))).toBe(5);
  });
  it('gives everyone the same solvable picture', () => {
    const a = dailyLevel(42);
    const b = dailyLevel(42);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(solve(a).solved).toBe(true);
    expect(JSON.stringify(dailyLevel(43))).not.toBe(JSON.stringify(a));
  });
  it('counts streaks, earns a token every 7 days and spends it on one missed day', () => {
    let s = { lastDay: 0, streak: 0, best: 0, tokens: 0 };
    for (let d = 1; d <= 7; d++) s = recordDaily(s, d);
    expect(s).toEqual({ lastDay: 7, streak: 7, best: 7, tokens: 1 });
    expect(liveStreak(s, 9)).toBe(7); // missed day 8, token can save it
    s = recordDaily(s, 9);
    expect(s.streak).toBe(8);
    expect(s.tokens).toBe(0);
    expect(liveStreak(s, 11)).toBe(0);
    s = recordDaily(s, 11);
    expect(s.streak).toBe(1);
    expect(s.best).toBe(8);
    expect(recordDaily(s, 11)).toBe(s); // same day twice changes nothing
  });
  it('builds a share card', () => {
    const txt = shareText(42, dailyLevel(42), 72, 7);
    expect(txt.split('\n')[0]).toBe('Holi Flow #42 🎨 1:12 🔥7');
    expect(txt.split('\n').length).toBe(9);
  });
});
