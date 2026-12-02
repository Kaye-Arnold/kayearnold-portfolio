<div align="center">

# KAYE ARNOLD
### Backend & Full-Stack Systems Engineer

`Security & Authorization` • `Resource-Aware Performance` • `Resilient Architecture`

[![Live Portfolio](https://img.shields.io/badge/LIVE_SYSTEM-kayearnold--portfolio.netlify.app-090D16?style=for-the-badge&logo=netlify&logoColor=00C7B7)](https://kayearnold-portfolio.netlify.app/)
[![GitHub](https://img.shields.io/badge/GITHUB-@Kaye--Arnold-111827?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Kaye-Arnold)
[![Contact](https://img.shields.io/badge/EMAIL-contact.ArnoldDev@proton.me-1E293B?style=for-the-badge&logo=protonmail&logoColor=8B5CF6)](mailto:contact.ArnoldDev@proton.me)

</div>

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
