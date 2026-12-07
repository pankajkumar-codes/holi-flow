import { describe, expect, it } from 'vitest';
import levels from '../src/levels/levels.json';
import { paintStyle } from '../src/game/paintStyles';

describe('festival paint styles', () => {
  it('picks the style from the festival pack first', () => {
    expect(paintStyle({ name: 'Akash kandil', festival: 'diwali' })).toBe('diya');
    expect(paintStyle({ name: 'Pongal pot', festival: 'pongal' })).toBe('kolam');
    expect(paintStyle({ name: 'Chundan vallam', festival: 'onam' })).toBe('petals');
    expect(paintStyle({ name: 'Gujiya', festival: 'holi' })).toBe('powder');
  });

  it('else from the picture name, whole words only', () => {
    expect(paintStyle({ name: 'Diya' })).toBe('diya');
    expect(paintStyle({ name: 'Kolam' })).toBe('kolam');
    expect(paintStyle({ name: 'Pookalam 3' })).toBe('petals');
    expect(paintStyle({ name: 'Peacock' })).toBe('powder');
    expect(paintStyle({ name: 'Daily Rang #42' })).toBe('powder');
    expect(paintStyle({ name: 'Adiyarkal' })).toBe('powder');
  });

  it('the main levels include lamp and petal pictures, and most stay powder', () => {
    const styles = (levels as { name: string }[]).map((l) => paintStyle(l));
    expect(styles).toContain('diya');
    expect(styles).toContain('petals');
    expect(styles.filter((s) => s === 'powder').length).toBeGreaterThan(styles.length / 2);
  });
});
