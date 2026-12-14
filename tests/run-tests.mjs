// run-tests.mjs - headless proof: connectivity, true clues, gear gates,
// telegraphs, the changed return, death, random walks, and a tactical bot
// that plays full runs. Run: node tests/run-tests.mjs

import { newGame, step, blockReason, placePlayer, clearEnemies, addEnemyAt, regionOf, score } from '../game/src/engine.js';
import { reachable } from '../game/src/world.js';
import { previewMoves, telegraphDamageAt } from '../game/src/tactics.js';
import { TILES, REGIONS, GEAR } from '../game/src/data.js';
import { makeRng } from '../game/src/rng.js';

let passed = 0;
function check(name, cond) {
  if (!cond) { console.error('FAIL: ' + name); process.exitCode = 1; }
  else passed++;
}

// 1. Nine connected regions, west gate reaches east gate in every region
//    (with all gate gear carried), across many seeds.
for (let s = 0; s < 40; s++) {
  const g = newGame('conn-' + s);
  check('nine regions seed ' + s, g.regions.length === 9);
  g.player.pack = ['crampons', 'rope', 'bell', 'cloak'];
  g.regions.forEach((region, i) => {
    g.regionIdx = i;
    const seen = reachable(region.grid, { x: 1, y: region.westY },
      (tile, x, y) => !blockReason(g, x, y));
    check('region ' + (i + 1) + ' connected seed ' + s,
      seen.has('25,' + region.eastY) || i === 8);
  });
}

// 2. True clue: names the real target region and quest, all three quest
//    types appear across seeds, exactly one quest per seed.
const questTypes = new Set();
for (let s = 0; s < 120; s++) {
  const g = newGame('clue-' + s);
  questTypes.add(g.quest.type);
  const target = REGIONS[g.quest.targetRegion];
  check('clue region true ' + s,
    g.quest.clue.includes('Region ' + (g.quest.targetRegion + 1)) &&
    g.quest.clue.includes(target.full) &&
    g.quest.clue.includes(target.landmark));
  if (g.quest.type !== 'beast')
    check('quest tile exists ' + s, g.regions[g.quest.targetRegion].grid[g.quest.at.y][g.quest.at.x] === 'Q');
  else
    check('beast exists ' + s, g.regions[g.quest.targetRegion].enemies.some((e) => e.type === 'beast'));
}
check('all three quest types appear', questTypes.size === 3);

// 3. Gear gates: hazard band blocks without the gear, opens with it, and the
//    key is always placed in an earlier region than the gate.
{
  const g = newGame('falcon-97');
  const gates = [[2, 'crampons'], [4, 'rope'], [6, 'bell'], [7, 'cloak']];
  for (const [regionIdx, gear] of gates) {
    g.regionIdx = regionIdx;
    g.player.pack = [];
    const bandTile = regionOf(g).grid.map((row, y) => [row[13], y]).find(([t]) => TILES[t]?.gate);
    check('gate blocks without ' + gear, !!blockReason(g, 13, bandTile[1]));
    g.player.pack = [gear];
    check('gate opens with ' + gear, !blockReason(g, 13, bandTile[1]));
    const placedIn = g.regions.findIndex((r) => r.items.some((it) => it.gear === gear));
    check(gear + ' placed before its gate', placedIn >= 0 && placedIn < regionIdx);
  }
}

// 4. Telegraphs: intent tiles are exact, preview prices differ by answer,
//    and damage lands only on telegraphed tiles.
{
  const g = newGame('falcon-97');
  placePlayer(g, 3, 13, 8);
  clearEnemies(g);
  addEnemyAt(g, 'wolf', 12, 8);
  addEnemyAt(g, 'ram', 13, 4);
  addEnemyAt(g, 'slinger', 17, 8);
  const intents = regionOf(g).enemies.map((e) => e.intent.kind);
  check('three named intents', intents.join() === 'LUNGE,CHARGE,VOLLEY');
  const preview = previewMoves(g);
  const dmg = Object.fromEntries(preview.moves.map((m) => [m.action, m.dmg]));
  check('preview: south safest, strike priced at stay damage', dmg.south === 2 && dmg.north === 5 && dmg.east === 4 && dmg.west === 7);
  check('preview: guard priced', preview.guard.dmg === 5);
  check('preview: shove cancels wolf', preview.shove.dmg === 5 && preview.shove.cancels.includes('LUNGE'));
  const hpBefore = g.player.hp;
  step(g, 'south'); // into volley edge only: exactly 2 damage
  check('telegraph damage exact', g.player.hp === hpBefore - 2);
}

// 5. Pack swap: full pack prompts, swap drops the chosen gear in place.
{
  const g = newGame('pass-10');
  placePlayer(g, 5, 12, 8);
  clearEnemies(g);
  regionOf(g).items.push({ gear: 'bell', x: 13, y: 8 });
  g.player.pack = ['crampons', 'rope', 'spear'];
  step(g, 'east');
  check('swap prompt opens', !!g.swap && g.swap.gear === 'bell');
  step(g, 'swap0');
  check('swap took bell, dropped crampons',
    g.player.pack.includes('bell') && !g.player.pack.includes('crampons') &&
    regionOf(g).items.some((it) => it.gear === 'crampons'));
}

// 6. Return changes: night, avalanche detour passable, flood ford, migrated
//    wolves, reversed gust; the whole way home stays connected.
{
  const g = newGame('pass-1');
  g.quest.done = true;
  g.phase = 'return';
  const { applyReturnChanges } = await import('../game/src/engine.js');
  applyReturnChanges(g);
  check('night falls', g.night === true);
  check('gust reversed', g.windDir === -1);
  check('changes listed', g.changes.length === 5);
  g.player.pack = []; // even with every gate key dropped
  g.regions.forEach((region, i) => {
    g.regionIdx = i;
    const seen = reachable(region.grid, { x: 25, y: region.eastY },
      (tile, x, y) => !blockReason(g, x, y));
    check('return region ' + (i + 1) + ' connected', seen.has('1,' + region.westY));
  });
  check('ford tiles exist', g.regions[4].grid.flat().includes('f'));
  check('avalanche rubble exists', g.regions[5].grid.flat().includes('a'));
  check('wolves migrated', g.regions[1].enemies.filter((e) => e.type === 'wolf').length >= 2);
}

// 7. Death ends the run with an outcome; score is reported.
{
  const g = newGame('falcon-97');
  placePlayer(g, 3, 13, 8);
  clearEnemies(g);
  addEnemyAt(g, 'beast', 14, 8);
  g.player.hp = 3;
  step(g, 'wait');
  check('death ends run', g.phase === 'dead' && g.player.hp === 0);
  check('score reported', typeof score(g) === 'number');
}

// 8. Random walks never crash and never leave the grid.
{
  const rng = makeRng('walk');
  const actions = ['north', 'south', 'east', 'west', 'guard', 'shove', 'wait', 'ration', 'swap0', 'leave'];
  for (let s = 0; s < 25; s++) {
    const g = newGame('walk-' + s);
    for (let t = 0; t < 400 && g.phase !== 'dead' && g.phase !== 'won'; t++) {
      step(g, rng.pick(actions));
      if (!(g.player.x >= 0 && g.player.x < 27 && g.player.y >= 0 && g.player.y < 16))
        check('player in grid', false);
    }
  }
  check('random walks survived', true);
}

// 9. Tactical bot plays full runs: fetches gate gear in order, reads
//    telegraphs, guards/shoves/fights, does the quest, walks the changed
//    pass home. It must win at least one seed outright.
function botPath(g, targets) {
  // Dijkstra to the objective, pricing telegraphed tiles so the bot routes
  // around red zones when a detour is cheap.
  const region = regionOf(g);
  const start = g.player.x + ',' + g.player.y;
  const cost = new Map([[start, 0]]);
  const prev = new Map();
  const queue = [[0, g.player.x, g.player.y]];
  const targetSet = new Set(targets.map(([x, y]) => x + ',' + y));
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [c, x, y] = queue.shift();
    if (targetSet.has(x + ',' + y) && c > 0) {
      const path = [];
      let cur = x + ',' + y;
      while (cur !== start) { path.unshift(cur.split(',').map(Number)); cur = prev.get(cur); }
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= 27 || ny >= 16) continue;
      if (blockReason(g, nx, ny)) continue;
      const foe = region.enemies.some((e) => e.x === nx && e.y === ny);
      if (foe && !targetSet.has(k)) continue;
      const nc = c + 1 + telegraphDamageAt(g, nx, ny).total * 2 + (foe ? 1 : 0);
      if (nc < (cost.get(k) ?? Infinity)) {
        cost.set(k, nc); prev.set(k, x + ',' + y); queue.push([nc, nx, ny]);
      }
    }
  }
  return null;
}

function botPlay(seed) {
  const g = newGame(seed);
  const gearOrder = ['crampons', 'rope', 'bell', 'cloak'];
  for (let t = 0; t < 1500; t++) {
    if (g.phase === 'won') return { won: true, turns: g.turn, hp: g.player.hp };
    if (g.phase === 'dead') return { won: false, turns: g.turn, why: 'died R' + (g.regionIdx + 1) };
    if (g.swap) {
      const gateRegion = { crampons: 2, rope: 4, bell: 6, cloak: 7 }[g.swap.gear];
      const want = gateRegion !== undefined && g.regionIdx <= gateRegion &&
        !g.player.pack.includes(g.swap.gear);
      if (!want) { step(g, 'leave'); continue; }
      const drop = g.player.pack.findIndex((gear) => !gearOrder.includes(gear) || gear === 'crampons');
      step(g, 'swap' + Math.max(0, drop));
      continue;
    }
    if (g.player.hp <= 18 && g.player.rations > 0) { step(g, 'ration'); continue; }
    // Decide the objective tile(s) for this turn.
    let targets = null;
    const region = regionOf(g);
    if (!g.quest.done) {
      const gateRegionOf = { crampons: 2, rope: 4, bell: 6, cloak: 7 };
      const nextGear = gearOrder.find((gear) => !g.player.pack.includes(gear) &&
        gateRegionOf[gear] >= g.regionIdx &&
        g.regions.some((r) => r.items.some((it) => it.gear === gear)));
      const gearRegion = nextGear
        ? g.regions.findIndex((r) => r.items.some((it) => it.gear === nextGear)) : -1;
      if (nextGear && gearRegion === g.regionIdx) {
        const item = region.items.find((it) => it.gear === nextGear);
        targets = [[item.x, item.y]];
      } else if (nextGear && gearRegion > g.regionIdx) {
        targets = [[26, region.eastY]];
      } else if (g.regionIdx < g.quest.targetRegion) {
        targets = [[26, region.eastY]];
      } else if (g.quest.type === 'beast') {
        const beast = region.enemies.find((e) => e.type === 'beast');
        targets = beast ? [[beast.x, beast.y]] : [[0, region.westY]];
      } else {
        targets = [[g.quest.at.x, g.quest.at.y]];
      }
    } else if (g.regionIdx > 0) {
      targets = [[0, region.westY]];
    } else {
      targets = [[0, region.westY]];
    }
    // Commit to the path, but read telegraphs: strike adjacent enemies,
    // dodge or guard heavy telegraphs, otherwise keep walking.
    const here = telegraphDamageAt(g, g.player.x, g.player.y).total;
    const preview = previewMoves(g);
    const adjacent = region.enemies.find((e) =>
      Math.abs(e.x - g.player.x) + Math.abs(e.y - g.player.y) === 1);
    const dirTo = (x, y) => x > g.player.x ? 'east' : x < g.player.x ? 'west'
      : y > g.player.y ? 'south' : 'north';
    if (adjacent && here < 6) { step(g, dirTo(adjacent.x, adjacent.y)); continue; }
    if (!adjacent && here >= 2 && preview.guard.dmg === 0 && g.player.stamina > 0) {
      step(g, 'guard'); continue; // volley answer: guard, then move on its recover turn
    }
    if (here >= 4) {
      const best = [...preview.moves].sort((a, b) => a.dmg - b.dmg)[0];
      const dest = {
        north: [g.player.x, g.player.y - 1], south: [g.player.x, g.player.y + 1],
        east: [g.player.x + 1, g.player.y], west: [g.player.x - 1, g.player.y],
      }[best.action];
      if (best.dmg < here - 1 && !blockReason(g, dest[0], dest[1]) &&
          !region.enemies.some((e) => e.x === dest[0] && e.y === dest[1])) {
        step(g, best.action); continue;
      }
      if (preview.shove && g.player.stamina > 0) { step(g, 'shove'); continue; }
      if (g.player.stamina > 0) { step(g, 'guard'); continue; }
    }
    const path = botPath(g, targets);
    if (!path || !path.length) {
      // Objective blocked: go fight whatever is standing in the way.
      const foe = region.enemies[0];
      const foePath = foe ? botPath(g, [[foe.x, foe.y]]) : null;
      if (adjacent) step(g, dirTo(adjacent.x, adjacent.y));
      else if (foePath && foePath.length) step(g, dirTo(foePath[0][0], foePath[0][1]));
      else step(g, 'wait');
      continue;
    }
    step(g, dirTo(path[0][0], path[0][1]));
  }
  return { won: false, turns: g.turn, why: 'turn cap R' + (g.regionIdx + 1) + ' phase ' + g.phase };
}

const botResults = [];
for (const seed of ['falcon-97', 'pass-1', 'pass-10', 'mountain-1', 'ridge-3', 'col-12', 'peak-5', 'alpine-7']) {
  const result = botPlay(seed);
  botResults.push(seed + ': ' + (result.won ? 'WON turn ' + result.turns + ' hp ' + result.hp : 'lost (' + result.why + ')'));
}
console.log('bot: ' + botResults.join(' | '));
check('bot wins at least one full run', botResults.some((r) => r.includes('WON')));

console.log(passed + ' checks passed' + (process.exitCode ? ' WITH FAILURES' : ''));
