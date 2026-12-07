import type { Page } from '@playwright/test';
import type { Move } from '../src/core/solver';

/** Game ticks 4 ms apart in tests (normal play is 60 ms), so runs don't depend on runner speed. */
export const TEST_TICK_MS = 4;

/** Starts a level (or a Daily) and plays the given moves with the fast test clock. */
export async function autoplay(page: Page, start: { index: number; festival?: string } | { daily: number } | { custom: unknown }, moves: Move[]): Promise<void> {
  await page.evaluate(({ start, moves, tickMs }) => {
    const g = (window as any).__holi;
    g.scene.getScenes(true).forEach((s: any) => g.scene.stop(s.scene.key));
    g.scene.start('play', start);
    const tryStart = () => {
      const s = g.scene.getScene('play');
      if (s?.sys?.isActive() && s.game2) s.startAutoplay(moves, { tickMs });
      else setTimeout(tryStart, 20);
    };
    tryStart();
  }, { start, moves, tickMs: TEST_TICK_MS });
}

/**
 * Waits for the level to end. On timeout the error says whether the game was still moving
 * (slow runner) or stuck (a real bug): status, tick, moves left and pichkaris on the track.
 */
export async function waitForEnd(page: Page, timeout = 60_000): Promise<string> {
  try {
    await page.waitForFunction(() => (window as any).__holi.scene.getScene('play')?.game2?.status !== 'playing', undefined, { timeout });
  } catch (e) {
    const info = await page.evaluate(() => {
      const s = (window as any).__holi.scene.getScene('play');
      return { status: s?.game2?.status, tick: s?.game2?.tick, movesLeft: s?.autoplay?.length, onTrack: s?.game2?.track?.length, active: s?.sys?.isActive() };
    });
    throw new Error(`level did not end in ${timeout} ms: ${JSON.stringify(info)}\n${e}`);
  }
  return page.evaluate(() => (window as any).__holi.scene.getScene('play').game2.status);
}

/**
 * Waits until the win/lose sheet is up, then for its 240 ms slide-in. The sheet appears
 * on the game clock, which can lag the wall clock on a busy runner, so a fixed sleep alone
 * is not enough.
 */
export async function waitForSheet(page: Page, timeout = 30_000): Promise<void> {
  await page.waitForFunction(() => (window as any).__holi.scene.getScene('play')?.endShown, undefined, { timeout });
  await page.waitForTimeout(600);
}

/**
 * Waits for a condition on the play scene. On timeout, reports frame rate and game time,
 * because on a CPU-only runner the game clock can run far slower than the wall clock.
 */
export async function waitForPlay(page: Page, what: string, fn: string, timeout = 30_000, errors: string[] = []): Promise<void> {
  try {
    await page.waitForFunction(`(() => { const s = window.__holi.scene.getScene('play'); return !!(s && (${fn})); })()`, undefined, { timeout });
  } catch (e) {
    const info = await page.evaluate(() => {
      const g = (window as any).__holi;
      const s = g.scene.getScene('play');
      const texts = s?.children?.list?.filter((o: any) => o.type === 'Text' && o.visible && o.text).map((o: any) => o.text).slice(-8);
      return { levelIndex: s?.levelIndex, endShown: s?.endShown, texts, gsi: document.querySelectorAll('#gsi').length, gameTime: Math.round(s?.time?.now ?? -1), fps: Math.round(g.loop.actualFps), active: g.scene.getScenes(true).map((x: any) => x.scene.key) };
    });
    throw new Error(`timed out waiting for ${what}: ${JSON.stringify(info)} pageErrors=${JSON.stringify(errors)}\n${e}`);
  }
}
