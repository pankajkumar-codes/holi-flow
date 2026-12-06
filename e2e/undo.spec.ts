import { expect, test } from '@playwright/test';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { Game } from '../src/core/engine';
import { replay, type Move } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import { autoplay, waitForEnd, waitForSheet, waitForPlay } from './helpers';

const LEVELS = levels as LevelData[];

/** A seeded random player that fills the track until it gets stuck. */
function losingMoves(level: LevelData): Move[] {
  for (let seed = 1; seed < 500; seed++) {
    let r = seed;
    const rand = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
    const g = new Game(level);
    const moves: Move[] = [];
    while (g.status === 'playing' && g.tick < 5000) {
      const open = [...g.lanes.keys()].filter((i) => g.canDeploy(i));
      if (open.length && (g.track.length === 0 || rand() < 0.5)) {
        const lane = open[Math.floor(rand() * open.length)];
        moves.push({ tick: g.tick, lane });
        g.deploy(lane);
      }
      if (g.track.length) g.step();
    }
    if (g.status === 'lost' && replay(level, moves).status === 'lost') return moves;
  }
  throw new Error('no losing line found');
}

test('Undo on the Stuck sheet rewinds one pichkari and play goes on', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('seeded', '1');
    localStorage.setItem('holiflow.save.v1', JSON.stringify({ version: 1, completed: {}, tips: { tut1: true, c9: true, taps3: true, block: true, full: true, last: true, stuck: true, jodi: true, cloud: true, balloon: true } }));
  });
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__holi?.scene?.isActive);
  const index = 6;
  const moves = losingMoves(LEVELS[index]);
  await autoplay(page, { index }, moves);
  expect(await waitForEnd(page)).toBe('lost');
  await waitForSheet(page);
  await page.screenshot({ path: `test-results/undo-stuck-${test.info().project.name}.png` });
  const box = (await page.locator('canvas').boundingBox())!;
  // "Undo last" sits left of "Try again" (logical 225,1080).
  await page.mouse.click(box.x + (225 / 720) * box.width, box.y + (1080 / 1280) * box.height);
  await waitForPlay(page, 'undo restart', `s.game2.status === 'playing' && s.moveLog.length === ${moves.length - 1}`, 30_000, errors);
  const state = await page.evaluate(() => {
    const s = (window as any).__holi.scene.getScene('play');
    return { tick: s.game2.tick, onTrack: s.game2.track.length, views: s.shooters.size };
  });
  expect(state.tick).toBe(moves[moves.length - 1].tick);
  // Every pichkari still on the track is drawn.
  expect(state.views).toBe(state.onTrack);
  await page.screenshot({ path: `test-results/undo-after-${test.info().project.name}.png` });
  // The track waits for the player; a tap on the board carries on.
  await page.mouse.click(box.x + box.width / 2, box.y + (520 / 1280) * box.height);
  await waitForPlay(page, 'play resumes', `s.game2.tick > ${state.tick} || s.game2.status !== 'playing'`, 30_000, errors);
  expect(errors).toEqual([]);
});

test('the Daily Rang Stuck sheet has no Undo', async ({ page }) => {
  const { dailyLevel } = await import('../src/core/daily');
  await page.addInitScript(() => {
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('seeded', '1');
    localStorage.setItem('holiflow.save.v1', JSON.stringify({ version: 1, completed: {}, tips: { tut1: true, c9: true, taps3: true, block: true, full: true, last: true, stuck: true, jodi: true, cloud: true, balloon: true } }));
  });
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__holi?.scene?.isActive);
  const n = 5;
  await autoplay(page, { daily: n }, losingMoves(dailyLevel(n)));
  expect(await waitForEnd(page)).toBe('lost');
  await waitForSheet(page);
  const texts: string[] = await page.evaluate(() =>
    (window as any).__holi.scene.getScene('play').children.list.flatMap((o: any) => [o, ...(o.list ?? [])]).flatMap((o: any) => [o, ...(o.list ?? [])]).filter((o: any) => o.type === 'Text').map((o: any) => o.text));
  expect(texts).toContain('Try again');
  expect(texts).not.toContain('Undo last');
});
