# Kamya · Supabase backend (Part 1)

The site runs in **local dev-mode** (localStorage) with no backend. To make
codes, sessions, the visitor directory and wishes real + secure, deploy this
Supabase project. The **same frontend** switches over automatically once you
fill `js/config.js`.

## 0) Prerequisites
- A free Supabase project → https://supabase.com
- The Supabase CLI → https://supabase.com/docs/guides/cli

```bash
npm i -g supabase
supabase login
supabase link --project-ref YOUR_PROJECT_REF
```

## 1) Create the database
Run the migration (SQL Editor → paste `migrations/0001_init.sql`, or):
```bash
supabase db push
```

## 2) Choose the private codes and store only their HASHES
Pick a secret code for Kamya and one for MYTH. Never commit them. Get each hash:
```bash
node -e "crypto.subtle.digest('SHA-256',new TextEncoder().encode(process.argv[1])).then(b=>console.log([...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')))" "THE-KAMYA-CODE"
node -e "crypto.subtle.digest('SHA-256',new TextEncoder().encode(process.argv[1])).then(b=>console.log([...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')))" "THE-MYTH-CODE"
```

## 3) Set Edge Function secrets (server-side only)
```bash
supabase secrets set \
  SUPABASE_SERVICE_ROLE_KEY="<from Project Settings → API>" \
  KAMYA_CODE_HASH="<hash from step 2>" \
  MYTH_CODE_HASH="<hash from step 2>" \
  SESSION_SECRET="<any long random string>" \
  ALLOWED_ORIGIN="https://your-domain.example"
# (SUPABASE_URL is provided to functions automatically.)
```

## 4) Deploy the Edge Functions
```bash
supabase functions deploy role-verify visitor-register visitor-login session directory wishes wish-submit
```

## 5) Point the frontend at Supabase
Copy `js/config.example.js` → `js/config.js` and fill:
```js
SUPABASE_URL: 'https://YOUR_REF.supabase.co',
SUPABASE_ANON_KEY: '<public anon key>',   // safe for the browser
```
Leave them blank to keep local dev-mode.

## Security model
- Tables have **RLS on with no anon policies** → invisible to the anon key.
- All reads/writes go through Edge Functions using the **service-role key**
  (server-only). The browser only ever holds the **anon key**.
- Private codes are never stored raw — only sha256 hashes, and only in
  Function secrets (not the DB, not git).
- Sessions are opaque tokens; only `sha256(token)` is stored.
- The birthday gate for wishes is enforced **server-side** (Asia/Kolkata),
  so wishes can't be posted early even via direct API calls.
- Rate limiting uses a **hashed** IP+UA key — raw IPs are never stored.

## Moderation
- Hide a wish: `update birthday_wishes set is_hidden = true where id = '…';`
- Block a visitor: `update visitors set is_blocked = true where id = '…';`
