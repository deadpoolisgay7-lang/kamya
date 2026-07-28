// GET /api/server-time → authoritative time + birthday status (Asia/Kolkata).
import { admin, birthdayStatus, cors, json, methodGuard } from './_lib/util.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  try {
    const s = await birthdayStatus(admin(), req); // req → honours a valid preview cookie
    return json(res, 200, s);
  } catch { return json(res, 200, { now: Date.now(), unlockAt: new Date('2026-08-13T00:00:00+05:30').getTime(), unlocked: false, isBirthdayOrAfter: false }); }
}
