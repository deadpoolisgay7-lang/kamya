// POST { code } → verify Kamya/MYTH private code, issue a session.
// Real code hashes live in env: KAMYA_CODE_HASH, MYTH_CODE_HASH (sha256 of the code).
import { admin, clean, issueSession, json, preflight, sha256 } from "../_shared/util.ts";

Deno.serve(async (req) => {
  const pf = preflight(req); if (pf) return pf;
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const { code } = await req.json();
    const h = await sha256(clean(code, 128));
    const map: Record<string, string> = {
      kamya: Deno.env.get("KAMYA_CODE_HASH") ?? "",
      myth: Deno.env.get("MYTH_CODE_HASH") ?? "",
    };
    const role = Object.keys(map).find((r) => map[r] && map[r] === h);
    if (!role) return json({ error: "That code did not match." }, 401);
    const sb = admin();
    const token = await issueSession(sb, role, null);
    return json({ ok: true, role, token });
  } catch (_e) {
    return json({ error: "Bad request" }, 400);
  }
});
