// POST /api/visitor-login { code } → returning Bhaiya/Female Friend logs in.
import { admin, checkLockout, cors, identHash, issueSession, json, logEvent, methodGuard, readBody, sha256, uaHash } from './_lib/util.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'POST')) return;
  const sb = admin();
  const id = identHash(req, 'login');
  const lock = await checkLockout(sb, 'login_fail', id, { windowMin: 15, max: 8 });
  if (lock.locked) return json(res, 429, { error: 'Too many attempts. Try again later.' });

  const b = await readBody(req);
  const code = (b && typeof b.code === 'string') ? b.code.trim().toUpperCase().slice(0, 20) : '';
  if (!code) return json(res, 400, { error: 'Enter your name code.' });

  const { data: v } = await sb.from('visitors').select('id, display_name, role, is_blocked').eq('name_code_hash', sha256(code)).maybeSingle();
  if (!v || v.is_blocked) { await logEvent(sb, 'login_fail', { identifier_hash: id }); return json(res, 404, { error: 'No visitor found for that code.' }); }

  await sb.from('visitors').update({ last_seen_at: new Date().toISOString() }).eq('id', v.id);
  await issueSession(sb, res, v.role, v.id, uaHash(req));
  return json(res, 200, { ok: true, visitor: { name: v.display_name, role: v.role } });
}
