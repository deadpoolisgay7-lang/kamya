// GET /api/wishes?page=N → approved, non-hidden birthday wishes (paginated).
import { admin, cors, json, methodGuard } from './_lib/util.js';

const PAGE = 30;

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  const url = new URL(req.url, 'http://x');
  const page = Math.max(0, Math.min(200, parseInt(url.searchParams.get('page') || '0', 10) || 0));
  const from = page * PAGE;
  const sb = admin();
  const { data } = await sb.from('birthday_wishes').select('display_name, message, created_at')
    .eq('is_approved', true).eq('is_hidden', false).eq('is_test', false) // never surface preview test wishes
    .order('created_at', { ascending: false }).range(from, from + PAGE);
  const rows = data || [];
  const more = rows.length > PAGE;
  return json(res, 200, { wishes: rows.slice(0, PAGE).map((w) => ({ name: w.display_name, message: w.message, created_at: w.created_at })), page, more });
}
