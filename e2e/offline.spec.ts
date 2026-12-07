import { expect, test } from '@playwright/test';

// The rest of the suite blocks service workers so they can't cache between steps; this test needs one.
test.use({ serviceWorkers: 'allow' });

test('plays offline after the first visit, and Settings offers Install', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'phone', 'install and offline matter on phones; one project keeps CI short');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    if (!localStorage.getItem('holiflow.save.v1')) {
      localStorage.setItem('holiflow.save.v1', JSON.stringify({ version: 1, completed: {}, tips: { tut1: true, c9: true, taps3: true, block: true, full: true, last: true, stuck: true, jodi: true, cloud: true } }));
    }
  });
  await page.goto('/');
  // Wait until the service worker has cached everything and controls the page.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 15_000 }).toBe(true);
  expect(await page.evaluate(() => fetch('./manifest.webmanifest').then((r) => r.json()).then((m) => m.name))).toBe('Holi Flow');

  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => (window as any).__holi?.scene?.isActive('menu'), undefined, { timeout: 20_000 });
  // A level still starts with no network.
  await page.evaluate(() => {
    const g = (window as any).__holi;
    g.scene.stop('menu');
    g.scene.start('play', { index: 1 });
  });
  await page.waitForFunction(() => !!(window as any).__holi.scene.getScene('play')?.game2, undefined, { timeout: 20_000 });
  await context.setOffline(false);

  // Pretend Chrome said the page can be installed, then open Settings from the home screen.
  await page.evaluate(() => {
    const g = (window as any).__holi;
    g.scene.getScenes(true).forEach((s: any) => g.scene.stop(s.scene.key));
    g.scene.start('menu');
    const e = new Event('beforeinstallprompt') as any;
    e.prompt = async () => {};
    e.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(e);
  });
  await page.waitForFunction(() => (window as any).__holi.scene.isActive('menu'));
  const tapLogical = async (x: number, y: number) => {
    const box = (await page.locator('canvas').boundingBox())!;
    await page.mouse.click(box.x + (x / 720) * box.width, box.y + (y / 1280) * box.height);
  };
  await page.waitForTimeout(300);
  await tapLogical(600, 1228);
  const pos = async () =>
    page.evaluate(() => {
      const s = (window as any).__holi.scene.getScene('menu');
      const find = (list: any[]): any => list.map((o) => (o.name === 'install' ? o : o.list ? find(o.list) : null)).find(Boolean);
      const b = find(s.children.list);
      return b ? { x: b.x + (b.parentContainer?.x ?? 0), y: b.y + (b.parentContainer?.y ?? 0) } : null;
    });
  await expect.poll(async () => (await pos())?.y ?? 9999).toBeLessThan(1280);
  await page.waitForTimeout(400);
  const p = (await pos())!;
  await tapLogical(p.x, p.y);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const has = (list: any[]): boolean => list.some((o) => (o.type === 'Text' && /Installed/.test(o.text)) || (o.list && has(o.list)));
        return has((window as any).__holi.scene.getScene('menu').children.list);
      }),
    )
    .toBe(true);
  await page.screenshot({ path: 'test-results/offline-install.png' });
  expect(errors).toEqual([]);
});
