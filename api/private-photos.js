// GET /api/private-photos → Moments gallery metadata (MYTH / Kamya only).
//   401 unauthenticated · 403 wrong role. Reuses the birthday_photos store.
//   Each photo carries a private `note`; bytes come from the gated photo route.
import { admin, cors, json, methodGuard, sessionRow } from './_lib/util.js';
import { listPhotos } from './_lib/photos.js';

const ALLOWED = new Set(['kamya', 'myth']);

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  const sb = admin();
  const row = await sessionRow(sb, req);
  if (!row) return json(res, 401, { error: 'Sign in first.' });
  if (!ALLOWED.has(row.private_role)) return json(res, 403, { error: 'Not permitted.' });

  const rows = (await listPhotos(sb)).filter((p) => p.is_enabled !== false);
  return json(res, 200, {
    photos: rows.map((p) => ({
      id: p.id, order: p.display_order, alt: p.alt_text || 'A glimpse of Kamya',
      caption: p.caption || null, note: p.note || '',
      url: '/api/private-photo/' + encodeURIComponent(p.id),
    })),
  });
}
