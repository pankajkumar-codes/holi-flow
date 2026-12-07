import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { handle, mohallaGoal, type D1, type D1Stmt, type Env } from '../worker/src/index';
import { solve } from '../src/core/solver';
import festivals from '../src/levels/festivals.json';
import type { LevelData } from '../src/core/types';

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

const HOLI = (festivals as (LevelData & { festival: string })[]).filter((l) => l.festival === 'holi');
const XMAS = (festivals as (LevelData & { festival: string })[]).filter((l) => l.festival === 'christmas');
const IN_SEASON = Date.UTC(2027, 2, 20, 6, 0);
const OFF_SEASON = Date.UTC(2027, 1, 20, 6, 0);
const dev = (n: number) => `device-${String(n).padStart(12, '0')}`;
const req = (e: Env, method: string, path: string, now: number, body?: unknown, headers: Record<string, string> = {}) =>
  handle(new Request(`https://api.test${path}`, { method, body: body ? JSON.stringify(body) : undefined, headers }), e, now);

describe('mohalla festival challenge', () => {
  const m0 = solve(HOLI[0]).moves;
  const m1 = solve(HOLI[1]).moves;

  it('counts verified pictures per member, once each, and sums them against the goal', async () => {
    const e: Env = { DB: fakeD1() };
    const { code } = (await (await req(e, 'POST', '/api/groups', IN_SEASON, { deviceId: dev(1) })).json()) as { code: string };
    await req(e, 'POST', `/api/groups/${code}/join`, IN_SEASON, { deviceId: dev(2) });
    await req(e, 'PUT', '/api/players/me', IN_SEASON, { deviceId: dev(1), nickname: 'Pinky' });
    const send = (d: number, levelId: string, moves: unknown) => req(e, 'POST', '/api/festival/holi-2027/result', IN_SEASON, { deviceId: dev(d), levelId, moves });
    expect((await send(1, HOLI[0].id, m0)).status).toBe(200);
    expect((await send(1, HOLI[0].id, m0)).status).toBe(200); // a replay counts once
    const r = await send(1, HOLI[1].id, m1);
    expect(await r.json()).toEqual({ pictures: 2 });
    await send(2, HOLI[0].id, m0);
    // Someone outside the mohalla doesn't show.
    await send(3, HOLI[0].id, m0);
    const b = (await (await req(e, 'GET', `/api/festival/holi-2027/board?group=${code}`, IN_SEASON, undefined, { 'x-device-id': dev(2) })).json()) as {
      total: number; goal: number; rows: { nickname: string; pictures: number; me?: boolean }[];
    };
    expect(b.total).toBe(3);
    expect(b.goal).toBe(mohallaGoal(2));
    expect(b.rows).toEqual([{ nickname: 'Pinky', pictures: 2 }, { nickname: 'Player', pictures: 1, me: true }]);
  });

  it('refuses closed seasons, other packs, unknown pictures and moves that do not win', async () => {
    const e: Env = { DB: fakeD1() };
    const send = (now: number, season: string, levelId: string, moves: unknown) => req(e, 'POST', `/api/festival/${season}/result`, now, { deviceId: dev(1), levelId, moves });
    expect((await send(OFF_SEASON, 'holi-2027', HOLI[0].id, m0)).status).toBe(400);
    expect((await send(IN_SEASON, 'holi-2026', HOLI[0].id, m0)).status).toBe(400);
    expect((await send(IN_SEASON, 'holi-2027', XMAS[0].id, solve(XMAS[0]).moves)).status).toBe(404);
    expect((await send(IN_SEASON, 'holi-2027', HOLI[0].id, m0.slice(0, 1))).status).toBe(422);
    // The day after the season ends still takes a late send from its last day.
    expect((await send(Date.UTC(2027, 2, 26, 6, 0), 'holi-2027', HOLI[0].id, m0)).status).toBe(200);
  });

  it('a mohalla goal is ten pictures a member, between 20 and 100', () => {
    expect(mohallaGoal(1)).toBe(20);
    expect(mohallaGoal(4)).toBe(40);
    expect(mohallaGoal(30)).toBe(100);
  });

  it('deleting my data removes festival results too', async () => {
    const e: Env = { DB: fakeD1() };
    const { code } = (await (await req(e, 'POST', '/api/groups', IN_SEASON, { deviceId: dev(1) })).json()) as { code: string };
    await req(e, 'POST', '/api/festival/holi-2027/result', IN_SEASON, { deviceId: dev(1), levelId: HOLI[0].id, moves: m0 });
    await req(e, 'DELETE', '/api/me', IN_SEASON, { deviceId: dev(1) });
    await req(e, 'POST', `/api/groups/${code}/join`, IN_SEASON, { deviceId: dev(2) });
    const b = (await (await req(e, 'GET', `/api/festival/holi-2027/board?group=${code}`, IN_SEASON)).json()) as { total: number };
    expect(b.total).toBe(0);
  });
});
