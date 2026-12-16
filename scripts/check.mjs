#!/usr/bin/env node
/**
 * check.mjs — the site's test suite. Runs in the Netlify build and in CI.
 *
 *   node scripts/check.mjs
 *
 * Fails (exit 1) when:
 *   • content/portfolio.json is malformed or internally inconsistent
 *     (release history vs latest, hero proof numbers vs the evidence that backs them, …)
 *   • index.html / netlify/functions/portfolio-facts.mjs drifted from the JSON
 *     (someone edited generated output by hand, or forgot to run build-content)
 *   • index.html references a file that does not exist, has duplicate ids,
 *     a dangling #anchor, an <img> without alt/width/height, an insecure URL,
 *     a third-party font request, or leftover placeholder text
 *   • a file exceeds its byte budget (content/portfolio.json → site.budgets)
 *   • the assistant function still sends deprecated Gemini parameters
 *   • netlify.toml no longer runs this check
 *
 * Pure Node (>= 18), no dependencies, < 1 s.
 */
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import {
  ROOT, CONTENT_FILE, FACTS_FILE, PAGE_FILE,
  loadContent, makeContext, renderAll, applyRegions, imageSizeFromBuffer, fmtDate,
} from './build-content.mjs';

const failures = [];
const notes = [];
const fail = (where, msg) => failures.push(`${where}: ${msg}`);
const note = (msg) => notes.push(msg);
const rel = (p) => path.relative(ROOT, p) || '.';

const exists = async (p) => stat(path.join(ROOT, p)).then((s) => s.isFile(), () => false);
const bytes = async (p) => (await stat(path.join(ROOT, p))).size;
const isHttps = (u) => /^https:\/\/[^\s"'<>]+$/.test(u);
const isIsoDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
const isSlug = (s) => /^[a-z][a-z0-9-]*$/.test(s);

/* ------------------------------------------------------------------
   1. content/portfolio.json — shape and invariants
------------------------------------------------------------------- */
async function checkContent(c) {
  const W = CONTENT_FILE;
  const req = (obj, keys, where) => keys.forEach((k) => { if (obj[k] === undefined || obj[k] === '') fail(W, `${where}.${k} is missing`); });

  if (!isIsoDate(c.verifiedOn)) fail(W, 'verifiedOn must be YYYY-MM-DD');

  const id = c.identity;
  req(id, ['name', 'title', 'headline', 'lede', 'email', 'site', 'availability', 'notProvided'], 'identity');
  if (!/^[^@\s]+@[^@\s]+\.[a-z]+$/i.test(id.email)) fail(W, `identity.email "${id.email}" is not an email address`);
  if (!isHttps(id.site) || id.site.endsWith('/')) fail(W, 'identity.site must be a bare https origin without trailing slash');
  for (const [k, u] of Object.entries(id.socials)) if (!isHttps(u)) fail(W, `identity.socials.${k} must be https`);
  if (!id.socials.x || !id.socials.x.endsWith('/' + id.xHandle.replace(/^@/, ''))) fail(W, 'identity.xHandle must match identity.socials.x');
  if (!(Number.isInteger(id.education.classOf) && id.education.classOf >= 2025)) fail(W, 'identity.education.classOf must be a year');
  if (!Array.isArray(id.tools) || id.tools.length < 5) fail(W, 'identity.tools should list at least 5 tools');

  if (!Array.isArray(c.recruiter.items) || c.recruiter.items.length !== 4) fail(W, 'recruiter.items must have exactly 4 rows');

  // projects
  const ids = new Set();
  const orders = new Set();
  const featured = c.projects.filter((p) => p.featured);
  if (featured.length !== 3) fail(W, `expected 3 featured projects, found ${featured.length}`);
  for (const p of c.projects) {
    const w = `${W} › projects[${p.id}]`;
    if (!isSlug(p.id)) fail(w, 'id must be a slug');
    if (ids.has(p.id)) fail(w, 'duplicate id'); ids.add(p.id);
    if (orders.has(p.order)) fail(w, 'duplicate order'); orders.add(p.order);
    req(p, ['name', 'platform', 'kicker', 'summary', 'status', 'stack', 'links', 'limits'], 'project');
    if (!['live', 'released', 'progress'].includes(p.status.kind)) fail(w, `status.kind "${p.status.kind}" unknown`);
    if (p.status.kind === 'live' && !p.links.live) fail(w, 'status is live but links.live is missing');
    if (p.status.kind === 'progress' && p.links.live) fail(w, 'in-progress work must not advertise a live link');
    for (const [k, l] of Object.entries(p.links)) {
      const list = k === 'evidence' ? l : [l];
      for (const link of list) {
        if (!link || !link.label || !isHttps(link.url)) fail(w, `links.${k} needs a label and an https url`);
      }
    }
    if (!p.links.source) fail(w, 'every project needs links.source');
    if (p.featured) {
      req(p, ['problem', 'users', 'constraints', 'decisions', 'validation', 'research', 'artifact'], 'featured project');
      if (p.decisions.length < 3) fail(w, 'a case study needs at least 3 decisions');
      for (const d of p.decisions) {
        if (!d.title || !d.text) fail(w, 'decision needs title and text');
        if (!d.evidence || !isHttps(d.evidence.url)) fail(w, `decision "${d.title}" has no evidence link`);
      }
      for (const v of p.validation) {
        if (!['verified', 'pending', 'gap', 'none'].includes(v.status)) fail(w, `validation "${v.title}" has unknown status "${v.status}"`);
        if (v.status === 'verified' && !v.evidence) fail(w, `validation "${v.title}" is marked verified without evidence`);
      }
      if (typeof p.research.formal !== 'boolean' || !p.research.note) fail(w, 'research.formal (boolean) and research.note are required');
      if (p.research.formal === false && !/no formal user research/i.test(p.research.note)) fail(w, 'research.note must say plainly that no formal user research was done');
    }
    if (p.release) {
      const r = p.release;
      if (!isIsoDate(r.date)) fail(w, 'release.date must be YYYY-MM-DD');
      if (!Number.isInteger(r.bytes) || r.bytes < 100000) fail(w, 'release.bytes must be the exact APK size in bytes');
      if (!isHttps(r.url) || !isHttps(r.latest)) fail(w, 'release.url/latest must be https');
      const last = r.history[r.history.length - 1];
      if (r.count !== r.history.length) fail(w, `release.count (${r.count}) ≠ history length (${r.history.length})`);
      if (!last || last.version !== r.version || last.date !== r.date || last.bytes !== r.bytes) fail(w, 'release.history must end with the latest release (same version, date, bytes)');
      for (let i = 1; i < r.history.length; i++) if (r.history[i].date < r.history[i - 1].date) fail(w, 'release.history must be chronological');
      if (!r.url.endsWith('/tag/' + r.version)) fail(w, 'release.url should point at the tag of release.version');
    }
    if (p.screenshots) {
      if (!['phone', 'web', 'framed'].includes(p.screenshots.kind)) fail(w, 'screenshots.kind must be phone, web or framed');
      if (!p.screenshots.caption || !/mockup|prototype|design|captur|local build/i.test(p.screenshots.caption)) fail(w, 'screenshots.caption must say what the images are (mockup / prototype / capture)');
      for (const it of p.screenshots.items) {
        if (!it.src || !it.src.startsWith('assets/projects/') || !it.src.endsWith('.webp')) fail(w, `screenshot "${it.src}" must live in assets/projects/*.webp`);
        if (!it.alt || it.alt.length < 15) fail(w, `screenshot "${it.src}" needs a descriptive alt`);
        if (it.lightSrc && (!it.lightSrc.startsWith('assets/projects/') || !it.lightSrc.endsWith('.webp'))) fail(w, `light screenshot "${it.lightSrc}" must live in assets/projects/*.webp`);
        for (const f of [it.src, it.lightSrc]) if (f && !(await exists(f))) fail(w, `screenshot ${f} is declared but missing`);
      }
    }
    if (!p.featured && !p.screenshots) fail(w, 'a project needs screenshots');
  }

  // proof strip must be backed by the data it summarises
  const manifest = c.projects.find((p) => p.id === 'manifest');
  const cadence = c.projects.find((p) => p.id === 'cadence');
  const trust = c.projects.find((p) => p.id === 'campustrust');
  const releases = c.projects.reduce((n, p) => n + (p.release ? p.release.count : 0), 0);
  const expected = {
    rlsTables: manifest && `${manifest.metrics.rlsTables}/${manifest.metrics.tables}`,
    releases: String(releases),
    fsmStates: cadence && String(cadence.artifact.rows.length),
    rulesCollections: trust && String(trust.artifact.rows.length),
  };
  for (const item of c.proof) {
    if (!(item.check in expected)) { fail(W, `proof "${item.label}" has unknown check "${item.check}"`); continue; }
    if (expected[item.check] !== item.value) fail(W, `proof "${item.label}" says ${item.value} but the data says ${expected[item.check]}`);
    if (!item.href.startsWith('#')) fail(W, 'proof.href must be an in-page anchor');
  }
  if (manifest) {
    const m = manifest.metrics;
    if (m.rlsTables !== m.tables) fail(W, 'manifest: not every table is under RLS — the copy must change');
    if (m.callerChecked > m.policies) fail(W, 'manifest: callerChecked cannot exceed policies');
    const d = JSON.stringify(manifest.decisions) + JSON.stringify(manifest.validation);
    for (const n of [m.tables, m.policies, m.callerChecked]) if (!d.includes(String(n))) fail(W, `manifest copy no longer mentions metric ${n}`);
  }
  if (cadence) {
    const states = new Set(cadence.artifact.rows.flatMap((r) => [r.from, ...r.to]));
    for (const r of cadence.artifact.rows) if (!states.has(r.from)) fail(W, 'cadence fsm: unreachable state');
    if (states.size !== cadence.artifact.rows.length) fail(W, `cadence fsm: ${states.size} states referenced but ${cadence.artifact.rows.length} rows`);
  }

  for (const pl of c.pillars) {
    for (const e of pl.evidence) if (e !== 'site' && !ids.has(e)) fail(W, `pillar ${pl.num} points at unknown project "${e}"`);
  }
  if (!c.assistant.greeting || !c.assistant.chips || c.assistant.chips.length < 3) fail(W, 'assistant.greeting and ≥3 chips are required');
  for (const name of featured.map((p) => p.name)) if (!c.assistant.greeting.includes(name)) fail(W, `assistant.greeting should name flagship "${name}"`);
}

/* ------------------------------------------------------------------
   2. drift — committed output == render(JSON)
------------------------------------------------------------------- */
async function checkDrift(c, ctx) {
  const page = await readFile(path.join(ROOT, PAGE_FILE), 'utf8');
  const facts = await readFile(path.join(ROOT, FACTS_FILE), 'utf8').catch(() => '');
  const { regions, facts: wantFacts } = renderAll(c, ctx);
  const { html, missing } = applyRegions(page, regions);
  if (missing.length) fail(PAGE_FILE, `missing generated-region markers: ${missing.join(', ')}`);
  if (html !== page) fail(PAGE_FILE, 'generated regions are out of date — run: node scripts/build-content.mjs');
  if (wantFacts !== facts) fail(FACTS_FILE, 'out of date — run: node scripts/build-content.mjs');
  return page;
}

/* ------------------------------------------------------------------
   3. index.html — static sanity (no DOM library, regex is enough here)
------------------------------------------------------------------- */
async function checkPage(c, page) {
  const W = PAGE_FILE;
  const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const seen = new Set();
  for (const id of ids) { if (seen.has(id)) fail(W, `duplicate id="${id}"`); seen.add(id); }

  for (const m of page.matchAll(/href="#([^"]+)"/g)) if (!seen.has(m[1])) fail(W, `dangling anchor href="#${m[1]}"`);
  for (const attr of ['aria-labelledby', 'aria-describedby', 'aria-controls']) {
    for (const m of page.matchAll(new RegExp(`${attr}="([^"]+)"`, 'g'))) {
      for (const ref of m[1].split(/\s+/)) if (!seen.has(ref)) fail(W, `${attr} points at missing id "${ref}"`);
    }
  }
  for (const m of page.matchAll(/<label[^>]*\sfor="([^"]+)"/g)) if (!seen.has(m[1])) fail(W, `<label for="${m[1]}"> has no field`);

  // local file references
  const refs = new Set();
  for (const m of page.matchAll(/(?:src|href|data-light-src)="((?:assets|css|js)\/[^"#?]+)"/g)) refs.add(m[1]);
  for (const r of refs) if (!(await exists(r))) fail(W, `references missing file ${r}`);

  // images
  for (const m of page.matchAll(/<img\b[^>]*>/g)) {
    const tag = m[0];
    if (!/\salt="/.test(tag)) fail(W, `<img> without alt: ${tag.slice(0, 80)}`);
    if (!/\swidth="\d+"/.test(tag) || !/\sheight="\d+"/.test(tag)) fail(W, `<img> without width/height: ${tag.slice(0, 80)}`);
    const src = (tag.match(/\ssrc="([^"]+)"/) || [])[1];
    if (src && await exists(src)) {
      const dim = imageSizeFromBuffer(await readFile(path.join(ROOT, src)));
      const w = Number((tag.match(/\swidth="(\d+)"/) || [])[1]);
      const h = Number((tag.match(/\sheight="(\d+)"/) || [])[1]);
      if (dim && (dim.width !== w || dim.height !== h)) fail(W, `${src} is ${dim.width}×${dim.height} but markup says ${w}×${h}`);
    }
  }

  // security / privacy / honesty
  if (/http:\/\/(?!www\.w3\.org|schema\.org)/.test(page)) fail(W, 'insecure http:// URL');
  if (/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(page)) fail(W, 'third-party font request (fonts are self-hosted)');
  if (/<a\b[^>]*target="_blank"(?![^>]*rel="[^"]*noopener)/.test(page)) fail(W, 'target="_blank" link without rel="noopener"');
  for (const bad of ['TODO', 'lorem', 'Lorem', 'placeholder-', 'XXX', 'coming soon']) if (page.includes(bad)) fail(W, `placeholder text "${bad}" left in the page`);
  if (!/<meta name="description" content="[^"]{80,}">/.test(page)) fail(W, 'meta description missing or too short');
  if (!page.includes(`<link rel="canonical" href="${c.identity.site}/">`)) fail(W, 'canonical URL does not match identity.site');
  if (!page.includes(`content="${c.identity.site}/assets/images/og.jpg"`)) fail(W, 'og:image must be the absolute URL of assets/images/og.jpg');
  if (!page.includes(`mailto:${c.identity.email}`)) fail(W, 'contact email not linked');
  for (const u of Object.values(c.identity.socials)) if (!page.includes(`href="${u}"`)) fail(W, `social link ${u} missing`);
  if (!page.includes(String(c.identity.education.classOf)) || !page.includes(c.identity.education.institution)) fail(W, 'education line (institution + class year) missing');
  if (!page.includes(`Facts verified ${fmtDate(c.verifiedOn)}`)) fail(W, `footer must say "Facts verified ${fmtDate(c.verifiedOn)}" (verifiedOn in the JSON)`);
  if (!/Gemini/.test(page.slice(page.indexOf('id="chat-panel"')))) fail(W, 'assistant panel must disclose that questions go to Google Gemini');
  const ld = page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!ld) fail(W, 'JSON-LD missing');
  else { try { const o = JSON.parse(ld[1]); if (o['@type'] !== 'Person' || o.name !== c.identity.name) fail(W, 'JSON-LD is not the Person record'); } catch { fail(W, 'JSON-LD does not parse'); } }

  // stale facts: an older release version must not appear outside the history line
  for (const p of c.projects) {
    if (!p.release) continue;
    if (!page.includes(p.release.version)) fail(W, `${p.name}: latest release ${p.release.version} not shown`);
  }

  // portrait
  const pt = c.identity.portrait;
  if (pt) {
    if (!(await exists(pt.src))) fail(pt.src, 'identity.portrait.src is missing');
    if (!pt.alt) fail(W, 'identity.portrait.alt is required');
  }

  // og image dimensions
  if (await exists('assets/images/og.jpg')) {
    const d = imageSizeFromBuffer(await readFile(path.join(ROOT, 'assets/images/og.jpg')));
    if (!d || d.width !== 1200 || d.height !== 630) fail('assets/images/og.jpg', `must be 1200×630 (found ${d ? d.width + '×' + d.height : 'unreadable'})`);
  } else fail('assets/images/og.jpg', 'missing');
}

/* ------------------------------------------------------------------
   4. budgets, function, config, sitemap
------------------------------------------------------------------- */
async function checkBudgets(c) {
  const b = c.site.budgets;
  const html = await bytes(PAGE_FILE);
  const css = await bytes('css/style.css');
  const jsFiles = (await readdir(path.join(ROOT, 'js'))).filter((f) => f.endsWith('.js'));
  let js = 0; for (const f of jsFiles) js += await bytes(path.join('js', f));
  const fontFiles = (await readdir(path.join(ROOT, 'assets/fonts'))).filter((f) => f.endsWith('.woff2'));
  let fonts = 0; for (const f of fontFiles) fonts += await bytes(path.join('assets/fonts', f));
  const imgs = (await readdir(path.join(ROOT, 'assets/projects'))).filter((f) => /\.(webp|png|jpg)$/.test(f));
  const over = (name, got, max) => { if (got > max) fail('budget', `${name} is ${got} B, budget ${max} B`); };
  over('index.html', html, b.html); over('css/style.css', css, b.css); over('js/*', js, b.jsTotal); over('assets/fonts/*.woff2', fonts, b.fontsTotal);
  for (const f of imgs) over(`assets/projects/${f}`, await bytes(path.join('assets/projects', f)), b.imageMax);
  note(`weights: html ${(html / 1024).toFixed(1)} KB · css ${(css / 1024).toFixed(1)} KB · js ${(js / 1024).toFixed(1)} KB · fonts ${(fonts / 1024).toFixed(1)} KB · ${imgs.length} screenshots`);
  if (fontFiles.length !== 3) fail('assets/fonts', `expected 3 woff2 files, found ${fontFiles.length}`);
}

async function checkFunction() {
  const W = 'netlify/functions/chat.mjs';
  const src = await readFile(path.join(ROOT, W), 'utf8');
  if (/^\s*(temperature|topP|topK)\s*:/m.test(src)) fail(W, 'sends temperature/topP/topK — deprecated on Gemini 3.6+ (ignored now, rejected later)');
  if (!src.includes('from "./portfolio-facts.mjs"')) fail(W, 'must import PORTFOLIO_FACTS from the generated module');
  if (/["'](minimal|low|medium|high)["']\s*\]/.test(src)) fail(W, 'thinkingLevel values must be upper-case enum members');
  if (!/rateLimit:\s*{/.test(src)) fail(W, 'edge rate limit config missing');
  if (/console\.log\([^)]*(message|history|reply)\b/.test(src)) fail(W, 'must never log visitor text');
}

async function checkConfig(c) {
  const toml = await readFile(path.join(ROOT, 'netlify.toml'), 'utf8');
  if (!/command\s*=\s*"[^"]*scripts\/check\.mjs/.test(toml)) fail('netlify.toml', 'build command must run scripts/check.mjs');
  if (!toml.includes(`SITE_URL = "${c.identity.site}"`)) fail('netlify.toml', 'SITE_URL must equal identity.site in the JSON');
  for (const f of ['/scripts/*', '/netlify/*', '/content/*']) if (!toml.includes(`from = "${f}"`)) fail('netlify.toml', `missing 404 redirect for ${f}`);
  const sitemap = await readFile(path.join(ROOT, 'sitemap.xml'), 'utf8');
  if (!sitemap.includes(`<loc>${c.identity.site}/</loc>`)) fail('sitemap.xml', 'loc must be identity.site');
  const robots = await readFile(path.join(ROOT, 'robots.txt'), 'utf8');
  if (!robots.includes(`${c.identity.site}/sitemap.xml`)) fail('robots.txt', 'sitemap line must use identity.site');
  const ignore = await readFile(path.join(ROOT, '.gitignore'), 'utf8');
  if (!ignore.includes('_export-do-not-commit/')) fail('.gitignore', 'local export bundle must stay ignored');
}

/* ------------------------------------------------------------------ */
const started = Date.now();
const content = await loadContent();
const ctx = await makeContext(ROOT, content);
await checkContent(content);
const page = await checkDrift(content, ctx);
await checkPage(content, page);
await checkBudgets(content);
await checkFunction();
await checkConfig(content);

if (!ctx.cvExists) note(`no CV at ${content.identity.cv.path} — the download button is omitted until the PDF is committed`);
for (const n of notes) console.log(`[check] ${n}`);
if (failures.length) {
  console.error(`\n[check] ${failures.length} problem${failures.length === 1 ? '' : 's'}:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`[check] ok — ${rel(path.join(ROOT, CONTENT_FILE))} → ${PAGE_FILE} + ${FACTS_FILE} consistent (${Date.now() - started} ms)`);
