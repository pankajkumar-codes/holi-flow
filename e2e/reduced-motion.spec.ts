import { expect, test } from '@playwright/test';
import { waitForPlay } from './helpers';

test.use({ reducedMotion: 'reduce' });

test('with reduced motion the level 1 coach stays still and the settings sheet fades in place', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'one screen size is enough for this check');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__holi?.scene?.isActive);
  await page.evaluate(() => {
    const g = (window as any).__holi;
    g.scene.getScenes(true).forEach((s: any) => g.scene.stop(s.scene.key));
    g.scene.start('play', { index: 0 });
  });
  await waitForPlay(page, 'level 1 coach', 's.sys.isActive() && s.coach && s.coach.layer', 30_000, errors);

  // Nothing in the play scene loops forever: no pulsing ring, no bouncing finger.
  const looping = async () =>
    page.evaluate(() => {
      const s = (window as any).__holi.scene.getScene('play');
      return s.tweens.getTweens().filter((t: any) => (t.data ?? []).some((d: any) => d.repeat === -1)).length;
    });
  expect(await looping()).toBe(0);
  await page.evaluate(() => (window as any).__holi.scene.getScene('play').coach.showHand?.());
  await page.waitForTimeout(500);
  expect(await looping()).toBe(0);

  // The "these squares are left" hint dims the squares instead of growing them.
  const scaling = await page.evaluate(() => {
    const s = (window as any).__holi.scene.getScene('play');
    s.pulseHints();
    return s.tweens.getTweens().filter((t: any) => (t.data ?? []).some((d: any) => String(d.key).startsWith('scale'))).length;
  });
  expect(scaling).toBe(0);

  // The settings sheet never slides: it starts in place and only fades.
  const ys = await page.evaluate(async () => {
    const s = (window as any).__holi.scene.getScene('play');
    const before = new Set(s.children.list);
    const gear = s.children.list.find((o: any) => o.type === 'Container' && o.x === 656 && o.y === 72 && o.input);
    gear.emit('pointerdown');
    const sheet = s.children.list.find((o: any) => !before.has(o) && o.type === 'Container' && o.depth === 60);
    const first = sheet?.y;
    await new Promise((r) => setTimeout(r, 400));
    return { found: !!sheet, first, later: sheet?.y, alpha: sheet?.alpha };
  });
  expect(ys).toMatchObject({ found: true, first: 0, later: 0 });
  expect(ys.alpha).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
