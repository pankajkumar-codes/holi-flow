import { expect, test } from '@playwright/test';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { solve } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import { autoplay, waitForEnd, waitForPlay, waitForSheet } from './helpers';

const LEVELS = levels as LevelData[];

test('keys 1-9 send pichkaris and Enter goes to the next picture', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'keyboard play is for desktop');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('seeded', '1');
    localStorage.setItem('holiflow.save.v1', JSON.stringify({ version: 1, completed: {}, tips: { tut1: true, c9: true, taps3: true, block: true, full: true, last: true, stuck: true, jodi: true, cloud: true } }));
  });
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__holi?.scene?.isActive);
  await page.evaluate(() => {
    const g = (window as any).__holi;
    g.scene.getScenes(true).forEach((s: any) => g.scene.stop(s.scene.key));
    g.scene.start('play', { index: 1 });
  });
  await waitForPlay(page, 'level 2', 's.sys.isActive() && s.levelIndex === 1 && s.laneCards.length > 0', 30_000, errors);
  await page.locator('canvas').focus();
  await page.keyboard.press('1');
  await waitForPlay(page, 'deploy by key', 's.game2.deploys === 1', 10_000, errors);

  // Win level 2 with the solver, then Enter presses "Next picture".
  await autoplay(page, { index: 1 }, solve(LEVELS[1]).moves);
  expect(await waitForEnd(page)).toBe('won');
  await waitForSheet(page);
  await page.keyboard.press('Enter');
  await waitForPlay(page, 'next level', 's.sys.isActive() && s.levelIndex === 2', 30_000, errors);
  expect(errors).toEqual([]);
});

test('restarting a level does not stack key listeners: one key press sends one pichkari', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'keyboard play is for desktop');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    localStorage.setItem('holiflow.save.v1', JSON.stringify({ version: 1, completed: {}, tips: { tut1: true, c9: true, taps3: true, block: true, full: true, last: true, stuck: true, jodi: true, cloud: true } }));
  });
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__holi?.scene?.isActive);
  await page.evaluate(() => {
    const g = (window as any).__holi;
    g.scene.getScenes(true).forEach((s: any) => g.scene.stop(s.scene.key));
    g.scene.start('play', { index: 1 });
  });
  // Restart the same level three times, the way Retry and Undo do.
  for (let i = 0; i < 3; i++) {
    await waitForPlay(page, `level 2 (start ${i + 1})`, 's.sys.isActive() && s.levelIndex === 1 && s.laneCards.length > 0', 30_000, errors);
    await page.evaluate(() => (window as any).__holi.scene.getScene('play').scene.restart({ index: 1 }));
    await page.waitForTimeout(200);
  }
  await waitForPlay(page, 'level 2 after restarts', 's.sys.isActive() && s.levelIndex === 1 && s.laneCards.length > 0', 30_000, errors);
  expect(await page.evaluate(() => (window as any).__holi.scene.getScene('play').input.keyboard.listenerCount('keydown'))).toBe(1);
  await page.locator('canvas').focus();
  await page.keyboard.press('1');
  await waitForPlay(page, 'deploy by key', 's.game2.deploys >= 1', 10_000, errors);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as any).__holi.scene.getScene('play').game2.deploys)).toBe(1);
  expect(errors).toEqual([]);
});
