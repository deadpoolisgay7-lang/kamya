// GET  /api/admin/security?type=&page=  → privacy-safe security events.
// POST /api/admin/security { action, type? }  clear-expired | clear-lockout
import { admin, cors, json, methodGuard, readBody } from '../_lib/util.js';
import { requireAdmin, audit } from './_auth.js';

const PAGE = 40;

export default async function handler(req, res) {
  if (cors(req, res)) return;
  const sb = admin();

  if (req.method === 'GET') {
    if (!(await requireAdmin(sb, req, res))) return;
    const u = new URL(req.url, 'http://x');
    const type = u.searchParams.get('type') || '';
    const page = Math.max(0, parseInt(u.searchParams.get('page') || '0', 10) || 0);
    let q = sb.from('security_events').select('id, event_type, role, created_at, metadata', { count: 'exact' });
    if (type) q = q.eq('event_type', type);
    q = q.order('created_at', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
    const { data, count } = await q;
    return json(res, 200, { rows: data || [], page, total: count || 0, pageSize: PAGE });
  }

  if (methodGuard(req, res, 'POST')) return;
  const row = await requireAdmin(sb, req, res, { mutation: true }); if (!row) return;
  const b = await readBody(req);
  if (b && b.action === 'clear-expired') { await sb.from('security_events').delete().lt('expires_at', new Date().toISOString()); }
  else if (b && b.action === 'clear-lockout' && b.type) { await sb.from('security_events').delete().eq('event_type', b.type).gte('created_at', new Date(Date.now() - 36e5).toISOString()); }
  else return json(res, 400, { error: 'Invalid request.' });
  await audit(sb, row, 'security_' + b.action, 'security', b.type || null, {});
  return json(res, 200, { ok: true });
}
