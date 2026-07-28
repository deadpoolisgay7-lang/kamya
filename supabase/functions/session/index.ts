// GET (header x-kamya-session) → returns the authenticated role for the token.
// Used to decide whether the MYTH button / gateway may appear.
import { admin, json, preflight, roleFromSession } from "../_shared/util.ts";

Deno.serve(async (req) => {
  const pf = preflight(req); if (pf) return pf;
  const sb = admin();
  const s = await roleFromSession(sb, req);
  if (!s) return json({ role: null });
  let name: string | null = null;
  if (s.visitor_id) {
    const { data } = await sb.from("visitors").select("display_name").eq("id", s.visitor_id).maybeSingle();
    name = data?.display_name ?? null;
  }
  return json({ role: s.private_role, visitor: name ? { name } : undefined });
});
