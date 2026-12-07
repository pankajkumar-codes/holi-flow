import { expect, test } from '@playwright/test';
import { waitForPlay } from './helpers';

test('a water balloon paints a 3x3 splash and is used up', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('seeded', '1');
    localStorage.setItem('holiflow.save.v1', JSON.stringify({ version: 1, completed: {}, balloons: 3, tips: { tut1: true, c9: true, taps3: true, block: true, full: true, last: true, stuck: true, jodi: true, cloud: true, balloon: true } }));
  });
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__holi?.scene?.isActive);
  await page.evaluate(() => {
    const g = (window as any).__holi;
    g.scene.getScenes(true).forEach((s: any) => g.scene.stop(s.scene.key));
    g.scene.start('play', { index: 5 });
  });
  await waitForPlay(page, 'level 6', 's.sys.isActive() && s.levelIndex === 5 && s.balloonRect()', 30_000, errors);
  const box = (await page.locator('canvas').boundingBox())!;
  const tap = (x: number, y: number) => page.mouse.click(box.x + (x / 720) * box.width, box.y + (y / 1280) * box.height);
  const aimShown = () => page.evaluate(() => (window as any).__holi.scene.getScene('play').children.list.some((o: any) => o.type === 'Text' && o.active && /throw your water balloon/.test(o.text)));
  // Arm, put away: the aim toast goes with it (QA3-5).
  await tap(152, 72);
  await waitForPlay(page, 'armed', 's.balloonArmed', 5_000, errors);
  expect(await aimShown()).toBe(true);
  await tap(152, 72);
  await waitForPlay(page, 'put away', '!s.balloonArmed', 5_000, errors);
  expect(await aimShown()).toBe(false);
  await tap(152, 72);
  await waitForPlay(page, 'armed', 's.balloonArmed', 5_000, errors);
  expect(await aimShown()).toBe(true);
  // Aim at the middle of the first row that has a pixel.
  const target = await page.evaluate(() => {
    const s = (window as any).__holi.scene.getScene('play');
    const i = s.level.pixels.findIndex((c: number) => c >= 0);
    return { x: s.cellRect(i).centerX, y: s.cellRect(i).centerY, expected: s.game2.balloonCells(i).length, remaining: s.game2.remaining };
  });
  expect(target.expected).toBeGreaterThan(0);
  await tap(target.x, target.y);
  await waitForPlay(page, 'balloon thrown', `!s.balloonArmed && s.game2.remaining === ${target.remaining - target.expected}`, 5_000, errors);
  expect(await aimShown()).toBe(false);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('holiflow.save.v1')!).balloons)).toBe(2);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `test-results/balloon-${test.info().project.name}.png` });
  expect(errors).toEqual([]);
});
