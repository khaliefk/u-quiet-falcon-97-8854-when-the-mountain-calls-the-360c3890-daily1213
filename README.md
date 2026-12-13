# When the Mountain Calls: The ASCII Roguelike

[![make.fun bounty](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/khaliefk/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890-daily1213/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/khaliefk/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890-daily1213/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

A desktop browser roguelike drawn in big coloured ASCII. One adventurer, shown as `@`, crosses a seeded mountain pass of nine connected regions, 1,400 m at the Trailhead to 4,200 m on the Summit. Each seed sets exactly one quest: recover the First Bell Relic, break the curse of the three totems, or drive out the Beast. The shrine stone in Region 2 holds a true clue that names the target and the gear that answers it. Seven pieces of gear lie in the pass and your pack holds four, so what you carry decides how you cross the ice, the chasm, the dark, and the gust fronts. Finish the deed and the pass changes behind you: night falls, an avalanche seals a door, meltwater floods the vale, wolves move in, and the ridge wind reverses. Death ends the run, and the run reports its outcome either way.

## How to play

Open `game/index.html` in a desktop browser, or run `node serve.ts` and visit http://localhost:8080. No build step and no network requests. Type a seed on the title screen and press `S` to build that mountain; the same seed always builds the same pass, quest, and gear.

- Move or strike: arrow keys or WASD. Bump an enemy to hit it.
- `1` then a direction: heavy blow (2 stamina, 3 damage, leaves you exposed).
- `2`: guard. The next hit is halved, stamina returns, and the Oak Shield blocks it fully.
- `3` then a direction: shove. Into a chasm kills, onto ice slides, into rock stuns.
- `4` then a direction: throw a stone (range 4, rock and pine block the line).
- `r`: eat a ration. `b`: ring the Bell of Calling. `.`: wait. `c`: read the clue.

Every beast telegraphs its next move: the tiles it will hit glow red and the panel names the answer. A wolf about to lunge, a goat lining up a charge, an archer on your row, a golem about to slam the red square — each one asks for a decision. Step out of the red, guard through it, shove the attacker off its line, take the high ground `^` for +1 damage, or put rock `#` and pine `T` between you and the arrows.

The mountain breathes: every tenth turn a gust front sweeps the ridge regions (7–9) and shoves whoever the Warm Cloak does not hold — including the beasts. Above the Wind Ridge the air is thin and stamina returns slowly.

## Gear

Seven pieces lie in the pass, and the pack holds four. Crampons stop ice slides. The Climbing Rope crosses chasms and leaves bridges. The Storm Lantern opens the Dark Hollow and the night return. The Warm Cloak holds you against gust fronts. The Iron Hammer smashes avalanche rubble and curse totems and cracks golem armour. The Bell of Calling scatters wolves and bats and drives out the Beast. The Oak Shield makes guarding block everything. Step on a `$` with a full pack and you must choose what to leave behind.

## The return

Completing the quest changes the pass: night falls (sight shrinks without the lantern), avalanche rubble `X` seals the Region 8–9 door (hammer it open or detour via Region 4), meltwater `~` floods Clue Vale leaving a west bridge, wolves migrate into Regions 2 and 4, and the ridge wind reverses. Reach the exit gate `>` in Region 1 to come down alive.

## Layout

- `game/` is the playable game: `index.html` plus ES modules in `game/src/`, one job per file — `rng` (seeded randomness), `pass` (nine regions and terrain), `gear`, `quest`, `beasts`, `rules` (turn engine), `view` (map and panel), `keys` (input), `stage` (screenshot staging), `boot` (entry point).
- `main.ts` hands the entry in: it copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library in `vendor/`.
- `screenshots/` holds four real renders of the game (cover first), staged by `shots.json` queries.
- `tests/` holds the headless test suite. Run `node tests/pass.test.mjs`: it checks the nine regions connect, the clue tells the truth across 60 seeds, gear gates ice and chasm and darkness, beasts telegraph danger, the return journey changes the pass, and a run can be won and lost.

Art is original ASCII drawn for this game. No external assets. Code is MIT licensed.
