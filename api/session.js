// GET /api/session → the authenticated role for the cookie session (safe fields only).
import { admin, cors, json, methodGuard, sessionRow } from './_lib/util.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  const sb = admin();
  const row = await sessionRow(sb, req);
  if (!row) return json(res, 200, { role: null });
  let name = null;
  if (row.visitor_id) { const { data } = await sb.from('visitors').select('display_name').eq('id', row.visitor_id).maybeSingle(); name = data ? data.display_name : null; }
  return json(res, 200, { role: row.private_role, visitor: name ? { name } : undefined });
}
