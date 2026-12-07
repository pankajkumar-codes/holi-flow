import { expect, test, type Page } from '@playwright/test';
import levels from '../src/levels/levels.json' with { type: 'json' };
import { solve } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import { autoplay, waitForEnd, waitForPlay, waitForSheet } from './helpers';

const LEVELS = levels as LevelData[];

/** Fake Google Identity Services: renders a button that "signs in" when clicked. */
const FAKE_GIS = `window.google = { accounts: { id: {
  initialize(o) { window.__gisCb = o.callback; },
  renderButton(el) { const b = document.createElement('button'); b.id = 'gsi'; b.textContent = 'Continue with Google';
    b.style.cssText = 'width:300px;height:44px;border-radius:22px;background:#1a73e8;color:#fff;border:0;font:16px sans-serif';
    b.onclick = () => window.__gisCb({ credential: 'good:tester' }); el.appendChild(b); } } } };`;

async function mockBackend(page: Page, calls: { method: string; path: string; auth: string | null }[]) {
  await page.route('https://accounts.google.com/gsi/client', (r) => r.fulfill({ contentType: 'text/javascript', body: FAKE_GIS }));
  await page.route('https://api.holi.test/**', async (r) => {
    const req = r.request();
    const path = new URL(req.url()).pathname;
    calls.push({ method: req.method(), path, auth: req.headers()['authorization'] ?? null });
    const body = path === '/api/auth/google'
      ? { token: 'a'.repeat(64), email: 'tester@example.com', deviceId: 'device-000000000001', progress: { ...JSON.parse(req.postData() ?? '{}').progress } }
      : { ok: true, deleted: true, progress: {} };
    await r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  });
}

test('asks to sign up after the 5th picture, signs in, then deletes the account', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const calls: { method: string; path: string; auth: string | null }[] = [];
  await mockBackend(page, calls);
  // Four pictures already done, tutorial tips seen.
  await page.addInitScript((ids: string[]) => {
    if (localStorage.getItem('seeded')) return;
    localStorage.setItem('seeded', '1');
    const completed = Object.fromEntries(ids.map((id) => [id, { bestTicks: 50, at: '' }]));
    localStorage.setItem('holiflow.save.v1', JSON.stringify({ version: 1, completed, tips: { tut1: true, c9: true, taps3: true, block: true, full: true, last: true, stuck: true, jodi: true, cloud: true, balloon: true } }));
  }, LEVELS.slice(0, 4).map((l) => l.id));
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__holi?.scene?.isActive);
  const moves = solve(LEVELS[4]).moves;
  await autoplay(page, { index: 4 }, moves);
  expect(await waitForEnd(page)).toBe('won');
  await waitForSheet(page);
  // Tap "Next" on the win sheet (logical 360,1050 on the 720x1280 canvas).
  const tapLogical = async (x: number, y: number) => {
    const box = (await page.locator('canvas').boundingBox())!;
    await page.mouse.click(box.x + (x / 720) * box.width, box.y + (y / 1280) * box.height);
  };
  await tapLogical(360, 1050);
  await expect(page.locator('#gsi')).toBeVisible();
  await page.screenshot({ path: `test-results/signup-${test.info().project.name}.png` });
  await page.locator('#gsi').click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('holiflow.account'))).toContain('tester@example.com');
  expect(await page.evaluate(() => localStorage.getItem('holiflow.device'))).toBe('device-000000000001');
  const signIn = calls.find((c) => c.path === '/api/auth/google');
  expect(signIn).toBeTruthy();
  // After the sheet closes, the next level starts; sign-up is not asked again.
  // The sheet closes as soon as sign-in succeeds; the wait allows for a slow game clock on CPU-only runners.
  await waitForPlay(page, 'level 6 to start', 's.levelIndex === 5', 30_000, errors);
  // The confirmation shows as a toast on the next level.
  await waitForPlay(page, 'the "Saved!" toast', "s.children.list.some((o) => o.type === 'Text' && o.visible && o.text.startsWith('Saved!'))", 10_000, errors);
  await expect(page.locator('#gsi')).toHaveCount(0);

  // Delete my account from Settings sends the session token and wipes local data.
  await page.waitForTimeout(800);
  await tapLogical(656, 72); // gear
  await page.waitForTimeout(600);
  await page.screenshot({ path: `test-results/settings-account-${test.info().project.name}.png` });
  // Find the "Delete my account" row (its height depends on which settings rows show).
  const delY: number = await page.evaluate(() => {
    const walk = (o: any): any[] => [o, ...((o.list ?? []) as any[]).flatMap(walk)];
    const all = (window as any).__holi.scene.getScene('play').children.list.flatMap(walk);
    const t = all.find((o: any) => o.type === 'Text' && o.text === 'Delete my account');
    return t.y + (t.parentContainer?.y ?? 0);
  });
  await tapLogical(360, delY);
  await page.waitForTimeout(200);
  await tapLogical(360, delY);
  await expect.poll(() => calls.some((c) => c.method === 'DELETE' && c.path === '/api/me' && c.auth === `Bearer ${'a'.repeat(64)}`)).toBe(true);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('holiflow.account'))).toBeNull();
  expect(errors).toEqual([]);
});
