# Kaye Arnold | Backend & Full-Stack Systems Engineer

> Portfolio for backend & full-stack systems engineering, security/authorization, and resource-aware performance — featuring Manifest Fellowship, Cadence, FlickerTV and CampusTrust.

[![Live Demo](https://img.shields.io/badge/demo-online-green.svg)](https://kayearnold-portfolio.netlify.app/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)

## Overview
This is the source code for my personal portfolio. It is built without frameworks — static HTML, CSS and vanilla JS — to keep the payload small and the build trivial. It features a semantic design-token system, dark/light mode persistence, and an AI portfolio assistant.

## Engineering pillars
| | Pillar | Evidence |
|---|---|---|
| P/01 | Backend & Data — relational schema design, migrations, deterministic API boundaries | Manifest, Cadence |
| P/02 | Security & Auth — zero-trust validation, PostgreSQL RLS, Firestore rules | Manifest, CampusTrust |
| P/03 | Resource Performance — bounded LRU caching, service workers, low-bandwidth resilience | FlickerTV |
| P/04 | Verification — state-machine tests, migration checks, reproducible validation protocols | Cadence |

## Features
* **Semantic Design Tokens:** `css/style.css` starts with a centralized token layer — Material Design 3 roles (`--surface`, `--surface-container-*`, `--on-surface`, `--primary`, `--outline-variant`, …) for an obsidian dark theme (`#090D16`) and a light theme, plus type (Space Grotesk / Plus Jakarta Sans / JetBrains Mono), shape and motion tokens. Contrast is WCAG AA in both themes.
* **Evidence-first case studies:** Each project card pairs ~10-word bullets with a recessed artifact excerpted from the real source (RLS matrix, FSM transition table, service-worker cache tiers, Firestore rules) and links straight to the evidence file. Deeper notes and known limits sit in a native `<details>` drawer.
* **Card-width layout:** Card internals switch to a 55/45 split via CSS container queries once the *card* is ≥640px wide; the project grid only goes multi-column at ≥1200px. Single column down to 360px.
* **Inline SVG icons:** A small sprite in `index.html` replaces the icon font — no extra font request and no missing-glyph boxes. Interactive targets are ≥48×48px.
* **Motion with restraint:** Staggered reveals on `cubic-bezier(0.16, 1, 0.3, 1)`, fully disabled under `prefers-reduced-motion`; content stays visible without JavaScript.
* **Theme Persistence:** Vanilla JS and `localStorage` to remember user Dark/Light mode preferences.
* **Performance First:** Zero framework bloat. 100% semantic HTML5, modern CSS3, and Vanilla JS.
* **Scroll-Spy Navigation:** Built using the native `IntersectionObserver` API for smooth, accurate active-state tracking.
* **Fully Responsive:** Fluid layouts designed to work flawlessly from mobile to desktop.

## Tech Stack
* **Markup:** Semantic HTML5
* **Styling:** Vanilla CSS3 (Custom Properties, Grid, `color-mix`)
* **Logic:** Vanilla JavaScript (ES6+)
* **Deployment:** Netlify (static site + one serverless function for the portfolio assistant)

## Design references
* Visual identity, typography & motion: [edkaydev/claude-frontend-skills](https://github.com/edkaydev/claude-frontend-skills)
* M3 tokens, adaptive layout & accessibility: [edkaydev/material-design-3-ui-skill](https://github.com/edkaydev/material-design-3-ui-skill)

## 🚀 Running Locally
Because this project is built with Vanilla web technologies, no complex build steps are required.

1. Clone the repository:
   ```bash
   git clone https://github.com/Kaye-Arnold/kayearnold-portfolio
   ```
2. Open `index.html` in a browser (or serve the folder with any static server).
   The contact form and the AI assistant need to be served over HTTP(S) — they will not work from `file://`.

## ✉️ Contact form (FormSubmit)
The contact form posts to [FormSubmit](https://formsubmit.co) and delivers to **contact.ArnoldDev@proton.me**.
`js/contact.js` submits via AJAX (`https://formsubmit.co/ajax/…`) with inline validation and success/error states; without JavaScript the form falls back to a normal POST.

**One-time activation:** FormSubmit emails an activation link to the recipient address after the first submission from the live domain. Until that link is clicked, messages are not delivered.

## 🤖 Portfolio assistant (Gemini via Netlify Function)
The bottom-right chat bubble opens an AI assistant that answers questions about this portfolio.
The browser only talks to the site's own endpoint — `POST /api/chat` (`netlify/functions/chat.mjs`) — which holds the system prompt, portfolio context, model settings, rate limits and the API key.

Environment variables (Netlify UI → *Site configuration → Environment variables*, scope **Functions**):

| Variable | Required | Notes |
| --- | --- | --- |
| `GEMINI_API_KEY` | yes | Google AI Studio key. Never commit it or expose it client-side. |
| `GEMINI_MODEL` | no | Defaults to `gemini-3.5-flash-lite` (free-tier model). |

If the key is missing, the quota is exhausted, or Gemini is unreachable, the assistant degrades to a friendly message pointing visitors to the email address above — no paid fallback is used.

## License
MIT — see [LICENSE](LICENSE).
