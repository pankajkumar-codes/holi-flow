import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as entry from '../worker/src/entry';

describe('worker entry module', () => {
  // The Workers runtime refuses to start a module with other named exports
  // ("Incorrect type for map entry"), so the entry keeps to the default export only.
  it('exports only the default fetch handler', () => {
    expect(Object.keys(entry)).toEqual(['default']);
    expect(typeof entry.default.fetch).toBe('function');
  });

  it('is the module wrangler starts', () => {
    expect(readFileSync('worker/wrangler.toml', 'utf8')).toMatch(/^main = "src\/entry\.ts"$/m);
  });
});
