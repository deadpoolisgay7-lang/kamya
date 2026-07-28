// GET /api/admin/diag — DEVELOPMENT ONLY (404 in production).
// Confirms: table exists · insert works · row count increases · lookup by
// the generated hash succeeds. Exposes NO session data. Cleans up after itself.
import { admin, cors, IS_PROD, json, methodGuard } from '../_lib/util.js';
import { hashSessionToken } from './_auth.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (IS_PROD) return json(res, 404, { error: 'Not found' });
  if (methodGuard(req, res, 'GET')) return;

  const sb = admin();
  const out = { tableExists: false, insert: false, countBefore: null, countAfter: null, lookup: false, hashMethod: 'hmac-sha256(ADMIN_SESSION_SECRET)' };
  try {
    const before = await sb.from('admin_sessions').select('id', { count: 'exact', head: true });
    out.tableExists = !before.error;
    out.countBefore = before.count ?? null;

    const token = 'diag-' + Date.now();
    const now = new Date().toISOString();
    const ins = await sb.from('admin_sessions').insert({
      token_hash: hashSessionToken(token), csrf_token_hash: hashSessionToken('diag-csrf'),
      created_at: now, last_used_at: now, expires_at: new Date(Date.now() + 60000).toISOString(), revoked_at: null,
    }).select('id').single();
    out.insert = !ins.error && !!ins.data;

    const after = await sb.from('admin_sessions').select('id', { count: 'exact', head: true });
    out.countAfter = after.count ?? null;

    const look = await sb.from('admin_sessions').select('id').eq('token_hash', hashSessionToken(token)).maybeSingle();
    out.lookup = !!(look.data);

    if (ins.data) await sb.from('admin_sessions').delete().eq('id', ins.data.id); // cleanup
  } catch (e) { out.error = e.message; }
  return json(res, 200, out);
}
