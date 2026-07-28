// Admin birthday-photo controls. Registered at:
//   GET  /api/admin/birthday-photos                      → list (incl. disabled)
//   POST /api/admin/birthday-photos/update  { id, alt_text?, caption? }
//   POST /api/admin/birthday-photos/toggle  { id, enabled }
//   POST /api/admin/birthday-photos/reorder { order: [id, ...] }
//   POST /api/admin/birthday-test-wishes/delete-all
// Admin session required; mutations require CSRF; all actions are audited.
import fs from 'node:fs';
import path from 'node:path';
import { admin, clean, cors, json, methodGuard, readBody } from '../_lib/util.js';
import { listPhotos } from '../_lib/photos.js';
import { requireAdmin, audit } from './_auth.js';

const localPresent = (sp) => { try { return fs.existsSync(path.join(process.cwd(), 'server_private', 'birthday', path.basename(sp))); } catch { return false; } };

export default async function handler(req, res) {
  if (cors(req, res)) return;
  const sb = admin();
  const url = req.url.split('?')[0];

  // GET list
  if (req.method === 'GET') {
    if (!(await requireAdmin(sb, req, res))) return;
    const rows = await listPhotos(sb);
    return json(res, 200, {
      photos: rows.map((p) => ({ id: p.id, storage_path: p.storage_path, order: p.display_order, alt: p.alt_text, caption: p.caption || null, enabled: p.is_enabled !== false, present: localPresent(p.storage_path) })),
      bucket: process.env.BIRTHDAY_BUCKET ? 'configured' : 'local-fallback',
    });
  }

  if (methodGuard(req, res, 'POST')) return;
  const row = await requireAdmin(sb, req, res, { mutation: true }); if (!row) return;
  const b = await readBody(req) || {};

  if (url.endsWith('/birthday-test-wishes/delete-all')) {
    await sb.from('birthday_wishes').delete().eq('is_test', true);
    await audit(sb, row, 'birthday_test_wishes_delete_all', 'wish', null, {});
    return json(res, 200, { ok: true });
  }

  const action = url.split('/').pop();
  if (action === 'update') {
    if (!b.id) return json(res, 400, { error: 'Missing id.' });
    const patch = {};
    if (typeof b.alt_text === 'string') patch.alt_text = clean(b.alt_text, 120) || 'Kamya';
    if (typeof b.caption === 'string') patch.caption = clean(b.caption, 120) || null;
    if (!Object.keys(patch).length) return json(res, 400, { error: 'Nothing to update.' });
    await sb.from('birthday_photos').update(patch).eq('id', String(b.id));
    await audit(sb, row, 'birthday_photo_update', 'photo', String(b.id), Object.keys(patch));
    return json(res, 200, { ok: true });
  }
  if (action === 'toggle') {
    if (!b.id) return json(res, 400, { error: 'Missing id.' });
    await sb.from('birthday_photos').update({ is_enabled: !!b.enabled }).eq('id', String(b.id));
    await audit(sb, row, 'birthday_photo_toggle', 'photo', String(b.id), { enabled: !!b.enabled });
    return json(res, 200, { ok: true });
  }
  if (action === 'reorder') {
    if (!Array.isArray(b.order)) return json(res, 400, { error: 'order must be an array of ids.' });
    let i = 1;
    for (const id of b.order.slice(0, 50)) { await sb.from('birthday_photos').update({ display_order: i++ }).eq('id', String(id)); }
    await audit(sb, row, 'birthday_photo_reorder', 'photo', null, { count: b.order.length });
    return json(res, 200, { ok: true });
  }
  return json(res, 404, { error: 'Unknown action.' });
}
