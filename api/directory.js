// GET /api/directory → public visitor names (Bhaiya + Female Friend). Didi is fixed in the UI.
import { admin, cors, json, methodGuard } from './_lib/util.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  const sb = admin();
  const { data } = await sb.from('visitors').select('display_name, role')
    .eq('is_approved', true).eq('is_blocked', false).in('role', ['bhaiya', 'female_friend'])
    .order('created_at', { ascending: true }).limit(500);
  const rows = data || [];
  return json(res, 200, {
    bhaiyas: rows.filter((r) => r.role === 'bhaiya').map((r) => r.display_name),
    females: rows.filter((r) => r.role === 'female_friend').map((r) => r.display_name),
  });
}
