import { expect, test } from '@playwright/test';
import festivals from '../src/levels/festivals.json' with { type: 'json' };
import { solve } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import { autoplay, waitForEnd, waitForPlay, waitForSheet } from './helpers';

const XMAS = (festivals as (LevelData & { festival: string })[]).filter((l) => l.festival === 'christmas');

test('festival pill opens the season pack, and a festival picture plays and counts', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('seeded', '1');
    localStorage.setItem('holiflow.save.v1', JSON.stringify({ version: 1, completed: { 'c1-00': { bestTicks: 50, at: '' } }, tips: { tut1: true, c9: true, taps3: true, block: true, full: true, last: true, stuck: true, jodi: true, cloud: true } }));
  });
  await page.goto('/?festivalDate=2026-12-10T12:00:00Z');
  await page.waitForFunction(() => (window as any).__holi?.scene?.isActive('menu'));
  const box = (await page.locator('canvas').boundingBox())!;
  const tap = (x: number, y: number) => page.mouse.click(box.x + (x / 720) * box.width, box.y + (y / 1280) * box.height);
  await page.screenshot({ path: `test-results/festival-home-${test.info().project.name}.png` });
  await tap(360, 172);
  await page.waitForFunction(() => (window as any).__holi.scene.isActive('festival'));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/festival-pack-${test.info().project.name}.png` });
  // First picture card (top-left).
  await tap(206, 320);
  await waitForPlay(page, 'festival picture', `s.sys.isActive() && s.level.id === '${XMAS[0].id}'`, 30_000, errors);
  await autoplay(page, { festival: 'christmas', index: 0 }, solve(XMAS[0]).moves);
  expect(await waitForEnd(page)).toBe('won');
  await waitForSheet(page);
  const completed = await page.evaluate(() => JSON.parse(localStorage.getItem('holiflow.save.v1')!).completed);
  expect(completed[XMAS[0].id]).toBeTruthy();
  // "Next picture" goes to the next festival picture, not to chapter levels.
  await tap(360, 1050);
  await waitForPlay(page, 'next festival picture', `s.sys.isActive() && s.level.id === '${XMAS[1].id}'`, 30_000, errors);
  expect(errors).toEqual([]);
});
