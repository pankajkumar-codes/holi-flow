import { expect, test } from '@playwright/test';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { solve } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import { waitForPlay } from './helpers';

const LEVELS = levels as LevelData[];

/** QA3-2, QA3-3, QA3-4: the settings sheet inside a level. */
test('settings in a level: blank taps keep it open, Esc closes it, Symbols redraw without a restart', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Esc is a desktop key; one size covers the rest');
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
  // Place one pichkari so a restart would show (deploys back to 0).
  const first = solve(LEVELS[1]).moves[0];
  await page.evaluate((lane) => { const s = (window as any).__holi.scene.getScene('play'); s.onLaneTap(lane, s.laneCards[lane]); }, first.lane);
  await waitForPlay(page, 'one deploy', 's.game2.deploys === 1', 10_000, errors);

  const sheetOpen = () => page.evaluate(() => (window as any).__holi.scene.getScene('play').sheetOpen);
  const openSheet = () => page.evaluate(() => {
    const s = (window as any).__holi.scene.getScene('play');
    s.children.list.find((o: any) => o.type === 'Container' && o.x === 656 && o.y === 72 && o.input).emit('pointerdown');
  });
  const box = (await page.locator('canvas').boundingBox())!;
  const at = (x: number, y: number) => page.mouse.click(box.x + (x / 720) * box.width, box.y + (y / 1280) * box.height);

  // QA3-3: a tap on the sheet's title area does not close it.
  await openSheet();
  await page.waitForTimeout(400);
  expect(await sheetOpen()).toBe(true);
  const titleY = await page.evaluate(() => (window as any).__holi.scene.getScene('play').children.list.find((o: any) => o.type === 'Container' && o.depth === 60).list.find((o: any) => o.type === 'Text' && o.text === 'Settings').y);
  await at(360, titleY);
  await page.waitForTimeout(400);
  expect(await sheetOpen()).toBe(true);

  // QA3-2: flip Symbols, close with Done-equivalent (Esc, QA3-4), and the level carries on.
  await page.evaluate(() => {
    const s = (window as any).__holi.scene.getScene('play');
    const sheet = s.children.list.find((o: any) => o.type === 'Container' && o.depth === 60);
    const label = sheet.list.find((o: any) => o.type === 'Text' && o.text === 'Symbols');
    sheet.list.find((o: any) => o.type === 'Zone' && o.x === 632 && Math.abs(o.y - label.y) < 2).emit('pointerdown');
  });
  await page.locator('canvas').focus();
  await page.keyboard.press('Escape');
  await expect.poll(sheetOpen).toBe(false);
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => {
    const s = (window as any).__holi.scene.getScene('play');
    return { active: s.sys.isActive(), level: s.levelIndex, deploys: s.game2.deploys, symbols: JSON.parse(localStorage.getItem('holiflow.save.v1')!).settings.symbols };
  });
  // Esc closed only the sheet (still in level 2), Symbols are on, and nothing restarted.
  expect(after).toEqual({ active: true, level: 1, deploys: 1, symbols: true });
  expect(errors).toEqual([]);
});
