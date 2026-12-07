import { expect, test } from '@playwright/test';
import { buildAndCheck } from '../src/core/editorTools';
import { solve } from '../src/core/solver';
import { autoplay, waitForEnd, waitForPlay } from './helpers';

test('index.html?editor=1 play-tests the level saved by the editor', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one size is enough for a developer tool');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const r = buildAndCheck({ id: 'ed-1', name: 'Editor kite', rows: ['..MM..', '.MMYY.', 'MMYYGG', '.YYGG.', '..GG..'] },
    { lanes: 2, slots: 3, minShots: 3, maxShots: 6, clouds: 0, seed: 1, tries: 30 });
  expect(r.solved).toBe(true);
  await page.addInitScript((lvl) => localStorage.setItem('holiflow.editor.level', lvl), JSON.stringify(r.level));
  await page.goto('/?editor=1');
  await page.waitForFunction(() => !!(window as any).__holi?.scene?.isActive);
  await waitForPlay(page, 'editor level', "s.sys.isActive() && s.level.id === 'ed-1'", 30_000, errors);
  // Win through the normal path; nothing is saved.
  await autoplay(page, { custom: r.level }, solve(r.level!).moves);
  expect(await waitForEnd(page)).toBe('won');
  const completed = await page.evaluate(() => JSON.parse(localStorage.getItem('holiflow.save.v1') ?? '{}').completed ?? {});
  expect(completed['ed-1']).toBeUndefined();
  expect(errors).toEqual([]);
});

test('index.html?editor=1 with a broken saved level opens the normal game instead', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one size is enough for a developer tool');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem('holiflow.editor.level', JSON.stringify({ id: 'bad', name: 'Bad', width: 3, height: 3, pixels: [0], lanes: [] })));
  await page.goto('/?editor=1');
  await page.waitForFunction(() => !!(window as any).__holi?.scene?.isActive);
  await page.waitForFunction(() => (window as any).__holi.scene.getScenes(true).some((s: any) => s.scene.key === 'menu' || s.scene.key === 'play'));
  await page.waitForTimeout(500);
  const level = await page.evaluate(() => (window as any).__holi.scene.getScene('play')?.level?.id ?? null);
  expect(level).not.toBe('bad');
  expect(errors).toEqual([]);
});
