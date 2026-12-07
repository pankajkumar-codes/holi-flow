/**
 * One interface for every place the game runs (plain web, web game portals, the Android
 * app later). Ads and portal events go through here, so a portal SDK or AdMob plugs in
 * by adding an adapter without touching game code.
 */
export interface Platform {
  name: string;
  /** Player started or resumed active play. */
  gameplayStart(): void;
  /** Player stopped (menu, win, lose, pause). */
  gameplayStop(): void;
  /** A celebratory moment (portal SDKs use this). */
  happyTime(): void;
  /** Show a rewarded ad; resolves true only if the reward was earned. */
  rewardedAd(): Promise<boolean>;
  /** Whether rewarded ads are available here at all. */
  hasRewardedAds(): boolean;
  /** The game has loaded and the first screen is up. */
  loadingFinished(): void;
}

const web: Platform = {
  name: 'web',
  gameplayStart() {},
  gameplayStop() {},
  happyTime() {},
  rewardedAd: async () => false,
  hasRewardedAds: () => false,
  loadingFinished() {},
};

let current: Platform = web;

export function platform(): Platform {
  return current;
}

export function setPlatform(p: Platform): void {
  current = p;
}
