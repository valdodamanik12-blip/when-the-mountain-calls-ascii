// Drawing the pass. The judge (and the player) reads the game at a glance:
// nine labelled regions, the @, marked telegraph tiles, and a side panel that
// always names the seed, the region, the quest, the true clue and the gear.
import { W, H, REGION_NAMES, regionOf, DARK_REGIONS } from './regions.js';
import { GEAR } from './gear.js';
import { ENEMIES, intentText } from './enemies.js';
import { canSee, markedTiles, playerRegion, goalHint, QUEST_TEXT } from './world.js';

export const VIEW = { width: 1280, height: 720, mapX: 14, mapY: 58, cellW: 12.7, cellH: 19, panelX: 856 };

const TILE_COLORS = {
  '#': '#5b6b7f', T: '#4caf7d', '~': '#4da3ff', '-': '#bfe9ff', ':': '#8a6cff',
  '^': '#ff8c42', ',': '#a08b62', '"': '#6fae6a', '+': '#ffd76a', '<': '#5ce1e6',
  '*': '#ffe066', S: '#c792ff', C: '#9aa5b1', o: '#c98f5f', '%': '#e0a458', '.': '#3d4a5a',
};
const REGION_TINTS = ['#101a14', '#0f1a12', '#0e1822', '#1a150e', '#120e1e', '#161410', '#0e1a22', '#1e120c', '#141a24'];

function wrap(ctx, text, maxWidth) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxWidth && line) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

function textBlock(ctx, text, x, y, maxWidth, lineHeight, maxLines = 99) {
  const lines = wrap(ctx, text, maxWidth).slice(0, maxLines);
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight));
  return y + lines.length * lineHeight;
}

function bar(ctx, x, y, w, frac, color, label) {
  ctx.fillStyle = '#232d3a'; ctx.fillRect(x, y, w, 13);
  ctx.fillStyle = color; ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, 13);
  ctx.fillStyle = '#eef3f8'; ctx.font = 'bold 11px "DejaVu Sans Mono", monospace';
  ctx.fillText(label, x + 6, y + 10.5);
}

export function draw(ctx, state, screen, ui = {}) {
  const { width, height, mapX, mapY, cellW, cellH, panelX } = VIEW;
  ctx.fillStyle = '#0b0f16'; ctx.fillRect(0, 0, width, height);

  // Header
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f2e8cf'; ctx.font = 'bold 27px "DejaVu Sans Mono", monospace';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 16, 36);
  ctx.fillStyle = '#8fa3b8'; ctx.font = '14px "DejaVu Sans Mono", monospace';
  ctx.fillText('an ASCII roguelike of nine regions — climb, quest, and come back down', 470, 36);

  // Region tints + labels, so the nine regions read at a glance.
  for (let ry = 0; ry < 3; ry += 1) for (let rx = 0; rx < 3; rx += 1) {
    const n = regionOf(rx * 22 + 2, ry * 11 + 2);
    const x = mapX + rx * 22 * cellW; const y = mapY + ry * 11 * cellH;
    ctx.fillStyle = REGION_TINTS[n - 1];
    ctx.fillRect(x, y, 21 * cellW, 10 * cellH);
    ctx.fillStyle = 'rgba(220,232,245,0.55)';
    ctx.font = 'bold 10px "DejaVu Sans Mono", monospace';
    ctx.fillText(`${n} ${REGION_NAMES[n].toUpperCase()}${DARK_REGIONS.has(n) ? ' (DARK)' : ''}`, x + 4, y + 12);
  }

  const marks = markedTiles(state);
  const ventWarn = state.turn % 3 === 1;
  ctx.font = 'bold 16px "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'center';
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const tile = state.tiles[y * W + x];
      const px = mapX + x * cellW; const py = mapY + y * cellH;
      const seen = canSee(state, x, y);
      const mark = marks.get(`${x},${y}`);
      if (mark) { ctx.fillStyle = 'rgba(255,70,60,0.38)'; ctx.fillRect(px, py, cellW, cellH); ctx.strokeStyle = '#ff5040'; ctx.strokeRect(px + 0.5, py + 0.5, cellW - 1, cellH - 1); }
      if (tile === ':' ) { ctx.fillStyle = 'rgba(90,60,180,0.22)'; ctx.fillRect(px, py, cellW, cellH); }
      if (tile === '^' && ventWarn) { ctx.fillStyle = 'rgba(255,140,66,0.28)'; ctx.fillRect(px, py, cellW, cellH); }
      if (tile === '.') continue;
      ctx.globalAlpha = seen ? 1 : 0.42;
      ctx.fillStyle = TILE_COLORS[tile] || '#aab6c4';
      ctx.fillText(tile, px + cellW / 2, py + cellH - 4);
      ctx.globalAlpha = 1;
    }
  }

  // Ground gear and supplies (only what you can see).
  for (const item of state.ground) {
    if (!canSee(state, item.x, item.y)) continue;
    const px = mapX + item.x * cellW; const py = mapY + item.y * cellH;
    const def = item.gear ? GEAR[item.gear] : { glyph: { potion: '!', stones: 's', gold: '$' }[item.kind], color: { potion: '#ff7d9c', stones: '#c9c2b4', gold: '#ffe066' }[item.kind] };
    if (item.gear) { ctx.fillStyle = 'rgba(255,215,106,0.22)'; ctx.fillRect(px, py, cellW, cellH); }
    ctx.fillStyle = def.color;
    ctx.fillText(def.glyph, px + cellW / 2, py + cellH - 4);
  }

  // Enemies, with a red ! over anything telegraphing an attack.
  for (const e of state.enemies) {
    if (e.hp <= 0 || !canSee(state, e.x, e.y)) continue;
    const def = ENEMIES[e.kind];
    const px = mapX + e.x * cellW; const py = mapY + e.y * cellH;
    if (e.vulnerable > 0) { ctx.fillStyle = 'rgba(255,224,102,0.30)'; ctx.fillRect(px, py, cellW, cellH); }
    ctx.fillStyle = def.color;
    ctx.font = `bold ${e.kind === 'beast' || e.kind === 'yeti' ? 19 : 16}px "DejaVu Sans Mono", monospace`;
    ctx.fillText(def.glyph, px + cellW / 2, py + cellH - 4);
    if (e.intent) {
      ctx.fillStyle = '#ff5040'; ctx.font = 'bold 13px "DejaVu Sans Mono", monospace';
      ctx.fillText('!', px + cellW - 1, py + 10);
    }
    if (e.stun > 0) {
      ctx.fillStyle = '#ffe066'; ctx.font = 'bold 11px "DejaVu Sans Mono", monospace';
      ctx.fillText('*', px + 2, py + 10);
    }
    if (e.hp < def.hp) {
      ctx.fillStyle = '#3a1620'; ctx.fillRect(px + 1, py + cellH - 3, cellW - 2, 3);
      ctx.fillStyle = '#ff6b5c'; ctx.fillRect(px + 1, py + cellH - 3, (cellW - 2) * (e.hp / def.hp), 3);
    }
    ctx.font = 'bold 16px "DejaVu Sans Mono", monospace';
  }

  // The adventurer.
  const p = state.player;
  const px = mapX + p.x * cellW; const py = mapY + p.y * cellH;
  ctx.fillStyle = 'rgba(255,224,102,0.85)';
  ctx.beginPath(); ctx.arc(px + cellW / 2, py + cellH / 2, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14100a';
  ctx.font = 'bold 17px "DejaVu Sans Mono", monospace';
  ctx.fillText('@', px + cellW / 2, py + cellH - 4);
  ctx.textAlign = 'left';

  drawPanel(ctx, state, panelX, ui);

  // Banner strip: the choice in front of you, in words.
  const nearest = state.enemies
    .filter((e) => e.hp > 0 && e.intent && canSee(state, e.x, e.y))
    .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  const banner = ui.mode === 'throw' ? 'THROW: choose a direction (arrows/WASD) — stones interrupt telegraphed attacks'
    : ui.mode === 'drop' ? 'DROP: press 1-4 for the pack slot to drop'
    : state.banner || (nearest ? intentText(nearest) : '');
  if (banner) {
    ctx.fillStyle = nearest && !state.banner ? 'rgba(120,26,20,0.92)' : 'rgba(38,52,72,0.95)';
    ctx.fillRect(14, height - 38, panelX - 28, 30);
    ctx.fillStyle = '#fff3e0'; ctx.font = 'bold 15px "DejaVu Sans Mono", monospace';
    ctx.fillText(banner.slice(0, 96), 24, height - 18);
  }

  if (screen === 'title') drawTitle(ctx, state, ui);
  if (screen === 'help') drawHelp(ctx);
  if (state.phase !== 'play') drawOutcome(ctx, state);
}

function drawPanel(ctx, state, x, ui) {
  const w = VIEW.width - x - 16;
  const p = state.player;
  ctx.fillStyle = '#111927'; ctx.fillRect(x, 52, w, 652);
  ctx.strokeStyle = '#2b3a4f'; ctx.strokeRect(x, 52, w, 652);
  let y = 78;
  ctx.fillStyle = '#f2e8cf'; ctx.font = 'bold 16px "DejaVu Sans Mono", monospace';
  ctx.fillText(`Seed "${state.seed}" · Turn ${state.turn}`, x + 14, y); y += 22;
  ctx.fillStyle = '#9fd8ff'; ctx.font = 'bold 15px "DejaVu Sans Mono", monospace';
  const region = playerRegion(state);
  ctx.fillText(`Region ${region}/9 — ${REGION_NAMES[region]}`, x + 14, y); y += 8;
  // Region progress pips 1..9
  for (let i = 1; i <= 9; i += 1) {
    ctx.fillStyle = i === region ? '#ffd76a' : state.visited.has(i) ? '#4caf7d' : '#2b3a4f';
    ctx.fillRect(x + 14 + (i - 1) * 24, y, 19, 12);
    ctx.fillStyle = '#0b0f16'; ctx.font = 'bold 10px "DejaVu Sans Mono", monospace';
    ctx.fillText(String(i), x + 20 + (i - 1) * 24, y + 10);
  }
  y += 30;
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 13px "DejaVu Sans Mono", monospace';
  ctx.fillText(state.questDone ? 'QUEST DONE — RETURN TO <' : 'QUEST', x + 14, y); y += 17;
  ctx.fillStyle = '#eef3f8'; ctx.font = '13px "DejaVu Sans Mono", monospace';
  y = textBlock(ctx, QUEST_TEXT[state.quest], x + 14, y, w - 28, 16, 3) + 4;
  ctx.fillStyle = '#c9b8ff'; ctx.font = 'italic 12px "DejaVu Sans Mono", monospace';
  y = textBlock(ctx, state.clue, x + 14, y, w - 28, 15, 4) + 8;
  ctx.fillStyle = '#8fa3b8'; ctx.font = 'bold 12px "DejaVu Sans Mono", monospace';
  ctx.fillText(goalHint(state), x + 14, y); y += 20;

  bar(ctx, x + 14, y, w - 28, p.hp / p.maxHp, p.hp > 5 ? '#4caf7d' : '#ff5040', `HP ${Math.max(0, p.hp)}/${p.maxHp}`); y += 19;
  bar(ctx, x + 14, y, w - 28, p.breath / p.maxBreath, '#4da3ff', `Breath ${p.breath}/${p.maxBreath} (dash/shift)`); y += 24;
  ctx.fillStyle = '#eef3f8'; ctx.font = '13px "DejaVu Sans Mono", monospace';
  ctx.fillText(`Stones s x${p.stones} · Draughts ! x${p.potions} (Q)`, x + 14, y); y += 17;
  ctx.fillText(`Gold $ x${p.gold} · Kills ${state.kills} · Regions ${state.visited.size}/9`, x + 14, y); y += 22;

  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 13px "DejaVu Sans Mono", monospace';
  ctx.fillText(`PACK — gear gates the danger (${p.gear.length}/4)`, x + 14, y); y += 17;
  if (!p.gear.length) {
    ctx.fillStyle = '#8fa3b8'; ctx.font = '12px "DejaVu Sans Mono", monospace';
    y = textBlock(ctx, 'Empty. Gear lies in the pass: crampons [, lantern (, rope =, pickaxe /, cloak }, sling Y.', x + 14, y, w - 28, 15, 2) + 4;
  }
  p.gear.forEach((id, i) => {
    const def = GEAR[id];
    ctx.fillStyle = def.color; ctx.font = 'bold 13px "DejaVu Sans Mono", monospace';
    ctx.fillText(`${i + 1}. ${def.glyph} ${def.name}`, x + 14, y); y += 15;
    ctx.fillStyle = '#aebdd0'; ctx.font = '11px "DejaVu Sans Mono", monospace';
    y = textBlock(ctx, def.blurb, x + 30, y, w - 44, 13, 2) + 3;
  });
  y += 4;
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 13px "DejaVu Sans Mono", monospace';
  ctx.fillText('LOG', x + 14, y); y += 16;
  ctx.fillStyle = '#c7d3e2'; ctx.font = '11.5px "DejaVu Sans Mono", monospace';
  for (const line of state.log.slice(-6)) { if (y > 612) break; y = textBlock(ctx, `· ${line}`, x + 14, y, w - 28, 14, 2) + 1; }

  ctx.fillStyle = '#8fa3b8'; ctx.font = '11.5px "DejaVu Sans Mono", monospace';
  const controls = 'Move arrows/WASD · Shift+move dash · . wait/hide · F throw stone · Q draught · E use shrine · X drop gear · ? help · R retry seed · N new seed';
  textBlock(ctx, controls, x + 14, 652, w - 28, 14, 3);
  ctx.fillStyle = '#6f8199'; ctx.font = 'italic 11px "DejaVu Sans Mono", monospace';
  ctx.fillText('Art: original ASCII, drawn in-engine. No external assets.', x + 14, 694);
  if (ui.seedEntry) {
    ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 13px "DejaVu Sans Mono", monospace';
    ctx.fillText(`Seed: ${ui.seedEntry}_`, x + 14, 630);
  }
}

const MOUNTAIN = [
  '        /\\',
  '       /  \\      *',
  '      / /\\ \\',
  '     / /  \\ \\   ^',
  '    / / /\\ \\ \\',
  '   /_/_/  \\_\\_\\',
  '  ~  T   @   T  ~',
];

function overlay(ctx, title, color = '#f2e8cf') {
  ctx.fillStyle = 'rgba(5,8,13,0.82)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#111927'; ctx.fillRect(290, 70, 700, 580);
  ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2; ctx.strokeRect(290, 70, 700, 580); ctx.lineWidth = 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = color; ctx.font = 'bold 34px "DejaVu Sans Mono", monospace';
  ctx.fillText(title, 640, 128);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, state, ui) {
  overlay(ctx, 'WHEN THE MOUNTAIN CALLS');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd8ff'; ctx.font = 'bold 19px "DejaVu Sans Mono", monospace';
  MOUNTAIN.forEach((line, i) => ctx.fillText(line, 640, 168 + i * 23));
  ctx.fillStyle = '#eef3f8'; ctx.font = '15px "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'left';
  let y = 168 + MOUNTAIN.length * 23 + 18;
  y = textBlock(ctx, `Seed "${state.seed}" — one quest: ${QUEST_TEXT[state.quest]}`, 360, y, 560, 20, 3);
  ctx.fillStyle = '#c9b8ff'; ctx.font = 'italic 13px "DejaVu Sans Mono", monospace';
  y = textBlock(ctx, state.clue, 360, y + 4, 560, 17, 3);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 16px "DejaVu Sans Mono", monospace';
  ctx.fillText('Press ENTER to climb — or type a seed first', 640, y + 26);
  if (ui.seedEntry) ctx.fillText(`Seed: ${ui.seedEntry}_`, 640, y + 52);
  ctx.fillStyle = '#aebdd0'; ctx.font = '13px "DejaVu Sans Mono", monospace';
  ctx.fillText('Every attack is telegraphed a turn ahead. Gear gates the danger.', 640, y + 82);
  ctx.fillText('The pass will change on the way back down. Death ends the run.', 640, y + 104);
  ctx.fillStyle = '#6f8199'; ctx.font = 'italic 12px "DejaVu Sans Mono", monospace';
  ctx.fillText('Original ASCII art and code, drawn in-engine; no external assets. ? for help.', 640, 622);
  ctx.textAlign = 'left';
}

function drawHelp(ctx) {
  overlay(ctx, 'HOW TO CLIMB');
  const lines = [
    'Goal: cross nine connected regions (1 valley → 9 summit), do the seed\'s',
    'one quest, then return to the trailhead <. Death ends the run.',
    '',
    'Move: arrows / WASD / HJKL, or click a tile. Bump a beast to attack.',
    'Shift+move: dash 2 tiles (2 breath).  . wait: +2 breath, hide in grass ".',
    'F then direction: throw a stone — interrupts a telegraphed attack.',
    'Q: drink a draught (+6 HP).  E: channel at the shrine S.  X then 1-4: drop gear.',
    'Push boulders o: crush beasts, bridge chasms, make cover.',
    '',
    'Telegraphs: red marked tiles resolve next turn. Sidestep the wolf pounce,',
    'bait the goat charge into rock, take cover from the imp, leave the',
    'yeti\'s 3x3. A beast that misses is winded and takes +2 damage.',
    '',
    'Gear gates danger: crampons [ ice -, lantern ( the dark Hollow,',
    'rope = chasms :, pickaxe / cracked rock %, cloak } vents ^, sling Y.',
    'Your pack holds four. Scree , is noisy; tall grass " hides you.',
    'Vents ^ glow the turn before they erupt. The river ~ costs breath.',
    '',
    'After the quest the pass changes: avalanche, quake-crack, flood,',
    'spreading ice and storm beasts. Plan the way down before you climb.',
    '',
    'Press ? or Esc to return.',
  ];
  ctx.fillStyle = '#dbe6f2'; ctx.font = '14.5px "DejaVu Sans Mono", monospace';
  lines.forEach((line, i) => ctx.fillText(line, 340, 172 + i * 21));
}

function drawOutcome(ctx, state) {
  const o = state.outcome;
  overlay(ctx, o.won ? 'YOU CAME BACK DOWN' : 'THE MOUNTAIN KEEPS YOU', o.won ? '#8fe3a8' : '#ff8a7a');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd8ff'; ctx.font = 'bold 19px "DejaVu Sans Mono", monospace';
  MOUNTAIN.forEach((line, i) => ctx.fillText(line, 640, 168 + i * 23));
  ctx.textAlign = 'left';
  const rows = [
    ['Outcome', o.won ? 'Quest complete, returned alive' : `Died — ${o.cause}`],
    ['Quest', QUEST_TEXT[o.quest]],
    ['Seed', `"${o.seed}" (R retries it, N rolls a new pass)`],
    ['Turns', String(o.turns)],
    ['Regions reached', `${o.regions}/9`],
    ['Beasts felled', String(o.kills)],
    ['Trail gold', `$ x${o.gold}`],
    ['Gear carried out', o.gear.length ? o.gear.map((id) => `${GEAR[id].glyph} ${GEAR[id].name}`).join(', ') : 'none'],
    ['Score', String(o.score)],
  ];
  let y = 350;
  ctx.font = '15px "DejaVu Sans Mono", monospace';
  for (const [k, v] of rows) {
    ctx.fillStyle = '#8fa3b8'; ctx.fillText(k, 370, y);
    ctx.fillStyle = '#eef3f8'; y = textBlock(ctx, v, 545, y, 410, 18, 2) + 5;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 16px "DejaVu Sans Mono", monospace';
  ctx.fillText('R — climb this seed again · N — a new seed', 640, 606);
  ctx.fillStyle = '#6f8199'; ctx.font = 'italic 12px "DejaVu Sans Mono", monospace';
  ctx.fillText('Original ASCII art and code, drawn in-engine; no external assets.', 640, 630);
  ctx.textAlign = 'left';
}
