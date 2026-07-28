/* ═══════════════════════════════════════════════════════════════
   KAMYA · flow controller — app.js
   intro → verify → profile → (myth | birthday)
   Uses window.Backend (Supabase or dev). No secrets here.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const B = window.Backend;

  const IS_DEV = (() => {
    const h = location.hostname;
    return h === 'localhost' || h === '127.0.0.1' || h === '' || h === '[::1]' || !!(window.KAMYA_CONFIG || {}).DEV_PREVIEW;
  })();

  let currentRole = null;          // authenticated role for this session
  const PRIVATE = new Set(['kamya', 'myth']);

  /* ── screen router ──────────────────────────────────────── */
  const screens = ['intro', 'profile', 'myth', 'birthday'];
  function show(name) {
    screens.forEach(s => $('#screen-' + s)?.classList.toggle('active', s === name));
    window.scrollTo(0, 0);
  }

  /* ═══════ STEP 1 · INTRO ═══════ */
  function buildIntroName() {
    const el = $('.intro-name'); if (!el || el.dataset.built) return;
    el.dataset.built = '1';
    const word = el.textContent.trim(); el.textContent = '';
    [...word].forEach((c, i) => {
      const s = document.createElement('span');
      s.className = 'ch'; s.textContent = c; s.style.animationDelay = (0.15 + i * 0.09) + 's';
      el.appendChild(s);
    });
  }

  /* ═══════ STEP 2 · VERIFY ═══════ */
  const ROLES = [
    { id: 'kamya', label: 'Kamya', ico: '🎀', type: 'code' },
    { id: 'myth', label: 'MYTH', ico: '🖤', type: 'code' },
    { id: 'bhaiya', label: 'Bhaiya', ico: '🧑', type: 'name' },
    { id: 'didi', label: 'Didi', ico: '👑', type: 'didi' },
    { id: 'female_friend', label: 'Female Friend', ico: '🌸', type: 'name' },
    { id: 'male_friend', label: 'Male Friend', ico: '🚫', type: 'blocked' },
    { id: 'unknown', label: 'Unknown', ico: '👤', type: 'unknown' },
  ];
  const modal = $('#verifyModal');
  const vbody = $('#verifyBody');
  let lastFocus = null;

  function openVerify() {
    lastFocus = document.activeElement;
    renderRoleGrid();
    modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(() => $('.role', vbody)?.focus(), 60);
  }
  function closeVerify() {
    modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    lastFocus && lastFocus.focus && lastFocus.focus();
  }
  function renderRoleGrid() {
    vbody.innerHTML =
      `<h2>Who are you to Kamya?</h2><p class="sub">choose how you know her</p>
       <div class="role-grid" role="list">` +
      ROLES.map(r => `<button class="role" role="listitem" data-role="${r.id}"><span class="ico" aria-hidden="true">${r.ico}</span><span>${r.label}</span></button>`).join('') +
      `</div>`;
    $$('.role', vbody).forEach(b => b.addEventListener('click', () => selectRole(b.dataset.role)));
  }

  function backBtn() { return `<button class="btn ghost" data-back type="button">‹ Back</button>`; }
  function wireBack() { const b = $('[data-back]', vbody); if (b) b.addEventListener('click', renderRoleGrid); }

  function selectRole(id) {
    const r = ROLES.find(x => x.id === id);
    if (r.type === 'blocked') return renderBlocked();
    if (r.type === 'unknown') return proceedUnknown();
    if (r.type === 'code') return renderCode(r);
    if (r.type === 'didi') return renderDidi(r);
    return renderName(r);
  }

  // Didi belongs only to Urvashi — a private code, never a name registration.
  function renderDidi() {
    vbody.innerHTML =
      `<h2>Didi 👑</h2><p class="sub">this role belongs only to <b>URVASHI 🎀</b></p>
       <p class="vhint">If you’re Urvashi, enter your private Didi code. This role can’t be claimed by anyone else.</p>
       <div class="field"><label for="dcode">Didi code</label>
         <input class="input" id="dcode" type="password" autocomplete="off" placeholder="••••••••" aria-label="Didi code"></div>
       <p class="verr" id="verr" role="alert"></p>
       <div class="row">${backBtn()}<button class="btn solid" id="dgo" type="button">Verify →</button></div>`;
    wireBack();
    const input = $('#dcode', vbody), go = $('#dgo', vbody), err = $('#verr', vbody);
    input.focus();
    const run = async () => {
      err.textContent = ''; go.disabled = true;
      try { const res = await B.loginDidi(input.value); currentRole = res.role; closeVerify(); enterProfile(); }
      catch (e) { err.textContent = e.message || 'Didi access isn’t available yet.'; go.disabled = false; }
    };
    go.addEventListener('click', run);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
  }

  function renderBlocked() {
    vbody.innerHTML =
      `<div class="blocked"><p>Not available, maa chudao fir aana 🫵🏻🖕🏻</p></div>
       <div class="row">${backBtn()}</div>`;
    wireBack();
  }

  function proceedUnknown() {
    currentRole = 'unknown';            // ephemeral — no session, no directory entry
    closeVerify(); enterProfile();
  }

  function renderCode(r) {
    vbody.innerHTML =
      `<h2>${r.label}</h2><p class="sub">enter your private code</p>
       <div class="field"><label for="vcode">private code</label>
         <input class="input" id="vcode" type="password" autocomplete="off" placeholder="••••••••" aria-label="Private code"></div>
       <p class="verr" id="verr" role="alert"></p>
       <div class="row">${backBtn()}<button class="btn solid" id="vgo" type="button">Verify →</button></div>`;
    wireBack();
    const input = $('#vcode', vbody), go = $('#vgo', vbody), err = $('#verr', vbody);
    input.focus();
    const run = async () => {
      err.textContent = ''; go.disabled = true;
      try {
        const res = await B.verifyPrivateCode(input.value);
        currentRole = res.role;
        closeVerify(); enterProfile();
      } catch (e) { err.textContent = e.message || 'Verification failed.'; go.disabled = false; }
    };
    go.addEventListener('click', run);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
  }

  function renderName(r) {
    vbody.innerHTML =
      `<h2>${r.label}</h2><p class="sub">how should Kamya see you?</p>
       <div class="field"><label for="vname">your name</label>
         <input class="input" id="vname" maxlength="40" autocomplete="off" placeholder="Your name" aria-label="Your name"></div>
       <p class="verr" id="verr" role="alert"></p>
       <p class="vok" id="vok"></p>
       <div class="row"><button class="btn solid" id="vsave" type="button">Save & Continue →</button></div>
       <div class="divider">Already visited?</div>
       <div class="field"><label for="vlogin">enter your name code</label>
         <input class="input" id="vlogin" maxlength="20" autocomplete="off" placeholder="XXXX-XXXX-XXXX" aria-label="Name code"></div>
       <div class="row">${backBtn()}<button class="btn" id="vloginbtn" type="button">Return →</button></div>`;
    wireBack();
    const name = $('#vname', vbody), save = $('#vsave', vbody), err = $('#verr', vbody), ok = $('#vok', vbody);
    const loginI = $('#vlogin', vbody), loginB = $('#vloginbtn', vbody);
    name.focus();

    save.addEventListener('click', async () => {
      err.textContent = ''; ok.textContent = ''; save.disabled = true;
      try {
        const res = await B.registerVisitor(name.value, r.id);
        currentRole = r.id;
        showCode(res.code);
      } catch (e) { err.textContent = e.message; save.disabled = false; }
    });
    name.addEventListener('keydown', e => { if (e.key === 'Enter') save.click(); });

    const doLogin = async () => {
      err.textContent = ''; loginB.disabled = true;
      try {
        const res = await B.loginByCode(loginI.value);
        currentRole = res.visitor.role;
        closeVerify(); enterProfile();
      } catch (e) { err.textContent = e.message; loginB.disabled = false; }
    };
    loginB.addEventListener('click', doLogin);
    loginI.addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });
  }

  function showCode(code) {
    vbody.innerHTML =
      `<h2>Welcome ✨</h2><p class="sub">this is your name code — keep it safe</p>
       <div class="code-box">
         <div class="code" id="thecode">${esc(code)}</div>
         <p class="note">Use this code next time under “Already visited?” to return without making a duplicate.</p>
       </div>
       <div class="row"><button class="btn" id="copycode" type="button">Copy code</button>
         <button class="btn solid" id="codego" type="button">Continue →</button></div>`;
    $('#copycode', vbody).addEventListener('click', async (e) => {
      try { await navigator.clipboard.writeText(code); e.target.textContent = 'Copied ✓'; }
      catch { const r = document.createRange(); r.selectNode($('#thecode', vbody)); getSelection().removeAllRanges(); getSelection().addRange(r); e.target.textContent = 'Select & copy'; }
    });
    $('#codego', vbody).addEventListener('click', () => { closeVerify(); enterProfile(); });
  }

  /* ═══════ STEP 3 · PROFILE ═══════ */
  async function enterProfile() {
    await B.syncStatus();                       // server is the source of truth for age/unlock
    // refresh authenticated role from server (never trust local alone for MYTH)
    if (currentRole !== 'unknown') {
      const verified = await B.verifiedRole();
      if (verified) currentRole = verified;
    }
    renderWho();
    renderAge();
    renderMythButton();
    await renderDirectory();
    startCountdown();
    location.hash = '#profile';
    show('profile');
  }

  function renderWho() {
    const who = $('#who');
    const name = B.cachedName();
    const label = currentRole === 'unknown' ? 'a curious visitor'
      : currentRole === 'kamya' ? 'Kamya 🎀'
        : currentRole === 'myth' ? 'MYTH 🖤'
          : (name ? esc(name) : currentRole);
    who.innerHTML = `you are <b>${label}</b>`;
  }

  function renderAge() {
    const age = B.isBirthdayOrAfter() ? 15 : 14;
    $$('[data-age]').forEach(el => el.textContent = age);
  }

  function renderMythButton() {
    $('#mythWrap').classList.toggle('hide', !PRIVATE.has(currentRole));
  }

  async function renderDirectory() {
    try {
      const d = await B.directory();
      fillList('#bhaiyaList', d.bhaiyas);
      fillList('#femaleList', d.females);
    } catch (e) { /* leave empty states */ }
  }
  function fillList(sel, names) {
    const box = $(sel);
    if (!names || !names.length) { box.innerHTML = `<p class="dir-empty">No names here yet ✨</p>`; return; }
    box.innerHTML = `<div class="dir-list">` + names.map(n =>
      `<div class="dir-item"><span class="av">${esc((n || '?').trim().charAt(0).toUpperCase())}</span><span>${esc(n)}</span></div>`
    ).join('') + `</div>`;
  }

  /* ═══════ COUNTDOWN + BIRTHDAY UNLOCK (public + admin preview) ═══════ */
  let cdTimer = null;
  const pad = n => String(n).padStart(2, '0');
  function fmtDur(ms) { const s = Math.max(0, Math.floor(ms / 1000)); const m = Math.floor(s / 60); if (m >= 60) { const h = Math.floor(m / 60); return h + 'h ' + (m % 60) + 'm'; } return m + 'm ' + pad(s % 60) + 's'; }

  function updatePreviewBadge(st) {
    const badge = $('#previewBadge'); if (!badge) return;
    const on = !!st.previewUnlocked && !st.publicUnlocked; // never after real public unlock
    badge.classList.toggle('hide', !on);
    if (on) {
      const exp = $('#previewExpiry');
      if (exp) exp.textContent = st.previewExpiresAt ? ('expires in ' + fmtDur(new Date(st.previewExpiresAt) - Date.now())) : 'until you stop it';
    }
  }
  function updateWishFormState(st) {
    const submit = $('#wishForm button[type=submit]'); if (!submit) return;
    if (st.publicUnlocked) { submit.disabled = false; submit.textContent = 'Send my wish 🎀'; }
    else if (st.previewUnlocked && st.allowTestWishes) { submit.disabled = false; submit.textContent = 'Send test wish 🧪'; }
    else { submit.disabled = true; submit.textContent = 'Wish submission opens on 13 August'; }
  }

  function startCountdown() {
    if (cdTimer) clearInterval(cdTimer);
    const target = new Date(B.birthdayISO).getTime();
    const cells = { d: $('#cd-d'), h: $('#cd-h'), m: $('#cd-m'), s: $('#cd-s') };
    const btn = $('#bdayBtn');
    let sinceSync = 0;
    const tick = async () => {
      if (++sinceSync >= 20) { sinceSync = 0; await B.syncStatus(); } // re-sync ~every 20s: expiry / stop / real unlock
      const st = B.status() || {};
      const pub = !!st.publicUnlocked, prev = !!st.previewUnlocked && !pub;
      updatePreviewBadge(st); updateWishFormState(st);

      if (pub || prev) {
        Object.values(cells).forEach(c => c && (c.textContent = '00'));
        btn.disabled = false; btn.classList.add('solid');
        btn.textContent = pub ? "It's her birthday 🥳🥳" : 'Preview her birthday 🎂';
        return;
      }
      let diff = Math.max(0, target - Date.now());
      const d = Math.floor(diff / 864e5); diff -= d * 864e5;
      const h = Math.floor(diff / 36e5); diff -= h * 36e5;
      const m = Math.floor(diff / 6e4); diff -= m * 6e4;
      const s = Math.floor(diff / 1e3);
      cells.d && (cells.d.textContent = pad(d)); cells.h && (cells.h.textContent = pad(h));
      cells.m && (cells.m.textContent = pad(m)); cells.s && (cells.s.textContent = pad(s));
      btn.textContent = 'Locked 🔒'; btn.disabled = true; btn.classList.remove('solid');
      // preview expired while viewing the birthday screen → bounce back to profile
      if ($('#screen-birthday').classList.contains('active')) { location.hash = '#profile'; show('profile'); }
    };
    tick(); cdTimer = setInterval(tick, 1000);
  }

  /* ═══════ MYTH GATEWAY (guarded) ═══════ */
  async function openMyth() {
    const verified = await B.verifiedRole();
    if (!verified || !PRIVATE.has(verified)) { location.hash = '#profile'; show('profile'); return; }
    location.hash = '#myth'; show('myth');
  }

  /* ═══════ BIRTHDAY (guarded — server-authoritative) ═══════ */
  let journeyInit = false;
  async function openBirthday() {
    await B.syncStatus(); // confirm with the server before opening
    if (!B.isUnlocked()) { location.hash = '#profile'; show('profile'); return; }
    location.hash = '#birthday'; show('birthday');
    initBirthdayJourney();
    updateWishFormState(B.status() || {});
    loadGallery(); renderWishes(); burstConfetti();
  }

  function initBirthdayJourney() {
    if (journeyInit) return; journeyInit = true;
    const journey = $('#bjJourney');
    // reveals: enable only when JS is present; content stays visible if this never runs
    if (journey && !matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
      journey.classList.add('js-reveals');
      const io = new IntersectionObserver((entries) => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
      $$('.bj-reveal', journey).forEach(el => io.observe(el));
    }
    wireCake(); wireBalloons(); wireWishCounter(); wireGalleryLightbox(); wireEnding(); initMusic();
  }

  /* ── protected gallery ── */
  const gallery = { photos: [], idx: 0 };
  async function loadGallery() {
    const box = $('#bdayGallery'), state = $('#galleryState');
    try {
      const res = await fetch('/api/birthday/photos', { credentials: 'include', headers: { 'Accept': 'application/json' } });
      if (!res.ok) { box.innerHTML = `<p class="dir-empty">Her photos unlock with the birthday ✨</p>`; return; }
      const data = await res.json();
      gallery.photos = data.photos || [];
      if (!gallery.photos.length) { box.innerHTML = `<p class="dir-empty">No photos yet ✨</p>`; return; }
      box.innerHTML = '';
      gallery.photos.forEach((p, i) => {
        const fig = document.createElement('figure'); fig.className = 'bj-poph'; fig.setAttribute('role', 'listitem'); fig.tabIndex = 0;
        fig.setAttribute('aria-label', 'Open photo: ' + (p.alt || 'Kamya'));
        const img = document.createElement('img'); img.src = p.url; img.alt = p.alt || 'Kamya'; img.loading = i === 0 ? 'eager' : 'lazy'; img.decoding = 'async';
        fig.appendChild(img);
        if (p.caption) { const cap = document.createElement('figcaption'); cap.textContent = p.caption; fig.appendChild(cap); }
        fig.addEventListener('click', () => openLightbox(i));
        fig.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLightbox(i); } });
        box.appendChild(fig);
      });
    } catch { box.innerHTML = `<p class="dir-empty">Couldn’t load photos.</p>`; }
  }

  function wireGalleryLightbox() {
    const lb = $('#bjLightbox'), img = $('#bjLbImg');
    if (!lb) return;
    const close = () => { lb.classList.remove('open'); lb.setAttribute('aria-hidden', 'true'); };
    window.__bjOpenLb = (i) => {
      gallery.idx = (i + gallery.photos.length) % gallery.photos.length;
      const p = gallery.photos[gallery.idx]; img.src = p.url; img.alt = p.alt || 'Kamya';
      lb.classList.add('open'); lb.setAttribute('aria-hidden', 'false'); $('#bjLbClose').focus();
    };
    $('#bjLbClose').addEventListener('click', close);
    $('#bjLbPrev').addEventListener('click', () => window.__bjOpenLb(gallery.idx - 1));
    $('#bjLbNext').addEventListener('click', () => window.__bjOpenLb(gallery.idx + 1));
    lb.addEventListener('click', e => { if (e.target === lb) close(); });
    addEventListener('keydown', e => { if (!lb.classList.contains('open')) return; if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') window.__bjOpenLb(gallery.idx + 1); else if (e.key === 'ArrowLeft') window.__bjOpenLb(gallery.idx - 1); });
    let sx = 0; lb.addEventListener('touchstart', e => sx = e.touches[0].clientX, { passive: true });
    lb.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) window.__bjOpenLb(gallery.idx + (dx < 0 ? 1 : -1)); });
  }
  function openLightbox(i) { if (window.__bjOpenLb) window.__bjOpenLb(i); }

  /* ── interactive cake ── */
  function wireCake() {
    const cake = $('#bdayCake'), msg = $('#cakeMsg'), reset = $('#cakeResetBtn');
    if (!cake) return;
    cake.classList.add('lit');
    const wish = $('#cakeWishBtn'), blow = $('#cakeBlowBtn');
    wish && wish.addEventListener('click', () => { msg.textContent = 'Close your eyes and make a wish… 🌟'; });
    const doBlow = () => {
      $$('.candle', cake).forEach(c => c.classList.add('out')); cake.classList.remove('lit');
      msg.textContent = 'Your wish is on its way ✨';
      burstConfetti(); setTimeout(burstConfetti, 500);
      reset && reset.classList.remove('hide');
      if (window.SFX && SFX.chime) SFX.chime();
    };
    blow && blow.addEventListener('click', doBlow);
    reset && reset.addEventListener('click', () => { $$('.candle', cake).forEach(c => c.classList.remove('out')); cake.classList.add('lit'); msg.textContent = ''; reset.classList.add('hide'); });
  }

  /* ── balloons with hidden notes ── */
  function wireBalloons() {
    const wrap = $('#bjBalloons'), note = $('#bjNote'); if (!wrap || wrap.childElementCount) return;
    const notes = ['You deserve a beautiful year ahead.', 'Keep being wonderfully weird.', 'More smiles, fewer worries.', 'Your dreams are valid.', 'Stay kind, stay messy, stay you.', 'May this year bring you beautiful surprises.', 'Keep shining, hehe..! 🌸✨'];
    const cols = ['#E8B4B8', '#D88398', '#caa6d6', '#f0c8a0'];
    notes.forEach((n, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'bj-balloon'; b.setAttribute('aria-label', 'Pop a balloon for a little note');
      const bod = document.createElement('span'); bod.className = 'bod'; bod.style.background = 'radial-gradient(circle at 35% 30%, #fff6, ' + cols[i % cols.length] + ')';
      b.appendChild(bod);
      b.addEventListener('click', () => { b.classList.add('popped'); note.textContent = n; });
      wrap.appendChild(b);
    });
  }

  /* ── wish char counter ── */
  function wireWishCounter() {
    const msg = $('#wishMsg'), count = $('#wishCount'); if (!msg || !count) return;
    const upd = () => { count.textContent = msg.value.length + '/280'; };
    msg.addEventListener('input', upd); upd();
  }

  /* ── ending buttons ── */
  function wireEnding() {
    const again = $('#celebrateAgain'), back = $('#backToAbout');
    again && again.addEventListener('click', () => { $('#screen-birthday').scrollIntoView({ behavior: 'smooth' }); window.scrollTo({ top: 0, behavior: 'smooth' }); burstConfetti(); });
    back && back.addEventListener('click', () => { location.hash = '#profile'; show('profile'); });
  }

  /* ── optional music (hidden unless a file loads) ── */
  function initMusic() {
    if ($('#bjMusic')) return;
    const a = new Audio('assets/music/birthday.mp3'); a.loop = true; a.volume = 0.4;
    a.addEventListener('canplaythrough', () => {
      const btn = document.createElement('button'); btn.id = 'bjMusic'; btn.className = 'bj-music'; btn.type = 'button'; btn.textContent = '♪'; btn.setAttribute('aria-label', 'Play music');
      let on = sessionStorage.getItem('kamya_music') === '1';
      const sync = () => { btn.textContent = on ? '♪' : '♪̶'; btn.setAttribute('aria-pressed', on ? 'true' : 'false'); };
      btn.addEventListener('click', () => { on = !on; sessionStorage.setItem('kamya_music', on ? '1' : '0'); on ? a.play().catch(() => {}) : a.pause(); sync(); });
      document.body.appendChild(btn); sync();
    }, { once: true });
    a.addEventListener('error', () => {}, { once: true }); // no file → control never appears
  }

  async function renderWishes() {
    const box = $('#wishList');
    try {
      const { wishes } = await B.wishes();
      if (!wishes.length) { box.innerHTML = `<p class="dir-empty">Be the first to wish her ✨</p>`; return; }
      box.innerHTML = wishes.map(w =>
        `<div class="wish glass"><span class="wt">${relTime(w.createdAt || Date.parse(w.created_at))}</span>
         <div class="wn">${esc(w.name || w.display_name)}</div>
         <div class="wm">${esc(w.message)}</div></div>`
      ).join('');
    } catch (e) { box.innerHTML = `<p class="dir-empty">Couldn’t load wishes.</p>`; }
  }
  function relTime(ts) {
    if (!ts) return 'just now';
    const s = Math.floor((Date.now() - ts) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    return Math.floor(s / 86400) + 'd ago';
  }

  function wireWishForm() {
    const form = $('#wishForm'), nm = $('#wishName'), msg = $('#wishMsg'), fb = $('#wishFeedback'), hp = $('#wishHp');
    if (!form) return;
    form.addEventListener('submit', async e => {
      e.preventDefault(); fb.className = 'verr'; fb.textContent = '';
      const name = nm.value.trim(), message = msg.value.trim();
      if (name.length < 2) { fb.textContent = 'Please enter your name (2–40 characters).'; nm.focus(); return; }
      if (message.length < 3) { fb.textContent = 'Your wish is a little short (3–280 characters).'; msg.focus(); return; }
      const btn = $('button[type=submit]', form); btn.disabled = true;
      const prev = btn.textContent; btn.textContent = 'Sending…';
      try {
        await B.submitWish({ name, message, website: hp ? hp.value : '' }); // website = honeypot
        fb.className = 'vok'; fb.textContent = 'Sent with love 💌';
        nm.value = ''; msg.value = ''; renderWishes();
      } catch (err) { fb.className = 'verr'; fb.textContent = err.message || 'Could not send. Try again.'; }
      finally { btn.disabled = false; btn.textContent = prev; }
    });
  }

  /* ── tiny confetti (dark rose-gold) ── */
  function burstConfetti() {
    const cvs = $('#bdayFx'); if (!cvs || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = cvs.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2);
    const W = cvs.width = innerWidth * dpr, H = cvs.height = innerHeight * dpr;
    cvs.style.width = innerWidth + 'px'; cvs.style.height = innerHeight + 'px';
    const cols = ['#E8B4B8', '#D88398', '#FAF0CA', '#fff', '#caa6d6'];
    const P = Array.from({ length: 160 }, () => ({
      x: Math.random() * W, y: -Math.random() * H * 0.3, r: (Math.random() * 4 + 2) * dpr,
      vx: (Math.random() - 0.5) * 2 * dpr, vy: (Math.random() * 3 + 2) * dpr, life: Math.random() * 0.6 + 0.7,
      col: cols[(Math.random() * cols.length) | 0], rot: Math.random() * 6, rs: (Math.random() - 0.5) * 0.3,
    }));
    let run = true;
    (function loop() {
      if (!run) return; ctx.clearRect(0, 0, W, H); let alive = 0;
      P.forEach(p => { if (p.life <= 0) return; alive++; p.vy += 0.04 * dpr; p.x += p.vx; p.y += p.vy; p.life -= 0.006; p.rot += p.rs;
        ctx.save(); ctx.globalAlpha = Math.max(0, p.life); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col;
        ctx.fillRect(-p.r, -p.r * .5, p.r * 2, p.r); ctx.restore(); });
      if (alive) requestAnimationFrame(loop); else { run = false; ctx.clearRect(0, 0, W, H); }
    })();
    setTimeout(() => { run = false; ctx.clearRect(0, 0, W, H); }, 6000);
  }

  /* ═══════ MODAL a11y (focus trap + esc) ═══════ */
  function wireModal() {
    $('#verifyClose').addEventListener('click', closeVerify);
    modal.addEventListener('click', e => { if (e.target === modal) closeVerify(); });
    document.addEventListener('keydown', e => {
      if (!modal.classList.contains('open')) return;
      if (e.key === 'Escape') return closeVerify();
      if (e.key === 'Tab') {
        const f = $$('button, input, [href], [tabindex]:not([tabindex="-1"])', modal).filter(el => !el.disabled && el.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* ═══════ DEV PREVIEW ═══════ */
  function wireDev() {
    if (!IS_DEV) return;
    $('#devBadge').classList.remove('hide');
    const panel = $('#devPanel');
    $('#devBadge').addEventListener('click', () => panel.classList.toggle('open'));
    $('#devPanel').addEventListener('click', async e => {
      const act = e.target.dataset.dev; if (!act) return;
      if (act === 'public') { B.logout(); localStorage.removeItem('kamya_dev_unlock'); currentRole = null; location.hash = ''; show('intro'); buildIntroName(); }
      else if (act === 'kamya' || act === 'myth') { try { await B.verifyPrivateCode(act); currentRole = act; enterProfile(); } catch (err) { alert(err.message); } }
      else if (act === 'visitor') { proceedUnknown(); }
      else if (act === 'unlock') { const on = localStorage.getItem('kamya_dev_unlock') === '1'; on ? localStorage.removeItem('kamya_dev_unlock') : localStorage.setItem('kamya_dev_unlock', '1'); e.target.textContent = on ? 'Birthday: LOCKED' : 'Birthday: UNLOCKED'; startCountdown(); }
      else if (act === 'reset') { B.logout(); localStorage.removeItem('kamya_dev_unlock'); localStorage.removeItem('kamya_dev_visitors'); localStorage.removeItem('kamya_dev_wishes'); location.reload(); }
    });
    const ub = $('[data-dev="unlock"]'); if (ub) ub.textContent = localStorage.getItem('kamya_dev_unlock') === '1' ? 'Birthday: UNLOCKED' : 'Birthday: LOCKED';
  }

  /* ═══════ INIT ═══════ */
  async function init() {
    $('#introNext').addEventListener('click', openVerify);
    $('#mythBtn').addEventListener('click', openMyth);
    $('#bdayBtn').addEventListener('click', openBirthday);
    $('#mythBack')?.addEventListener('click', () => { location.hash = '#profile'; show('profile'); });
    $('#logoutLink')?.addEventListener('click', () => { B.logout(); currentRole = null; location.hash = ''; show('intro'); buildIntroName(); });
    wireModal(); wireWishForm(); wireDev();
    // profile image fallback (replaces the CSP-blocked inline onerror)
    const pfp = $('#pfpImg');
    if (pfp) pfp.addEventListener('error', () => { const w = pfp.closest('.pfp'); if (w) w.style.background = 'linear-gradient(135deg,#2a1e2c,#3a2740)'; });

    // hash guard for direct URL access
    window.addEventListener('hashchange', () => {
      const h = location.hash;
      if (h === '#myth') openMyth();
      else if (h === '#birthday') openBirthday();
      else if (h === '#profile' && currentRole) show('profile');
    });

    // Never deep-link into a guarded screen on a fresh load — routing is
    // button-driven and re-checked. Clear any guarded hash first.
    if (location.hash === '#myth' || location.hash === '#birthday') {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; }
    }

    // returning verified user → straight to profile (don't re-ask)
    let role = null;
    try { role = await B.verifiedRole(); } catch (e) {}
    if (role) { currentRole = role; enterProfile(); }
    else { show('intro'); buildIntroName(); }
  }

  // start after the smart loader reveals (kamya:ready), with a fallback
  if (window.__kamyaReady) init();
  else {
    let started = false; const go = () => { if (!started) { started = true; init(); } };
    addEventListener('kamya:ready', go, { once: true });
    addEventListener('load', () => setTimeout(go, 400)); // fallback if loader didn't fire
  }
})();

/* ── star-lit background (self-contained, pauses when hidden) ── */
(function stars() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cvs = document.getElementById('stars'); if (!cvs) return;
  const ctx = cvs.getContext('2d'); let w, h, dpr, pts = [], vis = !document.hidden;
  document.addEventListener('visibilitychange', () => { vis = !document.hidden; });
  const R = (a, b) => a + Math.random() * (b - a);
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = cvs.width = innerWidth * dpr; h = cvs.height = innerHeight * dpr;
    cvs.style.width = innerWidth + 'px'; cvs.style.height = innerHeight + 'px';
    const n = Math.min(180, Math.max(70, Math.floor(innerWidth / 9)));
    pts = Array.from({ length: n }, () => ({ x: R(0, w), y: R(0, h), r: R(.4, 1.5) * dpr, t: R(0, 6.28), s: R(.006, .03), b: R(.15, .7), g: Math.random() > .8 }));
  }
  resize(); addEventListener('resize', resize); addEventListener('load', resize);
  (function loop() {
    requestAnimationFrame(loop);
    if (!vis) return;
    if (cvs.style.width !== innerWidth + 'px') resize();
    ctx.clearRect(0, 0, w, h);
    for (const p of pts) { p.t += p.s; const a = p.b * (.4 + .6 * Math.abs(Math.sin(p.t)));
      ctx.fillStyle = p.g ? `rgba(232,180,184,${a})` : `rgba(255,255,255,${a})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill(); }
  })();
})();
