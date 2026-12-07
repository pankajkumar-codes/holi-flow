/**
 * Progress that syncs to a signed-in account. Merging is a union so that signing in on
 * a second device never loses a level or a streak.
 */
export interface Progress {
  /** stars: 1-3, missing on saves from before stars (counts as 1). */
  completed: Record<string, { bestTicks: number; at: string; stars?: number }>;
  daily: { lastDay: number; streak: number; best: number; tokens: number; results: Record<number, number> };
}

const emptyDaily = (): Progress['daily'] => ({ lastDay: 0, streak: 0, best: 0, tokens: 0, results: {} });

/** Accepts anything (it may come from a client) and returns a clean Progress. */
export function sanitizeProgress(x: unknown): Progress {
  const out: Progress = { completed: {}, daily: emptyDaily() };
  if (!x || typeof x !== 'object') return out;
  const o = x as Record<string, unknown>;
  const comp = o.completed && typeof o.completed === 'object' ? (o.completed as Record<string, unknown>) : {};
  for (const [id, v] of Object.entries(comp).slice(0, 2000)) {
    if (!/^[\w-]{1,32}$/.test(id) || !v || typeof v !== 'object') continue;
    const r = v as Record<string, unknown>;
    const t = Number(r.bestTicks);
    if (!Number.isFinite(t) || t < 0) continue;
    out.completed[id] = { bestTicks: Math.floor(t), at: typeof r.at === 'string' ? r.at.slice(0, 32) : '' };
    const st = Number(r.stars);
    if (Number.isInteger(st) && st >= 1 && st <= 3) out.completed[id].stars = st;
  }
  const d = o.daily && typeof o.daily === 'object' ? (o.daily as Record<string, unknown>) : {};
  const n = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : 0);
  out.daily = { lastDay: n(d.lastDay), streak: n(d.streak), best: n(d.best), tokens: Math.min(2, n(d.tokens)), results: {} };
  const res = d.results && typeof d.results === 'object' ? (d.results as Record<string, unknown>) : {};
  for (const [day, t] of Object.entries(res).slice(-400)) if (/^\d{1,6}$/.test(day)) out.daily.results[Number(day)] = n(t);
  return out;
}

export function mergeProgress(a: Progress, b: Progress): Progress {
  const completed = { ...a.completed };
  for (const [id, v] of Object.entries(b.completed)) {
    const prev = completed[id];
    if (!prev || v.bestTicks < prev.bestTicks) completed[id] = v;
    // Stars are kept at their best on either device, whichever time is kept.
    const stars = Math.max(prev?.stars ?? 0, v.stars ?? 0);
    if (stars) completed[id] = { ...completed[id], stars };
  }
  // The streak record that was played most recently is the live one.
  const newer = b.daily.lastDay > a.daily.lastDay || (b.daily.lastDay === a.daily.lastDay && b.daily.streak > a.daily.streak) ? b.daily : a.daily;
  const results = { ...a.daily.results };
  for (const [day, t] of Object.entries(b.daily.results)) {
    const k = Number(day);
    results[k] = results[k] === undefined ? t : Math.min(results[k], t);
  }
  return {
    completed,
    daily: { ...newer, best: Math.max(a.daily.best, b.daily.best), results },
  };
}
