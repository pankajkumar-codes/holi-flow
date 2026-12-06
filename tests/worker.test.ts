import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { handle, type D1, type D1Stmt, type Env } from '../worker/src/index';
import { dailyLevel, dailyNumber } from '../src/core/daily';
import { solve } from '../src/core/solver';

/** Minimal D1 stand-in over Node's built-in SQLite. */
function fakeD1(): D1 {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'));
  return {
    prepare(sql: string): D1Stmt {
      let args: unknown[] = [];
      const st: D1Stmt = {
        bind: (...v) => ((args = v), st),
        first: async <T>() => (db.prepare(sql).get(...(args as never[])) as T) ?? null,
        all: async <T>() => ({ results: db.prepare(sql).all(...(args as never[])) as T[] }),
        run: async () => db.prepare(sql).run(...(args as never[])),
      };
      return st;
    },
  };
}

const NOW = Date.UTC(2026, 11, 5, 12, 0);
const DAY = dailyNumber(NOW);
const env = (): Env => ({ DB: fakeD1(), ALLOWED_ORIGINS: 'https://holiflow.pages.dev' });
const post = (e: Env, path: string, body: unknown) =>
  handle(new Request(`https://api.test${path}`, { method: 'POST', body: JSON.stringify(body), headers: { origin: 'https://holiflow.pages.dev' } }), e, NOW);
const get = (e: Env, path: string) => handle(new Request(`https://api.test${path}`), e, NOW);

describe('worker API', () => {
  const moves = solve(dailyLevel(DAY)).moves;
  const dev = (n: number) => `device-${String(n).padStart(12, '0')}`;

  it('accepts a real win, computes the time itself, and ranks it', async () => {
    const e = env();
    const r = await post(e, `/api/daily/${DAY}/result`, { deviceId: dev(1), nickname: 'Pinky <b>', moves });
    expect(r.status).toBe(200);
    expect(r.headers.get('access-control-allow-origin')).toBe('https://holiflow.pages.dev');
    const j = (await r.json()) as { ticks: number; rank: number };
    expect(j.rank).toBe(1);
    expect(j.ticks).toBeGreaterThan(0);
    const board = (await (await get(e, `/api/daily/${DAY}/board`)).json()) as { rows: { nickname: string }[] };
    expect(board.rows[0].nickname).toBe('Pinky b');
  });

  it('keeps Hindi nicknames whole (vowel signs are marks, not junk)', async () => {
    const e = env();
    await post(e, `/api/daily/${DAY}/result`, { deviceId: dev(9), nickname: 'राधा', moves });
    const board = (await (await get(e, `/api/daily/${DAY}/board`)).json()) as { rows: { nickname: string }[] };
    expect(board.rows[0].nickname).toBe('राधा');
  });

  it('rejects moves that do not finish the picture', async () => {
    const r = await post(env(), `/api/daily/${DAY}/result`, { deviceId: dev(2), moves: moves.slice(0, 1) });
    expect(r.status).toBe(422);
  });

  it('rejects days that are not open and bad ids', async () => {
    expect((await post(env(), `/api/daily/${DAY + 3}/result`, { deviceId: dev(3), moves })).status).toBe(400);
    expect((await post(env(), `/api/daily/${DAY}/result`, { deviceId: 'x', moves })).status).toBe(400);
  });

  it('rate limits a device', async () => {
    const e = env();
    let last = 0;
    for (let i = 0; i < 11; i++) last = (await post(e, `/api/daily/${DAY}/result`, { deviceId: dev(4), moves: [] })).status;
    expect(last).toBe(429);
  });

  it('mohalla groups show only members, and delete removes everything', async () => {
    const e = env();
    await post(e, `/api/daily/${DAY}/result`, { deviceId: dev(5), nickname: 'A', moves });
    await post(e, `/api/daily/${DAY}/result`, { deviceId: dev(6), nickname: 'B', moves });
    const { code } = (await (await post(e, '/api/groups', { deviceId: dev(5) })).json()) as { code: string };
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
    const b1 = (await (await get(e, `/api/daily/${DAY}/board?group=${code}`)).json()) as { rows: unknown[] };
    expect(b1.rows.length).toBe(1);
    await post(e, `/api/groups/${code}/join`, { deviceId: dev(6) });
    const b2 = (await (await get(e, `/api/daily/${DAY}/board?group=${code}`)).json()) as { rows: unknown[] };
    expect(b2.rows.length).toBe(2);
    const del = await handle(new Request('https://api.test/api/me', { method: 'DELETE', body: JSON.stringify({ deviceId: dev(5) }) }), e, NOW);
    expect(del.status).toBe(200);
    const b3 = (await (await get(e, `/api/daily/${DAY}/board`)).json()) as { rows: unknown[] };
    expect(b3.rows.length).toBe(1);
  });
});
