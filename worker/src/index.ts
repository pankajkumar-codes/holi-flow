/**
 * Holi Flow API (Cloudflare Worker + D1).
 *
 *  POST   /api/daily/:day/result   { deviceId, nickname?, moves }  -> verified result
 *  GET    /api/daily/:day/board?group=CODE                         -> top 50 (or a mohalla)
 *  POST   /api/groups              { deviceId }                    -> { code }
 *  POST   /api/groups/:code/join   { deviceId }
 *  DELETE /api/me                  { deviceId }                    -> deletes everything for the device
 *
 * Cheat check: the server replays the submitted moves through the same game engine the
 * client uses and stores the ticks it computes, never a time the client claims.
 */
import { dailyLevel, dailyNumber } from '../../src/core/daily';
import { replay, type Move } from '../../src/core/solver';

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
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

const ID = /^[A-Za-z0-9_-]{16,64}$/;
const CODE = /^[A-HJ-NP-Z2-9]{6}$/;

function cleanNickname(n: unknown): string | null {
  if (typeof n !== 'string') return null;
  const s = n.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 20);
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

export async function handle(req: Request, env: Env, now = Date.now()): Promise<Response> {
  const url = new URL(req.url);
  const origin = req.headers.get('origin') ?? '';
  const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const cors: Record<string, string> = allowed.includes(origin)
    ? { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET,POST,DELETE', 'access-control-allow-headers': 'content-type', vary: 'origin' }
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

  let m: RegExpMatchArray | null;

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
    const sql = group
      ? `SELECT p.nickname, r.ticks FROM daily_results r JOIN group_members gm ON gm.device_id = r.device_id AND gm.code = ?
         LEFT JOIN players p ON p.device_id = r.device_id WHERE r.day = ? ORDER BY r.ticks ASC LIMIT 50`
      : `SELECT p.nickname, r.ticks FROM daily_results r LEFT JOIN players p ON p.device_id = r.device_id WHERE r.day = ? ORDER BY r.ticks ASC LIMIT 50`;
    const st = group ? env.DB.prepare(sql).bind(group, day) : env.DB.prepare(sql).bind(day);
    const rows = await st.all<{ nickname: string | null; ticks: number }>();
    return out({ day, rows: rows.results.map((r, i) => ({ rank: i + 1, nickname: r.nickname ?? 'Player', ticks: r.ticks })) });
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

  if (req.method === 'DELETE' && url.pathname === '/api/me') {
    const b = await body();
    const deviceId = String(b.deviceId ?? '');
    if (!ID.test(deviceId)) return out({ error: 'bad device id' }, 400);
    for (const t of ['daily_results', 'group_members', 'players']) {
      await env.DB.prepare(`DELETE FROM ${t} WHERE device_id = ?`).bind(deviceId).run();
    }
    return out({ deleted: true });
  }

  return out({ error: 'not found' }, 404);
}

export default { fetch: (req: Request, env: Env) => handle(req, env) };
