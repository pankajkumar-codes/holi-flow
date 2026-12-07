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
const put = (e: Env, path: string, body: unknown) =>
  handle(new Request(`https://api.test${path}`, { method: 'PUT', body: JSON.stringify(body) }), e, NOW);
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

  it('lets the game send its device id in the x-device-id header (CORS preflight)', async () => {
    const r = await handle(new Request('https://api.test/api/daily/1/board', { method: 'OPTIONS', headers: { origin: 'https://holiflow.pages.dev' } }), env(), NOW);
    expect(r.status).toBe(204);
    expect(r.headers.get('access-control-allow-headers')).toContain('x-device-id');
    expect(r.headers.get('access-control-max-age')).toBe('86400');
  });

  it('a nickname set after winning shows on the board straight away, and can be cleared', async () => {
    const e = env();
    await post(e, `/api/daily/${DAY}/result`, { deviceId: dev(20), moves });
    const board = async () => ((await (await handle(new Request(`https://api.test/api/daily/${DAY}/board`, { headers: { 'x-device-id': dev(20) } }), e, NOW)).json()) as { rows: { nickname: string; me?: boolean }[] }).rows;
    expect((await board())[0]).toEqual(expect.objectContaining({ nickname: 'Player', me: true }));
    // Personal answer: never cached.
    expect((await get(e, `/api/daily/${DAY}/board`)).headers.get('cache-control')).toBe('private, no-store');
    expect((await put(e, '/api/players/me', { deviceId: dev(20), nickname: 'Chotu <3' })).status).toBe(200);
    expect((await board())[0].nickname).toBe('Chotu 3');
    await put(e, '/api/players/me', { deviceId: dev(20), nickname: '' });
    expect((await board())[0].nickname).toBe('Player');
    expect((await put(e, '/api/players/me', { deviceId: 'x', nickname: 'A' })).status).toBe(400);
    let last = 0;
    for (let i = 0; i < 12; i++) last = (await put(e, '/api/players/me', { deviceId: dev(20), nickname: `N${i}` })).status;
    expect(last).toBe(429);
  });

  it('only marks your own row, and never returns device ids', async () => {
    const e = env();
    await post(e, `/api/daily/${DAY}/result`, { deviceId: dev(21), moves });
    const raw = await (await get(e, `/api/daily/${DAY}/board?me=${dev(22)}`)).text();
    expect(raw).not.toContain('device');
    expect(raw).not.toContain('"me"');
  });

  it('leaving a mohalla takes you off its board', async () => {
    const e = env();
    await post(e, `/api/daily/${DAY}/result`, { deviceId: dev(30), moves });
    await post(e, `/api/daily/${DAY}/result`, { deviceId: dev(31), moves });
    const { code } = (await (await post(e, '/api/groups', { deviceId: dev(30) })).json()) as { code: string };
    await post(e, `/api/groups/${code}/join`, { deviceId: dev(31) });
    const rows = async () => ((await (await get(e, `/api/daily/${DAY}/board?group=${code}`)).json()) as { rows: unknown[] }).rows;
    expect((await rows()).length).toBe(2);
    expect((await post(e, `/api/groups/${code}/leave`, { deviceId: dev(31) })).status).toBe(200);
    expect((await rows()).length).toBe(1);
    expect((await post(e, `/api/groups/ABCDE1/leave`, { deviceId: dev(31) })).status).toBe(400);
  });

  it('refuses blocked nicknames: PUT says so, a result keeps counting as "Player"', async () => {
    const e = env();
    await post(e, `/api/daily/${DAY}/result`, { deviceId: dev(30), nickname: 'f.u.c.k', moves });
    const board = async () => ((await (await get(e, `/api/daily/${DAY}/board`)).json()) as { rows: { nickname: string }[] }).rows;
    expect((await board())[0].nickname).toBe('Player');
    const r = await put(e, '/api/players/me', { deviceId: dev(30), nickname: 'chut1ya' });
    expect(r.status).toBe(422);
    expect(await r.json()).toEqual(expect.objectContaining({ blocked: true }));
    expect((await put(e, '/api/players/me', { deviceId: dev(30), nickname: 'Kshitij' })).status).toBe(200);
    expect((await board())[0].nickname).toBe('Kshitij');
  });

  it('hides a name after 3 players who finished report it, and that player cannot reuse it', async () => {
    const e = env();
    await post(e, `/api/daily/${DAY}/result`, { deviceId: dev(40), nickname: 'Rude Name', moves });
    for (const n of [41, 42, 43, 44]) await post(e, `/api/daily/${DAY}/result`, { deviceId: dev(n), moves });
    const board = async (me: number) =>
      // Old cached builds still send ?me=; the worker keeps reading it.
      ((await (await get(e, `/api/daily/${DAY}/board?me=${dev(me)}`)).json()) as { rows: { nickname: string; rid?: string; me?: boolean }[] }).rows;
    const rows = await board(41);
    const target = rows.find((r) => r.nickname === 'Rude Name')!;
    expect(target.rid).toMatch(/^[a-f0-9]{16}$/);
    // Unnamed rows and your own row have no handle; device ids never appear.
    expect(rows.filter((r) => r.rid).length).toBe(1);
    expect((await board(40)).find((r) => r.me)?.rid).toBeUndefined();
    const report = (from: number, rid = target.rid) => post(e, `/api/daily/${DAY}/report`, { deviceId: dev(from), rid });
    // Someone who hasn't finished today can't report; nor can the player report themselves.
    expect((await report(99)).status).toBe(403);
    expect((await report(40)).status).toBe(404);
    expect((await report(41, '0000000000000000')).status).toBe(404);
    expect(await (await report(41)).json()).toEqual({ reported: true, hidden: false });
    expect(await (await report(41)).json()).toEqual({ reported: true, hidden: false }); // a repeat doesn't count twice
    expect(await (await report(42)).json()).toEqual({ reported: true, hidden: false });
    expect(await (await report(43)).json()).toEqual({ reported: true, hidden: true });
    expect((await board(41)).some((r) => r.nickname === 'Rude Name')).toBe(false);
    // The player sees their own row flagged, so the game can tell them; nobody else does.
    type Row = { nickname: string; me?: boolean; nameHidden?: string };
    expect((await board(40)).find((r) => r.me)).toMatchObject({ nickname: 'Player', nameHidden: 'Rude Name' });
    expect(((await board(41)) as Row[]).some((r) => r.nameHidden)).toBe(false);
    expect((await put(e, '/api/players/me', { deviceId: dev(40), nickname: 'Rude Name' })).status).toBe(422);
    expect((await put(e, '/api/players/me', { deviceId: dev(40), nickname: 'Nice Name' })).status).toBe(200);
    // Once a new name is set, the flag goes away.
    expect(((await board(40)) as Row[]).find((r) => r.me)?.nameHidden).toBeUndefined();
  });

  it('a report handle is different each day and for each player', async () => {
    const e = env();
    await post(e, `/api/daily/${DAY}/result`, { deviceId: dev(50), nickname: 'Asha', moves });
    await post(e, `/api/daily/${DAY}/result`, { deviceId: dev(51), nickname: 'Bela', moves });
    const rows = ((await (await get(e, `/api/daily/${DAY}/board`)).json()) as { rows: { rid: string }[] }).rows;
    expect(new Set(rows.map((r) => r.rid)).size).toBe(2);
  });
});
