// GET  /api/admin/settings → all site settings (structured values).
// POST /api/admin/settings { key, value } → validated update (no HTML injection).
import { admin, clean, cors, json, methodGuard, readBody } from '../_lib/util.js';
import { requireAdmin, audit } from './_auth.js';

// Multi-line sanitizer: keep newlines + printable chars, drop other control chars,
// collapse in-line whitespace. (No control-char regex literal → no stray bytes.)
function multiline(v, max) {
  const s = String(v == null ? '' : v);
  const kept = Array.from(s).filter((ch) => { const c = ch.charCodeAt(0); return c === 10 || c >= 32; }).join('');
  return kept.replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
}

// allow-list of editable keys + validators (plain strings/booleans/ISO — never raw HTML)
const KEYS = {
  site_title: v => clean(v, 60), intro_headline: v => clean(v, 160), devotion: v => clean(v, 600),
  profile_text: v => clean(v, 600), grade: v => clean(v, 30), location: v => clean(v, 60),
  ending_quote: v => clean(v, 400), teaser_text: v => clean(v, 80), birthday_button_text: v => clean(v, 40),
  announcement: v => clean(v, 200), social_title: v => clean(v, 90), social_description: v => clean(v, 200),
  profile_image: v => clean(v, 200), site_url: v => clean(v, 120),
  maintenance_mode: v => !!v, wishes_enabled: v => !!v, directory_enabled: v => !!v, birthday_enabled: v => !!v,
  birthday_iso: v => { const s = clean(v, 40); return isNaN(Date.parse(s)) ? null : s; },
  // Phase 1 editable content
  birthday_hero_title: v => clean(v, 60),
  featured_wish_text: v => clean(v, 120),
  featured_wish_author: v => clean(v, 40),
  // Phase 2 · Final birthday page (message is private; served only via the gated
  // /api/birthday-content route). Booleans toggle the interactive effects.
  birthday_special_message: v => multiline(v, 4000),
  birthday_fx_cake: v => !!v,
  birthday_fx_candles: v => !!v,
  birthday_fx_balloons: v => !!v,
  birthday_fx_confetti: v => !!v,
  profile_bio: v => multiline(v, 700), // empty = revert to the default bio
  // Phase 2 · Our Space (private, MYTH-only). Multiline rich text (escaped on render).
  ourspace_declaration: v => multiline(v, 4000),
  ourspace_possessiveness: v => multiline(v, 4000),
  ourspace_insecurities: v => multiline(v, 4000),
  ourspace_target_date: v => { const s = clean(v, 40); return isNaN(Date.parse(s)) ? null : s; },
  // Phase 2 · How We Met (private, MYTH-only). Titles + long multiline bodies.
  howwemet_ch1_title: v => clean(v, 80), howwemet_ch1_body: v => multiline(v, 6000),
  howwemet_ch2_title: v => clean(v, 80), howwemet_ch2_body: v => multiline(v, 6000),
  howwemet_ch3_title: v => clean(v, 80), howwemet_ch3_body: v => multiline(v, 6000),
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
