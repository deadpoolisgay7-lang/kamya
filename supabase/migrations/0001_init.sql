-- ═══════════════════════════════════════════════════════════════
--  KAMYA · Part 1 schema
--  All access goes through Edge Functions using the service-role key.
--  RLS is ON with NO anon/authenticated policies → the tables are
--  invisible to the public anon key. Functions bypass RLS safely and
--  return only sanitized fields.
-- ═══════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ── visitors (Bhaiya / Didi / Female Friend) ──────────────────
create table if not exists public.visitors (
  id             uuid primary key default gen_random_uuid(),
  display_name   text not null,
  role           text not null check (role in ('bhaiya','didi','female_friend')),
  name_code_hash text not null unique,           -- sha256(name code); raw code never stored
  created_at     timestamptz not null default now(),
  last_seen_at   timestamptz,
  is_approved    boolean not null default true,
  is_blocked     boolean not null default false
);
-- no duplicate names within a role (case-insensitive)
create unique index if not exists visitors_role_name_uidx
  on public.visitors (role, lower(display_name));

-- ── private sessions (opaque tokens; only the hash is stored) ──
create table if not exists public.private_sessions (
  id                 uuid primary key default gen_random_uuid(),
  visitor_id         uuid references public.visitors(id) on delete cascade,
  private_role       text not null,               -- 'kamya' | 'myth' | visitor role
  session_token_hash text not null unique,        -- sha256(session token)
  expires_at         timestamptz not null,
  created_at         timestamptz not null default now(),
  revoked_at         timestamptz
);
create index if not exists sessions_token_idx on public.private_sessions (session_token_hash);

-- ── birthday wishes ───────────────────────────────────────────
create table if not exists public.birthday_wishes (
  id           uuid primary key default gen_random_uuid(),
  visitor_id   uuid references public.visitors(id) on delete set null,
  display_name text not null,
  message      text not null,
  created_at   timestamptz not null default now(),
  is_approved  boolean not null default true,     -- moderation: flip to false to hide
  is_hidden    boolean not null default false,
  client_hash  text                               -- hashed rate-limit key (NOT a raw IP)
);
create index if not exists wishes_public_idx on public.birthday_wishes (created_at desc)
  where is_approved and not is_hidden;

-- ── site settings ─────────────────────────────────────────────
create table if not exists public.site_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

insert into public.site_settings (key, value) values
  ('birthday_iso', '"2026-08-13T00:00:00+05:30"'::jsonb)
on conflict (key) do nothing;

-- ── lock everything down (only service-role / functions may touch) ──
alter table public.visitors         enable row level security;
alter table public.private_sessions enable row level security;
alter table public.birthday_wishes  enable row level security;
alter table public.site_settings    enable row level security;
-- (Intentionally NO policies for anon/authenticated → all public access
--  is mediated by Edge Functions running with the service-role key.)

revoke all on public.visitors, public.private_sessions, public.birthday_wishes, public.site_settings from anon, authenticated;
