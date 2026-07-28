/* ───────────────────────────────────────────────────────────────
   TEST-ONLY in-memory stand-in for the Supabase client.
   Activated ONLY when process.env.ADMIN_TEST_MEMORY === '1'.
   Lets the real handlers run end-to-end without a live database, so
   the login→session flow (hashing, insert-then-lookup, cookies) can
   be verified. NEVER used in production (guarded in util.admin()).
   ─────────────────────────────────────────────────────────────── */
import { randomUUID } from 'node:crypto';

const STORE = Object.create(null);
const table = (t) => (STORE[t] || (STORE[t] = []));

function makeBuilder(name) {
  let op = 'select', payload = null, filters = [], wantSelect = false, single = false, maybe = false, head = false, doCount = false;
  const b = {
    insert(obj) { op = 'insert'; payload = Array.isArray(obj) ? obj : [obj]; return b; },
    upsert(obj) { op = 'upsert'; payload = Array.isArray(obj) ? obj : [obj]; return b; },
    update(obj) { op = 'update'; payload = obj; return b; },
    delete() { op = 'delete'; return b; },
    select(_cols, opts) { wantSelect = true; if (opts && opts.head) head = true; if (opts && opts.count) doCount = true; return b; },
    eq(c, v) { filters.push(['eq', c, v]); return b; },
    neq(c, v) { filters.push(['neq', c, v]); return b; },
    gt(c, v) { filters.push(['gt', c, v]); return b; },
    gte(c, v) { filters.push(['gte', c, v]); return b; },
    lt(c, v) { filters.push(['lt', c, v]); return b; },
    is(c, v) { filters.push(['is', c, v]); return b; },
    in(c, v) { filters.push(['in', c, v]); return b; },
    ilike(c, v) { filters.push(['ilike', c, v]); return b; },
    order() { return b; }, range() { return b; }, limit() { return b; },
    single() { single = true; return b; },
    maybeSingle() { maybe = true; return b; },
    then(resolve, reject) { return Promise.resolve().then(run).then(resolve, reject); },
  };
  const match = (row) => filters.every(([f, c, v]) => {
    const rv = row[c];
    if (f === 'eq') return rv === v;
    if (f === 'neq') return rv !== v;
    if (f === 'is') return v === null ? (rv === null || rv === undefined) : rv === v;
    if (f === 'in') return Array.isArray(v) && v.includes(rv);
    if (f === 'gt') return new Date(rv) > new Date(v);
    if (f === 'gte') return new Date(rv) >= new Date(v);
    if (f === 'lt') return new Date(rv) < new Date(v);
    if (f === 'ilike') return String(rv).toLowerCase() === String(v).replace(/%/g, '').toLowerCase();
    return true;
  });
  function run() {
    const T = table(name);
    if (op === 'insert' || op === 'upsert') {
      const now = new Date().toISOString();
      const added = payload.map((p) => ({ id: p.id || randomUUID(), created_at: p.created_at || now, ...p }));
      added.forEach((a) => T.push(a));
      return { data: wantSelect ? (single ? added[0] : added) : null, error: null };
    }
    if (op === 'update') { T.filter(match).forEach((r) => Object.assign(r, payload)); return { data: null, error: null }; }
    if (op === 'delete') { for (let i = T.length - 1; i >= 0; i--) if (match(T[i])) T.splice(i, 1); return { data: null, error: null }; }
    // select
    const res = T.filter(match);
    if (head) return { data: null, count: res.length, error: null };
    if (maybe) return { data: res[0] || null, error: null };
    if (single) return { data: res[0] || null, error: res[0] ? null : { message: 'no rows' } };
    return { data: res, count: doCount ? res.length : undefined, error: null };
  }
  return b;
}

export function memoryClient() { return { from: (name) => makeBuilder(name) }; }
export function _resetMemory() { for (const k of Object.keys(STORE)) delete STORE[k]; }
