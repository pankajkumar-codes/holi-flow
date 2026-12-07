import type { Move } from '../core/solver';

/** Backend base URL, set at build time (VITE_API_URL). Without it the game runs fully offline. */
const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

const KEY = 'holiflow.device';

/** Anonymous random id for this browser. Not linked to any personal data. */
export function deviceId(): string {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      const b = crypto.getRandomValues(new Uint8Array(16));
      id = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return '';
  }
}

export const online = () => !!BASE;

/** Use the account's device id after signing in, so scores follow the account. */
export function setDeviceId(id: string): void {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* storage blocked */
  }
}

export async function call<T>(method: string, path: string, body?: unknown, token?: string, extra: Record<string, string> = {}): Promise<T | null> {
  if (!BASE) return null;
  try {
    const headers: Record<string, string> = { ...extra };
    if (body) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    const r = await fetch(BASE + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

export function submitDaily(day: number, moves: Move[], nickname?: string) {
  return call<{ ticks: number; rank: number }>('POST', `/api/daily/${day}/result`, { deviceId: deviceId(), nickname: nickname || undefined, moves });
}

/** A finished festival picture, for the mohalla challenge (sent only by mohalla members). */
export function submitFestival(season: string, levelId: string, moves: Move[]) {
  return call<{ pictures: number }>('POST', `/api/festival/${season}/result`, { deviceId: deviceId(), levelId, moves });
}

/** Deletes this device's rows, and the whole account when a session token is given. */
export function deleteMyData(token?: string) {
  return call<{ deleted: boolean }>('DELETE', '/api/me', { deviceId: deviceId() }, token);
}
