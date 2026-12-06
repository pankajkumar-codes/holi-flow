import { expect, test } from '@playwright/test';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { solve } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import { autoplay, waitForEnd, waitForSheet } from './helpers';

const LEVELS = levels as LevelData[];

test('a level with a toli pichkari plays to a win', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'drawing is the same on both; one project keeps CI short');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__holi?.scene?.isActive);
  const index = LEVELS.findIndex((l) => l.lanes.flat().some((p) => p.toli));
  expect(index).toBe(40);
  const moves = solve(LEVELS[index]).moves;
  await autoplay(page, { index }, moves);
  // The toli goes on the track at some point and changes colour as it fires.
  await expect.poll(() => page.evaluate(() => (window as any).__holi.scene.getScene('play')?.game2?.track.some((s: any) => s.toli && s.fired > 0)), { timeout: 60_000 }).toBe(true);
  expect(await waitForEnd(page)).toBe('won');
  await waitForSheet(page);
  expect(errors).toEqual([]);
});
