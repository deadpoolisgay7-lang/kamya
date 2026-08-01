-- ═══════════════════════════════════════════════════════════════
--  KAMYA · 0010 · Musics (private playlist)
--  Songs are a reorderable collection (same pattern as birthday_photos).
--  Audio + cover files live in a PRIVATE store; only metadata is here.
--  Served ONLY via the gated /api/private-song(s) routes (kamya/myth).
--  RLS on, no anon policies. Additive. Starts empty (Myth uploads later).
-- ═══════════════════════════════════════════════════════════════

create table if not exists public.songs (
  id            uuid primary key default gen_random_uuid(),
  storage_path  text not null,               -- audio object key in the private store
  cover_path    text,                        -- optional cover image key
  title         text not null default '',
  artist        text,
  note          text,
  display_order integer not null default 0,
  is_enabled    boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint songs_len check (char_length(storage_path) <= 200
    and char_length(title) <= 160
    and (artist is null or char_length(artist) <= 120)
    and (note is null or char_length(note) <= 600))
);
create index if not exists songs_order_idx on public.songs (is_enabled, display_order);
create unique index if not exists songs_path_uq on public.songs (storage_path);
alter table public.songs enable row level security;
revoke all on public.songs from anon, authenticated;   -- service-role only
drop trigger if exists songs_touch on public.songs;
create trigger songs_touch before update on public.songs for each row execute function public.touch_updated_at();
