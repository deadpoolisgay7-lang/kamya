// GET /api/admin/dashboard → summary counts + recent activity (safe fields only).
import { admin, birthdayStatus, cors, json, methodGuard, IS_PROD } from '../_lib/util.js';
import { requireAdmin } from './_auth.js';

const count = async (sb, table, filt) => { let q = sb.from(table).select('id', { count: 'exact', head: true }); (filt || []).forEach(([c, v]) => q = q.eq(c, v)); const { count } = await q; return count || 0; };

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (methodGuard(req, res, 'GET')) return;
  const sb = admin();
  if (!(await requireAdmin(sb, req, res))) return;

  const nowIso = new Date().toISOString();
  const [visitors, bhaiyas, females, approved, blocked, wishes, visible, hidden] = await Promise.all([
    count(sb, 'visitors'), count(sb, 'visitors', [['role', 'bhaiya']]), count(sb, 'visitors', [['role', 'female_friend']]),
    count(sb, 'visitors', [['is_approved', true]]), count(sb, 'visitors', [['is_blocked', true]]),
    count(sb, 'birthday_wishes'), count(sb, 'birthday_wishes', [['is_approved', true], ['is_hidden', false]]), count(sb, 'birthday_wishes', [['is_hidden', true]]),
  ]);
  const activeSess = async (role) => { const { count } = await sb.from('private_sessions').select('id', { count: 'exact', head: true }).eq('private_role', role).is('revoked_at', null).gt('expires_at', nowIso); return count || 0; };
  const [kamyaS, mythS, didiS] = await Promise.all([activeSess('kamya'), activeSess('myth'), activeSess('didi')]);
  const { count: failed } = await sb.from('security_events').select('id', { count: 'exact', head: true }).eq('event_type', 'private_code_fail').gte('created_at', new Date(Date.now() - 864e5).toISOString());
  const bday = await birthdayStatus(sb);

  const recent = async (t, cols, ord) => (await sb.from(t).select(cols).order(ord, { ascending: false }).limit(8)).data || [];
  const recentVisitors = (await recent('visitors', 'display_name, role, created_at, is_approved, is_blocked', 'created_at'));
  const recentWishes = (await recent('birthday_wishes', 'display_name, message, created_at, is_approved, is_hidden', 'created_at')).map(w => ({ name: w.display_name, message: w.message, created_at: w.created_at, is_approved: w.is_approved, is_hidden: w.is_hidden }));
  const recentEvents = (await recent('security_events', 'event_type, role, created_at', 'created_at'));
  const recentAudit = (await recent('admin_audit_logs', 'action, target_type, created_at, safe_summary', 'created_at'));

  return json(res, 200, {
    counts: { visitors, bhaiyas, females, approved, blocked, wishes, visible, hidden, kamyaSessions: kamyaS, mythSessions: mythS, didiSessions: didiS, failedPrivate24h: failed || 0 },
    birthday: bday, serverTime: nowIso, mode: IS_PROD ? 'production' : 'development',
    didiConfigured: !!process.env.DIDI_CODE_HASH,
    recent: { visitors: recentVisitors, wishes: recentWishes, events: recentEvents, audit: recentAudit },
  });
}
