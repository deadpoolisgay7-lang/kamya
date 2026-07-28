/* ===================================================================
   KAMYA · serverless shared lib (Vercel Node runtime, same-origin /api)
   Holds the service-role key server-side. Cookie sessions, CSRF,
   scrypt hashing, rate-limiting/lockout, security headers. No secret
   ever reaches the browser.
   =================================================================== */
import { createClient } from '@supabase/supabase-js';
import { scryptSync, randomBytes, timingSafeEqual, createHash, randomUUID } from 'node:crypto';
import { memoryClient } from './memclient.js';

export const IS_PROD = process.env.NODE_ENV === 'production'
  || process.env.VERCEL_ENV === 'production'
  || !!process.env.RAILWAY_ENVIRONMENT || !!process.env.RAILWAY_ENVIRONMENT_NAME || !!process.env.RAILWAY_PROJECT_ID;

export function admin() {
  if (process.env.ADMIN_TEST_MEMORY === '1') return memoryClient(); // TEST ONLY — never set in production
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
}

/* responses / headers */
export function secure(res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Vary', 'Origin');
}
export function json(res, status, obj) { secure(res); res.status(status); res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); }

/* CORS: same-origin by default; allow an explicit allowlist for cross-origin */
export function cors(req, res) {
  const allowed = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!IS_PROD) allowed.push('http://localhost:8080', 'http://localhost:5500', 'http://127.0.0.1:5500', 'http://localhost:3000', 'http://localhost:' + (process.env.PORT || '3000'));
  // Railway provides the public domain — accept it (and the custom domain) automatically.
  const rail = process.env.RAILWAY_PUBLIC_DOMAIN || process.env.RAILWAY_STATIC_URL;
  if (rail) allowed.push(rail.startsWith('http') ? rail : 'https://' + rail);
  // Same-origin requests (frontend served by this same server) are always allowed.
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0] || (req.socket && req.socket.encrypted ? 'https' : 'http');
  if (req.headers.host) allowed.push(proto + '://' + req.headers.host);
  const origin = req.headers.origin;
  if (origin && allowed.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'content-type, x-csrf-token');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  }
  if (req.method === 'OPTIONS') { secure(res); res.status(204).end(); return true; }
  if (origin && !allowed.includes(origin)) { json(res, 403, { error: 'Origin not allowed' }); return true; }
  return false;
}

export function methodGuard(req, res, method) { if (req.method !== method) { json(res, 405, { error: 'Method not allowed' }); return true; } return false; }
export async function readBody(req) {
  try {
    if (req.body && typeof req.body === 'object') return req.body;
    let raw = ''; for await (const c of req) raw += c; return raw ? JSON.parse(raw) : {};
  } catch { return null; }
}

/* input helpers — strip control chars, collapse whitespace, cap length */
const CONTROL = new RegExp('[\\u0000-\\u001F\\u007F]', 'g');
export const clean = (s, max) => String(s == null ? '' : s).replace(CONTROL, '').replace(/\s+/g, ' ').trim().slice(0, max);
export const between = (s, lo, hi) => { const v = clean(s, hi); return v.length >= lo && v.length <= hi ? v : null; };

/* hashing */
export function sha256(s) { return createHash('sha256').update(String(s)).digest('hex'); }
export function hashSecret(secret, N = 16384) {
  const salt = randomBytes(16); const key = scryptSync(String(secret), salt, 32, { N, r: 8, p: 1 });
  return 'scrypt$' + N + '$' + salt.toString('hex') + '$' + key.toString('hex');
}
export function verifySecret(secret, stored) {
  try {
    const parts = String(stored).split('$'); if (parts[0] !== 'scrypt') return false;
    const key = scryptSync(String(secret), Buffer.from(parts[2], 'hex'), 32, { N: +parts[1], r: 8, p: 1 });
    const a = Buffer.from(parts[3], 'hex');
    return a.length === key.length && timingSafeEqual(a, key);
  } catch { return false; }
}

/* cookies */
export function readCookie(req, name) { const c = req.headers.cookie || ''; const m = c.match('(?:^|;\\s*)' + name + '=([^;]+)'); return m ? decodeURIComponent(m[1]) : null; }
export function setCookie(res, name, value, opts) {
  const o = opts || {}; const maxAge = o.maxAge == null ? 2592000 : o.maxAge; const httpOnly = o.httpOnly !== false;
  const p = [name + '=' + encodeURIComponent(value), 'Path=/', 'Max-Age=' + maxAge, 'SameSite=Lax'];
  if (httpOnly) p.push('HttpOnly'); if (IS_PROD) p.push('Secure');
  const prev = res.getHeader('Set-Cookie'); const arr = Array.isArray(prev) ? prev : prev ? [prev] : [];
  res.setHeader('Set-Cookie', arr.concat(p.join('; ')));
}
export function clearCookie(res, name) {
  const p = [name + '=', 'Path=/', 'Max-Age=0', 'SameSite=Lax']; if (IS_PROD) p.push('Secure');
  const prev = res.getHeader('Set-Cookie'); const arr = Array.isArray(prev) ? prev : prev ? [prev] : [];
  res.setHeader('Set-Cookie', arr.concat(p.join('; ')));
}

/* sessions (visitor / private) */
export function newToken() { return randomBytes(32).toString('base64url'); }
export function newCsrf() { return randomBytes(24).toString('base64url'); }
export async function issueSession(sb, res, role, visitorId, uaH) {
  const token = newToken(); const csrf = newCsrf();
  await sb.from('private_sessions').insert({
    private_role: role, visitor_id: visitorId, session_token_hash: sha256(token),
    csrf_token_hash: sha256(csrf), user_agent_hash: uaH || null,
    expires_at: new Date(Date.now() + 30 * 864e5).toISOString(),
  });
  setCookie(res, 'kamya_sess', token, { httpOnly: true });
  setCookie(res, 'kamya_csrf', csrf, { httpOnly: false });
  return { token, csrf };
}
export async function sessionRow(sb, req) {
  const t = readCookie(req, 'kamya_sess'); if (!t) return null;
  const { data } = await sb.from('private_sessions').select('*').eq('session_token_hash', sha256(t)).maybeSingle();
  if (!data || data.revoked_at || new Date(data.expires_at) < new Date()) return null;
  return data;
}
export function csrfOk(req, row) { const h = req.headers['x-csrf-token']; return !!(h && row && sha256(h) === row.csrf_token_hash); }

/* rate-limit / lockout via security_events */
export function identHash(req, extra) {
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || '0';
  const ua = req.headers['user-agent'] || '';
  return sha256((process.env.RATE_LIMIT_SECRET || process.env.SESSION_SECRET || 'salt') + ip + ua + (extra || ''));
}
export function uaHash(req) { return sha256((process.env.SESSION_SECRET || 'salt') + (req.headers['user-agent'] || '')); }
export async function logEvent(sb, type, opts) {
  const o = opts || {};
  await sb.from('security_events').insert({
    event_type: type, role: o.role || null, identifier_hash: o.identifier_hash || null,
    metadata: o.metadata || {}, expires_at: new Date(Date.now() + (o.ttlHours || 720) * 36e5).toISOString(),
  });
}
export async function checkLockout(sb, type, idHash, opts) {
  const o = opts || {}; const windowMin = o.windowMin || 15; const max = o.max || 5;
  const since = new Date(Date.now() - windowMin * 6e4).toISOString();
  const { data } = await sb.from('security_events').select('id').eq('event_type', type).eq('identifier_hash', idHash).gte('created_at', since);
  const n = (data || []).length;
  return { locked: n >= max, remaining: Math.max(0, max - n), count: n };
}

/* birthday preview: a valid, non-revoked, non-expired preview cookie session */
export async function previewSessionRow(sb, req) {
  const t = readCookie(req, 'kamya_birthday_preview'); if (!t) return null;
  const { data } = await sb.from('birthday_preview_sessions').select('*').eq('token_hash', sha256(t)).maybeSingle();
  if (!data || data.revoked_at) return null;
  if (data.expires_at && new Date(data.expires_at) < new Date()) return null;
  sb.from('birthday_preview_sessions').update({ last_used_at: new Date().toISOString() }).eq('id', data.id).then(() => {}, () => {});
  return data;
}

/* birthday gate (server authority, Asia/Kolkata).
   effectiveUnlocked = publicUnlocked OR a valid server-side preview session. */
export async function birthdayStatus(sb, req) {
  const { data } = await sb.from('site_settings').select('value').eq('key', 'birthday_iso').maybeSingle();
  const iso = (data && data.value) || '2026-08-13T00:00:00+05:30';
  const unlockAt = new Date(iso).getTime(); const now = Date.now();
  const publicUnlocked = now >= unlockAt;
  let preview = null;
  if (req) { try { preview = await previewSessionRow(sb, req); } catch {} }
  const previewUnlocked = !!preview;
  const ist = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date()).reduce((a, x) => (a[x.type] = x.value, a), {});
  const isBirthdayOrAfter = (+ist.month > 8) || (+ist.month === 8 && +ist.day >= 13);
  return {
    now, serverTime: new Date(now).toISOString(), unlockAt, iso,
    publicUnlocked, previewUnlocked, effectiveUnlocked: publicUnlocked || previewUnlocked,
    previewExpiresAt: preview ? preview.expires_at : null,
    previewScope: preview ? preview.scope : null,
    allowTestWishes: preview ? !!preview.allow_test_wishes : false,
    isBirthdayOrAfter,
    unlocked: publicUnlocked || previewUnlocked, // back-compat for existing callers
  };
}

/* code hash resolver: an admin-rotated hash in site_settings overrides env */
export async function codeHashFor(sb, role) {
  try {
    const { data } = await sb.from('site_settings').select('value').eq('key', 'code_hash_' + role).maybeSingle();
    if (data && typeof data.value === 'string' && data.value.indexOf('scrypt$') === 0) return data.value;
  } catch {}
  return process.env[role.toUpperCase() + '_CODE_HASH'] || null;
}

export { randomUUID };
