// POST /api/visitor-register { name, role } → create Bhaiya/Female Friend,
// return a one-time random name code, set a non-private cookie session.
import { admin, between, checkLockout, cors, identHash, issueSession, json, logEvent, methodGuard, newToken, readBody, sha256, uaHash } from './_lib/util.js';

const ROLES = new Set(['bhaiya', 'female_friend']); // Didi is code-only; not registerable

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'POST')) return;
  const sb = admin();
  const id = identHash(req, 'register');
  const lock = await checkLockout(sb, 'register_rl', id, { windowMin: 60, max: 10 });
  if (lock.locked) return json(res, 429, { error: 'Too many attempts. Try again later.' });

  const b = await readBody(req);
  if (!b) return json(res, 400, { error: 'Invalid request.' });
  const name = between(b.name, 2, 40);
  if (!name) return json(res, 400, { error: 'Name must be 2–40 characters.' });
  if (!ROLES.has(b.role)) return json(res, 400, { error: 'Invalid role.' });

  const { data: dup } = await sb.from('visitors').select('id').eq('role', b.role).ilike('display_name', name).maybeSingle();
  if (dup) return json(res, 409, { error: 'That name is already registered — use your name code to return.' });

  const code = newToken().slice(0, 14).toUpperCase().replace(/[^0-9A-Z]/g, 'X'); // high-entropy, non-guessable
  const nice = code.replace(/(.{4})(.{4})(.{4}).*/, '$1-$2-$3');
  const { data: v, error } = await sb.from('visitors')
    .insert({ display_name: name, role: b.role, name_code_hash: sha256(nice), last_seen_at: new Date().toISOString() })
    .select('id, display_name, role').single();
  if (error) { await logEvent(sb, 'register_error', { identifier_hash: id, metadata: { code: error.code } }); return json(res, 500, { error: 'Could not save. Try again.' }); }

  await issueSession(sb, res, b.role, v.id, uaHash(req));
  return json(res, 200, { ok: true, code: nice, visitor: { name: v.display_name, role: v.role } });
}
