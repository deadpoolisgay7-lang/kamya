// GET  /api/admin/sessions → active private sessions (safe fields, no tokens).
// POST /api/admin/sessions { action, id?|role? } revoke-one|revoke-role|revoke-all
import { admin, cors, json, methodGuard, readBody } from '../_lib/util.js';
import { requireAdmin, audit } from './_auth.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  const sb = admin();

  if (req.method === 'GET') {
    if (!(await requireAdmin(sb, req, res))) return;
    const { data } = await sb.from('private_sessions')
      .select('id, private_role, created_at, last_used_at:created_at, expires_at, revoked_at, user_agent_hash, visitor_id')
      .order('created_at', { ascending: false }).limit(200);
    const rows = (data || []).map(s => ({ id: s.id, role: s.private_role, created_at: s.created_at, expires_at: s.expires_at, revoked: !!s.revoked_at, active: !s.revoked_at && new Date(s.expires_at) > new Date(), device: s.user_agent_hash ? s.user_agent_hash.slice(0, 8) : null }));
    return json(res, 200, { rows });
  }

  if (methodGuard(req, res, 'POST')) return;
  const row = await requireAdmin(sb, req, res, { mutation: true }); if (!row) return;
  const b = await readBody(req); if (!b || !b.action) return json(res, 400, { error: 'Invalid request.' });
  const now = new Date().toISOString();
  let q = sb.from('private_sessions').update({ revoked_at: now }).is('revoked_at', null);
  if (b.action === 'revoke-one' && b.id) q = q.eq('id', String(b.id));
  else if (b.action === 'revoke-role' && ['kamya', 'myth', 'didi'].includes(b.role)) q = q.eq('private_role', b.role);
  else if (b.action === 'revoke-all') { /* all non-admin */ }
  else return json(res, 400, { error: 'Invalid request.' });
  await q;
  await audit(sb, row, 'session_' + b.action, 'session', b.id ? String(b.id) : (b.role || 'all'), {});
  return json(res, 200, { ok: true });
}
