// POST /api/logout → revoke the server-side session + clear cookies.
import { admin, clearCookie, cors, json, methodGuard, readCookie, sha256 } from './_lib/util.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'POST')) return;
  const t = readCookie(req, 'kamya_sess');
  if (t) { try { await admin().from('private_sessions').update({ revoked_at: new Date().toISOString() }).eq('session_token_hash', sha256(t)); } catch {} }
  clearCookie(res, 'kamya_sess'); clearCookie(res, 'kamya_csrf');
  return json(res, 200, { ok: true });
}
