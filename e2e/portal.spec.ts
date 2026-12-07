import { expect, test } from '@playwright/test';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { Game } from '../src/core/engine';
import { replay, solve, type Move } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import { autoplay, waitForEnd, waitForPlay, waitForSheet } from './helpers';

const LEVELS = levels as LevelData[];

// A stand-in Poki SDK that records every call.
const FAKE_POKI = `window.__poki = []; window.PokiSDK = {
  init: () => (window.__poki.push('init'), Promise.resolve()),
  gameLoadingFinished: () => window.__poki.push('loaded'),
  gameplayStart: () => window.__poki.push('start'),
  gameplayStop: () => window.__poki.push('stop'),
  rewardedBreak: () => Promise.resolve(true),
  commercialBreak: () => (window.__poki.push('commercial'), Promise.resolve()),
};`;

test('on Poki: loads the SDK, reports loading and gameplay, and never shows a break after a level', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the same on both; one project keeps CI short');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('https://game-cdn.poki.com/scripts/v2/poki-sdk.js', (r) => r.fulfill({ contentType: 'text/javascript', body: FAKE_POKI }));
  // A returning player, so the game opens on the home screen (not straight into level 1).
  await page.addInitScript(() => {
    localStorage.setItem('holiflow.save.v1', JSON.stringify({ version: 1, completed: { l001: { bestTicks: 50, at: '' } }, tips: { tut1: true, c9: true, taps3: true, block: true, full: true, last: true, stuck: true, jodi: true, cloud: true } }));
  });
  await page.goto('/?portal=poki');
  await page.waitForFunction(() => !!(window as any).__holi?.scene?.isActive);
  await expect.poll(() => page.evaluate(() => (window as any).__poki)).toEqual(['init', 'loaded']);
  await autoplay(page, { index: 1 }, solve(LEVELS[1]).moves);
  expect(await waitForEnd(page)).toBe('won');
  const calls: string[] = await page.evaluate(() => (window as any).__poki);
  expect(calls.slice(2)).toEqual(['start', 'stop']);
  expect(calls).not.toContain('commercial');
  expect(errors).toEqual([]);
});

test('if the portal SDK is blocked, the game still loads', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the same on both; one project keeps CI short');
  await page.route('https://sdk.crazygames.com/**', (r) => r.abort());
  await page.goto('/?portal=crazygames');
  await page.waitForFunction(() => (window as any).__holi?.scene?.isActive('menu') || (window as any).__holi?.scene?.isActive('play'), undefined, { timeout: 15_000 });
});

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

const SAVE = { version: 1, balloons: 1, completed: { l001: { bestTicks: 50, at: '' } }, tips: { tut1: true, c9: true, taps3: true, block: true, full: true, last: true, stuck: true, jodi: true, cloud: true, balloon: true } };
const adOfferShown = `(() => { const has = (o) => (o.type === 'Text' && o.text.includes('Watch an ad')) || !!o.list?.some(has); return window.__holi.scene.getScene('play').children.list.some(has); })()`;

test('on a portal the Stuck sheet offers one optional ad: a balloon and a step back', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the same on both; one project keeps CI short');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('https://game-cdn.poki.com/scripts/v2/poki-sdk.js', (r) => r.fulfill({ contentType: 'text/javascript', body: FAKE_POKI.replace('rewardedBreak: () =>', "rewardedBreak: () => (window.__poki.push('rewarded'), ") .replace('Promise.resolve(true),', 'Promise.resolve(true)),') }));
  await page.addInitScript((save) => {
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('seeded', '1');
    localStorage.setItem('holiflow.save.v1', JSON.stringify(save));
  }, SAVE);
  await page.goto('/?portal=poki');
  await page.waitForFunction(() => !!(window as any).__holi?.scene?.isActive);
  const index = 6;
  const moves = losingMoves(LEVELS[index]);
  await autoplay(page, { index }, moves);
  expect(await waitForEnd(page)).toBe('lost');
  await waitForSheet(page);
  await page.screenshot({ path: `test-results/ad-offer-${info.project.name}.png` });
  expect(await page.evaluate(adOfferShown)).toBe(true);
  const box = (await page.locator('canvas').boundingBox())!;
  // The offer sits under Undo / Try again (logical 360,1090).
  await page.mouse.click(box.x + box.width / 2, box.y + (1090 / 1280) * box.height);
  await waitForPlay(page, 'restart after the ad', `s.game2.status === 'playing' && s.moveLog.length === ${moves.length - 1}`, 30_000, errors);
  expect(await page.evaluate(() => (window as any).__poki)).toContain('rewarded');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('holiflow.save.v1')!).balloons)).toBe(2);
  expect(errors).toEqual([]);
});

test('off portals the Stuck sheet has no ad offer', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the same on both; one project keeps CI short');
  await page.addInitScript((save) => localStorage.setItem('holiflow.save.v1', JSON.stringify(save)), SAVE);
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__holi?.scene?.isActive);
  await autoplay(page, { index: 6 }, losingMoves(LEVELS[6]));
  expect(await waitForEnd(page)).toBe('lost');
  await waitForSheet(page);
  expect(await page.evaluate(adOfferShown)).toBe(false);
});
