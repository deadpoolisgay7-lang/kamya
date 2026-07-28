// GET /api/admin/session → is the admin logged in? returns csrf for the client.
import { admin, cors, json, methodGuard, readCookie } from '../_lib/util.js';
import { adminRow } from './_auth.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  const row = await adminRow(admin(), req);
  if (!row) return json(res, 200, { authenticated: false });
  return json(res, 200, { authenticated: true, csrf: readCookie(req, 'kamya_admin_csrf') || null, expires_at: row.expires_at });
}
