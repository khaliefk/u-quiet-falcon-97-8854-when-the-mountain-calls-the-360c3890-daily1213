// tactics.js - enemy intents and the honest preview of your options. Every
// enemy telegraphs exact red tiles with a named intent; previewMoves() prices
// each answer (move, guard, shove) in damage before you commit to it.

import { ENEMIES, TILES } from './data.js';

export const DIRS = {
  north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0],
};
export const DIR_ARROWS = { north: '↑', south: '↓', west: '←', east: '→' };

const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const inGrid = (x, y) => x >= 0 && y >= 0 && x < 27 && y < 16;

function lineTiles(grid, from, dx, dy, length) {
  const tiles = [];
  for (let i = 1; i <= length; i++) {
    const x = from.x + dx * i, y = from.y + dy * i;
    if (!inGrid(x, y)) break;
    tiles.push([x, y]);
    if (TILES[grid[y][x]]?.cover || grid[y][x] === '#') break;
  }
  return tiles;
}

// Decide one enemy's intent against the player's current position.
export function computeIntent(state, enemy) {
  const def = ENEMIES[enemy.type];
  const p = state.player;
  const region = state.regions[state.regionIdx];
  const d = dist(enemy, p);
  const stalk = { kind: 'STALK', tiles: [], dmg: 0, answer: 'it closes in: reposition or strike first' };
  if (enemy.stunned > 0) return { kind: 'STUNNED', tiles: [], dmg: 0, answer: 'free hit: bump it now' };
  if (enemy.cooldown > 0) return { kind: 'RECOVER', tiles: [], dmg: 0, answer: 'it spent its strike: free hit or reposition' };

  if (enemy.type === 'wolf' || enemy.type === 'fox') {
    if (d > 3) return stalk;
    const dx = Math.abs(p.x - enemy.x) >= Math.abs(p.y - enemy.y) ? Math.sign(p.x - enemy.x) : 0;
    const dy = dx === 0 ? Math.sign(p.y - enemy.y) : 0;
    return { kind: 'LUNGE', tiles: lineTiles(region.grid, enemy, dx, dy, 2), dmg: def.dmg, answer: def.answer, dir: [dx, dy] };
  }
  if (enemy.type === 'ram') {
    const aligned = (p.x === enemy.x || p.y === enemy.y) && d <= 5 && d >= 2;
    if (!aligned) return stalk;
    const dx = Math.sign(p.x - enemy.x), dy = Math.sign(p.y - enemy.y);
    const tiles = lineTiles(region.grid, enemy, dx, dy, 4);
    const reaches = tiles.some(([x, y]) => x === p.x && y === p.y);
    if (!reaches) return stalk;
    return { kind: 'CHARGE', tiles, dmg: def.dmg, answer: def.answer, dir: [dx, dy] };
  }
  if (enemy.type === 'slinger') {
    if (d < 2 || d > 4) return stalk;
    const tiles = [];
    for (let y = p.y - 1; y <= p.y + 1; y++)
      for (let x = p.x - 1; x <= p.x + 1; x++)
        if (inGrid(x, y)) tiles.push([x, y]);
    return { kind: 'VOLLEY', tiles, dmg: def.dmg, answer: def.answer };
  }
  if (enemy.type === 'hex') {
    if (d > 3) return stalk;
    const tiles = [];
    for (let y = enemy.y - 1; y <= enemy.y + 1; y++)
      for (let x = enemy.x - 1; x <= enemy.x + 1; x++)
        if (inGrid(x, y) && !(x === enemy.x && y === enemy.y)) tiles.push([x, y]);
    return { kind: 'HEX RING', tiles, dmg: def.dmg, answer: def.answer };
  }
  // The beast mauls the tiles in front of it; guarding or shoving answers it.
  if (d > 2) return stalk;
  const dx = Math.sign(p.x - enemy.x), dy = Math.sign(p.y - enemy.y);
  const tiles = [[enemy.x + dx, enemy.y + dy], [enemy.x + dx + dy, enemy.y + dy + dx], [enemy.x + dx - dy, enemy.y + dy - dx]]
    .filter(([x, y]) => inGrid(x, y));
  return { kind: 'MAUL', tiles, dmg: def.dmg, answer: def.answer };
}

export function refreshIntents(state) {
  const region = state.regions[state.regionIdx];
  for (const enemy of region.enemies) enemy.intent = computeIntent(state, enemy);
}

// Damage the current telegraphs would deal to a tile, before guard reduction.
export function telegraphDamageAt(state, x, y, exceptId = null) {
  const region = state.regions[state.regionIdx];
  let total = 0;
  const from = [];
  for (const enemy of region.enemies) {
    if (enemy.id === exceptId || !enemy.intent) continue;
    if (enemy.intent.tiles.some(([tx, ty]) => tx === x && ty === y)) {
      total += enemy.intent.dmg + (state.night && !state.player.pack.includes('lantern') ? 1 : 0);
      from.push(ENEMIES[enemy.type].name + ' ' + enemy.intent.kind);
    }
  }
  return { total, from };
}

export function guardReduction(state) {
  return 2 + (state.player.pack.includes('helm') ? 2 : 0);
}

// Price every answer to the current telegraphs. This panel is the game:
// ordinary encounters are won by reading it, not by trading blows.
export function previewMoves(state) {
  const p = state.player;
  const region = state.regions[state.regionIdx];
  const stayHit = telegraphDamageAt(state, p.x, p.y);
  const moves = Object.entries(DIRS).map(([name, [dx, dy]]) => {
    const x = p.x + dx, y = p.y + dy;
    const tile = TILES[region.grid[y]?.[x]];
    const foe = region.enemies.find((e) => e.x === x && e.y === y);
    if (foe) return { action: name, label: DIR_ARROWS[name] + ' strike ' + ENEMIES[foe.type].name, dmg: stayHit.total, from: stayHit.from };
    if (!tile || tile.blocks || (tile.gate && !p.pack.includes(tile.gate)))
      return { action: name, label: DIR_ARROWS[name] + ' ' + name + ' ✕', dmg: stayHit.total, from: stayHit.from };
    const hit = telegraphDamageAt(state, x, y);
    return { action: name, label: DIR_ARROWS[name] + ' ' + name, dmg: hit.total, from: hit.from };
  });
  const guardHit = telegraphDamageAt(state, p.x, p.y);
  const guard = {
    action: 'guard', label: 'G guard',
    dmg: Math.max(0, guardHit.total - guardReduction(state)), from: guardHit.from,
  };
  const adjacent = region.enemies.find((e) => dist(e, p) === 1);
  const shove = adjacent ? {
    action: 'shove', label: 'F shove ' + ENEMIES[adjacent.type].name,
    dmg: telegraphDamageAt(state, p.x, p.y, adjacent.id).total,
    from: telegraphDamageAt(state, p.x, p.y, adjacent.id).from,
    cancels: ENEMIES[adjacent.type].name + ' ' + (adjacent.intent?.kind || ''),
  } : null;
  const wait = { action: 'wait', label: 'Space wait', dmg: guardHit.total, from: guardHit.from };
  return { moves, guard, shove, wait };
}
