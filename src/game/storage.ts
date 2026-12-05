import type { Lang } from './strings';

export type Speed = 'slow' | 'normal' | 'fast';

export interface SaveData {
  version: 1;
  completed: Record<string, { bestTicks: number; at: string }>;
  settings: { sound: boolean; symbols: boolean; speed: Speed; lang: Lang };
}

const KEY = 'holiflow.save.v1';

function defaults(): SaveData {
  const hindi = typeof navigator !== 'undefined' && navigator.language?.startsWith('hi');
  return {
    version: 1,
    completed: {},
    settings: { sound: true, symbols: false, speed: 'normal', lang: hindi ? 'hi' : 'en' },
  };
}

let cache: SaveData | null = null;

export function load(): SaveData {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as SaveData;
      const base = defaults();
      cache = { ...base, ...d, settings: { ...base.settings, ...d.settings } };
      return cache;
    }
  } catch {
    // Private mode or corrupt data: start fresh.
  }
  cache = defaults();
  return cache;
}

export function save(): void {
  if (!cache) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // Storage full or blocked: progress lives for this session only.
  }
}

export function markCompleted(levelId: string, ticks: number): void {
  const d = load();
  const prev = d.completed[levelId];
  if (!prev || ticks < prev.bestTicks) d.completed[levelId] = { bestTicks: ticks, at: new Date().toISOString() };
  save();
}
