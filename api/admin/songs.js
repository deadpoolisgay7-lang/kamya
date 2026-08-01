// Admin CRUD for the private Musics playlist. Registered at:
//   GET  /api/admin/songs                     → list (incl. disabled)
//   POST /api/admin/songs/register { storage_path, title, artist?, cover_path?, note? }
//   POST /api/admin/songs/update   { id, title?, artist?, note?, cover_path?, storage_path? }
//   POST /api/admin/songs/toggle   { id, enabled }
//   POST /api/admin/songs/reorder  { order: [id, ...] }
//   POST /api/admin/songs/delete   { id }
// Audio + cover files are uploaded to the private bucket (or server_private/music/
// locally) via the existing storage mechanism, then registered by object key — so no
// path is hardcoded and NO executable can be registered (audio/image allow-list only).
import fs from 'node:fs';
import path from 'node:path';
import { admin, clean, cors, json, methodGuard, readBody } from '../_lib/util.js';
import { requireAdmin, audit } from './_auth.js';

const AUDIO = /^[a-zA-Z0-9._-]+\.(mp3|m4a|ogg|oga|wav|aac|flac)$/i;
const IMG = /^[a-zA-Z0-9._-]+\.(jpe?g|png|webp)$/i;
const MAX_AUDIO = 25 * 1024 * 1024; // 25 MB
const okAudio = (sp) => { const b = path.basename(String(sp || '')); return AUDIO.test(b) && !b.includes('..') ? b : null; };
const okImg = (sp) => { if (!sp) return null; const b = path.basename(String(sp)); return IMG.test(b) && !b.includes('..') ? b : null; };
const musicDir = () => path.join(process.cwd(), 'server_private', 'music');
const present = (b) => { try { return fs.existsSync(path.join(musicDir(), b)); } catch { return false; } };
// local size validation (bucket files are validated at upload time by Supabase policy)
const tooBig = (b) => { try { const f = path.join(musicDir(), b); return fs.existsSync(f) && fs.statSync(f).size > MAX_AUDIO; } catch { return false; } };

export default async function handler(req, res) {
  if (cors(req, res)) return;
  const sb = admin();
  const url = req.url.split('?')[0];

  if (req.method === 'GET') {
    if (!(await requireAdmin(sb, req, res))) return;
    const { data } = await sb.from('songs').select('id, storage_path, cover_path, title, artist, note, display_order, is_enabled').order('display_order', { ascending: true });
    return json(res, 200, {
      songs: (data || []).map((s) => ({ id: s.id, storage_path: s.storage_path, cover_path: s.cover_path || null, title: s.title, artist: s.artist || '', note: s.note || '', order: s.display_order, enabled: s.is_enabled !== false, present: present(path.basename(s.storage_path)) })),
      bucket: process.env.MUSIC_BUCKET ? 'configured' : 'local-fallback',
    });
  }

  if (methodGuard(req, res, 'POST')) return;
  const row = await requireAdmin(sb, req, res, { mutation: true }); if (!row) return;
  const b = await readBody(req) || {};
  const action = url.split('/').pop();

  if (action === 'register') {
    const audio = okAudio(b.storage_path);
    if (!audio) return json(res, 400, { error: 'Provide a valid audio file (mp3/m4a/ogg/wav/aac/flac).' });
    if (tooBig(audio)) return json(res, 413, { error: 'That audio file is too large (max 25 MB).' });
    const cover = b.cover_path ? okImg(b.cover_path) : null;
    if (b.cover_path && !cover) return json(res, 400, { error: 'Cover must be jpg/png/webp.' });
    const { data: max } = await sb.from('songs').select('display_order').order('display_order', { ascending: false }).limit(1);
    const nextOrder = ((max && max[0] && max[0].display_order) || 0) + 1;
    const { error } = await sb.from('songs').insert({ storage_path: audio, cover_path: cover, title: clean(b.title, 160) || 'Untitled', artist: clean(b.artist, 120) || null, note: clean(b.note, 600) || null, display_order: nextOrder });
    if (error) return json(res, 409, { error: 'That audio file is already registered.' });
    await audit(sb, row, 'song_register', 'song', audio, {}); return json(res, 200, { ok: true });
  }
  if (action === 'update') {
    if (!b.id) return json(res, 400, { error: 'Missing id.' });
    const patch = {};
    if (typeof b.title === 'string') patch.title = clean(b.title, 160) || 'Untitled';
    if (typeof b.artist === 'string') patch.artist = clean(b.artist, 120) || null;
    if (typeof b.note === 'string') patch.note = clean(b.note, 600) || null;
    if (typeof b.cover_path === 'string') { const c = b.cover_path ? okImg(b.cover_path) : null; if (b.cover_path && !c) return json(res, 400, { error: 'Cover must be jpg/png/webp.' }); patch.cover_path = c; }
    if (typeof b.storage_path === 'string') { const a = okAudio(b.storage_path); if (!a) return json(res, 400, { error: 'Audio must be mp3/m4a/ogg/wav/aac/flac.' }); if (tooBig(a)) return json(res, 413, { error: 'Audio too large (max 25 MB).' }); patch.storage_path = a; }
    if (!Object.keys(patch).length) return json(res, 400, { error: 'Nothing to update.' });
    await sb.from('songs').update(patch).eq('id', String(b.id));
    await audit(sb, row, 'song_update', 'song', String(b.id), Object.keys(patch)); return json(res, 200, { ok: true });
  }
  if (action === 'toggle') { if (!b.id) return json(res, 400, { error: 'Missing id.' }); await sb.from('songs').update({ is_enabled: !!b.enabled }).eq('id', String(b.id)); await audit(sb, row, 'song_toggle', 'song', String(b.id), { enabled: !!b.enabled }); return json(res, 200, { ok: true }); }
  if (action === 'reorder') { if (!Array.isArray(b.order)) return json(res, 400, { error: 'order must be an array.' }); let i = 1; for (const id of b.order.slice(0, 200)) await sb.from('songs').update({ display_order: i++ }).eq('id', String(id)); await audit(sb, row, 'song_reorder', 'song', null, { n: b.order.length }); return json(res, 200, { ok: true }); }
  if (action === 'delete') { if (!b.id) return json(res, 400, { error: 'Missing id.' }); await sb.from('songs').delete().eq('id', String(b.id)); await audit(sb, row, 'song_delete', 'song', String(b.id), {}); return json(res, 200, { ok: true }); }
  return json(res, 404, { error: 'Unknown action.' });
}
