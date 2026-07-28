-- ═══════════════════════════════════════════════════════════════
--  KAMYA · 0002 · production hardening
--  Additive only — safe to run after 0001 on an existing project.
-- ═══════════════════════════════════════════════════════════════

-- private_sessions: CSRF + device label (hashed) for the cookie model
alter table public.private_sessions add column if not exists csrf_token_hash text;
alter table public.private_sessions add column if not exists user_agent_hash text;

-- visitors: length guard + normalized name + updated_at
alter table public.visitors add column if not exists updated_at timestamptz not null default now();
alter table public.visitors add column if not exists normalized_name text
  generated always as (lower(btrim(display_name))) stored;
do $$ begin
  alter table public.visitors add constraint visitors_name_len check (char_length(display_name) between 2 and 40);
exception when duplicate_object then null; end $$;

-- birthday_wishes: length guards + soft delete + rate-limit index
alter table public.birthday_wishes add column if not exists is_deleted boolean not null default false;
do $$ begin
  alter table public.birthday_wishes add constraint wishes_name_len check (char_length(display_name) between 2 and 40);
  alter table public.birthday_wishes add constraint wishes_msg_len  check (char_length(message) between 3 and 280);
exception when duplicate_object then null; end $$;
create index if not exists wishes_client_idx on public.birthday_wishes (client_hash, created_at desc);

-- security_events: failed logins, rate-limit triggers, rejected actions (privacy-safe)
create table if not exists public.security_events (
  id              uuid primary key default gen_random_uuid(),
  event_type      text not null,
  role            text,
  identifier_hash text,                 -- hashed IP+UA (never a raw IP)
  metadata        jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  expires_at      timestamptz
);
create index if not exists sec_type_idx    on public.security_events (event_type, created_at desc);
create index if not exists sec_ident_idx   on public.security_events (event_type, identifier_hash, created_at desc);
create index if not exists sec_expires_idx on public.security_events (expires_at);
alter table public.security_events enable row level security;
revoke all on public.security_events from anon, authenticated;

-- updated_at trigger for visitors
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists visitors_touch on public.visitors;
create trigger visitors_touch before update on public.visitors for each row execute function public.touch_updated_at();

-- cleanup helpers (call from pg_cron or manually)
create or replace function public.cleanup_expired() returns void language sql as $$
  delete from public.private_sessions where expires_at < now() - interval '3 days';
  delete from public.security_events  where expires_at is not null and expires_at < now();
$$;
