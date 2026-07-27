/* ═══════════════════════════════════════════════════════════════
   KAMYA · Birthday Experience — script.js  ·  v3 (Awwwards / final polish)
   ───────────────────────────────────────────────────────────────
     0.  Utilities & flags
     1.  Loader (counter → reveal)
     2.  Lenis smooth scroll + GSAP
     3.  Text/scroll reveals + parallax + title underlines
     4.  Custom cursor + glow
     5.  Star / bokeh canvas
     6.  Ambient canvas (fireflies · petals · butterflies · hearts)
     7.  Tilt (smoothed) + mouse-parallax layers
     8.  Magnetic buttons + ripple clicks
     9.  SFX engine (procedural, royalty-free)
     10. Lightbox (+ keyboard + focus trap)
     11. Interactive heart bursts (+ keyboard)
     12. FX engine (confetti + fireworks)
     13. Finale (cake · candles, + keyboard)
     14. Music + visualizer
     15. Scroll progress
     16. Easter eggs
   Perf: canvases pause when hidden & self-heal size; motion respects
   prefers-reduced-motion; transforms are GPU-composited.
   ═══════════════════════════════════════════════════════════════ */
'use strict';

/* ───────── 0 · UTILITIES ───────── */
const $  = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch = matchMedia('(hover: none), (pointer: coarse)').matches;
const hasGSAP = typeof gsap !== 'undefined';
const hasSplit = typeof SplitType !== 'undefined';
if (hasGSAP) gsap.registerPlugin(ScrollTrigger);

/* Tab-visibility flag for canvas throttling */
let pageVisible = !document.hidden;
document.addEventListener('visibilitychange', () => {
  pageVisible = !document.hidden;
  if (pageVisible) dispatchEvent(new Event('resize')); // re-sync canvases on return
});

/* ───────── 1 · LOADER ───────── */
(function loader() {
  const el = $('#loader'), fill = $('#loaderFill'), pct = $('#loaderPct');
  // Sub-pages omit the loader — just run the intro once everything's ready.
  if (!el) { addEventListener('load', () => startIntro()); return; }
  let p = 0, done = false;
  document.body.style.overflow = 'hidden';

  const tick = setInterval(() => {
    p += rand(4, 13); if (p > 96) p = 96;
    fill.style.width = p + '%'; pct.textContent = Math.floor(p);
    el.setAttribute('aria-valuenow', Math.floor(p));
  }, 170);

  function finish() {
    if (done) return; done = true;
    clearInterval(tick);
    fill.style.width = '100%'; pct.textContent = '100'; el.setAttribute('aria-valuenow', 100);
    setTimeout(() => { el.classList.add('done'); document.body.style.overflow = ''; startIntro(); }, 450);
  }
  addEventListener('load', () => setTimeout(finish, 650));
  setTimeout(finish, 4200); // safety net
})();

/* ───────── 2 · LENIS + GSAP ───────── */
let lenis = null;
(function smoothScroll() {
  if (prefersReduced || typeof Lenis === 'undefined') return;
  lenis = new Lenis({ duration: 1.15, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
  if (hasGSAP) {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  } else {
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf);
  }
})();

/* ───────── 3 · REVEALS + PARALLAX + UNDERLINES ───────── */
function startIntro() {
  if (!hasGSAP) { $$('[data-reveal]').forEach(e => e.classList.add('revealed')); return; }

  // Split targeted text into chars / words / lines
  if (hasSplit) $$('[data-split]').forEach(el => {
    const type = el.dataset.split;
    new SplitType(el, { types: type === 'lines' ? 'lines' : type, tagName: 'span' });
  });
  const pick = (parent, childSel) => { const c = $$(childSel, parent); return c.length ? c : [parent]; };

  // Welcome cinematic timeline (home page only)
  if ($('.welcome')) {
    const kicker = $('.welcome-kicker'), lead = $('.welcome-lead');
    const titleChars = $$('.welcome-title .t .char');
    gsap.timeline({ defaults: { ease: 'power4.out' } })
      .from(pick(kicker, '.line'), { yPercent: 120, opacity: 0, duration: 1 })
      .from(titleChars.length ? titleChars : '.welcome-title .t', { yPercent: 120, opacity: 0, stagger: 0.04, duration: 1.1 }, '-=0.5')
      .from('.name-word', { yPercent: 120, opacity: 0, scale: 0.92, duration: 1.3 }, '-=0.7')
      .from('.heart-emoji', { scale: 0, opacity: 0, duration: 0.9, ease: 'back.out(2)' }, '-=0.8')
      .from(pick(lead, '.line'), { yPercent: 110, opacity: 0, duration: 1 }, '-=0.6');
  }

  // Generic page-header reveal (sub-pages use .page-head)
  if ($('.page-head')) gsap.from('.page-head > *', { y: 40, opacity: 0, duration: 1, ease: 'power4.out', stagger: 0.12 });

  // Generic split reveals (everything except welcome, handled above)
  $$('[data-split]').forEach(el => {
    if (el.closest('.welcome')) return;
    const t = el.querySelectorAll('.char, .word, .line');
    gsap.from(t.length ? t : [el], { yPercent: 110, opacity: 0, duration: 1, ease: 'power4.out', stagger: 0.03,
      scrollTrigger: { trigger: el, start: 'top 88%' } });
  });

  // Section-title emphasis underline lights up on reveal
  $$('.sec-title').forEach(t => ScrollTrigger.create({ trigger: t, start: 'top 80%', onEnter: () => t.classList.add('lit') }));

  // Image mask reveals
  $$('[data-reveal]').forEach(el => ScrollTrigger.create({ trigger: el, start: 'top 85%', onEnter: () => el.classList.add('revealed') }));
  gsap.delayedCall(0.6, () => $('.hero .reveal-img')?.classList.add('revealed'));

  // Hero parallax
  if ($('#hero .hero-img')) gsap.to('#hero .hero-img', { yPercent: -14, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top bottom', end: 'bottom top', scrub: true } });

  // Gallery (staggered rise) — works on home + gallery page
  if ($('.poph')) gsap.from('.poph', { y: 70, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.07, scrollTrigger: { trigger: $('.masonry'), start: 'top 82%' } });

  // Timeline
  $$('.tl-item').forEach(item => {
    gsap.from(item.querySelector('.tl-card'), { x: item.classList.contains('left') ? -70 : 70, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: item, start: 'top 82%' } });
    gsap.from(item.querySelector('.tl-dot'), { scale: 0, duration: 0.6, ease: 'back.out(2.2)', scrollTrigger: { trigger: item, start: 'top 82%' } });
  });
  if ($('#tlProgress')) gsap.to('#tlProgress', { height: '100%', ease: 'none', scrollTrigger: { trigger: '#timeline', start: 'top 60%', end: 'bottom 70%', scrub: true } });

  // Reasons / generic glass cards
  if ($('.reason-card')) gsap.from('.reason-card', { y: 60, opacity: 0, scale: 0.9, duration: 0.85, ease: 'back.out(1.5)', stagger: 0.08, scrollTrigger: { trigger: $('.reason-grid'), start: 'top 82%' } });
  if ($('.wish-card')) gsap.from('.wish-card', { y: 60, opacity: 0, scale: 0.92, duration: 0.8, ease: 'back.out(1.4)', stagger: 0.06, scrollTrigger: { trigger: $('.wishes-grid'), start: 'top 84%' } });

  // Wish — word brighten on scrub
  const wq = $('#wishQuote');
  if (wq) {
    const words = wq.textContent.trim().split(/\s+/);
    wq.innerHTML = words.map(w => `<span class="word">${w}&nbsp;</span>`).join('');
    gsap.fromTo(wq.querySelectorAll('.word'), { opacity: 0.12 }, { opacity: 1, ease: 'none', stagger: 0.05, scrollTrigger: { trigger: '#wish', start: 'top 72%', end: 'bottom 78%', scrub: true } });
    gsap.from('.wish-sign', { opacity: 0, y: 24, duration: 1, scrollTrigger: { trigger: '.wish-sign', start: 'top 90%' } });
  }

  if ($('#scrollHint')) ScrollTrigger.create({ start: 'top -60',
    onEnter: () => gsap.to('#scrollHint', { opacity: 0, duration: 0.5 }),
    onLeaveBack: () => gsap.to('#scrollHint', { opacity: 1, duration: 0.5 }) });

  ScrollTrigger.refresh();
}
if (prefersReduced) addEventListener('load', () => $$('[data-reveal]').forEach(e => e.classList.add('revealed')));

/* ───────── 4 · CUSTOM CURSOR + GLOW ───────── */
(function cursor() {
  if (isTouch) return;
  const dot = $('#cursorDot'), glow = $('#cursorGlow');
  if (!dot || !glow) return;
  let mx = innerWidth / 2, my = innerHeight / 2, gx = mx, gy = my;
  addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; dot.style.transform = `translate(${mx}px,${my}px) translate(-50%,-50%)`; }, { passive: true });
  (function raf() { gx = lerp(gx, mx, 0.14); gy = lerp(gy, my, 0.14); glow.style.transform = `translate(${gx}px,${gy}px) translate(-50%,-50%)`; requestAnimationFrame(raf); })();
  const sel = 'a,button,.poph,[data-tilt],.candle,.reason-card,[data-full],[data-magnetic]';
  document.addEventListener('mouseover', e => { if (e.target.closest(sel)) document.body.classList.add('cursor-active'); });
  document.addEventListener('mouseout',  e => { if (e.target.closest(sel)) document.body.classList.remove('cursor-active'); });
})();

/* ───────── 5 · STAR / BOKEH CANVAS ───────── */
(function stars() {
  if (prefersReduced) return;
  const canvas = $('#starCanvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let w, h, dpr, pts = [], bok = [];
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.width = innerWidth * dpr; h = canvas.height = innerHeight * dpr;
    canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px';
    const n = clamp(Math.floor(innerWidth / 9), 60, 160);
    pts = Array.from({ length: n }, () => ({ x: rand(0, w), y: rand(0, h), r: rand(0.5, 1.6) * dpr, tw: rand(0, Math.PI * 2), tws: rand(0.008, 0.03), base: rand(0.2, 0.7) }));
    const b = clamp(Math.floor(innerWidth / 90), 6, 16);
    bok = Array.from({ length: b }, () => ({ x: rand(0, w), y: rand(0, h), r: rand(30, 90) * dpr, vx: rand(-0.15, 0.15) * dpr, vy: rand(-0.15, 0.15) * dpr, hue: Math.random() > 0.5 ? 330 : 270, a: rand(0.04, 0.1) }));
  }
  resize(); addEventListener('resize', resize); addEventListener('load', resize);
  (function frame() {
    requestAnimationFrame(frame);
    if (!pageVisible) return;
    if (canvas.style.width !== innerWidth + 'px') resize(); // self-heal
    ctx.clearRect(0, 0, w, h);
    bok.forEach(o => {
      o.x += o.vx; o.y += o.vy;
      if (o.x < -o.r) o.x = w + o.r; else if (o.x > w + o.r) o.x = -o.r;
      if (o.y < -o.r) o.y = h + o.r; else if (o.y > h + o.r) o.y = -o.r;
      const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r);
      g.addColorStop(0, `hsla(${o.hue},100%,85%,${o.a})`); g.addColorStop(1, `hsla(${o.hue},100%,85%,0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.fill();
    });
    pts.forEach(s => { s.tw += s.tws; const a = s.base * (0.4 + 0.6 * Math.abs(Math.sin(s.tw))); ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); });
  })();
})();

/* ───────── 6 · AMBIENT CANVAS ───────── */
(function ambient() {
  if (prefersReduced) return;
  const canvas = $('#ambientCanvas'); if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let w, h, dpr, parts = [];
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.width = innerWidth * dpr; h = canvas.height = innerHeight * dpr;
    canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px';
  }
  resize(); addEventListener('resize', resize); addEventListener('load', resize);
  const COUNT = clamp(Math.floor(innerWidth / 16), 28, 74);
  const heart = (x, y, s, col) => { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(0, 3); ctx.bezierCurveTo(0, 1, -2, -1.5, -4, -1.5); ctx.bezierCurveTo(-7, -1.5, -7, 2, -7, 2);
    ctx.bezierCurveTo(-7, 4.5, -4, 7, 0, 9.5); ctx.bezierCurveTo(4, 7, 7, 4.5, 7, 2); ctx.bezierCurveTo(7, 2, 7, -1.5, 4, -1.5);
    ctx.bezierCurveTo(2, -1.5, 0, 1, 0, 3); ctx.closePath(); ctx.fill(); ctx.restore(); };
  const make = () => { const t = Math.random(); let kind = 'fly';
    if (t > 0.9) kind = 'butterfly'; else if (t > 0.72) kind = 'heart'; else if (t > 0.45) kind = 'petal';
    return { kind, x: rand(0, w), y: rand(0, h), r: kind === 'petal' ? rand(4, 9) * dpr : rand(1.2, 2.6) * dpr, vx: rand(-0.25, 0.25) * dpr, vy: rand(0.15, 0.6) * dpr, a: rand(0.25, 0.9), tw: rand(0, Math.PI * 2), tws: rand(0.01, 0.04), rot: rand(0, Math.PI * 2), rotS: rand(-0.02, 0.02), hue: Math.random() > 0.5 ? 330 : 270, wing: rand(0, Math.PI * 2) }; };
  parts = Array.from({ length: COUNT }, make);
  function draw(p) {
    if (p.kind === 'fly') { p.tw += p.tws; const a = p.a * (0.5 + 0.5 * Math.sin(p.tw));
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5); g.addColorStop(0, `hsla(${p.hue},100%,80%,${a})`); g.addColorStop(1, `hsla(${p.hue},100%,80%,0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `hsla(${p.hue},100%,92%,${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'petal') { p.rot += p.rotS; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = p.a * 0.8;
      ctx.fillStyle = p.hue === 330 ? 'rgba(255,158,198,.85)' : 'rgba(203,182,255,.8)'; ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); ctx.globalAlpha = 1;
    } else if (p.kind === 'heart') { p.tw += p.tws; ctx.globalAlpha = p.a * 0.7 * (0.6 + 0.4 * Math.sin(p.tw));
      heart(p.x, p.y, p.r * 0.9 * dpr, p.hue === 330 ? 'rgba(255,120,180,.9)' : 'rgba(190,150,255,.85)'); ctx.globalAlpha = 1;
    } else { p.wing += 0.2; const flap = Math.abs(Math.sin(p.wing)); const ws = p.r * 3;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(p.tw) * 0.3); ctx.globalAlpha = p.a * 0.75; ctx.fillStyle = p.hue === 330 ? 'rgba(255,140,190,.8)' : 'rgba(190,160,255,.78)';
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * ws * flap * 0.6, -p.r, ws * flap, p.r * 2.2, s * 0.5, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(s * ws * flap * 0.5, p.r, ws * flap * 0.8, p.r * 1.6, -s * 0.4, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore(); ctx.globalAlpha = 1; }
  }
  (function frame() {
    requestAnimationFrame(frame);
    if (!pageVisible) return;
    if (canvas.style.width !== innerWidth + 'px') resize();
    ctx.clearRect(0, 0, w, h);
    for (const p of parts) { p.x += p.vx; p.y += p.vy; p.tw += p.tws;
      if (p.y > h + 20) { p.y = -20; p.x = rand(0, w); } if (p.x < -20) p.x = w + 20; else if (p.x > w + 20) p.x = -20; draw(p); }
  })();
})();

/* ───────── 7 · TILT + PARALLAX ───────── */
(function tiltAndParallax() {
  if (isTouch || !hasGSAP) return;
  $$('[data-tilt]').forEach(el => {
    const strong = el.classList.contains('poph') ? 12 : el.classList.contains('cake') ? 6 : 9;
    let rx = 0, ry = 0, tx = 0, ty = 0, raf = null, inside = false;
    const loop = () => {
      rx = lerp(rx, tx, 0.12); ry = lerp(ry, ty, 0.12);
      el.style.transform = `perspective(900px) rotateY(${rx}deg) rotateX(${ry}deg) translateY(${inside ? -8 : 0}px)`;
      if (Math.abs(rx - tx) > 0.01 || Math.abs(ry - ty) > 0.01 || inside) raf = requestAnimationFrame(loop); else raf = null;
    };
    el.addEventListener('mousemove', e => { const r = el.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - 0.5) * strong; ty = -((e.clientY - r.top) / r.height - 0.5) * strong; inside = true; if (!raf) raf = requestAnimationFrame(loop); });
    el.addEventListener('mouseleave', () => { tx = 0; ty = 0; inside = false; if (!raf) raf = requestAnimationFrame(loop); });
  });
  const depthEls = $$('[data-depth]'), parallaxEls = $$('[data-parallax]');
  let mx = 0, my = 0, cx = 0, cy = 0;
  addEventListener('mousemove', e => { mx = (e.clientX / innerWidth - 0.5) * 2; my = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });
  (function loop() { requestAnimationFrame(loop); cx = lerp(cx, mx, 0.06); cy = lerp(cy, my, 0.06);
    depthEls.forEach(el => { const d = parseFloat(el.dataset.depth) || 0.4; el.style.transform = `translate(${cx * d * 34}px,${cy * d * 34}px)`; });
    parallaxEls.forEach(el => { const d = parseFloat(el.dataset.parallax) || 12; el.style.transform = `translate(${cx * d}px,${cy * d}px)`; });
  })();
})();

/* ───────── 8 · MAGNETIC + RIPPLE ───────── */
(function magneticRipple() {
  if (!isTouch) $$('[data-magnetic]').forEach(el => {
    const power = parseFloat(el.dataset.magnetic) || 0.4;
    el.addEventListener('mousemove', e => { const r = el.getBoundingClientRect(); el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * power}px,${(e.clientY - r.top - r.height / 2) * power}px)`; });
    el.addEventListener('mouseleave', () => { hasGSAP ? gsap.to(el, { x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1,0.4)', clearProps: 'transform' }) : (el.style.transform = ''); });
  });
  $$('.ripple-host, .music-btn, .finale-cta').forEach(host => {
    host.addEventListener('pointerdown', e => {
      const r = host.getBoundingClientRect(), size = Math.max(r.width, r.height) * 1.4;
      const rip = document.createElement('span'); rip.className = 'ripple';
      rip.style.cssText = `left:${e.clientX - r.left}px;top:${e.clientY - r.top}px;width:${size}px;height:${size}px`;
      host.appendChild(rip);
      hasGSAP ? gsap.fromTo(rip, { scale: 0, opacity: 0.9 }, { scale: 1, opacity: 0, duration: 0.7, ease: 'power2.out', onComplete: () => rip.remove() }) : setTimeout(() => rip.remove(), 700);
    });
  });
})();

/* ───────── 9 · SFX ENGINE (procedural, royalty-free) ─────────
   Subtle Web-Audio feedback. Unlocks on first user gesture (required
   by browsers anyway) and stays silent for prefers-reduced-motion. */
const SFX = (function sfx() {
  let actx = null, ok = true;
  const enabled = () => ok && !prefersReduced;
  function ctx() {
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ok = false; } }
    if (actx && actx.state === 'suspended') actx.resume();
    return actx;
  }
  const unlock = () => { ctx(); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); };
  addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);

  function tone({ freq = 600, type = 'sine', dur = 0.15, vol = 0.08, glide = null, delay = 0 }) {
    const a = ctx(); if (!a || !enabled()) return;
    const t = a.currentTime + delay, osc = a.createOscillator(), g = a.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (glide) osc.frequency.exponentialRampToValueAtTime(glide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(a.destination); osc.start(t); osc.stop(t + dur + 0.03);
  }
  function puff({ dur = 0.28, vol = 0.12 } = {}) { // filtered noise — candle blow / whoosh
    const a = ctx(); if (!a || !enabled()) return;
    const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = a.createBufferSource(); src.buffer = buf;
    const filt = a.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 1100;
    const g = a.createGain(); g.gain.value = vol;
    src.connect(filt); filt.connect(g); g.connect(a.destination); src.start();
  }
  return {
    heart: () => tone({ freq: rand(680, 1000), glide: rand(1200, 1700), dur: 0.18, vol: 0.06, type: 'sine' }),
    blow:  () => { puff({ dur: 0.3, vol: 0.14 }); tone({ freq: 240, glide: 120, dur: 0.25, vol: 0.05, type: 'sine' }); },
    spark: () => tone({ freq: rand(900, 1600), glide: rand(1800, 2600), dur: 0.12, vol: 0.04, type: 'triangle' }),
    chime: () => { [523.25, 659.25, 783.99].forEach((f, i) => tone({ freq: f, dur: 0.5, vol: 0.06, type: 'sine', delay: i * 0.08 })); },
    click: () => tone({ freq: 520, glide: 720, dur: 0.09, vol: 0.05, type: 'sine' }),
  };
})();

/* ───────── 10 · LIGHTBOX (keyboard + focus trap) ───────── */
(function lightbox() {
  const lb = $('#lightbox'), img = $('#lbImg'), cap = $('#lbCap');
  if (!lb) return;
  const items = $$('[data-full]');
  const data = items.map(el => ({ src: el.dataset.full, cap: el.querySelector('figcaption')?.textContent || '' }));
  const focusable = [$('#lbClose'), $('#lbPrev'), $('#lbNext')];
  let idx = 0, lastFocus = null;

  const open = i => {
    idx = (i + data.length) % data.length;
    img.src = data[idx].src; img.alt = data[idx].cap; cap.textContent = data[idx].cap;
    lb.classList.add('open'); lb.setAttribute('aria-hidden', 'false');
    lastFocus = document.activeElement; focusable[0].focus(); lenis && lenis.stop(); SFX.click();
  };
  const close = () => { lb.classList.remove('open'); lb.setAttribute('aria-hidden', 'true'); lenis && lenis.start(); lastFocus && lastFocus.focus(); };

  items.forEach((el, i) => {
    el.addEventListener('click', () => open(i));
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(i); } });
  });
  $('#lbClose').addEventListener('click', close);
  $('#lbPrev').addEventListener('click', () => open(idx - 1));
  $('#lbNext').addEventListener('click', () => open(idx + 1));
  lb.addEventListener('click', e => { if (e.target === lb || e.target.classList.contains('lb-figure')) close(); });
  addEventListener('keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') open(idx + 1);
    else if (e.key === 'ArrowLeft') open(idx - 1);
    else if (e.key === 'Tab') { // focus trap
      const i = focusable.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); focusable[focusable.length - 1].focus(); }
      else if (!e.shiftKey && i === focusable.length - 1) { e.preventDefault(); focusable[0].focus(); }
    }
  });
  let sx = 0;
  lb.addEventListener('touchstart', e => sx = e.touches[0].clientX, { passive: true });
  lb.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) open(idx + (dx < 0 ? 1 : -1)); });
})();

/* ───────── 11 · HEART BURSTS (+ keyboard) ───────── */
(function hearts() {
  const stage = $('#heartsStage'), hint = $('.hearts-hint');
  if (!stage) return;
  const EMOJIS = ['❤️', '💕', '💖', '💗', '🌸', '✨'];
  function burst(x, y) {
    hint && (hint.style.opacity = 0); SFX.heart();
    const n = 9;
    for (let i = 0; i < n; i++) {
      const el = document.createElement('span'); el.className = 'float-heart';
      el.textContent = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
      el.style.left = x + 'px'; el.style.top = y + 'px'; stage.appendChild(el);
      const ang = (Math.PI * 2 * i) / n + rand(-0.3, 0.3), dist = rand(60, 160);
      hasGSAP ? gsap.to(el, { x: Math.cos(ang) * dist, y: Math.sin(ang) * dist - rand(40, 90), opacity: 0, scale: rand(0.6, 1.7), rotation: rand(-70, 70), duration: rand(1, 1.8), ease: 'power2.out', onComplete: () => el.remove() }) : setTimeout(() => el.remove(), 1500);
    }
  }
  const at = e => { const r = stage.getBoundingClientRect(); burst((e.touches ? e.touches[0].clientX : e.clientX) - r.left, (e.touches ? e.touches[0].clientY : e.clientY) - r.top); };
  stage.addEventListener('click', at);
  stage.addEventListener('touchstart', e => { e.preventDefault(); at(e); }, { passive: false });
  stage.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const r = stage.getBoundingClientRect(); burst(r.width / 2 + rand(-60, 60), r.height / 2 + rand(-40, 40)); } });
})();

/* ───────── 12 · FX ENGINE (confetti + fireworks) ───────── */
const FX = (function fx() {
  const canvas = $('#fxCanvas');
  if (!canvas) return { confetti() {}, firework() {}, fireworksShow() {} }; // no-op stub
  const ctx = canvas.getContext('2d');
  let w, h, dpr, running = false, parts = [];
  const COLORS = ['#ff9ec6', '#ff6fae', '#cbb6ff', '#a888ff', '#ffe07a', '#fff', '#e9b8b0'];
  function resize() { dpr = Math.min(devicePixelRatio || 1, 2); w = canvas.width = innerWidth * dpr; h = canvas.height = innerHeight * dpr; canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px'; }
  resize(); addEventListener('resize', resize); addEventListener('load', resize);
  const sync = () => { if (canvas.style.width !== innerWidth + 'px') resize(); };
  function loop() {
    ctx.clearRect(0, 0, w, h);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.vy += p.g; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.life -= p.decay; p.rot += p.rotS;
      if (p.life <= 0 || p.y > h + 40) { parts.splice(i, 1); continue; }
      ctx.save(); ctx.globalAlpha = clamp(p.life, 0, 1); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
      if (p.shape === 'rect') ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r); else { ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
    if (parts.length) requestAnimationFrame(loop); else running = false;
  }
  const start = () => { if (!running) { running = true; requestAnimationFrame(loop); } };
  function confetti(amount = 160) {
    sync();
    for (let i = 0; i < amount; i++) parts.push({ x: rand(0, w), y: rand(-h * 0.2, 0), vx: rand(-2, 2) * dpr, vy: rand(2, 6) * dpr, g: 0.05 * dpr, r: rand(3, 7) * dpr, life: rand(1, 1.6), decay: rand(0.003, 0.008), color: COLORS[Math.floor(rand(0, COLORS.length))], shape: Math.random() > 0.5 ? 'rect' : 'circle', rot: rand(0, Math.PI * 2), rotS: rand(-0.2, 0.2) });
    start();
  }
  function firework(x, y) {
    sync();
    const cx = x * dpr, cy = y * dpr, n = 44, hue = COLORS[Math.floor(rand(0, COLORS.length))];
    for (let i = 0; i < n; i++) { const ang = (Math.PI * 2 * i) / n, spd = rand(2, 6) * dpr; parts.push({ x: cx, y: cy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, g: 0.03 * dpr, r: rand(2, 4) * dpr, life: rand(0.8, 1.4), decay: rand(0.008, 0.016), color: Math.random() > 0.3 ? hue : COLORS[Math.floor(rand(0, COLORS.length))], shape: 'circle', rot: 0, rotS: 0 }); }
    SFX.spark(); start();
  }
  function fireworksShow(duration = 4500) {
    const t0 = performance.now();
    (function shoot() { firework(rand(innerWidth * 0.15, innerWidth * 0.85), rand(innerHeight * 0.15, innerHeight * 0.5)); if (performance.now() - t0 < duration) setTimeout(shoot, rand(280, 600)); })();
  }
  return { confetti, firework, fireworksShow };
})();

/* ───────── 13 · FINALE · CAKE · CANDLES (+ keyboard) ───────── */
(function finale() {
  const wrap = $('#cakeCandles'), hint = $('#cakeHint'), cta = $('#finaleCta'), message = $('#finaleMessage'), cake = $('.cake');
  if (!wrap || !cake) return;
  const CANDLES = 5; let out = 0;
  cake.classList.add('lit');
  for (let i = 0; i < CANDLES; i++) {
    const c = document.createElement('div');
    c.className = 'candle'; c.setAttribute('role', 'button'); c.setAttribute('tabindex', '0'); c.setAttribute('aria-label', `Blow out candle ${i + 1}`);
    c.innerHTML = '<span class="wick"></span><span class="flame"></span>';
    wrap.appendChild(c);
    const blow = () => {
      if (c.classList.contains('out')) return;
      c.classList.add('out'); c.setAttribute('aria-label', `Candle ${i + 1} is out`); out++; puff(c); SFX.blow();
      if (out === CANDLES) { cake.classList.remove('lit'); allOut(); }
    };
    c.addEventListener('click', blow);
    c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); blow(); } });
  }
  function puff(el) {
    const r = el.getBoundingClientRect();
    for (let i = 0; i < 4; i++) { const s = document.createElement('span'); s.textContent = '✨';
      s.style.cssText = `position:fixed;left:${r.left + r.width / 2}px;top:${r.top}px;pointer-events:none;z-index:600;font-size:14px`;
      document.body.appendChild(s);
      hasGSAP ? gsap.to(s, { y: -40 - rand(0, 30), x: rand(-25, 25), opacity: 0, duration: 1, ease: 'power2.out', onComplete: () => s.remove() }) : setTimeout(() => s.remove(), 1000); }
  }
  function allOut() { hint.textContent = 'Yay! Now make it magical ✨'; cta.classList.remove('hidden'); hasGSAP && gsap.from(cta, { scale: 0, opacity: 0, duration: 0.7, ease: 'back.out(2)' }); FX.confetti(120); }
  cta.addEventListener('click', () => {
    SFX.chime(); FX.fireworksShow(5000); FX.confetti(200);
    cta.classList.add('hidden'); message.classList.remove('hidden');
    if (hasGSAP) { gsap.from('.finale-big', { y: 60, opacity: 0, scale: 0.9, duration: 1.2, ease: 'power4.out' }); gsap.from('.finale-message p', { y: 30, opacity: 0, duration: 1, delay: 0.4 }); }
    let n = 0; const iv = setInterval(() => { FX.confetti(60); if (++n > 4) clearInterval(iv); }, 900);
  });
})();

/* ───────── 14 · MUSIC + VISUALIZER ─────────
   Soft ambient pad synthesized live (royalty-free, offline).
   Flip USE_CUSTOM_TRACK to true after adding assets/music/song.mp3. */
(function music() {
  const USE_CUSTOM_TRACK = false;
  const btn = $('#musicBtn'), label = $('#musicLabel');
  if (!btn) return;
  let actx, master, analyser, playing = false, customAudio = null;

  function buildSynth() {
    master = actx.createGain(); master.gain.value = 0;
    analyser = actx.createAnalyser(); analyser.fftSize = 64;
    master.connect(analyser); analyser.connect(actx.destination);
    const reverb = actx.createGain(); reverb.gain.value = 0.6; reverb.connect(master);
    [261.63, 329.63, 392.0, 493.88].forEach((f, i) => { // Cmaj7 pad
      const osc = actx.createOscillator(); osc.type = i % 2 ? 'sine' : 'triangle'; osc.frequency.value = f;
      const g = actx.createGain(); g.gain.value = 0;
      const lfo = actx.createOscillator(); lfo.frequency.value = 0.06 + i * 0.02;
      const lg = actx.createGain(); lg.gain.value = 0.05; lfo.connect(lg); lg.connect(g.gain);
      osc.connect(g); g.connect(reverb); osc.start(); lfo.start();
      hasGSAP ? gsap.to(g.gain, { value: 0.12 - i * 0.015, duration: 4, delay: i * 0.4 }) : (g.gain.value = 0.1);
    });
  }
  function play() {
    if (!actx) {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      if (USE_CUSTOM_TRACK) {
        customAudio = new Audio('assets/music/song.mp3'); customAudio.loop = true;
        master = actx.createGain(); analyser = actx.createAnalyser(); analyser.fftSize = 64;
        const src = actx.createMediaElementSource(customAudio); src.connect(master); master.connect(analyser); analyser.connect(actx.destination);
        master.gain.value = 0; customAudio.play();
        hasGSAP ? gsap.to(master.gain, { value: 0.6, duration: 2 }) : (master.gain.value = 0.6);
      } else { buildSynth(); hasGSAP ? gsap.to(master.gain, { value: 0.5, duration: 3 }) : (master.gain.value = 0.5); }
    } else {
      if (actx.state === 'suspended') actx.resume(); customAudio && customAudio.play();
      hasGSAP ? gsap.to(master.gain, { value: customAudio ? 0.6 : 0.5, duration: 1.5 }) : (master.gain.value = 0.5);
    }
    playing = true; btn.classList.add('playing'); btn.setAttribute('aria-pressed', 'true'); btn.setAttribute('aria-label', 'Pause music'); label.textContent = 'playing'; visualize();
  }
  function pause() {
    if (!actx) return;
    const stop = () => customAudio && customAudio.pause();
    hasGSAP ? gsap.to(master.gain, { value: 0, duration: 0.8, onComplete: stop }) : (master.gain.value = 0, stop());
    playing = false; btn.classList.remove('playing'); btn.setAttribute('aria-pressed', 'false'); btn.setAttribute('aria-label', 'Play music'); label.textContent = 'music';
  }
  btn.addEventListener('click', () => playing ? pause() : play());
  function visualize() {
    if (!analyser) return;
    const data = new Uint8Array(analyser.frequencyBinCount), bars = $$('#eq i');
    (function tick() { if (!playing) return; requestAnimationFrame(tick); analyser.getByteFrequencyData(data); bars.forEach((b, i) => { b.style.height = 4 + ((data[i * 2] || 0) / 255) * 12 + 'px'; }); })();
  }
})();

/* ───────── 15 · SCROLL PROGRESS ───────── */
(function scrollProgress() {
  const bar = $('#scrollProgress');
  if (!bar) return;
  const update = () => { const st = scrollY || document.documentElement.scrollTop, max = document.documentElement.scrollHeight - innerHeight; bar.style.width = (max > 0 ? (st / max) * 100 : 0) + '%'; };
  if (lenis) lenis.on('scroll', update); else addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update); update();
})();

/* ───────── 16 · EASTER EGGS ───────── */
(function easterEggs() {
  let buf = '';
  addEventListener('keydown', e => {
    buf = (buf + e.key.toLowerCase()).slice(-5);
    if (buf === 'kamya') {
      FX.confetti(140); SFX.chime();
      for (let i = 0; i < 22; i++) { const s = document.createElement('span'); s.textContent = '💖';
        s.style.cssText = `position:fixed;left:${rand(0, innerWidth)}px;top:-30px;font-size:${rand(16, 32)}px;pointer-events:none;z-index:600`;
        document.body.appendChild(s);
        hasGSAP ? gsap.to(s, { y: innerHeight + 60, rotation: rand(-180, 180), duration: rand(3, 5), ease: 'none', onComplete: () => s.remove() }) : setTimeout(() => s.remove(), 4000); }
    }
  });
  const name = $('.name-word');
  const wish = () => {
    const wishes = ['you are so loved ♡', 'shine on, always ✦', 'the best is coming 🌸', 'stay exactly you 💫'];
    const s = document.createElement('div'); s.textContent = wishes[Math.floor(rand(0, wishes.length))];
    s.style.cssText = `position:fixed;left:50%;top:40%;transform:translateX(-50%);font-family:'Great Vibes',cursive;font-size:2.4rem;color:#ff6fae;pointer-events:none;z-index:700;text-shadow:0 4px 20px rgba(255,111,174,.4)`;
    document.body.appendChild(s); SFX.spark();
    if (hasGSAP) { gsap.fromTo(s, { opacity: 0, y: 20, scale: 0.8 }, { opacity: 1, y: -40, scale: 1, duration: 1, ease: 'back.out(2)' }); gsap.to(s, { opacity: 0, y: -120, duration: 1.4, delay: 1.4, onComplete: () => s.remove() }); }
    else setTimeout(() => s.remove(), 2500);
  };
  if (name) { name.addEventListener('dblclick', wish); name.addEventListener('keydown', e => { if (e.key === 'Enter') wish(); }); }
})();

/* ───────── 17 · NAVBAR (highlight current page) ───────── */
(function nav() {
  const links = $$('.nav-link'); if (!links.length) return;
  const here = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  links.forEach(a => {
    const target = (a.getAttribute('href') || '').toLowerCase();
    if (target === here || (here === '' && target === 'index.html')) { a.classList.add('active'); a.setAttribute('aria-current', 'page'); }
  });
})();

/* ───────── 18 · COUNTDOWN to 13 August ───────── */
(function countdown() {
  const root = $('#countdown'); if (!root) return;
  const cells = { d: $('#cd-d'), h: $('#cd-h'), m: $('#cd-m'), s: $('#cd-s') };
  const msg = $('#cd-msg');
  const pad = n => String(n).padStart(2, '0');
  let celebrated = false;

  function nextBirthday() {
    const now = new Date();
    const y = now.getFullYear();
    let target = new Date(y, 7, 13, 0, 0, 0); // Aug = month 7
    // If it's her birthday today, count the day itself as "now!"
    const todayIsBday = now.getMonth() === 7 && now.getDate() === 13;
    if (todayIsBday) return { target: now, today: true };
    if (target < now) target = new Date(y + 1, 7, 13, 0, 0, 0);
    return { target, today: false };
  }

  function swap(cell, val) { // flip only when the number changes (avoids needless paints)
    if (!cell) return;
    if (cell.dataset.v === val) return;
    cell.dataset.v = val; cell.textContent = val;
    if (hasGSAP && !prefersReduced) gsap.fromTo(cell, { yPercent: -18, opacity: 0.35 }, { yPercent: 0, opacity: 1, duration: 0.45, ease: 'power3.out' });
  }

  function celebrate() {
    if (celebrated) return; celebrated = true;
    if (msg) msg.textContent = "It's the 13th — Happy Birthday, Kamya! 🎉";
    root.classList.add('is-birthday');
    FX.confetti(220); SFX.chime();
    setTimeout(() => FX.fireworksShow && FX.fireworksShow(4000), 400);
  }

  function tick() {
    const { target, today } = nextBirthday();
    if (today) { swap(cells.d, '00'); swap(cells.h, '00'); swap(cells.m, '00'); swap(cells.s, '00'); celebrate(); return; }
    let diff = Math.max(0, target - new Date());
    const d = Math.floor(diff / 86400000); diff -= d * 86400000;
    const h = Math.floor(diff / 3600000); diff -= h * 3600000;
    const m = Math.floor(diff / 60000); diff -= m * 60000;
    const s = Math.floor(diff / 1000);
    swap(cells.d, pad(d)); swap(cells.h, pad(h)); swap(cells.m, pad(m)); swap(cells.s, pad(s));
  }
  tick(); setInterval(tick, 1000);
})();

/* ───────── 19 · WISHES WALL (localStorage) ───────── */
(function wishes() {
  const grid = $('#wishesGrid'); if (!grid) return;
  const form = $('#wishForm'), input = $('#wishInput'), nameInput = $('#wishName');
  const KEY = 'kamya-wishes-v1';
  const seed = [
    { t: 'May every day this year feel like your favourite song.', a: '♡' },
    { t: 'Stay soft, stay strong, stay exactly you.', a: '✦' },
    { t: 'Here\'s to more laughter than you can hold.', a: '🌸' },
    { t: 'You deserve the whole cake, not just a slice.', a: '🎂' },
    { t: 'Sending you a year full of tiny, perfect moments.', a: '💫' },
    { t: 'Shine like you always do — the world\'s brighter for it.', a: '🌙' },
  ];
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  const save = arr => { try { localStorage.setItem(KEY, JSON.stringify(arr)); } catch {} };

  function card({ t, a }, fresh) {
    const el = document.createElement('article');
    el.className = 'wish-card glass' + (fresh ? ' fresh' : '');
    el.innerHTML = `<span class="wish-mark" aria-hidden="true">${a || '♡'}</span><p>${String(t).slice(0, 220).replace(/</g, '&lt;')}</p>`;
    return el;
  }
  function render() {
    grid.innerHTML = '';
    seed.forEach(w => grid.appendChild(card(w)));
    load().forEach(w => grid.appendChild(card(w)));
  }
  render();

  form && form.addEventListener('submit', e => {
    e.preventDefault();
    const t = (input.value || '').trim(); if (!t) return;
    const a = (nameInput && nameInput.value.trim()) ? `— ${nameInput.value.trim().slice(0, 24)}` : '♡';
    const arr = load(); arr.push({ t, a }); save(arr);
    const el = card({ t, a }, true); grid.appendChild(el);
    input.value = ''; nameInput && (nameInput.value = '');
    SFX.spark(); FX.confetti(60);
    if (hasGSAP) gsap.from(el, { y: 30, opacity: 0, scale: 0.9, duration: 0.6, ease: 'back.out(1.6)' });
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
})();

/* ───────── LOVE NOTE ───────── */
console.log('%c♡ Happy Birthday, Kamya ♡', 'font-size:20px;color:#ff6fae;font-weight:bold');
console.log('%cPsst… type "kamya" anywhere ✨', 'color:#a888ff');
