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

async function call<T>(method: string, path: string, body?: unknown): Promise<T | null> {
  if (!BASE) return null;
  try {
    const r = await fetch(BASE + path, {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

export function submitDaily(day: number, moves: Move[], nickname?: string) {
  return call<{ ticks: number; rank: number }>('POST', `/api/daily/${day}/result`, { deviceId: deviceId(), nickname, moves });
}

export function deleteMyData() {
  return call<{ deleted: boolean }>('DELETE', '/api/me', { deviceId: deviceId() });
}
