// The mountain's residents. Every hostile attack is telegraphed a turn ahead —
// marked tiles, a line, a 3x3 slam — so an ordinary encounter is a choice:
// sidestep, take cover, bait the charge into rock or ice, throw a stone to
// interrupt, dash clear, or stand and trade blows. Nothing hits you unseen.

export const ENEMIES = {
  marmot: {
    glyph: 'm', name: 'Marmot', hp: 2, color: '#d8b98a', hostile: false,
    blurb: 'Harmless. Flees, and drops a throwing stone.',
  },
  wolf: {
    glyph: 'w', name: 'Pass Wolf', hp: 5, color: '#b9c4d6', hostile: true,
    blurb: 'Telegraphs a pounce onto your tile. Move and it lands winded (+2 damage taken); bait it onto ice, a vent or a chasm and worse.',
  },
  goat: {
    glyph: 'g', name: 'Crag Goat', hp: 6, color: '#e6ddc8', hostile: true,
    blurb: 'Telegraphs a charge along its row or column. Step aside and it stuns itself on rock.',
  },
  imp: {
    glyph: 'c', name: 'Cairn Imp', hp: 4, color: '#a8e063', hostile: true,
    blurb: 'Telegraphs a sling shot down a clear line. Trees, rocks and boulders are cover; closing in breaks its aim.',
  },
  wraith: {
    glyph: 'W', name: 'Hollow Wraith', hp: 5, color: '#c792ff', hostile: true,
    blurb: 'Blinks beside you in the dark and telegraphs a drain. A lantern draws it from farther off.',
  },
  yeti: {
    glyph: 'Y', name: 'Yeti', hp: 10, color: '#f2f6fa', hostile: true,
    blurb: 'Telegraphs a 3x3 slam around itself. Never end your turn beside it.',
  },
  beast: {
    glyph: 'B', name: 'Summit Beast', hp: 16, color: '#ff6b5c', hostile: true,
    blurb: 'The quest beast: a wider slam, a longer pounce, and no mercy. Bait it onto the vents.',
  },
};

/** One-line warning for the banner while an attack is telegraphed. */
export function intentText(enemy) {
  const name = ENEMIES[enemy.kind].name;
  switch (enemy.intent?.type) {
    case 'pounce': return `${name} will POUNCE on the marked tile — sidestep, bait it, or stone it (F)`;
    case 'charge': return `${name} will CHARGE down the marked line — step aside, let rock stun it`;
    case 'shot': return `${name} is AIMING down the marked line — take cover or close in`;
    case 'drain': return `${name} will DRAIN you if you stay beside it — move away`;
    case 'slam': return `${name} will SLAM the marked 3x3 — get clear, or dash (Shift+move)`;
    case 'strike': return `${name} will STRIKE your tile — move, dash, or kill it first`;
    default: return '';
  }
}
