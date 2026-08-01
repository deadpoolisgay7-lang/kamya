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

  /* ── admin-editable public content (profile image/bio, hero title, featured wish) ──
     Fetched from the public settings endpoint; everything falls back to the static
     HTML defaults, so the page is fully correct even if this never loads. */
  const API_BASE = String((window.KAMYA_CONFIG || {}).API_BASE || '/api').replace(/\/$/, '');
  let PUBLIC = {};
  async function applyPublicSettings() {
    try { const r = await fetch(API_BASE + '/public-settings', { credentials: 'include', headers: { Accept: 'application/json' } }); if (r.ok) PUBLIC = (await r.json()) || {}; } catch (e) {}
    const pfp = $('#pfpImg'); if (pfp && PUBLIC.profile_image) pfp.src = PUBLIC.profile_image;
    applyBio(); renderFeatured(); applyHeroTitle();
  }
  function applyBio() {
    const bio = (PUBLIC.profile_bio || '').trim(); if (!bio) return; // keep the default bio otherwise
    const box = $('.profile-say'); if (!box) return;
    const age = B.isBirthdayOrAfter() ? 15 : 14;
    const lines = bio.replace(/\{age\}/g, age).split(/\n+/).map(s => s.trim()).filter(Boolean);
    box.innerHTML = lines.map((l, i) => i === 0 ? `<p class="big">${esc(l)}</p>` : `<p>${esc(l)}</p>`).join('');
  }

  /* ── screen router ──────────────────────────────────────── */
  const screens = ['intro', 'profile', 'myth', 'birthday', 'realm'];
  function show(name) {
    screens.forEach(s => $('#screen-' + s)?.classList.toggle('active', s === name));
    // pause audio whose screen we're leaving (playlist lives in 'realm', ambient in 'birthday')
    if (name !== 'realm') AudioBus.pause(music.audio);
    if (name !== 'birthday') AudioBus.pause(ambientAudio);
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

  /* ═══════ PHASE 2 · PRIVATE LOVE REALM (Kamya / MYTH only) ═══════ */
  const REALM_CARDS = [
    { id: 'our-space', ico: '🏡', title: 'Our Space', body: 'The little world that belongs to just the two of us. This chapter is being written… 💫' },
    { id: 'moments', ico: '📸', title: 'Moments', body: 'Frames worth keeping — the ordinary days that quietly meant everything. Coming soon. ✨' },
    { id: 'how-we-met', ico: '✨', title: 'How We Met', body: 'Where it all began, told slowly, the way it deserves to be. Being written… 🌙' },
    { id: 'vows', ico: '💍', title: 'Vows & Words', body: 'Promises said out loud, and the words I keep meaning to tell you. Coming soon. 🎀' },
    { id: 'musics', ico: '🎵', title: 'Musics', body: 'Our little soundtrack — the songs that always find their way back to you. Coming soon. 🎶' },
  ];

  // Server-verified access gate for every private route (refresh/direct-link safe).
  async function ensureMyth() {
    const verified = await B.verifiedRole();
    if (!verified || !PRIVATE.has(verified)) { location.replace('#profile'); if (currentRole) show('profile'); return null; }
    return verified;
  }

  async function openMyth() {
    if (!(await ensureMyth())) return;
    if (location.hash !== '#myth') location.hash = '#myth';
    show('myth');
    startRealmCountdown();
  }

  // Love Realm birthday countdown — reuses server time + admin-preview via Backend.
  let lrTimer = null;
  function startRealmCountdown() {
    if (lrTimer) clearInterval(lrTimer);
    const cells = { d: $('#lr-d'), h: $('#lr-h'), m: $('#lr-m'), s: $('#lr-s') };
    const btn = $('#lrFinalBtn');
    const target = new Date(B.birthdayISO).getTime();
    let sinceSync = 0;
    const tick = async () => {
      if (++sinceSync >= 20) { sinceSync = 0; await B.syncStatus(); } // stay in sync with the server / preview
      if (B.isUnlocked()) {
        Object.values(cells).forEach(c => c && (c.textContent = '00'));
        btn && btn.classList.remove('hide');            // auto-enable the final birthday page
        return;
      }
      btn && btn.classList.add('hide');
      let diff = Math.max(0, target - Date.now());
      const d = Math.floor(diff / 864e5); diff -= d * 864e5;
      const h = Math.floor(diff / 36e5); diff -= h * 36e5;
      const m = Math.floor(diff / 6e4); diff -= m * 6e4;
      cells.d && (cells.d.textContent = pad(d)); cells.h && (cells.h.textContent = pad(h));
      cells.m && (cells.m.textContent = pad(m)); cells.s && (cells.s.textContent = pad(Math.floor(diff / 1e3)));
    };
    tick(); lrTimer = setInterval(tick, 1000);
  }

  // Grid (Page 2) + per-card detail + the rich "Our Space" page.
  const OS_DEFAULT_TARGET = '2033-08-13T00:00:00+05:30'; // ~7 years out; admin-editable
  async function openRealm(card) {
    if (!(await ensureMyth())) return;
    show('realm');
    const grid = $('#realmGrid'), detail = $('#realmDetail'), os = $('#realmOurspace'), mm = $('#realmMoments'), hw = $('#realmHowwemet'), vw = $('#realmVows'), ms = $('#realmMusics');
    [grid, detail, os, mm, hw, vw, ms].forEach(v => v && v.classList.add('hide'));
    if (card !== 'our-space' && osTimer) { clearInterval(osTimer); osTimer = null; }
    if (card !== 'musics') AudioBus.pause(music.audio); // leaving the Musics view stops the player

    if (card === 'our-space') { os && os.classList.remove('hide'); loadOurSpace(); return; }
    if (card === 'moments') { mm && mm.classList.remove('hide'); loadMoments(); return; }
    if (card === 'how-we-met') { hw && hw.classList.remove('hide'); loadHowWeMet(); return; }
    if (card === 'vows') { vw && vw.classList.remove('hide'); loadVows(); return; }
    if (card === 'musics') { ms && ms.classList.remove('hide'); loadMusics(); return; }

    const item = card && REALM_CARDS.find(c => c.id === card);
    if (item) {
      detail.classList.remove('hide');
      $('#detailIco').textContent = item.ico;
      $('#detailCrumb').textContent = item.title;
      $('#detailTitle').textContent = item.title;
      $('#detailBody').textContent = item.body; // textContent → no XSS
      const idx = REALM_CARDS.indexOf(item);
      $('#detailPrev').onclick = () => { location.hash = '#realm/' + REALM_CARDS[(idx - 1 + REALM_CARDS.length) % REALM_CARDS.length].id; };
      $('#detailNext').onclick = () => { location.hash = '#realm/' + REALM_CARDS[(idx + 1) % REALM_CARDS.length].id; };
    } else {
      grid.classList.remove('hide');
    }
  }

  // Safe rich text: escape everything, then blank lines → paragraphs, single newline → <br>.
  function renderRich(el, text, placeholder) {
    if (!el) return;
    const t = String(text || '').trim();
    if (!t) { el.innerHTML = `<p class="os-empty">${esc(placeholder || 'Being written with love… ✍️🎀')}</p>`; return; }
    el.innerHTML = t.split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
  }

  async function loadOurSpace() {
    startOsCountdown(OS_DEFAULT_TARGET); // start immediately; refined once content arrives
    let d = null;
    try {
      const r = await fetch(API_BASE + '/private-space', { credentials: 'include', headers: { Accept: 'application/json' } });
      if (r.ok) d = await r.json();
    } catch (e) {}
    d = d || {};
    renderRich($('#osDeclaration'), d.declaration);      // empty → graceful placeholder
    renderRich($('#osPossessiveness'), d.possessiveness);
    renderRich($('#osInsecurities'), d.insecurities);
    if (d.targetDate && !isNaN(Date.parse(d.targetDate))) startOsCountdown(d.targetDate);
  }

  let osTimer = null;
  function startOsCountdown(targetIso) {
    if (osTimer) clearInterval(osTimer);
    const target = new Date(targetIso || OS_DEFAULT_TARGET).getTime();
    const cells = { y: $('#os-y'), d: $('#os-d'), h: $('#os-h'), m: $('#os-m'), s: $('#os-s') };
    const YEARMS = 365.25 * 864e5;
    const tick = () => {
      let diff = Math.max(0, target - Date.now());
      const y = Math.floor(diff / YEARMS); diff -= y * YEARMS;
      const d = Math.floor(diff / 864e5); diff -= d * 864e5;
      const h = Math.floor(diff / 36e5); diff -= h * 36e5;
      const m = Math.floor(diff / 6e4); diff -= m * 6e4;
      cells.y && (cells.y.textContent = y);
      cells.d && (cells.d.textContent = pad(d)); cells.h && (cells.h.textContent = pad(h));
      cells.m && (cells.m.textContent = pad(m)); cells.s && (cells.s.textContent = pad(Math.floor(diff / 1e3)));
    };
    tick(); osTimer = setInterval(tick, 1000);
  }

  /* ── Moments gallery (private, MYTH-only) ── */
  const moments = { photos: [], idx: 0 };
  async function loadMoments() {
    const box = $('#momentsGrid'); if (!box) return;
    let photos = [];
    try {
      const r = await fetch(API_BASE + '/private-photos', { credentials: 'include', headers: { Accept: 'application/json' } });
      if (r.ok) photos = (await r.json()).photos || [];
    } catch (e) {}
    moments.photos = photos;
    if (!photos.length) { box.innerHTML = `<p class="dir-empty">Your moments will appear here soon ✨</p>`; return; }
    box.innerHTML = '';
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    photos.forEach((p, i) => {
      const card = document.createElement('figure');
      card.className = 'mm-card'; card.setAttribute('role', 'listitem'); card.tabIndex = 0;
      card.setAttribute('aria-label', 'Open photo: ' + (p.alt || 'a moment'));
      const img = document.createElement('img');
      img.src = p.url; img.alt = p.alt || 'A glimpse of Kamya'; img.loading = i === 0 ? 'eager' : 'lazy'; img.decoding = 'async';
      card.appendChild(img);
      if (p.note) { const cap = document.createElement('figcaption'); cap.className = 'mm-cap'; cap.textContent = p.note; card.appendChild(cap); }
      card.addEventListener('click', () => openMoment(i));
      card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMoment(i); } });
      if (fine && !matchMedia('(prefers-reduced-motion: reduce)').matches) tiltCard(card);
      box.appendChild(card);
    });
    wireMomentsModal();
  }
  function tiltCard(card) {
    let raf = null;
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { card.style.transform = `perspective(700px) rotateY(${px * 7}deg) rotateX(${-py * 7}deg) translateY(-4px)`; });
    });
    card.addEventListener('pointerleave', () => { if (raf) cancelAnimationFrame(raf); card.style.transform = ''; });
  }
  let mmWired = false;
  function wireMomentsModal() {
    if (mmWired) return; mmWired = true;
    const lb = $('#momentsLb'), img = $('#mmLbImg'), note = $('#mmLbNote'); if (!lb) return;
    const close = () => { lb.classList.remove('open'); lb.setAttribute('aria-hidden', 'true'); };
    window.__mmOpen = (i) => {
      if (!moments.photos.length) return;
      moments.idx = (i + moments.photos.length) % moments.photos.length;
      const p = moments.photos[moments.idx];
      img.src = p.url; img.alt = p.alt || 'A glimpse of Kamya'; note.textContent = p.note || '';
      lb.classList.add('open'); lb.setAttribute('aria-hidden', 'false'); $('#mmLbClose').focus();
    };
    $('#mmLbClose').addEventListener('click', close);
    $('#mmLbPrev').addEventListener('click', () => window.__mmOpen(moments.idx - 1));
    $('#mmLbNext').addEventListener('click', () => window.__mmOpen(moments.idx + 1));
    lb.addEventListener('click', e => { if (e.target === lb) close(); });
    addEventListener('keydown', e => { if (!lb.classList.contains('open')) return; if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') window.__mmOpen(moments.idx + 1); else if (e.key === 'ArrowLeft') window.__mmOpen(moments.idx - 1); });
    let sx = 0; lb.addEventListener('touchstart', e => sx = e.touches[0].clientX, { passive: true });
    lb.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) window.__mmOpen(moments.idx + (dx < 0 ? 1 : -1)); });
  }
  function openMoment(i) { if (window.__mmOpen) window.__mmOpen(i); }

  /* ── Vows & Words (private, MYTH-only) ── */
  const VW_CATS = ['Irreplaceability', 'Devotion & Belonging', 'Eternal Presence', 'Destiny'];
  async function loadVows() {
    let entries = [], shayaris = [];
    try {
      const r = await fetch(API_BASE + '/private-vows', { credentials: 'include', headers: { Accept: 'application/json' } });
      if (r.ok) { const d = await r.json(); entries = d.entries || []; shayaris = d.shayaris || []; }
    } catch (e) {}

    const ebox = $('#vwEntries'); ebox.innerHTML = '';
    if (!entries.length) ebox.innerHTML = '<p class="dir-empty">Coming soon…</p>';
    entries.forEach(e => {
      const art = document.createElement('article'); art.className = 'vw-entry glass';
      const h = document.createElement('h3'); h.className = 'vw-eh'; h.textContent = e.title || ''; art.appendChild(h);
      if (e.formula) { const f = document.createElement('div'); f.className = 'vw-formula'; f.textContent = e.formula; art.appendChild(f); }
      const d = document.createElement('div'); d.className = 'vw-desc'; renderRich(d, e.description, 'Content coming soon…'); art.appendChild(d);
      ebox.appendChild(art);
    });

    const sbox = $('#vwShayaris'); sbox.innerHTML = '';
    const byCat = {}; shayaris.forEach(s => { (byCat[s.category] = byCat[s.category] || []).push(s); });
    const order = VW_CATS.concat(Object.keys(byCat).filter(c => !VW_CATS.includes(c)));
    let any = false;
    order.forEach(cat => {
      const list = byCat[cat]; if (!list || !list.length) return; any = true;
      const grp = document.createElement('div'); grp.className = 'vw-catgrp';
      const cl = document.createElement('p'); cl.className = 'vw-cat'; cl.textContent = cat; grp.appendChild(cl);
      list.forEach(s => {
        const card = document.createElement('div'); card.className = 'vw-shayari glass';
        const t = document.createElement('div'); t.className = 'vw-sh-text'; renderRich(t, s.text, '…'); card.appendChild(t);
        if (s.meaning) { const m = document.createElement('p'); m.className = 'vw-sh-mean'; m.textContent = '— ' + s.meaning; card.appendChild(m); }
        grp.appendChild(card);
      });
      sbox.appendChild(grp);
    });
    if (!any) sbox.innerHTML = '<p class="dir-empty">Shayaris coming soon…</p>';
  }

  /* ── single-source audio coordination ──
     Every website-controlled clip (the Musics player + the birthday ambient loop)
     registers here. When one starts, all others pause — so only ONE source can
     ever play at a time. Never starts playback on its own (no autoplay). */
  const AudioBus = (() => {
    const els = new Set();
    const register = (el) => {
      if (!el || els.has(el)) return el;
      els.add(el);
      el.addEventListener('play', () => els.forEach(o => { if (o !== el && !o.paused) { try { o.pause(); } catch (e) {} } }));
      return el;
    };
    const pause = (el) => { if (el) { try { el.pause(); } catch (e) {} } };
    const pauseAll = () => els.forEach(o => { try { o.pause(); } catch (e) {} });
    return { register, pause, pauseAll };
  })();
  let ambientAudio = null; // the birthday ambient loop (set once in initMusic)

  /* ── Musics (private player, MYTH-only) ── */
  const music = { songs: [], idx: -1, audio: null };
  let musicLoaded = false;
  const fmtT = s => { s = Math.floor(s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  async function loadMusics() {
    if (musicLoaded) return; // keep playback + selection across navigation
    const list = $('#msList'), player = $('#msPlayer');
    let songs = [];
    try { const r = await fetch(API_BASE + '/private-songs', { credentials: 'include', headers: { Accept: 'application/json' } }); if (r.ok) songs = (await r.json()).songs || []; } catch (e) {}
    music.songs = songs;
    if (!songs.length) { list.innerHTML = `<p class="dir-empty">No songs yet — Myth will add them soon 🎶</p>`; player.hidden = true; return; }
    player.hidden = false;
    list.innerHTML = '';
    songs.forEach((s, i) => {
      const row = document.createElement('button'); row.type = 'button'; row.className = 'ms-row'; row.setAttribute('role', 'listitem'); row.dataset.i = i;
      row.innerHTML = `<span class="ms-idx">${i + 1}</span><span class="ms-rt"><span class="t"></span><span class="a"></span></span><span class="ms-eq" aria-hidden="true"></span>`;
      row.querySelector('.t').textContent = s.title; row.querySelector('.a').textContent = s.artist || '';
      row.addEventListener('click', () => selectSong(i, true));
      list.appendChild(row);
    });
    setupAudio();
    let start = parseInt(sessionStorage.getItem('kamya_song') || '0', 10);
    if (isNaN(start) || start < 0 || start >= songs.length) start = 0;
    selectSong(start, false); // restore selection — NO autoplay
    musicLoaded = true;
  }
  function setupAudio() {
    if (music.audio) return;
    const a = $('#msAudio'); music.audio = a;
    AudioBus.register(a); // starting a song pauses the birthday ambient loop
    a.volume = (parseInt($('#msVol').value, 10) || 80) / 100;
    a.addEventListener('timeupdate', () => { const d = a.duration || 0; $('#msCur').textContent = fmtT(a.currentTime); if (d) $('#msSeek').value = Math.round((a.currentTime / d) * 1000); });
    a.addEventListener('loadedmetadata', () => { $('#msDur').textContent = fmtT(a.duration || 0); });
    a.addEventListener('ended', () => nextSong());
    a.addEventListener('play', () => { $('#msPlay').textContent = '⏸'; $('#msPlay').setAttribute('aria-label', 'Pause'); });
    a.addEventListener('pause', () => { $('#msPlay').textContent = '▶'; $('#msPlay').setAttribute('aria-label', 'Play'); });
    a.addEventListener('error', () => { if (a.src) $('#msErr').textContent = 'Couldn’t play this track (missing or unsupported).'; });
    $('#msPlay').onclick = () => { if (!music.songs.length) return; a.paused ? a.play().catch(() => {}) : a.pause(); };
    $('#msPrev').onclick = () => prevSong();
    $('#msNext').onclick = () => nextSong();
    $('#msSeek').oninput = () => { const d = a.duration || 0; if (d) a.currentTime = (+$('#msSeek').value / 1000) * d; };
    $('#msVol').oninput = () => { a.volume = (+$('#msVol').value) / 100; };
  }
  function selectSong(i, autoplay) {
    const a = music.audio; if (!a || !music.songs[i]) return;
    music.idx = i; sessionStorage.setItem('kamya_song', String(i));
    const s = music.songs[i]; $('#msErr').textContent = '';
    a.src = s.audioUrl; a.load();
    $('#msSong').textContent = s.title; $('#msArtist').textContent = s.artist || ''; $('#msNote').textContent = s.note || '';
    const cover = $('#msCover'); cover.innerHTML = '';
    if (s.coverUrl) { const img = document.createElement('img'); img.src = s.coverUrl; img.alt = ''; img.loading = 'lazy'; cover.appendChild(img); }
    else { const sp = document.createElement('span'); sp.setAttribute('aria-hidden', 'true'); sp.textContent = '🎵'; cover.appendChild(sp); }
    $$('#msList .ms-row').forEach((r, ri) => { r.classList.toggle('active', ri === i); r.querySelector('.ms-eq').textContent = ri === i ? '♪' : ''; });
    $('#msCur').textContent = '0:00'; $('#msDur').textContent = '0:00'; $('#msSeek').value = 0;
    if (autoplay) a.play().catch(() => { $('#msErr').textContent = 'Tap play to start.'; });
  }
  function nextSong() { if (music.songs.length) selectSong((music.idx + 1) % music.songs.length, true); }
  function prevSong() { if (music.songs.length) selectSong((music.idx - 1 + music.songs.length) % music.songs.length, true); }

  /* ── How We Met (private storybook, MYTH-only) ── */
  async function loadHowWeMet() {
    const tl = $('#hwTimeline');
    let hw = {};
    try {
      const r = await fetch(API_BASE + '/private-space', { credentials: 'include', headers: { Accept: 'application/json' } });
      if (r.ok) { const d = await r.json(); hw = d.howwemet || {}; }
    } catch (e) {}
    const set = (idT, idB, ch) => {
      const tEl = $(idT); if (tEl && ch && ch.title) tEl.textContent = ch.title; // textContent → no XSS
      renderRich($(idB), ch && ch.body, 'Content coming soon…');
    };
    set('#hwCh1Title', '#hwCh1Body', hw.ch1);
    set('#hwCh2Title', '#hwCh2Body', hw.ch2);
    set('#hwCh3Title', '#hwCh3Body', hw.ch3);
    // scrolling transitions between chapters (content stays visible if JS fails)
    if (tl && !matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
      tl.classList.add('js-hw');
      const io = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
      $$('.hw-chapter', tl).forEach(el => io.observe(el));
    }
  }

  /* ═══════ BIRTHDAY (guarded — server-authoritative) ═══════ */
  // Phase 1 hides the cake / letter / gallery / balloons (kept in the DOM + code for Phase 2).
  const PHASE2 = false;
  let journeyInit = false;
  async function openBirthday() {
    await B.syncStatus(); // confirm with the server before opening
    if (!B.isUnlocked()) { location.hash = '#profile'; show('profile'); return; }
    location.hash = '#birthday'; show('birthday');
    initBirthdayJourney();
    initFinalBirthday(); // Phase 2 · fetch gated content, apply title/message/effects, wire interactions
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
    wireWishCounter(); wireEnding(); initMusic();
  }

  /* ═══════ FINAL BIRTHDAY PAGE (Phase 2) ═══════
     Content comes from the gated /api/birthday-content route (never leaks before
     unlock). Sections/effects are toggled by admin; the celebration fires only
     after the enabled interactions are completed. */
  let finalWired = false, celebrated = false, finalLoading = false;
  async function initFinalBirthday() {
    if (finalLoading) return; // openBirthday can re-enter via its own hashchange — don't double-fetch
    finalLoading = true;
    try { await applyFinalBirthday(); } finally { finalLoading = false; }
  }
  async function applyFinalBirthday() {
    let data = {};
    try {
      const r = await fetch(API_BASE + '/birthday-content', { credentials: 'include', headers: { Accept: 'application/json' } });
      if (r.ok) data = await r.json();
    } catch (e) {}
    const fx = data.fx || {};
    const on = (k) => fx[k] !== false; // missing/true → enabled

    const titleEl = $('#bjHeroTitle');
    if (titleEl && data.title) titleEl.textContent = data.title;      // textContent → no XSS
    renderRich($('#bjMessageBody'), data.message, 'A little message is on its way… 🎀'); // escapes + keeps paragraphs

    const vis = (sel, show) => { const el = $(sel); if (el) el.hidden = !show; };
    vis('.bj-message', true);
    vis('.bj-cakewrap', on('cake'));
    vis('.bj-moments', on('balloons'));
    // the final page intentionally never shows these Phase-1 sections
    ['.bj-intro', '.bj-letter', '.bj-gallery', '.bj-reasons', '.bj-wishform', '.bj-wall'].forEach(s => vis(s, false));

    if (finalWired) return; finalWired = true;

    const need = { cake: on('cake'), balloons: on('balloons') };
    const done = { cake: !need.cake, balloons: !need.balloons };
    const check = () => { if (done.cake && done.balloons && (need.cake || need.balloons)) finalCelebrate(on('confetti')); };

    if (on('cake')) wireCake({ candles: on('candles'), confetti: on('confetti'), onBlow: () => { done.cake = true; check(); } });
    if (on('balloons')) wireBalloons({ onAllPopped: () => { done.balloons = true; check(); } });

    const back = $('#bjBackRealm');
    if (back) back.addEventListener('click', () => { location.hash = '#myth'; });
  }

  function finalCelebrate(withConfetti) {
    const wrap = $('.bj-celebrate-wrap'), banner = $('#bjCelebrate');
    if (wrap) wrap.hidden = false;
    if (banner) { requestAnimationFrame(() => banner.classList.add('in')); try { banner.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} }
    if (celebrated) return; celebrated = true;
    if (withConfetti !== false) { burstConfetti(); setTimeout(burstConfetti, 550); setTimeout(burstConfetti, 1100); }
  }

  function applyHeroTitle() {
    const el = $('#bjHeroTitle'); const t = (PUBLIC.birthday_hero_title || '').trim();
    if (el && t) el.textContent = t;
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
  function wireCake(opts) {
    opts = opts || {};
    const cake = $('#bdayCake'), msg = $('#cakeMsg'), reset = $('#cakeResetBtn'), hint = $('#cakeHint');
    if (!cake) return;
    cake.classList.add('lit');
    const candles = $$('.candle', cake);
    const useCandles = opts.candles !== false;
    if (!useCandles) { candles.forEach(c => { c.style.display = 'none'; }); if (hint) hint.style.display = 'none'; }
    let fired = false;
    const allOut = () => candles.length > 0 && candles.every(c => c.classList.contains('out'));
    const finish = () => {
      if (fired) return; fired = true;
      cake.classList.remove('lit');
      if (msg) msg.textContent = 'Your wish is on its way ✨';
      reset && reset.classList.remove('hide');
      if (window.SFX && SFX.chime) SFX.chime();
      if (opts.confetti !== false) burstConfetti(); // small interim reward; big burst is the celebration
      if (typeof opts.onBlow === 'function') opts.onBlow();
    };
    // tap individual candles to blow them out one by one
    if (useCandles) candles.forEach(c => c.addEventListener('click', () => {
      if (c.classList.contains('out')) return;
      c.classList.add('out');
      if (allOut()) finish(); else if (msg) msg.textContent = 'Pfff… keep going 🕯️';
    }));
    const wish = $('#cakeWishBtn'), blow = $('#cakeBlowBtn');
    wish && wish.addEventListener('click', () => { if (msg) msg.textContent = 'Close your eyes and make a wish… 🌟'; });
    blow && blow.addEventListener('click', () => { candles.forEach(c => c.classList.add('out')); finish(); });
    reset && reset.addEventListener('click', () => {
      fired = false; candles.forEach(c => c.classList.remove('out')); cake.classList.add('lit');
      if (msg) msg.textContent = ''; reset.classList.add('hide');
    });
  }

  /* ── balloons with hidden notes ── */
  function wireBalloons(opts) {
    opts = opts || {};
    const wrap = $('#bjBalloons'), note = $('#bjNote'); if (!wrap || wrap.childElementCount) return;
    const notes = ['You deserve a beautiful year ahead.', 'Keep being wonderfully weird.', 'More smiles, fewer worries.', 'Your dreams are valid.', 'Stay kind, stay messy, stay you.', 'May this year bring you beautiful surprises.', 'Keep shining, hehe..! 🌸✨'];
    const cols = ['#E8B4B8', '#D88398', '#caa6d6', '#f0c8a0'];
    let popped = 0;
    notes.forEach((n, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'bj-balloon'; b.setAttribute('aria-label', 'Pop a balloon for a little note');
      const bod = document.createElement('span'); bod.className = 'bod'; bod.style.background = 'radial-gradient(circle at 35% 30%, #fff6, ' + cols[i % cols.length] + ')';
      b.appendChild(bod);
      b.addEventListener('click', () => {
        if (b.classList.contains('popped')) return;
        b.classList.add('popped'); note.textContent = n; popped++;
        if (popped >= notes.length && typeof opts.onAllPopped === 'function') opts.onAllPopped();
      });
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
    ambientAudio = a; AudioBus.register(a); // starting ambient pauses the playlist, and vice-versa
    a.addEventListener('canplaythrough', () => {
      const btn = document.createElement('button'); btn.id = 'bjMusic'; btn.className = 'bj-music'; btn.type = 'button'; btn.textContent = '♪'; btn.setAttribute('aria-label', 'Play music');
      let on = sessionStorage.getItem('kamya_music') === '1';
      const sync = () => { btn.textContent = on ? '♪' : '♪̶'; btn.setAttribute('aria-pressed', on ? 'true' : 'false'); };
      // reflect external pauses (e.g. a playlist song took over, or a route change)
      a.addEventListener('pause', () => { if (on) { on = false; sessionStorage.setItem('kamya_music', '0'); sync(); } });
      btn.addEventListener('click', () => { on = !on; sessionStorage.setItem('kamya_music', on ? '1' : '0'); on ? a.play().catch(() => {}) : a.pause(); sync(); });
      document.body.appendChild(btn); sync();
    }, { once: true });
    a.addEventListener('error', () => {}, { once: true }); // no file → control never appears
  }

  // permanently featured first wish — from admin settings, never a public wish row
  function renderFeatured() {
    const box = $('#wishFeatured'); if (!box) return;
    const text = (PUBLIC.featured_wish_text || 'Happy Birthday, Kamya 🎀');
    const by = (PUBLIC.featured_wish_author || 'Myth');
    box.innerHTML = `<div class="wish-featured"><span class="wf-badge">✦ pinned ✦</span>` +
      `<p class="wf-text">${esc(text)}</p><p class="wf-by">— By ${esc(by)}</p></div>`;
  }
  async function renderWishes() {
    renderFeatured(); // pinned card always shows, above the rest
    const box = $('#wishList'); if (!box) return;
    try {
      const { wishes } = await B.wishes();
      if (!wishes.length) { box.innerHTML = `<p class="dir-empty">No wishes yet… yours could be the first ✨</p>`; return; }
      box.innerHTML = wishes.map(w =>                    // clean simple layout: text — By Name
        `<div class="wish-simple"><p class="ws-text">${esc(w.message)}</p>` +
        `<p class="ws-by">— By ${esc(w.name || w.display_name)}</p></div>`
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
    // Phase 2 · Love Realm navigation
    $('#realmNext')?.addEventListener('click', () => { location.hash = '#realm'; });
    $('#realmHome')?.addEventListener('click', () => { location.hash = '#myth'; });
    $('#detailBack')?.addEventListener('click', () => { location.hash = '#realm'; });
    $('#osHome')?.addEventListener('click', () => { location.hash = '#myth'; });
    $('#osBack')?.addEventListener('click', () => { location.hash = '#myth'; });
    $('#osNext')?.addEventListener('click', () => { location.hash = '#realm/moments'; });
    $('#mmHome')?.addEventListener('click', () => { location.hash = '#myth'; });
    $('#mmBack')?.addEventListener('click', () => { location.hash = '#myth'; });
    $('#mmNext')?.addEventListener('click', () => { location.hash = '#realm/how-we-met'; });
    $('#hwHome')?.addEventListener('click', () => { location.hash = '#myth'; });
    $('#hwBack')?.addEventListener('click', () => { location.hash = '#myth'; });
    $('#hwNext')?.addEventListener('click', () => { location.hash = '#realm/vows'; });
    $('#vwHome')?.addEventListener('click', () => { location.hash = '#myth'; });
    $('#vwBack')?.addEventListener('click', () => { location.hash = '#myth'; });
    $('#vwNext')?.addEventListener('click', () => { location.hash = '#realm/musics'; });
    $('#msHome')?.addEventListener('click', () => { location.hash = '#myth'; });
    $('#msBack')?.addEventListener('click', () => { location.hash = '#myth'; });
    $('#lrFinalBtn')?.addEventListener('click', openBirthday);
    $$('.realm-card').forEach(c => c.addEventListener('click', () => { location.hash = '#realm/' + c.dataset.card; }));
    wireModal(); wireWishForm(); wireDev();
    applyPublicSettings(); // admin-editable content (fire-and-forget; defaults already correct)
    // profile image fallback (replaces the CSP-blocked inline onerror)
    const pfp = $('#pfpImg');
    if (pfp) pfp.addEventListener('error', () => { const w = pfp.closest('.pfp'); if (w) w.style.background = 'linear-gradient(135deg,#2a1e2c,#3a2740)'; });

    // hash router (Back button / direct links). Every private route re-verifies server-side.
    window.addEventListener('hashchange', () => {
      const h = location.hash;
      if (h === '#myth') openMyth();
      else if (h === '#realm') openRealm();
      else if (h.startsWith('#realm/')) openRealm(h.slice(7));
      else if (h === '#birthday') openBirthday();
      else if (h === '#profile' && currentRole) show('profile');
    });

    const hash = location.hash;
    // returning verified user → straight to profile (don't re-ask), then honour a deep-link
    let role = null;
    try { role = await B.verifiedRole(); } catch (e) {}
    if (role) {
      currentRole = role;
      await enterProfile();                              // sets up the profile in the background
      if (hash === '#myth' && PRIVATE.has(role)) openMyth();
      else if ((hash === '#realm' || hash.startsWith('#realm/')) && PRIVATE.has(role)) openRealm(hash.startsWith('#realm/') ? hash.slice(7) : undefined);
      else if (hash === '#birthday') openBirthday();     // openBirthday re-checks the unlock
    } else {
      // not authenticated → never land on a guarded screen
      if (hash) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; } }
      show('intro'); buildIntroName();
    }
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
