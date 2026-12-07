import { beforeEach, describe, expect, it } from 'vitest';
import { CHEST_BALLOONS, chestSteps, chestsOpen } from '../src/core/stars';

// storage.ts reads localStorage; a tiny in-memory one is enough here.
const mem: Record<string, string> = {};
(globalThis as any).localStorage = {
  getItem: (k: string) => mem[k] ?? null,
  setItem: (k: string, v: string) => (mem[k] = v),
  removeItem: (k: string) => delete mem[k],
};

describe('star chests', () => {
  beforeEach(() => {
    for (const k of Object.keys(mem)) delete mem[k];
  });

  it('a 20-picture chapter opens chests at 20, 40 and 60 stars', () => {
    expect(chestSteps(60)).toEqual([20, 40, 60]);
    expect(chestsOpen(19, 60)).toBe(0);
    expect(chestsOpen(20, 60)).toBe(1);
    expect(chestsOpen(59, 60)).toBe(2);
    expect(chestsOpen(60, 60)).toBe(3);
  });

  it('each chest gives its balloons once, even past the usual cap', async () => {
    const storage = await import('../src/game/storage');
    storage.wipeAll();
    const start = storage.load().balloons;
    expect(storage.openChests(0, 10, 60)).toBe(0);
    expect(storage.openChests(0, 20, 60)).toBe(CHEST_BALLOONS[0]);
    expect(storage.openChests(0, 21, 60)).toBe(0);
    // Jumping past two steps at once opens both.
    expect(storage.openChests(0, 60, 60)).toBe(CHEST_BALLOONS[1] + CHEST_BALLOONS[2]);
    expect(storage.load().balloons).toBe(start + CHEST_BALLOONS.reduce((a, b) => a + b, 0));
    // Other chapters keep their own chests.
    expect(storage.openChests(1, 20, 60)).toBe(CHEST_BALLOONS[0]);
    expect(JSON.parse(mem['holiflow.save.v1']).chests).toEqual({ 0: 3, 1: 1 });
  });
});
