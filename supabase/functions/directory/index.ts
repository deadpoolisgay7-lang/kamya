// GET → public visitor directory (names only). Didi is fixed in the UI.
import { admin, json, preflight } from "../_shared/util.ts";

Deno.serve(async (req) => {
  const pf = preflight(req); if (pf) return pf;
  const sb = admin();
  const { data } = await sb.from("visitors")
    .select("display_name, role")
    .eq("is_approved", true).eq("is_blocked", false)
    .in("role", ["bhaiya", "female_friend"])
    .order("created_at", { ascending: true });
  const rows = data ?? [];
  return json({
    bhaiyas: rows.filter((r) => r.role === "bhaiya").map((r) => r.display_name),
    females: rows.filter((r) => r.role === "female_friend").map((r) => r.display_name),
  });
});
