/* ═══════════════════════════════════════════════════════════════
   KAMYA · Smart Loader — loader.js
   • Real progress from actual assets (critical images + fonts + full
     window load which covers CSS/JS/GSAP/Lenis/SplitType/icons).
   • Lazy images are intentionally excluded — they load on scroll.
   • Percentage is REAL, then smoothed so it feels premium (never
     jumps, never fakes, monotonic).
   • Failed asset → auto-retry (x2) → "Preparing your experience…" →
     never blocks. Hard failsafe guarantees the page always reveals.
   • On 100%: fade the loader, drop the pre-paint guard, dispatch
     `kamya:ready` (the birthday intro listens for it).
   Self-contained + theme-aware via --load-* CSS variables.
   ═══════════════════════════════════════════════════════════════ */
'use strict';
window.__smartLoader = true; // lets script.js know the real loader is in charge
(function () {
  const cs = getComputedStyle(document.documentElement);
  const V = (n, d) => ((cs.getPropertyValue(n) || '').trim() || d);
  const BG = V('--load-bg', '#0D0B14'), ACC = V('--load-accent', '#E8B4B8'),
        ACC2 = V('--load-accent2', '#D88398'), TXT = V('--load-text', '#FAF0CA');
  const NAME = document.documentElement.getAttribute('data-load-name') || 'Kamya';

  // ── styles + markup ──────────────────────────────────────────
  const st = document.createElement('style');
  st.textContent = `
    #kamya-loader{position:fixed;inset:0;z-index:2147483600;display:grid;place-items:center;background:${BG};
      transition:opacity .85s cubic-bezier(.22,1,.36,1)}
    #kamya-loader.done{opacity:0;pointer-events:none}
    #kamya-loader .kl-in{display:flex;flex-direction:column;align-items:center;text-align:center;padding:1rem}
    #kamya-loader .kl-mark{width:74px;height:74px;filter:drop-shadow(0 8px 24px rgba(232,180,184,.35))}
    #kamya-loader .kl-mark path{stroke-dasharray:340;stroke-dashoffset:340;animation:klDraw 2.1s cubic-bezier(.22,1,.36,1) infinite}
    @keyframes klDraw{0%{stroke-dashoffset:340}55%{stroke-dashoffset:0}100%{stroke-dashoffset:0;opacity:.4}}
    #kamya-loader .kl-name{font-family:'Great Vibes',cursive;font-size:2.7rem;line-height:1;color:${ACC};margin-top:.3rem}
    #kamya-loader .kl-sub{font-family:'Cormorant Garamond',serif;font-style:italic;font-size:1rem;color:${TXT};opacity:.78;margin-top:.1rem;letter-spacing:.01em}
    #kamya-loader .kl-bar{margin-top:1.35rem;width:min(240px,60vw);height:3px;border-radius:3px;background:rgba(255,255,255,.14);overflow:hidden}
    #kamya-loader .kl-fill{display:block;height:100%;width:0;border-radius:3px;background:linear-gradient(90deg,${ACC},${ACC2});box-shadow:0 0 12px ${ACC}}
    #kamya-loader .kl-pct{margin-top:.65rem;font-family:'Playfair Display',serif;letter-spacing:.25em;color:${TXT};font-size:.82rem}
    #kamya-loader .kl-pct i{font-style:normal;opacity:.55}
  `;
  document.head.appendChild(st);

  const box = document.createElement('div');
  box.id = 'kamya-loader';
  box.setAttribute('role', 'progressbar');
  box.setAttribute('aria-label', 'Loading');
  box.setAttribute('aria-valuemin', '0'); box.setAttribute('aria-valuemax', '100'); box.setAttribute('aria-valuenow', '0');
  box.innerHTML = `<div class="kl-in">
    <svg class="kl-mark" viewBox="0 0 120 120" aria-hidden="true">
      <defs><linearGradient id="klg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${ACC}"/><stop offset="100%" stop-color="${ACC2}"/></linearGradient></defs>
      <path d="M60 104S16 76 16 44a24 24 0 0 1 44-13 24 24 0 0 1 44 13c0 32-44 60-44 60Z" fill="none" stroke="url(#klg)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
    <div class="kl-name">${NAME}</div>
    <div class="kl-sub" id="klSub">Loading Kamya’s world…</div>
    <div class="kl-bar"><span class="kl-fill" id="klFill"></span></div>
    <div class="kl-pct"><span id="klPct">0</span><i>%</i></div>
  </div>`;
  function mount() { (document.body || document.documentElement).appendChild(box); }
  document.body ? mount() : addEventListener('DOMContentLoaded', mount, { once: true });
  try { document.body && (document.body.style.overflow = 'hidden'); } catch (e) {}

  const $id = id => document.getElementById(id);

  // ── real progress model ─────────────────────────────────────
  // Critical images = every <img> that isn't lazy-loaded.
  const imgs = Array.from(document.querySelectorAll('img')).filter(i => (i.getAttribute('loading') || '') !== 'lazy');
  const total = imgs.length + 2;             // + fonts + full window load
  let done = 0, target = 0, shown = 0, finished = false;
  const startT = Date.now(), MIN_MS = 700, MAX_MS = 10000;

  const setSub = t => { const s = $id('klSub'); if (s) s.textContent = t; };
  const bump = () => { done = Math.min(done + 1, total); target = done / total; if (done >= total) scheduleReveal(); };

  function settle(img) {
    let tries = 0;
    const ok = () => { off(); bump(); };
    const fail = () => {
      off();
      if (tries < 2) {                       // auto-retry with a cache-buster
        tries++; setSub('preparing your experience…');
        const base = (img.getAttribute('src') || '').split('?')[0];
        setTimeout(() => { on(); img.src = base + '?r=' + Date.now() + '_' + tries; }, 400 * tries);
      } else { bump(); }                     // give up gracefully — never block
    };
    const on = () => { img.addEventListener('load', ok, { once: true }); img.addEventListener('error', fail, { once: true }); };
    const off = () => { img.removeEventListener('load', ok); img.removeEventListener('error', fail); };
    on();
  }
  imgs.forEach(img => { if (img.complete) { img.naturalWidth > 0 ? bump() : settle(img); } else settle(img); });

  // Fonts
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(bump).catch(bump); else bump();
  // Full load (CSS, deferred scripts, GSAP/Lenis/SplitType, icons…)
  if (document.readyState === 'complete') bump(); else addEventListener('load', bump, { once: true });

  // Reveal is driven by TIMERS (not rAF) so it fires even if rAF is paused
  // (e.g. a backgrounded tab) — the page can never lock.
  let revealTimer = null;
  function scheduleReveal() {
    if (finished || revealTimer) return;
    revealTimer = setTimeout(reveal, Math.max(0, MIN_MS - (Date.now() - startT)));
  }
  // Hard failsafe — guarantees a reveal no matter what.
  setTimeout(() => { if (!finished) { setSub('preparing your experience…'); target = 1; reveal(); } }, MAX_MS);

  function reveal() {
    if (finished) return; finished = true;
    if (revealTimer) { clearTimeout(revealTimer); revealTimer = null; }
    const f = $id('klFill'); if (f) f.style.width = '100%';
    const p = $id('klPct'); if (p) p.textContent = '100';
    box.setAttribute('aria-valuenow', '100');
    document.documentElement.classList.remove('kml-pre'); // drop pre-paint guard
    document.body && document.body.classList.add('kml-ready');
    try { document.body.style.overflow = ''; } catch (e) {}
    box.classList.add('done');
    setTimeout(() => box.remove(), 900);
    window.__kamyaReady = true;
    dispatchEvent(new Event('kamya:ready'));
  }

  // ── smoothed % display (rAF, purely cosmetic; safe if paused) ──
  (function raf() {
    if (finished) return;
    shown += (target - shown) * 0.12;
    const pc = Math.min(100, Math.round(shown * 100));
    const f = $id('klFill'); if (f) f.style.width = pc + '%';
    const p = $id('klPct'); if (p) p.textContent = pc;
    box.setAttribute('aria-valuenow', pc);
    requestAnimationFrame(raf);
  })();
})();
