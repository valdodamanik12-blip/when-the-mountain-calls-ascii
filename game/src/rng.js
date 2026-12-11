// Seeded randomness. Every run of When the Mountain Calls is named by its seed:
// the same seed always builds the same pass, the same quest and the same clue,
// so a run can be shared, retried and argued about.

/** Hash a seed string ("ember-42", "7", anything typed) into a 32-bit integer. */
export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  const s = String(text);
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A small fast PRNG (mulberry32) with the handful of helpers generation needs. */
export function makeRng(seedText) {
  let state = hashSeed(seedText) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** Integer in [lo, hi], both ends included. */
    int(lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
    /** True with probability p. */
    chance(p) { return next() < p; },
    pick(list) { return list[Math.floor(next() * list.length)]; },
    shuffle(list) {
      const a = [...list];
      for (let i = a.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
  };
}

/** A fresh, sayable seed for a new run, e.g. "frost-417". */
export function randomSeed() {
  const words = ['ember', 'frost', 'cairn', 'summit', 'storm', 'pine', 'raven', 'glacier', 'ash', 'wind'];
  return `${words[Math.floor(Math.random() * words.length)]}-${100 + Math.floor(Math.random() * 900)}`;
}
