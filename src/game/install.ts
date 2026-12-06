import { track } from './telemetry';

/**
 * "Install as an app" and offline play. Chrome and Edge fire beforeinstallprompt when the
 * page can be installed; we keep it and show an Install button in Settings. iPhone Safari
 * has no prompt, so there we show the Share > Add to Home Screen steps instead.
 */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
let justInstalled = false;

export function initInstall(win: Window = window): void {
  win.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
  });
  win.addEventListener('appinstalled', () => {
    deferred = null;
    justInstalled = true;
    track('install_done');
  });
}

/** Already running as an installed app (home-screen icon)? */
export function isStandalone(win: Window = window): boolean {
  const nav = win.navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || !!win.matchMedia?.('(display-mode: standalone)').matches;
}

/** iPhone or iPad Safari, where installing is done by hand from the Share menu. */
export function isIosSafari(ua: string = navigator.userAgent, touchPoints = navigator.maxTouchPoints): boolean {
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
}

/** What Settings should offer: a real prompt, the iOS steps, or nothing. */
export function installOffer(win: Window = window): 'prompt' | 'ios' | null {
  if (justInstalled || isStandalone(win)) return null;
  if (deferred) return 'prompt';
  return isIosSafari() ? 'ios' : null;
}

/** Shows the browser's install prompt. Resolves true if the player said yes. */
export async function promptInstall(): Promise<boolean> {
  const e = deferred;
  if (!e) return false;
  deferred = null;
  track('install_prompt');
  await e.prompt();
  return (await e.userChoice).outcome === 'accepted';
}

/**
 * Registers the offline cache (sw.js, written by the build). Production builds only, and only
 * where service workers are allowed (https or localhost); anywhere else the game simply runs
 * online as before.
 */
export function registerOffline(win: Window = window): void {
  if (!import.meta.env.PROD || !('serviceWorker' in win.navigator) || !win.isSecureContext) return;
  // Inside a game portal's iframe the portal owns caching; don't install a worker on its origin.
  if (inFrame(win)) return;
  const go = () => win.navigator.serviceWorker.register('./sw.js').catch(() => {});
  if (win.document.readyState === 'complete') go();
  else win.addEventListener('load', go, { once: true });
}

function inFrame(win: Window): boolean {
  try {
    return win.self !== win.top;
  } catch {
    return true;
  }
}
