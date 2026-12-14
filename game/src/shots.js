// shots.js - screenshot staging. Each shot builds a real run through the
// engine's own placement helpers, then the normal renderer draws it: an
// ordinary three-enemy encounter, a full-pack swap, the changed return pass,
// and the run's end. No image is edited or composited.

import { placePlayer, addEnemyAt, clearEnemies, applyReturnChanges, regionOf } from './engine.js';
import { refreshIntents } from './tactics.js';

// Clear a readable arena in the current region, keeping themed texture at
// the edges so telegraph lines are never hidden behind scenery.
function arena(state, cx, cy) {
  const region = regionOf(state);
  for (let y = cy - 4; y <= cy + 4; y++)
    for (let x = cx - 6; x <= cx + 6; x++)
      if (region.grid[y]?.[x] && region.grid[y][x] !== '#')
        region.grid[y][x] = (x * 7 + y * 13) % 3 === 0 ? '.' : (x + y) % 4 === 0 ? 'g' : ':';
  region.grid[cy - 4][cx - 6] = 'T';
  region.grid[cy + 4][cx + 6] = 'R';
  region.grid[cy - 4][cx + 5] = 'R';
  region.grid[cy + 4][cx - 5] = 'T';
  region.items = region.items.filter((it) => Math.abs(it.x - cx) > 6 || Math.abs(it.y - cy) > 4);
}

export function stageShot(state, shot) {
  const p = state.player;
  if (shot === 'cover') {
    // Ordinary encounter, three different intents, three different answers:
    // wolf LUNGE (step aside), ram CHARGE (break the line), slinger VOLLEY
    // (guard). The YOUR MOVE panel prices each answer in damage.
    placePlayer(state, 3, 13, 8);
    arena(state, 13, 8);
    clearEnemies(state);
    addEnemyAt(state, 'wolf', 12, 8);
    addEnemyAt(state, 'ram', 13, 4);
    addEnemyAt(state, 'slinger', 17, 8);
    p.pack = ['crampons', 'rope'];
    p.hp = 21; p.stamina = 3; p.facing = 'west'; p.rations = 2;
    state.turn = 34;
    state.message = 'Ordinary fight on the Scree: three intents, three different answers. Red tiles are exact.';
    refreshIntents(state);
  } else if (shot === 'swap') {
    // The pack decision at its sharpest: the Salt Bell opens the curse mist
    // ahead, but something carried must be dropped to take it.
    placePlayer(state, 5, 12, 8);
    arena(state, 12, 8);
    clearEnemies(state);
    addEnemyAt(state, 'hex', 15, 8);
    addEnemyAt(state, 'ram', 12, 4);
    regionOf(state).items.push({ gear: 'bell', x: 12, y: 8 });
    p.pack = ['crampons', 'rope', 'spear'];
    p.hp = 19; p.rations = 1;
    state.turn = 58;
    state.swap = { gear: 'bell', x: 12, y: 8, regionIdx: 5 };
    state.message = 'Pack full. The Salt Bell gates the curse mist in Region 7.';
    refreshIntents(state);
  } else if (shot === 'return') {
    // Quest done, walking home through the changed pass: night, flood ford
    // where the bridge was, migrated wolves, gusts reversed.
    state.quest.done = true;
    state.phase = 'return';
    placePlayer(state, 4, 12, 8);
    const region = regionOf(state);
    let fordY = 8;
    for (let y = 1; y < 15; y++) if (region.grid[y][13] === '=') fordY = y;
    applyReturnChanges(state);
    p.y = fordY;
    clearEnemies(state);
    addEnemyAt(state, 'wolf', 15, fordY);
    addEnemyAt(state, 'wolf', 12, Math.max(2, fordY - 3));
    p.pack = ['rope', 'bell', 'cloak'];
    p.hp = 14; p.rations = 1;
    state.turn = 96;
    state.message = 'Quest done. The bridge is gone: ford the flood, rope in hand, wolves ahead.';
    refreshIntents(state);
  } else if (shot === 'end') {
    state.quest.done = true;
    state.phase = 'won';
    state.night = true;
    state.changes = [];
    placePlayer(state, 0, 1, state.regions[0].westY);
    clearEnemies(state);
    p.pack = ['rope', 'bell', 'cloak'];
    p.hp = 14; p.rations = 1;
    state.turn = 118;
    state.stats = { kills: 11, visited: 9, swaps: 2 };
    state.message = 'Home at the trailhead. Quest complete, pass survived.';
    refreshIntents(state);
  }
  return state;
}
