/**
 * Holi Flow API (Cloudflare Worker + D1).
 *
 *  POST   /api/daily/:day/result   { deviceId, nickname?, moves }  -> verified result
 *  GET    /api/daily/:day/board?group=CODE&me=DEVICE               -> top 50 (or a mohalla); `me` marks your row
 *  POST   /api/groups              { deviceId }                    -> { code }
 *  POST   /api/groups/:code/join   { deviceId }
 *  POST   /api/groups/:code/leave  { deviceId }                    -> removes this device from the mohalla
 *  PUT    /api/players/me          { deviceId, nickname }          -> sets (or clears) the nickname now
 *  POST   /api/auth/google         { credential, deviceId, progress } -> { token, email, deviceId, progress }
 *  GET    /api/account             (Bearer token)                  -> { email, deviceId, progress }
 *  PUT    /api/account/progress    (Bearer) { progress }           -> merged progress
 *  POST   /api/auth/logout         (Bearer)
 *  DELETE /api/me                  { deviceId } (+ Bearer)         -> deletes everything for the device,
 *                                                                     and the account when signed in
 *
 * Cheat check: the server replays the submitted moves through the same game engine the
 * client uses and stores the ticks it computes, never a time the client claims.
 */
import { dailyLevel, dailyNumber } from '../../src/core/daily';
import { replay, type Move } from '../../src/core/solver';
import { mergeProgress, sanitizeProgress } from '../../src/core/progress';
import { verifyGoogleIdToken, type GoogleIdentity } from './google';

export interface D1Result<T> {
  results: T[];
}
export interface D1Stmt {
  bind(...v: unknown[]): D1Stmt;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<D1Result<T>>;
  run(): Promise<unknown>;
}
export interface D1 {
  prepare(sql: string): D1Stmt;
}
export interface Env {
  DB: D1;
  /** Comma-separated allowed origins for CORS, e.g. "https://holiflow.pages.dev". */
  ALLOWED_ORIGINS?: string;
  /** OAuth client id from Google Cloud console. Without it sign-in is switched off. */
  GOOGLE_CLIENT_ID?: string;
}

/** Swappable for tests. */
export interface Deps {
  verifyGoogle: (token: string, clientId: string, now: number) => Promise<GoogleIdentity | null>;
}
const realDeps: Deps = { verifyGoogle: verifyGoogleIdToken };

const SESSION_DAYS = 90;

async function sha256(s: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

const randomHex = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => x.toString(16).padStart(2, '0')).join('');

interface AccountRow {
  account_id: string;
  email: string | null;
  device_id: string;
  progress: string;
}

/** Deletes every row tied to a device id. */
async function wipeDevice(env: Env, deviceId: string): Promise<void> {
  for (const t of ['daily_results', 'group_members', 'players']) {
    await env.DB.prepare(`DELETE FROM ${t} WHERE device_id = ?`).bind(deviceId).run();
  }
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

const ID = /^[A-Za-z0-9_-]{16,64}$/;
const CODE = /^[A-HJ-NP-Z2-9]{6}$/;

function cleanNickname(n: unknown): string | null {
  if (typeof n !== 'string') return null;
  const s = n.replace(/[^\p{L}\p{M}\p{N} _.-]/gu, '').trim().slice(0, 20);
  return s || null;
}

async function rateLimited(env: Env, key: string, limit: number, windowSec: number, now: number): Promise<boolean> {
  const win = Math.floor(now / 1000 / windowSec);
  const row = await env.DB.prepare('SELECT window, count FROM rate WHERE key = ?').bind(key).first<{ window: number; count: number }>();
  if (!row || row.window !== win) {
    await env.DB.prepare('INSERT OR REPLACE INTO rate (key, window, count) VALUES (?, ?, 1)').bind(key, win).run();
    return false;
  }
  if (row.count >= limit) return true;
  await env.DB.prepare('UPDATE rate SET count = count + 1 WHERE key = ?').bind(key).run();
  return false;
}

function isMoves(m: unknown): m is Move[] {
  return Array.isArray(m) && m.length <= 500 && m.every((x) => x && Number.isInteger(x.tick) && x.tick >= 0 && Number.isInteger(x.lane) && x.lane >= 0 && x.lane < 8);
}

export async function handle(req: Request, env: Env, now = Date.now(), deps: Deps = realDeps): Promise<Response> {
  const url = new URL(req.url);
  const origin = req.headers.get('origin') ?? '';
  const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const cors: Record<string, string> = allowed.includes(origin)
    ? { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET,POST,PUT,DELETE', 'access-control-allow-headers': 'content-type,authorization', vary: 'origin' }
    : {};
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  const out = (b: unknown, s = 200) => json(b, s, cors);
  const body = async (): Promise<Record<string, unknown>> => {
    try {
      return (await req.json()) as Record<string, unknown>;
    } catch {
      return {};
    }
  };

  /** The signed-in account for a Bearer token, if any. */
  const account = async (): Promise<AccountRow | null> => {
    const t = (req.headers.get('authorization') ?? '').match(/^Bearer ([a-f0-9]{64})$/)?.[1];
    if (!t) return null;
    return env.DB.prepare(
      'SELECT a.account_id, a.email, a.device_id, a.progress FROM sessions s JOIN accounts a ON a.account_id = s.account_id WHERE s.token_hash = ? AND s.expires_at > ?',
    ).bind(await sha256(t), now).first<AccountRow>();
  };

  let m: RegExpMatchArray | null;

  if (req.method === 'POST' && url.pathname === '/api/auth/google') {
    if (!env.GOOGLE_CLIENT_ID) return out({ error: 'sign-in is off' }, 503);
    const b = await body();
    const deviceId = String(b.deviceId ?? '');
    if (!ID.test(deviceId) || typeof b.credential !== 'string') return out({ error: 'bad request' }, 400);
    if (await rateLimited(env, `a:${deviceId}`, 10, 3600, now)) return out({ error: 'slow down' }, 429);
    const who = await deps.verifyGoogle(b.credential, env.GOOGLE_CLIENT_ID, now);
    if (!who) return out({ error: 'sign-in failed' }, 401);
    const local = sanitizeProgress(b.progress);
    let row = await env.DB.prepare('SELECT account_id, email, device_id, progress FROM accounts WHERE google_sub = ?').bind(who.sub).first<AccountRow>();
    let progress = local;
    if (!row) {
      row = { account_id: randomHex(16), email: who.email, device_id: deviceId, progress: JSON.stringify(local) };
      await env.DB.prepare('INSERT INTO accounts (account_id, google_sub, email, device_id, progress, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(row.account_id, who.sub, who.email, deviceId, row.progress, now, now).run();
    } else {
      progress = mergeProgress(sanitizeProgress(JSON.parse(row.progress)), local);
      await env.DB.prepare('UPDATE accounts SET email = ?, progress = ?, updated_at = ? WHERE account_id = ?')
        .bind(who.email, JSON.stringify(progress), now, row.account_id).run();
      if (row.device_id !== deviceId) {
        // This browser joins the account: move its scores and groups over, then forget the old id.
        await env.DB.prepare('UPDATE OR IGNORE daily_results SET device_id = ? WHERE device_id = ?').bind(row.device_id, deviceId).run();
        await env.DB.prepare('UPDATE OR IGNORE group_members SET device_id = ? WHERE device_id = ?').bind(row.device_id, deviceId).run();
        await wipeDevice(env, deviceId);
      }
    }
    const token = randomHex(32);
    await env.DB.prepare('INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)')
      .bind(await sha256(token), row.account_id, now + SESSION_DAYS * 86400_000).run();
    return out({ token, email: who.email, deviceId: row.device_id, progress });
  }

  if (req.method === 'GET' && url.pathname === '/api/account') {
    const a = await account();
    if (!a) return out({ error: 'not signed in' }, 401);
    return out({ email: a.email, deviceId: a.device_id, progress: sanitizeProgress(JSON.parse(a.progress)) });
  }

  if (req.method === 'PUT' && url.pathname === '/api/account/progress') {
    const a = await account();
    if (!a) return out({ error: 'not signed in' }, 401);
    if (await rateLimited(env, `p:${a.account_id}`, 60, 3600, now)) return out({ error: 'slow down' }, 429);
    const merged = mergeProgress(sanitizeProgress(JSON.parse(a.progress)), sanitizeProgress((await body()).progress));
    await env.DB.prepare('UPDATE accounts SET progress = ?, updated_at = ? WHERE account_id = ?').bind(JSON.stringify(merged), now, a.account_id).run();
    return out({ progress: merged });
  }

  if (req.method === 'POST' && url.pathname === '/api/auth/logout') {
    const t = (req.headers.get('authorization') ?? '').match(/^Bearer ([a-f0-9]{64})$/)?.[1];
    if (t) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(t)).run();
    return out({ ok: true });
  }

  if (req.method === 'POST' && (m = url.pathname.match(/^\/api\/daily\/(\d+)\/result$/))) {
    const day = Number(m[1]);
    const today = dailyNumber(now);
    if (day < today - 1 || day > today) return out({ error: 'day not open' }, 400);
    const b = await body();
    const deviceId = String(b.deviceId ?? '');
    if (!ID.test(deviceId)) return out({ error: 'bad device id' }, 400);
    if (!isMoves(b.moves)) return out({ error: 'bad moves' }, 400);
    if (await rateLimited(env, `r:${deviceId}`, 10, 60, now)) return out({ error: 'slow down' }, 429);
    const g = replay(dailyLevel(day), b.moves, 200_000);
    if (g.status !== 'won') return out({ error: 'moves do not finish the picture' }, 422);
    const nickname = cleanNickname(b.nickname);
    await env.DB.prepare('INSERT INTO players (device_id, nickname, created_at) VALUES (?, ?, ?) ON CONFLICT(device_id) DO UPDATE SET nickname = COALESCE(excluded.nickname, players.nickname)')
      .bind(deviceId, nickname, now).run();
    await env.DB.prepare('INSERT INTO daily_results (day, device_id, ticks, deploys, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(day, device_id) DO UPDATE SET ticks = MIN(ticks, excluded.ticks), deploys = excluded.deploys')
      .bind(day, deviceId, g.tick, g.deploys, now).run();
    const rank = await env.DB.prepare('SELECT COUNT(*) AS n FROM daily_results WHERE day = ? AND ticks < ?').bind(day, g.tick).first<{ n: number }>();
    return out({ day, ticks: g.tick, rank: (rank?.n ?? 0) + 1 });
  }

  if (req.method === 'GET' && (m = url.pathname.match(/^\/api\/daily\/(\d+)\/board$/))) {
    const day = Number(m[1]);
    const group = url.searchParams.get('group');
    if (group && !CODE.test(group)) return out({ error: 'bad group' }, 400);
    // Only a yes/no "this is you" comes back; device ids never leave the server.
    const me = url.searchParams.get('me') ?? '';
    const sql = group
      ? `SELECT p.nickname, r.ticks, r.device_id FROM daily_results r JOIN group_members gm ON gm.device_id = r.device_id AND gm.code = ?
         LEFT JOIN players p ON p.device_id = r.device_id WHERE r.day = ? ORDER BY r.ticks ASC LIMIT 50`
      : `SELECT p.nickname, r.ticks, r.device_id FROM daily_results r LEFT JOIN players p ON p.device_id = r.device_id WHERE r.day = ? ORDER BY r.ticks ASC LIMIT 50`;
    const st = group ? env.DB.prepare(sql).bind(group, day) : env.DB.prepare(sql).bind(day);
    const rows = await st.all<{ nickname: string | null; ticks: number; device_id: string }>();
    return out({
      day,
      rows: rows.results.map((r, i) => ({ rank: i + 1, nickname: r.nickname ?? 'Player', ticks: r.ticks, ...(me && r.device_id === me ? { me: true } : {}) })),
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/groups') {
    const b = await body();
    const deviceId = String(b.deviceId ?? '');
    if (!ID.test(deviceId)) return out({ error: 'bad device id' }, 400);
    if (await rateLimited(env, `g:${deviceId}`, 5, 3600, now)) return out({ error: 'slow down' }, 429);
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    const code = [...bytes].map((x) => alphabet[x % alphabet.length]).join('');
    await env.DB.prepare('INSERT INTO groups (code, created_at) VALUES (?, ?)').bind(code, now).run();
    await env.DB.prepare('INSERT OR IGNORE INTO group_members (code, device_id) VALUES (?, ?)').bind(code, deviceId).run();
    return out({ code });
  }

  if (req.method === 'POST' && (m = url.pathname.match(/^\/api\/groups\/([A-Z0-9]+)\/join$/))) {
    const code = m[1];
    const b = await body();
    const deviceId = String(b.deviceId ?? '');
    if (!CODE.test(code) || !ID.test(deviceId)) return out({ error: 'bad request' }, 400);
    const g = await env.DB.prepare('SELECT code FROM groups WHERE code = ?').bind(code).first();
    if (!g) return out({ error: 'no such group' }, 404);
    await env.DB.prepare('INSERT OR IGNORE INTO group_members (code, device_id) VALUES (?, ?)').bind(code, deviceId).run();
    return out({ code });
  }

  if (req.method === 'POST' && (m = url.pathname.match(/^\/api\/groups\/([A-Z0-9]+)\/leave$/))) {
    const code = m[1];
    const b = await body();
    const deviceId = String(b.deviceId ?? '');
    if (!CODE.test(code) || !ID.test(deviceId)) return out({ error: 'bad request' }, 400);
    await env.DB.prepare('DELETE FROM group_members WHERE code = ? AND device_id = ?').bind(code, deviceId).run();
    return out({ left: true });
  }

  if (req.method === 'PUT' && url.pathname === '/api/players/me') {
    const b = await body();
    const deviceId = String(b.deviceId ?? '');
    if (!ID.test(deviceId)) return out({ error: 'bad device id' }, 400);
    if (await rateLimited(env, `n:${deviceId}`, 10, 3600, now)) return out({ error: 'slow down' }, 429);
    const nickname = cleanNickname(b.nickname);
    await env.DB.prepare('INSERT INTO players (device_id, nickname, created_at) VALUES (?, ?, ?) ON CONFLICT(device_id) DO UPDATE SET nickname = excluded.nickname')
      .bind(deviceId, nickname, now).run();
    return out({ nickname });
  }

  if (req.method === 'DELETE' && url.pathname === '/api/me') {
    const b = await body();
    const deviceId = String(b.deviceId ?? '');
    const a = await account();
    if (!a && !ID.test(deviceId)) return out({ error: 'bad device id' }, 400);
    if (ID.test(deviceId)) await wipeDevice(env, deviceId);
    if (a) {
      await wipeDevice(env, a.device_id);
      await env.DB.prepare('DELETE FROM sessions WHERE account_id = ?').bind(a.account_id).run();
      await env.DB.prepare('DELETE FROM accounts WHERE account_id = ?').bind(a.account_id).run();
    }
    return out({ deleted: true, account: !!a });
  }

  return out({ error: 'not found' }, 404);
}

export default { fetch: (req: Request, env: Env) => handle(req, env) };
