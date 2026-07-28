// GET /api/admin/audit?page= → immutable admin action log (read-only).
import { admin, cors, json, methodGuard } from '../_lib/util.js';
import { requireAdmin } from './_auth.js';

const PAGE = 40;

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  const sb = admin();
  if (!(await requireAdmin(sb, req, res))) return;
  const u = new URL(req.url, 'http://x');
  const page = Math.max(0, parseInt(u.searchParams.get('page') || '0', 10) || 0);
  const { data, count } = await sb.from('admin_audit_logs')
    .select('action, target_type, target_id, safe_summary, created_at', { count: 'exact' })
    .order('created_at', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
  return json(res, 200, { rows: data || [], page, total: count || 0, pageSize: PAGE });
}
