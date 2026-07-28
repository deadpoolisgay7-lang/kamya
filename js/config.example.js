/* ═══════════════════════════════════════════════════════════════
   KAMYA · frontend runtime config  (copy to js/config.js)
   ───────────────────────────────────────────────────────────────
   The browser needs NO secrets. Production auth goes through the
   same-origin serverless API (/api/*) using Secure HttpOnly cookies.
   Supabase URL / service-role / code hashes live ONLY in server env
   (Vercel Project → Settings → Environment Variables), never here.
   ═══════════════════════════════════════════════════════════════ */
window.KAMYA_CONFIG = {
  // Same-origin API base (Vercel serverless). Usually just '/api'.
  API_BASE: '/api',

  // Your canonical site URL (used for <link rel=canonical>, OG, etc.).
  // Leave '' until you have a domain — nothing breaks; placeholders stay.
  SITE_URL: '',

  // Fixed birthday moment (Asia/Kolkata). Server is the real authority.
  BIRTHDAY_ISO: '2026-08-13T00:00:00+05:30',

  // Force local dev-mode on a NON-localhost host (staging previews only).
  // Never true in production. Localhost is dev automatically.
  FORCE_DEV: false,
};
