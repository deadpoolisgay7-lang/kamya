// POST /api/wish-submit { name, message, website(honeypot) }
// Server-enforced birthday gate + sanitize + limits + rate-limit + honeypot.
import { admin, between, birthdayStatus, checkLockout, cors, identHash, json, logEvent, methodGuard, readBody, sessionRow } from './_lib/util.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'POST')) return;
  const sb = admin();

  const bday = await birthdayStatus(sb, req); // honours a valid preview cookie
  // Locked unless the day arrived OR a valid preview session is present.
  if (!bday.effectiveUnlocked) { await logEvent(sb, 'wish_before_unlock', { identifier_hash: identHash(req, 'wish') }); return json(res, 403, { error: 'Wishes open on her birthday. 🎀' }); }
  // In preview (not yet public): only allowed if the admin enabled test wishes; such wishes are flagged is_test.
  const isTest = bday.previewUnlocked && !bday.publicUnlocked;
  if (isTest && !bday.allowTestWishes) { return json(res, 403, { error: 'Wish submission opens on 13 August.' }); }

  const b = await readBody(req);
  if (!b) return json(res, 400, { error: 'Invalid request.' });
  if (b.website) return json(res, 200, { ok: true }); // honeypot → silently drop

  const name = between(b.name, 2, 40);
  const message = between(b.message, 3, 280);
  if (!name) return json(res, 400, { error: 'Name must be 2–40 characters.' });
  if (!message) return json(res, 400, { error: 'Wish must be 3–280 characters.' });

  const id = identHash(req, 'wish');
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { data: recent } = await sb.from('birthday_wishes').select('created_at').eq('client_hash', id).gte('created_at', since).order('created_at', { ascending: false });
  if (recent && recent.length) {
    if (Date.now() - new Date(recent[0].created_at).getTime() < 15_000) return json(res, 429, { error: 'Slow down a moment 🌸 try again shortly.' });
    if (recent.length >= 6) return json(res, 429, { error: 'That’s plenty of wishes for now 💐' });
  }

  const row = await sessionRow(sb, req);
  const { error } = await sb.from('birthday_wishes').insert({ display_name: name, message, client_hash: id, visitor_id: row ? row.visitor_id : null, is_test: isTest, is_approved: true, is_hidden: false });
  if (error) return json(res, 500, { error: 'Could not save your wish.' });
  return json(res, 200, { ok: true, test: isTest });
}
