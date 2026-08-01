// GET /api/public-settings → the small, public-safe, admin-editable content
// the frontend applies (profile image/bio, birthday hero title, featured wish).
// Only allow-listed keys are ever returned — no private settings leak.
import { admin, cors, json, methodGuard } from './_lib/util.js';

const PUBLIC_KEYS = [
  'profile_image', 'profile_bio', 'birthday_hero_title',
  'featured_wish_text', 'featured_wish_author', 'site_title', 'announcement',
];

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  try {
    const { data } = await admin().from('site_settings').select('key, value').in('key', PUBLIC_KEYS);
    const out = {};
    (data || []).forEach((r) => { if (r && r.value != null) out[r.key] = r.value; });
    return json(res, 200, out);
  } catch { return json(res, 200, {}); }
}
