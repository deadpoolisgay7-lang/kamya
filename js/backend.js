/* ═══════════════════════════════════════════════════════════════
   KAMYA · Backend abstraction — backend.js
   Two modes, chosen by host (never a silent prod fallback):
     • DEV  (localhost / FORCE_DEV) → localStorage simulation.
     • PROD (any real host)         → same-origin /api serverless proxy.
   PROD auth is cookie-based (Secure, HttpOnly, set by the server) — the
   raw session token is NEVER exposed to JS. No Supabase keys live here.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const CFG = window.KAMYA_CONFIG || {};
  const BIRTHDAY_ISO = CFG.BIRTHDAY_ISO || '2026-08-13T00:00:00+05:30';
  const API = String(CFG.API_BASE || '/api').replace(/\/$/, '');
  const HOST = location.hostname;
  const IS_LOCAL = ['localhost', '127.0.0.1', '', '[::1]'].includes(HOST);
  const DEV = IS_LOCAL || CFG.FORCE_DEV === true;   // dev never activates on a real host unless forced

  const LS = { token: 'kamya_token', role: 'kamya_role', name: 'kamya_name', visitors: 'kamya_dev_visitors', wishes: 'kamya_dev_wishes' };

  /* ── time (Asia/Kolkata) ─────────────────────────────────── */
  function istParts(d = new Date()) {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
      .formatToParts(d).reduce((a, x) => (a[x.type] = x.value, a), {});
    return { y: +p.year, mo: +p.month, d: +p.day, h: +(p.hour % 24), mi: +p.minute, s: +p.second };
  }
  const localBdayOrAfter = () => { const t = istParts(); return t.mo > 8 || (t.mo === 8 && t.d >= 13); };
  const localUnlocked = () => Date.now() >= new Date(BIRTHDAY_ISO).getTime();

  /* ── crypto (dev only) ───────────────────────────────────── */
  async function sha256(str) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  function secureCode() { const a = '23456789ABCDEFGHJKMNPQRSTVWXYZ', r = crypto.getRandomValues(new Uint8Array(12)); let o = ''; for (let i = 0; i < 12; i++) { o += a[r[i] % a.length]; if (i % 4 === 3 && i < 11) o += '-'; } return o; }
  const norm = s => (s || '').trim().replace(/\s+/g, ' ');
  const nkey = s => norm(s).toLowerCase();

  /* ══════════ PROD impl — same-origin /api (cookies) ══════════ */
  const api = (() => {
    const getCookie = (n) => (document.cookie.match('(^|;)\\s*' + n + '\\s*=\\s*([^;]+)') || [])[2];
    async function call(path, { method = 'POST', body } = {}) {
      const headers = { 'Content-Type': 'application/json' };
      const csrf = getCookie('kamya_csrf'); if (csrf) headers['x-csrf-token'] = decodeURIComponent(csrf);
      let res, data = {};
      try { res = await fetch(API + path, { method, credentials: 'include', headers, body: body ? JSON.stringify(body) : undefined }); }
      catch (e) { throw new Error('Network error. Please try again.'); }
      try { data = await res.json(); } catch (e) {}
      if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong.'), { status: res.status });
      return data;
    }
    return {
      verifyPrivateCode: (code) => call('/role-verify', { body: { code } }),
      registerVisitor: (name, role) => call('/visitor-register', { body: { name, role } }),
      loginByCode: (code) => call('/visitor-login', { body: { code } }),
      loginDidi: (code) => call('/didi-verify', { body: { code } }),
      directory: () => call('/directory', { method: 'GET' }),
      wishes: (page = 0) => call('/wishes?page=' + page, { method: 'GET' }),
      submitWish: (payload) => call('/wish-submit', { body: payload }),
      session: () => call('/session', { method: 'GET' }),
      logout: () => call('/logout', {}),
      serverStatus: () => call('/birthday-status', { method: 'GET' }),
    };
  })();

  /* ══════════ DEV impl — localStorage (localhost only) ══════════ */
  const dev = (() => {
    const read = k => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
    const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    const DEV_CODES = { kamya: 'kamya', myth: 'myth', didi: 'urvashi' }; // localhost test codes only
    return {
      async verifyPrivateCode(code) {
        const c = nkey(code); const role = Object.keys(DEV_CODES).find(r => DEV_CODES[r] === c);
        if (!role) throw new Error('That code did not match.');
        return { ok: true, role, token: 'dev.' + role };
      },
      async loginDidi(code) { const c = nkey(code); if (c !== DEV_CODES.didi) throw new Error('That code did not match.'); return { ok: true, role: 'didi', token: 'dev.didi', visitor: { name: 'URVASHI' } }; },
      async registerVisitor(name, role) {
        name = norm(name);
        if (name.length < 2 || name.length > 40) throw new Error('Name must be 2–40 characters.');
        const list = read(LS.visitors);
        if (list.some(v => v.role === role && nkey(v.name) === nkey(name))) throw new Error('That name is already registered — use your name code to return.');
        const code = secureCode(); const rec = { id: crypto.randomUUID(), name, role, codeHash: await sha256(code), approved: true, blocked: false, createdAt: Date.now(), lastSeen: Date.now() };
        list.push(rec); write(LS.visitors, list);
        return { ok: true, code, token: 'dev.visitor.' + rec.id, visitor: { name, role } };
      },
      async loginByCode(code) {
        const h = await sha256(norm(code).toUpperCase()); const list = read(LS.visitors); const rec = list.find(v => v.codeHash === h);
        if (!rec || rec.blocked) throw new Error('No visitor found for that code.');
        rec.lastSeen = Date.now(); write(LS.visitors, list);
        return { ok: true, token: 'dev.visitor.' + rec.id, visitor: { name: rec.name, role: rec.role } };
      },
      async directory() { const l = read(LS.visitors).filter(v => v.approved && !v.blocked); return { bhaiyas: l.filter(v => v.role === 'bhaiya').map(v => v.name), females: l.filter(v => v.role === 'female_friend').map(v => v.name) }; },
      async wishes() { return { wishes: read(LS.wishes).filter(w => w.approved && !w.hidden).sort((a, b) => b.createdAt - a.createdAt), page: 0, more: false }; },
      async submitWish(p) {
        if (!localUnlocked() && localStorage.getItem('kamya_dev_unlock') !== '1') throw new Error('Wishes open on her birthday. 🎀');
        if (p && p.website) return { ok: true }; // honeypot: pretend success, drop silently
        const name = norm(p.name), message = norm(p.message);
        if (name.length < 2 || name.length > 40) throw new Error('Name must be 2–40 characters.');
        if (message.length < 3 || message.length > 280) throw new Error('Wish must be 3–280 characters.');
        const list = read(LS.wishes); const last = list[list.length - 1];
        if (last && Date.now() - last.createdAt < 15000) throw new Error('Slow down a moment 🌸 try again shortly.');
        list.push({ id: crypto.randomUUID(), name, message, approved: true, hidden: false, createdAt: Date.now() });
        write(LS.wishes, list); return { ok: true };
      },
      async session() { const t = localStorage.getItem(LS.token) || ''; if (t.startsWith('dev.kamya')) return { role: 'kamya' }; if (t.startsWith('dev.myth')) return { role: 'myth' }; if (t.startsWith('dev.didi')) return { role: 'didi', visitor: { name: 'URVASHI' } }; if (t.startsWith('dev.visitor.')) { const id = t.slice(12); const r = read(LS.visitors).find(v => v.id === id); return r ? { role: r.role, visitor: { name: r.name } } : { role: null }; } return { role: null }; },
      async logout() { localStorage.removeItem(LS.token); return { ok: true }; },
      async serverStatus() {
        const pub = localUnlocked();
        const previewOn = localStorage.getItem('kamya_dev_unlock') === '1';
        const eff = pub || previewOn;
        return {
          serverTime: new Date().toISOString(), unlockAt: new Date(BIRTHDAY_ISO).getTime(),
          publicUnlocked: pub, previewUnlocked: !pub && previewOn, effectiveUnlocked: eff,
          previewExpiresAt: null, previewScope: (!pub && previewOn) ? 'dev' : null, allowTestWishes: true,
          isBirthdayOrAfter: eff || localBdayOrAfter(), unlocked: eff,
        };
      },
    };
  })();

  const impl = DEV ? dev : api;

  /* ── cached authoritative status (server is source of truth in prod) ── */
  let _status = null;

  const Backend = {
    mode: DEV ? 'dev' : 'prod',
    birthdayISO: BIRTHDAY_ISO,
    istNow: istParts,

    async syncStatus() { try { _status = await impl.serverStatus(); } catch (e) { _status = null; } return _status; },
    status() { return _status; },
    isUnlocked() { return _status ? !!_status.effectiveUnlocked : localUnlocked(); },
    isBirthdayOrAfter() { return _status ? !!_status.isBirthdayOrAfter : localBdayOrAfter(); },

    // Dev keeps a token in localStorage (localhost only). Prod relies on the cookie.
    saveSession(token, role, name) { if (DEV && token) localStorage.setItem(LS.token, token); if (role) localStorage.setItem(LS.role, role); if (name) localStorage.setItem(LS.name, name); },
    cachedRole: () => localStorage.getItem(LS.role),
    cachedName: () => localStorage.getItem(LS.name),
    async logout() { try { await impl.logout(); } catch (e) {} [LS.token, LS.role, LS.name].forEach(k => localStorage.removeItem(k)); },

    async verifyPrivateCode(code) { const r = await impl.verifyPrivateCode(code); this.saveSession(r.token, r.role); return r; },
    async loginDidi(code) { const r = await impl.loginDidi(code); this.saveSession(r.token, 'didi', r.visitor && r.visitor.name); return r; },
    async registerVisitor(name, role) { const r = await impl.registerVisitor(name, role); this.saveSession(r.token, role, name); return r; },
    async loginByCode(code) { const r = await impl.loginByCode(code); this.saveSession(r.token, r.visitor.role, r.visitor.name); return r; },
    directory: () => impl.directory(),
    wishes: (page) => impl.wishes(page),
    submitWish: (payload) => impl.submitWish(payload),
    async verifiedRole() { try { const s = await impl.session(); return (s && s.role) || null; } catch { return null; } },
  };
  window.Backend = Backend;
})();
