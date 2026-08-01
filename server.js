/* ═══════════════════════════════════════════════════════════════
   KAMYA · single production Node server (Railway-ready)
   • Serves the static frontend + /admin
   • Mounts every existing /api handler verbatim (framework-agnostic
     (req,res) functions) — identical responses, cookies, CSRF, auth
   • Supabase service-role stays server-side only
   • Listens on process.env.PORT, binds 0.0.0.0, /health endpoint
   ═══════════════════════════════════════════════════════════════ */
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const app = express();

// Behind Railway's HTTPS proxy — trust X-Forwarded-* so Secure cookies + IPs work.
app.set('trust proxy', 1);
app.disable('x-powered-by');

// JSON body (the API handlers read req.body; small limit to reduce abuse).
app.use(express.json({ limit: '16kb' }));
app.use((err, req, res, next) => { // malformed JSON → clean 400
  if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  next(err);
});

/* ── global security headers (replicates the old vercel.json) ── */
const IS_PROD = process.env.NODE_ENV === 'production' || !!process.env.RAILWAY_ENVIRONMENT || !!process.env.RAILWAY_PROJECT_ID;
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
  "font-src https://fonts.gstatic.com; img-src 'self' data: https://*.supabase.co; connect-src 'self' https://*.supabase.co; " +
  "media-src 'self' https://*.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'";
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), interest-cohort=()');
  res.setHeader('Content-Security-Policy', CSP);
  if (IS_PROD) res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  if (req.path.startsWith('/admin') || req.path.startsWith('/api')) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cache-Control', 'no-store, max-age=0');
  }
  next();
});

/* ── health check ── */
app.get('/health', (req, res) => res.status(200).json({ ok: true, status: 'healthy', uptime: process.uptime(), time: new Date().toISOString() }));

/* ── API routes: reuse the exact handlers from /api ── */
const wrap = (h) => async (req, res) => {
  req.url = req.originalUrl; // handlers parse query via new URL(req.url, …)
  try { await h(req, res); }
  catch (e) { if (!res.headersSent) res.status(500).json({ error: 'Server error' }); }
};
async function mount(routePath, modulePath) {
  const mod = await import(modulePath);
  app.all(routePath, wrap(mod.default)); // handler does its own method + CORS + auth guarding
}

const routes = [
  ['/api/server-time', './api/server-time.js'],
  ['/api/public-settings', './api/public-settings.js'],
  ['/api/birthday-status', './api/birthday-status.js'],
  ['/api/birthday/status', './api/birthday-status.js'],
  ['/api/birthday-content', './api/birthday-content.js'],
  ['/api/birthday/photos', './api/birthday-photos.js'],
  ['/api/birthday/photo/:id', './api/birthday-photo.js'],
  ['/api/birthday/wishes', './api/birthday-wishes.js'],
  ['/api/role-verify', './api/role-verify.js'],
  ['/api/visitor-register', './api/visitor-register.js'],
  ['/api/visitor-login', './api/visitor-login.js'],
  ['/api/didi-verify', './api/didi-verify.js'],
  ['/api/directory', './api/directory.js'],
  ['/api/session', './api/session.js'],
  ['/api/logout', './api/logout.js'],
  ['/api/wishes', './api/wishes.js'],
  ['/api/wish-submit', './api/wish-submit.js'],
  ['/api/private-access', './api/private-access.js'],
  ['/api/private-space', './api/private-space.js'],
  ['/api/private-photos', './api/private-photos.js'],
  ['/api/private-photo/:id', './api/private-photo.js'],
  ['/api/private-vows', './api/private-vows.js'],
  ['/api/private-songs', './api/private-songs.js'],
  ['/api/private-song/:id', './api/private-song.js'],
  ['/api/private-cover/:id', './api/private-cover.js'],
  ['/api/admin/login', './api/admin/login.js'],
  ['/api/admin/session', './api/admin/session.js'],
  ['/api/admin/logout', './api/admin/logout.js'],
  ['/api/admin/dashboard', './api/admin/dashboard.js'],
  ['/api/admin/visitors', './api/admin/visitors.js'],
  ['/api/admin/wishes', './api/admin/wishes.js'],
  ['/api/admin/sessions', './api/admin/sessions.js'],
  ['/api/admin/settings', './api/admin/settings.js'],
  ['/api/admin/security', './api/admin/security.js'],
  ['/api/admin/code-rotate', './api/admin/code-rotate.js'],
  ['/api/admin/audit', './api/admin/audit.js'],
  ['/api/admin/diag', './api/admin/diag.js'],
  ['/api/admin/birthday-preview/start', './api/admin/birthday-preview.js'],
  ['/api/admin/birthday-preview/stop', './api/admin/birthday-preview.js'],
  ['/api/admin/birthday-preview/status', './api/admin/birthday-preview.js'],
  ['/api/admin/birthday-preview/clear-test', './api/admin/birthday-preview.js'],
  ['/api/admin/birthday-photos', './api/admin/birthday-photos.js'],
  ['/api/admin/birthday-photos/update', './api/admin/birthday-photos.js'],
  ['/api/admin/birthday-photos/toggle', './api/admin/birthday-photos.js'],
  ['/api/admin/birthday-photos/reorder', './api/admin/birthday-photos.js'],
  ['/api/admin/birthday-photos/register', './api/admin/birthday-photos.js'],
  ['/api/admin/birthday-photos/replace', './api/admin/birthday-photos.js'],
  ['/api/admin/birthday-photos/delete', './api/admin/birthday-photos.js'],
  ['/api/admin/birthday-test-wishes/delete-all', './api/admin/birthday-photos.js'],
  ['/api/admin/vows', './api/admin/vows.js'],
  ['/api/admin/vows/entry-add', './api/admin/vows.js'],
  ['/api/admin/vows/entry-update', './api/admin/vows.js'],
  ['/api/admin/vows/entry-delete', './api/admin/vows.js'],
  ['/api/admin/vows/entry-reorder', './api/admin/vows.js'],
  ['/api/admin/vows/shayari-add', './api/admin/vows.js'],
  ['/api/admin/vows/shayari-update', './api/admin/vows.js'],
  ['/api/admin/vows/shayari-delete', './api/admin/vows.js'],
  ['/api/admin/vows/shayari-reorder', './api/admin/vows.js'],
  ['/api/admin/songs', './api/admin/songs.js'],
  ['/api/admin/songs/register', './api/admin/songs.js'],
  ['/api/admin/songs/update', './api/admin/songs.js'],
  ['/api/admin/songs/toggle', './api/admin/songs.js'],
  ['/api/admin/songs/reorder', './api/admin/songs.js'],
  ['/api/admin/songs/delete', './api/admin/songs.js'],
];

/* ── static frontend (explicit allow-list — never serves .env, api src, package.json, etc.) ── */
const staticOpts = { dotfiles: 'ignore', index: false, redirect: false };
app.use('/js', express.static(path.join(ROOT, 'js'), staticOpts));
app.use('/css', express.static(path.join(ROOT, 'css'), staticOpts));
app.use('/assets', express.static(path.join(ROOT, 'assets'), staticOpts));

// /admin (no slash ONLY) → /admin/ so relative assets resolve under /admin/, then serve the folder.
// Regex matches exactly "/admin" (not "/admin/") to avoid a redirect loop.
app.get(/^\/admin$/, (req, res) => res.redirect(301, '/admin/'));
app.use('/admin', express.static(path.join(ROOT, 'admin'), { dotfiles: 'ignore', index: 'index.html', redirect: false }));

app.get('/', (req, res) => res.sendFile(path.join(ROOT, 'index.html')));

const ROOT_FILES = new Set(['favicon.ico', 'favicon.svg', 'manifest.json', 'robots.txt', 'sitemap.xml']);
app.get('/:file', (req, res, next) => {
  if (ROOT_FILES.has(req.params.file)) return res.sendFile(path.join(ROOT, req.params.file));
  next();
});

/* ── boot ── */
const PORT = process.env.PORT || 3000;
async function start() {
  for (const [p, m] of routes) await mount(p, m);
  app.use((req, res) => res.status(404).json({ error: 'Not found' })); // JSON 404 fallback
  app.listen(PORT, '0.0.0.0', () => console.log(`Kamya server listening on 0.0.0.0:${PORT}`));
}
start().catch((e) => { console.error('Failed to start:', e); process.exit(1); });
