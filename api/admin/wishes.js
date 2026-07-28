// GET  /api/admin/wishes?search=&status=&page=  → paginated wishes (full text, safe).
// POST /api/admin/wishes { action, ids[] }  approve|hide|unhide|delete   (bulk-capable)
import { admin, cors, json, methodGuard, readBody } from '../_lib/util.js';
import { requireAdmin, audit } from './_auth.js';

const SAFE = 'id, display_name, message, created_at, is_approved, is_hidden, is_deleted';
const PAGE = 25;

export default async function handler(req, res) {
  if (cors(req, res)) return;
  const sb = admin();

  if (req.method === 'GET') {
    if (!(await requireAdmin(sb, req, res))) return;
    const u = new URL(req.url, 'http://x');
    const search = (u.searchParams.get('search') || '').trim().slice(0, 40);
    const status = u.searchParams.get('status') || '';
    const page = Math.max(0, parseInt(u.searchParams.get('page') || '0', 10) || 0);
    let q = sb.from('birthday_wishes').select(SAFE, { count: 'exact' });
    if (search) q = q.ilike('display_name', '%' + search + '%');
    if (status === 'approved') q = q.eq('is_approved', true).eq('is_hidden', false);
    if (status === 'hidden') q = q.eq('is_hidden', true);
    if (status === 'pending') q = q.eq('is_approved', false);
    if (status === 'deleted') q = q.eq('is_deleted', true);
    q = q.order('created_at', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
    const { data, count } = await q;
    return json(res, 200, { rows: (data || []).map(w => ({ id: w.id, name: w.display_name, message: w.message, created_at: w.created_at, is_approved: w.is_approved, is_hidden: w.is_hidden, is_deleted: w.is_deleted })), page, total: count || 0, pageSize: PAGE });
  }

  if (methodGuard(req, res, 'POST')) return;
  const row = await requireAdmin(sb, req, res, { mutation: true }); if (!row) return;
  const b = await readBody(req);
  const ids = (b && Array.isArray(b.ids) ? b.ids : [b && b.id]).filter(Boolean).map(String).slice(0, 200);
  if (!b || !b.action || !ids.length) return json(res, 400, { error: 'Invalid request.' });

  const patch = { approve: { is_approved: true, is_hidden: false }, hide: { is_hidden: true }, unhide: { is_hidden: false, is_approved: true }, delete: { is_deleted: true, is_hidden: true }, restore: { is_deleted: false } }[b.action];
  if (!patch) return json(res, 400, { error: 'Unknown action.' });
  await sb.from('birthday_wishes').update(patch).in('id', ids);
  await audit(sb, row, 'wish_' + b.action, 'wish', ids.length === 1 ? ids[0] : null, { count: ids.length });
  return json(res, 200, { ok: true, affected: ids.length });
}
