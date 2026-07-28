// GET → approved, non-hidden birthday wishes (sanitized fields only).
import { admin, json, preflight } from "../_shared/util.ts";

Deno.serve(async (req) => {
  const pf = preflight(req); if (pf) return pf;
  const sb = admin();
  const { data } = await sb.from("birthday_wishes")
    .select("display_name, message, created_at")
    .eq("is_approved", true).eq("is_hidden", false)
    .order("created_at", { ascending: false })
    .limit(200);
  return json({ wishes: (data ?? []).map((w) => ({ name: w.display_name, message: w.message, created_at: w.created_at })) });
});
