import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

/** `https://example.com/play` → `https://example.com/play/`; anything that isn't an http(s) address → ''. */
export function siteBase(raw: string | undefined): string {
  const s = (raw ?? '').trim();
  if (!/^https?:\/\/[^\s/]+/.test(s)) return '';
  return s.endsWith('/') ? s : `${s}/`;
}

/**
 * Link-preview tags need full addresses: WhatsApp and most social apps ignore a relative
 * picture. With a site address, points og:image at it and adds og:url; without one, leaves
 * the page as written (the preview then shows the title and text only).
 */
export function previewTags(html: string, base: string): string {
  if (!base) return html;
  return html
    .replace('content="./share.png"', `content="${base}share.png"`)
    .replace('<meta property="og:type"', `<meta property="og:url" content="${base}" />\n    <meta property="og:type"`);
}

/** Puts the contact address on the privacy page; without one the page keeps its fallback line. */
export function contactLine(html: string, email: string | undefined): string {
  const e = (email ?? '').trim();
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e)) return html;
  return html.replace(/<!--contact-->[\s\S]*?<!--\/contact-->/g, `<a href="mailto:${e}">${e}</a>`);
}

/**
 * Site details that are only known at build time: VITE_SITE_URL (the game's public address,
 * used for link previews and the share text) and VITE_CONTACT_EMAIL (shown on the privacy page).
 */
export function sitePlugin(env: Record<string, string | undefined> = process.env): Plugin {
  let outDir = '';
  return {
    name: 'holi-site',
    apply: 'build',
    configResolved(c) {
      outDir = c.build.outDir.startsWith('/') ? c.build.outDir : join(c.root, c.build.outDir);
    },
    transformIndexHtml(html) {
      return previewTags(html, siteBase(env.VITE_SITE_URL));
    },
    // Before the offline plugin hashes the files (plugins run closeBundle in order).
    closeBundle() {
      const p = join(outDir, 'privacy.html');
      if (existsSync(p)) writeFileSync(p, contactLine(readFileSync(p, 'utf8'), env.VITE_CONTACT_EMAIL));
    },
  };
}
