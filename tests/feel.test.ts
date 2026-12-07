import { afterEach, describe, expect, it, vi } from 'vitest';
import { buzz, canVibrate, reducedMotion, sheetIn, sheetOut } from '../src/game/feel';
import { load } from '../src/game/storage';

afterEach(() => vi.unstubAllGlobals());

describe('vibration', () => {
  it('does nothing where the browser cannot vibrate', () => {
    vi.stubGlobal('navigator', {});
    expect(canVibrate()).toBe(false);
    expect(() => buzz('win')).not.toThrow();
  });

  it('vibrates when on, and stays still when the player switched it off', () => {
    const vibrate = vi.fn();
    vi.stubGlobal('navigator', { vibrate });
    load().settings.vibration = true;
    buzz('deploy');
    expect(vibrate).toHaveBeenCalledWith(12);
    load().settings.vibration = false;
    buzz('lose');
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it('swallows browsers that throw before a user gesture', () => {
    vi.stubGlobal('navigator', { vibrate: () => { throw new Error('blocked'); } });
    load().settings.vibration = true;
    expect(() => buzz('blocked')).not.toThrow();
  });
});

describe('reduced motion', () => {
  it('follows the OS setting', () => {
    vi.stubGlobal('window', { matchMedia: (q: string) => ({ matches: q.includes('reduce') }) });
    expect(reducedMotion()).toBe(true);
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    expect(reducedMotion()).toBe(false);
  });
});

describe('sheets', () => {
  it('slide up normally', () => {
    const e = sheetIn(600, false);
    expect(e).toMatchObject({ y: 600, alpha: 1, tween: { y: 0 } });
    expect(sheetOut(600, false)).toMatchObject({ y: 600 });
  });

  it('fade in place, with no slide, when the player asked for less motion', () => {
    const e = sheetIn(600, true);
    expect(e).toMatchObject({ y: 0, alpha: 0, tween: { alpha: 1 } });
    expect(e.tween).not.toHaveProperty('y');
    expect(sheetOut(600, true)).not.toHaveProperty('y');
  });
});
