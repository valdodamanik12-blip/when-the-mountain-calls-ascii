// Screenshot scenes (?shot=cover|start|return|end). Each stages a state the
// real rules can reach — gear carried, intents telegraphed, the pass changed,
// the run ended — then lets the ordinary renderer draw it, unedited.
import { act, forceQuestComplete, log } from './world.js';
import { regionOf } from './regions.js';

function placePlayer(state, region, dx = 0, dy = 0) {
  // Find a floor tile near the middle of the region.
  let best = null;
  for (let y = 1; y < 31; y += 1) for (let x = 1; x < 64; x += 1) {
    if (regionOf(x, y) !== region) continue;
    const t = state.tiles[y * 65 + x];
    if (t !== '.' && t !== ',' && t !== '-') continue;
    const score = Math.abs(x % 22 - 10) + Math.abs(y % 11 - 5);
    if (!best || score < best.score) best = { x: x + dx, y: y + dy, score };
  }
  if (best) { state.player.x = best.x; state.player.y = best.y; }
  state.visited = new Set(Array.from({ length: region }, (_, i) => i + 1));
  state.lastRegion = region;
}

function moveEnemy(state, kind, x, y, intent) {
  const e = state.enemies.find((en) => en.kind === kind && en.hp > 0);
  if (!e) return;
  e.x = x; e.y = y; e.alerted = true; e.intent = intent;
}

/** Stage a named scene on a fresh run; returns the screen to show. */
export function stageShot(name, state) {
  const p = state.player;
  if (name === 'start') return 'title';
  if (name === 'cover') {
    // An ordinary encounter with a real choice: wolf pounce + goat charge +
    // imp aim, all telegraphed, gear in the pack, quest and clue on panel.
    placePlayer(state, 4);
    p.gear = ['crampons', 'lantern', 'rope', 'sling'];
    p.hp = 11; p.stones = 4; p.potions = 2; p.gold = 3;
    state.turn = 87; state.kills = 4;
    moveEnemy(state, 'wolf', p.x + 3, p.y - 1, { type: 'pounce', x: p.x, y: p.y });
    moveEnemy(state, 'goat', p.x - 4, p.y, { type: 'charge', dx: 1, dy: 0, x: p.x, y: p.y });
    moveEnemy(state, 'imp', p.x + 1, p.y + 4, { type: 'shot', x: p.x, y: p.y });
    state.banner = '';
    log(state, 'Three telegraphs at once. Sidestep, bait, cover — or stone one (F).');
    return 'play';
  }
  if (name === 'return') {
    placePlayer(state, 9);
    p.gear = ['crampons', 'lantern', 'rope', 'cloak'];
    p.hp = 9; p.gold = 5; state.turn = 214; state.kills = 9;
    state.log = [];
    forceQuestComplete(state); // the real avalanche/flood/storm change
    placePlayer(state, 6);
    state.visited = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    moveEnemy(state, 'wolf', p.x + 3, p.y + 1, { type: 'pounce', x: p.x, y: p.y });
    return 'play';
  }
  if (name === 'end') {
    p.gear = ['crampons', 'lantern', 'pickaxe', 'cloak'];
    p.hp = 8; p.gold = 7; state.turn = 263; state.kills = 13;
    state.visited = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    forceQuestComplete(state);
    p.x = state.trailhead.x + 1; p.y = state.trailhead.y;
    act(state, { type: 'move', dx: -1, dy: 0 }); // step onto < and end the run for real
    return 'play';
  }
  return 'title';
}
