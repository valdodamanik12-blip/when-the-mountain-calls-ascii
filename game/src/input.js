// Keyboard turns. Arrows/WASD/HJKL move (Shift dashes), F arms a stone throw,
// X arms a pack drop, and the title screen takes a typed seed.

const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  K: [0, -1], J: [0, 1], H: [-1, 0], L: [1, 0],
};

/**
 * Translate a keydown into an intent for main.js:
 * {kind:'act', action} | {kind:'mode', mode} | {kind:'ui', name} | null.
 * `ui` carries the current screen and armed mode (throw/drop).
 */
export function keyIntent(event, ui) {
  const key = event.key;
  if (ui.screen === 'title') {
    if (key === 'Enter') return { kind: 'ui', name: 'start' };
    if (key === '?') return { kind: 'ui', name: 'help' };
    if (key === 'Backspace') return { kind: 'ui', name: 'seed-backspace' };
    if (/^[a-zA-Z0-9-]$/.test(key)) return { kind: 'ui', name: 'seed-char', char: key.toLowerCase() };
    return null;
  }
  if (key === '?' || (key === 'Escape' && ui.screen === 'help')) return { kind: 'ui', name: 'help' };
  if (ui.screen === 'help') return null;
  if (key === 'r' || key === 'R') return { kind: 'ui', name: 'retry' };
  if (key === 'n' || key === 'N') return { kind: 'ui', name: 'new-seed' };
  const dir = DIRS[key];
  if (ui.mode === 'throw') {
    if (dir) return { kind: 'act', action: { type: 'throw', dx: dir[0], dy: dir[1] } };
    return { kind: 'mode', mode: null };
  }
  if (ui.mode === 'drop') {
    if (/^[1-4]$/.test(key)) return { kind: 'act', action: { type: 'drop', index: Number(key) - 1 } };
    return { kind: 'mode', mode: null };
  }
  if (dir) {
    // D is both "move right" (WASD) and drop; plain d moves, Shift+D drops.
    if (key === 'D') return { kind: 'mode', mode: 'drop' };
    return { kind: 'act', action: { type: 'move', dx: dir[0], dy: dir[1], dash: event.shiftKey } };
  }
  switch (key) {
    case '.': case ' ': return { kind: 'act', action: { type: 'wait' } };
    case 'f': case 'F': return { kind: 'mode', mode: 'throw' };
    case 'q': case 'Q': return { kind: 'act', action: { type: 'potion' } };
    case 'e': case 'E': return { kind: 'act', action: { type: 'interact' } };
    case 'x': case 'X': return { kind: 'mode', mode: 'drop' };
    default: return null;
  }
}
