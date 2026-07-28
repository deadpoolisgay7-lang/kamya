// POST { name, role } → create a visitor (Bhaiya/Didi/Female Friend),
// return a one-time name code + session. Prevents duplicate names.
import { admin, clean, issueSession, json, newNameCode, preflight, sha256 } from "../_shared/util.ts";

const ROLES = new Set(["bhaiya", "didi", "female_friend"]);

Deno.serve(async (req) => {
  const pf = preflight(req); if (pf) return pf;
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json();
    const name = clean(body.name, 40);
    const role = String(body.role ?? "");
    if (!name) return json({ error: "Please enter a name." }, 400);
    if (!ROLES.has(role)) return json({ error: "Invalid role." }, 400);

    const sb = admin();
    // duplicate name check (case-insensitive within role)
    const { data: dup } = await sb.from("visitors")
      .select("id").eq("role", role).ilike("display_name", name).maybeSingle();
    if (dup) return json({ error: "That name is already registered — use your name code to return." }, 409);

    const code = newNameCode();
    const name_code_hash = await sha256(code);
    const { data, error } = await sb.from("visitors")
      .insert({ display_name: name, role, name_code_hash, last_seen_at: new Date().toISOString() })
      .select("id, display_name, role").single();
    if (error) return json({ error: "Could not save. Try again." }, 500);

    const token = await issueSession(sb, role, data.id);
    return json({ ok: true, code, token, visitor: { name: data.display_name, role: data.role } });
  } catch (_e) {
    return json({ error: "Bad request" }, 400);
  }
});
