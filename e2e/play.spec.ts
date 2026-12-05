import { expect, test } from '@playwright/test';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { solve } from '../src/core/solver';
import type { LevelData } from '../src/core/types';

const LEVELS = levels as LevelData[];

test('plays the first 3 levels to a win with the solver moves', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__holi?.scene?.isActive('menu'));

  for (let i = 0; i < 3; i++) {
    const moves = solve(LEVELS[i]).moves;
    expect(moves.length).toBeGreaterThan(0);
    await page.evaluate(
      ({ i, moves }) => {
        const g = (window as any).__holi;
        g.scene.getScenes(true).forEach((s: any) => g.scene.stop(s.scene.key));
        g.scene.start('play', { index: i });
        const tryStart = () => {
          const s = g.scene.getScene('play');
          if (s?.sys?.isActive() && s.game2) s.startAutoplay(moves);
          else setTimeout(tryStart, 20);
        };
        tryStart();
      },
      { i, moves },
    );
    await page.waitForFunction(
      () => (window as any).__holi.scene.getScene('play')?.game2?.status !== 'playing',
      undefined,
      { timeout: 90_000 },
    );
    const status = await page.evaluate(() => (window as any).__holi.scene.getScene('play').game2.status);
    expect(status, `level ${i + 1}`).toBe('won');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `test-results/level-${i + 1}-${test.info().project.name}.png` });
  }
  expect(errors).toEqual([]);
});
