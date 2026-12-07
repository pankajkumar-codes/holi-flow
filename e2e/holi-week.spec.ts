import { expect, test } from '@playwright/test';
import festivals from '../src/levels/festivals.json' with { type: 'json' };
import { solve } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import { autoplay, waitForEnd, waitForPlay, waitForSheet } from './helpers';

const HOLI = (festivals as (LevelData & { festival: string; reward?: true })[]).filter((l) => l.festival === 'holi');

test('Holi pack opens day by day, and a seventh play day opens the reward picture', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  // Six days already played this season (it starts 15 March 2027); 21 March is its seventh day.
  const six = ['2027-03-15', '2027-03-16', '2027-03-17', '2027-03-18', '2027-03-19', '2027-03-20'];
  await page.addInitScript((days) => {
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('seeded', '1');
    localStorage.setItem('holiflow.save.v1', JSON.stringify({ version: 1, completed: { 'c1-00': { bestTicks: 50, at: '' } }, festivalDays: { 'holi-2027': days }, tips: { tut1: true, c9: true, taps3: true, block: true, full: true, last: true, stuck: true, jodi: true, cloud: true } }));
  }, six);
  await page.goto('/?festivalDate=2027-03-21T12:00:00Z');
  await page.waitForFunction(() => (window as any).__holi?.scene?.isActive('menu'));
  const box = (await page.locator('canvas').boundingBox())!;
  const tap = (x: number, y: number) => page.mouse.click(box.x + (x / 720) * box.width, box.y + (y / 1280) * box.height);
  await tap(360, 172);
  await page.waitForFunction(() => (window as any).__holi.scene.isActive('festival'));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/holi-pack-before-${test.info().project.name}.png` });
  const openTiles = () =>
    page.evaluate(() => (window as any).__holi.scene.getScene('festival').children.list.filter((o: any) => o.name?.startsWith('fest-')).map((o: any) => o.name.slice(5)));
  // Four pictures open on day 1 and one more each day: ten on day 7. The reward is still shut.
  expect(await openTiles()).toEqual(HOLI.slice(0, 10).map((l) => l.id));

  // First tile (top-left of the 4-column grid, under the Holi week strip).
  await tap(118, 400);
  await waitForPlay(page, 'Holi picture', `s.sys.isActive() && s.level.id === '${HOLI[0].id}'`, 30_000, errors);
  await autoplay(page, { festival: 'holi', index: 0 }, solve(HOLI[0]).moves);
  expect(await waitForEnd(page)).toBe('won');
  await waitForSheet(page);
  const days = await page.evaluate(() => JSON.parse(localStorage.getItem('holiflow.save.v1')!).festivalDays['holi-2027']);
  expect(days).toHaveLength(7);
  expect(days).toContain('2027-03-21');

  await page.evaluate(() => (window as any).__holi.scene.getScene('play').scene.start('festival', { id: 'holi' }));
  await page.waitForFunction(() => (window as any).__holi.scene.isActive('festival'));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/holi-pack-after-${test.info().project.name}.png` });
  expect(await openTiles()).toEqual([...HOLI.slice(0, 10), HOLI[HOLI.length - 1]].map((l) => l.id));
  expect(errors).toEqual([]);
});

test('in a mohalla, a Holi picture counts for the mohalla challenge', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const sent: { path: string; body: any }[] = [];
  await page.route('https://api.holi.test/**', async (r) => {
    const u = new URL(r.request().url());
    sent.push({ path: `${r.request().method()} ${u.pathname}${u.search}`, body: JSON.parse(r.request().postData() ?? 'null') });
    const body = u.pathname.endsWith('/board')
      ? { total: 3, goal: 20, rows: [{ nickname: 'Chotu', pictures: 2 }, { nickname: 'Player', pictures: 1, me: true }] }
      : { pictures: 1 };
    await r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  });
  await page.addInitScript(() => {
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('seeded', '1');
    localStorage.setItem('holiflow.social', JSON.stringify({ nickname: '', groups: ['ABC234'] }));
    localStorage.setItem('holiflow.save.v1', JSON.stringify({ version: 1, completed: { 'c1-00': { bestTicks: 50, at: '' } }, tips: { tut1: true, c9: true, taps3: true, block: true, full: true, last: true, stuck: true, jodi: true, cloud: true } }));
  });
  await page.goto('/?festivalDate=2027-03-21T12:00:00Z');
  await page.waitForFunction(() => (window as any).__holi?.scene?.isActive('menu'));
  await page.evaluate(() => (window as any).__holi.scene.getScene('menu').scene.start('festival', { id: 'holi' }));
  await page.waitForFunction(() => (window as any).__holi.scene.isActive('festival'));
  await expect.poll(() => sent.some((s) => s.path === 'GET /api/festival/holi-2027/board?group=ABC234')).toBe(true);
  const texts = () => page.evaluate(() => (window as any).__holi.scene.getScene('festival').children.list.filter((o: any) => o.type === 'Text').map((o: any) => o.text));
  await expect.poll(texts).toContain('3 of 20 pictures');
  await page.waitForTimeout(200);
  await page.screenshot({ path: `test-results/holi-mohalla-${test.info().project.name}.png` });

  await page.evaluate(() => (window as any).__holi.scene.getScene('festival').scene.start('play', { festival: 'holi', index: 1 }));
  await waitForPlay(page, 'Holi picture', `s.sys.isActive() && s.level.id === '${HOLI[1].id}'`, 30_000, errors);
  const moves = solve(HOLI[1]).moves;
  await autoplay(page, { festival: 'holi', index: 1 }, moves);
  expect(await waitForEnd(page)).toBe('won');
  await expect.poll(() => sent.find((s) => s.path === 'POST /api/festival/holi-2027/result')?.body?.levelId).toBe(HOLI[1].id);
  expect(sent.find((s) => s.path === 'POST /api/festival/holi-2027/result')!.body.moves).toHaveLength(moves.length);
  expect(errors).toEqual([]);
});
