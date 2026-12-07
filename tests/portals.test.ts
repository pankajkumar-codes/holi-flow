import { describe, expect, it } from 'vitest';
import { platform as getPlatform } from '../src/platform';
import { crazyPlatform, detectPortal, initPortal, pokiPlatform } from '../src/platform/portals';

const hooks = () => {
  const log: string[] = [];
  return { log, h: { pause: () => log.push('pause'), resume: () => log.push('resume') } };
};

describe('portal detection', () => {
  it('picks the portal from ?portal= or the host, else none', () => {
    expect(detectPortal('?portal=poki', 'localhost')).toBe('poki');
    expect(detectPortal('?portal=crazygames', 'localhost')).toBe('crazygames');
    expect(detectPortal('', 'abc123.poki-gdn.com')).toBe('poki');
    expect(detectPortal('', 'holi-flow.game-files.crazygames.com')).toBe('crazygames');
    expect(detectPortal('', 'holiflow.in')).toBeNull();
    expect(detectPortal('?portal=other', 'holiflow.in')).toBeNull();
  });

  it('never picks a portal for our own domain or look-alike hosts', () => {
    expect(detectPortal('', 'poki.com.evil.example')).toBeNull();
    expect(detectPortal('', 'notcrazygames.com')).toBeNull();
    expect(detectPortal('', 'crazygames-fan.example')).toBeNull();
  });
});

describe('Poki adapter', () => {
  it('sends gameplay start/stop in pairs and reports loading', () => {
    const calls: string[] = [];
    const sdk = { init: async () => {}, gameLoadingFinished: () => calls.push('loaded'), gameplayStart: () => calls.push('start'), gameplayStop: () => calls.push('stop'), rewardedBreak: async () => true };
    const p = pokiPlatform(sdk, hooks().h);
    p.loadingFinished();
    p.gameplayStart();
    p.gameplayStart();
    p.gameplayStop();
    p.gameplayStop();
    expect(calls).toEqual(['loaded', 'start', 'stop']);
  });

  it('mutes around a rewarded ad and returns whether it was watched', async () => {
    const { log, h } = hooks();
    const sdk = { init: async () => {}, gameLoadingFinished() {}, gameplayStart() {}, gameplayStop() {}, rewardedBreak: async () => (log.push('ad'), false) };
    expect(await pokiPlatform(sdk, h).rewardedAd()).toBe(false);
    expect(log).toEqual(['pause', 'ad', 'resume']);
  });

  it('restarts gameplay after an ad only if it was running', async () => {
    const calls: string[] = [];
    const sdk = { init: async () => {}, gameLoadingFinished() {}, gameplayStart: () => calls.push('start'), gameplayStop: () => calls.push('stop'), rewardedBreak: async () => (calls.push('ad'), true) };
    const p = pokiPlatform(sdk, hooks().h);
    p.gameplayStart();
    await p.rewardedAd();
    expect(calls).toEqual(['start', 'stop', 'ad', 'start']);
    p.gameplayStop();
    calls.length = 0;
    await p.rewardedAd();
    expect(calls).toEqual(['ad']);
  });

  it('offers no rewarded ads when init was rejected', async () => {
    const sdk = { init: async () => {}, gameLoadingFinished() {}, gameplayStart() {}, gameplayStop() {}, rewardedBreak: async () => true };
    const p = pokiPlatform(sdk, hooks().h, false);
    expect(p.hasRewardedAds()).toBe(false);
    expect(await p.rewardedAd()).toBe(false);
  });
});

describe('CrazyGames adapter', () => {
  const make = (outcome: 'finish' | 'error') => {
    const calls: string[] = [];
    const sdk = {
      init: async () => {},
      environment: 'crazygames',
      game: { gameplayStart: () => calls.push('start'), gameplayStop: () => calls.push('stop'), happytime: () => calls.push('happy'), loadingStart() {}, loadingStop: () => calls.push('loaded') },
      ad: {
        requestAd: (_t: 'rewarded', cb: { adStarted?: () => void; adFinished?: () => void; adError?: (e: unknown) => void }) => {
          cb.adStarted?.();
          if (outcome === 'finish') cb.adFinished?.();
          else cb.adError?.({ code: 'unfilled' });
        },
      },
    };
    return { calls, sdk };
  };

  it('rewards only a finished ad, muting while it plays', async () => {
    for (const [outcome, want] of [['finish', true], ['error', false]] as const) {
      const { sdk } = make(outcome);
      const { log, h } = hooks();
      expect(await crazyPlatform(sdk, h).rewardedAd()).toBe(want);
      expect(log).toEqual(['pause', 'resume']);
    }
  });

  it('passes happy time and loading through', () => {
    const { calls, sdk } = make('finish');
    const p = crazyPlatform(sdk, hooks().h);
    p.loadingFinished();
    p.happyTime();
    expect(calls).toEqual(['loaded', 'happy']);
  });

  it('restarts gameplay after an ad if it was running', async () => {
    const { calls, sdk } = make('finish');
    const p = crazyPlatform(sdk, hooks().h);
    p.gameplayStart();
    await p.rewardedAd();
    expect(calls).toEqual(['start', 'stop', 'start']);
  });
});

/** A fake window whose script tags "load" at once and install the given SDK globals. */
function fakeWindow(host: string, globals: Record<string, unknown>, load = true) {
  const win: Record<string, unknown> = {
    location: { search: '', hostname: host },
    document: {
      referrer: 'https://poki.com/',
      createElement: () => ({}) as { onload?: () => void; onerror?: () => void },
      head: {
        appendChild: (s: { onload?: () => void; onerror?: () => void }) => {
          if (load) Object.assign(win, globals), queueMicrotask(() => s.onload?.());
          else queueMicrotask(() => s.onerror?.());
        },
      },
    },
  };
  return win as unknown as Window;
}

describe('initPortal', () => {
  const poki = (init: () => Promise<void>, log: string[] = []) => ({
    PokiSDK: { init, gameLoadingFinished: () => log.push('loaded'), gameplayStart() {}, gameplayStop() {}, rewardedBreak: async () => true },
  });

  it('ignores the referrer on our own domain', async () => {
    expect(await initPortal(hooks().h, 50, fakeWindow('holiflow.in', poki(async () => {})))).toBeNull();
  });

  it('installs Poki with ads off when init rejects (ad blocker)', async () => {
    const log: string[] = [];
    expect(await initPortal(hooks().h, 50, fakeWindow('x.poki-gdn.com', poki(() => Promise.reject(new Error('adblock')), log)))).toBe('poki');
    expect(getPlatform().name).toBe('poki');
    expect(getPlatform().hasRewardedAds()).toBe(false);
    getPlatform().loadingFinished();
    expect(log).toEqual(['loaded']);
  });

  it('starts CrazyGames loading right after init', async () => {
    const calls: string[] = [];
    const sdk = { init: async () => {}, environment: 'crazygames', game: { gameplayStart() {}, gameplayStop() {}, happytime() {}, loadingStart: () => calls.push('loadingStart'), loadingStop: () => calls.push('loadingStop') }, ad: { requestAd() {} } };
    await initPortal(hooks().h, 50, fakeWindow('a.crazygames.com', { CrazyGames: { SDK: sdk } }));
    getPlatform().loadingFinished();
    expect(calls).toEqual(['loadingStart', 'loadingStop']);
  });
});
