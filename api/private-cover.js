// GET /api/private-cover/:id → song cover image, GATED (MYTH/Kamya).
import fs from 'node:fs';
import path from 'node:path';
import { admin, cors, json, methodGuard, secure, sessionRow } from './_lib/util.js';

const ALLOWED = new Set(['kamya', 'myth']);
const SAFE = /^[a-zA-Z0-9._-]+\.(jpe?g|png|webp)$/i;
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  const sb = admin();
  const row = await sessionRow(sb, req);
  if (!row) return json(res, 401, { error: 'Sign in first.' });
  if (!ALLOWED.has(row.private_role)) return json(res, 403, { error: 'Not permitted.' });

  const id = req.params && req.params.id ? req.params.id : decodeURIComponent((req.url.split('?')[0].split('/').pop()) || '');
  let cp = null;
  try { const { data } = await sb.from('songs').select('cover_path').eq('id', String(id)).maybeSingle(); if (data) cp = data.cover_path; } catch (e) {}
  if (!cp) return json(res, 404, { error: 'Not found.' });
  const base = path.basename(cp);
  if (!SAFE.test(base) || base.includes('..')) return json(res, 404, { error: 'Not found.' });

  const bucket = process.env.MUSIC_BUCKET;
  if (bucket && sb.storage) {
    try { const { data, error } = await sb.storage.from(bucket).createSignedUrl(cp, 120); if (!error && data && data.signedUrl) { secure(res); res.setHeader('Cache-Control', 'private, no-store'); return res.redirect(302, data.signedUrl); } } catch (e) {}
  }
  const ext = base.split('.').pop().toLowerCase();
  const file = path.join(process.cwd(), 'server_private', 'music', base);
  try {
    const buf = await fs.promises.readFile(file);
    secure(res); res.setHeader('Content-Type', MIME[ext] || 'image/jpeg'); res.setHeader('Cache-Control', 'private, no-store');
    return res.status(200).end(buf);
  } catch { return json(res, 404, { error: 'Not found.' }); }
}
