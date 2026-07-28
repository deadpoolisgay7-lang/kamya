# About Kamya

A dark, romantic (Midnight Velvet & Rose Gold) profile experience:
**loader → intro → role verification → public profile → (MYTH gateway | birthday)**,
plus a secure **/admin** panel. Frontend is plain HTML/CSS/JS. Production data,
auth, sessions and moderation run on a **same-origin Vercel `/api`** that talks to
**Supabase** with the service-role key server-side. **No secret ever reaches the browser.**

## Role flow (important)
- **Kamya** and **MYTH** each verify with their **own private code**, then enter the
  **same** public profile. The UI shows *"You are Kamya 🎀"* or *"You are MYTH 🖤"*, and
  **both** see the private **MYTH** gateway button + Part 2 placeholder. There is **one**
  public profile — not two.
- **Bhaiya / Female Friend**: enter a name → get a one-time **name code** → return later with it.
- **Didi**: Urvashi-only, verified by a **private Didi code** (never a name). Public Didi is fixed:
  *"URVASHI 🎀 — her only Didi 🫠"*.
- **Male Friend**: blocked. **Unknown**: continues anonymously, never sees MYTH.
- The MYTH area is guarded **server-side** (`/api/private-access`): `401` if unauthenticated,
  `403` if the wrong role — not just hidden in CSS.

## Two run modes
- **Localhost → dev-mode** (localStorage simulation, `DEV PREVIEW` badge). Test codes: `kamya`,
  `myth`, `urvashi` (Didi). Never active on a real host.
- **Any real host → production**: same-origin `/api` + Secure HttpOnly cookies. No localStorage auth,
  no silent dev fallback.

---

## 1) Local preview (no backend needed)
```powershell
cd "F:\TEST\PROJECTS\Bday\kamya"
python -m http.server 5500
# open http://localhost:5500  → dev-mode with the DEV PREVIEW panel
```

## 2) Create Supabase + run migrations
```powershell
npm i -g supabase
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push   # runs 0001, 0002, 0003
```

## 3) Generate secure hashes (scrypt)
```powershell
node scripts/hash.mjs "YOUR-KAMYA-CODE"     # → KAMYA_CODE_HASH
node scripts/hash.mjs "YOUR-MYTH-CODE"      # → MYTH_CODE_HASH
node scripts/hash.mjs "YOUR-DIDI-CODE"      # → DIDI_CODE_HASH
node scripts/hash.mjs "YOUR-ADMIN-PASSWORD" # → ADMIN_PASSWORD_HASH
```

## 4) Set environment variables (Vercel → Settings → Environment Variables)
See `.env.example`. Required:
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `KAMYA_CODE_HASH`, `MYTH_CODE_HASH`,
`DIDI_CODE_HASH`, `SESSION_SECRET`, `RATE_LIMIT_SECRET`,
`ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `ADMIN_SESSION_SECRET`, `ALLOWED_ORIGINS`.
**Never** put any of these in the frontend, git, or the README.

## 5) Run locally with the real server (same as production)
```powershell
npm install
npm start            # → http://localhost:3000  (or $env:PORT)
```
One Express server (`server.js`) serves the frontend + `/admin` and mounts every `/api/*`
route. It binds `0.0.0.0:$PORT`, exposes `/health`, sets security headers (CSP, HSTS, nosniff,
frame-ancestors none, `/admin`+`/api` noindex), and never serves `.env`, `package.json`,
`server.js`, or `api/` source.

## 6) Deploy to Railway
```powershell
npm i -g @railway/cli
railway login
railway init            # or link an existing project
railway up              # build + deploy (Nixpacks → npm start)
```
- Set the env vars (below) in **Railway → Variables**. Add `NODE_ENV=production`.
- `railway.json` sets `startCommand: npm start` and `healthcheckPath: /health`.
- **HTTPS cookies:** the server calls `app.set('trust proxy', 1)`, so Secure + SameSite=Lax
  cookies work behind Railway's TLS proxy automatically.
- **CORS:** the site is same-origin, so it "just works". Railway's public domain and any
  custom domain are auto-allowed; add extra origins via `ALLOWED_ORIGINS` (comma-separated).
- Replace `https://your-domain.example` in `index.html`, `robots.txt`, `sitemap.xml` with your
  Railway/custom domain.

> Vercel files (`vercel.json`, `.vercelignore`) are kept but unused on Railway — they don't
> conflict. Delete them if you never plan to use Vercel.

## 7) Frontend config
Copy `js/config.example.js` → `js/config.js`. It holds **no secrets** — just `API_BASE` (`/api`),
optional `SITE_URL`, and `BIRTHDAY_ISO`. On Railway the frontend and API share one origin, so the
default `/api` is correct out of the box.

---

## Admin panel  ·  `/admin`
- Not linked publicly, `noindex`. Separate login (username + `ADMIN_PASSWORD_HASH`), **not**
  Kamya/MYTH/Didi codes. HttpOnly cookie session (8h), CSRF on every mutation, rate-limit + lockout.
- Tabs: **Dashboard, Visitors, Wishes, Private Sessions, Site Settings, Private Access,
  Security, Audit Log.**
- Do: approve/block/delete visitors, rename, revoke sessions; approve/hide/delete wishes (bulk);
  revoke Kamya/MYTH/Didi/all sessions; edit site settings & birthday date (with confirm + UTC preview);
  rotate Kamya/MYTH/Didi codes (scrypt, never shown); review security events; read the immutable audit log.
- Recover from admin lockout: clear recent `admin_login_fail` rows in Supabase, or run
  `select public.cleanup_expired();`. Reset admin password: regenerate `ADMIN_PASSWORD_HASH` and redeploy.

---

## Birthday (Asia/Kolkata, server-authoritative)
- Unlock: **13 Aug 2026 00:00 IST**, stored in `site_settings.birthday_iso`.
- Before unlock: age shows **14**, quote *"At 14"*, wishes rejected **server-side** (even via direct API);
  changing your PC clock or opening any old page does **not** bypass it.
- After unlock: age **15**, quote *"At 15"*, public wishes open. Wishes are sanitized, length-limited
  (name 2–40, message 3–280), rate-limited, honeypot-protected, and escaped on render.

## Security model (summary)
- Service-role key + code hashes + session secrets live **only** in Vercel env.
- Private codes: scrypt (salted, slow), constant-time compare, generic failures, lockout, no code logged.
- Sessions: opaque tokens; only `sha256(token)` stored; Secure HttpOnly SameSite=Lax cookies; CSRF double-submit.
- RLS on every table with **no** anon policies; all access via the service role in `/api`.
- Rate-limit IDs are **hashed** (IP+UA + secret) — raw IPs are never stored.
- Retired pages + the 7 private photos are moved to `private_part2/` (git-ignored, not deployed).

## Manual QA checklist
Kamya login · MYTH login · Didi code · Bhaiya register + return code · duplicate rejected ·
Male Friend blocked · Unknown continues · MYTH hidden for others · `/api/private-access` 401/403 ·
age 14 before / 15 after · wishes blocked before unlock · wish XSS escaped · admin login + lockout ·
admin CSRF rejection · visitor approve/block/delete · wish approve/hide/delete · session revoke ·
code rotate · settings update · audit entries created · mobile layouts · no console errors ·
no service-role key in the browser bundle.

---

# 🎂 Birthday journey + protected 7-photo gallery

The birthday experience is a multi-chapter journey (intro → hero → cake → letter →
**protected gallery** → reasons → moments → wish form → wishes wall → ending). It opens ONLY when
the server says so: real public unlock (13 Aug 2026, 00:00 Asia/Kolkata) **or** a valid admin
preview session. The same gate protects every birthday API — photos, wishes, everything.

## How the 7 photos are stored & authorized
- Photos are **never** in the public static folder. Metadata lives in `birthday_photos`
  (migration `0005`); the bytes live in a **private store**.
- `GET /api/birthday/photos` → gated list; each item points at `GET /api/birthday/photo/:id`.
- `GET /api/birthday/photo/:id` checks `effectiveUnlocked` (public OR valid preview):
  **401 if locked**, then serves the image via a **short-lived Supabase signed URL** (prod) or
  by **streaming from a private folder** (local). Preview images are sent `no-store` so access
  dies with the preview session.

## Local development (no Supabase Storage needed)
The 7 photos are read from `server_private/birthday/kamya-1.jpg … kamya-7.jpg` (git-ignored, never
served statically). They're already copied there from `private_part2/images/`. Nothing else to do
locally — start the server, start a preview from `/admin`, open `/#birthday`.

## Production: private Supabase Storage bucket (`birthday-private`)
1. **Create the bucket** — Supabase Dashboard → **Storage** → **New bucket** → name
   `birthday-private` → **uncheck "Public bucket"** (keep it private) → Create.
2. **Upload the 7 images** with these exact object names (they match `birthday_photos.storage_path`):
   ```
   kamya-1.jpg  kamya-2.jpg  kamya-3.jpg  kamya-4.jpg  kamya-5.jpg  kamya-6.jpg  kamya-7.jpg
   ```
   (Storage → `birthday-private` → Upload files. Or with the CLI:)
   ```powershell
   # from the folder containing the 7 files
   foreach ($n in 1..7) { supabase storage cp ".\kamya-$n.jpg" "ss:///birthday-private/kamya-$n.jpg" }
   ```
3. **Tell the server the bucket name** — add env var on Railway:
   ```
   BIRTHDAY_BUCKET=birthday-private
   ```
   With this set, `/api/birthday/photo/:id` returns a **60-second signed URL** instead of streaming.
4. **Keep it private** — do NOT toggle the bucket public and do NOT add a public storage policy.
   All access flows through the gated route + `createSignedUrl` (service-role, server-side only).
5. **Match images to gallery IDs** — the seed in `0005` maps `storage_path` → order/alt. Reorder,
   enable/disable, or rename alt text in **/admin → Birthday Preview → Birthday photos**.

## Testing the gallery security (copy-paste)
```powershell
$B="https://your-app.up.railway.app"   # or http://localhost:3000
# 1) locked (no preview): list 403, bytes 401
curl.exe -s -o NUL -w "photos=%{http_code}`n" "$B/api/birthday/photos"
curl.exe -s -o NUL -w "photo=%{http_code}`n"  "$B/api/birthday/photo/k1"
# 2) during admin preview: log in at /admin, Start preview, then in that browser the gallery loads.
#    Direct unauthorized URLs still 401/403 without the preview cookie.
# 3) after real unlock (13 Aug): photos become public automatically — no redeploy.
```

## Birthday env vars
| Var | Where | Purpose |
|-----|-------|---------|
| `BIRTHDAY_BUCKET` | Railway (optional) | Private Storage bucket name; if unset, the server streams from `server_private/birthday/` |

## New in this update
- **Migration:** `supabase/migrations/0005_birthday_journey.sql` (birthday_photos + `is_test` +
  `birthday_journey_enabled` / `birthday_gallery_enabled` / `birthday_music_enabled` settings).
- **API:** `/api/birthday/status`, `/api/birthday/photos`, `/api/birthday/photo/:id`,
  `/api/birthday/wishes`, `/api/admin/birthday-photos` (+ `/update` `/toggle` `/reorder`),
  `/api/admin/birthday-test-wishes/delete-all`.
- **CSP fix:** the pre-paint guard is now an external file (`js/preload-guard.js`) and all inline
  event handlers were removed — `script-src 'self'` stays strict (no `unsafe-inline`).
