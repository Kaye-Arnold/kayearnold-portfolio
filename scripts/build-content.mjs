#!/usr/bin/env node
/**
 * build-content.mjs — renders content/portfolio.json into the site.
 *
 *   node scripts/build-content.mjs          write the generated regions
 *   node scripts/build-content.mjs --check  report drift, write nothing (exit 1 on drift)
 *
 * What it owns
 *   • index.html: every block between `<!-- @generated:NAME -->` and
 *     `<!-- @/generated:NAME -->`. Everything outside the markers is
 *     hand-written and left untouched.
 *   • netlify/functions/portfolio-facts.mjs: the plain-text facts the
 *     portfolio assistant is allowed to answer from.
 *
 * The rendered output is committed, so the site works on any static host
 * with no build step. `scripts/check.mjs` fails the Netlify build when the
 * committed output no longer matches this file + the JSON ("drift").
 *
 * Pure Node (>= 18), no dependencies.
 */
import { readFile, writeFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CONTENT_FILE = 'content/portfolio.json';
export const FACTS_FILE = 'netlify/functions/portfolio-facts.mjs';
export const PAGE_FILE = 'index.html';

/* ------------------------------------------------------------------
   Helpers
------------------------------------------------------------------- */
export const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function fmtDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
export function fmtBytes(bytes) {
  const mib = bytes / 1048576;
  return `${mib >= 10 ? mib.toFixed(1) : mib.toFixed(1)} MiB`;
}
const pad2 = (n) => String(n).padStart(2, '0');
const join = (parts) => parts.filter(Boolean).join('\n');
const indent = (html, n) => html.split('\n').map((l) => (l ? ' '.repeat(n) + l : l)).join('\n');

/** Inline markup subset used in JSON text: `code` → <code>. Everything else escaped. */
export function inline(text) {
  return esc(text).replace(/`([^`]+)`/g, '<code>$1</code>');
}

function evidenceLink(ev, cls = 'evidence') {
  if (!ev) return '';
  return `<a class="${cls}" href="${esc(ev.url)}" target="_blank" rel="noopener">${esc(ev.label)}<span class="sr-only"> (opens in a new tab)</span></a>`;
}

function statusPill(status) {
  return `<span class="pill pill--${esc(status.kind)}">${esc(status.label)}</span>`;
}

/* ------------------------------------------------------------------
   Region renderers (index.html)
------------------------------------------------------------------- */
export function renderJsonLd(c) {
  const id = c.identity;
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: id.name,
    url: id.site + '/',
    jobTitle: id.title,
    email: `mailto:${id.email}`,
    image: `${id.site}/assets/images/og.jpg`,
    sameAs: Object.values(id.socials),
    alumniOf: { '@type': 'CollegeOrUniversity', name: id.education.institution },
    address: { '@type': 'PostalAddress', addressCountry: 'UG' },
    knowsAbout: id.tools,
  };
  // "</" cannot appear inside a <script> block
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/<\//g, '<\\/')}</script>`;
}

export function renderHero(c, ctx) {
  const id = c.identity;
  const cv = ctx.cvExists
    ? `<a class="btn btn--ghost" href="${esc(id.cv.path)}" download>${esc(id.cv.label)}</a>`
    : '';
  return join([
    `<p class="hero-eyebrow">${esc(id.title)}</p>`,
    `<h1 class="hero-title" id="hero-heading">${esc(id.headline)}</h1>`,
    `<p class="hero-lede">${esc(id.lede)}</p>`,
    `<div class="hero-cta">`,
    `  <a class="btn btn--primary" href="#work">See the work</a>`,
    `  <a class="btn btn--ghost" href="mailto:${esc(id.email)}">Email Kaye</a>`,
    cv ? `  ${cv}` : '',
    `  <a class="btn btn--link" href="${esc(id.socials.github)}" target="_blank" rel="noopener">GitHub<span class="sr-only"> (opens in a new tab)</span></a>`,
    `</div>`,
    `<p class="hero-status"><span class="status-dot" aria-hidden="true"></span><span class="hero-status-item">Open to roles</span><span class="hero-status-item">${esc(id.location.country)} <span class="clock" id="clock" data-tz="${esc(id.location.timezone)}">(${esc(id.location.utcOffset)})</span></span><span class="hero-status-item">remote-friendly</span></p>`,
  ]);
}

export function renderPortrait(c, ctx) {
  const pt = c.identity.portrait;
  if (!pt || !ctx.assetExists(pt.src)) return '<!-- no portrait file -->';
  const d = ctx.imageSize(pt.src);
  return `<img class="portrait" src="${esc(pt.src)}" alt="${esc(pt.alt)}" width="${d.width}" height="${d.height}" decoding="async" fetchpriority="high">`;
}

export function renderReel(c, ctx) {
  const items = c.projects.slice().sort((a, b) => a.order - b.order).filter((p) => p.screenshots && p.screenshots.items.length);
  return join([
    `<ul class="reel" aria-label="Projects">`,
    ...items.map((p) => {
      const it = p.screenshots.items[0];
      const d = ctx.imageSize(it.src);
      const light = it.lightSrc && ctx.assetExists(it.lightSrc) ? ` data-light-src="${esc(it.lightSrc)}"` : '';
      return join([
        `  <li class="reel-item reel-item--${esc(p.screenshots.kind)}">`,
        `    <a href="#${esc(p.id)}">`,
        `      <span class="reel-thumb"><img src="${esc(it.src)}"${light} alt="" width="${d.width}" height="${d.height}" loading="lazy" decoding="async"></span>`,
        `      <span class="reel-text"><span class="reel-name">${esc(p.name)}</span><span class="reel-status">${esc(p.status.label)}</span></span>`,
        `    </a>`,
        `  </li>`,
      ]);
    }),
    `</ul>`,
  ]);
}

export function renderProof(c) {
  return join([
    `<ul class="proof" aria-label="Verified numbers from the work below">`,
    ...c.proof.map((p) => join([
      `  <li class="proof-item">`,
      `    <a href="${esc(p.href)}"><span class="proof-value">${esc(p.value)}</span><span class="proof-label">${esc(p.label)}</span></a>`,
      `  </li>`,
    ])),
    `</ul>`,
  ]);
}

export function renderRecruiter(c, ctx) {
  const id = c.identity;
  const cv = ctx.cvExists
    ? `<a class="btn btn--primary btn--sm" href="${esc(id.cv.path)}" download>${esc(id.cv.label)}</a>`
    : '';
  return join([
    `<div class="recruiter-head">`,
    `  <h2 class="section-title" id="recruiter-title">${esc(c.recruiter.title)}</h2>`,
    `  <div class="recruiter-actions">`,
    cv ? `    ${cv}` : '',
    `    <a class="btn btn--ghost btn--sm" href="mailto:${esc(id.email)}">${esc(id.email)}</a>`,
    `    <button class="btn btn--ghost btn--sm copy-email" type="button" data-copy="${esc(id.email)}" hidden><span class="copy-label">Copy email</span></button>`,
    `    <span class="sr-only" id="copy-status" role="status" aria-live="polite"></span>`,
    `  </div>`,
    `</div>`,
    `<dl class="recruiter-grid">`,
    ...c.recruiter.items.map((it) => `  <div class="recruiter-row"><dt>${esc(it.label)}</dt><dd>${esc(it.text)}</dd></div>`),
    `</dl>`,
  ]);
}

function renderLinks(p) {
  const L = p.links;
  const items = [];
  if (L.live) items.push(`<a class="btn btn--primary btn--sm" href="${esc(L.live.url)}" target="_blank" rel="noopener">${esc(L.live.label)}<span class="sr-only"> (opens in a new tab)</span></a>`);
  if (L.download) items.push(`<a class="btn btn--ghost btn--sm" href="${esc(L.download.url)}" target="_blank" rel="noopener">${esc(L.download.label)}<span class="sr-only"> (opens in a new tab)</span></a>`);
  if (L.source) items.push(`<a class="btn btn--ghost btn--sm" href="${esc(L.source.url)}" target="_blank" rel="noopener">${esc(L.source.label)}<span class="sr-only"> (opens in a new tab)</span></a>`);
  return `<div class="case-links">${items.join('')}</div>`;
}

function renderStage(p, ctx) {
  const s = p.screenshots;
  if (!s) return '';
  const items = s.items.filter((it) => !it.optional || ctx.assetExists(it.src));
  if (!items.length) return '';
  const dims = ctx.imageSize;
  const shots = items.map((it, i) => {
    const d = dims(it.src);
    const attrs = d ? ` width="${d.width}" height="${d.height}"` : '';
    const light = it.lightSrc && ctx.assetExists(it.lightSrc) ? ` data-light-src="${esc(it.lightSrc)}"` : '';
    const tour = it.tour ? ` data-tour="${esc(it.tour)}"` : '';
    return `      <img class="shot${i === 0 ? ' is-on' : ''}" src="${esc(it.src)}"${light}${tour} alt="${esc(it.alt)}"${attrs} loading="lazy" decoding="async"${i === 0 ? '' : ' aria-hidden="true"'}>`;
  });
  const hasTour = items.some((it) => it.tour);
  const tabs = items.length > 1 ? join([
    hasTour ? `  <p class="stage-lead" aria-live="polite">${esc(items[0].tour || '')}</p>` : '',
    `  <div class="tabs" role="group" aria-label="${esc(p.name)} screens">`,
    ...items.map((it, i) => `    <button class="tab" type="button" aria-pressed="${i === 0 ? 'true' : 'false'}" data-shot="${i}">${esc(it.tab)}</button>`),
    items.length > 2 ? `    <button class="tab tab--tour" type="button" aria-pressed="false" data-tour-toggle><span class="tour-icon" aria-hidden="true"></span>Tour</button>` : '',
    `  </div>`,
  ]) : '';
  const d0 = dims(items[0].src);
  const ratio = d0 ? `${d0.width} / ${d0.height}` : '9 / 19';
  return join([
    `<figure class="stage stage--${esc(s.kind)}" data-stage>`,
    `  <div class="device" style="--ratio: ${ratio}">`,
    `    <div class="shots">`,
    ...shots,
    `    </div>`,
    `  </div>`,
    tabs,
    `  <figcaption class="stage-caption">${esc(s.caption)}</figcaption>`,
    `</figure>`,
  ]);
}

function renderArtifact(p) {
  const a = p.artifact;
  if (!a) return '';
  let table = '';
  if (a.type === 'fsm') {
    table = join([
      `  <table class="fsm">`,
      `    <thead><tr><th scope="col">From</th><th scope="col">Allowed next states</th></tr></thead>`,
      `    <tbody>`,
      ...a.rows.map((r) => `      <tr><th scope="row"><code>${esc(r.from)}</code></th><td>${r.to.map((t) => `<code>${esc(t)}</code>`).join(' ')}${r.tag ? ` <span class="tag">${esc(r.tag)}</span>` : ''}</td></tr>`),
      `    </tbody>`,
      `  </table>`,
    ]);
  } else if (a.type === 'matrix') {
    table = join([
      `  <table class="matrix">`,
      `    <thead><tr><th scope="col">Action</th>${a.columns.map((col) => `<th scope="col">${esc(col)}</th>`).join('')}</tr></thead>`,
      `    <tbody>`,
      ...a.rows.map((r) => `      <tr><th scope="row">${esc(r.label)}</th>${r.cells.map((v) => `<td class="${v ? 'yes' : 'no'}"><span aria-hidden="true">${v ? '✓' : '—'}</span><span class="sr-only">${v ? 'allowed' : 'denied'}</span></td>`).join('')}</tr>`),
      `    </tbody>`,
      `  </table>`,
    ]);
  } else if (a.type === 'rules') {
    table = join([
      `  <table class="rules">`,
      `    <thead><tr><th scope="col">Collection</th>${a.columns.map((col) => `<th scope="col">${esc(col)}</th>`).join('')}</tr></thead>`,
      `    <tbody>`,
      ...a.rows.map((r) => `      <tr><th scope="row"><code>${esc(r.label)}</code></th>${r.cells.map((v) => `<td class="${v === 'never' ? 'no' : 'yes'}">${esc(v)}</td>`).join('')}</tr>`),
      `    </tbody>`,
      `  </table>`,
    ]);
  }
  return fold(`${p.id}-artifact`, a.title, `${a.rows.length} rows`, join([
    `<figure class="artifact artifact--${esc(a.type)}">`,
    `  <div class="table-wrap" tabindex="0" role="group" aria-label="${esc(a.caption)}">`,
    indent(table, 2),
    `  </div>`,
    `  <figcaption>${esc(a.caption)}</figcaption>`,
    `</figure>`,
  ]));
}

/** Native disclosure: works without JS, prints open (main.js), opens when a hash points inside. */
function fold(id, title, meta, body, extra = '') {
  return join([
    `<details class="fold${extra ? ' ' + extra : ''}" id="${esc(id)}">`,
    `  <summary class="fold-summary"><h4>${esc(title)}</h4>${meta ? `<span class="fold-meta">${esc(meta)}</span>` : ''}<span class="fold-chevron" aria-hidden="true"></span></summary>`,
    `  <div class="fold-body">`,
    indent(body, 4),
    `  </div>`,
    `</details>`,
  ]);
}

function renderRelease(p) {
  const r = p.release;
  if (!r) return '';
  return fold(`${p.id}-release`, 'Release details', `${r.version} · ${fmtBytes(r.bytes)}`, join([
    `<dl class="release">`,
    `  <div><dt>Latest release</dt><dd><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.version)}<span class="sr-only"> (opens in a new tab)</span></a> · ${esc(fmtDate(r.date))}</dd></div>`,
    `  <div><dt>APK</dt><dd>${esc(fmtBytes(r.bytes))} · SHA-256 published</dd></div>`,
    `  <div><dt>Requires</dt><dd>${esc(r.requires)}</dd></div>`,
    `  <div><dt>Releases</dt><dd>${r.history.map((h) => `${esc(h.version)} ${esc(fmtBytes(h.bytes))}`).join(' → ')}</dd></div>`,
    `</dl>`,
  ]));
}

const CHECK_LABEL = { verified: 'Verified', pending: 'Not yet run', gap: 'Known gap', none: 'None yet' };

/** "2 verified · 1 not yet run" — the honest count shown before the fold is opened. */
function validationMeta(items) {
  const n = {};
  for (const v of items) n[v.status] = (n[v.status] || 0) + 1;
  return Object.keys(CHECK_LABEL).filter((k) => n[k]).map((k) => `${n[k]} ${CHECK_LABEL[k].toLowerCase()}`).join(' · ');
}

function renderCase(p, i, ctx) {
  const idx = pad2(i + 1);
  const stage = renderStage(p, ctx);
  const artifact = renderArtifact(p);
  return join([
    `<article class="case reveal" id="${esc(p.id)}" aria-labelledby="${esc(p.id)}-title">`,
    `  <header class="case-head">`,
    `    <div class="case-meta">`,
    `      <span class="case-index" aria-hidden="true">${idx}</span>`,
    `      ${statusPill(p.status)}`,
    `      <span class="case-platform">${esc(p.platform)}</span>`,
    p.release ? `      <span class="case-release">${esc(p.release.version)} · ${esc(fmtDate(p.release.date))}</span>` : '',
    `    </div>`,
    `    <h3 class="case-title" id="${esc(p.id)}-title">${esc(p.name)}${p.subtitle ? ` <span class="case-subtitle">${esc(p.subtitle)}</span>` : ''}</h3>`,
    `    <p class="case-kicker">${esc(p.kicker)}</p>`,
    `    <p class="case-summary">${esc(p.summary)}</p>`,
    `    ${renderLinks(p)}`,
    `  </header>`,
    `  <div class="case-body">`,
    `    <div class="case-main">`,
    `      <div class="case-block">`,
    `        <h4>Problem</h4>`,
    `        <p>${inline(p.problem)}</p>`,
    `      </div>`,
    `      <div class="case-block">`,
    `        <h4>Users</h4>`,
    `        <p>${inline(p.users)}</p>`,
    `      </div>`,
    `      <div class="folds" data-folds>`,
    indent(fold(`${p.id}-constraints`, 'Constraints', `${p.constraints.length}`, join([
      `<ul class="constraints">`,
      ...p.constraints.map((t) => `  <li>${inline(t)}</li>`),
      `</ul>`,
    ])), 6),
    indent(fold(`${p.id}-decisions`, 'Decisions, linked to the code', `${p.decisions.length}`, join([
      `<ol class="decisions">`,
      ...p.decisions.map((d) => join([
        `  <li>`,
        `    <strong>${inline(d.title)}</strong>`,
        `    <p>${inline(d.text)}</p>`,
        d.evidence ? `    ${evidenceLink(d.evidence)}` : '',
        `  </li>`,
      ])),
      `</ol>`,
    ])), 6),
    indent(fold(`${p.id}-validation`, 'What was actually validated', validationMeta(p.validation), join([
      `<ul class="checks">`,
      ...p.validation.map((v) => join([
        `  <li class="check check--${esc(v.status)}">`,
        `    <span class="check-mark" aria-hidden="true"></span>`,
        `    <div><span class="check-state">${CHECK_LABEL[v.status]}</span> <strong>${inline(v.title)}</strong>`,
        `    <p>${inline(v.text)}</p>`,
        v.evidence ? `    ${evidenceLink(v.evidence)}` : '',
        `    </div>`,
        `  </li>`,
      ])),
      `</ul>`,
      `<p class="research-note">${esc(p.research.note)}</p>`,
    ])), 6),
    indent(fold(`${p.id}-limits`, 'Known limits', `${p.limits.length}`, join([
      `<ul>`,
      ...p.limits.map((t) => `  <li>${inline(t)}</li>`),
      `</ul>`,
    ]), 'fold--limits'), 6),
    `      </div>`,
    `    </div>`,
    `    <aside class="case-side">`,
    stage ? indent(stage, 6) : '',
    (artifact || p.release) ? join([
      `      <div class="folds folds--side" data-folds>`,
      artifact ? indent(artifact, 8) : '',
      p.release ? indent(renderRelease(p), 8) : '',
      `      </div>`,
    ]) : '',
    `      <ul class="stack" aria-label="Stack">${p.stack.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`,
    `      <p class="evidence-row"><span>Evidence:</span> ${p.links.evidence.map((e) => evidenceLink(e, 'evidence evidence--sm')).join(' ')}</p>`,
    `    </aside>`,
    `  </div>`,
    `</article>`,
  ]);
}

function renderCompactCase(p, i, ctx) {
  const stage = renderStage(p, ctx);
  return join([
    `<article class="case case--compact reveal" id="${esc(p.id)}" aria-labelledby="${esc(p.id)}-title">`,
    `  <div class="case-head">`,
    `    <div class="case-meta">`,
    `      <span class="case-index" aria-hidden="true">${pad2(i + 1)}</span>`,
    `      ${statusPill(p.status)}`,
    `      <span class="case-platform">${esc(p.platform)}</span>`,
    `    </div>`,
    `    <h3 class="case-title" id="${esc(p.id)}-title">${esc(p.name)}</h3>`,
    `    <p class="case-kicker">${esc(p.kicker)}</p>`,
    `    <p class="case-summary">${inline(p.summary)}</p>`,
    `    <p class="case-limit">${inline(p.limits[0])}</p>`,
    `    <ul class="stack" aria-label="Stack">${p.stack.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`,
    `    <div class="case-links">${p.links.source ? evidenceLink(p.links.source, 'btn btn--ghost btn--sm') : ''}${p.links.evidence.map((e) => evidenceLink(e, 'evidence evidence--sm')).join('')}</div>`,
    `  </div>`,
    stage ? indent(stage, 2) : '',
    `</article>`,
  ]);
}

export function renderWork(c, ctx) {
  const sorted = c.projects.slice().sort((a, b) => a.order - b.order);
  const featured = sorted.filter((p) => p.featured);
  const rest = sorted.filter((p) => !p.featured);
  return join([
    ...featured.map((p, i) => renderCase(p, i, ctx)),
    rest.length ? `<h3 class="work-more" id="work-more">Also in progress</h3>` : '',
    ...rest.map((p, i) => renderCompactCase(p, featured.length + i, ctx)),
  ]);
}

export function renderPillars(c) {
  const byId = Object.fromEntries(c.projects.map((p) => [p.id, p]));
  return join([
    `<ol class="pillars">`,
    ...c.pillars.map((pl) => join([
      `  <li class="pillar reveal">`,
      `    <span class="pillar-num" aria-hidden="true">${esc(pl.num)}</span>`,
      `    <h3 class="pillar-title">${esc(pl.title)}</h3>`,
      `    <p>${esc(pl.text)}</p>`,
      `    <p class="pillar-evidence"><span>Shown in:</span> ${pl.evidence.map((id) => id === 'site'
        ? `<a href="#colophon">${esc(c.site.label)}</a>`
        : `<a href="#${esc(id)}">${esc(byId[id].name)}</a>`).join(' ')}</p>`,
      `  </li>`,
    ])),
    `</ol>`,
  ]);
}

export function renderTools(c) {
  return `<ul class="tools" aria-label="Tools and technologies">${c.identity.tools.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
}

export function renderChips(c) {
  return join(c.assistant.chips.map((ch) => `<button type="button" class="chat-chip" data-chat-prompt="${esc(ch.prompt)}">${esc(ch.label)}</button>`));
}

/* ------------------------------------------------------------------
   Assistant facts (plain text, compact — it is sent with every request)
------------------------------------------------------------------- */
export function renderFacts(c) {
  const id = c.identity;
  const lines = [];
  const L = (s = '') => lines.push(s);
  L(`IDENTITY`);
  L(`- Name: ${id.name} (site brand "${id.brand}"). Title: ${id.title}.`);
  L(`- Education: ${id.education.degree}, ${id.education.institution}, ${id.education.status}, Class of ${id.education.classOf}.`);
  L(`- Location: ${id.location.country} (${id.location.utcOffset}). Availability: ${id.availability}`);
  L(`- Contact: email ${id.email} (preferred). GitHub ${id.socials.github}. LinkedIn ${id.socials.linkedin}. X ${id.socials.x} (${id.xHandle}). Instagram ${id.socials.instagram}. Portfolio ${id.site}/`);
  L(`- Tools: ${id.tools.join(', ')}.`);
  L(`- Facts verified on ${fmtDate(c.verifiedOn)}.`);
  L();
  L(`FLAGSHIP PROJECTS (${c.projects.filter((p) => p.featured).length})`);
  for (const p of c.projects.filter((p) => p.featured).sort((a, b) => a.order - b.order)) {
    L(`${p.order}. ${p.name}${p.subtitle ? ` — ${p.subtitle}` : ''} (${p.platform}; status: ${p.status.label}). ${p.kicker}.`);
    L(`   What: ${p.summary}`);
    L(`   Problem: ${p.problem}`);
    L(`   Users: ${p.users}`);
    L(`   Constraints: ${p.constraints.join(' ')}`);
    L(`   Decisions: ${p.decisions.map((d) => `${d.title}: ${d.text}${d.evidence ? ` [${d.evidence.label}: ${d.evidence.url}]` : ''}`).join(' | ')}`);
    L(`   Validated: ${p.validation.map((v) => `(${CHECK_LABEL[v.status]}) ${v.title}: ${v.text}`).join(' | ')}`);
    L(`   User research: ${p.research.note}`);
    L(`   Known limits: ${p.limits.join(' ')}`);
    if (p.release) {
      L(`   Releases: latest ${p.release.version} on ${fmtDate(p.release.date)}, APK ${fmtBytes(p.release.bytes)}, SHA-256 published, requires ${p.release.requires}. History: ${p.release.history.map((h) => `${h.version} (${fmtDate(h.date)}, ${fmtBytes(h.bytes)})`).join('; ')}. Latest: ${p.release.latest}`);
    }
    L(`   Stack: ${p.stack.join(', ')}.`);
    const links = [];
    if (p.links.live) links.push(`${p.links.live.label}: ${p.links.live.url}`);
    if (p.links.download) links.push(`${p.links.download.label}: ${p.links.download.url}`);
    if (p.links.source) links.push(`Source: ${p.links.source.url}`);
    links.push(...p.links.evidence.map((e) => `${e.label}: ${e.url}`));
    L(`   Links: ${links.join(' ; ')}`);
    if (p.screenshots) L(`   Screenshots on the site: ${p.screenshots.caption}`);
  }
  L();
  L(`OTHER WORK`);
  for (const p of c.projects.filter((p) => !p.featured).sort((a, b) => a.order - b.order)) {
    L(`- ${p.name} (${p.platform}; status: ${p.status.label}). ${p.kicker}. ${p.summary} ${p.limits.join(' ')} Source: ${p.links.source.url}`);
  }
  L();
  L(`ENGINEERING APPROACH`);
  for (const pl of c.pillars) L(`- ${pl.num} ${pl.title}: ${pl.text}`);
  L(`- This site: ${c.site.note}`);
  L();
  L(`NOT PROVIDED BY THE PORTFOLIO (say so if asked): ${id.notProvided}`);
  return lines.join('\n');
}

export function renderFactsModule(c) {
  const facts = renderFacts(c);
  return [
    `// @generated from ${CONTENT_FILE} by scripts/build-content.mjs — do not edit by hand.`,
    `// Plain-text facts the portfolio assistant is allowed to answer from.`,
    `export const VERIFIED_ON = ${JSON.stringify(c.verifiedOn)};`,
    `export const CONTACT_EMAIL = ${JSON.stringify(c.identity.email)};`,
    `export const SITE_URL = ${JSON.stringify(c.identity.site)};`,
    `export const FLAGSHIPS = ${JSON.stringify(c.projects.filter((p) => p.featured).sort((a, b) => a.order - b.order).map((p) => p.name))};`,
    `export const PORTFOLIO_FACTS = ${JSON.stringify(facts)};`,
    '',
  ].join('\n');
}

/* ------------------------------------------------------------------
   Region plumbing
------------------------------------------------------------------- */
export const REGIONS = {
  jsonld: renderJsonLd,
  hero: renderHero,
  portrait: renderPortrait,
  reel: renderReel,
  proof: renderProof,
  recruiter: renderRecruiter,
  work: renderWork,
  pillars: renderPillars,
  tools: renderTools,
  chips: renderChips,
};

const OPEN = (name) => `<!-- @generated:${name} -->`;
const CLOSE = (name) => `<!-- @/generated:${name} -->`;

/** Replace every marked region in `html`; returns { html, missing[] }. */
export function applyRegions(html, rendered) {
  const missing = [];
  let out = html;
  for (const [name, body] of Object.entries(rendered)) {
    const start = out.indexOf(OPEN(name));
    const end = out.indexOf(CLOSE(name));
    if (start === -1 || end === -1 || end < start) { missing.push(name); continue; }
    const from = start + OPEN(name).length;
    const before = out.slice(0, from);
    const after = out.slice(end);
    // preserve the indentation of the opening marker for readability
    const lineStart = out.lastIndexOf('\n', start) + 1;
    const pad = out.slice(lineStart, start).match(/^\s*/)[0];
    out = `${before}\n${indent(body, pad.length)}\n${pad}${after}`;
  }
  return { html: out, missing };
}

/** Parse a PNG/JPEG/WebP header for intrinsic size (enough for width/height attributes). */
export function imageSizeFromBuffer(buf) {
  if (buf.length > 24 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X') return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
    if (chunk === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L') {
      const b = buf.readUInt32LE(21);
      return { width: 1 + (b & 0x3fff), height: 1 + ((b >> 14) & 0x3fff) };
    }
  }
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  return null;
}

export async function loadContent(root = ROOT) {
  return JSON.parse(await readFile(path.join(root, CONTENT_FILE), 'utf8'));
}

export async function makeContext(root = ROOT, content) {
  const exists = async (rel) => access(path.join(root, rel)).then(() => true, () => false);
  const sizes = new Map();
  const measure = async (rel) => { if (rel && !sizes.has(rel) && await exists(rel)) sizes.set(rel, imageSizeFromBuffer(await readFile(path.join(root, rel)))); };
  for (const p of content.projects) {
    for (const it of p.screenshots?.items || []) { await measure(it.src); await measure(it.lightSrc); }
  }
  await measure(content.identity.portrait?.src);
  return {
    cvExists: await exists(content.identity.cv.path),
    assetExists: (rel) => sizes.has(rel),
    imageSize: (rel) => sizes.get(rel) || null,
  };
}

export function renderAll(content, ctx) {
  const regions = {};
  for (const [name, fn] of Object.entries(REGIONS)) regions[name] = fn(content, ctx);
  return { regions, facts: renderFactsModule(content) };
}

/* ------------------------------------------------------------------
   CLI
------------------------------------------------------------------- */
async function main() {
  const check = process.argv.includes('--check');
  const content = await loadContent();
  const ctx = await makeContext(ROOT, content);
  const { regions, facts } = renderAll(content, ctx);

  const pagePath = path.join(ROOT, PAGE_FILE);
  const factsPath = path.join(ROOT, FACTS_FILE);
  const page = await readFile(pagePath, 'utf8');
  const { html, missing } = applyRegions(page, regions);
  if (missing.length) {
    console.error(`[content] ${PAGE_FILE} is missing generated-region markers: ${missing.join(', ')}`);
    process.exit(1);
  }
  const prevFacts = await readFile(factsPath, 'utf8').catch(() => '');
  const drift = [];
  if (html !== page) drift.push(PAGE_FILE);
  if (facts !== prevFacts) drift.push(FACTS_FILE);

  if (check) {
    if (drift.length) {
      console.error(`[content] drift in ${drift.join(', ')} — run: node scripts/build-content.mjs`);
      process.exit(1);
    }
    console.log('[content] generated regions are up to date.');
    return;
  }
  if (html !== page) await writeFile(pagePath, html);
  if (facts !== prevFacts) await writeFile(factsPath, facts);
  console.log(drift.length ? `[content] wrote ${drift.join(', ')}` : '[content] nothing to update.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
