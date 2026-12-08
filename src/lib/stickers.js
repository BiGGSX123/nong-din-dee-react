// which collection stickers a player owns, and which of them they've already
// SEEN in the album — anything owned but unseen shows a "NEW" badge + pops in
// on the คลังสะสม page (and puts a dot on its nav tab).
// Seen ids live per player on this device (localStorage); guests' progress is
// in-memory only, so their seen-set is too (it resets with the progress).
import { CROPS, SOIL } from '../data/content';
import { CHARACTERS } from '../data/characters';

// THE sticker rule (the album and the NEW badges both use this):
// passing a province (1+ star) gives its soil sticker; 2+ stars also gives
// the province's crop sticker (level.cropId, from LDD's question sheet)
export function stickerSets(levels, levelStatus) {
  const soils = new Set();
  const crops = new Set();
  (levels || []).forEach((l, i) => {
    const st = levelStatus?.[i];
    if (!st?.completed || !(st.stars >= 1)) return;
    if (l.soilId) soils.add(l.soilId);
    if (st.stars >= 2 && l.cropId) crops.add(l.cropId);
  });
  return { crops, soils };
}

// every sticker id the player owns: special characters once bought + the above
export function collectedStickerIds(levels, levelStatus, characters) {
  if (!levels || !levelStatus) return [];
  const { crops, soils } = stickerSets(levels, levelStatus);
  return [
    ...CHARACTERS.filter((c) => characters.includes(c.id)).map((c) => `char:${c.id}`),
    ...CROPS.filter((c) => crops.has(c.id)).map((c) => `crop:${c.id}`),
    ...SOIL.filter((s) => soils.has(s.id)).map((s) => `soil:${s.id}`),
  ];
}

const guestSeen = { ids: null };
const key = (owner) => `ndd_seen_stickers_${owner}`;

export function readSeen(owner) {
  if (!owner) return guestSeen.ids ? new Set(guestSeen.ids) : null;
  try {
    const raw = localStorage.getItem(key(owner));
    return raw ? new Set(JSON.parse(raw)) : null;
  } catch { return null; }
}

export function writeSeen(owner, ids) {
  if (!owner) { guestSeen.ids = [...ids]; return; }
  try { localStorage.setItem(key(owner), JSON.stringify([...ids])); } catch { /* storage unavailable */ }
}
