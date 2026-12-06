import { describe, expect, it } from 'vitest';
import { contentVersion, precacheList, swSource } from '../build/offline';
import { isIosSafari, isStandalone } from '../src/game/install';
import manifest from '../public/manifest.webmanifest?raw';
import { existsSync } from 'node:fs';

describe('offline cache', () => {
  it('caches the page, the bundle and public files, without maps or itself', () => {
    const list = precacheList(['index.html', 'assets/index-abc.js', 'assets/index-abc.js.map', 'sw.js'], ['favicon.svg', 'icons/icon-192.png', '.DS_Store']);
    expect(list).toEqual(['./', 'assets/index-abc.js', 'favicon.svg', 'icons/icon-192.png', 'index.html']);
  });

  it('changes the cache version when a file is renamed or only its contents change', () => {
    const b = (t: string) => new TextEncoder().encode(t);
    const base = contentVersion([{ name: 'manifest.webmanifest', bytes: b('{"name":"Holi Flow"}') }, { name: 'index.html', bytes: b('<html>') }]);
    expect(base).toMatch(/^[0-9a-f]{12}$/);
    // Same files in another order: same version.
    expect(contentVersion([{ name: 'index.html', bytes: b('<html>') }, { name: 'manifest.webmanifest', bytes: b('{"name":"Holi Flow"}') }])).toBe(base);
    // Same names, edited manifest: new version.
    expect(contentVersion([{ name: 'manifest.webmanifest', bytes: b('{"name":"Holi Flow!"}') }, { name: 'index.html', bytes: b('<html>') }])).not.toBe(base);
    // Renamed file: new version.
    expect(contentVersion([{ name: 'app.webmanifest', bytes: b('{"name":"Holi Flow"}') }, { name: 'index.html', bytes: b('<html>') }])).not.toBe(base);
  });

  it('writes the file list and version into the worker', () => {
    const src = swSource(['./', 'assets/index-aaa.js'], 'abcdef123456');
    expect(src).toContain("VERSION = 'abcdef123456'");
    expect(src).toContain('["./","assets/index-aaa.js"]');
    expect(src).not.toContain('__FILES__');
    expect(src).toContain("cache: 'reload'");
  });
});

describe('install', () => {
  it('has a valid manifest whose icons exist', () => {
    const m = JSON.parse(manifest);
    expect(m.display).toBe('standalone');
    expect(m.start_url).toBe('./');
    const sizes = m.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    expect(m.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
    for (const i of m.icons) expect(existsSync(`public/${i.src}`), i.src).toBe(true);
  });

  it('spots iPhone Safari but not Chrome on iPhone or Android', () => {
    const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    const crios = iphone.replace('Version/18.0', 'CriOS/131.0');
    const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
    const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
    expect(isIosSafari(iphone, 5)).toBe(true);
    expect(isIosSafari(crios, 5)).toBe(false);
    expect(isIosSafari(ipad, 5)).toBe(true);
    expect(isIosSafari(ipad, 0)).toBe(false);
    expect(isIosSafari(android, 5)).toBe(false);
  });

  it('knows when it already runs as an installed app', () => {
    const win = (standalone: boolean, media: boolean) =>
      ({ navigator: { standalone }, matchMedia: () => ({ matches: media }) }) as unknown as Window;
    expect(isStandalone(win(true, false))).toBe(true);
    expect(isStandalone(win(false, true))).toBe(true);
    expect(isStandalone(win(false, false))).toBe(false);
  });
});
