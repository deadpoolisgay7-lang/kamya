// POST /api/role-verify { code } → verify Kamya/MYTH private code, set cookie session.
// Real codes are stored as scrypt hashes in env: KAMYA_CODE_HASH, MYTH_CODE_HASH.
import { admin, checkLockout, codeHashFor, cors, identHash, issueSession, json, logEvent, methodGuard, readBody, uaHash, verifySecret } from './_lib/util.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'POST')) return;
  const sb = admin();
  const id = identHash(req, 'private-code');
  const lock = await checkLockout(sb, 'private_code_fail', id, { windowMin: 15, max: 5 });
  if (lock.locked) return json(res, 429, { error: 'Too many attempts. Try again later.' });

  const b = await readBody(req);
  if (!b || typeof b.code !== 'string') return json(res, 400, { error: 'Invalid request.' });

  const candidates = { kamya: await codeHashFor(sb, 'kamya'), myth: await codeHashFor(sb, 'myth') };
  let role = null;
  for (const r of Object.keys(candidates)) { if (candidates[r] && verifySecret(b.code, candidates[r])) role = r; }
  if (!role) {
    await logEvent(sb, 'private_code_fail', { identifier_hash: id }); // never logs the submitted code
    return json(res, 401, { error: 'That code did not match.' });   // generic
  }
  await issueSession(sb, res, role, null, uaHash(req));
  return json(res, 200, { ok: true, role });
}
