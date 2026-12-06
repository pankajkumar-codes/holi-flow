import { setPlatform, type Platform } from './index';

/**
 * Web game portal adapters (Poki and CrazyGames). The portal is picked from the page's
 * host, or from ?portal=poki|crazygames for testing. Each adapter loads the portal's SDK,
 * reports gameplay start/stop and loading as the portal asks, and offers rewarded ads.
 * Spec rule: no ad after levels, so neither adapter ever shows an interstitial.
 */
export type PortalName = 'poki' | 'crazygames';

export const SDK_URL: Record<PortalName, string> = {
  poki: 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js',
  crazygames: 'https://sdk.crazygames.com/crazygames-sdk-v3.js',
};

export function detectPortal(search: string, hostname: string, referrer = ''): PortalName | null {
  const forced = new URLSearchParams(search).get('portal');
  if (forced === 'poki' || forced === 'crazygames') return forced;
  const where = `${hostname} ${referrer}`;
  if (/(^|\.)poki(-gdn)?\.(com|io|net)\b|poki-gdn/.test(where)) return 'poki';
  if (/crazygames\.|crazygames-/.test(where)) return 'crazygames';
  return null;
}

/** Called around ads so the game can mute and pause. */
export interface AdHooks {
  pause(): void;
  resume(): void;
}

interface PokiSDK {
  init(): Promise<void>;
  gameLoadingFinished(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  rewardedBreak(opts?: { size?: string; onStart?: () => void }): Promise<boolean>;
}

interface CrazySDK {
  init(): Promise<void>;
  environment: string;
  game: { gameplayStart(): void; gameplayStop(): void; happytime(): void; loadingStop(): void };
  ad: { requestAd(type: 'rewarded', cb: { adStarted?: () => void; adFinished?: () => void; adError?: (e: unknown) => void }): void };
}

/** Portals want start/stop in pairs; drop repeats so a double call never reaches them. */
function paired(start: () => void, stop: () => void) {
  let on = false;
  return {
    start: () => {
      if (!on) (on = true), start();
    },
    stop: () => {
      if (on) (on = false), stop();
    },
  };
}

export function pokiPlatform(sdk: PokiSDK, hooks: AdHooks): Platform {
  const play = paired(() => sdk.gameplayStart(), () => sdk.gameplayStop());
  return {
    name: 'poki',
    gameplayStart: play.start,
    gameplayStop: play.stop,
    happyTime() {},
    hasRewardedAds: () => true,
    async rewardedAd() {
      play.stop();
      hooks.pause();
      try {
        return await sdk.rewardedBreak({ size: 'small' });
      } catch {
        return false;
      } finally {
        hooks.resume();
      }
    },
    loadingFinished: () => sdk.gameLoadingFinished(),
  };
}

export function crazyPlatform(sdk: CrazySDK, hooks: AdHooks): Platform {
  const play = paired(() => sdk.game.gameplayStart(), () => sdk.game.gameplayStop());
  return {
    name: 'crazygames',
    gameplayStart: play.start,
    gameplayStop: play.stop,
    happyTime: () => sdk.game.happytime(),
    hasRewardedAds: () => true,
    rewardedAd() {
      play.stop();
      return new Promise<boolean>((resolve) => {
        const done = (ok: boolean) => {
          hooks.resume();
          resolve(ok);
        };
        sdk.ad.requestAd('rewarded', { adStarted: () => hooks.pause(), adFinished: () => done(true), adError: () => done(false) });
      });
    },
    loadingFinished: () => sdk.game.loadingStop(),
  };
}

function loadScript(src: string, doc: Document): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = doc.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`could not load ${src}`));
    doc.head.appendChild(s);
  });
}

/**
 * Detects a portal, loads and starts its SDK (giving up after `timeoutMs`, as the portals
 * ask: the game must load even if the SDK doesn't) and installs its adapter. Returns the
 * portal's name, or null on the plain web.
 */
export async function initPortal(hooks: AdHooks, timeoutMs = 4000, win: Window = window): Promise<PortalName | null> {
  const name = detectPortal(win.location.search, win.location.hostname, win.document.referrer);
  if (!name) return null;
  const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('portal SDK timed out')), timeoutMs));
  try {
    await Promise.race([loadScript(SDK_URL[name], win.document), timeout]);
    const w = win as unknown as { PokiSDK?: PokiSDK; CrazyGames?: { SDK: CrazySDK } };
    if (name === 'poki' && w.PokiSDK) {
      await Promise.race([w.PokiSDK.init(), timeout]);
      setPlatform(pokiPlatform(w.PokiSDK, hooks));
    } else if (name === 'crazygames' && w.CrazyGames) {
      await Promise.race([w.CrazyGames.SDK.init(), timeout]);
      setPlatform(crazyPlatform(w.CrazyGames.SDK, hooks));
    }
  } catch {
    // Ad blocker or slow network: play on as the plain web version.
  }
  return name;
}
