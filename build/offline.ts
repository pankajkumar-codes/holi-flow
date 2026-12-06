import { createHash } from 'node:crypto';
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Plugin } from 'vite';

/**
 * Offline play: after the build, writes sw.js, a service worker that caches every built file
 * (the whole game is one bundle plus a few public files), so the game opens with no network
 * once it has been opened once. The cache name changes whenever any file name changes, and
 * Vite puts a content hash in every bundle name, so a new release replaces the old cache.
 */
export function offlinePlugin(): Plugin {
  let publicDir = '';
  return {
    name: 'holi-offline',
    apply: 'build',
    configResolved(c) {
      publicDir = c.publicDir;
    },
    generateBundle(_opts, bundle) {
      // index.html is written after this hook runs, so name it here.
      const files = precacheList([...Object.keys(bundle), 'index.html'], publicDir ? listFiles(publicDir) : []);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: swSource(files) });
    },
  };
}

function listFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) walk(p);
      else out.push(relative(dir, p).split('\\').join('/'));
    }
  };
  walk(dir);
  return out;
}

/** Files to cache, as paths relative to the site root: './' first, no source maps, no sw.js. */
export function precacheList(bundleFiles: string[], publicFiles: string[]): string[] {
  const keep = (f: string) => !f.endsWith('.map') && f !== 'sw.js' && !f.startsWith('.');
  return ['./', ...[...new Set([...bundleFiles, ...publicFiles])].filter(keep).sort()];
}

/** The service worker's source, with the file list and a version made from it. */
export function swSource(files: string[]): string {
  const version = createHash('sha256').update(files.join('\n')).digest('hex').slice(0, 12);
  return SW.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files));
}

// Plain JS, runs in the service worker. Cache first for the game's own files; network first
// for page loads (so a new release shows as soon as there is network), falling back to the
// cached page offline; fonts are kept in their own cache. Other origins (the leaderboard
// API, analytics) are not touched, so they behave exactly as without a service worker.
const SW = `/* Holi Flow offline cache. Generated at build time by build/offline.ts. */
const VERSION = '__VERSION__';
const FILES = __FILES__;
const CACHE = 'holi-' + VERSION;
const FONTS = 'holi-fonts';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const at = (f) => new URL(f, self.registration.scope).href;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map(at))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('holi-') && k !== CACHE && k !== FONTS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (req.mode === 'navigate') {
      e.respondWith(
        fetch(req).catch(() =>
          caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || c.match(at('./')))),
        ),
      );
      return;
    }
    // ignoreVary: module scripts are fetched with an Origin header that the cached copies lack.
    e.respondWith(caches.open(CACHE).then((c) => c.match(req, { ignoreVary: true }).then((hit) => hit || fetch(req))));
    return;
  }
  if (FONT_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.open(FONTS).then((c) =>
        c.match(req).then((hit) => {
          const net = fetch(req).then((res) => {
            if (res.ok || res.type === 'opaque') c.put(req, res.clone());
            return res;
          });
          return hit || net;
        }),
      ),
    );
  }
});
`;
