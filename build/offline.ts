import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Plugin } from 'vite';

/**
 * Offline play: after the build, writes sw.js, a service worker that caches every built file
 * (the whole game is one bundle plus a few public files), so the game opens with no network
 * once it has been opened once. The cache name changes whenever any file name changes, and
 * Vite puts a content hash in every bundle name, so a new release replaces the old cache.
 */
export function offlinePlugin(): Plugin {
  let outDir = '';
  return {
    name: 'holi-offline',
    apply: 'build',
    configResolved(c) {
      outDir = c.build.outDir.startsWith('/') ? c.build.outDir : join(c.root, c.build.outDir);
    },
    // After everything (index.html included) is on disk, so the version can hash real contents.
    closeBundle() {
      const names = listFiles(outDir);
      const files = precacheList(names, []);
      const version = contentVersion(files.filter((f) => f !== './').map((f) => ({ name: f, bytes: readFileSync(join(outDir, f)) })));
      writeFileSync(join(outDir, 'sw.js'), swSource(files, version));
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

/**
 * Cache version from every file's name and contents, so editing any file (even a public one
 * that keeps its name, like the manifest or an icon) gives players a fresh cache.
 */
export function contentVersion(entries: { name: string; bytes: Uint8Array }[]): string {
  const h = createHash('sha256');
  for (const e of [...entries].sort((a, b) => (a.name < b.name ? -1 : 1))) h.update(e.name).update('\0').update(e.bytes).update('\0');
  return h.digest('hex').slice(0, 12);
}

/** The service worker's source, with the file list and cache version filled in. */
export function swSource(files: string[], version: string): string {
  return SW.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files));
}

// Plain JS, runs in the service worker. Cache first for the game's own files; network first
// for page loads (so a new release shows as soon as there is network), falling back to the
// cached page offline or after 3 s on a very slow network; fonts are kept in their own cache.
// skipWaiting + clients.claim are safe only because the game is one bundle with no dynamic
// import(): an open old page never needs a file that the new cache dropped. Revisit this if
// code splitting is ever added. Other origins (the leaderboard
// API, analytics) are not touched, so they behave exactly as without a service worker.
const SW = `/* Holi Flow offline cache. Generated at build time by build/offline.ts. */
const VERSION = '__VERSION__';
const FILES = __FILES__;
const CACHE = 'holi-' + VERSION;
const FONTS = 'holi-fonts';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const at = (f) => new URL(f, self.registration.scope).href;

self.addEventListener('install', (e) => {
  // cache: 'reload' skips the HTTP cache, so a stale index.html can't be precached.
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(at(f), { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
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
      const cached = () =>
        caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || c.match(at('./'))));
      e.respondWith(
        new Promise((resolve) => {
          let done = false;
          const finish = (res) => {
            if (!done && res) {
              done = true;
              resolve(res);
            }
          };
          const timer = setTimeout(() => cached().then(finish), 3000);
          fetch(req)
            .then((res) => {
              clearTimeout(timer);
              finish(res);
            })
            .catch(() => {
              clearTimeout(timer);
              cached().then((hit) => finish(hit || Response.error()));
            });
        }),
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
