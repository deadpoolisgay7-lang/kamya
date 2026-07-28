// Shared helpers for all Kamya Edge Functions (Deno / Supabase runtime).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export const CORS = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-kamya-session",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}
export function preflight(req: Request) {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  return null;
}

// Service-role client — bypasses RLS. NEVER expose this key to the browser.
export function admin() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
}

export async function sha256(str: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Opaque session token (returned once) + its hash (stored).
export function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// A random visitor name-code like  K7QF-3M9X-2R6T  (Crockford base32).
export function newNameCode() {
  const alpha = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
  const raw = crypto.getRandomValues(new Uint8Array(12));
  let out = "";
  for (let i = 0; i < 12; i++) {
    out += alpha[raw[i] % alpha.length];
    if (i % 4 === 3 && i < 11) out += "-";
  }
  return out;
}

export const clean = (s: unknown, max: number) =>
  String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// Rate-limit key derived from IP+UA (hashed with a secret — raw IP is never stored).
export async function clientHash(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "0";
  const ua = req.headers.get("user-agent") ?? "";
  return await sha256((Deno.env.get("SESSION_SECRET") ?? "salt") + ip + ua);
}

export async function issueSession(sb: ReturnType<typeof admin>, role: string, visitorId: string | null) {
  const token = newToken();
  const token_hash = await sha256(token);
  const expires = new Date(Date.now() + 30 * 864e5).toISOString();
  await sb.from("private_sessions").insert({
    private_role: role, visitor_id: visitorId, session_token_hash: token_hash, expires_at: expires,
  });
  return token;
}

export async function roleFromSession(sb: ReturnType<typeof admin>, req: Request) {
  const token = req.headers.get("x-kamya-session");
  if (!token) return null;
  const hash = await sha256(token);
  const { data } = await sb
    .from("private_sessions")
    .select("private_role, expires_at, revoked_at, visitor_id")
    .eq("session_token_hash", hash)
    .maybeSingle();
  if (!data || data.revoked_at || new Date(data.expires_at) < new Date()) return null;
  return data;
}
