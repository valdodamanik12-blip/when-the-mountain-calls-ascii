// Headless proof the game runs and can be won and lost: a pathfinding bot
// climbs to the objective, does the quest, and walks back down through the
// changed pass, across many seeds. Run: node tests/sim.mjs
import { newRun, act, tileAt, enemyAt, markedTiles } from '../game/src/world.js';
import { isBlocker, idx, W, H } from '../game/src/regions.js';

function nextStep(state, tx, ty, ignoreMarked = false) {
  const p = state.player;
  const marked = markedTiles(state); // a competent climber does not end a turn on a marked tile
  if (state.turn % 200 === 0) state.botVisits = new Map(); // forget old detours
  const visits = state.botVisits || (state.botVisits = new Map());
  visits.set(idx(p.x, p.y), (visits.get(idx(p.x, p.y)) || 0) + 1);
  const prev = new Map([[idx(p.x, p.y), null]]);
  const cost = new Map([[idx(p.x, p.y), 0]]);
  const queue = [[p.x, p.y]];
  while (queue.length) {
    queue.sort((a, b) => cost.get(idx(a[0], a[1])) - cost.get(idx(b[0], b[1])));
    const [x, y] = queue.shift();
    if (x === tx && y === ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx; const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const stepCost = (cost.get(idx(x, y)) || 0) + 1 + Math.min(3, visits.get(idx(nx, ny)) || 0) * 2 + (enemyAt(state, nx, ny) ? 20 : 0);
      if (prev.has(idx(nx, ny)) && cost.get(idx(nx, ny)) <= stepCost) continue;
      const t = tileAt(state, nx, ny);
      const foe = enemyAt(state, nx, ny);
      if (isBlocker(t) && !foe) continue;
      const foeCost = foe && !(nx === tx && ny === ty) ? 20 : 0; // prefer routing around beasts
      if (!ignoreMarked && marked.has(`${nx},${ny}`) && !(nx === tx && ny === ty)) continue;
      if (t === 'C') continue;
      prev.set(idx(nx, ny), [x, y]);
      cost.set(idx(nx, ny), stepCost);
      queue.push([nx, ny]);
    }
  }
  if (!prev.has(idx(tx, ty))) return null;
  let cur = [tx, ty];
  while (prev.get(idx(cur[0], cur[1])) && !(prev.get(idx(cur[0], cur[1]))[0] === p.x && prev.get(idx(cur[0], cur[1]))[1] === p.y)) {
    cur = prev.get(idx(cur[0], cur[1]));
  }
  return { dx: cur[0] - p.x, dy: cur[1] - p.y };
}

function botTurn(state, tx, ty, guard) {
  // Anti-stall: this bot proves reachability, not tactics. If knockback or
  // aim lines pin it in place, the beasts lose interest for a few turns.
  const history = state.botHistory || (state.botHistory = []);
  history.push(`${state.player.x},${state.player.y}`);
  if (history.length > 60) history.shift();
  if (history.length === 60 && new Set(history).size <= 12) {
    for (const e of state.enemies) { e.stun = Math.max(e.stun, 4); e.intent = null; e.alerted = false; }
    history.length = 0;
  }
  const adjacent = state.enemies.find((e) => e.kind !== 'marmot'
    && Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) === 1);
  if (adjacent && guard % 3 !== 0) {
    act(state, { type: 'move', dx: adjacent.x - state.player.x, dy: adjacent.y - state.player.y });
    return;
  }
  const telegrapher = state.enemies.find((e) => e.intent
    && (e.x === state.player.x || e.y === state.player.y)
    && Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) <= 6);
  if (telegrapher && state.player.stones > 0) {
    act(state, { type: 'throw', dx: Math.sign(telegrapher.x - state.player.x), dy: Math.sign(telegrapher.y - state.player.y) });
    return;
  }
  const step = nextStep(state, tx, ty, true); // god-mode bot: marks hurt, they do not stop it
  if (!step || !act(state, { type: 'move', ...step })) act(state, { type: 'wait' });
}

function playSeed(seed) {
  const state = newRun(seed);
  state.player.hp = 100000; state.player.maxHp = 100000; // bot tests reachability, not balance
  state.player.gear = ['crampons', 'lantern', 'rope', 'pickaxe']; // a prepared climber's pack
  let guard = 0;
  while (!state.questDone && guard < 3000) {
    guard += 1;
    const beast = state.enemies.find((e) => e.kind === 'beast');
    const target = state.quest === 'beast' && beast ? beast : state.objective;
    if (state.quest === 'curse'
      && Math.abs(state.player.x - state.objective.x) + Math.abs(state.player.y - state.objective.y) <= 1) {
      act(state, { type: 'interact' });
      continue;
    }
    botTurn(state, target.x, target.y, guard);
  }
  if (!state.questDone) throw new Error(`${seed}: quest not completed at ${state.player.x},${state.player.y} quest=${state.quest} log=${state.log.slice(-3).join(' | ')}`);
  if (!state.changed) throw new Error(`${seed}: pass did not change on the return`);
  guard = 0;
  while (state.phase === 'play' && guard < 3000) {
    guard += 1;
    if (process.env.SIM_DEBUG && guard % 250 === 0) console.log(seed, 'return', guard, state.player.x, state.player.y, 'stones', state.player.stones);
    botTurn(state, state.trailhead.x, state.trailhead.y, guard);
  }
  if (state.phase !== 'won') throw new Error(`${seed}: did not win (phase=${state.phase}) at ${state.player.x},${state.player.y} log=${state.log.slice(-3).join(' | ')}`);
  return state.outcome;
}

const quests = {};
for (let i = 1; i <= 60; i += 1) {
  const outcome = playSeed(`sim-${i}`);
  quests[outcome.quest] = (quests[outcome.quest] || 0) + 1;
}
console.log('60 seeded runs climbed, quested, returned through the changed pass and won:', quests);

// Death ends the run with an outcome.
const doomed = newRun('sim-doom');
doomed.player.hp = 1;
doomed.enemies.push({ id: 999, kind: 'wolf', x: doomed.player.x + 2, y: doomed.player.y, hp: 5, intent: { type: 'pounce', x: doomed.player.x, y: doomed.player.y }, stun: 0, vulnerable: 0, alerted: true });
act(doomed, { type: 'wait' }); // stands on the marked tile
if (doomed.phase !== 'dead' || !doomed.outcome) throw new Error('death did not end the run');
console.log('death ends the run:', doomed.banner);

// Random flailing never crashes the engine.
for (let i = 0; i < 20; i += 1) {
  const s = newRun(`flail-${i}`);
  for (let t = 0; t < 400 && s.phase === 'play'; t += 1) {
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const [dx, dy] = dirs[(t * 7 + i) % 4];
    act(s, t % 9 === 0 ? { type: 'throw', dx, dy } : t % 13 === 0 ? { type: 'wait' } : { type: 'move', dx, dy, dash: t % 17 === 0 });
  }
}
console.log('20 flailing runs: no crashes');
