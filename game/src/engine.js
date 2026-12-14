// engine.js - run state and turn rules: keyboard turns, gear gates, the pack
// swap decision, the mountain's gust, quest completion, the changed return
// pass, death and the outcome score. Pure logic: no DOM, so tests drive it.

import { MAP_W, MAP_H, PACK_CAP, TILES, GEAR, ENEMIES, QUESTS } from './data.js';
import { generatePass, spawnEnemy } from './world.js';
import { DIRS, refreshIntents, telegraphDamageAt, guardReduction } from './tactics.js';

export function newGame(seedText) {
  const pass = generatePass(seedText);
  const state = {
    seedText: pass.seedText,
    regions: pass.regions,
    quest: pass.quest,
    regionIdx: 0,
    turn: 0,
    phase: 'out', // out -> return -> won | dead
    night: false,
    changes: [],
    swap: null,
    log: [],
    message: 'Cross nine regions. ' + pass.quest.clue,
    windDir: 1, // the mountain breathes east on the way out
    gustIn: 6,
    stats: { kills: 0, visited: 1, swaps: 0 },
    player: {
      x: 2, y: pass.regions[0].westY, hp: 30, maxHp: 30,
      stamina: 3, pack: [], rations: 2, facing: 'east', guarding: false,
    },
  };
  for (const region of state.regions)
    for (const enemy of region.enemies) enemy.hp = ENEMIES[enemy.type].hp;
  refreshIntents(state);
  return state;
}

export const regionOf = (state) => state.regions[state.regionIdx];
export const tileAt = (state, x, y) => regionOf(state).grid[y]?.[x];
export const enemyAt = (state, x, y) =>
  regionOf(state).enemies.find((e) => e.x === x && e.y === y);

function say(state, text) {
  state.message = text;
  state.log.unshift(text);
  state.log = state.log.slice(0, 6);
}

// Why a tile refuses the player, or null when it can be entered.
export function blockReason(state, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return 'The pass ends here.';
  const tile = TILES[tileAt(state, x, y)];
  if (!tile) return 'Blocked.';
  if (tile.blocks) return tile.name + ' blocks the way. It is cover: break enemy lines behind it.';
  if (tile.gate && !state.player.pack.includes(tile.gate))
    return tile.hazard + ' gates this tile. Carry the ' + GEAR[tile.gate].name + ' to cross.';
  return null;
}

function hurt(state, amount, why) {
  if (amount <= 0) return;
  state.player.hp -= amount;
  say(state, why + ' -' + amount + ' HP.');
  if (state.player.hp <= 0) {
    state.player.hp = 0;
    state.phase = 'dead';
    say(state, 'You died on the pass. The mountain keeps the quest.');
  }
}

function damageEnemy(state, enemy, amount, why) {
  enemy.hp -= amount;
  if (enemy.hp > 0) { say(state, why + ' ' + ENEMIES[enemy.type].name + ' HP ' + enemy.hp + '.'); return; }
  const region = regionOf(state);
  region.enemies = region.enemies.filter((e) => e !== enemy);
  state.stats.kills++;
  say(state, ENEMIES[enemy.type].name + ' is down.');
  if (enemy.type === 'beast' && state.quest.type === 'beast' && !state.quest.done) completeQuest(state);
}

function completeQuest(state) {
  state.quest.done = true;
  state.phase = 'return';
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 8); // second wind
  applyReturnChanges(state);
  say(state, QUESTS[state.quest.type].done + ' But the pass has changed behind you.');
}

// The pass on the way back is not the pass you climbed: night, an avalanche
// with a new detour, a flooded ford where the bridge was, wolves migrated
// down, and the mountain breathing the other way.
export function applyReturnChanges(state) {
  state.night = true;
  state.windDir = -1;
  const changes = ['Night falls on the pass'];
  const stones = state.regions[5];
  for (let y = 1; y < MAP_H - 1; y++) stones.grid[y][18] = y <= 3 ? ':' : 'a';
  stones.grid[2][17] = ':'; stones.grid[2][19] = ':'; stones.grid[3][17] = ':';
  changes.push('R6 avalanche: north detour open');
  const gorge = state.regions[4];
  for (let y = 1; y < MAP_H - 1; y++)
    for (const x of [13, 14]) if (gorge.grid[y][x] === '=' || gorge.grid[y][x] === '~') gorge.grid[y][x] = 'f';
  changes.push('R5 bridge out: ford the flood');
  for (const idx of [1, 2]) {
    const region = state.regions[idx];
    region.enemies.push(Object.assign(spawnEnemy('wolf', 18, region.eastY), { hp: ENEMIES.wolf.hp }));
    region.enemies.push(Object.assign(spawnEnemy('wolf', 9, region.westY), { hp: ENEMIES.wolf.hp }));
  }
  changes.push('Wolves migrated down to R2, R3');
  // Old gates stand open on the way home, so dropping a gate key can never
  // softlock the return: ice melts a channel, mist thins, the ridge calms.
  for (const idx of [2, 6, 7]) {
    const region = state.regions[idx];
    for (let y = region.westY - 1; y <= region.westY + 1; y++)
      for (const x of [12, 13, 14, 15]) region.grid[y][x] = ':';
  }
  changes.push('Old gates open; gusts go west');
  state.changes = changes;
}

function enterRegion(state, idx, x, y) {
  state.regionIdx = idx;
  state.player.x = x;
  state.player.y = y;
  const region = regionOf(state);
  if (!region.visited) {
    region.visited = true;
    state.stats.visited++;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 5);
  }
  say(state, 'Region ' + (idx + 1) + '/9: ' + region.def.full + ' (' + region.def.alt + ' m). Waystone rest +5 HP on first entry.');
  refreshIntents(state);
}

function pickupCheck(state) {
  const region = regionOf(state);
  const p = state.player;
  const item = region.items.find((it) => it.x === p.x && it.y === p.y && !it.leftBehind);
  if (!item) return;
  if (item.gear === 'ration') {
    region.items = region.items.filter((it) => it !== item);
    p.rations = Math.min(4, p.rations + 1);
    say(state, 'Trail ration taken. Rations: ' + p.rations + ' (Q eats, +10 HP).');
    return;
  }
  if (p.pack.length < PACK_CAP) {
    region.items = region.items.filter((it) => it !== item);
    p.pack.push(item.gear);
    say(state, GEAR[item.gear].name + ' packed (' + p.pack.length + '/' + PACK_CAP + '). Gates: ' + GEAR[item.gear].gates + '.');
    return;
  }
  state.swap = { gear: item.gear, x: item.x, y: item.y, regionIdx: state.regionIdx };
  say(state, 'Pack full (' + PACK_CAP + '/' + PACK_CAP + '). Swap for the ' + GEAR[item.gear].name + '?');
}

function resolveSwap(state, choice) {
  const region = regionOf(state);
  const p = state.player;
  const item = region.items.find((it) => it.x === state.swap.x && it.y === state.swap.y);
  if (choice === 'leave') {
    if (item) item.leftBehind = true;
    say(state, 'Left the ' + GEAR[state.swap.gear].name + ' where it lay.');
  } else {
    const dropped = p.pack[choice];
    p.pack[choice] = state.swap.gear;
    if (item) { item.gear = dropped; item.leftBehind = true; }
    state.stats.swaps++;
    say(state, 'Swapped: dropped ' + GEAR[dropped].name + ', took ' + GEAR[state.swap.gear].name + '.');
  }
  state.swap = null;
  endTurn(state);
}

function movePlayer(state, dirName) {
  const [dx, dy] = DIRS[dirName];
  const p = state.player;
  p.facing = dirName;
  const x = p.x + dx, y = p.y + dy;
  const foe = enemyAt(state, x, y);
  if (foe) {
    const dmg = 5 + (p.pack.includes('spear') ? 2 : 0);
    damageEnemy(state, foe, dmg, 'You strike for ' + dmg + '.');
    return true;
  }
  const tile = tileAt(state, x, y);
  if (tile === 'Q') {
    if (state.quest.type === 'curse' && !p.pack.includes('bell')) {
      say(state, 'The curse stone hums. Ring the Salt Bell here: carry it first (found in R6 Stones).');
      return false;
    }
    regionOf(state).grid[y][x] = ':';
    p.x = x; p.y = y;
    completeQuest(state);
    return true;
  }
  const blocked = blockReason(state, x, y);
  if (blocked) { say(state, blocked); return false; }
  if (tile === '<') { enterRegion(state, state.regionIdx - 1, MAP_W - 2, state.regions[state.regionIdx - 1].eastY); return true; }
  if (tile === '>') { enterRegion(state, state.regionIdx + 1, 1, state.regions[state.regionIdx + 1].westY); return true; }
  p.x = x; p.y = y;
  const info = TILES[tile];
  if (info?.ford && !p.pack.includes('rope')) hurt(state, 2, 'Flood ford soaks and batters you.');
  if (tile === 'H') {
    if (state.quest.done) {
      state.phase = 'won';
      say(state, 'Home at the trailhead. Quest complete, pass survived.');
      return true;
    }
    say(state, 'The trailhead. Your quest is unfinished: the pass still calls.');
  }
  for (const item of regionOf(state).items)
    if (!(item.x === p.x && item.y === p.y)) item.leftBehind = false;
  pickupCheck(state);
  return true;
}

function shove(state) {
  const p = state.player;
  const region = regionOf(state);
  const [fx, fy] = DIRS[p.facing];
  const foe = enemyAt(state, p.x + fx, p.y + fy) ||
    region.enemies.find((e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1);
  if (!foe) { say(state, 'Nothing adjacent to shove. Face an enemy first.'); return false; }
  if (p.stamina < 1) { say(state, 'No stamina to shove. Guard or wait to recover.'); return false; }
  p.stamina--;
  const dx = Math.sign(foe.x - p.x), dy = Math.sign(foe.y - p.y);
  const push = p.pack.includes('spear') ? 3 : 2;
  let moved = 0;
  for (let i = 0; i < push; i++) {
    const nx = foe.x + dx, ny = foe.y + dy;
    if (blockReason(state, nx, ny) || enemyAt(state, nx, ny)) break;
    foe.x = nx; foe.y = ny; moved++;
  }
  foe.stunned = 1;
  foe.intent = { kind: 'STUNNED', tiles: [], dmg: 0, answer: 'free hit: bump it now' };
  say(state, 'Shoved the ' + ENEMIES[foe.type].name + ' ' + moved + ' tiles. Its intent is cancelled.');
  if (moved < push) damageEnemy(state, foe, 2, 'It slams into rock for 2.');
  return true;
}

// Enemies execute the telegraphs the player just read, then reposition and
// telegraph again. Damage lands only on tiles that were shown red.
function enemyPhase(state) {
  const region = regionOf(state);
  const p = state.player;
  for (const enemy of [...region.enemies]) {
    if (state.phase === 'dead') return;
    const intent = enemy.intent;
    if (!intent || enemy.stunned > 0) { enemy.stunned = Math.max(0, enemy.stunned - 1); continue; }
    if (intent.kind === 'RECOVER') { enemy.cooldown = 0; continue; }
    if (intent.tiles.length) enemy.cooldown = 1; // spent strike: next turn it recovers
    const hit = intent.tiles.some(([x, y]) => x === p.x && y === p.y);
    if (hit && intent.dmg > 0) {
      let dmg = intent.dmg + (state.night && !p.pack.includes('lantern') ? 1 : 0);
      if (p.guarding) dmg = Math.max(0, dmg - guardReduction(state));
      hurt(state, dmg, ENEMIES[enemy.type].name + ' ' + intent.kind + ' lands' + (p.guarding ? ' on your guard' : '') + '.');
    }
    if ((intent.kind === 'LUNGE' || intent.kind === 'CHARGE') && intent.dir) {
      const [dx, dy] = intent.dir;
      const steps = intent.kind === 'LUNGE' ? 2 : 4;
      for (let i = 0; i < steps; i++) {
        const nx = enemy.x + dx, ny = enemy.y + dy;
        if (blockReason(state, nx, ny) || enemyAt(state, nx, ny) || (nx === p.x && ny === p.y)) {
          if (intent.kind === 'CHARGE' && TILES[tileAt(state, nx, ny)]?.cover) {
            enemy.stunned = 1;
            say(state, 'The ram charges into cover and staggers. Free hit.');
          }
          break;
        }
        enemy.x = nx; enemy.y = ny;
      }
    }
  }
  // Reposition: hunters close in, slingers keep their range.
  for (const enemy of region.enemies) {
    if (enemy.stunned > 0) continue;
    enemy.moveTick = !enemy.moveTick;
    if (!enemy.moveTick) continue; // hunters move at half the player's pace
    const d = Math.abs(enemy.x - p.x) + Math.abs(enemy.y - p.y);
    const want = enemy.type === 'slinger' ? (d < 3 ? -1 : d > 4 ? 1 : 0) : d > 1 ? 1 : 0;
    if (!want) continue;
    const options = Object.values(DIRS)
      .map(([dx, dy]) => [enemy.x + dx, enemy.y + dy])
      .filter(([x, y]) => !blockReason(state, x, y) && !enemyAt(state, x, y) && !(x === p.x && y === p.y))
      .sort((a, b) => want * ((Math.abs(a[0] - p.x) + Math.abs(a[1] - p.y)) - (Math.abs(b[0] - p.x) + Math.abs(b[1] - p.y))));
    if (options.length) { enemy.x = options[0][0]; enemy.y = options[0][1]; }
  }
}

function gust(state) {
  const p = state.player;
  const dir = state.windDir;
  const pushed = [];
  if (!p.pack.includes('cloak') && !p.guarding) {
    const nx = p.x + dir;
    if (!blockReason(state, nx, p.y) && !enemyAt(state, nx, p.y)) { p.x = nx; pushed.push('you'); }
  }
  for (const enemy of regionOf(state).enemies) {
    const nx = enemy.x + dir;
    if (!blockReason(state, nx, enemy.y) && !enemyAt(state, nx, enemy.y) && !(nx === p.x && enemy.y === p.y)) {
      enemy.x = nx; pushed.push(ENEMIES[enemy.type].name);
    }
  }
  say(state, 'The mountain breathes ' + (dir > 0 ? 'east' : 'west') + ': gust shoves ' +
    (pushed.length ? [...new Set(pushed)].join(', ') : 'no one') + ' one tile.');
  pickupCheck(state);
  // A gust can shove you onto the quest mark or the trailhead: both count.
  const tile = tileAt(state, p.x, p.y);
  if (tile === 'Q' && (state.quest.type !== 'curse' || p.pack.includes('bell'))) {
    regionOf(state).grid[p.y][p.x] = ':';
    completeQuest(state);
  } else if (tile === 'H' && state.quest.done) {
    state.phase = 'won';
    say(state, 'Home at the trailhead. Quest complete, pass survived.');
  }
}

function endTurn(state) {
  if (state.phase === 'won' || state.phase === 'dead') return;
  state.turn++;
  enemyPhase(state);
  if (state.phase === 'dead') return;
  state.gustIn--;
  if (state.gustIn <= 0) { gust(state); state.gustIn = 6; }
  state.player.guarding = false;
  if (state.turn % 2 === 0) state.player.stamina = Math.min(3, state.player.stamina + 1);
  refreshIntents(state);
}

// One keyboard turn. Actions: north/south/east/west, guard, shove, wait,
// ration, swap0/swap1/swap2, leave. Blocked moves and prompts cost no turn.
export function step(state, action) {
  if (state.phase === 'won' || state.phase === 'dead') return state;
  if (state.swap) {
    if (action.startsWith('swap')) resolveSwap(state, Number(action.slice(4)));
    else if (action === 'leave') resolveSwap(state, 'leave');
    return state;
  }
  const p = state.player;
  if (DIRS[action]) { if (movePlayer(state, action) && !state.swap) endTurn(state); }
  else if (action === 'guard') {
    if (p.stamina < 1) { say(state, 'No stamina to guard. Wait a turn.'); return state; }
    p.stamina--; p.guarding = true;
    say(state, 'You guard. Incoming damage -' + guardReduction(state) + ' this turn.');
    endTurn(state);
  } else if (action === 'shove') { if (shove(state)) endTurn(state); }
  else if (action === 'wait') { say(state, 'You hold still and watch the telegraphs.'); endTurn(state); }
  else if (action === 'ration') {
    if (p.rations < 1) { say(state, 'No rations left.'); return state; }
    p.rations--; p.hp = Math.min(p.maxHp, p.hp + 10);
    say(state, 'You eat. HP ' + p.hp + '/' + p.maxHp + '.');
    endTurn(state);
  }
  return state;
}

export function score(state) {
  const p = state.player;
  let total = state.stats.visited * 60 + state.stats.kills * 40 + p.pack.length * 30;
  if (state.quest.done) total += 700;
  if (state.phase === 'won') total += 1000 + p.hp * 15;
  total -= state.turn * 2;
  return Math.max(0, total);
}

// Staging helpers for screenshots and tests: place real state, then let the
// normal rules and renderer show it. Nothing here bypasses a rule.
export function placePlayer(state, regionIdx, x, y) {
  state.regionIdx = regionIdx;
  state.player.x = x;
  state.player.y = y;
  state.regions[regionIdx].visited = true;
  refreshIntents(state);
  return state;
}

export function addEnemyAt(state, type, x, y) {
  const enemy = Object.assign(spawnEnemy(type, x, y), { hp: ENEMIES[type].hp });
  regionOf(state).enemies.push(enemy);
  refreshIntents(state);
  return enemy;
}

export function clearEnemies(state) {
  regionOf(state).enemies = [];
  return state;
}
