// GET /api/private-vows → "Vows & Words" content (MYTH / Kamya only).
//   401 unauthenticated · 403 wrong role. Returns plain text; the frontend
//   escapes + formats it (never raw HTML). Falls back to defaults locally.
import { admin, cors, json, methodGuard, sessionRow } from './_lib/util.js';

const ALLOWED = new Set(['kamya', 'myth']);

const DEF_ENTRIES = [
  { id: 'v1', title: 'Asymptotes & Infinity', formula: 'lim (x → ∞)  us  =  ❤', description: 'Like parallel lines in Euclidean space, some say two paths never cross—yet in our non-Euclidean universe, every coordinate I trace leads straight back to you.', order: 1 },
  { id: 'v2', title: 'The Euler Identity of My Heart', formula: 'e^(iπ) + 1 = 0', description: 'The most beautiful equation ties the wildest constants into perfect stillness. That is what you do to me—every chaos in my head resolves, every restless variable settles, and it all balances to zero the moment you are near.', order: 2 },
  { id: 'v3', title: 'The Constant', formula: 'd(us) / dt = 0', description: 'Circumstances shift, seasons turn, every variable keeps changing. You are the one term that never does—my absolute constant, the value I solve for every single day.', order: 3 },
];
const DEF_SHAYARIS = [
  { id: 's1', category: 'Irreplaceability', text: 'लाखों में एक नहीं,\nतू मेरे लिए बस ‘एक’ है।', meaning: 'Not one in a million—for me, you are simply the only one.', order: 1 },
  { id: 's2', category: 'Devotion & Belonging', text: 'तेरा होना ही मेरा पता है,\nबाकी सब तो बस ठिकाने हैं।', meaning: 'Belonging to you is my only address; everything else is just a place to stay.', order: 2 },
  { id: 's3', category: 'Eternal Presence', text: 'आँख बंद करूँ तो तू,\nखोलूँ तो भी तू ही तू।', meaning: 'Eyes shut, it is you; eyes open, still only you.', order: 3 },
  { id: 's4', category: 'Destiny', text: 'इत्तेफ़ाक़ नहीं था तू,\nलिखा हुआ था मेरे नाम।', meaning: 'You were never a coincidence—you were written in my name.', order: 4 },
];

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  const sb = admin();
  const row = await sessionRow(sb, req);
  if (!row) return json(res, 401, { error: 'Sign in first.' });
  if (!ALLOWED.has(row.private_role)) return json(res, 403, { error: 'Not permitted.' });

  let entries = DEF_ENTRIES, shayaris = DEF_SHAYARIS;
  try {
    const { data } = await sb.from('vow_entries').select('id, title, formula, description, display_order').eq('is_enabled', true).order('display_order', { ascending: true });
    if (data && data.length) entries = data.map((x) => ({ id: x.id, title: x.title || '', formula: x.formula || '', description: x.description || '', order: x.display_order }));
  } catch (e) {}
  try {
    const { data } = await sb.from('shayaris').select('id, category, text_original, meaning_english, display_order').eq('is_enabled', true).order('display_order', { ascending: true });
    if (data && data.length) shayaris = data.map((x) => ({ id: x.id, category: x.category || 'Devotion & Belonging', text: x.text_original || '', meaning: x.meaning_english || '', order: x.display_order }));
  } catch (e) {}
  return json(res, 200, { entries, shayaris });
}
