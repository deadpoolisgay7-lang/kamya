-- ═══════════════════════════════════════════════════════════════
--  KAMYA · 0004 · birthday preview (owner-only early access)
--  Additive only. Preview is a server-side session (hashed token in a
--  Secure HttpOnly cookie). The real public lock is unchanged.
-- ═══════════════════════════════════════════════════════════════

create table if not exists public.birthday_preview_sessions (
  id                 uuid primary key default gen_random_uuid(),
  token_hash         text not null unique,
  admin_session_id   uuid,
  scope              text not null default 'admin',
  target_session_id  uuid,
  allow_test_wishes  boolean not null default false,
  created_at         timestamptz not null default now(),
  expires_at         timestamptz,            -- null = until manually disabled
  revoked_at         timestamptz,
  last_used_at       timestamptz,
  constraint preview_scope_chk check (scope in ('admin','kamya','myth'))
);
create index if not exists preview_token_idx   on public.birthday_preview_sessions (token_hash);
create index if not exists preview_active_idx   on public.birthday_preview_sessions (revoked_at, expires_at);
create index if not exists preview_admin_idx    on public.birthday_preview_sessions (admin_session_id);
alter table public.birthday_preview_sessions enable row level security;
revoke all on public.birthday_preview_sessions from anon, authenticated;  -- service-role only

-- test wishes (created during preview) never appear in the public feed
alter table public.birthday_wishes add column if not exists is_test boolean not null default false;
create index if not exists wishes_public_idx on public.birthday_wishes (is_approved, is_hidden, is_test, created_at desc);

-- cleanup helper (call from pg_cron or manually)
create or replace function public.cleanup_preview_expired() returns void language sql as $$
  delete from public.birthday_preview_sessions
   where (expires_at is not null and expires_at < now() - interval '1 day')
      or (revoked_at is not null and revoked_at < now() - interval '1 day');
$$;
