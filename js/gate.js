/* ═══════════════════════════════════════════════════════════════
   KAMYA · "About" Gate — gate.js
   • Detects local date → unlocks the birthday experience on 13 August
   • Dark starfield + cursor glow + premium modal + live countdown
   • Cinematic light-burst transition into birthday.html when unlocked
   No libraries. Self-contained. Reveals nothing before the date.
   ═══════════════════════════════════════════════════════════════ */
'use strict';
(function () {
  const $ = (s, c = document) => c.querySelector(s);
  const rand = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(hover: none), (pointer: coarse)').matches;

  /* ── Unlock detection ─────────────────────────────────────── */
  function computeUnlock() {
    const now = new Date();
    const target = new Date(now.getFullYear(), 7, 13, 0, 0, 0, 0); // 13 Aug, local
    const byDate = now >= target;
    const persisted = localStorage.getItem('kamya-unlocked') === '1';
    if (byDate) { try { localStorage.setItem('kamya-unlocked', '1'); } catch (e) {} }
    return { unlocked: byDate || persisted, target, now };
  }
  let state = computeUnlock();

  /* ── Elements ─────────────────────────────────────────────── */
  const btn = $('#gateBtn'), btnLabel = $('#gateBtnLabel');
  const modal = $('#gateModal'), modalClose = $('#gateClose');
  const enterBtn = $('#gateEnter');
  const cells = { d: $('#g-d'), h: $('#g-h'), m: $('#g-m'), s: $('#g-s') };

  /* ── Cursor ───────────────────────────────────────────────
     The premium cursor lives in the shared js/cursor.js. ── */

  /* ── Magnetic pull on the important buttons ───────────────── */
  (function magnetic() {
    if (touch) return;
    [btn, enterBtn].filter(Boolean).forEach(elm => {
      elm.addEventListener('mousemove', e => {
        const r = elm.getBoundingClientRect();
        elm.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.35}px,${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
      });
      elm.addEventListener('mouseleave', () => {
        elm.animate([{ transform: elm.style.transform || 'translate(0,0)' }, { transform: 'translate(0,0)' }], { duration: 500, easing: 'cubic-bezier(.22,1,.36,1)' });
        elm.style.transform = 'translate(0,0)';
      });
    });
  })();

  /* ── Starfield + slow rose-gold motes ─────────────────────── */
  (function stars() {
    if (reduced) return;
    const canvas = $('#gateStars'); if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let w, h, dpr, pts = [], motes = [], visible = !document.hidden;
    document.addEventListener('visibilitychange', () => visible = !document.hidden);
    function resize() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = canvas.width = innerWidth * dpr; h = canvas.height = innerHeight * dpr;
      canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px';
      const n = clamp(Math.floor(innerWidth / 7), 80, 200);
      pts = Array.from({ length: n }, () => ({ x: rand(0, w), y: rand(0, h), r: rand(0.4, 1.6) * dpr, tw: rand(0, Math.PI * 2), tws: rand(0.006, 0.028), base: rand(0.15, 0.7), warm: Math.random() > 0.6 }));
      const m = clamp(Math.floor(innerWidth / 120), 5, 14);
      motes = Array.from({ length: m }, () => ({ x: rand(0, w), y: rand(0, h), r: rand(1, 2.4) * dpr, vx: rand(-0.12, 0.12) * dpr, vy: rand(-0.18, -0.04) * dpr, a: rand(0.15, 0.5), tw: rand(0, Math.PI * 2), tws: rand(0.01, 0.03) }));
    }
    resize(); addEventListener('resize', resize); addEventListener('load', resize);
    (function frame() {
      requestAnimationFrame(frame);
      if (!visible) return;
      if (canvas.style.width !== innerWidth + 'px') resize();
      ctx.clearRect(0, 0, w, h);
      pts.forEach(s => { s.tw += s.tws; const a = s.base * (0.35 + 0.65 * Math.abs(Math.sin(s.tw)));
        ctx.fillStyle = s.warm ? `rgba(232,180,184,${a})` : `rgba(250,240,202,${a})`;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); });
      motes.forEach(p => { p.x += p.vx; p.y += p.vy; p.tw += p.tws;
        if (p.y < -10) { p.y = h + 10; p.x = rand(0, w); } if (p.x < -10) p.x = w + 10; else if (p.x > w + 10) p.x = -10;
        const a = p.a * (0.5 + 0.5 * Math.sin(p.tw));
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 6);
        g.addColorStop(0, `rgba(232,180,184,${a})`); g.addColorStop(1, 'rgba(232,180,184,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 6, 0, Math.PI * 2); ctx.fill(); });
    })();
  })();

  /* ── Soft chime (Web Audio, no asset) ─────────────────────── */
  function chime() {
    if (reduced) return;
    try {
      const a = new (window.AudioContext || window.webkitAudioContext)();
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * 0.09;
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
        o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 0.95);
      });
    } catch (e) {}
  }

  /* ── Modal ────────────────────────────────────────────────── */
  let lastFocus = null;
  function openModal() {
    modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false');
    lastFocus = document.activeElement; (state.unlocked ? enterBtn : modalClose).focus();
  }
  function closeModal() { modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); lastFocus && lastFocus.focus(); }

  btn.addEventListener('click', () => { if (state.unlocked) enter(); else openModal(); });
  modalClose.addEventListener('click', closeModal);
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && modal.classList.contains('open')) closeModal(); });
  enterBtn && enterBtn.addEventListener('click', enter);

  /* ── Reflect unlocked state in the UI ─────────────────────── */
  function applyUnlockedUI() {
    btn.classList.add('ready');
    btnLabel.textContent = 'Enter the Surprise';
    btn.setAttribute('aria-label', 'Enter the surprise');
    modal.classList.add('unlocked');
    const dot = btn.querySelector('.dot'); if (dot) dot.style.display = 'none';
  }
  if (state.unlocked) applyUnlockedUI();

  /* ── Countdown ────────────────────────────────────────────── */
  const pad = n => String(n).padStart(2, '0');
  function swap(cell, val) {
    if (!cell || cell.dataset.v === val) return;
    cell.dataset.v = val; cell.textContent = val;
    if (!reduced) cell.animate([{ transform: 'translateY(-16%)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' });
  }
  function tick() {
    state = computeUnlock();
    if (state.unlocked) {
      swap(cells.d, '00'); swap(cells.h, '00'); swap(cells.m, '00'); swap(cells.s, '00');
      if (!btn.classList.contains('ready')) applyUnlockedUI();
      return;
    }
    let diff = Math.max(0, state.target - new Date());
    const d = Math.floor(diff / 86400000); diff -= d * 86400000;
    const h = Math.floor(diff / 3600000); diff -= h * 3600000;
    const m = Math.floor(diff / 60000); diff -= m * 60000;
    const s = Math.floor(diff / 1000);
    swap(cells.d, pad(d)); swap(cells.h, pad(h)); swap(cells.m, pad(m)); swap(cells.s, pad(s));
  }
  tick(); setInterval(tick, 1000);

  /* ── Cinematic light-burst transition → birthday.html ─────── */
  let entering = false;
  function enter() {
    if (entering) return; entering = true;
    chime();
    if (reduced) { location.href = 'birthday.html'; return; }
    const t = $('#gateTransition'), burst = $('.gate-burst'), flash = $('.gate-flash');
    t.classList.add('play');
    t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, fill: 'forwards' });
    const scale = (Math.max(innerWidth, innerHeight) / 10) * 3.4;
    burst.animate([{ transform: 'scale(0)', opacity: 1 }, { transform: `scale(${scale})`, opacity: 0.95 }], { duration: 900, easing: 'cubic-bezier(.7,0,.25,1)', fill: 'forwards' });
    flash.animate([{ opacity: 0 }, { opacity: 0 }, { opacity: 1 }], { duration: 1000, easing: 'ease-in', fill: 'forwards' });
    setTimeout(() => { location.href = 'birthday.html'; }, 1050);
  }

  /* love note (neutral — no spoilers) */
  console.log('%c✦ Kamya', 'color:#E8B4B8;font-size:16px;font-weight:bold');
})();
