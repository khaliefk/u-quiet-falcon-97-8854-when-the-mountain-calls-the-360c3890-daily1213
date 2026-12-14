// world.js - builds one seeded pass: nine connected regions, one quest with a
// true clue, gate gear placed before the danger it opens, ordinary enemies.

import { makeRng } from './rng.js';
import { MAP_W, MAP_H, REGIONS, GEAR, QUESTS } from './data.js';

const key = (x, y) => x + ',' + y;

// Carve a winding trail from the west gate to the east gate. Returns its tiles.
function carveTrail(rng, grid, westY, eastY) {
  const path = [];
  let y = westY;
  for (let x = 1; x < MAP_W - 1; x++) {
    const drift = Math.sign(eastY - y);
    if (rng.chance(0.45)) y += rng.pick([-1, 0, 1, drift]);
    y = Math.max(2, Math.min(MAP_H - 3, y));
    grid[y][x] = ':';
    path.push([x, y]);
    if (rng.chance(0.3) && y + 1 < MAP_H - 1) { grid[y + 1][x] = ':'; path.push([x, y + 1]); }
  }
  // Stitch the last stretch to the east gate row so the trail always connects.
  let cy = y;
  while (cy !== eastY) {
    cy += Math.sign(eastY - cy);
    grid[cy][MAP_W - 2] = ':';
    path.push([MAP_W - 2, cy]);
  }
  return path;
}

function scatter(rng, grid, region, pathSet) {
  for (let y = 1; y < MAP_H - 1; y++) {
    for (let x = 1; x < MAP_W - 1; x++) {
      if (pathSet.has(key(x, y)) || grid[y][x] !== region.ground) continue;
      if (rng.chance(region.density)) grid[y][x] = region.feature;
      else if (rng.chance(0.05)) grid[y][x] = rng.pick(['R', 'T', 'g', '.']);
    }
  }
}

// A hazard band across the whole region: the trail crosses it, and only the
// matching gear lets you step on those tiles. The river keeps a rotten bridge
// on the trail row; the other bands are hazard on the trail itself.
function layGateBand(grid, region, pathSet) {
  if (!region.gateBand) return;
  const bx = 13;
  for (let y = 1; y < MAP_H - 1; y++) {
    for (const x of [bx, bx + 1]) {
      if (region.gateBand === '~') grid[y][x] = pathSet.has(key(x, y)) ? '=' : '~';
      else grid[y][x] = region.gateBand;
    }
  }
}

function freeTileNear(rng, grid, wantX, taken, avoidTrail = false) {
  for (let tries = 0; tries < 200; tries++) {
    const x = Math.max(2, Math.min(MAP_W - 3, wantX + rng.int(-3, 3)));
    const y = rng.int(2, MAP_H - 3);
    const t = grid[y][x];
    if ((t === '.' || t === 'g' || t === 's' || (t === ':' && !avoidTrail)) && !taken.has(key(x, y))) {
      taken.add(key(x, y));
      return { x, y };
    }
  }
  return { x: 3, y: 3 };
}

let enemySeq = 0;
export function spawnEnemy(type, x, y) {
  return { id: ++enemySeq, type, x, y, hp: null, intent: null, stunned: 0 };
}

// Gear placement: every gate's key sits in an earlier region, optional gear
// tempts you to fill the pack before a gate key appears. That tension is the
// pack decision: three slots, more than three useful things.
const ITEM_PLAN = [
  { region: 1, gear: 'crampons' }, // opens Icefall R3
  { region: 1, gear: 'spear' },
  { region: 3, gear: 'rope' },     // opens River Gorge R5
  { region: 3, gear: 'helm' },
  { region: 5, gear: 'bell' },     // opens Mist Hollow R7
  { region: 5, gear: 'lantern' },
  { region: 6, gear: 'cloak' },    // opens Wind Shoulder R8
  { region: 2, gear: 'ration' },
  { region: 4, gear: 'ration' },
  { region: 5, gear: 'ration' },
  { region: 7, gear: 'ration' },
];

export function generatePass(seedText) {
  const rng = makeRng('pass:' + seedText);
  const questType = rng.pick(['relic', 'curse', 'beast']);
  const targetRegion = rng.int(6, 8); // regions 7-9, past the mist gate
  const regions = [];

  for (let i = 0; i < 9; i++) {
    const def = REGIONS[i];
    const r = makeRng('region:' + seedText + ':' + i);
    const grid = [];
    for (let y = 0; y < MAP_H; y++) {
      const row = [];
      for (let x = 0; x < MAP_W; x++) {
        row.push(x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1 ? '#' : def.ground);
      }
      grid.push(row);
    }
    const westY = i === 0 ? 8 : regions[i - 1].eastY;
    const eastY = r.int(5, 10);
    const path = carveTrail(r, grid, westY, eastY);
    const pathSet = new Set(path.map(([x, y]) => key(x, y)));
    scatter(r, grid, def, pathSet);
    layGateBand(grid, def, pathSet);
    grid[westY][0] = i === 0 ? 'H' : '<';
    grid[eastY][MAP_W - 1] = i === 8 ? '#' : '>';
    grid[westY][1] = ':';
    if (i < 8) grid[eastY][MAP_W - 2] = ':';
    // Landmark cluster on the east side: the clue points at it, and it is real.
    const taken = new Set();
    const lm = freeTileNear(r, grid, 21, taken, true);
    grid[lm.y][lm.x] = 'o';
    regions.push({
      index: i, def, grid, westY, eastY, landmarkAt: lm,
      enemies: [], items: [], visited: i === 0,
    });
  }

  // Items on or near the trail so a careful walker finds them.
  for (const plan of ITEM_PLAN) {
    const region = regions[plan.region];
    const r = makeRng('item:' + seedText + ':' + plan.gear + ':' + plan.region);
    const taken = new Set(region.items.map((it) => key(it.x, it.y)));
    const spot = freeTileNear(r, region.grid, plan.region % 2 ? 8 : 18, taken);
    region.items.push({ gear: plan.gear, x: spot.x, y: spot.y });
  }

  // Ordinary enemies per region, more of them higher up.
  regions.forEach((region, i) => {
    if (i === 0) return;
    const r = makeRng('foes:' + seedText + ':' + i);
    const count = i < 6 ? 2 : 3;
    const taken = new Set();
    for (let n = 0; n < count; n++) {
      const spot = freeTileNear(r, region.grid, r.int(7, 21), taken);
      region.enemies.push(spawnEnemy(r.pick(region.def.enemies), spot.x, spot.y));
    }
  });

  // The quest itself, beside the target region's landmark.
  const target = regions[targetRegion];
  const q = QUESTS[questType];
  let questAt = null;
  if (questType === 'beast') {
    const spot = freeTileNear(makeRng('beast:' + seedText), target.grid, 20, new Set());
    target.enemies.push(spawnEnemy('beast', spot.x, spot.y));
    questAt = spot;
  } else {
    const spot = freeTileNear(makeRng('quest:' + seedText), target.grid, 21, new Set());
    target.grid[spot.y][spot.x] = 'Q';
    questAt = spot;
  }
  const gateGear = targetRegion >= 7 ? 'cloak' : 'bell';
  const clue =
    'True clue: ' + q.noun + ' waits in Region ' + (targetRegion + 1) + ', ' +
    target.def.full + ', beside ' + target.def.landmark + '. Carry the ' +
    GEAR[gateGear].name + ' to get there.';

  return {
    seedText: String(seedText),
    regions,
    quest: { type: questType, targetRegion, at: questAt, clue, done: false },
  };
}

// Breadth-first reachability on one region grid. `canStep(tile)` decides which
// tiles are walkable, so tests can prove gates and connectivity honestly.
export function reachable(grid, from, canStep) {
  const seen = new Set([key(from.x, from.y)]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H || seen.has(key(x, y))) continue;
      if (!canStep(grid[y][x], x, y)) continue;
      seen.add(key(x, y));
      queue.push({ x, y });
    }
  }
  return seen;
}
