// POST { name, message } → add a birthday wish.
// Server-enforced: rejected before the birthday moment (Asia/Kolkata),
// sanitized, length-limited, blank-blocked, and rate-limited.
import { admin, clean, clientHash, json, preflight, roleFromSession } from "../_shared/util.ts";

Deno.serve(async (req) => {
  const pf = preflight(req); if (pf) return pf;
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const sb = admin();

    // Birthday gate — the source of truth is on the server (site_settings).
    const { data: setting } = await sb.from("site_settings").select("value").eq("key", "birthday_iso").maybeSingle();
    const iso = (setting?.value as string) ?? "2026-08-13T00:00:00+05:30";
    if (Date.now() < new Date(iso).getTime()) {
      return json({ error: "Wishes open on her birthday. 🎀" }, 403);
    }

    const body = await req.json();
    const name = clean(body.name, 40);
    const message = clean(body.message, 280);
    if (!name || !message) return json({ error: "Both a name and a wish are needed." }, 400);

    // Rate limit: max ~1 per 15s and 6 per hour per hashed client key.
    const ch = await clientHash(req);
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { data: recent } = await sb.from("birthday_wishes")
      .select("created_at").eq("client_hash", ch).gte("created_at", since)
      .order("created_at", { ascending: false });
    if (recent && recent.length) {
      if (Date.now() - new Date(recent[0].created_at).getTime() < 15_000)
        return json({ error: "Slow down a moment 🌸 try again shortly." }, 429);
      if (recent.length >= 6) return json({ error: "That's plenty of wishes for now 💐" }, 429);
    }

    const s = await roleFromSession(sb, req);
    const { error } = await sb.from("birthday_wishes").insert({
      display_name: name, message, client_hash: ch, visitor_id: s?.visitor_id ?? null,
    });
    if (error) return json({ error: "Could not save your wish." }, 500);
    return json({ ok: true });
  } catch (_e) {
    return json({ error: "Bad request" }, 400);
  }
});
