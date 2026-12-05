import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { handle, type D1, type D1Stmt, type Deps, type Env } from '../worker/src/index';
import { dailyLevel, dailyNumber } from '../src/core/daily';
import { solve } from '../src/core/solver';
import { mergeProgress, sanitizeProgress } from '../src/core/progress';

function fakeD1(): { d1: D1; db: DatabaseSync } {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'));
  const d1: D1 = {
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
  return { d1, db };
}

const NOW = Date.UTC(2026, 11, 5, 12, 0);
const DAY = dailyNumber(NOW);
/** Fake Google: a credential "good:<sub>" is valid for that user. */
const deps: Deps = { verifyGoogle: async (t) => (t.startsWith('good:') ? { sub: t.slice(5), email: `${t.slice(5)}@example.com` } : null) };
const dev = (n: number) => `device-${String(n).padStart(12, '0')}`;

function setup() {
  const { d1, db } = fakeD1();
  const env: Env = { DB: d1, GOOGLE_CLIENT_ID: 'cid' };
  const req = (method: string, path: string, body?: unknown, token?: string) =>
    handle(new Request(`https://api.test${path}`, {
      method, body: body ? JSON.stringify(body) : undefined,
      headers: token ? { authorization: `Bearer ${token}` } : {},
    }), env, NOW, deps);
  const count = (t: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n;
  return { env, req, count };
}

const prog = (ids: string[], lastDay = 0, streak = 0) => ({
  completed: Object.fromEntries(ids.map((id) => [id, { bestTicks: 100, at: '' }])),
  daily: { lastDay, streak, best: streak, tokens: 0, results: {} },
});

describe('accounts', () => {
  it('signs up, syncs progress to a second device, and deletes everything', async () => {
    const { req, count } = setup();
    const moves = solve(dailyLevel(DAY)).moves;
    await req('POST', `/api/daily/${DAY}/result`, { deviceId: dev(1), moves });

    const a = await (await req('POST', '/api/auth/google', { credential: 'good:u1', deviceId: dev(1), progress: prog(['c1-00', 'c1-01']) })).json() as { token: string; deviceId: string; email: string };
    expect(a.token).toMatch(/^[a-f0-9]{64}$/);
    expect(a.deviceId).toBe(dev(1));
    expect(a.email).toBe('u1@example.com');

    // Second device with its own score and progress joins the account.
    await req('POST', `/api/daily/${DAY}/result`, { deviceId: dev(2), moves });
    const b = await (await req('POST', '/api/auth/google', { credential: 'good:u1', deviceId: dev(2), progress: prog(['c1-02']) })).json() as { token: string; deviceId: string; progress: { completed: object } };
    expect(b.deviceId).toBe(dev(1));
    expect(Object.keys(b.progress.completed).sort()).toEqual(['c1-00', 'c1-01', 'c1-02']);
    expect(count('daily_results')).toBe(1);

    const me = await (await req('GET', '/api/account', undefined, a.token)).json() as { email: string };
    expect(me.email).toBe('u1@example.com');

    const del = await req('DELETE', '/api/me', { deviceId: dev(2) }, b.token);
    expect(await del.json()).toEqual({ deleted: true, account: true });
    for (const t of ['accounts', 'sessions', 'daily_results', 'players', 'group_members']) expect(count(t)).toBe(0);
    expect((await req('GET', '/api/account', undefined, a.token)).status).toBe(401);
  });

  it('rejects bad credentials and works only when configured', async () => {
    const { req, env } = setup();
    expect((await req('POST', '/api/auth/google', { credential: 'bad', deviceId: dev(3) })).status).toBe(401);
    expect((await req('GET', '/api/account', undefined, 'f'.repeat(64))).status).toBe(401);
    delete env.GOOGLE_CLIENT_ID;
    expect((await req('POST', '/api/auth/google', { credential: 'good:x', deviceId: dev(3) })).status).toBe(503);
  });

  it('logout ends the session and progress updates merge', async () => {
    const { req } = setup();
    const a = await (await req('POST', '/api/auth/google', { credential: 'good:u2', deviceId: dev(4), progress: prog(['a']) })).json() as { token: string };
    const p = await (await req('PUT', '/api/account/progress', { progress: prog(['b'], 5, 2) }, a.token)).json() as { progress: { completed: object; daily: { streak: number } } };
    expect(Object.keys(p.progress.completed).sort()).toEqual(['a', 'b']);
    expect(p.progress.daily.streak).toBe(2);
    await req('POST', '/api/auth/logout', undefined, a.token);
    expect((await req('GET', '/api/account', undefined, a.token)).status).toBe(401);
  });
});

describe('progress merge', () => {
  it('keeps the best time and the most recent streak, and cleans junk', () => {
    const a = sanitizeProgress({ completed: { x: { bestTicks: 50 }, '<bad>': { bestTicks: 1 } }, daily: { lastDay: 3, streak: 3, best: 4, tokens: 9 } });
    expect(Object.keys(a.completed)).toEqual(['x']);
    expect(a.daily.tokens).toBe(2);
    const b = sanitizeProgress({ completed: { x: { bestTicks: 40 } }, daily: { lastDay: 5, streak: 1, best: 2 } });
    const m = mergeProgress(a, b);
    expect(m.completed.x.bestTicks).toBe(40);
    expect(m.daily.streak).toBe(1);
    expect(m.daily.best).toBe(4);
    expect(sanitizeProgress('nope').completed).toEqual({});
  });
});
