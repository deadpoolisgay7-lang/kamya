// GET /api/private-songs → playlist metadata (MYTH / Kamya only).
//   401 unauthenticated · 403 wrong role. Audio/cover come from gated routes.
import { admin, cors, json, methodGuard, sessionRow } from './_lib/util.js';

const ALLOWED = new Set(['kamya', 'myth']);

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  const sb = admin();
  const row = await sessionRow(sb, req);
  if (!row) return json(res, 401, { error: 'Sign in first.' });
  if (!ALLOWED.has(row.private_role)) return json(res, 403, { error: 'Not permitted.' });

  let songs = [];
  try {
    const { data } = await sb.from('songs').select('id, title, artist, note, cover_path, display_order').eq('is_enabled', true).order('display_order', { ascending: true });
    if (data) songs = data.map((s) => ({
      id: s.id, title: s.title || 'Untitled', artist: s.artist || '', note: s.note || '', order: s.display_order,
      audioUrl: '/api/private-song/' + encodeURIComponent(s.id),
      coverUrl: s.cover_path ? '/api/private-cover/' + encodeURIComponent(s.id) : null,
    }));
  } catch (e) {}
  return json(res, 200, { songs });
}
