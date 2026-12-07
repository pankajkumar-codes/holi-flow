import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { solve } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import { autoplay, waitForEnd, waitForSheet } from './helpers';

const LEVELS = levels as LevelData[];

test('after a win, Share picture saves a PNG of the finished picture', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the same on both; one project keeps CI short');
  await page.addInitScript(() => {
    localStorage.setItem('holiflow.save.v1', JSON.stringify({ version: 1, completed: { 'c1-00': { bestTicks: 50, at: '' } }, tips: { tut1: true, c9: true, taps3: true, block: true, full: true, last: true, stuck: true } }));
  });
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__holi?.scene?.isActive);
  await autoplay(page, { index: 2 }, solve(LEVELS[2]).moves);
  expect(await waitForEnd(page)).toBe('won');
  await waitForSheet(page);
  const box = (await page.locator('canvas').boundingBox())!;
  const download = page.waitForEvent('download');
  // Find "Share picture" by name (sheets tween in, so wait for it to settle). No share sheet in a test browser, so it downloads.
  const at = async () => page.evaluate(() => {
    const list = (window as any).__holi.scene.getScene('play').children.list.flatMap((o: any) => [o, ...(o.list ?? [])]);
    const b = list.find((o: any) => o.name === 'share-picture');
    if (!b) return null;
    const m = b.getWorldTransformMatrix();
    return { x: m.tx, y: m.ty };
  });
  await expect.poll(async () => JSON.stringify(await at())).not.toBe('null');
  let p = (await at())!;
  await expect.poll(async () => { const q = (await at())!; const same = q.x === p.x && q.y === p.y; p = q; return same; }).toBe(true);
  await page.mouse.click(box.x + (p.x / 720) * box.width, box.y + (p.y / 1280) * box.height);
  const file = await download;
  expect(file.suggestedFilename()).toBe(`holi-flow-${LEVELS[2].id}.png`);
  const path = await file.path();
  const bytes = readFileSync(path);
  expect(bytes.subarray(1, 4).toString()).toBe('PNG');
  await file.saveAs(`test-results/share-card-${info.project.name}.png`);
});
