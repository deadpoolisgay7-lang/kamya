// Admin auth primitives — separate from visitor/private sessions.
import { admin, clearCookie, json, readCookie, setCookie, sha256, newToken, newCsrf } from '../_lib/util.js';

export async function issueAdminSession(sb, res, uaH) {
  const token = newToken(); const csrf = newCsrf();
  const { data } = await sb.from('admin_sessions').insert({
    token_hash: sha256(token), csrf_token_hash: sha256(csrf), user_agent_hash: uaH || null,
    expires_at: new Date(Date.now() + 8 * 36e5).toISOString(), // 8h admin session
  }).select('id').single();
  setCookie(res, 'kamya_admin', token, { httpOnly: true, maxAge: 28800 });
  setCookie(res, 'kamya_admin_csrf', csrf, { httpOnly: false, maxAge: 28800 });
  return { id: data && data.id, csrf };
}

export async function adminRow(sb, req) {
  const t = readCookie(req, 'kamya_admin'); if (!t) return null;
  const { data } = await sb.from('admin_sessions').select('*').eq('token_hash', sha256(t)).maybeSingle();
  if (!data || data.revoked_at || new Date(data.expires_at) < new Date()) return null;
  sb.from('admin_sessions').update({ last_used_at: new Date().toISOString() }).eq('id', data.id).then(() => {}, () => {});
  return data;
}

// Guard: returns the admin row, or sends 401/403 and returns null.
export async function requireAdmin(sb, req, res, { mutation = false } = {}) {
  const row = await adminRow(sb, req);
  if (!row) { json(res, 401, { error: 'Not authenticated.' }); return null; }
  if (mutation) { const h = req.headers['x-csrf-token']; if (!h || sha256(h) !== row.csrf_token_hash) { json(res, 403, { error: 'Invalid CSRF token.' }); return null; } }
  return row;
}

export async function audit(sb, row, action, targetType, targetId, summary) {
  try { await sb.from('admin_audit_logs').insert({ action, target_type: targetType || null, target_id: targetId || null, safe_summary: summary || {}, admin_session_id: row ? row.id : null }); } catch {}
}

export async function revokeAdmin(sb, req, res) {
  const t = readCookie(req, 'kamya_admin');
  if (t) { try { await sb.from('admin_sessions').update({ revoked_at: new Date().toISOString() }).eq('token_hash', sha256(t)); } catch {} }
  clearCookie(res, 'kamya_admin'); clearCookie(res, 'kamya_admin_csrf');
}
