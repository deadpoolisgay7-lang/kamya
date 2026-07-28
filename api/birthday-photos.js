// GET /api/birthday/photos → enabled photo metadata (gated). Never exposes
// storage paths or signed URLs directly; each photo points at the gated route.
import { admin, birthdayStatus, cors, json, methodGuard } from './_lib/util.js';
import { listPhotos } from './_lib/photos.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  const sb = admin();
  const bday = await birthdayStatus(sb, req);
  if (!bday.effectiveUnlocked) return json(res, 403, { error: 'Locked.' }); // public OR valid preview only
  const rows = (await listPhotos(sb)).filter((p) => p.is_enabled !== false);
  return json(res, 200, {
    photos: rows.map((p) => ({
      id: p.id, order: p.display_order, alt: p.alt_text, caption: p.caption || null,
      url: '/api/birthday/photo/' + encodeURIComponent(p.id),
    })),
    preview: bday.previewUnlocked && !bday.publicUnlocked,
  });
}
