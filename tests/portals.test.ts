import { describe, expect, it } from 'vitest';
import { crazyPlatform, detectPortal, pokiPlatform } from '../src/platform/portals';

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
});

describe('CrazyGames adapter', () => {
  const make = (outcome: 'finish' | 'error') => {
    const calls: string[] = [];
    const sdk = {
      init: async () => {},
      environment: 'crazygames',
      game: { gameplayStart: () => calls.push('start'), gameplayStop: () => calls.push('stop'), happytime: () => calls.push('happy'), loadingStop: () => calls.push('loaded') },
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
});
