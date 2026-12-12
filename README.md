<div align="center">

# KAYE ARNOLD
### Backend & Full-Stack Systems Engineer

`Security & Authorization` • `Resource-Aware Performance` • `Resilient Architecture`

[![Live Portfolio](https://img.shields.io/badge/LIVE_SYSTEM-kayearnold--portfolio.netlify.app-090D16?style=for-the-badge&logo=netlify&logoColor=00C7B7)](https://kayearnold-portfolio.netlify.app/)
[![GitHub](https://img.shields.io/badge/GITHUB-@Kaye--Arnold-111827?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Kaye-Arnold)
[![Contact](https://img.shields.io/badge/EMAIL-contact.ArnoldDev@proton.me-1E293B?style=for-the-badge&logo=protonmail&logoColor=8B5CF6)](mailto:contact.ArnoldDev@proton.me)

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

---

## 01 // Selected Systems

This repository hosts the source for my engineering portfolio—a zero-dependency showcase highlighting production work across distributed systems, access control, and hardware-constrained environments:

* **[Manifest Fellowship](https://kayearnold-portfolio.netlify.app/)** — Full-stack fellowship platform engineered around structured workflows, role-based authorization, and reliable state transitions.
* **[Cadence](https://github.com/Kaye-Arnold/Cadence-Voice-First-Daily-Accountability)** — Native Android voice-first accountability engine (`Kotlin`, `Jetpack Compose`, `Room`, `AlarmManager`) designed for deterministic execution on constrained devices (2 GB RAM).
* **[FlickerTV](https://kayearnold-portfolio.netlify.app/)** — Media delivery and streaming architecture focused on resilient playback, state synchronization, and low-overhead client rendering.
* **[CampusTrust](https://kayearnold-portfolio.netlify.app/)** — Campus verification and trust-boundary system enforcing identity integrity and auditable access rules.

---

## 02 // Why Zero-Framework?

Most developer portfolios ship 200KB–1MB of hydration runtime to display static text. This codebase treats the browser as a constrained target—eliminating build pipelines, bundlers, and virtual DOM overhead in favor of native platform primitives.

| Layer | Implementation | Engineering Rationale |
| :--- | :--- | :--- |
| **Design Tokens** | `css/style.css` (`--surface`, `--primary`, `--outline-variant`) | Centralized Material Design 3 token layer supporting an obsidian dark theme (`#090D16`) and light mode at WCAG AA contrast. |
| **Layout Engine** | CSS Grid + `color-mix()` | Asymmetric 12-column bento grid collapsing cleanly to 2-column and single-column (`360px+`) viewports without media-query bloat. |
| **Interactivity** | Native `IntersectionObserver` + `localStorage` | Hardware-friendly scroll-spy navigation, persistent theme state, and `cubic-bezier(0.16, 1, 0.3, 1)` reveals that respect `prefers-reduced-motion`. |
| **Resilience** | Progressive Enhancement | Core content, navigation, and form submission remain 100% functional if JavaScript is blocked or fails. |

---

## 03 // Runtime Topology & Security Boundaries

Even a static portfolio handles untrusted input and secret API credentials. All external integrations are isolated behind strict failure and security boundaries:

```text
┌──────────────────────────────────────────────────────────────────────┐
│  CLIENT (Static HTML5 / CSS3 / ES6+ Vanilla JS)                      │
│   ├─ UI State ────▶ localStorage + IntersectionObserver (Zero-net)   │
│   ├─ Contact  ────▶ AJAX POST to FormSubmit (Falls back to HTML POST)│
│   └─ Chat UI  ────▶ POST /api/chat (Same-origin boundary)            │
└───────────────────────────────┬──────────────────────────────────────┘
                                │
                                ▼
┌──────────────────────────────────────────────────────────────────────┐
│  SERVERLESS EDGE (netlify/functions/chat.mjs)                        │
│   ├─ Holds GEMINI_API_KEY & system prompt strictly server-side       │
│   ├─ Enforces rate limits & portfolio-scoped context                 │
│   └─ Graceful Degradation: Fails over to direct email on quota/error │
└──────────────────────────────────────────────────────────────────────┘

## Custom domain (one-string change)
All absolute URLs (canonical, Open Graph / Twitter cards, JSON-LD, `robots.txt`, `sitemap.xml`, assistant facts) are rewritten at deploy time by `scripts/apply-site-url.mjs` from a single setting in `netlify.toml`:

```toml
[build.environment]
  SITE_URL = "https://kayearnold-portfolio.netlify.app"   # ← change only this
```

Source files keep the default origin, so the site still works unbuilt on any static host. The script validates the value (bare `https://` origin) and fails the deploy on anything else.
