// POST /api/admin/code-rotate { role, newCode, revokeSessions }
// Rotates a private code by writing its scrypt hash to site_settings (override).
// The raw code is never returned or logged. role ∈ kamya|myth|didi.
//
// NOTE: role-verify/didi-verify read the hash from ENV first. If you rotate here,
// they also check site_settings key `code_hash_<role>` as an override (see util).
// Prefer rotating via env for the strongest isolation; this gives an in-app path.
import { admin, cors, hashSecret, json, methodGuard, readBody } from '../_lib/util.js';
import { requireAdmin, audit } from './_auth.js';

const ROLES = new Set(['kamya', 'myth', 'didi']);

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'POST')) return;
  const sb = admin();
  const row = await requireAdmin(sb, req, res, { mutation: true }); if (!row) return;
  const b = await readBody(req);
  if (!b || !ROLES.has(b.role) || typeof b.newCode !== 'string' || b.newCode.length < 6) return json(res, 400, { error: 'Provide a role and a code of at least 6 characters.' });

  const hash = hashSecret(b.newCode);            // scrypt, salted
  await sb.from('site_settings').upsert({ key: 'code_hash_' + b.role, value: hash, updated_at: new Date().toISOString(), updated_by_admin_session_id: row.id });
  if (b.revokeSessions) await sb.from('private_sessions').update({ revoked_at: new Date().toISOString() }).eq('private_role', b.role).is('revoked_at', null);
  await audit(sb, row, 'code_rotate', 'code', b.role, { revokedSessions: !!b.revokeSessions }); // never logs the code
  return json(res, 200, { ok: true });
}
