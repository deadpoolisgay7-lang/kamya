// POST /api/admin/login { username, password } → admin cookie session.
// Creds in env: ADMIN_USERNAME, ADMIN_PASSWORD_HASH (scrypt). Rate-limited + lockout.
import { admin, checkLockout, cors, identHash, json, logEvent, methodGuard, readBody, uaHash, verifySecret } from '../_lib/util.js';
import { issueAdminSession, audit } from './_auth.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'POST')) return;
  const sb = admin();
  const id = identHash(req, 'admin');
  const lock = await checkLockout(sb, 'admin_login_fail', id, { windowMin: 15, max: 5 });
  if (lock.locked) { await logEvent(sb, 'admin_lockout', { identifier_hash: id }); return json(res, 429, { error: 'Too many attempts. Try again later.' }); }

  const b = await readBody(req);
  const user = b && typeof b.username === 'string' ? b.username : '';
  const pass = b && typeof b.password === 'string' ? b.password : '';
  const okUser = user.length && user === (process.env.ADMIN_USERNAME || '');
  const okPass = process.env.ADMIN_PASSWORD_HASH && verifySecret(pass, process.env.ADMIN_PASSWORD_HASH);
  if (!okUser || !okPass) { await logEvent(sb, 'admin_login_fail', { identifier_hash: id }); return json(res, 401, { error: 'Invalid username or password.' }); }

  try {
    const s = await issueAdminSession(sb, res, uaHash(req)); // sets cookies only on a confirmed insert
    await audit(sb, s, 'admin_login', 'admin', null, {});
    return json(res, 200, { ok: true });
  } catch (e) {
    // DB insert failed → do NOT report success and do NOT set a cookie.
    console.error('admin-login:session-store-failed', e && e.message);
    return json(res, 503, { error: 'Login is temporarily unavailable. Please try again.' });
  }
}
