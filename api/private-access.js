// GET /api/private-access → server-side guard for the MYTH (Part 2) area.
//   401 if unauthenticated · 403 if authenticated with the wrong role.
// Returns only a placeholder for Part 1 — no private content is served yet.
import { admin, cors, json, methodGuard, sessionRow } from './_lib/util.js';

const ALLOWED = new Set(['kamya', 'myth']);

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  const row = await sessionRow(admin(), req);
  if (!row) return json(res, 401, { error: 'Sign in first.' });
  if (!ALLOWED.has(row.private_role)) return json(res, 403, { error: 'Not permitted.' });
  return json(res, 200, { ok: true, area: 'part2', title: 'Part 2 is being prepared…', body: 'This space will hold Kamya and MYTH’s private memories.' });
}
