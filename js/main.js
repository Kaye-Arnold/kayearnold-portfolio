/**
 * Kaye Arnold portfolio — main.js
 * Handles: theme toggle, mobile navigation, active link tracking, scroll
 * reveal, copy-email, screenshot switchers and the Kampala clock.
 * Everything here is progressive enhancement: the page reads fine without it.
 */

/* ================================================================
   THEME TOGGLE
   Persists the user's choice to localStorage.
   Defaults to "dark" on first visit.
================================================================ */
const HTML      = document.documentElement;
const toggleBtn = document.getElementById('theme-toggle');

/**
 * Apply a theme class to <html> and update the toggle's aria-label.
 * @param {'dark'|'light'} t
 */
function applyTheme(t) {
  HTML.classList.remove('dark', 'light');
  HTML.classList.add(t);

  const isDark = t === 'dark';
  // Icon swap is pure CSS (.theme-icon-sun / .theme-icon-moon keyed on html.light).
  toggleBtn.setAttribute(
    'aria-label',
    isDark ? 'Switch to light theme' : 'Switch to dark theme'
  );

  try { localStorage.setItem('ka-theme', t); } catch (_) { /* private browsing */ }
  swapThemedImages(isDark);
}

/**
 * Screens that were rendered in both themes carry data-light-src;
 * show the variant matching the site theme. The dark file is the default
 * in markup, so the first swap stashes it in data-dark-src.
 * @param {boolean} isDark
 */
function swapThemedImages(isDark) {
  document.querySelectorAll('img[data-light-src]').forEach((img) => {
    if (!img.dataset.darkSrc) img.dataset.darkSrc = img.getAttribute('src');
    const want = isDark ? img.dataset.darkSrc : img.dataset.lightSrc;
    if (img.getAttribute('src') !== want) img.setAttribute('src', want);
  });
}

// Restore saved preference or fall back to dark (obsidian).
// The inline <head> script already applied the class before first paint;
// this syncs the toggle icon + label with it.
(function initTheme() {
  let saved = 'dark';
  try { saved = localStorage.getItem('ka-theme') === 'light' ? 'light' : 'dark'; } catch (_) {}
  applyTheme(saved);
})();

// Toggle on button click
toggleBtn.addEventListener('click', () =>
  applyTheme(HTML.classList.contains('dark') ? 'light' : 'dark')
);

/* ================================================================
   MOBILE NAVIGATION
   Hamburger → ✕ animation, drawer open/close,
   closes on: outside click, Escape key, link tap, resize.
================================================================ */
const hamburger = document.getElementById('hamburger');
const drawer    = document.getElementById('mobile-drawer');
let   navOpen   = false;

function openMenu() {
  navOpen = true;
  hamburger.classList.add('open');
  hamburger.setAttribute('aria-expanded', 'true');
  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  document.addEventListener('keydown', onEsc);
}

function closeMenu() {
  navOpen = false;
  hamburger.classList.remove('open');
  hamburger.setAttribute('aria-expanded', 'false');
  drawer.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  document.removeEventListener('keydown', onEsc);
}

/** Expose closeMenu globally so inline onclick="closeMenu()" in HTML works. */
window.closeMenu = closeMenu;

function onEsc(e) {
  if (e.key === 'Escape') closeMenu();
}

hamburger.addEventListener('click', () => navOpen ? closeMenu() : openMenu());

// Close when user clicks anywhere outside the nav/drawer
document.addEventListener('click', (e) => {
  if (navOpen && !hamburger.contains(e.target) && !drawer.contains(e.target)) {
    closeMenu();
  }
});

// Close when viewport expands past mobile breakpoint
window.addEventListener('resize', () => {
  if (window.innerWidth >= 840 && navOpen) closeMenu();
});

/* ================================================================
   ACTIVE NAV LINK — Intersection Observer
   Updates both desktop and mobile links as sections scroll into view.
================================================================ */
const sections = document.querySelectorAll('main section[id]');
const dLinks   = document.querySelectorAll('.nav-link');
const mLinks   = document.querySelectorAll('.mob-link');

// Several sections can overlap the observation band at once (e.g. the end of
// one and the start of the next); the one covering more of the band wins, so
// exactly one link is highlighted.
const inBand = new Map(); // section id → px of the band it covers
const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) inBand.set(entry.target.id, entry.intersectionRect.height);
    else inBand.delete(entry.target.id);
  });
  let bestId = null, best = -1;
  inBand.forEach((h, id) => { if (h > best) { best = h; bestId = id; } });
  if (!bestId) return;
  const targetHref = '#' + bestId;
  [...dLinks, ...mLinks].forEach((link) => {
    link.classList.toggle('active', link.getAttribute('href') === targetHref);
  });
}, { rootMargin: '-35% 0px -60% 0px' });

sections.forEach((s) => sectionObserver.observe(s));

/* ================================================================
   SCROLL REVEAL — orchestrated, staggered entrances
   CSS hides .reveal only when <html> has the .js class, so the page
   is fully readable without JavaScript. Reduced-motion users get
   everything immediately.
================================================================ */
(function initReveal() {
  const items = document.querySelectorAll('.reveal');
  if (!items.length) return;

  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const revealObserver = new IntersectionObserver((entries, obs) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        obs.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

  items.forEach((el) => revealObserver.observe(el));
})();

/* ================================================================
   PLACEHOLDER LINKS — href="#" + aria-disabled="true"
   (e.g. Live Demo buttons awaiting a verified URL) must not jump
   the page to the top when activated.
================================================================ */
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[aria-disabled="true"]');
  if (link) e.preventDefault();
});

/* ================================================================
   COPY EMAIL — recruiter quick path
   The button ships `hidden`; it is revealed only where the async
   Clipboard API is available (secure context), so it never appears
   as a dead control. The mailto link beside it always works.
================================================================ */
(function initCopyEmail() {
  const btn = document.querySelector('.copy-email');
  if (!btn || !navigator.clipboard || !window.isSecureContext) return;
  const label  = btn.querySelector('.copy-label');
  const status = document.getElementById('copy-status');
  let timer;
  btn.hidden = false;
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      btn.classList.add('is-copied');
      label.textContent = 'Copied';
      if (status) status.textContent = 'Email address copied to clipboard.';
    } catch (_) {
      label.textContent = 'Copy failed — use the link';
      if (status) status.textContent = 'Could not copy. Use the email link instead.';
    }
    clearTimeout(timer);
    timer = setTimeout(() => {
      btn.classList.remove('is-copied');
      label.textContent = 'Copy email';
      if (status) status.textContent = '';
    }, 2400);
  });
})();

/* ================================================================
   SCREENSHOT SWITCHERS — figure.stage[data-stage]
   Stacked <img class="shot"> + <button class="tab" aria-pressed>.
   Click or Left/Right arrows change the visible shot; hidden shots
   are aria-hidden so screen readers only meet the current one.
================================================================ */
(function initStages() {
  const TOUR_MS = 2600;
  document.querySelectorAll('[data-stage]').forEach((stage) => {
    const shots = Array.from(stage.querySelectorAll('.shot'));
    const tabs  = Array.from(stage.querySelectorAll('.tab[data-shot]'));
    const tourBtn = stage.querySelector('[data-tour-toggle]');
    const lead = stage.querySelector('.stage-lead');
    if (shots.length < 2 || tabs.length !== shots.length) return;
    let current = 0;
    let timer = 0;

    function select(i) {
      current = i;
      shots.forEach((img, k) => {
        img.classList.toggle('is-on', k === i);
        if (k === i) img.removeAttribute('aria-hidden'); else img.setAttribute('aria-hidden', 'true');
      });
      tabs.forEach((tab, k) => tab.setAttribute('aria-pressed', k === i ? 'true' : 'false'));
      if (lead) lead.textContent = shots[i].dataset.tour || '';
    }

    // Tour: the README app-tour GIFs are these same screens with a headline each,
    // so the site plays them from the images it already loaded (0 extra bytes).
    function stopTour() {
      if (!timer) return;
      clearInterval(timer); timer = 0;
      if (tourBtn) tourBtn.setAttribute('aria-pressed', 'false');
    }
    function startTour() {
      if (timer) return;
      select((current + 1) % shots.length);
      timer = setInterval(() => select((current + 1) % shots.length), TOUR_MS);
      if (tourBtn) tourBtn.setAttribute('aria-pressed', 'true');
    }
    if (tourBtn) {
      tourBtn.addEventListener('click', () => (timer ? stopTour() : startTour()));
      // Pause when the stage scrolls away or the tab is hidden; a tour should never run unseen.
      if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => { if (!entries[0].isIntersecting) stopTour(); }, { threshold: 0.2 }).observe(stage);
      }
      document.addEventListener('visibilitychange', () => { if (document.hidden) stopTour(); });
    }

    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => { stopTour(); select(i); });
      tab.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        stopTour();
        const next = (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
        select(next);
        tabs[next].focus();
      });
    });
  });
})();

/* ================================================================
   FOLDS — the technical blocks of each case study are native <details>.
   Enhancements only: an "Expand all" toggle per case, auto-open when a
   link targets something inside a closed fold, and open-for-print.
================================================================ */
(function initFolds() {
  const folds = Array.from(document.querySelectorAll('details.fold'));
  if (!folds.length) return;

  document.querySelectorAll('.case').forEach((article) => {
    const own = Array.from(article.querySelectorAll('details.fold'));
    const host = article.querySelector('.case-main [data-folds]');
    if (own.length < 2 || !host) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'fold-all';
    btn.setAttribute('aria-expanded', 'false');
    const label = () => {
      const allOpen = own.every((d) => d.open);
      btn.textContent = allOpen ? 'Collapse details' : 'Expand all details';
      btn.setAttribute('aria-expanded', allOpen ? 'true' : 'false');
    };
    btn.addEventListener('click', () => {
      const open = !own.every((d) => d.open);
      own.forEach((d) => { d.open = open; });
      label();
    });
    own.forEach((d) => d.addEventListener('toggle', label));
    label();
    host.before(btn);
  });

  function openForHash() {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    const target = document.getElementById(id);
    if (!target) return;
    const fold = target.closest('details.fold');
    if (fold && !fold.open) { fold.open = true; target.scrollIntoView(); }
  }
  openForHash();
  window.addEventListener('hashchange', openForHash);

  // Print everything; restore the reader's state afterwards.
  let opened = [];
  window.addEventListener('beforeprint', () => {
    opened = folds.filter((d) => !d.open);
    opened.forEach((d) => { d.open = true; });
  });
  window.addEventListener('afterprint', () => {
    opened.forEach((d) => { d.open = false; });
    opened = [];
  });
})();

/* ================================================================
   LOCAL TIME — #clock[data-tz]
   Shows Kaye's current time next to the availability line. Falls back
   to the static "(UTC+3)" text when Intl time zones are unavailable.
================================================================ */
(function initClock() {
  const el = document.getElementById('clock');
  if (!el || !window.Intl || !Intl.DateTimeFormat) return;
  let fmt;
  try {
    fmt = new Intl.DateTimeFormat('en-GB', { timeZone: el.dataset.tz, hour: '2-digit', minute: '2-digit', hour12: false });
  } catch (_) { return; }
  function tick() {
    el.textContent = '(' + fmt.format(new Date()) + ' local)';
  }
  tick();
  setInterval(tick, 30000);
})();
