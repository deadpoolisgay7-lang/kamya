// POST /api/admin/logout → revoke admin session + clear cookies.
import { admin, cors, json, methodGuard } from '../_lib/util.js';
import { requireAdmin, revokeAdmin, audit } from './_auth.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'POST')) return;
  const sb = admin();
  const row = await requireAdmin(sb, req, res, { mutation: true }); if (!row) return;
  await audit(sb, row, 'admin_logout', 'admin', null, {});
  await revokeAdmin(sb, req, res);
  return json(res, 200, { ok: true });
}
