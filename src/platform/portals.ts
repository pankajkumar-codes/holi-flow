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

/**
 * Both portals serve the build from their own CDN, so the page's hostname is enough. The
 * referrer is deliberately ignored: a player who follows a link from poki.com to our own
 * site must not get Poki's SDK loaded on our domain.
 */
export function detectPortal(search: string, hostname: string): PortalName | null {
  const forced = new URLSearchParams(search).get('portal');
  if (forced === 'poki' || forced === 'crazygames') return forced;
  if (/(^|\.)poki(-gdn)?\.(com|io|net)$/.test(hostname)) return 'poki';
  if (/(^|\.)crazygames\.(com|io|net)$/.test(hostname)) return 'crazygames';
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
  game: { gameplayStart(): void; gameplayStop(): void; happytime(): void; loadingStart(): void; loadingStop(): void };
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
    isOn: () => on,
  };
}

/** `ads` is false when PokiSDK.init() rejected (an ad blocker): Poki still wants the events. */
export function pokiPlatform(sdk: PokiSDK, hooks: AdHooks, ads = true): Platform {
  const play = paired(() => sdk.gameplayStart(), () => sdk.gameplayStop());
  return {
    name: 'poki',
    gameplayStart: play.start,
    gameplayStop: play.stop,
    happyTime() {},
    hasRewardedAds: () => ads,
    async rewardedAd() {
      if (!ads) return false;
      const wasPlaying = play.isOn();
      play.stop();
      hooks.pause();
      try {
        return await sdk.rewardedBreak({ size: 'small' });
      } catch {
        return false;
      } finally {
        hooks.resume();
        if (wasPlaying) play.start();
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
      const wasPlaying = play.isOn();
      play.stop();
      return new Promise<boolean>((resolve) => {
        const done = (ok: boolean) => {
          hooks.resume();
          if (wasPlaying) play.start();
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
  const name = detectPortal(win.location.search, win.location.hostname);
  if (!name) return null;
  const TIMED_OUT = new Error('portal SDK timed out');
  const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(TIMED_OUT), timeoutMs));
  try {
    await Promise.race([loadScript(SDK_URL[name], win.document), timeout]);
  } catch {
    return name; // SDK blocked or slow: play on as the plain web version.
  }
  const w = win as unknown as { PokiSDK?: PokiSDK; CrazyGames?: { SDK: CrazySDK } };
  if (name === 'poki' && w.PokiSDK) {
    const sdk = w.PokiSDK;
    try {
      await Promise.race([sdk.init(), timeout]);
      setPlatform(pokiPlatform(sdk, hooks));
    } catch (e) {
      // Poki's init rejects under an ad blocker; its docs say to carry on and still send events.
      if (e !== TIMED_OUT) setPlatform(pokiPlatform(sdk, hooks, false));
    }
  } else if (name === 'crazygames' && w.CrazyGames) {
    const sdk = w.CrazyGames.SDK;
    try {
      await Promise.race([sdk.init(), timeout]);
      sdk.game.loadingStart(); // pairs with loadingStop() in loadingFinished()
      setPlatform(crazyPlatform(sdk, hooks));
    } catch {
      // Plain web version.
    }
  }
  return name;
}
