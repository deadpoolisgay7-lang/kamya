// GET /api/birthday-content → final (Phase 2) birthday page content:
//   { title, message, fx:{cake,candles,balloons,confetti}, preview }
// GATED by birthdayStatus: served ONLY after the server-time public unlock OR a
// valid admin preview session. Before unlock it returns 403 so the private
// special message never leaks. Content is plain text; the frontend escapes it.
import { admin, birthdayStatus, cors, json, methodGuard } from './_lib/util.js';

const DEFAULT_TITLE = 'Happy Birthday Bachhaa 👀😭🫠';
const DEFAULT_MESSAGE =
  'On your birthday, I can’t give much for now, but I did everything that was possible for me.\n\n' +
  'But I promise I’ll always be here for you, my love 🫠🎀🐣\n\n' +
  'May every coming day be filled with joy, happiness, and me 👀🫠.';

const KEYS = [
  'birthday_hero_title', 'birthday_special_message',
  'birthday_fx_cake', 'birthday_fx_candles', 'birthday_fx_balloons', 'birthday_fx_confetti',
];

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  const sb = admin();
  const bday = await birthdayStatus(sb, req);
  if (!bday.effectiveUnlocked) return json(res, 403, { error: 'Locked.' }); // public OR valid preview only

  const map = {};
  try {
    const { data } = await sb.from('site_settings').select('key, value').in('key', KEYS);
    (data || []).forEach((r) => { if (r) map[r.key] = r.value; });
  } catch (e) {}

  const str = (v) => (typeof v === 'string' ? v : (v == null ? '' : String(v)));
  const bool = (v, dflt) => (v == null ? dflt : !!v); // missing setting → default (enabled)

  return json(res, 200, {
    title: str(map.birthday_hero_title).trim() || DEFAULT_TITLE,
    message: str(map.birthday_special_message).trim() || DEFAULT_MESSAGE,
    fx: {
      cake: bool(map.birthday_fx_cake, true),
      candles: bool(map.birthday_fx_candles, true),
      balloons: bool(map.birthday_fx_balloons, true),
      confetti: bool(map.birthday_fx_confetti, true),
    },
    preview: bday.previewUnlocked && !bday.publicUnlocked,
  });
}
