// GET /api/private-song/:id → audio bytes, GATED (MYTH/Kamya). 401/403 otherwise.
//   Production → short-lived Supabase signed URL (MUSIC_BUCKET, supports range).
//   Local/dev → streams from server_private/music/ WITH HTTP range (seeking).
//   Always private/no-store. Audio-only allow-list blocks executables/traversal.
import fs from 'node:fs';
import path from 'node:path';
import { admin, cors, json, methodGuard, secure, sessionRow } from './_lib/util.js';

const ALLOWED = new Set(['kamya', 'myth']);
const SAFE = /^[a-zA-Z0-9._-]+\.(mp3|m4a|ogg|oga|wav|aac|flac)$/i;
const MIME = { mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', oga: 'audio/ogg', wav: 'audio/wav', aac: 'audio/aac', flac: 'audio/flac' };

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  const sb = admin();
  const row = await sessionRow(sb, req);
  if (!row) return json(res, 401, { error: 'Sign in first.' });
  if (!ALLOWED.has(row.private_role)) return json(res, 403, { error: 'Not permitted.' });

  const id = req.params && req.params.id ? req.params.id : decodeURIComponent((req.url.split('?')[0].split('/').pop()) || '');
  let sp = null;
  try { const { data } = await sb.from('songs').select('storage_path').eq('id', String(id)).maybeSingle(); if (data) sp = data.storage_path; } catch (e) {}
  if (!sp) return json(res, 404, { error: 'Not found.' });
  const base = path.basename(sp);
  if (!SAFE.test(base) || base.includes('..')) return json(res, 404, { error: 'Not found.' });

  const bucket = process.env.MUSIC_BUCKET;
  if (bucket && sb.storage) {
    try { const { data, error } = await sb.storage.from(bucket).createSignedUrl(sp, 120); if (!error && data && data.signedUrl) { secure(res); res.setHeader('Cache-Control', 'private, no-store'); return res.redirect(302, data.signedUrl); } } catch (e) {}
  }

  const ext = base.split('.').pop().toLowerCase();
  const file = path.join(process.cwd(), 'server_private', 'music', base);
  let stat;
  try { stat = await fs.promises.stat(file); } catch { return json(res, 404, { error: 'Not found.' }); }
  secure(res);
  res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'private, no-store');
  const range = req.headers.range;
  if (range) {
    const m = /bytes=(\d+)-(\d*)/.exec(range);
    if (m) {
      const start = parseInt(m[1], 10);
      const end = m[2] ? Math.min(parseInt(m[2], 10), stat.size - 1) : stat.size - 1;
      if (start >= stat.size || start > end) { res.status(416).setHeader('Content-Range', 'bytes */' + stat.size); return res.end(); }
      res.status(206);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
      res.setHeader('Content-Length', end - start + 1);
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
  }
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Length', stat.size);
  return fs.createReadStream(file).pipe(res);
}
