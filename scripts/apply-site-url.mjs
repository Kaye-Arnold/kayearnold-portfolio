#!/usr/bin/env node
/**
 * apply-site-url.mjs — single source of truth for the canonical origin.
 *
 * Source files keep the default origin below, so the site works as-is on any
 * static host. At deploy time Netlify runs this script (see netlify.toml) and
 * rewrites every occurrence to SITE_URL.
 *
 * Moving to a custom domain = change ONE string: SITE_URL in netlify.toml.
 *
 * Local dry-run against a copy:  SITE_URL=https://example.dev node scripts/apply-site-url.mjs
 * (It edits files in place — run it on a scratch copy, not your working tree.)
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const DEFAULT_SITE_URL = 'https://kayearnold-portfolio.netlify.app';

// Every file that embeds the absolute origin (canonical, OG/Twitter, JSON-LD,
// robots, sitemap, assistant facts). Functions are bundled after the build
// command, so the rewritten portfolio-facts.mjs is what ships.
// (content/portfolio.json is deliberately not rewritten: it is the source the
//  check compares against, and it is never served.)
const FILES = ['index.html', 'robots.txt', 'sitemap.xml', 'netlify/functions/portfolio-facts.mjs'];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = (process.env.SITE_URL || '').trim();

if (!raw) {
  console.log('[site-url] SITE_URL not set — keeping', DEFAULT_SITE_URL);
  process.exit(0);
}

let target;
try {
  const u = new URL(raw);
  if (u.protocol !== 'https:' || u.pathname.replace(/\/+$/, '') !== '' || u.search || u.hash) throw new Error();
  target = u.origin;
} catch {
  console.error(`[site-url] Invalid SITE_URL "${raw}". Use a bare https origin, e.g. https://kayearnold.dev`);
  process.exit(1);
}

if (target === DEFAULT_SITE_URL) {
  console.log('[site-url] SITE_URL matches default — nothing to rewrite.');
  process.exit(0);
}

let total = 0;
for (const rel of FILES) {
  const file = path.join(root, rel);
  const src = await readFile(file, 'utf8');
  const count = src.split(DEFAULT_SITE_URL).length - 1;
  if (rel === 'index.html' && count === 0 && src.includes(target)) {
    console.log('[site-url] Already applied — nothing to do.');
    process.exit(0);
  }
  if (rel === 'index.html' && count === 0) {
    console.error('[site-url] index.html has no default-origin references — refusing to continue (drift?).');
    process.exit(1);
  }
  if (count) await writeFile(file, src.split(DEFAULT_SITE_URL).join(target));
  console.log(`[site-url] ${rel}: ${count} replaced`);
  total += count;
}
console.log(`[site-url] ${DEFAULT_SITE_URL} → ${target} (${total} occurrences)`);
