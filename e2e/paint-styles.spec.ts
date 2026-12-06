import { expect, test } from '@playwright/test';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { solve } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import { autoplay, waitForEnd } from './helpers';

const LEVELS = levels as LevelData[];

test('festival pictures paint their own way (lamps light up, petals fly) and still win', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'canvas effects look the same on both; one project keeps CI short');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.waitForFunction(() => { const s = (window as any).__holi?.scene; return s && (s.isActive('menu') || s.isActive('play')); });
  for (const [name, style] of [['Diya', 'diya'], ['Pookalam 1', 'petals']] as const) {
    const index = LEVELS.findIndex((l) => l.name === name);
    expect(index, name).toBeGreaterThanOrEqual(0);
    await autoplay(page, { index }, solve(LEVELS[index]).moves);
    await page.waitForFunction((n) => (window as any).__holi.scene.getScene('play')?.level?.name === n, name);
    await page.screenshot({ path: `test-results/paint-${style}.png` });
    expect(await page.evaluate(() => (window as any).__holi.scene.getScene('play').paintFx.style)).toBe(style);
    expect(await waitForEnd(page)).toBe('won');
  }
  expect(errors).toEqual([]);
});
