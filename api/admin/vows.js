// Admin CRUD for Vows & Words. Registered at:
//   GET  /api/admin/vows                        → list entries + shayaris
//   POST /api/admin/vows/entry-add    { title, formula?, description? }
//   POST /api/admin/vows/entry-update { id, title?, formula?, description? }
//   POST /api/admin/vows/entry-delete { id }
//   POST /api/admin/vows/entry-reorder{ order: [id, ...] }
//   POST /api/admin/vows/shayari-add    { category, text, meaning? }
//   POST /api/admin/vows/shayari-update { id, category?, text?, meaning? }
//   POST /api/admin/vows/shayari-delete { id }
//   POST /api/admin/vows/shayari-reorder{ order: [id, ...] }
// Admin session + CSRF required; audited. Text stays plain (escaped on render).
import { admin, clean, cors, json, methodGuard, readBody } from '../_lib/util.js';
import { requireAdmin, audit } from './_auth.js';

const CATS = new Set(['Irreplaceability', 'Devotion & Belonging', 'Eternal Presence', 'Destiny']);
// keep newlines, drop other control chars, cap length
function multiline(v, max) {
  const kept = Array.from(String(v == null ? '' : v)).filter((ch) => { const c = ch.charCodeAt(0); return c === 10 || c >= 32; }).join('');
  return kept.replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
}

async function reorder(sb, table, ids) { let i = 1; for (const id of (ids || []).slice(0, 100)) await sb.from(table).update({ display_order: i++ }).eq('id', String(id)); }

export default async function handler(req, res) {
  if (cors(req, res)) return;
  const sb = admin();
  const url = req.url.split('?')[0];

  if (req.method === 'GET') {
    if (!(await requireAdmin(sb, req, res))) return;
    const { data: entries } = await sb.from('vow_entries').select('id, title, formula, description, display_order, is_enabled').order('display_order', { ascending: true });
    const { data: shayaris } = await sb.from('shayaris').select('id, category, text_original, meaning_english, display_order, is_enabled').order('display_order', { ascending: true });
    return json(res, 200, { entries: entries || [], shayaris: shayaris || [], categories: [...CATS] });
  }

  if (methodGuard(req, res, 'POST')) return;
  const row = await requireAdmin(sb, req, res, { mutation: true }); if (!row) return;
  const b = await readBody(req) || {};
  const action = url.split('/').pop();
  const nextOrder = async (table) => { const { data } = await sb.from(table).select('display_order').order('display_order', { ascending: false }).limit(1); return ((data && data[0] && data[0].display_order) || 0) + 1; };

  // ── geometry entries ──
  if (action === 'entry-add') {
    const { error } = await sb.from('vow_entries').insert({ title: clean(b.title, 120) || 'Untitled', formula: multiline(b.formula, 200) || null, description: multiline(b.description, 4000) || null, display_order: await nextOrder('vow_entries') });
    if (error) return json(res, 500, { error: 'Could not add.' });
    await audit(sb, row, 'vow_entry_add', 'vow', null, {}); return json(res, 200, { ok: true });
  }
  if (action === 'entry-update') {
    if (!b.id) return json(res, 400, { error: 'Missing id.' });
    const patch = {};
    if (typeof b.title === 'string') patch.title = clean(b.title, 120) || 'Untitled';
    if (typeof b.formula === 'string') patch.formula = multiline(b.formula, 200) || null;
    if (typeof b.description === 'string') patch.description = multiline(b.description, 4000) || null;
    if (!Object.keys(patch).length) return json(res, 400, { error: 'Nothing to update.' });
    await sb.from('vow_entries').update(patch).eq('id', String(b.id));
    await audit(sb, row, 'vow_entry_update', 'vow', String(b.id), Object.keys(patch)); return json(res, 200, { ok: true });
  }
  if (action === 'entry-delete') { if (!b.id) return json(res, 400, { error: 'Missing id.' }); await sb.from('vow_entries').delete().eq('id', String(b.id)); await audit(sb, row, 'vow_entry_delete', 'vow', String(b.id), {}); return json(res, 200, { ok: true }); }
  if (action === 'entry-reorder') { if (!Array.isArray(b.order)) return json(res, 400, { error: 'order must be an array.' }); await reorder(sb, 'vow_entries', b.order); await audit(sb, row, 'vow_entry_reorder', 'vow', null, { n: b.order.length }); return json(res, 200, { ok: true }); }

  // ── shayaris ──
  if (action === 'shayari-add') {
    const cat = CATS.has(b.category) ? b.category : 'Devotion & Belonging';
    const text = multiline(b.text, 1200); if (!text) return json(res, 400, { error: 'Shayari text is required.' });
    const { error } = await sb.from('shayaris').insert({ category: cat, text_original: text, meaning_english: multiline(b.meaning, 1200) || null, display_order: await nextOrder('shayaris') });
    if (error) return json(res, 500, { error: 'Could not add.' });
    await audit(sb, row, 'shayari_add', 'shayari', null, { cat }); return json(res, 200, { ok: true });
  }
  if (action === 'shayari-update') {
    if (!b.id) return json(res, 400, { error: 'Missing id.' });
    const patch = {};
    if (typeof b.category === 'string' && CATS.has(b.category)) patch.category = b.category;
    if (typeof b.text === 'string') patch.text_original = multiline(b.text, 1200);
    if (typeof b.meaning === 'string') patch.meaning_english = multiline(b.meaning, 1200) || null;
    if (!Object.keys(patch).length) return json(res, 400, { error: 'Nothing to update.' });
    await sb.from('shayaris').update(patch).eq('id', String(b.id));
    await audit(sb, row, 'shayari_update', 'shayari', String(b.id), Object.keys(patch)); return json(res, 200, { ok: true });
  }
  if (action === 'shayari-delete') { if (!b.id) return json(res, 400, { error: 'Missing id.' }); await sb.from('shayaris').delete().eq('id', String(b.id)); await audit(sb, row, 'shayari_delete', 'shayari', String(b.id), {}); return json(res, 200, { ok: true }); }
  if (action === 'shayari-reorder') { if (!Array.isArray(b.order)) return json(res, 400, { error: 'order must be an array.' }); await reorder(sb, 'shayaris', b.order); await audit(sb, row, 'shayari_reorder', 'shayari', null, { n: b.order.length }); return json(res, 200, { ok: true }); }

  return json(res, 404, { error: 'Unknown action.' });
}
