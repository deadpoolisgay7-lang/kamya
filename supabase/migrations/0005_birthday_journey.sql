-- ═══════════════════════════════════════════════════════════════
--  KAMYA · 0005 · birthday journey (protected 7-photo gallery)
--  Additive only. Photos live in a PRIVATE store; this table only
--  holds metadata + ordering. Access is gated by the same server-side
--  unlock (public birthday OR valid admin preview session).
-- ═══════════════════════════════════════════════════════════════

create table if not exists public.birthday_photos (
  id            uuid primary key default gen_random_uuid(),
  storage_path  text not null,               -- object key in the private bucket / private folder
  display_order integer not null default 0,
  alt_text      text not null default 'Kamya',
  caption       text,
  is_enabled    boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint birthday_photos_path_chk  check (char_length(storage_path) between 1 and 200),
  constraint birthday_photos_order_chk check (display_order between 0 and 999)
);
create index if not exists birthday_photos_order_idx on public.birthday_photos (is_enabled, display_order);
create unique index if not exists birthday_photos_path_uq on public.birthday_photos (storage_path);
alter table public.birthday_photos enable row level security;
revoke all on public.birthday_photos from anon, authenticated;   -- service-role only

drop trigger if exists birthday_photos_touch on public.birthday_photos;
create trigger birthday_photos_touch before update on public.birthday_photos
  for each row execute function public.touch_updated_at();

-- is_test already added in 0004; keep this idempotent for fresh installs
alter table public.birthday_wishes add column if not exists is_test boolean not null default false;

-- journey feature flags
insert into public.site_settings (key, value) values
  ('birthday_journey_enabled', 'true'::jsonb),
  ('birthday_gallery_enabled', 'true'::jsonb),
  ('birthday_music_enabled',   'false'::jsonb)
on conflict (key) do nothing;

-- seed the 7 photos (storage_path = object key; matches the uploaded file names)
insert into public.birthday_photos (storage_path, display_order, alt_text, caption) values
  ('kamya-1.jpg', 1, 'Kamya in a blue outfit',            'moments'),
  ('kamya-2.jpg', 2, 'Kamya smiling',                     null),
  ('kamya-3.jpg', 3, 'Kamya with a red flower',           null),
  ('kamya-4.jpg', 4, 'Kamya with a white flower',         null),
  ('kamya-5.jpg', 5, 'Kamya under a bright sky',          null),
  ('kamya-6.jpg', 6, 'Kamya with a rose',                 null),
  ('kamya-7.jpg', 7, 'Kamya being playful',               null)
on conflict (storage_path) do nothing;
