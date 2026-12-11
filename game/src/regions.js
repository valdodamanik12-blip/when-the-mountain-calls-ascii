// The pass itself: nine connected regions in a snake up the mountain, built
// from the seed. Region 1 is the valley trailhead, region 9 the summit; the
// only way up is through each region in turn, unless your gear opens a
// shortcut (rope over a chasm, pickaxe through cracked rock).
//
//   [7 Icefall] [8 Ember Steps] [9 Summit]
//   [6 Wind Ridge] [5 The Hollow] [4 Scree Slope]
//   [1 Valley Trail] [2 Pinewood] [3 River Ford]
import { makeRng } from './rng.js';
import { GEAR } from './gear.js';

export const W = 65;
export const H = 32;
const RW = 21; // region width; one wall column between regions
const RH = 10; // region height; one wall row between regions

export const REGION_NAMES = {
  1: 'Valley Trail', 2: 'Pinewood', 3: 'River Ford', 4: 'Scree Slope',
  5: 'The Hollow', 6: 'Wind Ridge', 7: 'Icefall', 8: 'Ember Steps', 9: 'The Summit',
};
export const DARK_REGIONS = new Set([5]);

/** Region number (1-9) of a tile, or 0 for the wall lines between regions. */
export function regionOf(x, y) {
  const rx = x === 21 || x === 43 ? -1 : Math.floor(x / (RW + 1));
  const ry = y === 10 || y === 21 ? -1 : Math.floor(y / (RH + 1));
  if (rx < 0 || ry < 0) return 0;
  const snake = [[7, 8, 9], [6, 5, 4], [1, 2, 3]];
  return snake[ry][rx];
}

function regionRect(n) {
  const pos = { 1: [0, 2], 2: [1, 2], 3: [2, 2], 4: [2, 1], 5: [1, 1], 6: [0, 1], 7: [0, 0], 8: [1, 0], 9: [2, 0] }[n];
  return { x0: pos[0] * (RW + 1), y0: pos[1] * (RH + 1), w: RW, h: RH };
}

export const idx = (x, y) => y * W + x;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

/** Tiles nobody walks through without the right gear (or at all). */
export function isBlocker(tile) {
  return tile === '#' || tile === 'T' || tile === 'o' || tile === '%' || tile === ':';
}

/** Breadth-first reachability over tiles passable with no gear at all. */
export function reachable(tiles, sx, sy) {
  const seen = new Uint8Array(W * H);
  const queue = [[sx, sy]];
  seen[idx(sx, sy)] = 1;
  while (queue.length) {
    const [x, y] = queue.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx; const ny = y + dy;
      if (!inBounds(nx, ny) || seen[idx(nx, ny)] || isBlocker(tiles[idx(nx, ny)])) continue;
      seen[idx(nx, ny)] = 1;
      queue.push([nx, ny]);
    }
  }
  return seen;
}

const QUESTS = ['relic', 'curse', 'beast'];

/**
 * Build the whole pass from a seed: tiles, gates, quest, gear and item
 * placements, enemy spawns. Connectivity of the main route (trailhead ->
 * every gate -> summit objective, with no gear) is guaranteed: any obstacle
 * that would cut the route is simply not placed.
 */
export function generatePass(seed) {
  const rng = makeRng(`pass:${seed}`);
  const quest = QUESTS[rng.int(0, 2)];
  const tiles = new Array(W * H).fill('.');

  // Wall lines between regions and the mountain rim.
  for (let x = 0; x < W; x += 1) for (const y of [0, 10, 21, H - 1]) tiles[idx(x, y)] = '#';
  for (let y = 0; y < H; y += 1) for (const x of [0, 21, 43, W - 1]) tiles[idx(x, y)] = '#';

  // Gates on the snake route, plus gear-locked shortcuts across the walls.
  const gates = []; // {x,y,from,to,kind:'main'|'chasm'|'cracked'}
  const vGate = (wallX, ry, from, to, kind = 'main') => {
    const y = ry * (RH + 1) + rng.int(2, RH - 3);
    tiles[idx(wallX, y)] = kind === 'main' ? '+' : kind === 'chasm' ? ':' : '%';
    gates.push({ x: wallX, y, from, to, kind });
  };
  const hGate = (wallY, rx, from, to, kind = 'main') => {
    const x = rx * (RW + 1) + rng.int(3, RW - 4);
    tiles[idx(x, wallY)] = kind === 'main' ? '+' : kind === 'chasm' ? ':' : '%';
    gates.push({ x, y: wallY, from, to, kind });
  };
  vGate(21, 2, 1, 2); vGate(43, 2, 2, 3); hGate(21, 2, 3, 4);
  vGate(43, 1, 4, 5); vGate(21, 1, 5, 6); hGate(10, 0, 6, 7);
  vGate(21, 0, 7, 8); vGate(43, 0, 8, 9);
  hGate(21, 0, 1, 6, 'cracked'); // pickaxe shortcut, valley -> ridge
  hGate(21, 1, 2, 5, 'chasm'); // rope shortcut, pinewood -> hollow
  hGate(10, 1, 5, 8, 'cracked'); // pickaxe shortcut, hollow -> ember steps
  hGate(10, 2, 4, 9, 'chasm'); // rope shortcut, scree -> summit

  const trailhead = { x: 2, y: 2 * (RH + 1) + 5 };
  const cairn = { x: 5, y: trailhead.y - 2 };
  const summit = regionRect(9);
  const objective = { x: summit.x0 + RW - 5, y: summit.y0 + 4 };
  tiles[idx(trailhead.x, trailhead.y)] = '<';
  tiles[idx(cairn.x, cairn.y)] = 'C';
  tiles[idx(objective.x, objective.y)] = quest === 'relic' ? '*' : quest === 'curse' ? 'S' : '.';

  // Points the no-gear route must always reach.
  const mustReach = [objective, ...gates.filter((g) => g.kind === 'main')];
  const routeIntact = () => {
    const seen = reachable(tiles, trailhead.x, trailhead.y);
    return mustReach.every((p) => seen[idx(p.x, p.y)]);
  };

  const freeIn = (n, margin = 1) => {
    const r = regionRect(n);
    const spots = [];
    for (let y = r.y0 + margin; y < r.y0 + r.h - margin; y += 1) {
      for (let x = r.x0 + margin; x < r.x0 + r.w - margin; x += 1) {
        if (tiles[idx(x, y)] === '.') spots.push({ x, y });
      }
    }
    return spots;
  };
  // Place a tile if it keeps the route intact (blockers) — decoration that is
  // walkable (grass, scree, ice, water, vents) never threatens the route.
  const place = (x, y, tile) => {
    if (!inBounds(x, y) || tiles[idx(x, y)] !== '.') return false;
    if (Math.abs(x - trailhead.x) + Math.abs(y - trailhead.y) < 3) return false;
    if (Math.abs(x - objective.x) + Math.abs(y - objective.y) < 3) return false;
    tiles[idx(x, y)] = tile;
    if (isBlocker(tile) && !routeIntact()) { tiles[idx(x, y)] = '.'; return false; }
    return true;
  };
  const scatter = (n, tile, count) => {
    let done = 0;
    for (const s of rng.shuffle(freeIn(n))) {
      if (done >= count) break;
      if (place(s.x, s.y, tile)) done += 1;
    }
  };

  // Each region's character. Danger is placed before the gear that answers it
  // is guaranteed to exist earlier on the route (see gear.js regions).
  scatter(1, '"', 14); scatter(1, 'T', 7);
  scatter(2, 'T', 34); scatter(2, '"', 10); scatter(2, 'o', 3);
  scatter(3, 'T', 16); scatter(3, '"', 8);
  { // the river: a wading band with one shallow ford
    const r = regionRect(3); const rx = r.x0 + rng.int(8, 12); const fordY = r.y0 + rng.int(2, RH - 3);
    for (let y = r.y0 + 1; y < r.y0 + r.h - 1; y += 1) {
      for (const x of [rx, rx + 1]) if (tiles[idx(x, y)] === '.' && y !== fordY) tiles[idx(x, y)] = '~';
    }
  }
  scatter(4, ',', 60); scatter(4, 'o', 6); scatter(4, '#', 10);
  scatter(5, '#', 26); scatter(5, ':', 8); scatter(5, ',', 20);
  scatter(6, ',', 40); scatter(6, ':', 12); scatter(6, 'o', 5); scatter(6, '#', 8);
  scatter(7, '-', 120); scatter(7, '#', 8); scatter(7, 'o', 3);
  scatter(8, ',', 40); scatter(8, '^', 7); scatter(8, '#', 10); scatter(8, 'o', 3);
  scatter(9, '-', 40); scatter(9, ',', 30); scatter(9, '#', 8); scatter(9, '^', quest === 'beast' ? 2 : 4);

  // Gear, guaranteed on the reachable route before the danger it answers.
  const seen = reachable(tiles, trailhead.x, trailhead.y);
  const gearSpots = [];
  const used = new Set([idx(trailhead.x, trailhead.y), idx(objective.x, objective.y)]);
  const claimSpot = (regions) => {
    for (const n of rng.shuffle(regions)) {
      const spots = rng.shuffle(freeIn(n)).filter((s) => seen[idx(s.x, s.y)] && !used.has(idx(s.x, s.y))
        && gates.every((g) => Math.abs(g.x - s.x) + Math.abs(g.y - s.y) > 2));
      if (spots.length) { used.add(idx(spots[0].x, spots[0].y)); return { ...spots[0], region: n }; }
    }
    return null;
  };
  for (const [id, def] of Object.entries(GEAR)) {
    const spot = claimSpot(def.regions);
    if (spot) gearSpots.push({ id, ...spot });
  }
  const itemSpots = [];
  const addItems = (kind, regions, count) => {
    for (let i = 0; i < count; i += 1) {
      const spot = claimSpot(regions);
      if (spot) itemSpots.push({ kind, ...spot });
    }
  };
  addItems('potion', [2, 5, 7], 3);
  addItems('stones', [1, 2, 3, 4, 6, 7, 8], 6);
  addItems('gold', [2, 3, 4, 5, 6, 7, 8, 9], 8);

  // Who lives where. Ordinary dangers first; the summit beast only on its quest.
  const spawns = [];
  const spawn = (kind, n, count) => {
    for (let i = 0; i < count; i += 1) {
      const spot = claimSpot([n]);
      if (spot) spawns.push({ kind, ...spot });
    }
  };
  spawn('marmot', 1, 1);
  spawn('wolf', 2, 2); spawn('goat', 2, 1);
  spawn('imp', 3, 1); spawn('wolf', 3, 1);
  spawn('goat', 4, 2); spawn('imp', 4, 1);
  spawn('wraith', 5, 2); spawn('imp', 5, 1);
  spawn('goat', 6, 1); spawn('wolf', 6, 1); spawn('imp', 6, 1);
  spawn('wolf', 7, 2); spawn('yeti', 7, 1);
  spawn('imp', 8, 1); spawn('yeti', 8, 1); spawn('wolf', 8, 1);
  if (quest === 'beast') spawns.push({ kind: 'beast', x: objective.x, y: objective.y, region: 9 });
  else { spawn('yeti', 9, 1); spawn('wolf', 9, 1); }

  return { tiles, quest, gates, trailhead, cairn, objective, gearSpots, itemSpots, spawns };
}
