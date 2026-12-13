// The mountain pass: nine connected regions in a 3x3 snake, 1,400 m at the
// trailhead to 4,200 m on the summit. Each region has one terrain danger
// that one piece of gear answers, and doors (+) join neighbours so the pass
// can be crossed more than one way — which matters when the way back changes.

import { makeRng } from './rng.js';
import { GEAR_HOMES, GEAR_IDS } from './gear.js';
import { BEASTS, makeBeast } from './beasts.js';

export const W = 36;
export const H = 20;

// grid position of each region in the 3x3 snake (col, row), row 0 = summit side
export const REGION_POS = {
  1: [0, 2], 2: [1, 2], 3: [2, 2],
  4: [2, 1], 5: [1, 1], 6: [0, 1],
  7: [0, 0], 8: [1, 0], 9: [2, 0],
};

export const REGIONS = {
  1: { name: 'Trailhead',     alt: 1400, floor: '#2e4a2a', ink: '#b7e4a8', danger: 'the exit gate > — home' },
  2: { name: 'Clue Vale',     alt: 1750, floor: '#274b4a', ink: '#a8e6dd', danger: 'the shrine stone S tells the true clue' },
  3: { name: 'Frozen Shelf',  alt: 2100, floor: '#33506e', ink: '#cfe9ff', danger: 'ice * slides you — Crampons bite' },
  4: { name: 'Pinewood',      alt: 2450, floor: '#1f4028', ink: '#9fe8b0', danger: 'wolves w lunge — pines T are cover' },
  5: { name: 'Chasm Bridge',  alt: 2800, floor: '#3d3a52', ink: '#d6d2ff', danger: 'chasm : — the Rope lays a bridge =' },
  6: { name: 'Dark Hollow',   alt: 3150, floor: '#241f38', ink: '#c9b8ff', danger: 'dark — the Lantern opens your sight' },
  7: { name: 'Wind Ridge',    alt: 3500, floor: '#3a4a5c', ink: '#d9ecff', danger: 'gust fronts shove you — the Cloak holds' },
  8: { name: 'Scree Slope',   alt: 3850, floor: '#55452c', ink: '#ffe3ae', danger: 'scree % and goats G — the Hammer cracks golems' },
  9: { name: 'The Summit',    alt: 4200, floor: '#46586e', ink: '#ffffff', danger: 'thin air, summit ice, and the quest itself' },
};

// doors between regions: [a, b] pairs; the trail 1..9 plus three shortcuts
export const DOORS = [
  [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9],
  [1, 6], [2, 5], [5, 8], [4, 9],
];

export function neighbours(region) {
  const out = [];
  for (const [a, b] of DOORS) {
    if (a === region) out.push(b);
    if (b === region) out.push(a);
  }
  return out;
}

function doorSide(from, to) {
  const [fx, fy] = REGION_POS[from];
  const [tx, ty] = REGION_POS[to];
  if (tx > fx) return 'E';
  if (tx < fx) return 'W';
  if (ty > fy) return 'S';
  return 'N';
}

// deterministic door tile for a region edge, shared by both sides of the door
function doorTile(from, to, rng) {
  const side = doorSide(from, to);
  const along = 6 + (Math.min(from, to) * 7 + Math.max(from, to) * 3) % (side === 'E' || side === 'W' ? H - 12 : W - 12);
  if (side === 'E') return { x: W - 1, y: along, side };
  if (side === 'W') return { x: 0, y: along, side };
  if (side === 'S') return { x: along, y: H - 1, side };
  return { x: along, y: 0, side };
}

const SOLID = new Set(['#', 'T', 'X', 'S', 'Y']);
export const isSolid = (ch) => SOLID.has(ch);

function blankRegion(id) {
  const grid = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) row.push(x === 0 || y === 0 || x === W - 1 || y === H - 1 ? '#' : '.');
    grid.push(row);
  }
  return { id, grid, doors: {} }; // doors: "x,y" -> neighbour region
}

function scatter(rng, region, ch, count, avoid) {
  let placed = 0, guard = 0;
  while (placed < count && guard++ < 600) {
    const x = rng.range(2, W - 3), y = rng.range(2, H - 3);
    if (region.grid[y][x] !== '.' || avoid.has(`${x},${y}`)) continue;
    region.grid[y][x] = ch;
    placed++;
  }
}

function carvePath(region, x0, y0, x1, y1, floorCh = '.') {
  let x = x0, y = y0, guard = 0;
  while ((x !== x1 || y !== y1) && guard++ < 200) {
    const border = x === 0 || y === 0 || x === W - 1 || y === H - 1;
    if (region.grid[y][x] !== '+' && !border) region.grid[y][x] = floorCh;
    if (x !== x1 && (y === y1 || (x + y) % 2 === 0)) x += Math.sign(x1 - x);
    else if (y !== y1) y += Math.sign(y1 - y);
    else x += Math.sign(x1 - x);
  }
  if (region.grid[y][x] !== '+') region.grid[y][x] = floorCh;
}

export function buildPass(seedText, quest) {
  const rng = makeRng(seedText + '::pass');
  const regions = {};
  for (let id = 1; id <= 9; id++) regions[id] = blankRegion(id);

  // doors first, so paths can be carved between them
  const doorPoints = {}; // region -> [{x,y,to}]
  for (let id = 1; id <= 9; id++) doorPoints[id] = [];
  for (const [a, b] of DOORS) {
    const da = doorTile(a, b, rng);
    const db = doorTile(b, a, rng);
    regions[a].grid[da.y][da.x] = '+';
    regions[b].grid[db.y][db.x] = '+';
    regions[a].doors[`${da.x},${da.y}`] = b;
    regions[b].doors[`${db.x},${db.y}`] = a;
    doorPoints[a].push({ ...da, to: b });
    doorPoints[b].push({ ...db, to: a });
  }

  const features = { shrine: null, exit: null, relic: null, totems: [], gearSpots: [] };

  for (let id = 1; id <= 9; id++) {
    const region = regions[id];
    const r = makeRng(`${seedText}::region${id}`);
    const avoid = new Set();
    for (const d of doorPoints[id]) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) avoid.add(`${d.x + dx},${d.y + dy}`);
    }
    // terrain identity per region
    if (id === 1) { scatter(r, region, 'T', 14, avoid); scatter(r, region, ',', 26, avoid); scatter(r, region, '^', 4, avoid); }
    if (id === 2) { scatter(r, region, 'T', 8, avoid); scatter(r, region, '~', 10, avoid); scatter(r, region, ',', 18, avoid); }
    if (id === 3) { scatter(r, region, '*', 120, avoid); scatter(r, region, '#', 10, avoid); scatter(r, region, '^', 6, avoid); }
    if (id === 4) { scatter(r, region, 'T', 42, avoid); scatter(r, region, ',', 14, avoid); scatter(r, region, '^', 5, avoid); }
    if (id === 5) {
      // a chasm band across the middle; only the rope (or a long detour) crosses
      for (let y = 2; y < H - 2; y++) for (let x = 16; x <= 19; x++) {
        if (!avoid.has(`${x},${y}`)) region.grid[y][x] = ':';
      }
      scatter(r, region, '#', 12, avoid); scatter(r, region, '^', 6, avoid);
    }
    if (id === 6) { scatter(r, region, '#', 34, avoid); scatter(r, region, '^', 4, avoid); }
    if (id === 7) { scatter(r, region, '^', 16, avoid); scatter(r, region, '#', 14, avoid); scatter(r, region, '%', 16, avoid); }
    if (id === 8) { scatter(r, region, '%', 70, avoid); scatter(r, region, '#', 16, avoid); scatter(r, region, '^', 8, avoid); }
    if (id === 9) { scatter(r, region, '*', 60, avoid); scatter(r, region, '^', 14, avoid); scatter(r, region, '#', 10, avoid); }

    // carve a walkable spine door-to-door so the region is always crossable
    const pts = doorPoints[id];
    for (let i = 1; i < pts.length; i++) {
      carvePath(region, pts[0].x, pts[0].y, pts[i].x, pts[i].y, '.'); // a trodden spine, even across the ice
    }
    carvePath(region, pts[0].x, pts[0].y, Math.floor(W / 2), Math.floor(H / 2), '.');
    if (id === 5) {
      // restore the chasm band over the spine: crossing needs the rope bridge
      for (let y = 2; y < H - 2; y++) for (let x = 16; x <= 19; x++) region.grid[y][x] = ':';
      region.grid[9][16] = ':'; region.grid[9][17] = ':'; region.grid[9][18] = ':'; region.grid[9][19] = ':';
    }
  }

  // fixed features
  regions[1].grid[10][3] = '>';
  features.exit = { region: 1, x: 3, y: 10 };
  carvePath(regions[1], 3, 10, doorPoints[1][0].x, doorPoints[1][0].y);
  regions[1].grid[10][3] = '>';

  regions[2].grid[9][18] = 'S';
  features.shrine = { region: 2, x: 18, y: 9 };
  carvePath(regions[2], 17, 9, doorPoints[2][0].x, doorPoints[2][0].y);
  regions[2].grid[9][18] = 'S';

  if (quest.id === 'relic') {
    regions[9].grid[9][18] = '&';
    features.relic = { region: 9, x: 18, y: 9 };
    carvePath(regions[9], 17, 9, doorPoints[9][0].x, doorPoints[9][0].y, '.');
    regions[9].grid[9][18] = '&';
  }
  if (quest.id === 'curse') {
    for (const [id, x, y] of [[7, 18, 9], [8, 18, 9], [9, 18, 9]]) {
      regions[id].grid[y][x] = 'Y';
      features.totems.push({ region: id, x, y, hp: 3 });
      carvePath(regions[id], x - 1, y, doorPoints[id][0].x, doorPoints[id][0].y, '.');
      regions[id].grid[y][x] = 'Y';
    }
  }

  // gear placement: one home region each, on open floor away from doors
  const gearRng = makeRng(seedText + '::gear');
  const used = new Set();
  for (const gid of GEAR_IDS) {
    const home = gearRng.pick(GEAR_HOMES[gid]);
    const region = regions[home];
    let spot = null, guard = 0;
    while (!spot && guard++ < 400) {
      const x = gearRng.range(3, W - 4), y = gearRng.range(3, H - 4);
      const ch = region.grid[y][x];
      if ((ch === '.' || ch === ',' || ch === '*') && !used.has(`${home},${x},${y}`)) spot = { x, y };
    }
    if (spot) {
      used.add(`${home},${spot.x},${spot.y}`);
      features.gearSpots.push({ gear: gid, region: home, x: spot.x, y: spot.y, taken: false });
    }
  }

  // beasts: a couple per wild region, scaled with altitude
  const beasts = [];
  const beastRng = makeRng(seedText + '::beasts');
  const roster = {
    2: ['wolf'], 3: ['wolf', 'archer'], 4: ['wolf', 'wolf'],
    5: ['archer', 'goat'], 6: ['bat', 'bat', 'wraith'],
    7: ['wolf', 'archer'], 8: ['goat', 'golem'], 9: ['wraith', 'golem'],
  };
  for (const [idText, kinds] of Object.entries(roster)) {
    const id = Number(idText);
    for (const kind of kinds) {
      let spot = null, guard = 0;
      while (!spot && guard++ < 400) {
        const x = beastRng.range(3, W - 4), y = beastRng.range(3, H - 4);
        const ch = regions[id].grid[y][x];
        if (ch === '.' || ch === ',' || ch === '*' || ch === '%') spot = { x, y };
      }
      if (spot) beasts.push(makeBeast(kind, id, spot.x, spot.y));
    }
  }
  if (quest.id === 'beast') beasts.push(makeBeast('beast', 9, 19, 9));

  return { regions, doorPoints, features, beasts };
}

export function tileAt(pass, region, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return '#';
  return pass.regions[region].grid[y][x];
}

export function setTile(pass, region, x, y, ch) {
  pass.regions[region].grid[y][x] = ch;
}
