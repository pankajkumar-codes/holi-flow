import { expect, test } from '@playwright/test';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { solve } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import { autoplay, waitForEnd } from './helpers';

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
