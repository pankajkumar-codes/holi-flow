import { afterEach, describe, expect, it, vi } from 'vitest';
import { buzz, canVibrate, reducedMotion } from '../src/game/feel';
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
