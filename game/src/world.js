// The run: one adventurer (@), keyboard turns, one seeded quest, and a pass
// that changes under you on the way back down. This file is pure rules — no
// DOM — so the same engine is driven by the keyboard, the screenshot staging
// and the headless simulation tests.
import { generatePass, regionOf, REGION_NAMES, DARK_REGIONS, isBlocker, reachable, idx, inBounds, W, H } from './regions.js';
import { GEAR, PACK_LIMIT } from './gear.js';
import { ENEMIES } from './enemies.js';
import { makeRng } from './rng.js';

export const QUEST_TEXT = {
  relic: 'Recover the Sun Relic * from the Summit (region 9) and carry it back to the trailhead <',
  curse: 'Break the curse at the summit shrine S (region 9), then return to the trailhead <',
  beast: 'Drive out the Summit Beast B (region 9), then return to the trailhead <',
};
const CLUE_GEAR = { relic: 'crampons', curse: 'cloak', beast: 'sling' };

export function newRun(seed) {
  const pass = generatePass(seed);
  const clueGear = pass.gearSpots.find((g) => g.id === CLUE_GEAR[pass.quest]);
  const state = {
    seed, quest: pass.quest, tiles: pass.tiles, gates: pass.gates,
    trailhead: pass.trailhead, objective: pass.objective,
    player: {
      x: pass.trailhead.x + 1, y: pass.trailhead.y, hp: 14, maxHp: 14,
      breath: 6, maxBreath: 6, stones: 3, potions: 1, gold: 0, gear: [], hidden: false,
    },
    enemies: pass.spawns.map((s, i) => ({
      id: i, kind: s.kind, x: s.x, y: s.y, hp: ENEMIES[s.kind].hp,
      intent: null, stun: 0, vulnerable: 0, alerted: false,
    })),
    ground: [
      ...pass.gearSpots.map((g) => ({ gear: g.id, x: g.x, y: g.y })),
      ...pass.itemSpots.map((i) => ({ kind: i.kind, x: i.x, y: i.y })),
    ],
    turn: 0, phase: 'play', questDone: false, changed: false, channel: 0,
    kills: 0, visited: new Set([1]), log: [], banner: '', outcome: null,
    rng: makeRng(`combat:${seed}`),
    clue: `True clue: ${pass.quest === 'relic' ? 'the Sun Relic *' : pass.quest === 'curse' ? 'the cursed shrine S' : 'the Summit Beast B'} waits in region 9, The Summit.`
      + (clueGear ? ` The ${GEAR[clueGear.id].name} ${GEAR[clueGear.id].glyph} can be found in region ${clueGear.region}, ${REGION_NAMES[clueGear.region]} — the mountain charges those who climb without it.` : ''),
  };
  log(state, 'The mountain calls. One quest, nine regions, and the way back down.');
  log(state, state.clue);
  return state;
}

export function log(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

export const tileAt = (state, x, y) => (inBounds(x, y) ? state.tiles[idx(x, y)] : '#');
export const enemyAt = (state, x, y) => state.enemies.find((e) => e.hp > 0 && e.x === x && e.y === y);
export const hasGear = (state, id) => state.player.gear.includes(id);
export const playerRegion = (state) => regionOf(state.player.x, state.player.y) || state.lastRegion || 1;

/** How far the player can see dangers right now (terrain is on the trail-map). */
export function sightRadius(state) {
  const dark = DARK_REGIONS.has(playerRegion(state));
  if (!dark) return 9;
  return hasGear(state, 'lantern') ? 7 : 2.5;
}
export function canSee(state, x, y) {
  const p = state.player;
  return Math.hypot(x - p.x, y - p.y) <= sightRadius(state);
}

function passableFor(state, x, y, who) {
  const t = tileAt(state, x, y);
  if (t === ':' ) return who === 'player' && hasGear(state, 'rope');
  return !isBlocker(t);
}

function damagePlayer(state, amount, cause) {
  const p = state.player;
  if (cause === 'vent' || cause === 'curse') {
    if (hasGear(state, 'cloak')) amount = Math.max(1, Math.floor(amount / 2));
  }
  p.hp -= amount;
  log(state, `You take ${amount} damage (${cause}). HP ${Math.max(0, p.hp)}/${p.maxHp}.`);
  if (p.hp <= 0 && state.phase === 'play') endRun(state, false, cause);
}

function damageEnemy(state, enemy, amount, cause) {
  if (enemy.vulnerable > 0) amount += 2;
  enemy.hp -= amount;
  log(state, `${ENEMIES[enemy.kind].name} takes ${amount} (${cause})${enemy.hp > 0 ? ` — ${enemy.hp} HP left` : ''}.`);
  if (enemy.hp <= 0) {
    state.kills += 1;
    enemy.intent = null;
    log(state, `The ${ENEMIES[enemy.kind].name} is down.`);
    if (enemy.kind === 'marmot') state.ground.push({ kind: 'stones', x: enemy.x, y: enemy.y });
    if (enemy.kind === 'beast' && state.quest === 'beast' && !state.questDone) completeQuest(state);
  }
}

/** Screenshot staging only: complete the quest through the real code path. */
export function forceQuestComplete(state) {
  if (!state.questDone) completeQuest(state);
}

function completeQuest(state) {
  state.questDone = true;
  state.banner = 'QUEST DONE — now get back down to the trailhead <';
  log(state, 'Quest complete! The way down is the other half of the climb.');
  changePass(state);
}

/**
 * The return journey: finishing the quest changes the pass. An avalanche
 * seals one gate, the quake cracks another open, the river floods, ice
 * spreads, and storm beasts take the lower regions. A route home always
 * remains — checked, and the avalanche moved if it would seal you in.
 */
function changePass(state) {
  if (state.changed) return;
  state.changed = true;
  const plans = [
    { block: [6, 7], open: [5, 8] }, { block: [2, 3], open: [1, 6] },
    { block: [4, 5], open: [2, 5] }, { block: [7, 8], open: [4, 9] },
  ];
  let done = null;
  for (const plan of state.rng.shuffle(plans)) {
    const blockGate = state.gates.find((g) => g.kind === 'main'
      && ((g.from === plan.block[0] && g.to === plan.block[1]) || (g.from === plan.block[1] && g.to === plan.block[0])));
    const openGate = state.gates.find((g) => g.kind !== 'main'
      && ((g.from === plan.open[0] && g.to === plan.open[1]) || (g.from === plan.open[1] && g.to === plan.open[0])));
    if (!blockGate || !openGate) continue;
    const savedBlock = state.tiles[idx(blockGate.x, blockGate.y)];
    const savedOpen = state.tiles[idx(openGate.x, openGate.y)];
    state.tiles[idx(blockGate.x, blockGate.y)] = '#';
    state.tiles[idx(openGate.x, openGate.y)] = '+';
    const seen = reachable(state.tiles, state.player.x, state.player.y);
    if (seen[idx(state.trailhead.x, state.trailhead.y)]) {
      blockGate.kind = 'avalanche'; openGate.kind = 'quake-crack';
      done = { blockGate, openGate };
      break;
    }
    state.tiles[idx(blockGate.x, blockGate.y)] = savedBlock;
    state.tiles[idx(openGate.x, openGate.y)] = savedOpen;
  }
  // Flood the ford, spread the ice, wake the storm beasts.
  let flooded = 0; let iced = 0;
  for (let y = 1; y < H - 1; y += 1) for (let x = 1; x < W - 1; x += 1) {
    const t = state.tiles[idx(x, y)]; const r = regionOf(x, y);
    if (r === 3 && t === '.' && state.rng.chance(0.16)) { state.tiles[idx(x, y)] = '~'; flooded += 1; }
    if ((r === 6 || r === 8) && (t === '.' || t === ',') && state.rng.chance(0.22)) { state.tiles[idx(x, y)] = '-'; iced += 1; }
  }
  const seen = reachable(state.tiles, state.trailhead.x, state.trailhead.y);
  for (const [kind, region] of [['wolf', 3], ['wraith', 5], ['wolf', 7], ['yeti', 6]]) {
    const spots = [];
    for (let y = 1; y < H - 1; y += 1) for (let x = 1; x < W - 1; x += 1) {
      if (regionOf(x, y) === region && seen[idx(x, y)] && !isBlocker(state.tiles[idx(x, y)])
        && !enemyAt(state, x, y) && Math.hypot(x - state.player.x, y - state.player.y) > 8) spots.push({ x, y });
    }
    if (spots.length) {
      const s = state.rng.pick(spots);
      state.enemies.push({ id: 100 + state.enemies.length, kind, x: s.x, y: s.y, hp: ENEMIES[kind].hp, intent: null, stun: 0, vulnerable: 0, alerted: true });
    }
  }
  state.banner = 'THE PASS HAS CHANGED — avalanche, flood and storm on the way back';
  if (done) log(state, `Avalanche! The gate between regions ${done.blockGate.from} and ${done.blockGate.to} is sealed with rock.`);
  if (done) log(state, `The quake cracked a new way between regions ${done.openGate.from} and ${done.openGate.to} (+).`);
  log(state, `The river floods (${flooded} tiles), ice spreads over the ridge (${iced} tiles), and storm beasts hunt the lower pass.`);
}

function endRun(state, won, cause) {
  state.phase = won ? 'won' : 'dead';
  const p = state.player;
  const score = p.gold * 10 + state.kills * 15 + state.visited.size * 25
    + (state.questDone ? 300 : 0) + (won ? 500 + p.hp * 20 : 0);
  state.outcome = {
    won, cause, score, turns: state.turn, kills: state.kills, gold: p.gold,
    regions: state.visited.size, gear: [...p.gear], quest: state.quest, seed: state.seed,
  };
  state.banner = won ? 'YOU CAME BACK DOWN — quest complete' : `THE MOUNTAIN KEEPS YOU — killed by ${cause}`;
  log(state, state.banner);
}

function pickup(state) {
  const p = state.player;
  const i = state.ground.findIndex((g) => g.x === p.x && g.y === p.y);
  if (i < 0) return;
  const item = state.ground[i];
  if (item.gear) {
    if (p.gear.includes(item.gear)) return;
    if (p.gear.length >= PACK_LIMIT) {
      log(state, `Your pack is full (${PACK_LIMIT}). Drop gear with X then 1-${PACK_LIMIT} to take the ${GEAR[item.gear].name}.`);
      return;
    }
    p.gear.push(item.gear);
    state.ground.splice(i, 1);
    log(state, `Took the ${GEAR[item.gear].name} ${GEAR[item.gear].glyph}. ${GEAR[item.gear].blurb}`);
    state.banner = `GEAR: ${GEAR[item.gear].name} — ${GEAR[item.gear].blurb}`;
  } else if (item.kind === 'potion') {
    p.potions += 1; state.ground.splice(i, 1); log(state, 'Took a Healing Draught ! (Q to drink).');
  } else if (item.kind === 'stones') {
    p.stones += 3; state.ground.splice(i, 1); log(state, `Gathered throwing stones (now ${p.stones}). F + direction throws.`);
  } else if (item.kind === 'gold') {
    p.gold += 1; state.ground.splice(i, 1); log(state, `Trail gold $ (now ${p.gold}).`);
  }
}

function alertNoise(state, radius) {
  for (const e of state.enemies) {
    if (e.hp > 0 && Math.hypot(e.x - state.player.x, e.y - state.player.y) <= radius) e.alerted = true;
  }
}

/** Step the player one tile (no enemy phase). Returns true if the step happened. */
function stepPlayer(state, dx, dy) {
  const p = state.player;
  const nx = p.x + dx; const ny = p.y + dy;
  const foe = enemyAt(state, nx, ny);
  if (foe) { // bump attack
    p.hidden = false;
    damageEnemy(state, foe, hasGear(state, 'pickaxe') ? 3 : 2, hasGear(state, 'pickaxe') ? 'pickaxe' : 'staff');
    return true;
  }
  const t = tileAt(state, nx, ny);
  if (t === 'o') { // push a boulder: crush, bridge a chasm, or block a line
    const bx = nx + dx; const by = ny + dy; const bt = tileAt(state, bx, by);
    const crushed = enemyAt(state, bx, by);
    if (crushed) {
      state.tiles[idx(nx, ny)] = '.';
      p.x = nx; p.y = ny;
      damageEnemy(state, crushed, 4, 'crushed by a boulder');
      return true;
    }
    if (bt === ':') {
      state.tiles[idx(nx, ny)] = '.'; state.tiles[idx(bx, by)] = '.';
      p.x = nx; p.y = ny;
      log(state, 'The boulder bridges the chasm. No rope needed now.');
      return true;
    }
    if (!isBlocker(bt) && bt !== '<' && bt !== 'S' && bt !== '*') {
      state.tiles[idx(nx, ny)] = '.'; state.tiles[idx(bx, by)] = 'o';
      p.x = nx; p.y = ny;
      log(state, 'You shove the boulder. Cover, moved.');
      return true;
    }
    log(state, 'The boulder will not budge that way.');
    return false;
  }
  if (t === '%') {
    if (!hasGear(state, 'pickaxe')) { log(state, 'Cracked rock %. A pickaxe / would break through.'); return false; }
    state.tiles[idx(nx, ny)] = '.';
    log(state, 'Your pickaxe breaks the cracked rock open.');
    return true;
  }
  if (t === 'C') { log(state, `The cairn repeats the clue: ${state.clue}`); return false; }
  if (!passableFor(state, nx, ny, 'player')) {
    if (t === ':') log(state, 'A chasm :. You need the Climbing Rope = to cross.');
    return false;
  }
  p.x = nx; p.y = ny;
  if (t === ':' ) { p.breath = Math.max(0, p.breath - 1); log(state, 'You cross on the rope, breath held.'); }
  if (t === '~') {
    if (p.breath > 0) p.breath -= 1; else damagePlayer(state, 1, 'icy river');
    log(state, 'You wade the ford. The cold takes your breath.');
  }
  if (t === ',') alertNoise(state, 6);
  if (t === '-' && !hasGear(state, 'crampons')) { // ice slide
    let slid = 0;
    while (tileAt(state, p.x, p.y) === '-' && slid < 6) {
      const sx = p.x + dx; const sy = p.y + dy;
      if (!passableFor(state, sx, sy, 'player') || enemyAt(state, sx, sy)) {
        damagePlayer(state, 1, 'slamming into the icefall');
        log(state, 'You slide on the ice and slam to a stop. Crampons [ would hold.');
        break;
      }
      p.x = sx; p.y = sy; slid += 1;
    }
    if (slid) log(state, `The ice carries you ${slid} extra tile${slid > 1 ? 's' : ''}.`);
  }
  return true;
}

function afterPlayerStep(state) {
  const p = state.player;
  const r = regionOf(p.x, p.y);
  if (r) {
    state.lastRegion = r;
    if (!state.visited.has(r)) {
      state.visited.add(r);
      log(state, `Region ${r}/9: ${REGION_NAMES[r]}${DARK_REGIONS.has(r) ? (hasGear(state, 'lantern') ? ' — your lantern holds the dark back.' : ' — pitch dark. You see almost nothing.') : ''}`);
      state.banner = `REGION ${r}/9 — ${REGION_NAMES[r]}`;
    }
  }
  pickup(state);
  const t = tileAt(state, p.x, p.y);
  if (t === '*' && state.quest === 'relic' && !state.questDone) {
    state.tiles[idx(p.x, p.y)] = '.';
    log(state, 'You lift the Sun Relic *. It is heavier than it looks.');
    completeQuest(state);
  }
  if (t === '<') {
    if (state.questDone) endRun(state, true, 'returned');
    else log(state, 'The trailhead <. The quest is unfinished — the mountain is still calling.');
  }
}

/** One full keyboard turn. Returns true when a turn was spent. */
export function act(state, action) {
  if (state.phase !== 'play') return false;
  const p = state.player;
  state.banner = '';
  let spent = false;
  if (action.type === 'move') {
    if (action.dash) {
      if (p.breath < 2) { log(state, 'No breath to dash. Wait (.) to recover.'); return false; }
      const first = stepPlayer(state, action.dx, action.dy);
      if (!first) return false;
      p.breath -= 2;
      if (state.phase === 'play' && !enemyAt(state, p.x + action.dx, p.y + action.dy)) stepPlayer(state, action.dx, action.dy);
      spent = true;
    } else {
      spent = stepPlayer(state, action.dx, action.dy);
      if (!spent) return false;
    }
  } else if (action.type === 'wait') {
    p.breath = Math.min(p.maxBreath, p.breath + 2);
    if (tileAt(state, p.x, p.y) === '"') { p.hidden = true; log(state, 'You crouch in the tall grass ". Dangers lose your scent.'); }
    else log(state, 'You catch your breath.');
    spent = true;
  } else if (action.type === 'throw') {
    if (p.stones <= 0) { log(state, 'No stones. Gather s piles, or startle a marmot.'); return false; }
    p.stones -= 1; p.hidden = false;
    const range = hasGear(state, 'sling') ? 6 : 4;
    let hit = null;
    for (let i = 1; i <= range; i += 1) {
      const x = p.x + action.dx * i; const y = p.y + action.dy * i;
      const t = tileAt(state, x, y);
      if (t === '#' || t === 'T' || t === 'o' || t === '%') { log(state, 'The stone clatters off cover.'); hit = 'cover'; break; }
      const foe = enemyAt(state, x, y);
      if (foe) { hit = foe; break; }
    }
    if (hit && hit !== 'cover') {
      if (hit.intent) { hit.intent = null; hit.stun = Math.max(hit.stun, 1); log(state, `Stone interrupts the ${ENEMIES[hit.kind].name}'s telegraphed attack!`); }
      damageEnemy(state, hit, hasGear(state, 'sling') ? 2 : 1, 'thrown stone');
    } else if (!hit) log(state, 'The stone sails past into the scree.');
    alertNoise(state, 5);
    spent = true;
  } else if (action.type === 'potion') {
    if (p.potions <= 0) { log(state, 'No draughts left.'); return false; }
    if (p.hp >= p.maxHp) { log(state, 'You are unhurt; save the draught.'); return false; }
    p.potions -= 1; p.hp = Math.min(p.maxHp, p.hp + 6);
    log(state, `You drink. HP ${p.hp}/${p.maxHp}.`);
    spent = true;
  } else if (action.type === 'drop') {
    const id = p.gear[action.index];
    if (!id) return false;
    p.gear.splice(action.index, 1);
    state.ground.push({ gear: id, x: p.x, y: p.y });
    log(state, `Dropped the ${GEAR[id].name}. Pack space is a decision too.`);
    spent = true;
  } else if (action.type === 'interact') {
    const nearShrine = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]
      .some(([dx, dy]) => tileAt(state, p.x + dx, p.y + dy) === 'S');
    if (state.quest === 'curse' && nearShrine && !state.questDone) {
      state.channel += 1;
      log(state, `You press your palm to the shrine S and speak the unbinding (${state.channel}/3). The curse pushes back.`);
      damagePlayer(state, 2, 'curse');
      if (state.channel === 1) {
        state.enemies.push({ id: 200, kind: 'wraith', x: state.objective.x - 3, y: state.objective.y, hp: ENEMIES.wraith.hp, intent: null, stun: 0, vulnerable: 0, alerted: true });
        log(state, 'A Hollow Wraith W rises to defend the curse. Keep channelling (E) or deal with it.');
      }
      if (state.channel >= 3 && state.phase === 'play') {
        state.tiles[idx(state.objective.x, state.objective.y)] = '.';
        log(state, 'The curse breaks like ice on the river.');
        completeQuest(state);
      }
      spent = true;
    } else {
      log(state, 'Nothing to use here. (E works at the shrine S; gear is picked up by walking over it.)');
      return false;
    }
  }
  if (!spent) return false;
  state.turn += 1;
  if (tileAt(state, p.x, p.y) !== '"') p.hidden = false;
  afterPlayerStep(state);
  if (state.phase === 'play') enemyPhase(state);
  if (state.phase === 'play') ventPhase(state);
  for (const e of state.enemies) if (e.vulnerable > 0) e.vulnerable -= 1;
  return true;
}

function ventPhase(state) {
  // Vents erupt every third turn; the render shows them glowing the turn before.
  if (state.turn % 3 !== 2) return;
  const p = state.player;
  if (tileAt(state, p.x, p.y) === '^') damagePlayer(state, 3, 'vent');
  for (const e of state.enemies) {
    if (e.hp > 0 && tileAt(state, e.x, e.y) === '^') damageEnemy(state, e, 3, 'vent eruption');
  }
}

/** Next step of a BFS path for an enemy toward the player (or null). */
function pathStep(state, e) {
  const p = state.player;
  const prev = new Map();
  const queue = [[e.x, e.y]];
  prev.set(idx(e.x, e.y), null);
  while (queue.length) {
    const [x, y] = queue.shift();
    if (x === p.x && y === p.y) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx; const ny = y + dy;
      if (!inBounds(nx, ny) || prev.has(idx(nx, ny))) continue;
      if (!passableFor(state, nx, ny, 'enemy') && !(nx === p.x && ny === p.y)) continue;
      if (enemyAt(state, nx, ny) && !(nx === p.x && ny === p.y)) continue;
      prev.set(idx(nx, ny), [x, y]);
      queue.push([nx, ny]);
    }
  }
  if (!prev.has(idx(p.x, p.y))) return null;
  let cur = [p.x, p.y];
  while (prev.get(idx(cur[0], cur[1])) && !(prev.get(idx(cur[0], cur[1]))[0] === e.x && prev.get(idx(cur[0], cur[1]))[1] === e.y)) {
    cur = prev.get(idx(cur[0], cur[1]));
  }
  return cur;
}

function losClear(state, x0, y0, x1, y1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 1; i < steps; i += 1) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    const t = tileAt(state, x, y);
    if (t === '#' || t === 'T' || t === 'o' || t === '%') return false;
  }
  return true;
}

function resolveIntent(state, e) {
  const p = state.player;
  const intent = e.intent;
  e.intent = null;
  e.recover = true; // one recovery turn after every telegraphed attack: your window
  if (!intent) return;
  if (intent.type === 'pounce') {
    const occupant = enemyAt(state, intent.x, intent.y);
    if (occupant && occupant !== e) { // never stack two beasts on one tile
      e.vulnerable = 2;
      log(state, `The ${ENEMIES[e.kind].name} pulls up short — its landing tile is taken.`);
      return;
    }
    e.x = intent.x; e.y = intent.y;
    const t = tileAt(state, e.x, e.y);
    if (p.x === intent.x && p.y === intent.y) damagePlayer(state, e.kind === 'beast' ? 4 : 3, `${ENEMIES[e.kind].name} pounce`);
    else if (t === ':') { damageEnemy(state, e, 99, 'fell into the chasm it was baited over'); return; }
    else if (t === '-') { e.stun = 1; e.vulnerable = 2; log(state, `The ${ENEMIES[e.kind].name} pounces onto ice and skids, stunned. Strike now!`); }
    else if (t === '^') { damageEnemy(state, e, 3, 'landed on a vent'); e.vulnerable = 2; }
    else { e.vulnerable = 2; log(state, `The ${ENEMIES[e.kind].name} pounces on empty ground and lands winded. Hit it now (+2).`); }
  } else if (intent.type === 'charge') {
    let hitWall = false;
    for (let i = 0; i < 6; i += 1) {
      const nx = e.x + intent.dx; const ny = e.y + intent.dy;
      if (nx === p.x && ny === p.y) {
        damagePlayer(state, 2, 'goat charge');
        const kx = p.x + intent.dx; const ky = p.y + intent.dy;
        if (passableFor(state, kx, ky, 'player') && !enemyAt(state, kx, ky)) { p.x = kx; p.y = ky; log(state, 'The charge knocks you back a tile.'); }
        e.vulnerable = 1; // a landed charge still leaves the goat winded
        break;
      }
      if (!passableFor(state, nx, ny, 'enemy') || enemyAt(state, nx, ny)) { hitWall = true; break; }
      e.x = nx; e.y = ny;
      if (tileAt(state, e.x, e.y) === '-') { e.stun = 1; log(state, 'The goat charges onto ice and goes down in a heap.'); break; }
    }
    if (hitWall) { e.stun = 2; e.vulnerable = 2; log(state, 'The goat charges into rock and stuns itself. Free hits!'); }
  } else if (intent.type === 'shot') {
    if ((p.x === intent.x || p.y === intent.y) && losClear(state, e.x, e.y, p.x, p.y)
      && Math.hypot(p.x - e.x, p.y - e.y) <= 6) damagePlayer(state, 2, 'imp sling shot');
    else log(state, 'The imp\'s stone cracks against cover where you stood.');
  } else if (intent.type === 'drain') {
    if (Math.abs(p.x - e.x) + Math.abs(p.y - e.y) <= 1) {
      damagePlayer(state, 2, 'wraith drain');
      p.breath = Math.max(0, p.breath - 2);
      log(state, 'The drain steals your breath too.');
    } else log(state, 'You slip out of the wraith\'s reach.');
  } else if (intent.type === 'slam') {
    if (Math.abs(p.x - intent.x) <= 1 && Math.abs(p.y - intent.y) <= 1) {
      damagePlayer(state, e.kind === 'beast' ? 5 : 4, `${ENEMIES[e.kind].name} slam`);
    } else log(state, `The ${ENEMIES[e.kind].name} slams empty ground. The whole ridge shakes.`);
    e.vulnerable = 1;
  } else if (intent.type === 'strike') {
    if (p.x === intent.x && p.y === intent.y) damagePlayer(state, 2, `${ENEMIES[e.kind].name} strike`);
    else log(state, `The ${ENEMIES[e.kind].name} strikes the empty tile you left.`);
  }
}

function decide(state, e) {
  const p = state.player;
  const dist = Math.hypot(p.x - e.x, p.y - e.y);
  const manhattan = Math.abs(p.x - e.x) + Math.abs(p.y - e.y);
  if (e.kind === 'marmot') {
    if (dist < 3) {
      const step = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => [e.x + dx, e.y + dy])
        .filter(([x, y]) => passableFor(state, x, y, 'enemy') && !enemyAt(state, x, y) && !(x === p.x && y === p.y))
        .sort((a, b) => Math.hypot(b[0] - p.x, b[1] - p.y) - Math.hypot(a[0] - p.x, a[1] - p.y))[0];
      if (step) { e.x = step[0]; e.y = step[1]; }
    }
    return;
  }
  const dark = DARK_REGIONS.has(regionOf(e.x, e.y));
  let sense = dark ? (hasGear(state, 'lantern') && e.kind === 'wraith' ? 8 : 4) : 7;
  if (p.hidden && dist > 2) sense = 0;
  if (dist <= sense && losClear(state, e.x, e.y, p.x, p.y)) e.alerted = true;
  if (!e.alerted) return;
  if (p.hidden && dist > 2) { e.alerted = false; return; }
  if (e.recover) { // winded from its last attack: it repositions, it does not telegraph
    e.recover = false;
    if (manhattan > 1) {
      const step = pathStep(state, e);
      if (step && !(step[0] === p.x && step[1] === p.y) && !enemyAt(state, step[0], step[1])) { e.x = step[0]; e.y = step[1]; }
    }
    return;
  }

  // Telegraph the signature attack when its shape fits; else close in.
  if (e.kind === 'wolf' || e.kind === 'beast') {
    const range = e.kind === 'beast' ? 5 : 4;
    if (dist >= 2 && dist <= range && losClear(state, e.x, e.y, p.x, p.y)) {
      e.intent = { type: 'pounce', x: p.x, y: p.y };
      return;
    }
  }
  if (e.kind === 'goat' && (p.x === e.x || p.y === e.y) && manhattan >= 2 && manhattan <= 5
    && losClear(state, e.x, e.y, p.x, p.y)) {
    e.intent = { type: 'charge', dx: Math.sign(p.x - e.x), dy: Math.sign(p.y - e.y), x: p.x, y: p.y };
    return;
  }
  if (e.kind === 'imp') {
    if (dist >= 3 && dist <= 6 && losClear(state, e.x, e.y, p.x, p.y)) {
      e.intent = { type: 'shot', x: p.x, y: p.y };
      return;
    }
    if (dist < 3) { // keep its distance
      const step = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => [e.x + dx, e.y + dy])
        .filter(([x, y]) => passableFor(state, x, y, 'enemy') && !enemyAt(state, x, y) && !(x === p.x && y === p.y))
        .sort((a, b) => Math.hypot(b[0] - p.x, b[1] - p.y) - Math.hypot(a[0] - p.x, a[1] - p.y))[0];
      if (step) { e.x = step[0]; e.y = step[1]; }
      return;
    }
  }
  if (e.kind === 'wraith') {
    if (manhattan <= 1) { e.intent = { type: 'drain', x: p.x, y: p.y }; return; }
    if (dist <= 6) { // blink to a tile beside the player
      const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => [p.x + dx, p.y + dy])
        .filter(([x, y]) => passableFor(state, x, y, 'enemy') && !enemyAt(state, x, y));
      if (spots.length) {
        const s = state.rng.pick(spots);
        e.x = s[0]; e.y = s[1];
        e.intent = { type: 'drain', x: p.x, y: p.y };
        log(state, 'The wraith blinks beside you, cold as a held breath.');
        return;
      }
    }
  }
  if ((e.kind === 'yeti' || e.kind === 'beast') && manhattan <= 2) {
    e.intent = { type: 'slam', x: e.x, y: e.y };
    return;
  }
  if (manhattan <= 1) { e.intent = { type: 'strike', x: p.x, y: p.y }; return; }
  const step = pathStep(state, e);
  if (step && !(step[0] === p.x && step[1] === p.y) && !enemyAt(state, step[0], step[1])) {
    e.x = step[0]; e.y = step[1];
  }
}

function enemyPhase(state) {
  // Telegraphs resolve first, against where you chose to end your turn.
  for (const e of state.enemies) {
    if (state.phase !== 'play') return;
    if (e.hp > 0 && e.intent) resolveIntent(state, e);
  }
  for (const e of state.enemies) {
    if (state.phase !== 'play') return;
    if (e.hp <= 0) continue;
    if (e.stun > 0) { e.stun -= 1; continue; }
    decide(state, e);
  }
  state.enemies = state.enemies.filter((e) => e.hp > 0);
}

/** Tiles marked by a telegraphed attack, for the renderer: Map "x,y" -> kind. */
export function markedTiles(state) {
  const marks = new Map();
  for (const e of state.enemies) {
    if (e.hp <= 0 || !e.intent || !canSee(state, e.x, e.y)) continue;
    const it = e.intent;
    if (it.type === 'slam') {
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) marks.set(`${it.x + dx},${it.y + dy}`, 'slam');
    } else if (it.type === 'charge') {
      let x = e.x; let y = e.y;
      for (let i = 0; i < 6; i += 1) {
        x += it.dx; y += it.dy;
        marks.set(`${x},${y}`, 'charge');
        if (!passableFor(state, x, y, 'enemy')) break;
      }
    } else if (it.type === 'shot') {
      const steps = Math.max(Math.abs(it.x - e.x), Math.abs(it.y - e.y));
      for (let i = 1; i <= steps; i += 1) {
        marks.set(`${Math.round(e.x + ((it.x - e.x) * i) / steps)},${Math.round(e.y + ((it.y - e.y) * i) / steps)}`, 'shot');
      }
    } else {
      marks.set(`${it.x},${it.y}`, it.type);
    }
  }
  return marks;
}

/** Compass hint toward the current goal (objective, then trailhead). */
export function goalHint(state) {
  const target = state.questDone ? state.trailhead : state.objective;
  const dx = target.x - state.player.x; const dy = target.y - state.player.y;
  const ns = dy < -2 ? 'N' : dy > 2 ? 'S' : '';
  const ew = dx > 2 ? 'E' : dx < -2 ? 'W' : '';
  const dir = ns + ew || 'here';
  return `${state.questDone ? 'Trailhead <' : 'Objective'}: ${dir}, ${Math.round(Math.hypot(dx, dy))} tiles`;
}
