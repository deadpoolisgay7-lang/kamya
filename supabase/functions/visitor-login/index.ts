// POST { code } → returning visitor logs in with their name code.
import { admin, clean, issueSession, json, preflight, sha256 } from "../_shared/util.ts";

Deno.serve(async (req) => {
  const pf = preflight(req); if (pf) return pf;
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const { code } = await req.json();
    const hash = await sha256(clean(code, 20).toUpperCase());
    const sb = admin();
    const { data } = await sb.from("visitors")
      .select("id, display_name, role, is_blocked")
      .eq("name_code_hash", hash).maybeSingle();
    if (!data || data.is_blocked) return json({ error: "No visitor found for that code." }, 404);

    await sb.from("visitors").update({ last_seen_at: new Date().toISOString() }).eq("id", data.id);
    const token = await issueSession(sb, data.role, data.id);
    return json({ ok: true, token, visitor: { name: data.display_name, role: data.role } });
  } catch (_e) {
    return json({ error: "Bad request" }, 400);
  }
});
