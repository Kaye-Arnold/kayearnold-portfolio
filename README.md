<div align="center">

# Kaye Arnold
### Backend & Full-Stack Systems Engineer

Web and mobile apps built for real phones and patchy networks.

[![Live site](https://img.shields.io/badge/LIVE-kayearnold--portfolio.netlify.app-0b0d0a?style=for-the-badge&logo=netlify&logoColor=c8f05a)](https://kayearnold-portfolio.netlify.app/)
[![GitHub](https://img.shields.io/badge/GITHUB-@Kaye--Arnold-0b0d0a?style=for-the-badge&logo=github&logoColor=c8f05a)](https://github.com/Kaye-Arnold)
[![Email](https://img.shields.io/badge/EMAIL-contact.ArnoldDev@proton.me-0b0d0a?style=for-the-badge&logo=protonmail&logoColor=c8f05a)](mailto:contact.ArnoldDev@proton.me)

</div>

This repository is the source of my portfolio: a zero-dependency static site with
three evidence-linked case studies and a server-side AI assistant that can only answer
from the same facts the page shows.

## What is on the page

| # | System | Status | Evidence the page links to |
| :-- | :-- | :-- | :-- |
| 01 | **Manifest Fellowship**, campus-ministry operations platform (Next.js · Supabase) | Live | `supabase/schema.sql`: 15/15 tables under PostgreSQL Row-Level Security, 59 policies, 53 of them caller-checked |
| 02 | **Cadence**, offline-first voice-first daily planner (Kotlin · Room) | Released, v1.1.0 | `TaskStateMachine.kt` + unit tests, Room v4 with SQLite transition triggers, CI with signed-release upgrade check, a device-validation protocol whose log honestly reads *NOT RUN* |
| 03 | **CampusTrust**, trust-based campus service finder (Flutter · Firestore) | Released, v1.0.2 | `firestore.rules` that bound every rating write, tag-driven release pipeline with SHA-256, SECURITY.md |
| – | **Flicker.TV**, phone-first PWA for public-domain films | In progress | Source only; the live deployment is not linked while it errors |

Every case study has the same shape: **Problem → Users → Constraints → Decisions (each linked
to the code) → What was actually validated → Known limits.** Problem and Users are always visible;
the technical blocks, the permission/transition tables and the release details are native
`<details>` folds (closed by default, "Expand all details" per case, opened automatically for
printing and when a link targets something inside them). Status words are literal and the
screenshot captions say what the images are: screen captures (Manifest, Flicker.TV), prototype renders in
both themes (Cadence) or design mockups (CampusTrust). The **Tour** button on a case study cycles
through those same screens with the headline from the project's README tour, instead of embedding the
1–1.5 MB GIFs.

## How the site is built

```
content/portfolio.json          ← the ONE place facts live (projects, releases, links, copy)
        │
        ├─ scripts/build-content.mjs ──▶ index.html   (regions between <!-- @generated:… --> markers)
        │                             ──▶ netlify/functions/portfolio-facts.mjs (assistant facts)
        │
        └─ scripts/check.mjs  ← runs in the Netlify build (and in GitHub Actions once the workflow is enabled)
             • JSON shape + invariants (release history, hero numbers vs the data behind them)
             • drift: committed index.html / facts == render(JSON)
             • HTML sanity: duplicate ids, dangling #anchors, img alt/width/height, missing files,
               insecure URLs, third-party fonts, placeholder text, JSON-LD, Gemini disclosure
             • byte budgets (html, css, js, fonts, each screenshot)
             • assistant function: no deprecated Gemini params, facts imported, nothing logged
```

No npm, no bundler, no framework. `node scripts/check.mjs` runs in well under a second.

### Editing content

1. Edit `content/portfolio.json`.
2. `node scripts/build-content.mjs` (regenerates the marked regions of `index.html` and the facts module).
3. `node scripts/check.mjs` must print `ok`. Commit all three.

Hand-written parts of `index.html` (head, header, about, contact, footer) are outside the
markers and are never touched by the generator.

### Optional files the page picks up automatically

| Path | Effect |
| :-- | :-- |
| `assets/docs/Kaye-Arnold-CV.pdf` | A **Download CV** button appears in the hero and the recruiter summary (re-run `build-content`). |
| `assets/projects/<name>-light.webp` referenced as `lightSrc` on a screenshot | The light render is shown when the visitor picks the light theme (Cadence ships both). |
| `identity.portrait` in `portfolio.json` | The portrait appears in the hero; remove the key to drop it. |

### GitHub Actions (one manual step)

The CI workflow is kept at `scripts/ci/check.workflow.yml` because the integration that opened the
pull request may not create files under `.github/workflows/`. To enable it:

```
git mv scripts/ci/check.workflow.yml .github/workflows/check.yml
```

It runs `node scripts/check.mjs` on every push and pull request.

## Runtime

```
CLIENT  (static HTML/CSS/JS, self-hosted fonts, no trackers)
  ├─ contact form ──▶ FormSubmit AJAX (falls back to a plain HTML POST without JS)
  └─ assistant    ──▶ POST /api/chat  (same-origin only)
                          │
                          ▼
NETLIFY FUNCTION  netlify/functions/chat.mjs
  ├─ GEMINI_API_KEY and the system prompt stay server-side
  ├─ facts imported from the generated portfolio-facts.mjs
  ├─ strict input validation, edge + in-memory rate limits, 15 s upstream timeout
  └─ nothing persisted; logs contain event names and status codes only
```

Environment variables (Netlify UI → Site configuration → Environment variables):
`GEMINI_API_KEY` (required), `GEMINI_MODEL` (optional, default `gemini-3.5-flash-lite`),
`GEMINI_THINKING_LEVEL` (optional: `MINIMAL | LOW | MEDIUM | HIGH | XHIGH`).

## Custom domain

All absolute URLs (canonical, Open Graph, JSON-LD, `robots.txt`, `sitemap.xml`, assistant facts)
are rewritten at deploy time by `scripts/apply-site-url.mjs` from `SITE_URL` in `netlify.toml`.
Change that string and `identity.site` in `content/portfolio.json` (the check keeps them equal).

## Local preview

Any static server works, e.g. `python3 -m http.server 8080` from the repository root.
The assistant needs the Netlify Function; run `netlify dev` with `GEMINI_API_KEY` set, or
accept that `/api/chat` returns 404 locally (the UI degrades to the email fallback).

## Licence

Code: [MIT](LICENSE). Fonts: Bricolage Grotesque and Instrument Sans under the SIL Open Font
License (see `assets/fonts/`). Project screenshots, mockups and the portrait are my own; each case study's
caption says which kind of image it is (screen capture, prototype render or design mockup).
