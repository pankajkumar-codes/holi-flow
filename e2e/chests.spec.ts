import { expect, test } from '@playwright/test';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { solve } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import { autoplay, waitForEnd, waitForPlay, waitForSheet } from './helpers';

const L = levels as LevelData[];

test('crossing a third of a chapter\'s stars opens a star chest of water balloons', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  // Pictures 1-19 of chapter 1 done with one star each: 19 of 60 stars.
  const completed = Object.fromEntries(L.slice(0, 19).map((l) => [l.id, { bestTicks: 50, at: '', stars: 1 }]));
  await page.addInitScript((c) => {
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('seeded', '1');
    localStorage.setItem('holiflow.save.v1', JSON.stringify({ version: 1, completed: c, balloons: 3, tips: { tut1: true, c9: true, taps3: true, block: true, full: true, last: true, stuck: true, jodi: true, cloud: true, balloon: true } }));
  }, completed);
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__holi?.scene?.isActive('menu'));
  await page.evaluate(() => (window as any).__holi.scene.getScene('menu').scene.start('play', { index: 19 }));
  await waitForPlay(page, 'level 20', `s.sys.isActive() && s.level.id === '${L[19].id}'`, 30_000, errors);
  await autoplay(page, { index: 19 }, solve(L[19]).moves);
  expect(await waitForEnd(page)).toBe('won');
  await waitForSheet(page);
  const texts = () => page.evaluate(() => (window as any).__holi.scene.getScene('play').children.list.flatMap((o: any) => [o, ...(o.list ?? [])]).filter((o: any) => o.type === 'Text').map((o: any) => o.text));
  await expect.poll(async () => (await texts()).some((t: string) => t.startsWith('Star chest opened'))).toBe(true);
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('holiflow.save.v1')!));
  expect(save.chests).toEqual({ 0: 1 });
  expect(save.balloons).toBeGreaterThanOrEqual(4);
  await page.screenshot({ path: `test-results/chest-win-${test.info().project.name}.png` });
  await page.evaluate(() => (window as any).__holi.scene.getScene('play').scene.start('chapter', { chapter: 0 }));
  await page.waitForFunction(() => (window as any).__holi.scene.isActive('chapter'));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/chest-chapter-${test.info().project.name}.png` });
  expect(errors).toEqual([]);
});
