-- ═══════════════════════════════════════════════════════════════
--  KAMYA · 0006 · Our Space (private MYTH-only page content)
--  Content lives as key/value rows in the existing site_settings table
--  (same pattern as profile_bio / birthday_iso). Served ONLY through the
--  gated /api/private-space route (kamya/myth session required).
--  Additive + idempotent — safe on a fresh or existing project.
-- ═══════════════════════════════════════════════════════════════

insert into public.site_settings (key, value) values
  ('ourspace_declaration',    '""'::jsonb),
  ('ourspace_possessiveness', '""'::jsonb),
  ('ourspace_insecurities',   '""'::jsonb),
  -- ~7 years out; editable in Admin → Site Settings → Our Space
  ('ourspace_target_date',    '"2033-08-13T00:00:00+05:30"'::jsonb)
on conflict (key) do nothing;
