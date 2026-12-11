// Boot: read the seed (and screenshot scene) from the URL, build the run,
// and drive it with keyboard turns and tile clicks. No network, no assets.
import { newRun, act } from './world.js';
import { draw, VIEW } from './render.js';
import { keyIntent } from './input.js';
import { stageShot } from './shots.js';
import { randomSeed } from './rng.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

let seed = params.get('seed') || randomSeed();
let state = newRun(seed);
let screen = 'title';
const ui = { mode: null, seedEntry: '' };
const shot = params.get('shot');
if (shot) screen = stageShot(shot, state);

function render() {
  draw(ctx, state, screen, ui);
  const last = state.log[state.log.length - 1] || '';
  status.textContent = `${state.banner || last} HP ${Math.max(0, state.player.hp)}.`;
}

function restart(newSeed) {
  seed = newSeed;
  state = newRun(seed);
  screen = 'play';
  ui.mode = null;
  ui.seedEntry = '';
  render();
}

addEventListener('keydown', (event) => {
  const intent = keyIntent(event, { screen, mode: ui.mode });
  if (!intent) return;
  event.preventDefault();
  if (intent.kind === 'act') {
    ui.mode = null;
    act(state, intent.action);
  } else if (intent.kind === 'mode') {
    ui.mode = intent.mode;
  } else if (intent.name === 'start') {
    restart(ui.seedEntry || seed);
    return;
  } else if (intent.name === 'help') {
    screen = screen === 'help' ? (state.turn === 0 && state.phase === 'play' ? 'title' : 'play') : 'help';
  } else if (intent.name === 'seed-char') {
    ui.seedEntry = (ui.seedEntry + intent.char).slice(0, 24);
  } else if (intent.name === 'seed-backspace') {
    ui.seedEntry = ui.seedEntry.slice(0, -1);
  } else if (intent.name === 'retry') {
    restart(seed);
    return;
  } else if (intent.name === 'new-seed') {
    restart(randomSeed());
    return;
  }
  render();
});

// Mouse: click a tile to step toward it (or bump what stands there).
canvas.addEventListener('click', (event) => {
  if (screen !== 'play' || state.phase !== 'play') return;
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * VIEW.width;
  const y = ((event.clientY - rect.top) / rect.height) * VIEW.height;
  const tx = Math.floor((x - VIEW.mapX) / VIEW.cellW);
  const ty = Math.floor((y - VIEW.mapY) / VIEW.cellH);
  const dx = Math.sign(tx - state.player.x);
  const dy = Math.sign(ty - state.player.y);
  if (dx === 0 && dy === 0) act(state, { type: 'wait' });
  else if (Math.abs(tx - state.player.x) >= Math.abs(ty - state.player.y)) act(state, { type: 'move', dx, dy: 0 });
  else act(state, { type: 'move', dx: 0, dy });
  render();
});

render();
