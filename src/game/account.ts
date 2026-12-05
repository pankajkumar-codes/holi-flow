/**
 * Optional account (Google sign-in). Off unless both the backend (VITE_API_URL) and a
 * Google OAuth client id (VITE_GOOGLE_CLIENT_ID) are set at build time, so the game never
 * shows a sign-in button that cannot work.
 */
import { call, deviceId, online, setDeviceId } from './api';
import { adoptProgress, load, setProgressListener } from './storage';
import { track } from './telemetry';
import type { Progress } from '../core/progress';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const KEY = 'holiflow.account';

export interface AccountState {
  token: string;
  email: string | null;
}

export const signInAvailable = () => online() && !!CLIENT_ID;

export function account(): AccountState | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as AccountState) : null;
  } catch {
    return null;
  }
}

function setAccount(a: AccountState | null): void {
  try {
    if (a) localStorage.setItem(KEY, JSON.stringify(a));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage blocked */
  }
}

function progress(): Progress {
  const d = load();
  return { completed: d.completed, daily: d.daily };
}

/** Keep the account copy up to date; batched so a run of wins sends one request. */
let timer: ReturnType<typeof setTimeout> | null = null;
export function startSync(): void {
  setProgressListener(() => {
    const a = account();
    if (!a) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void call('PUT', '/api/account/progress', { progress: progress() }, a.token), 1500);
  });
}

/** Completes sign-in with the credential Google hands back. */
async function finish(credential: string): Promise<boolean> {
  const r = await call<{ token: string; email: string | null; deviceId: string; progress: Progress }>(
    'POST', '/api/auth/google', { credential, deviceId: deviceId(), progress: progress() },
  );
  if (!r) return false;
  setAccount({ token: r.token, email: r.email });
  setDeviceId(r.deviceId);
  adoptProgress(r.progress);
  track('signup_done');
  return true;
}

interface Gis {
  accounts: { id: {
    initialize(o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string }): void;
    renderButton(el: HTMLElement, o: Record<string, unknown>): void;
  } };
}

let gisLoading: Promise<Gis | null> | null = null;
function loadGis(): Promise<Gis | null> {
  gisLoading ??= new Promise((resolve) => {
    const w = window as unknown as { google?: Gis };
    if (w.google) return resolve(w.google);
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve(w.google ?? null);
    s.onerror = () => {
      gisLoading = null;
      resolve(null);
    };
    document.head.appendChild(s);
  });
  return gisLoading;
}

/**
 * Puts Google's own sign-in button over the game canvas at a logical (720x1280) point.
 * Returns a remover. onResult(true) after a successful sign-in.
 */
export function mountGoogleButton(canvas: HTMLCanvasElement, x: number, y: number, width: number, lang: string, onResult: (ok: boolean) => void): () => void {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;z-index:20;transform:translate(-50%,-50%);';
  const place = () => {
    const r = canvas.getBoundingClientRect();
    const s = r.width / 720;
    host.style.left = `${r.left + x * s}px`;
    host.style.top = `${r.top + y * s}px`;
    return s;
  };
  const scale = place();
  document.body.appendChild(host);
  window.addEventListener('resize', place);
  let gone = false;
  void loadGis().then((g) => {
    if (gone) return;
    if (!g || !CLIENT_ID) return onResult(false);
    g.accounts.id.initialize({ client_id: CLIENT_ID, callback: (r) => void finish(r.credential).then(onResult) });
    g.accounts.id.renderButton(host, {
      theme: 'filled_blue', size: 'large', shape: 'pill', text: 'continue_with', locale: lang,
      width: Math.min(400, Math.round(width * scale)),
    });
  });
  return () => {
    gone = true;
    window.removeEventListener('resize', place);
    host.remove();
  };
}

export async function signOut(): Promise<void> {
  const a = account();
  if (a) await call('POST', '/api/auth/logout', undefined, a.token);
  setAccount(null);
  // Play on anonymously with a fresh id, so new scores don't land on the account.
  try {
    localStorage.removeItem('holiflow.device');
  } catch {
    /* storage blocked */
  }
}
