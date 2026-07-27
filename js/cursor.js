/* ═══════════════════════════════════════════════════════════════
   KAMYA · Premium Cursor — cursor.js
   • GPU-accelerated (translate3d), requestAnimationFrame-driven
   • Inner dot = pixel-perfect with the real mouse (zero lag)
   • Outer ring = smooth elastic follow, glass + rose-gold glow
   • Grow on interactive elements · shrink on click · ripple · hover ring
   • Always on top (max z-index) · never behind overlays
   • Auto-disabled on touch / coarse-pointer devices
   Self-contained: injects its own styles + elements. Theme-aware via
   --cursor-accent / --cursor-accent2 CSS variables (per stylesheet).
   ═══════════════════════════════════════════════════════════════ */
'use strict';
(function () {
  // Touch / no-hover → keep the native cursor, do nothing.
  if (matchMedia('(hover: none), (pointer: coarse)').matches) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Theme accents (fallback = rose-gold)
  const cs = getComputedStyle(document.documentElement);
  const A  = (cs.getPropertyValue('--cursor-accent')  || '').trim() || '#E8B4B8';
  const A2 = (cs.getPropertyValue('--cursor-accent2') || '').trim() || '#D88398';
  const Argb = hexToRgb(A);
  function hexToRgb(h) { const m = h.replace('#', ''); const b = m.length === 3 ? m.split('').map(c => c + c).join('') : m; const n = parseInt(b, 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; }

  const Z = 2147483646; // above the loader overlay so the cursor is visible even while loading
  const style = document.createElement('style');
  style.textContent = `
    .kml-cur{position:fixed;top:0;left:0;pointer-events:none;z-index:${Z};will-change:transform;visibility:visible!important}
    .kml-ring{width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;
      border:1.5px solid ${A};
      background:radial-gradient(circle, rgba(${Argb},.14), rgba(${Argb},.04) 60%, transparent 72%);
      box-shadow:0 0 18px rgba(${Argb},.45), inset 0 0 8px rgba(${Argb},.28);
      backdrop-filter:blur(1.5px);-webkit-backdrop-filter:blur(1.5px);
      transition:width .28s cubic-bezier(.22,1,.36,1),height .28s cubic-bezier(.22,1,.36,1),
        margin .28s cubic-bezier(.22,1,.36,1),background .28s,border-color .28s,opacity .3s}
    .kml-dot{width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:${A};
      box-shadow:0 0 8px ${A},0 0 2px #fff;transition:width .2s,height .2s,margin .2s,opacity .3s}
    html.kml-grow .kml-ring{width:54px;height:54px;margin:-27px 0 0 -27px;border-color:${A2};
      background:radial-gradient(circle, rgba(${Argb},.20), transparent 68%)}
    html.kml-grow .kml-dot{width:5px;height:5px;margin:-2.5px 0 0 -2.5px}
    html.kml-down .kml-ring{width:22px;height:22px;margin:-11px 0 0 -11px}
    html.kml-down .kml-dot{width:9px;height:9px;margin:-4.5px 0 0 -4.5px}
    html.kml-hide .kml-ring,html.kml-hide .kml-dot{opacity:0}
    .kml-ripple{position:fixed;top:0;left:0;pointer-events:none;z-index:${Z - 1};border-radius:50%;
      border:1.5px solid ${A};box-shadow:0 0 10px rgba(${Argb},.5)}
    @media (prefers-reduced-motion:reduce){.kml-ring{transition:opacity .3s}}
  `;
  document.head.appendChild(style);

  const ring = el('kml-cur kml-ring'), dot = el('kml-cur kml-dot');
  function el(cls) { const d = document.createElement('div'); d.className = cls; d.setAttribute('aria-hidden', 'true'); return d; }
  function mount() { document.body.appendChild(ring); document.body.appendChild(dot); }
  document.body ? mount() : addEventListener('DOMContentLoaded', mount, { once: true });

  // Positions — dot exact, ring elastic
  let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, moved = false;
  addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; if (!moved) { moved = true; rx = mx; ry = my; } }, { passive: true });
  const k = reduced ? 1 : 0.2;
  (function raf() {
    rx += (mx - rx) * k; ry += (my - ry) * k;
    dot.style.transform = `translate3d(${mx}px,${my}px,0)`;   // pixel-perfect, no lag
    ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;  // smooth elastic follow
    requestAnimationFrame(raf);
  })();

  // Grow on interactive targets
  const SEL = 'a,button,[role="button"],input,textarea,label,.poph,[data-tilt],[data-magnetic],.candle,.nav-link,.gate-btn,.gate-close,.wish-submit,.lb-nav,.lb-close,.music-btn,summary';
  document.addEventListener('mouseover', e => { if (e.target.closest && e.target.closest(SEL)) document.documentElement.classList.add('kml-grow'); }, true);
  document.addEventListener('mouseout',  e => { if (e.target.closest && e.target.closest(SEL)) document.documentElement.classList.remove('kml-grow'); }, true);

  // Shrink on press
  addEventListener('mousedown', () => document.documentElement.classList.add('kml-down'));
  addEventListener('mouseup',   () => document.documentElement.classList.remove('kml-down'));

  // Ripple on click
  addEventListener('click', e => {
    if (reduced) return;
    const r = el('kml-cur kml-ripple');
    r.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
    r.style.marginLeft = '-4px'; r.style.marginTop = '-4px';
    document.body.appendChild(r);
    r.animate(
      [{ width: '8px', height: '8px', marginLeft: '-4px', marginTop: '-4px', opacity: .9 },
       { width: '64px', height: '64px', marginLeft: '-32px', marginTop: '-32px', opacity: 0 }],
      { duration: 640, easing: 'cubic-bezier(.22,1,.36,1)' }
    ).onfinish = () => r.remove();
  });

  // Hide when the pointer leaves the window; show on return
  document.addEventListener('mouseleave', () => document.documentElement.classList.add('kml-hide'));
  document.addEventListener('mouseenter', () => document.documentElement.classList.remove('kml-hide'));
})();
