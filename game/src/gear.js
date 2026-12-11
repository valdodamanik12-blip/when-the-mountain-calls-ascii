// Gear: the decisions of the pass are the things you carry. Each piece opens a
// danger the mountain otherwise charges you for, and your pack holds only four,
// so taking one thing can mean leaving another behind (drop with X, then 1-4).

export const PACK_LIMIT = 4;

export const GEAR = {
  crampons: {
    glyph: '[', name: 'Crampons', color: '#9fd8ff',
    blurb: 'Ice (-) no longer slides or bites you.',
    regions: [2, 3],
  },
  lantern: {
    glyph: '(', name: 'Storm Lantern', color: '#ffd76a',
    blurb: 'See far in the dark Hollow (region 5). Wraiths notice the light.',
    regions: [3, 4],
  },
  rope: {
    glyph: '=', name: 'Climbing Rope', color: '#e8c98a',
    blurb: 'Cross chasms (:) to shortcuts and caches.',
    regions: [4, 5],
  },
  pickaxe: {
    glyph: '/', name: 'Pickaxe', color: '#cfd6dd',
    blurb: 'Break cracked rock (%). Hits for 3 instead of 2.',
    regions: [4, 6],
  },
  cloak: {
    glyph: '}', name: 'Ember Cloak', color: '#ff9a5c',
    blurb: 'Halves vent (^) and curse damage.',
    regions: [6, 7],
  },
  sling: {
    glyph: 'Y', name: 'Sling', color: '#b7e39a',
    blurb: 'Thrown stones (F) fly 6 tiles and hit for 2.',
    regions: [2, 6],
  },
};

export const CONSUMABLES = {
  potion: { glyph: '!', name: 'Healing Draught', color: '#ff7d9c', blurb: 'Q: mend 6 HP.' },
  stones: { glyph: 's', name: 'Throwing Stones', color: '#c9c2b4', blurb: 'F + direction: interrupt a telegraphed attack.' },
  gold: { glyph: '$', name: 'Trail Gold', color: '#ffe066', blurb: 'Score. The mountain does not want it back.' },
};

/** Short label for the pack panel, e.g. "[ Crampons". */
export function gearLabel(id) {
  const g = GEAR[id];
  return g ? `${g.glyph} ${g.name}` : id;
}
