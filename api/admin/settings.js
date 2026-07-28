// GET  /api/admin/settings → all site settings (structured values).
// POST /api/admin/settings { key, value } → validated update (no HTML injection).
import { admin, clean, cors, json, methodGuard, readBody } from '../_lib/util.js';
import { requireAdmin, audit } from './_auth.js';

// allow-list of editable keys + validators (plain strings/booleans/ISO — never raw HTML)
const KEYS = {
  site_title: v => clean(v, 60), intro_headline: v => clean(v, 160), devotion: v => clean(v, 600),
  profile_text: v => clean(v, 600), grade: v => clean(v, 30), location: v => clean(v, 60),
  ending_quote: v => clean(v, 400), teaser_text: v => clean(v, 80), birthday_button_text: v => clean(v, 40),
  announcement: v => clean(v, 200), social_title: v => clean(v, 90), social_description: v => clean(v, 200),
  profile_image: v => clean(v, 120), site_url: v => clean(v, 120),
  maintenance_mode: v => !!v, wishes_enabled: v => !!v, directory_enabled: v => !!v, birthday_enabled: v => !!v,
  birthday_iso: v => { const s = clean(v, 40); return isNaN(Date.parse(s)) ? null : s; },
};

export default async function handler(req, res) {
  if (cors(req, res)) return;
  const sb = admin();

  if (req.method === 'GET') {
    if (!(await requireAdmin(sb, req, res))) return;
    const { data } = await sb.from('site_settings').select('key, value, updated_at');
    return json(res, 200, { settings: data || [] });
  }

  if (methodGuard(req, res, 'POST')) return;
  const row = await requireAdmin(sb, req, res, { mutation: true }); if (!row) return;
  const b = await readBody(req); if (!b || !KEYS[b.key]) return json(res, 400, { error: 'Unknown setting.' });
  const val = KEYS[b.key](b.value);
  if (val === null) return json(res, 400, { error: 'Invalid value.' });
  await sb.from('site_settings').upsert({ key: b.key, value: val, updated_at: new Date().toISOString(), updated_by_admin_session_id: row.id });
  await audit(sb, row, 'settings_update', 'setting', b.key, { key: b.key });
  return json(res, 200, { ok: true });
}
