# When the Mountain Calls: The ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/khaliefk/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890-daily1213/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/khaliefk/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890-daily1213/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop browser roguelike drawn in ASCII. One seeded mountain
pass, nine connected regions, one quest per seed: recover the Sun Relic,
break the Pass Curse, or drive out the Pass Beast. A true clue names the
region and the gear you need. Gear found in the pass gates the danger ahead,
your pack holds only three things, and the walk home is not the walk up:
night, an avalanche, a washed-out bridge, migrated wolves, reversed gusts.
Death ends the run; the outcome and score are reported either way.

## Play

Serve the static game and open it in a desktop browser (no network needed):

```
node serve.ts
# open http://localhost:8080
```

Add `?seed=anything` for a specific pass. The same seed always builds the
same pass, quest, and clue.

## Controls

- **WASD / arrows**: move, bump an enemy to attack
- **G**: guard (incoming damage reduced, costs stamina)
- **F**: shove an adjacent enemy (cancels its intent, costs stamina)
- **Q**: eat a trail ration (+10 HP)
- **Space**: wait a turn
- **1 / 2 / 3 / Esc**: answer the full-pack swap prompt
- **R**: retry the same seed · **N**: new seed, new quest

## How fights work

Every enemy telegraphs a named intent on exact red tiles: a wolf's LUNGE
line, a ram's CHARGE lane, a stone-slinger's 3x3 VOLLEY, a hexer's HEX
RING. Each has a different right answer (step aside, break the line behind
cover, guard, shove to interrupt), and the YOUR MOVE panel prices every
answer in damage before you commit. Every six turns the mountain breathes:
a gust shoves everyone one tile, enemies included.

## Source layout

- `game/src/data.js`: regions, tiles, gear, enemies, quests
- `game/src/rng.js`: seeded randomness
- `game/src/world.js`: pass generation, quest and true clue, gear placement
- `game/src/tactics.js`: enemy intents, telegraphs, move preview pricing
- `game/src/engine.js`: turn rules, gates, pack swap, return changes, score
- `game/src/render.js`: screen drawing (map, panel, overlays)
- `game/src/input.js`: keyboard mapping
- `game/src/shots.js`: screenshot staging through the engine
- `game/src/main.js`: browser boot
- `main.ts`: hand-in program, writes `dossier.json` via `vendor/makefun-game.ts`
- `tests/run-tests.mjs`: headless tests (`node tests/run-tests.mjs`)

## Art credit

All art is original ASCII tiles drawn for this game. No external asset pack
is used; code and art are by the maker. MIT licensed (see `LICENSE`).
