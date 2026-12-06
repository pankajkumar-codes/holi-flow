import { expect, test } from '@playwright/test';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { solve } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import { autoplay, waitForEnd, waitForSheet } from './helpers';

const LEVELS = levels as LevelData[];

test('plays the first 3 levels to a win with the solver moves', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.waitForFunction(() => { const s = (window as any).__holi?.scene; return s && (s.isActive('menu') || s.isActive('play')); });

  for (let i = 0; i < 3; i++) {
    const moves = solve(LEVELS[i]).moves;
    expect(moves.length).toBeGreaterThan(0);
    await autoplay(page, { index: i }, moves);
    const status = await waitForEnd(page);
    expect(status, `level ${i + 1}`).toBe('won');
    await waitForSheet(page);
    await page.screenshot({ path: `test-results/level-${i + 1}-${test.info().project.name}.png` });
  }
  expect(errors).toEqual([]);
});

test('plays today-style Daily Rang to a win and shows the share sheet', async ({ page }) => {
  const { dailyLevel } = await import('../src/core/daily');
  const n = 5;
  const moves = solve(dailyLevel(n)).moves;
  await page.goto('/');
  await page.waitForFunction(() => { const s = (window as any).__holi?.scene; return s && (s.isActive('menu') || s.isActive('play')); });
  await autoplay(page, { daily: n }, moves);
  expect(await waitForEnd(page)).toBe('won');
  await waitForSheet(page);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('holiflow.save.v1')!).daily);
  expect(saved.results[n]).toBeGreaterThan(0);
  expect(saved.streak).toBe(1);
  await page.screenshot({ path: `test-results/daily-${test.info().project.name}.png` });
});
