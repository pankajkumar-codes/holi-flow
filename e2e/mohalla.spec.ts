import { expect, test, type Page } from '@playwright/test';

/** Fake backend: a world board, mohalla create/join, and the mohalla's own board. */
async function mockBoards(page: Page, calls: string[], boardIds: string[]) {
  await page.route('https://api.holi.test/**', async (r) => {
    const req = r.request();
    const u = new URL(req.url());
    calls.push(`${req.method()} ${u.pathname}${u.search}`);
    if (u.pathname.endsWith('/board')) boardIds.push(req.headers()['x-device-id'] ?? '');
    let body: unknown = { ok: true };
    if (u.pathname === '/api/players/me') body = { nickname: JSON.parse(req.postData() ?? '{}').nickname };
    else if (u.pathname.endsWith('/board')) {
      body = u.searchParams.get('group')
        ? { rows: [{ rank: 1, nickname: 'Chotu', ticks: 900, rid: '0123456789abcdef' }, { rank: 2, nickname: 'राधा', ticks: 1200, me: true }] }
        : { rows: [{ rank: 1, nickname: 'Speedy', ticks: 600 }] };
    } else if (u.pathname === '/api/groups') body = { code: 'NEWG23' };
    else if (u.pathname.endsWith('/join')) body = { code: u.pathname.split('/')[3] };
    await r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  });
}

const seen = { version: 1, completed: { 'c1-00': { bestTicks: 50, at: '' } }, tips: { tut1: true, c9: true, taps3: true, block: true, full: true, last: true, stuck: true, jodi: true, cloud: true } };

test('an invite link joins a mohalla; the world board starts a new one', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const calls: string[] = [];
  const boardIds: string[] = []; // x-device-id header of every board request
  await mockBoards(page, calls, boardIds);
  await page.addInitScript((save) => localStorage.setItem('holiflow.save.v1', JSON.stringify(save)), seen);
  await page.goto('/?mohalla=ABC234');
  await page.waitForFunction(() => (window as any).__holi?.scene?.isActive('board'));
  expect(calls).toContain('POST /api/groups/ABC234/join');
  await expect.poll(() => calls.some((c) => c.includes('/board?') && c.includes('group=ABC234'))).toBe(true);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('holiflow.social')!).groups)).toEqual(['ABC234']);
  // The invite code is tidied out of the address bar.
  expect(new URL(page.url()).search).toBe('');
  await page.locator('#nickname').fill('Pinky');
  await page.locator('#nickname').press('Enter');
  await page.locator('#nickname').blur();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('holiflow.social')!).nickname)).toBe('Pinky');
  // Saved on the server too, then the board reloads.
  await expect.poll(() => calls.includes('PUT /api/players/me')).toBe(true);
  await expect.poll(() => calls.filter((c) => c.includes('/board?') && c.includes('group=ABC234')).length).toBeGreaterThan(1);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/mohalla-board-${test.info().project.name}.png` });

  // A blocked nickname is refused here, before it reaches the server.
  const puts = calls.filter((c) => c === 'PUT /api/players/me').length;
  await page.locator('#nickname').fill('chut1ya');
  await page.locator('#nickname').press('Enter');
  await expect(page.locator('#nickname')).toHaveValue('Pinky');
  expect(calls.filter((c) => c === 'PUT /api/players/me').length).toBe(puts);

  // Report another player's name: the flag on that row, then Report on the confirm card.
  const b0 = (await page.locator('canvas').boundingBox())!;
  const at = (x: number, y: number) => page.mouse.click(b0.x + (x / 720) * b0.width, b0.y + (y / 1280) * b0.height);
  await at(632, 276);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/mohalla-report-${test.info().project.name}.png` });
  await at(230, 720);
  await expect.poll(() => calls.some((c) => /^POST \/api\/daily\/\d+\/report$/.test(c))).toBe(true);

  // Then start a new mohalla from the world board.
  await page.evaluate(() => (window as any).__holi.scene.getScene('board').scene.restart({ day: 5, tab: 'world' }));
  await page.waitForFunction(() => (window as any).__holi.scene.isActive('board'));
  await expect.poll(() => calls.includes('GET /api/daily/5/board')).toBe(true);
  // The device id travels in a header, never in the address.
  expect(calls.some((c) => c.includes('me='))).toBe(false);
  expect(boardIds.length).toBeGreaterThan(0);
  expect(boardIds.every((id) => id.length >= 8)).toBe(true);
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + (1050 / 1280) * box.height);
  await expect.poll(() => calls.includes('POST /api/groups')).toBe(true);
  await expect.poll(() => calls.some((c) => c.startsWith('GET /api/daily/5/board?') && c.includes('group=NEWG23'))).toBe(true);
  // Leave tells the server, then shows the world board.
  await page.mouse.click(box.x + (495 / 720) * box.width, box.y + (1050 / 1280) * box.height);
  await expect.poll(() => calls.includes('POST /api/groups/NEWG23/leave')).toBe(true);
  // Leaving the board removes the nickname field from the page.
  await page.evaluate(() => (window as any).__holi.scene.getScene('board').scene.start('menu'));
  await expect(page.locator('#nickname')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a player whose name reports hid is told, and the field is cleared (QA3-6)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  let boards = 0;
  await page.route('https://api.holi.test/**', async (r) => {
    const u = new URL(r.request().url());
    let body: unknown = { ok: true };
    if (u.pathname.endsWith('/board')) {
      boards++;
      body = { rows: [{ rank: 1, nickname: 'Chotu', ticks: 900, rid: '0123456789abcdef' }, { rank: 2, nickname: 'Player', ticks: 1200, me: true, nameHidden: 'Pinky' }] };
    }
    await r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  });
  await page.addInitScript((save) => {
    localStorage.setItem('holiflow.save.v1', JSON.stringify(save));
    if (!localStorage.getItem('holiflow.social')) localStorage.setItem('holiflow.social', JSON.stringify({ nickname: 'Pinky', groups: [] }));
  }, seen);
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__holi?.scene?.isActive);
  await page.evaluate(() => {
    const g = (window as any).__holi;
    g.scene.getScenes(true).forEach((s: any) => g.scene.stop(s.scene.key));
    g.scene.start('board', {});
  });
  await page.waitForFunction(() => (window as any).__holi.scene.isActive('board'));
  const noteShown = () => page.evaluate(() => (window as any).__holi.scene.getScene('board').children.list.some((o: any) => o.type === 'Text' && /hidden after reports/.test(o.text)));
  await expect.poll(noteShown).toBe(true);
  await expect(page.locator('#nickname')).toHaveValue('');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('holiflow.social')!).nickname)).toBe('');
  // Said once: the board reloading later doesn't repeat it.
  await page.waitForTimeout(3200);
  await page.evaluate(() => (window as any).__holi.scene.getScene('board').refresh());
  await expect.poll(() => boards).toBeGreaterThan(1);
  await page.waitForTimeout(300);
  expect(await noteShown()).toBe(false);
  await page.screenshot({ path: `test-results/mohalla-hidden-${test.info().project.name}.png` });
  expect(errors).toEqual([]);
});
