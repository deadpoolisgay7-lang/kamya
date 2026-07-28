// GET /api/birthday/photo/:id → the actual image bytes, GATED.
//   • 401 unless public-unlocked OR a valid admin preview session.
//   • Production: short-lived Supabase Storage signed URL (BIRTHDAY_BUCKET).
//   • Local/dev: streams from server_private/birthday/ (never publicly served).
// Preview images are sent no-store so access dies with the preview session.
import fs from 'node:fs';
import path from 'node:path';
import { admin, birthdayStatus, cors, json, methodGuard, secure } from './_lib/util.js';
import { resolvePhoto } from './_lib/photos.js';

const SAFE = /^kamya-[1-7]\.jpg$/; // allow-list — blocks path traversal

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  const sb = admin();
  const bday = await birthdayStatus(sb, req);
  if (!bday.effectiveUnlocked) return json(res, 401, { error: 'Unauthorized.' });

  const id = req.params && req.params.id ? req.params.id : decodeURIComponent((req.url.split('?')[0].split('/').pop()) || '');
  const storagePath = await resolvePhoto(sb, id);
  if (!storagePath) return json(res, 404, { error: 'Not found.' });
  const base = path.basename(storagePath);
  if (!SAFE.test(base)) return json(res, 404, { error: 'Not found.' });

  // Production: signed URL from the private bucket (expires in 60s)
  const bucket = process.env.BIRTHDAY_BUCKET;
  if (bucket && sb.storage) {
    try {
      const { data, error } = await sb.storage.from(bucket).createSignedUrl(storagePath, 60);
      if (!error && data && data.signedUrl) { secure(res); res.setHeader('Cache-Control', 'private, max-age=45'); return res.redirect(302, data.signedUrl); }
    } catch { /* fall through to local */ }
  }

  // Local/dev: stream from the private folder
  const file = path.join(process.cwd(), 'server_private', 'birthday', base);
  try {
    const buf = await fs.promises.readFile(file);
    secure(res);
    res.setHeader('Content-Type', 'image/jpeg');
    // never cache preview images past the session; public images may cache briefly
    res.setHeader('Cache-Control', bday.publicUnlocked ? 'public, max-age=300' : 'private, no-store');
    return res.status(200).end(buf);
  } catch { return json(res, 404, { error: 'Not found.' }); }
}
