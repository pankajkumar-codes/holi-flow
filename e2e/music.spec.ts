import { expect, test } from '@playwright/test';

test('Sound row switches between off, effects and music, and the music loop runs', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'settings are the same on both; one project keeps CI short');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    if (!localStorage.getItem('holiflow.save.v1')) {
      localStorage.setItem('holiflow.save.v1', JSON.stringify({ version: 1, completed: {}, tips: { tut1: true, c9: true, taps3: true, block: true, full: true, last: true, stuck: true, jodi: true, cloud: true } }));
    }
  });
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__holi?.scene?.isActive('menu'));
  const tapLogical = async (x: number, y: number) => {
    const box = (await page.locator('canvas').boundingBox())!;
    await page.mouse.click(box.x + (x / 720) * box.width, box.y + (y / 1280) * box.height);
  };
  await page.waitForTimeout(300);
  // First tap starts audio (browsers need a gesture); then open Settings.
  await tapLogical(600, 1228);
  await page.waitForTimeout(500);
  const settings = () => page.evaluate(() => JSON.parse(localStorage.getItem('holiflow.save.v1')!).settings);
  // Sound row: sheet top 150 (sign-in row shown in this build) + 260. Segments at x 363 / 490 / 617.
  const playing = () => page.evaluate(() => (window as any).__holiMusic());
  await expect.poll(playing).toBe(true);
  await tapLogical(490, 410);
  await expect.poll(async () => (await settings()).music).toBe(false);
  expect(await playing()).toBe(false);
  expect((await settings()).sound).toBe(true);
  await tapLogical(363, 410);
  await expect.poll(async () => (await settings()).sound).toBe(false);
  await tapLogical(617, 410);
  await expect.poll(async () => (await settings()).music).toBe(true);
  await expect.poll(playing).toBe(true);
  expect((await settings()).sound).toBe(true);
  await page.screenshot({ path: 'test-results/settings-sound.png' });
  expect(errors).toEqual([]);
});
