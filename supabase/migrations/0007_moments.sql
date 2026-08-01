-- ═══════════════════════════════════════════════════════════════
--  KAMYA · 0007 · Moments (private per-photo notes)
--  Adds a private `note` to birthday_photos (reused by the MYTH-only
--  Moments gallery) and seeds sweet placeholder notes for the 7 photos.
--  Additive + idempotent.
-- ═══════════════════════════════════════════════════════════════

alter table public.birthday_photos add column if not exists note text;
do $$ begin
  alter table public.birthday_photos add constraint birthday_photos_note_len check (note is null or char_length(note) <= 600);
exception when duplicate_object then null; end $$;

-- sweet placeholder notes (only fill where empty — never overwrite real notes)
update public.birthday_photos set note = 'the very first photo that made my heart trip. 🫠'        where storage_path = 'kamya-1.jpg' and (note is null or note = '');
update public.birthday_photos set note = 'you, mid-laugh — my favourite sound in the world. 🎀'     where storage_path = 'kamya-2.jpg' and (note is null or note = '');
update public.birthday_photos set note = 'i stared at this one far longer than i should admit. 👀'   where storage_path = 'kamya-3.jpg' and (note is null or note = '');
update public.birthday_photos set note = 'proof that sunlight is just jealous of you. ☀️'           where storage_path = 'kamya-4.jpg' and (note is null or note = '');
update public.birthday_photos set note = 'saved this the day i realised i was completely done for. 💫' where storage_path = 'kamya-5.jpg' and (note is null or note = '');
update public.birthday_photos set note = 'the smile i would cross any distance for. 🌙'             where storage_path = 'kamya-6.jpg' and (note is null or note = '');
update public.birthday_photos set note = 'my whole world, in one little frame. 🐣'                  where storage_path = 'kamya-7.jpg' and (note is null or note = '');
