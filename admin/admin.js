/* Kamya · Admin app. Calls same-origin /api/admin/* with cookies + CSRF.
   No secrets, no service-role key here. All user content is escaped. */
(function () {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const API = '/api/admin';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const fmt = t => { try { return new Date(t).toLocaleString(); } catch { return ''; } };
  let CSRF = null;

  async function api(path, { method = 'GET', body } = {}) {
    const headers = {};
    if (body) headers['Content-Type'] = 'application/json';
    if (method !== 'GET' && CSRF) headers['x-csrf-token'] = CSRF;
    const res = await fetch(API + path, { method, credentials: 'include', headers, body: body ? JSON.stringify(body) : undefined });
    let data = {}; try { data = await res.json(); } catch {}
    if (res.status === 401) { showLogin(); throw new Error('Session expired.'); }
    if (!res.ok) throw new Error(data.error || 'Request failed.');
    return data;
  }

  /* toasts + confirm */
  function toast(msg, kind) { const t = document.createElement('div'); t.className = 'toast ' + (kind || ''); t.textContent = msg; $('#toasts').appendChild(t); setTimeout(() => t.remove(), 3200); }
  function confirmAsk(title, bodyText) {
    return new Promise(resolve => {
      const m = $('#confirm'); $('#confirmTitle').textContent = title; $('#confirmBody').textContent = bodyText || '';
      m.classList.remove('hide');
      const done = v => { m.classList.add('hide'); $('#confirmYes').onclick = null; $('#confirmNo').onclick = null; resolve(v); };
      $('#confirmYes').onclick = () => done(true); $('#confirmNo').onclick = () => done(false);
    });
  }

  /* auth */
  function showLogin() { $('#app').classList.add('hide'); $('#login').classList.remove('hide'); CSRF = null; }
  function showApp() { $('#login').classList.add('hide'); $('#app').classList.remove('hide'); }

  $('#pwToggle').addEventListener('click', () => { const p = $('#ap'); p.type = p.type === 'password' ? 'text' : 'password'; });
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault(); const err = $('#loginErr'); err.textContent = ''; const btn = $('#loginBtn'); btn.disabled = true; btn.textContent = 'Signing in…';
    try { await api('/login', { method: 'POST', body: { username: $('#au').value, password: $('#ap').value } }); await boot(); }
    catch (e2) { err.textContent = e2.message || 'Invalid login.'; }
    finally { btn.disabled = false; btn.textContent = 'Sign in'; }
  });
  $('#logoutBtn').addEventListener('click', async () => { try { await api('/logout', { method: 'POST' }); } catch {} showLogin(); });

  /* nav / drawer */
  $('#nav').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (!b) return; $$('#nav button').forEach(x => x.classList.remove('active')); b.classList.add('active'); $('#sidebar').classList.remove('open'); render(b.dataset.tab); });
  $('#drawerToggle').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  /* tabs */
  const content = () => $('#content');
  async function render(tab) {
    content().innerHTML = '<div class="skeleton"></div>';
    try {
      if (tab === 'dashboard') return renderDashboard();
      if (tab === 'visitors') return renderVisitors();
      if (tab === 'wishes') return renderWishes();
      if (tab === 'birthday') return renderBirthday();
      if (tab === 'sessions') return renderSessions();
      if (tab === 'settings') return renderSettings();
      if (tab === 'access') return renderAccess();
      if (tab === 'security') return renderSecurity();
      if (tab === 'audit') return renderAudit();
    } catch (e) { content().innerHTML = `<h2 class="page-h">Error</h2><p class="muted">${esc(e.message)}</p><button class="btn" onclick="location.reload()">Retry</button>`; }
  }

  async function renderDashboard() {
    const d = await api('/dashboard');
    const c = d.counts;
    const card = (n, l) => `<div class="stat"><div class="n">${esc(n)}</div><div class="l">${esc(l)}</div></div>`;
    const list = (title, rows) => `<h3 class="page-h" style="font-size:1.1rem;margin:1.4rem 0 .6rem">${title}</h3>` + (rows.length ? rows : `<p class="empty">Nothing yet</p>`);
    content().innerHTML =
      `<h2 class="page-h">Dashboard</h2>
       <div class="cards">
        ${card(c.visitors, 'Visitors')}${card(c.bhaiyas, 'Bhaiyas')}${card(c.females, 'Female Friends')}
        ${card(c.approved, 'Approved')}${card(c.blocked, 'Blocked')}
        ${card(c.wishes, 'Wishes')}${card(c.visible, 'Visible')}${card(c.hidden, 'Hidden')}
        ${card(c.kamyaSessions, 'Kamya sessions')}${card(c.mythSessions, 'MYTH sessions')}${card(c.didiSessions, 'Didi sessions')}
        ${card(c.failedPrivate24h, 'Failed code (24h)')}
       </div>
       <div class="cards">
        ${card(d.birthday.unlocked ? 'YES' : 'NO', 'Birthday unlocked')}
        ${card(d.mode, 'Mode')}${card(d.didiConfigured ? 'Set' : 'Unset', 'Didi code')}
        <div class="stat"><div class="n" style="font-size:.9rem">${esc(fmt(d.serverTime))}</div><div class="l">Server time</div></div>
       </div>
       ${list('Recent visitors', d.recent.visitors.map(v => `<div class="stat" style="margin-bottom:.4rem"><b>${esc(v.display_name)}</b> · ${esc(v.role)} <span class="muted">— ${esc(fmt(v.created_at))}</span></div>`).join(''))}
       ${list('Recent wishes', d.recent.wishes.map(w => `<div class="stat" style="margin-bottom:.4rem"><b>${esc(w.name)}</b>: ${esc(w.message)}</div>`).join(''))}`;
  }

  async function renderVisitors() {
    let page = 0, search = '', role = '', status = '';
    async function load() {
      const d = await api(`/visitors?search=${encodeURIComponent(search)}&role=${role}&status=${status}&page=${page}`);
      const rows = d.rows.map(v => `<tr>
        <td>${esc(v.display_name)}</td><td>${esc(v.role)}</td>
        <td>${v.is_approved ? '<span class="tag ok">approved</span>' : '<span class="tag no">pending</span>'} ${v.is_blocked ? '<span class="tag no">blocked</span>' : ''}</td>
        <td class="muted">${esc(fmt(v.created_at))}</td><td class="muted">${esc(v.last_seen_at ? fmt(v.last_seen_at) : '—')}</td>
        <td class="actions">
          <button class="btn sm" data-a="approve" data-id="${v.id}">Approve</button>
          <button class="btn sm" data-a="${v.is_blocked ? 'unblock' : 'block'}" data-id="${v.id}">${v.is_blocked ? 'Unblock' : 'Block'}</button>
          <button class="btn sm" data-a="revoke" data-id="${v.id}">Revoke</button>
          <button class="btn sm danger" data-a="delete" data-id="${v.id}">Delete</button>
        </td></tr>`).join('');
      content().innerHTML =
        `<h2 class="page-h">Visitors</h2>
         <div class="toolbar">
           <input class="in" id="vs" placeholder="Search name…" value="${esc(search)}">
           <select class="in" id="vr"><option value="">All roles</option><option value="bhaiya">Bhaiya</option><option value="female_friend">Female Friend</option><option value="didi">Didi</option></select>
           <select class="in" id="vst"><option value="">Any status</option><option value="approved">Approved</option><option value="pending">Pending</option><option value="blocked">Blocked</option></select>
         </div>
         <div class="tbl-wrap"><table><thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Created</th><th>Last seen</th><th>Actions</th></tr></thead>
           <tbody>${rows || `<tr><td colspan="6" class="empty">No visitors ✨</td></tr>`}</tbody></table></div>
         <div class="pager"><button class="btn sm" id="prev" ${page ? '' : 'disabled'}>‹ Prev</button><span class="muted">Page ${page + 1} · ${d.total} total</span><button class="btn sm" id="next" ${(page + 1) * d.pageSize < d.total ? '' : 'disabled'}>Next ›</button></div>`;
      $('#vs').oninput = e => { search = e.target.value; page = 0; clearTimeout(load._t); load._t = setTimeout(load, 300); };
      $('#vr').onchange = e => { role = e.target.value; page = 0; load(); };
      $('#vst').onchange = e => { status = e.target.value; page = 0; load(); };
      $('#prev').onclick = () => { if (page) { page--; load(); } };
      $('#next').onclick = () => { page++; load(); };
      $$('#content .actions button').forEach(b => b.onclick = async () => {
        const a = b.dataset.a, id = b.dataset.id;
        if (['block', 'delete', 'revoke'].includes(a) && !(await confirmAsk('Confirm ' + a, 'This affects the visitor and their sessions.'))) return;
        try { await api('/visitors', { method: 'POST', body: { action: a, id } }); toast('Done ✓', 'ok'); load(); } catch (e) { toast(e.message, 'bad'); }
      });
    }
    load();
  }

  async function renderWishes() {
    let page = 0, search = '', status = '';
    async function load() {
      const d = await api(`/wishes?search=${encodeURIComponent(search)}&status=${status}&page=${page}`);
      const rows = d.rows.map(w => `<tr>
        <td><input type="checkbox" class="wchk" value="${w.id}"></td>
        <td>${esc(w.name)}</td><td>${esc(w.message)}</td>
        <td>${w.is_hidden ? '<span class="tag no">hidden</span>' : '<span class="tag ok">visible</span>'}${w.is_deleted ? ' <span class="tag no">deleted</span>' : ''}</td>
        <td class="muted">${esc(fmt(w.created_at))}</td>
        <td class="actions">
          <button class="btn sm" data-a="approve" data-id="${w.id}">Approve</button>
          <button class="btn sm" data-a="${w.is_hidden ? 'unhide' : 'hide'}" data-id="${w.id}">${w.is_hidden ? 'Unhide' : 'Hide'}</button>
          <button class="btn sm danger" data-a="delete" data-id="${w.id}">Delete</button>
        </td></tr>`).join('');
      content().innerHTML =
        `<h2 class="page-h">Wishes</h2>
         <div class="toolbar">
           <input class="in" id="ws" placeholder="Search name…" value="${esc(search)}">
           <select class="in" id="wst"><option value="">Any</option><option value="approved">Approved</option><option value="hidden">Hidden</option><option value="pending">Pending</option><option value="deleted">Deleted</option></select>
           <button class="btn sm" data-bulk="approve">Approve selected</button>
           <button class="btn sm" data-bulk="hide">Hide selected</button>
           <button class="btn sm danger" data-bulk="delete">Delete selected</button>
         </div>
         <div class="tbl-wrap"><table><thead><tr><th></th><th>Name</th><th>Message</th><th>Status</th><th>Time</th><th>Actions</th></tr></thead>
           <tbody>${rows || `<tr><td colspan="6" class="empty">No wishes ✨</td></tr>`}</tbody></table></div>
         <div class="pager"><button class="btn sm" id="prev" ${page ? '' : 'disabled'}>‹ Prev</button><span class="muted">Page ${page + 1} · ${d.total} total</span><button class="btn sm" id="next" ${(page + 1) * d.pageSize < d.total ? '' : 'disabled'}>Next ›</button></div>`;
      $('#ws').oninput = e => { search = e.target.value; page = 0; clearTimeout(load._t); load._t = setTimeout(load, 300); };
      $('#wst').onchange = e => { status = e.target.value; page = 0; load(); };
      $('#prev').onclick = () => { if (page) { page--; load(); } };
      $('#next').onclick = () => { page++; load(); };
      const act = async (action, ids) => { if (action === 'delete' && !(await confirmAsk('Delete wishes', 'Selected wishes will be removed from public view.'))) return; try { await api('/wishes', { method: 'POST', body: { action, ids } }); toast('Done ✓', 'ok'); load(); } catch (e) { toast(e.message, 'bad'); } };
      $$('#content .actions button').forEach(b => b.onclick = () => act(b.dataset.a, [b.dataset.id]));
      $$('#content [data-bulk]').forEach(b => b.onclick = () => { const ids = $$('.wchk:checked').map(c => c.value); if (!ids.length) return toast('Select some wishes first', 'bad'); act(b.dataset.bulk, ids); });
    }
    load();
  }

  async function renderBirthday() {
    const [st, prev] = await Promise.all([
      fetch('/api/birthday-status').then(r => r.json()).catch(() => ({})),
      api('/birthday-preview/status').catch(() => ({ active: false })),
    ]);
    const active = !!prev.active;
    const expTxt = active ? (prev.expiresAt ? new Date(prev.expiresAt).toLocaleString() : 'until you stop it') : '—';
    content().innerHTML =
      `<h2 class="page-h">Birthday Preview</h2>
       <div class="cards">
         <div class="stat"><div class="n">${st.publicUnlocked ? 'OPEN' : 'LOCKED'}</div><div class="l">Public (real)</div></div>
         <div class="stat"><div class="n">${active ? 'ON' : 'OFF'}</div><div class="l">Your preview</div></div>
         <div class="stat"><div class="n" style="font-size:.9rem">${esc(expTxt)}</div><div class="l">Preview expires</div></div>
         <div class="stat"><div class="n" style="font-size:.85rem">${esc(st.unlockAt ? new Date(st.unlockAt).toLocaleString() : '')}</div><div class="l">Real unlock</div></div>
       </div>
       <p class="muted">Preview lets only you (this admin browser) see the birthday experience early via a secure server-side cookie session. Public visitors stay locked. The real public unlock is server-time only and can't be bypassed.</p>
       <div class="form-grid" style="margin-top:1.2rem">
         <div><label>Duration</label>
           <select class="in" id="pvDur"><option value="10">10 minutes</option><option value="30" selected>30 minutes</option><option value="60">1 hour</option><option value="0">Until I stop it</option></select></div>
         <div><label>Scope</label>
           <select class="in" id="pvScope"><option value="admin" selected>Current admin session only</option><option value="kamya">Kamya session</option><option value="myth">MYTH session</option></select></div>
         <label class="switch"><input type="checkbox" id="pvTest" ${prev.allowTestWishes ? 'checked' : ''}> Allow test wishes during preview (marked is_test, hidden from public)</label>
         <div class="drow" style="display:flex;gap:.6rem;flex-wrap:wrap">
           <button class="btn solid" id="pvStart">${active ? 'Restart preview' : 'Start preview'}</button>
           <button class="btn" id="pvStop" ${active ? '' : 'disabled'}>Stop preview</button>
           <a class="btn" id="pvOpen" href="/#birthday" target="_blank" rel="noopener">Open birthday preview ↗</a>
           <button class="btn danger" id="pvClear">Delete all test wishes</button>
         </div>
       </div>
       <h3 class="page-h" style="font-size:1.15rem;margin:1.6rem 0 .6rem">Birthday photos</h3>
       <p class="muted">Order, enable/disable, and check upload status. Photos are served only through the gated route — URLs/tokens are never shown here.</p>
       <div id="pvPhotos" style="margin-top:.8rem"><div class="skeleton" style="height:120px"></div></div>`;
    loadPvPhotos();
    $('#pvStart').onclick = async () => {
      try {
        await api('/birthday-preview/start', { method: 'POST', body: { durationMinutes: Number($('#pvDur').value) || null, scope: $('#pvScope').value, allowTestWishes: $('#pvTest').checked } });
        toast('Preview started ✓ — open it in a new tab', 'ok'); renderBirthday();
      } catch (e) { toast(e.message, 'bad'); }
    };
    $('#pvStop').onclick = async () => {
      if (!(await confirmAsk('Stop preview', 'The birthday experience will lock again immediately.'))) return;
      try { await api('/birthday-preview/stop', { method: 'POST' }); toast('Preview stopped ✓', 'ok'); renderBirthday(); } catch (e) { toast(e.message, 'bad'); }
    };
    $('#pvClear').onclick = async () => {
      if (!(await confirmAsk('Delete all test wishes', 'Every wish submitted during preview (is_test) is permanently removed.'))) return;
      try { await api('/birthday-preview/clear-test', { method: 'POST' }); toast('Test wishes cleared ✓', 'ok'); } catch (e) { toast(e.message, 'bad'); }
    };
  }

  async function loadPvPhotos() {
    const box = document.getElementById('pvPhotos'); if (!box) return;
    let d; try { d = await api('/birthday-photos'); } catch (e) { box.innerHTML = `<p class="muted">${esc(e.message)}</p>`; return; }
    const rows = d.photos || [];
    box.innerHTML =
      `<p class="muted" style="margin-bottom:.6rem">Storage: <b>${esc(d.bucket)}</b> — ${rows.filter(p => p.present).length}/${rows.length} present</p>
       <div class="tbl-wrap"><table><thead><tr><th>#</th><th>Photo</th><th>Alt</th><th>Status</th><th>Actions</th></tr></thead><tbody>` +
      rows.map((p, i) => `<tr>
        <td>${p.order}</td><td>${esc(p.storage_path)}</td><td>${esc(p.alt || '')}</td>
        <td>${p.enabled ? '<span class="tag ok">on</span>' : '<span class="tag no">off</span>'} ${p.present ? '<span class="tag ok">uploaded</span>' : '<span class="tag no">missing</span>'}</td>
        <td class="actions">
          <button class="btn sm" data-move="up" data-i="${i}" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button class="btn sm" data-move="down" data-i="${i}" ${i === rows.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="btn sm" data-toggle="${p.id}" data-on="${p.enabled ? '0' : '1'}">${p.enabled ? 'Disable' : 'Enable'}</button>
        </td></tr>`).join('') + `</tbody></table></div>`;
    const ids = rows.map(p => p.id);
    $$('#pvPhotos [data-toggle]').forEach(b => b.onclick = async () => {
      try { await api('/birthday-photos/toggle', { method: 'POST', body: { id: b.dataset.toggle, enabled: b.dataset.on === '1' } }); toast('Updated ✓', 'ok'); loadPvPhotos(); } catch (e) { toast(e.message, 'bad'); }
    });
    $$('#pvPhotos [data-move]').forEach(b => b.onclick = async () => {
      const i = +b.dataset.i, j = b.dataset.move === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= ids.length) return;
      const order = ids.slice(); const t = order[i]; order[i] = order[j]; order[j] = t;
      try { await api('/birthday-photos/reorder', { method: 'POST', body: { order } }); toast('Reordered ✓', 'ok'); loadPvPhotos(); } catch (e) { toast(e.message, 'bad'); }
    });
  }

  async function renderSessions() {
    const d = await api('/sessions');
    const rows = d.rows.map(s => `<tr><td>${esc(s.role)}</td><td class="muted">${esc(fmt(s.created_at))}</td><td class="muted">${esc(fmt(s.expires_at))}</td><td>${s.active ? '<span class="tag ok">active</span>' : '<span class="tag no">inactive</span>'}</td><td>${esc(s.device || '—')}</td><td class="actions">${s.active ? `<button class="btn sm danger" data-id="${s.id}">Revoke</button>` : ''}</td></tr>`).join('');
    content().innerHTML =
      `<h2 class="page-h">Private Sessions</h2>
       <div class="toolbar">
         <button class="btn sm" data-role="kamya">Revoke all Kamya</button>
         <button class="btn sm" data-role="myth">Revoke all MYTH</button>
         <button class="btn sm" data-role="didi">Revoke all Didi</button>
         <button class="btn sm danger" data-all>Revoke ALL non-admin</button>
       </div>
       <div class="tbl-wrap"><table><thead><tr><th>Role</th><th>Created</th><th>Expires</th><th>Status</th><th>Device</th><th></th></tr></thead>
         <tbody>${rows || `<tr><td colspan="6" class="empty">No sessions</td></tr>`}</tbody></table></div>`;
    $$('#content .actions button').forEach(b => b.onclick = async () => { if (!(await confirmAsk('Revoke session', 'They will need to sign in again.'))) return; try { await api('/sessions', { method: 'POST', body: { action: 'revoke-one', id: b.dataset.id } }); toast('Revoked ✓', 'ok'); renderSessions(); } catch (e) { toast(e.message, 'bad'); } });
    $$('#content [data-role]').forEach(b => b.onclick = async () => { if (!(await confirmAsk('Revoke ' + b.dataset.role + ' sessions', 'All of that role must sign in again.'))) return; try { await api('/sessions', { method: 'POST', body: { action: 'revoke-role', role: b.dataset.role } }); toast('Revoked ✓', 'ok'); renderSessions(); } catch (e) { toast(e.message, 'bad'); } });
    $('#content [data-all]').onclick = async () => { if (!(await confirmAsk('Revoke ALL non-admin sessions', 'Everyone except you will be signed out.'))) return; try { await api('/sessions', { method: 'POST', body: { action: 'revoke-all' } }); toast('Revoked ✓', 'ok'); renderSessions(); } catch (e) { toast(e.message, 'bad'); } };
  }

  async function renderSettings() {
    const d = await api('/settings');
    const map = {}; (d.settings || []).forEach(s => map[s.key] = s.value);
    const text = (k, label) => `<div><label>${label}</label><input class="in" data-key="${k}" value="${esc(map[k] || '')}"></div>`;
    const bool = (k, label) => `<div class="switch"><input type="checkbox" data-key="${k}" ${map[k] ? 'checked' : ''}> <label style="margin:0">${label}</label></div>`;
    content().innerHTML =
      `<h2 class="page-h">Site Settings</h2>
       <div class="form-grid">
        ${text('site_title', 'Site title')}${text('grade', 'Grade')}${text('location', 'Location')}
        ${text('teaser_text', 'Teaser text')}${text('birthday_button_text', 'Birthday button text')}
        ${text('announcement', 'Announcement banner')}${text('social_title', 'Social title')}${text('social_description', 'Social description')}
        ${text('birthday_iso', 'Birthday ISO (Asia/Kolkata, e.g. 2026-08-13T00:00:00+05:30)')}
        ${bool('wishes_enabled', 'Wishes enabled')}${bool('directory_enabled', 'Directory enabled')}${bool('birthday_enabled', 'Birthday enabled')}${bool('maintenance_mode', 'Maintenance mode')}
        <button class="btn solid" id="saveSettings">Save changes</button>
       </div>`;
    $('#saveSettings').onclick = async () => {
      const fields = $$('#content [data-key]');
      let changed = 0;
      for (const el of fields) {
        const key = el.dataset.key; const val = el.type === 'checkbox' ? el.checked : el.value;
        if (key === 'birthday_iso' && val && !(await confirmAsk('Change birthday date?', 'This changes the unlock time (UTC: ' + esc(new Date(val).toUTCString()) + ').'))) continue;
        try { await api('/settings', { method: 'POST', body: { key, value: val } }); changed++; } catch (e) { toast(key + ': ' + e.message, 'bad'); }
      }
      toast(changed + ' setting(s) saved ✓', 'ok');
    };
  }

  async function renderAccess() {
    const d = await api('/dashboard');
    const rotate = (role) => `<div class="stat" style="margin-bottom:.7rem"><b style="text-transform:capitalize">${role}</b>
      <div style="display:flex;gap:.5rem;margin-top:.5rem;flex-wrap:wrap">
        <input class="in" id="nc_${role}" type="password" placeholder="New ${role} code (min 6)" style="max-width:220px">
        <label class="switch"><input type="checkbox" id="rv_${role}"> revoke sessions</label>
        <button class="btn sm solid" data-rotate="${role}">Rotate</button>
      </div></div>`;
    content().innerHTML =
      `<h2 class="page-h">Private Access</h2>
       <p class="muted">Codes are never shown — only their hashes exist. Rotating writes a new scrypt hash server-side.</p>
       <div class="cards"><div class="stat"><div class="n">${d.didiConfigured ? 'Set' : 'Unset'}</div><div class="l">Didi code</div></div>
         <div class="stat"><div class="n">${d.counts.failedPrivate24h}</div><div class="l">Failed (24h)</div></div></div>
       ${rotate('kamya')}${rotate('myth')}${rotate('didi')}`;
    $$('#content [data-rotate]').forEach(b => b.onclick = async () => {
      const role = b.dataset.rotate, code = $('#nc_' + role).value, rv = $('#rv_' + role).checked;
      if (!code || code.length < 6) return toast('Code must be at least 6 characters', 'bad');
      if (!(await confirmAsk('Rotate ' + role + ' code', 'The old code stops working immediately.'))) return;
      try { await api('/code-rotate', { method: 'POST', body: { role, newCode: code, revokeSessions: rv } }); toast('Rotated ✓', 'ok'); $('#nc_' + role).value = ''; } catch (e) { toast(e.message, 'bad'); }
    });
  }

  async function renderSecurity() {
    const d = await api('/security');
    const rows = d.rows.map(e => `<tr><td>${esc(e.event_type)}</td><td>${esc(e.role || '—')}</td><td class="muted">${esc(fmt(e.created_at))}</td></tr>`).join('');
    content().innerHTML =
      `<h2 class="page-h">Security Events</h2>
       <div class="toolbar"><button class="btn sm" id="clearExp">Clear expired</button></div>
       <div class="tbl-wrap"><table><thead><tr><th>Event</th><th>Role</th><th>Time</th></tr></thead>
         <tbody>${rows || `<tr><td colspan="3" class="empty">No events</td></tr>`}</tbody></table></div>`;
    $('#clearExp').onclick = async () => { try { await api('/security', { method: 'POST', body: { action: 'clear-expired' } }); toast('Cleared ✓', 'ok'); renderSecurity(); } catch (e) { toast(e.message, 'bad'); } };
  }

  async function renderAudit() {
    const d = await api('/audit');
    const rows = d.rows.map(a => `<tr><td>${esc(a.action)}</td><td>${esc(a.target_type || '—')}</td><td class="muted">${esc(fmt(a.created_at))}</td><td class="muted">${esc(JSON.stringify(a.safe_summary || {}))}</td></tr>`).join('');
    content().innerHTML =
      `<h2 class="page-h">Audit Log</h2>
       <div class="tbl-wrap"><table><thead><tr><th>Action</th><th>Target</th><th>Time</th><th>Summary</th></tr></thead>
         <tbody>${rows || `<tr><td colspan="4" class="empty">No actions yet</td></tr>`}</tbody></table></div>`;
  }

  /* boot */
  async function boot() {
    try {
      const s = await fetch(API + '/session', { credentials: 'include' }).then(r => r.json());
      if (s && s.authenticated) { CSRF = s.csrf; showApp(); render('dashboard'); }
      else showLogin();
    } catch { showLogin(); }
  }
  boot();
})();
