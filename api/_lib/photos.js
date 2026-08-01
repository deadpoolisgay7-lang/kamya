// Birthday photo metadata resolver. Photos themselves live in a PRIVATE
// store (Supabase private bucket in prod, or server_private/ locally) and are
// only ever served through the gated /api/birthday/photo/:id route.
const NOTES = [
  'the very first photo that made my heart trip. 🫠',
  'you, mid-laugh — my favourite sound in the world. 🎀',
  'i stared at this one far longer than i should admit. 👀',
  'proof that sunlight is just jealous of you. ☀️',
  'saved this the day i realised i was completely done for. 💫',
  'the smile i would cross any distance for. 🌙',
  'my whole world, in one little frame. 🐣',
];
const DEFAULTS = [1, 2, 3, 4, 5, 6, 7].map((n) => ({
  id: 'k' + n, storage_path: 'kamya-' + n + '.jpg', display_order: n,
  alt_text: 'Kamya — a little glimpse (' + n + ')', caption: null, note: NOTES[n - 1], is_enabled: true,
}));

export async function listPhotos(sb) {
  try {
    const { data } = await sb.from('birthday_photos')
      .select('id, storage_path, display_order, alt_text, caption, note, is_enabled')
      .order('display_order', { ascending: true });
    if (data && data.length) return data;
  } catch {}
  // Retry without `note` (column not migrated yet), then fall back to defaults.
  try {
    const { data } = await sb.from('birthday_photos')
      .select('id, storage_path, display_order, alt_text, caption, is_enabled')
      .order('display_order', { ascending: true });
    if (data && data.length) return data;
  } catch {}
  return DEFAULTS; // local/dev fallback when the table isn't seeded
}

export async function resolvePhoto(sb, id) {
  const rows = await listPhotos(sb);
  const row = rows.find((r) => String(r.id) === String(id));
  return row ? row.storage_path : null;
}
