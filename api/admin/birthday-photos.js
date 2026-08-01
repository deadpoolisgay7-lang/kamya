// Admin photo controls (birthday gallery + private Moments share one store).
//   GET  /api/admin/birthday-photos                       → list (incl. disabled + note)
//   POST /api/admin/birthday-photos/update   { id, alt_text?, caption?, note? }
//   POST /api/admin/birthday-photos/toggle   { id, enabled }
//   POST /api/admin/birthday-photos/reorder  { order: [id, ...] }
//   POST /api/admin/birthday-photos/register { storage_path, alt_text?, caption?, note? }  (add)
//   POST /api/admin/birthday-photos/replace  { id, storage_path }                          (swap file)
//   POST /api/admin/birthday-photos/delete   { id }
//   POST /api/admin/birthday-test-wishes/delete-all
// Files themselves are uploaded to the private Supabase bucket (or server_private/
// locally) via the existing storage mechanism — object keys are registered here, so no
// local filesystem path is ever hardcoded and no raw storage secret is exposed.
import fs from 'node:fs';
import path from 'node:path';
import { admin, clean, cors, json, methodGuard, readBody } from '../_lib/util.js';
import { listPhotos } from '../_lib/photos.js';
import { requireAdmin, audit } from './_auth.js';

const SAFE = /^[a-zA-Z0-9._-]+\.(jpe?g|png|webp)$/i; // object-key allow-list
const localPresent = (sp) => { try { return fs.existsSync(path.join(process.cwd(), 'server_private', 'birthday', path.basename(sp))); } catch { return false; } };
const okKey = (sp) => { const b = path.basename(String(sp || '')); return SAFE.test(b) && !b.includes('..') ? b : null; };

export default async function handler(req, res) {
  if (cors(req, res)) return;
  const sb = admin();
  const url = req.url.split('?')[0];

  if (req.method === 'GET') {
    if (!(await requireAdmin(sb, req, res))) return;
    const rows = await listPhotos(sb);
    return json(res, 200, {
      photos: rows.map((p) => ({ id: p.id, storage_path: p.storage_path, order: p.display_order, alt: p.alt_text, caption: p.caption || null, note: p.note || '', enabled: p.is_enabled !== false, present: localPresent(p.storage_path) })),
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
    if (typeof b.note === 'string') patch.note = clean(b.note, 600) || null;
    if (!Object.keys(patch).length) return json(res, 400, { error: 'Nothing to update.' });
    await sb.from('birthday_photos').update(patch).eq('id', String(b.id));
    await audit(sb, row, 'photo_update', 'photo', String(b.id), Object.keys(patch));
    return json(res, 200, { ok: true });
  }
  if (action === 'toggle') {
    if (!b.id) return json(res, 400, { error: 'Missing id.' });
    await sb.from('birthday_photos').update({ is_enabled: !!b.enabled }).eq('id', String(b.id));
    await audit(sb, row, 'photo_toggle', 'photo', String(b.id), { enabled: !!b.enabled });
    return json(res, 200, { ok: true });
  }
  if (action === 'reorder') {
    if (!Array.isArray(b.order)) return json(res, 400, { error: 'order must be an array of ids.' });
    let i = 1;
    for (const id of b.order.slice(0, 50)) { await sb.from('birthday_photos').update({ display_order: i++ }).eq('id', String(id)); }
    await audit(sb, row, 'photo_reorder', 'photo', null, { count: b.order.length });
    return json(res, 200, { ok: true });
  }
  if (action === 'register') {
    const key = okKey(b.storage_path);
    if (!key) return json(res, 400, { error: 'Provide a valid uploaded file name (jpg/png/webp).' });
    const { data: max } = await sb.from('birthday_photos').select('display_order').order('display_order', { ascending: false }).limit(1);
    const nextOrder = ((max && max[0] && max[0].display_order) || 0) + 1;
    const { error } = await sb.from('birthday_photos').insert({
      storage_path: key, display_order: nextOrder,
      alt_text: clean(b.alt_text, 120) || 'A glimpse of Kamya',
      caption: clean(b.caption, 120) || null, note: clean(b.note, 600) || null, is_enabled: true,
    });
    if (error) return json(res, 409, { error: 'That file is already registered.' });
    await audit(sb, row, 'photo_register', 'photo', key, {});
    return json(res, 200, { ok: true });
  }
  if (action === 'replace') {
    if (!b.id) return json(res, 400, { error: 'Missing id.' });
    const key = okKey(b.storage_path);
    if (!key) return json(res, 400, { error: 'Provide a valid uploaded file name (jpg/png/webp).' });
    await sb.from('birthday_photos').update({ storage_path: key }).eq('id', String(b.id));
    await audit(sb, row, 'photo_replace', 'photo', String(b.id), { key });
    return json(res, 200, { ok: true });
  }
  if (action === 'delete') {
    if (!b.id) return json(res, 400, { error: 'Missing id.' });
    await sb.from('birthday_photos').delete().eq('id', String(b.id));
    await audit(sb, row, 'photo_delete', 'photo', String(b.id), {});
    return json(res, 200, { ok: true });
  }
  return json(res, 404, { error: 'Unknown action.' });
}
