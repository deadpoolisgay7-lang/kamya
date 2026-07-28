// GET /api/birthday-status → authoritative unlock state (public + preview).
// Safe fields only; the preview cookie (if present & valid) flips previewUnlocked.
import { admin, birthdayStatus, cors, json, methodGuard } from './_lib/util.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  try {
    const s = await birthdayStatus(admin(), req);
    return json(res, 200, {
      serverTime: s.serverTime, unlockAt: new Date(s.unlockAt).toISOString(),
      publicUnlocked: s.publicUnlocked, previewUnlocked: s.previewUnlocked, effectiveUnlocked: s.effectiveUnlocked,
      previewExpiresAt: s.previewExpiresAt, previewScope: s.previewScope, allowTestWishes: s.allowTestWishes,
      isBirthdayOrAfter: s.isBirthdayOrAfter, unlocked: s.effectiveUnlocked,
    });
  } catch {
    return json(res, 200, { serverTime: new Date().toISOString(), unlockAt: '2026-08-13T00:00:00+05:30', publicUnlocked: false, previewUnlocked: false, effectiveUnlocked: false, isBirthdayOrAfter: false, unlocked: false });
  }
}
