// Admin auth primitives — separate from visitor/private sessions.
import { admin, clearCookie, json, readCookie, setCookie } from '../_lib/util.js';
import { createHmac, randomBytes } from 'node:crypto';

// ── ONE shared function for admin token/csrf hashing ──
// HMAC-SHA256(ADMIN_SESSION_SECRET, value) → hex. Insertion AND lookup
// call this exact function. No scrypt vs sha256, no base64 vs hex mismatch.
export function hashSessionToken(token) {
  return createHmac('sha256', process.env.ADMIN_SESSION_SECRET || 'dev-only-admin-secret')
    .update(String(token)).digest('hex');
}
const newTok = () => randomBytes(32).toString('base64url');

export async function issueAdminSession(sb, res, uaH) {
  const token = newTok();
  const csrf = newTok();
  const nowIso = new Date().toISOString();
  const rowToInsert = {
    token_hash: hashSessionToken(token),
    csrf_token_hash: hashSessionToken(csrf),
    created_at: nowIso,
    last_used_at: nowIso,
    expires_at: new Date(Date.now() + 8 * 36e5).toISOString(), // 8h
    revoked_at: null,
    user_agent_hash: uaH || null,
  };
  // Insert the row FIRST, and verify it succeeded before issuing any cookie.
  const { data, error } = await sb.from('admin_sessions').insert(rowToInsert).select('id').single();
  if (error || !data) {
    console.error('admin-session:insert-failed', error ? `${error.code || ''} ${error.message || ''}`.trim() : 'no-row-returned');
    const e = new Error('admin_session_insert_failed'); e.dbError = error || null; throw e;
  }
  // Cookies are set ONLY after a confirmed DB insert.
  setCookie(res, 'kamya_admin', token, { httpOnly: true, maxAge: 28800 });
  setCookie(res, 'kamya_admin_csrf', csrf, { httpOnly: false, maxAge: 28800 });
  return { id: data.id, csrf };
}

export async function adminRow(sb, req) {
  const raw = readCookie(req, 'kamya_admin');
  console.log('admin-session:cookie-present', !!raw);
  if (!raw) return null;
  const th = hashSessionToken(raw);
  console.log('admin-session:token-hash-prefix', th.slice(0, 8)); // prefix only, never the full hash/token
  const { data, error } = await sb.from('admin_sessions').select('*').eq('token_hash', th).maybeSingle();
  if (error) { console.error('admin-session:lookup-error', error.code || error.message || 'error'); return null; }
  console.log('admin-session:row-found', !!data);
  if (!data) return null;
  const revoked = !!data.revoked_at;
  const expired = new Date(data.expires_at) < new Date();
  console.log('admin-session:revoked', revoked);
  console.log('admin-session:expired', expired);
  if (revoked || expired) return null;
  // touch last_used_at (fire-and-forget)
  sb.from('admin_sessions').update({ last_used_at: new Date().toISOString() }).eq('id', data.id).then(() => {}, () => {});
  return data;
}

// Guard: returns the admin row, or sends 401/403 and returns null.
export async function requireAdmin(sb, req, res, { mutation = false } = {}) {
  const row = await adminRow(sb, req);
  if (!row) { json(res, 401, { error: 'Not authenticated.' }); return null; }
  if (mutation) {
    const h = req.headers['x-csrf-token'];
    if (!h || hashSessionToken(h) !== row.csrf_token_hash) { json(res, 403, { error: 'Invalid CSRF token.' }); return null; }
  }
  return row;
}

export async function audit(sb, row, action, targetType, targetId, summary) {
  try { await sb.from('admin_audit_logs').insert({ action, target_type: targetType || null, target_id: targetId || null, safe_summary: summary || {}, admin_session_id: row ? row.id : null }); } catch {}
}

export async function revokeAdmin(sb, req, res) {
  const raw = readCookie(req, 'kamya_admin');
  if (raw) { try { await sb.from('admin_sessions').update({ revoked_at: new Date().toISOString() }).eq('token_hash', hashSessionToken(raw)); } catch {} }
  clearCookie(res, 'kamya_admin'); clearCookie(res, 'kamya_admin_csrf');
}
