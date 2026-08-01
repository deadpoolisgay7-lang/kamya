// GET /api/private-space → Our Space content (MYTH / Kamya only, server-verified).
//   401 if unauthenticated · 403 if the wrong role. Returns plain text fields;
//   the frontend escapes + formats them (never raw HTML).
import { admin, cors, json, methodGuard, sessionRow } from './_lib/util.js';

const ALLOWED = new Set(['kamya', 'myth']);
const KEYS = [
  'ourspace_declaration', 'ourspace_possessiveness', 'ourspace_insecurities', 'ourspace_target_date',
  'howwemet_ch1_title', 'howwemet_ch1_body', 'howwemet_ch2_title', 'howwemet_ch2_body', 'howwemet_ch3_title', 'howwemet_ch3_body',
];
const DEFAULT_TARGET = '2033-08-13T00:00:00+05:30';
const DEF_TITLES = { howwemet_ch1_title: 'First Spark', howwemet_ch2_title: 'The Realisation: When “I” Became “We”', howwemet_ch3_title: 'The Horizon' };

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  const sb = admin();
  const row = await sessionRow(sb, req);
  if (!row) return json(res, 401, { error: 'Sign in first.' });
  if (!ALLOWED.has(row.private_role)) return json(res, 403, { error: 'Not permitted.' });

  const map = {};
  try {
    const { data } = await sb.from('site_settings').select('key, value').in('key', KEYS);
    (data || []).forEach((r) => { map[r.key] = typeof r.value === 'string' ? r.value : (r.value == null ? '' : String(r.value)); });
  } catch (e) {}
  return json(res, 200, {
    declaration: map.ourspace_declaration || '',
    possessiveness: map.ourspace_possessiveness || '',
    insecurities: map.ourspace_insecurities || '',
    targetDate: map.ourspace_target_date || DEFAULT_TARGET,
    howwemet: {
      ch1: { title: map.howwemet_ch1_title || DEF_TITLES.howwemet_ch1_title, body: map.howwemet_ch1_body || '' },
      ch2: { title: map.howwemet_ch2_title || DEF_TITLES.howwemet_ch2_title, body: map.howwemet_ch2_body || '' },
      ch3: { title: map.howwemet_ch3_title || DEF_TITLES.howwemet_ch3_title, body: map.howwemet_ch3_body || '' },
    },
  });
}
