import { expect, test } from '@playwright/test';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { solve } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import { autoplay, waitForEnd } from './helpers';

const LEVELS = levels as LevelData[];

test('festival pictures paint their own way (lamps, petals, kolam) and keep colour-blind symbols on top', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'canvas effects look the same on both; one project keeps CI short');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  // Symbols mode on: the paint marks must never cover the colour-blind symbols.
  await page.addInitScript(() => localStorage.setItem('holiflow.save.v1', JSON.stringify({ version: 1, settings: { symbols: true } })));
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

  // Kolam (Pongal pack, which arrives with the festival packs): the same board with the kolam
  // style swapped in before the first shot, then a screenshot part-way through.
  const index = LEVELS.findIndex((l) => l.name === 'Pookalam 1');
  const moves = solve(LEVELS[index]).moves;
  await page.evaluate(({ index, moves }) => {
    const g = (window as any).__holi;
    g.scene.getScenes(true).forEach((s: any) => g.scene.stop(s.scene.key));
    g.scene.start('play', { index });
    const go = () => {
      const s = g.scene.getScene('play');
      if (!(s?.sys?.isActive() && s.game2 && s.level?.name === 'Pookalam 1')) return void setTimeout(go, 20);
      s.paintFx = new s.paintFx.constructor(s, 'kolam', 20);
      s.startAutoplay(moves, { tickMs: 30 });
    };
    go();
  }, { index, moves });
  await page.waitForFunction(() => (window as any).__holi.scene.getScene('play').game2.painted.filter(Boolean).length >= 25);
  const depths = await page.evaluate(() => {
    const s = (window as any).__holi.scene.getScene('play');
    return { marks: s.paintFx.markDepth, symbols: s.symbolLayer.depth };
  });
  expect(depths.marks).toBeGreaterThan(0);
  expect(depths.symbols).toBeGreaterThan(depths.marks);
  await page.screenshot({ path: 'test-results/paint-kolam-symbols.png' });
  expect(errors).toEqual([]);
  // Finish on the fast test clock.
  await page.evaluate(() => ((window as any).__holi.scene.getScene('play').testTickMs = 4));
  expect(await waitForEnd(page)).toBe('won');
  expect(errors).toEqual([]);
});
