import { expect, test } from '@playwright/test';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { solve } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import { autoplay, waitForEnd, waitForSheet } from './helpers';

const LEVELS = levels as LevelData[];

test('a level with rain drums plays to a win', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'drawing is the same on both; one project keeps CI short');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__holi?.scene?.isActive);
  const index = LEVELS.findIndex((l) => l.drums?.length);
  await page.evaluate((i) => { const g = (window as any).__holi; g.scene.getScenes(true).forEach((s: any) => g.scene.stop(s.scene.key)); g.scene.start('play', { index: i }); }, index);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'test-results/drums-start.png' });
  const moves = solve(LEVELS[index]).moves;
  await autoplay(page, { index }, moves);
  // Some drum gets its base coat during play, then every drum mark is gone at the end.
  await expect.poll(() => page.evaluate(() => { const g = (window as any).__holi.scene.getScene('play')?.game2; return !!g && g.level.drums.some((d: any) => !g.needsBase[d.cell]); }), { timeout: 60_000 }).toBe(true);
  expect(await waitForEnd(page)).toBe('won');
  await waitForSheet(page);
  expect(await page.evaluate(() => (window as any).__holi.scene.getScene('play').drumViews.size)).toBe(0);
  expect(errors).toEqual([]);
});
