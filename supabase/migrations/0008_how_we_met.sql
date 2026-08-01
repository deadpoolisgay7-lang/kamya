-- ═══════════════════════════════════════════════════════════════
--  KAMYA · 0008 · How We Met (private "Our Life Chapters")
--  Chapter titles + bodies as key/value rows in site_settings (served
--  ONLY via the gated /api/private-space route). Bodies start empty so
--  the frontend shows a "coming soon" placeholder until Myth writes them.
--  Additive + idempotent.
-- ═══════════════════════════════════════════════════════════════

insert into public.site_settings (key, value) values
  ('howwemet_ch1_title', '"First Spark"'::jsonb),
  ('howwemet_ch1_body',  '""'::jsonb),
  ('howwemet_ch2_title', '"The Realisation: When \"I\" Became \"We\""'::jsonb),
  ('howwemet_ch2_body',  '""'::jsonb),
  ('howwemet_ch3_title', '"The Horizon"'::jsonb),
  ('howwemet_ch3_body',  '""'::jsonb)
on conflict (key) do nothing;
