// POST /api/didi-verify { code } → Urvashi-only Didi login (private code).
// Gracefully locked if DIDI_CODE_HASH is not configured yet.
import { admin, checkLockout, codeHashFor, cors, identHash, issueSession, json, logEvent, methodGuard, readBody, uaHash, verifySecret } from './_lib/util.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'POST')) return;
  const sb = admin();
  const hash = await codeHashFor(sb, 'didi');
  if (!hash) return json(res, 503, { error: 'Didi access isn’t set up yet.' });

  const id = identHash(req, 'didi-code');
  const lock = await checkLockout(sb, 'didi_code_fail', id, { windowMin: 15, max: 5 });
  if (lock.locked) return json(res, 429, { error: 'Too many attempts. Try again later.' });

  const b = await readBody(req);
  if (!b || typeof b.code !== 'string') return json(res, 400, { error: 'Invalid request.' });
  if (!verifySecret(b.code, hash)) { await logEvent(sb, 'didi_code_fail', { identifier_hash: id }); return json(res, 401, { error: 'That code did not match.' }); }

  await issueSession(sb, res, 'didi', null, uaHash(req));
  return json(res, 200, { ok: true, role: 'didi', visitor: { name: 'URVASHI' } });
}
