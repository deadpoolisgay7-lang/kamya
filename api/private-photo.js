// GET /api/private-photo/:id → image bytes for the Moments gallery, GATED (MYTH/Kamya).
//   401 unauthenticated · 403 wrong role. Production → short-lived Supabase signed URL;
//   local/dev → streams from server_private/birthday/. Always no-store (private).
import fs from 'node:fs';
import path from 'node:path';
import { admin, cors, json, methodGuard, secure, sessionRow } from './_lib/util.js';
import { resolvePhoto } from './_lib/photos.js';

const ALLOWED = new Set(['kamya', 'myth']);
const SAFE = /^[a-zA-Z0-9._-]+\.(jpe?g|png|webp)$/i; // basename allow-list (blocks traversal)
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  const sb = admin();
  const row = await sessionRow(sb, req);
  if (!row) return json(res, 401, { error: 'Sign in first.' });
  if (!ALLOWED.has(row.private_role)) return json(res, 403, { error: 'Not permitted.' });

  const id = req.params && req.params.id ? req.params.id : decodeURIComponent((req.url.split('?')[0].split('/').pop()) || '');
  const storagePath = await resolvePhoto(sb, id);
  if (!storagePath) return json(res, 404, { error: 'Not found.' });
  const base = path.basename(storagePath);
  if (!SAFE.test(base) || base.includes('..')) return json(res, 404, { error: 'Not found.' });

  const bucket = process.env.BIRTHDAY_BUCKET;
  if (bucket && sb.storage) {
    try {
      const { data, error } = await sb.storage.from(bucket).createSignedUrl(storagePath, 60);
      if (!error && data && data.signedUrl) { secure(res); res.setHeader('Cache-Control', 'private, no-store'); return res.redirect(302, data.signedUrl); }
    } catch { /* fall through to local */ }
  }

  const ext = base.split('.').pop().toLowerCase();
  const file = path.join(process.cwd(), 'server_private', 'birthday', base);
  try {
    const buf = await fs.promises.readFile(file);
    secure(res);
    res.setHeader('Content-Type', MIME[ext] || 'image/jpeg');
    res.setHeader('Cache-Control', 'private, no-store'); // MYTH-only — never cache
    return res.status(200).end(buf);
  } catch { return json(res, 404, { error: 'Not found.' }); }
}
