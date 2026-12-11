# when-the-mountain-calls-ascii

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/valdodamanik12-blip/when-the-mountain-calls-ascii/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/valdodamanik12-blip/when-the-mountain-calls-ascii/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

**When the Mountain Calls** — an original ASCII roguelike in the browser. A seeded
mountain pass of nine connected regions, one `@` adventurer on keyboard turns, and
exactly one quest per seed: recover the Sun Relic, break the summit curse, or drive
out the Summit Beast. A true clue names the objective and the gear the mountain
will charge you for climbing without. Gear gates the danger — crampons for the
icefall, a lantern for the dark Hollow, a rope for chasms, a pickaxe for cracked
rock, an ember cloak for the vents, a sling for thrown stones — and your pack
holds only four pieces, so every pickup is a decision.

Every hostile attack is telegraphed a turn ahead with marked tiles: sidestep the
wolf's pounce (or bait it onto ice), let the goat charge into rock, take cover
from the cairn imp's aim, leave the yeti's 3×3 slam, or interrupt any of them
with a thrown stone. Finish the quest and the pass changes under you — avalanche,
quake-crack, flooded ford, spreading ice, storm beasts — for the whole way back
down to the trailhead. Death ends the run; either way it reports its outcome,
seed, turns, kills, gear and score.

Art is original ASCII drawn in-engine; no external assets, no libraries, no
network requests. Source is split by job under `game/src/` (`rng`, `regions`,
`gear`, `enemies`, `world`, `render`, `input`, `shots`, `main`).

## Run it

```sh
node serve.ts
# then open http://localhost:8080  (add ?seed=cairn-731 for a named pass)
```

Headless proof that seeded runs can be climbed, quested, returned through the
changed pass and won (and that death ends a run):

```sh
node tests/sim.mjs
```

Hand-in (copies `game/` + `screenshots/` to the output dir and writes the dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: arrows/WASD/HJKL or click to move · Shift+move dash · `.` wait/hide ·
`F` throw stone · `Q` draught · `E` use shrine · `X` drop gear · `?` help ·
`R` retry seed · `N` new seed. Type a seed on the title screen, Enter to climb.

---

<sub>Entered on [make.fun](https://make.fun/?ref=f1z3jcpa&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
