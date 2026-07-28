// GET  /api/admin/visitors?search=&role=&status=&page=  → paginated, safe fields.
// POST /api/admin/visitors { action, id, value? }  approve|block|unblock|delete|rename|revoke
import { admin, between, cors, json, methodGuard, readBody } from '../_lib/util.js';
import { requireAdmin, audit } from './_auth.js';

const SAFE = 'id, display_name, role, created_at, last_seen_at, is_approved, is_blocked';
const PAGE = 25;

export default async function handler(req, res) {
  if (cors(req, res)) return;
  const sb = admin();

  if (req.method === 'GET') {
    if (!(await requireAdmin(sb, req, res))) return;
    const u = new URL(req.url, 'http://x');
    const search = (u.searchParams.get('search') || '').trim().slice(0, 40);
    const role = u.searchParams.get('role') || '';
    const status = u.searchParams.get('status') || '';
    const page = Math.max(0, parseInt(u.searchParams.get('page') || '0', 10) || 0);
    let q = sb.from('visitors').select(SAFE, { count: 'exact' });
    if (search) q = q.ilike('display_name', '%' + search + '%');
    if (['bhaiya', 'didi', 'female_friend'].includes(role)) q = q.eq('role', role);
    if (status === 'approved') q = q.eq('is_approved', true);
    if (status === 'blocked') q = q.eq('is_blocked', true);
    if (status === 'pending') q = q.eq('is_approved', false);
    q = q.order('created_at', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
    const { data, count } = await q;
    return json(res, 200, { rows: data || [], page, total: count || 0, pageSize: PAGE });
  }

  if (methodGuard(req, res, 'POST')) return;
  const row = await requireAdmin(sb, req, res, { mutation: true }); if (!row) return;
  const b = await readBody(req); if (!b || !b.action || !b.id) return json(res, 400, { error: 'Invalid request.' });
  const id = String(b.id);

  if (b.action === 'approve') { await sb.from('visitors').update({ is_approved: true }).eq('id', id); }
  else if (b.action === 'block') { await sb.from('visitors').update({ is_blocked: true }).eq('id', id); await sb.from('private_sessions').update({ revoked_at: new Date().toISOString() }).eq('visitor_id', id); }
  else if (b.action === 'unblock') { await sb.from('visitors').update({ is_blocked: false }).eq('id', id); }
  else if (b.action === 'revoke') { await sb.from('private_sessions').update({ revoked_at: new Date().toISOString() }).eq('visitor_id', id); }
  else if (b.action === 'delete') { await sb.from('visitors').delete().eq('id', id); }
  else if (b.action === 'rename') { const name = between(b.value, 2, 40); if (!name) return json(res, 400, { error: 'Name must be 2–40 characters.' }); await sb.from('visitors').update({ display_name: name }).eq('id', id); }
  else return json(res, 400, { error: 'Unknown action.' });

  await audit(sb, row, 'visitor_' + b.action, 'visitor', id, b.value ? { value: String(b.value).slice(0, 60) } : {});
  return json(res, 200, { ok: true });
}
