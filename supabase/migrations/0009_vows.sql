-- ═══════════════════════════════════════════════════════════════
--  KAMYA · 0009 · Vows & Words (private "The Geometry of Us" + Shayaris)
--  Collections (reorderable) → real tables, same pattern as birthday_photos.
--  Served ONLY via the gated /api/private-vows route (kamya/myth session).
--  RLS on, no anon policies → service-role (functions) only. Additive.
-- ═══════════════════════════════════════════════════════════════

-- geometry / vow entries (title + formula + description)
create table if not exists public.vow_entries (
  id            uuid primary key default gen_random_uuid(),
  title         text not null default '',
  formula       text,
  description   text,
  display_order integer not null default 0,
  is_enabled    boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint vow_entries_len check (char_length(title) <= 120
    and (formula is null or char_length(formula) <= 200)
    and (description is null or char_length(description) <= 4000))
);
create index if not exists vow_entries_order_idx on public.vow_entries (is_enabled, display_order);
alter table public.vow_entries enable row level security;
revoke all on public.vow_entries from anon, authenticated;
drop trigger if exists vow_entries_touch on public.vow_entries;
create trigger vow_entries_touch before update on public.vow_entries for each row execute function public.touch_updated_at();

-- shayaris (original text + optional english meaning, grouped by category)
create table if not exists public.shayaris (
  id              uuid primary key default gen_random_uuid(),
  category        text not null default 'Devotion & Belonging',
  text_original   text not null default '',
  meaning_english text,
  display_order   integer not null default 0,
  is_enabled      boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint shayaris_len check (char_length(text_original) <= 1200
    and (meaning_english is null or char_length(meaning_english) <= 1200))
);
create index if not exists shayaris_order_idx on public.shayaris (is_enabled, category, display_order);
alter table public.shayaris enable row level security;
revoke all on public.shayaris from anon, authenticated;
drop trigger if exists shayaris_touch on public.shayaris;
create trigger shayaris_touch before update on public.shayaris for each row execute function public.touch_updated_at();

-- seed the 3 geometry entries (only if the table is empty)
insert into public.vow_entries (title, formula, description, display_order)
select * from (values
  ('Asymptotes & Infinity', 'lim (x → ∞)  us  =  ❤',
   'Like parallel lines in Euclidean space, some say two paths never cross—yet in our non-Euclidean universe, every coordinate I trace leads straight back to you.', 1),
  ('The Euler Identity of My Heart', 'e^(iπ) + 1 = 0',
   'The most beautiful equation ties the wildest constants into perfect stillness. That is what you do to me—every chaos in my head resolves, every restless variable settles, and somehow it all balances to zero the moment you are near.', 2),
  ('The Constant', 'd(us) / dt = 0',
   'Circumstances shift, seasons turn, every variable in the equation keeps changing. You are the one term that never does—my absolute constant, unmoved by time, the value I solve for every single day.', 3)
) as v(title, formula, description, display_order)
where not exists (select 1 from public.vow_entries);

-- seed ORIGINAL placeholder shayaris (short, original — no copyrighted poetry)
insert into public.shayaris (category, text_original, meaning_english, display_order)
select * from (values
  ('Irreplaceability',      E'लाखों में एक नहीं,\nतू मेरे लिए बस ‘एक’ है।', 'Not one in a million—for me, you are simply the only one.', 1),
  ('Devotion & Belonging',  E'तेरा होना ही मेरा पता है,\nबाकी सब तो बस ठिकाने हैं।', 'Belonging to you is my only address; everything else is just a place to stay.', 2),
  ('Eternal Presence',      E'आँख बंद करूँ तो तू,\nखोलूँ तो भी तू ही तू।', 'Eyes shut, it is you; eyes open, still only you.', 3),
  ('Destiny',               E'इत्तेफ़ाक़ नहीं था तू,\nलिखा हुआ था मेरे नाम।', 'You were never a coincidence—you were written in my name.', 4)
) as s(category, text_original, meaning_english, display_order)
where not exists (select 1 from public.shayaris);
