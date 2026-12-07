import { expect, test } from '@playwright/test';
import { waitForPlay } from './helpers';

const seen = { version: 1, completed: { 'c1-00': { bestTicks: 50, at: '' } }, tips: { tut1: true, c9: true, taps3: true, block: true, full: true, last: true, stuck: true, jodi: true, cloud: true, balloon: true } };

test('a sideways phone shows "turn upright" and the level waits (QA3-7)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript((save) => localStorage.setItem('holiflow.save.v1', JSON.stringify(save)), seen);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__holi?.scene?.isActive);
  await page.evaluate(() => {
    const g = (window as any).__holi;
    g.scene.getScenes(true).forEach((s: any) => g.scene.stop(s.scene.key));
    g.scene.start('play', { index: 1 });
  });
  await waitForPlay(page, 'level 2', 's.sys.isActive() && s.levelIndex === 1', 30_000, errors);
  await expect(page.locator('#rotate')).toBeHidden();
  expect(await page.evaluate(() => (window as any).__holi.isPaused)).toBe(false);

  // Turn sideways: the cover shows and the game stops ticking.
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('#rotate')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as any).__holi.isPaused)).toBe(true);
  const frame = await page.evaluate(() => (window as any).__holi.scene.getScene('play').time.now);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as any).__holi.scene.getScene('play').time.now)).toBe(frame);
  await page.screenshot({ path: `test-results/rotate-${test.info().project.name}.png` });

  // Upright again: the level carries on where it was.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#rotate')).toBeHidden();
  await expect.poll(() => page.evaluate(() => (window as any).__holi.isPaused)).toBe(false);
  await expect.poll(() => page.evaluate(() => (window as any).__holi.scene.getScene('play').time.now)).toBeGreaterThan(frame);
  expect(await page.evaluate(() => (window as any).__holi.scene.getScene('play').levelIndex)).toBe(1);
  expect(errors).toEqual([]);
});

test('the dhol music stops under the sideways cover and comes back upright', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'same on both; one project keeps CI short');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript((save) => localStorage.setItem('holiflow.save.v1', JSON.stringify(save)), seen);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__holi?.scene?.isActive('menu'));
  // Browsers start audio only after a gesture: tap an empty spot at the top of the menu.
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + 6);
  const playing = () => page.evaluate(() => (window as any).__holiMusic());
  await expect.poll(playing).toBe(true);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(playing).toBe(false);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(playing).toBe(true);
  expect(errors).toEqual([]);
});
