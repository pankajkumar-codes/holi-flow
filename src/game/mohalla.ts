/**
 * Mohalla boards: a friends-only Daily Rang leaderboard joined by invite link. No account:
 * the anonymous device id plus an optional nickname. Only shown when a backend is set.
 */
import { call, deviceId, online } from './api';
import { nicknameBlocked } from '../core/nickname';

const KEY = 'holiflow.social';

export interface Social {
  nickname: string;
  /** Mohalla codes this device belongs to, newest first. */
  groups: string[];
}

export interface BoardRow {
  rank: number;
  nickname: string;
  ticks: number;
  /** True on this device's own row (the server compares device ids; they never come back). */
  me?: boolean;
  /** Handle for reporting this name (named rows other than your own). */
  rid?: string;
  /** On your own unnamed row: the name of yours that reports hid, so it shows as "Player". */
  nameHidden?: string;
}

const CODE = /^[A-Z0-9]{6}$/;

export function social(): Social {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (s && typeof s.nickname === 'string' && Array.isArray(s.groups)) return { nickname: s.nickname, groups: s.groups.filter((c: unknown) => typeof c === 'string' && CODE.test(c)) };
  } catch {
    /* blocked or corrupt */
  }
  return { nickname: '', groups: [] };
}

function saveSocial(s: Social): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage blocked */
  }
}

/** Letters, digits, spaces and a few marks, 2-16 characters (the server cleans it again). */
export function cleanNickname(raw: string): string {
  return raw.replace(/[^\p{L}\p{M}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

/**
 * Saves the nickname here and on the server, so boards show it straight away (not only
 * after the next Daily result). `saved` settles once the server has it (or is unreachable).
 */
export function setNickname(raw: string): { nickname: string; saved: Promise<unknown>; blocked?: boolean } {
  const s = social();
  const next = cleanNickname(raw);
  // Same blocklist as the server: say so now instead of saving a name nobody will see.
  if (nicknameBlocked(next)) return { nickname: s.nickname, saved: Promise.resolve(), blocked: true };
  if (next === s.nickname) return { nickname: next, saved: Promise.resolve() };
  s.nickname = next;
  saveSocial(s);
  return { nickname: next, saved: call('PUT', '/api/players/me', { deviceId: deviceId(), nickname: next }) };
}

/**
 * Reports hid this name: forget it here too, so the field doesn't keep showing a name nobody else
 * sees. The server already cleared it, so nothing is sent. Only the hidden name itself is cleared:
 * a newer name that hasn't reached the server yet (offline) is kept. Returns whether it cleared one.
 */
export function forgetHiddenNickname(hidden: string): boolean {
  const s = social();
  if (!s.nickname || s.nickname !== hidden) return false;
  s.nickname = '';
  saveSocial(s);
  return true;
}

function addGroup(code: string): void {
  const s = social();
  s.groups = [code, ...s.groups.filter((c) => c !== code)].slice(0, 5);
  saveSocial(s);
}

/** Leaves on the server (so friends stop seeing your times) and forgets it here. */
export async function leaveGroup(code: string): Promise<void> {
  const s = social();
  s.groups = s.groups.filter((c) => c !== code);
  saveSocial(s);
  if (CODE.test(code)) await call('POST', `/api/groups/${code}/leave`, { deviceId: deviceId() });
}

export async function createMohalla(): Promise<string | null> {
  const r = await call<{ code: string }>('POST', '/api/groups', { deviceId: deviceId() });
  if (!r || !CODE.test(r.code)) return null;
  addGroup(r.code);
  return r.code;
}

export async function joinMohalla(code: string): Promise<boolean> {
  if (!CODE.test(code)) return false;
  const r = await call<{ code: string }>('POST', `/api/groups/${code}/join`, { deviceId: deviceId() });
  if (!r) return false;
  addGroup(code);
  return true;
}

export async function fetchBoard(day: number, group?: string): Promise<BoardRow[] | null> {
  // The device id goes in a header, not the address, so it stays out of URL logs and caches.
  const q = group ? `?${new URLSearchParams({ group })}` : '';
  const r = await call<{ rows: BoardRow[] }>('GET', `/api/daily/${day}/board${q}`, undefined, undefined, { 'x-device-id': deviceId() });
  return r ? r.rows : null;
}

export interface FestivalBoard {
  total: number;
  goal: number;
  rows: { nickname: string; pictures: number; me?: boolean }[];
}

/** The mohalla's festival challenge: pictures per member, the total and the goal. */
export function fetchFestivalBoard(season: string, group: string): Promise<FestivalBoard | null> {
  return call<FestivalBoard>('GET', `/api/festival/${season}/board?${new URLSearchParams({ group })}`, undefined, undefined, { 'x-device-id': deviceId() });
}

/** Reports a name on a board. Resolves to whether the report went through. */
export async function reportName(day: number, rid: string, group?: string): Promise<boolean> {
  const r = await call<{ reported: boolean }>('POST', `/api/daily/${day}/report`, { deviceId: deviceId(), rid, ...(group ? { group } : {}) });
  return !!r?.reported;
}

/** The invite link for a mohalla: this page with ?mohalla=CODE. */
export function inviteLink(code: string): string {
  const u = new URL(location.href);
  u.search = `?mohalla=${code}`;
  u.hash = '';
  return u.toString();
}

/** Join from an invite link once, then tidy the address bar. Returns the code joined, if any. */
export async function joinFromLink(): Promise<string | null> {
  if (!online()) return null;
  let code: string | null = null;
  try {
    code = new URLSearchParams(location.search).get('mohalla')?.toUpperCase() ?? null;
  } catch {
    return null;
  }
  if (!code || !CODE.test(code)) return null;
  const ok = await joinMohalla(code);
  try {
    history.replaceState(null, '', location.pathname);
  } catch {
    /* sandboxed frame */
  }
  return ok ? code : null;
}

/** Ticks to m:ss at normal speed (60 ms a tick), the same clock the share card uses. */
export function boardTime(ticks: number): string {
  const secs = Math.round((ticks * 60) / 1000);
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
}
