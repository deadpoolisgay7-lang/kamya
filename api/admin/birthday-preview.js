// Admin owner-preview control. Registered at:
//   POST /api/admin/birthday-preview/start   { durationMinutes, scope, allowTestWishes }
//   POST /api/admin/birthday-preview/stop
//   GET  /api/admin/birthday-preview/status
//   POST /api/admin/birthday-preview/clear-test
// All require a valid admin session; mutations require CSRF. Server-side only.
import { admin, clearCookie, cors, json, methodGuard, newToken, readBody, readCookie, setCookie, sha256 } from '../_lib/util.js';
import { requireAdmin, audit } from './_auth.js';

const DURATIONS = { 10: 10, 30: 30, 60: 60 }; // allowed minute values; anything else → "until disabled" (null)
const SCOPES = new Set(['admin', 'kamya', 'myth']);

export default async function handler(req, res) {
  if (cors(req, res)) return;
  const action = req.url.split('?')[0].split('/').pop(); // start | stop | status | clear-test
  const sb = admin();

  // status is a GET; everything else is a POST mutation (needs CSRF)
  if (action === 'status') {
    if (methodGuard(req, res, 'GET')) return;
    const row = await requireAdmin(sb, req, res); if (!row) return;
    const { data } = await sb.from('birthday_preview_sessions').select('scope, expires_at, allow_test_wishes, created_at')
      .eq('admin_session_id', row.id).is('revoked_at', null).order('created_at', { ascending: false }).limit(1);
    const p = (data || [])[0];
    const active = !!p && (!p.expires_at || new Date(p.expires_at) > new Date());
    return json(res, 200, active
      ? { active: true, scope: p.scope, expiresAt: p.expires_at, allowTestWishes: !!p.allow_test_wishes }
      : { active: false });
  }

  if (methodGuard(req, res, 'POST')) return;
  const row = await requireAdmin(sb, req, res, { mutation: true }); if (!row) return;

  if (action === 'start') {
    const b = await readBody(req) || {};
    const scope = SCOPES.has(b.scope) ? b.scope : 'admin';
    const minutes = DURATIONS[Number(b.durationMinutes)] || null; // null = until disabled
    const allowTest = !!b.allowTestWishes;
    const token = newToken();
    const now = new Date().toISOString();
    const expiresAt = minutes ? new Date(Date.now() + minutes * 60000).toISOString() : null;

    // one active preview per admin — revoke any previous first
    await sb.from('birthday_preview_sessions').update({ revoked_at: now }).eq('admin_session_id', row.id).is('revoked_at', null);

    const { error } = await sb.from('birthday_preview_sessions').insert({
      token_hash: sha256(token), admin_session_id: row.id, scope, allow_test_wishes: allowTest,
      created_at: now, expires_at: expiresAt, last_used_at: now,
    });
    if (error) { console.error('preview:insert-failed', error.message || ''); return json(res, 503, { error: 'Could not start preview. Try again.' }); }

    // cookie carries the raw token (Secure HttpOnly). Cap cookie lifetime; null-expiry previews last up to 7d.
    setCookie(res, 'kamya_birthday_preview', token, { httpOnly: true, maxAge: minutes ? minutes * 60 : 604800 });
    await audit(sb, row, 'preview_start', 'birthday_preview', null, { scope, minutes: minutes || 'until-disabled', allowTest });
    return json(res, 200, { ok: true, scope, expiresAt, allowTestWishes: allowTest });
  }

  if (action === 'stop') {
    const now = new Date().toISOString();
    await sb.from('birthday_preview_sessions').update({ revoked_at: now }).eq('admin_session_id', row.id).is('revoked_at', null);
    const t = readCookie(req, 'kamya_birthday_preview');
    if (t) await sb.from('birthday_preview_sessions').update({ revoked_at: now }).eq('token_hash', sha256(t)).is('revoked_at', null);
    clearCookie(res, 'kamya_birthday_preview');
    await audit(sb, row, 'preview_stop', 'birthday_preview', null, {});
    return json(res, 200, { ok: true });
  }

  if (action === 'clear-test') {
    await sb.from('birthday_wishes').delete().eq('is_test', true);
    await audit(sb, row, 'preview_clear_test_wishes', 'wish', null, {});
    return json(res, 200, { ok: true });
  }

  return json(res, 404, { error: 'Unknown action.' });
}
