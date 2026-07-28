-- ═══════════════════════════════════════════════════════════════
--  KAMYA · 0003 · admin panel
--  Admin sessions + immutable-style audit log. Additive only.
-- ═══════════════════════════════════════════════════════════════

create table if not exists public.admin_sessions (
  id                 uuid primary key default gen_random_uuid(),
  token_hash         text not null unique,
  csrf_token_hash    text not null,
  created_at         timestamptz not null default now(),
  last_used_at       timestamptz not null default now(),
  expires_at         timestamptz not null,
  revoked_at         timestamptz,
  user_agent_hash    text
);
create index if not exists admin_sessions_token_idx   on public.admin_sessions (token_hash);
create index if not exists admin_sessions_expires_idx on public.admin_sessions (expires_at);
alter table public.admin_sessions enable row level security;
revoke all on public.admin_sessions from anon, authenticated;

create table if not exists public.admin_audit_logs (
  id                uuid primary key default gen_random_uuid(),
  action            text not null,
  target_type       text,
  target_id         text,
  safe_summary      jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now(),
  admin_session_id  uuid
);
create index if not exists audit_created_idx on public.admin_audit_logs (created_at desc);
alter table public.admin_audit_logs enable row level security;
revoke all on public.admin_audit_logs from anon, authenticated;
-- Immutable-style: only the service role inserts; never update/delete via the app.
revoke update, delete on public.admin_audit_logs from anon, authenticated;

-- site_settings: track which admin session made the change
alter table public.site_settings add column if not exists updated_by_admin_session_id uuid;

-- a few default settings the admin panel can edit
insert into public.site_settings (key, value) values
  ('site_title',       '"Kamya"'::jsonb),
  ('maintenance_mode', 'false'::jsonb),
  ('wishes_enabled',   'true'::jsonb),
  ('directory_enabled','true'::jsonb),
  ('birthday_enabled', 'true'::jsonb)
on conflict (key) do nothing;

create or replace function public.cleanup_admin_expired() returns void language sql as $$
  delete from public.admin_sessions where expires_at < now() - interval '1 day';
$$;
