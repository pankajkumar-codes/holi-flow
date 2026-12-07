import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contactLine, previewTags, siteBase } from '../build/site';

const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const privacy = readFileSync(new URL('../public/privacy.html', import.meta.url), 'utf8');

describe('site details set at build time', () => {
  it('normalises the site address', () => {
    expect(siteBase('https://example.in')).toBe('https://example.in/');
    expect(siteBase(' https://example.in/holi/ ')).toBe('https://example.in/holi/');
    expect(siteBase('example.in')).toBe('');
    expect(siteBase(undefined)).toBe('');
  });
  it('the page has link-preview tags and loads nothing from a font host', () => {
    for (const tag of ['og:title', 'og:description', 'og:image', 'og:image:width', 'og:image:height']) expect(index).toContain(`property="${tag}"`);
    expect(index).toContain('name="twitter:card" content="summary_large_image"');
    expect(index).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
  });
  it('gives the preview picture a full address when the site address is known', () => {
    const out = previewTags(index, 'https://example.in/holi/');
    expect(out).toContain('<meta property="og:image" content="https://example.in/holi/share.png" />');
    expect(out).toContain('<meta property="og:url" content="https://example.in/holi/" />');
    expect(previewTags(index, '')).toBe(index);
  });
  it('puts the contact address on the privacy page, or keeps the fallback line', () => {
    const out = contactLine(privacy, 'help@example.in');
    expect(out).toContain('Questions or requests: <a href="mailto:help@example.in">help@example.in</a></p>');
    expect(out).not.toContain('<!--contact-->');
    expect(contactLine(privacy, undefined)).toBe(privacy);
    expect(contactLine(privacy, 'x"><script>@a.b')).toBe(privacy);
  });
});
