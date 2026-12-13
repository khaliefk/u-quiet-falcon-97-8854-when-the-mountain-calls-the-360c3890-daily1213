// The turn engine. Keyboard turns: you act, then every beast in the region
// acts on the intent it telegraphed. The mountain breathes — every tenth
// turn a gust front sweeps the ridge regions and shoves whoever the cloak
// does not hold. Finish the quest and the pass changes behind you; the way
// down is a different mountain from the way up.

import { W, H, REGIONS, buildPass, tileAt, setTile, isSolid } from './pass.js';
import { GEAR, PACK_SIZE, hasGear } from './gear.js';
import { questForSeed } from './quest.js';
import { makeBeast } from './beasts.js';

export const DIRS = {
  north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0],
};
const DIR_NAMES = { '0,-1': 'north', '0,1': 'south', '-1,0': 'west', '1,0': 'east' };

export function newRun(seedText) {
  const seed = String(seedText || 'MOUNTAIN-1').toUpperCase().slice(0, 24);
  const quest = questForSeed(seed);
  const pass = buildPass(seed, quest);
  const state = {
    seed, quest, pass,
    screen: 'title', // title | play | end
    region: 1, x: 5, y: 10,
    hp: 16, maxHp: 16, stamina: 5, maxStamina: 5,
    stones: 4, rations: 3,
    pack: [], turn: 0, kills: 0,
    visited: new Set([1]),
    clueRead: false, questDone: false, returning: false, night: false,
    windDir: 'east', guarding: false, exposed: false,
    aim: null, // 'heavy' | 'shove' | 'throw' waiting for a direction
    swapOffer: null, // gear spot waiting for a pack slot choice
    bellRings: 0, totemsDown: 0, relicHeld: false,
    log: [], outcome: null, score: 0,
    gustIn: 10,
  };
  say(state, 'The mountain calls. Nine regions up, one quest, and the way back will not be the way up.');
  computeIntents(state);
  return state;
}

export function say(state, line) {
  state.log.push(line);
  if (state.log.length > 30) state.log.shift();
}

export function beastsHere(state) {
  return state.pass.beasts.filter((b) => b.region === state.region && b.hp > 0);
}

function beastAt(state, x, y) {
  return beastsHere(state).find((b) => b.x === x && b.y === y) || null;
}

function gearSpotAt(state, x, y) {
  return state.pass.features.gearSpots.find(
    (s) => !s.taken && s.region === state.region && s.x === x && s.y === y) || null;
}

export function sightRadius(state) {
  const dark = state.region === 6 || state.night;
  if (!dark) return 99;
  return hasGear(state, 'lantern') ? 99 : 4;
}

// ---- telegraphed intents -------------------------------------------------
// Each beast declares what it will do after your move; dangerTiles() is the
// red paint on the map. Stepping out of the red, guarding, shoving the
// attacker off its line, or killing it first are all real answers.

function lineTiles(state, x, y, dx, dy, range) {
  const tiles = [];
  for (let i = 1; i <= range; i++) {
    const tx = x + dx * i, ty = y + dy * i;
    const ch = tileAt(state.pass, state.region, tx, ty);
    if (ch === '#' || ch === 'T') break;
    tiles.push([tx, ty]);
  }
  return tiles;
}

export function computeIntents(state) {
  for (const b of state.pass.beasts) b.intent = null;
  for (const b of beastsHere(state)) {
    const dx = state.x - b.x, dy = state.y - b.y;
    const dist = Math.abs(dx) + Math.abs(dy);
    if (b.stunned > 0) { b.intent = { kind: 'stunned', tiles: [], text: 'stunned — it loses this turn' }; continue; }
    if (b.kind === 'wolf') {
      b.intent = dist <= 2
        ? { kind: 'lunge', tiles: [[state.x, state.y]], text: `will LUNGE for ${b.dmg} — step aside, guard 2, or shove 3` }
        : { kind: 'stalk', tiles: [], text: 'stalking closer' };
    } else if (b.kind === 'goat') {
      const aligned = (dx === 0 || dy === 0) && dist >= 2 && dist <= 5;
      b.intent = aligned
        ? { kind: 'charge', tiles: lineTiles(state, b.x, b.y, Math.sign(dx), Math.sign(dy), dist), text: `will CHARGE ${DIR_NAMES[`${Math.sign(dx)},${Math.sign(dy)}`]} for ${b.dmg} — leave its line` }
        : { kind: 'paw', tiles: [], text: 'pawing the scree, lining up a charge' };
    } else if (b.kind === 'archer' && b.cooldown > 0) {
      b.cooldown--;
      b.intent = { kind: 'reload', tiles: [], text: 'reloading — close the distance now' };
    } else if (b.kind === 'archer') {
      const aligned = (dx === 0 || dy === 0) && dist >= 2 && dist <= 7;
      const tiles = aligned ? lineTiles(state, b.x, b.y, Math.sign(dx), Math.sign(dy), dist) : [];
      const clear = tiles.some(([tx, ty]) => tx === state.x && ty === state.y);
      b.intent = clear
        ? { kind: 'shoot', tiles, text: `will SHOOT down its line for ${b.dmg} — break cover behind rock # or pine T` }
        : { kind: 'aim', tiles: [], text: 'looking for a clear line on your row' };
    } else if (b.kind === 'wraith') {
      b.intent = dist <= 1
        ? { kind: 'drain', tiles: [[state.x, state.y]], text: 'will DRAIN 1 HP and 1 stamina — kill it or step away' }
        : { kind: 'drift', tiles: [], text: 'drifting over the ice toward you' };
    } else if (b.kind === 'bat') {
      b.intent = dist <= 2
        ? { kind: 'swoop', tiles: [[state.x, state.y]], text: 'will SWOOP for 1 — the Bell scatters it' }
        : { kind: 'flit', tiles: [], text: 'flitting in the dark' };
    } else if (b.kind === 'golem') {
      const tiles = [];
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) tiles.push([b.x + ox, b.y + oy]);
      b.intent = dist <= 2
        ? { kind: 'slam', tiles, text: `will SLAM the red square for ${b.dmg} — get clear, or guard with the Shield` }
        : { kind: 'lumber', tiles: [], text: 'lumbering closer; the Hammer cracks its armour' };
    } else if (b.kind === 'beast') {
      b.intent = dist <= 2
        ? { kind: 'bite', tiles: [[state.x, state.y]], text: `will BITE for ${b.dmg} — ring the Bell (b) twice beside it to drive it out` }
        : { kind: 'roar', tiles: [], text: 'roaring on the summit; it hates the Bell' };
    }
  }
}

export function dangerTiles(state) {
  const set = new Set();
  for (const b of beastsHere(state)) {
    if (!b.intent) continue;
    for (const [tx, ty] of b.intent.tiles) set.add(`${tx},${ty}`);
  }
  return set;
}

// ---- player actions ------------------------------------------------------

function endTurn(state) {
  if (state.screen !== 'play') return;
  state.turn++;
  beastPhase(state);
  if (state.screen !== 'play') return;
  gustPhase(state);
  // thin air: above the Wind Ridge stamina comes back slowly
  const thin = state.region >= 7;
  if (!thin || state.turn % 2 === 0) {
    state.stamina = Math.min(state.maxStamina, state.stamina + (state.guarding ? 1 : 0) + (state.turn % 3 === 0 ? 1 : 0));
  }
  state.guarding = false;
  computeIntents(state);
  checkEnd(state);
}

function hurt(state, dmg, why) {
  let dealt = dmg;
  if (state.guarding) {
    dealt = hasGear(state, 'shield') ? 0 : Math.ceil(dmg / 2);
    say(state, dealt === 0
      ? `Your Oak Shield takes the ${why} whole. No damage.`
      : `You guard the ${why}: ${dealt} damage instead of ${dmg}.`);
  } else if (state.exposed) {
    dealt = dmg + 1;
    say(state, `Exposed after the heavy blow, the ${why} lands for ${dealt}.`);
  } else {
    say(state, `The ${why} hits you for ${dealt}.`);
  }
  state.hp -= dealt;
  state.exposed = false;
}

function killBeast(state, b, how) {
  b.hp = 0;
  state.kills++;
  say(state, `The ${b.name} ${how}.`);
  if (b.kind === 'beast') finishQuest(state, 'The Beast is dead. The summit is quiet.');
}

function strike(state, b, dmg, how) {
  let dealt = dmg;
  if (tileAt(state.pass, state.region, state.x, state.y) === '^') { dealt += 1; how += ' from the high ground ^'; }
  if (b.kind === 'golem' && !hasGear(state, 'hammer') && how !== 'thrown stone') {
    dealt = Math.max(1, dealt - 1);
    say(state, 'Stone armour turns your blow. The Iron Hammer would crack it.');
  }
  b.hp -= dealt;
  if (b.hp <= 0) killBeast(state, b, `falls to your ${how}`);
  else {
    say(state, `You hit the ${b.name} (${how}) for ${dealt}. Its HP: ${b.hp}/${b.maxHp}.`);
    if (b.kind === 'beast' && b.hp <= 2) {
      b.hp = 0;
      finishQuest(state, 'Wounded and bell-shy, the Beast flees over the far ridge. Driven out!');
    }
  }
}

export function act(state, action, dirName) {
  if (state.screen !== 'play') return;
  if (state.swapOffer) return swapChoice(state, action);
  const dir = dirName ? DIRS[dirName] : null;

  if (action === 'aim') { state.aim = dirName; say(state, aimPrompt(dirName)); return; }
  if (action === 'cancel') { state.aim = null; return; }

  if (state.aim && dir) {
    const mode = state.aim;
    state.aim = null;
    if (mode === 'heavy') return heavyBlow(state, dir);
    if (mode === 'shove') return shove(state, dir);
    if (mode === 'throw') return throwStone(state, dir);
  }

  switch (action) {
    case 'move': return move(state, dir);
    case 'guard':
      state.guarding = true;
      state.stamina = Math.min(state.maxStamina, state.stamina + 1);
      say(state, hasGear(state, 'shield')
        ? 'You guard behind the Oak Shield. The next hit is blocked whole.'
        : 'You guard. The next hit is halved and stamina returns.');
      return endTurn(state);
    case 'wait':
      say(state, 'You wait and catch your breath, watching the red tiles.');
      return endTurn(state);
    case 'ration':
      if (state.rations <= 0) { say(state, 'No rations left.'); return; }
      state.rations--;
      state.hp = Math.min(state.maxHp, state.hp + 6);
      say(state, `You eat a ration. HP ${state.hp}/${state.maxHp}.`);
      return endTurn(state);
    case 'bell': return ringBell(state);
    case 'clue': return readClue(state);
    default: return;
  }
}

function aimPrompt(mode) {
  if (mode === 'heavy') return 'HEAVY BLOW (2 stamina, 3 damage, leaves you exposed) — press a direction.';
  if (mode === 'shove') return 'SHOVE — press a direction. Into a chasm kills, onto ice slides, into rock stuns.';
  return 'THROW STONE (range 4, rock and pine block the line) — press a direction.';
}

function move(state, dir) {
  if (!dir) return;
  const nx = state.x + dir[0], ny = state.y + dir[1];
  const foe = beastAt(state, nx, ny);
  if (foe) { strike(state, foe, 1, 'strike'); return endTurn(state); }
  const ch = tileAt(state.pass, state.region, nx, ny);
  if (ch === 'Y') return hitTotem(state, nx, ny);
  if (ch === 'S') { readClue(state, true); return; }
  if (ch === 'X') {
    if (hasGear(state, 'hammer')) {
      setTile(state.pass, state.region, nx, ny, '%');
      say(state, 'Your Iron Hammer smashes the avalanche rubble X to scree.');
      return endTurn(state);
    }
    say(state, 'Avalanche rubble X blocks the way. The Iron Hammer smashes it — or go around.');
    return;
  }
  if (ch === ':') {
    if (hasGear(state, 'rope')) {
      setTile(state.pass, state.region, nx, ny, '=');
      say(state, 'Your Climbing Rope lays a bridge = over the chasm.');
      state.x = nx; state.y = ny;
      return endTurn(state);
    }
    say(state, 'A chasm : yawns here. Without the Climbing Rope there is no crossing — detour through another region.');
    return;
  }
  if (isSolid(ch)) {
    say(state, ch === 'T' ? 'A pine T. It is cover from arrows, not a path.' : 'Rock #. Solid.');
    return;
  }
  if (ch === '+') return crossDoor(state, nx, ny);
  state.x = nx; state.y = ny;
  if (ch === '*' && !hasGear(state, 'crampons')) slideOnIce(state, dir);
  if (ch === '&') takeRelic(state);
  if (ch === '>' && state.questDone) return winRun(state);
  if (ch === '>') say(state, 'The exit gate >. Finish the quest first, then come back down to it.');
  const spot = gearSpotAt(state, state.x, state.y);
  if (spot) return offerGear(state, spot);
  endTurn(state);
}

function slideOnIce(state, dir) {
  let slid = 0;
  while (tileAt(state.pass, state.region, state.x, state.y) === '*') {
    const nx = state.x + dir[0], ny = state.y + dir[1];
    const ch = tileAt(state.pass, state.region, nx, ny);
    if (isSolid(ch) || ch === ':' || beastAt(state, nx, ny)) break;
    state.x = nx; state.y = ny; slid++;
    if (slid > 8) break;
  }
  if (slid > 0) say(state, `Ice *! Without Crampons you slide ${slid} extra tile${slid > 1 ? 's' : ''}.`);
}

function crossDoor(state, x, y) {
  const to = state.pass.regions[state.region].doors[`${x},${y}`];
  if (!to) return;
  const entry = state.pass.doorPoints[to].find((d) => d.to === state.region);
  state.region = to;
  state.visited.add(to);
  // step one tile inside the new region, away from its door
  const inward = entry.side === 'E' ? [-1, 0] : entry.side === 'W' ? [1, 0] : entry.side === 'S' ? [0, -1] : [0, 1];
  state.x = entry.x + inward[0];
  state.y = entry.y + inward[1];
  const info = REGIONS[to];
  say(state, `Region ${to}/9 — ${info.name}, ${info.alt.toLocaleString('en-US')} m. ${info.danger}.`);
  if (to === 6 && !hasGear(state, 'lantern')) say(state, 'Dark. Without the Storm Lantern you see only a few tiles.');
  computeIntents(state);
  endTurn(state);
}

function offerGear(state, spot) {
  const gear = GEAR[spot.gear];
  if (state.pack.length < PACK_SIZE) {
    spot.taken = true;
    state.pack.push(spot.gear);
    say(state, `You take the ${gear.name}. It answers ${gear.answers}. Pack ${state.pack.length}/${PACK_SIZE}.`);
    return endTurn(state);
  }
  state.swapOffer = spot;
  say(state, `The ${gear.name} lies here — it answers ${gear.answers}. Your pack is full (${PACK_SIZE}/${PACK_SIZE}): press 1-${PACK_SIZE} to swap it in, Esc to leave it.`);
}

function swapChoice(state, action) {
  const spot = state.swapOffer;
  if (action === 'cancel') {
    state.swapOffer = null;
    say(state, `You leave the ${GEAR[spot.gear].name} where it lies. Gear decides — remember where it is.`);
    return endTurn(state);
  }
  const slot = Number(action);
  if (slot >= 1 && slot <= PACK_SIZE) {
    const dropped = state.pack[slot - 1];
    state.pack[slot - 1] = spot.gear;
    spot.gear = dropped;
    state.swapOffer = null;
    say(state, `You swap: ${GEAR[dropped].name} down, ${GEAR[state.pack[slot - 1]].name} into the pack. The dropped piece stays here.`);
    return endTurn(state);
  }
}

function heavyBlow(state, dir) {
  const foe = beastAt(state, state.x + dir[0], state.y + dir[1]);
  if (!foe) { say(state, 'Heavy blow swings at empty air.'); return endTurn(state); }
  if (state.stamina < 2) { say(state, 'Too winded for a heavy blow (needs 2 stamina). Guard or wait.'); return; }
  state.stamina -= 2;
  state.exposed = true;
  strike(state, foe, 3, 'heavy blow');
  endTurn(state);
}

function shove(state, dir) {
  const foe = beastAt(state, state.x + dir[0], state.y + dir[1]);
  if (!foe) { say(state, 'Nothing there to shove.'); return endTurn(state); }
  const tx = foe.x + dir[0], ty = foe.y + dir[1];
  const ch = tileAt(state.pass, state.region, tx, ty);
  if (ch === ':') { killBeast(state, foe, 'plunges into the chasm'); return endTurn(state); }
  if (isSolid(ch) || beastAt(state, tx, ty)) {
    foe.stunned = 1;
    foe.hp -= 1;
    say(state, `You shove the ${foe.name} into the rock. Stunned, HP ${Math.max(0, foe.hp)}/${foe.maxHp}.`);
    if (foe.hp <= 0) killBeast(state, foe, 'crumples against the rock');
    return endTurn(state);
  }
  foe.x = tx; foe.y = ty;
  if (ch === '*') {
    let slid = 0;
    while (tileAt(state.pass, state.region, foe.x, foe.y) === '*' && slid < 6) {
      const nx = foe.x + dir[0], ny = foe.y + dir[1];
      const nch = tileAt(state.pass, state.region, nx, ny);
      if (isSolid(nch) || beastAt(state, nx, ny)) break;
      if (nch === ':') { killBeast(state, foe, 'slides off the ice into the chasm'); return endTurn(state); }
      foe.x = nx; foe.y = ny; slid++;
    }
    say(state, `You shove the ${foe.name} onto the ice — it slides ${slid} tiles, off its line.`);
  } else {
    say(state, `You shove the ${foe.name} off its line. Its telegraph is wasted.`);
  }
  endTurn(state);
}

function throwStone(state, dir) {
  if (state.stones <= 0) { say(state, 'No stones left.'); return; }
  state.stones--;
  for (let i = 1; i <= 4; i++) {
    const tx = state.x + dir[0] * i, ty = state.y + dir[1] * i;
    const ch = tileAt(state.pass, state.region, tx, ty);
    if (ch === '#' || ch === 'T') { say(state, 'Your stone cracks against cover.'); return endTurn(state); }
    const foe = beastAt(state, tx, ty);
    if (foe) { strike(state, foe, 1, 'thrown stone'); return endTurn(state); }
  }
  say(state, 'Your stone clatters away into the pass.');
  endTurn(state);
}

function ringBell(state) {
  if (!hasGear(state, 'bell')) { say(state, 'You carry no Bell of Calling. It lies somewhere in the pass.'); return; }
  say(state, 'You ring the Bell of Calling. The note rolls off the peaks.');
  let scattered = 0;
  for (const b of beastsHere(state)) {
    if ((b.kind === 'wolf' || b.kind === 'bat') && Math.abs(b.x - state.x) + Math.abs(b.y - state.y) <= 5) {
      b.stunned = 2;
      const away = [Math.sign(b.x - state.x) || 1, Math.sign(b.y - state.y)];
      for (let i = 0; i < 3; i++) {
        const nx = b.x + away[0], ny = b.y + away[1];
        const ch = tileAt(state.pass, state.region, nx, ny);
        if (isSolid(ch) || ch === ':' || beastAt(state, nx, ny)) break;
        b.x = nx; b.y = ny;
      }
      scattered++;
    }
    if (b.kind === 'beast' && Math.abs(b.x - state.x) + Math.abs(b.y - state.y) <= 3) {
      state.bellRings++;
      say(state, `The Beast flinches from the bell (${state.bellRings}/2).`);
      if (state.bellRings >= 2) {
        b.hp = 0;
        finishQuest(state, 'The second peal breaks it: the Beast flees over the far ridge. Driven out!');
      }
    }
  }
  if (scattered) say(state, `${scattered} wolf/bat scatter${scattered > 1 ? '' : 's'} from the sound.`);
  endTurn(state);
}

function readClue(state, atStone = false) {
  const nearShrine = state.region === 2 &&
    Math.abs(state.x - 18) + Math.abs(state.y - 9) <= 2;
  if (atStone || nearShrine) {
    state.clueRead = true;
    say(state, `TRUE CLUE on the shrine stone S: ${state.quest.clue}`);
  } else if (state.clueRead) {
    say(state, `TRUE CLUE: ${state.quest.clue}`);
  } else {
    say(state, 'The true clue is carved on the shrine stone S in Region 2, Clue Vale. It never lies.');
  }
}

function hitTotem(state, x, y) {
  const totem = state.pass.features.totems.find(
    (t) => t.region === state.region && t.x === x && t.y === y && t.hp > 0);
  if (!totem) return;
  totem.hp -= hasGear(state, 'hammer') ? 3 : 1;
  if (totem.hp <= 0) {
    setTile(state.pass, state.region, x, y, '%');
    state.totemsDown++;
    say(state, `The curse totem Y shatters (${state.totemsDown}/3). The air feels lighter.`);
    if (state.totemsDown >= 3) finishQuest(state, 'The third totem falls. The curse is broken.');
  } else {
    say(state, `You batter the totem Y. It holds (${totem.hp} HP). The Iron Hammer fells it in one blow.`);
  }
  endTurn(state);
}

function takeRelic(state) {
  if (state.relicHeld) return;
  state.relicHeld = true;
  setTile(state.pass, state.region, state.x, state.y, '.');
  finishQuest(state, 'You take the First Bell Relic &. It hums against your ribs.');
}

// ---- quest completion: the pass changes ----------------------------------

function finishQuest(state, line) {
  if (state.questDone) return;
  state.questDone = true;
  state.returning = true;
  state.night = true;
  say(state, line);
  say(state, 'THE PASS HAS CHANGED — night falls, and the way down is not the way up. Reach the exit gate > in Region 1.');

  // avalanche seals the 8-9 door with rubble X (hammer, or go around via 4-9)
  for (const id of [8, 9]) {
    const door = state.pass.doorPoints[id].find((d) => d.to === (id === 8 ? 9 : 8));
    if (door) {
      const inward = door.side === 'E' ? [-1, 0] : door.side === 'W' ? [1, 0] : door.side === 'S' ? [0, -1] : [0, 1];
      setTile(state.pass, id, door.x + inward[0], door.y + inward[1], 'X');
    }
  }
  // meltwater floods Clue Vale, leaving a west bridge
  for (let x = 4; x < W - 4; x++) {
    if (tileAt(state.pass, 2, x, 12) !== 'S') setTile(state.pass, 2, x, 12, '~');
    if (tileAt(state.pass, 2, x, 13) !== 'S') setTile(state.pass, 2, x, 13, '~');
  }
  setTile(state.pass, 2, 6, 12, '=');
  setTile(state.pass, 2, 6, 13, '=');
  setTile(state.pass, 2, 7, 12, '=');
  setTile(state.pass, 2, 7, 13, '=');
  // wolves migrate down into the vale and the pinewood
  state.pass.beasts.push(makeBeast('wolf', 2, 24, 6));
  state.pass.beasts.push(makeBeast('wolf', 2, 10, 15));
  state.pass.beasts.push(makeBeast('wolf', 4, 12, 8));
  // the ridge wind reverses
  state.windDir = 'west';
  computeIntents(state);
}

export function returnChanges(state) {
  if (!state.returning) return [];
  return [
    'Avalanche: rubble X seals the Region 8-9 door (Hammer smashes it, or detour via Region 4)',
    'Flood: meltwater ~ fills Clue Vale (Region 2) — cross by the west bridge =',
    'Night falls: sight shrinks without the Storm Lantern',
    'Wolves have migrated into Regions 2 and 4',
    'The ridge wind now blows west — gust fronts reverse',
  ];
}

// ---- beast phase -----------------------------------------------------------

function stepToward(state, b) {
  const options = [[Math.sign(state.x - b.x), 0], [0, Math.sign(state.y - b.y)],
    [0, Math.sign(state.y - b.y)], [Math.sign(state.x - b.x), 0]];
  for (const [dx, dy] of options) {
    if (dx === 0 && dy === 0) continue;
    const nx = b.x + dx, ny = b.y + dy;
    const ch = tileAt(state.pass, state.region, nx, ny);
    if (isSolid(ch) || ch === ':' || ch === '+' || beastAt(state, nx, ny)) continue;
    if (nx === state.x && ny === state.y) continue;
    b.x = nx; b.y = ny;
    return;
  }
}

function beastPhase(state) {
  for (const b of beastsHere(state)) {
    if (state.hp <= 0) break;
    if (b.stunned > 0) { b.stunned--; continue; }
    const intent = b.intent;
    const onDanger = intent && intent.tiles.some(([tx, ty]) => tx === state.x && ty === state.y);
    const dist = Math.abs(state.x - b.x) + Math.abs(state.y - b.y);
    if (!intent) continue;
    if (['lunge', 'charge', 'shoot', 'swoop', 'bite'].includes(intent.kind)) {
      if (onDanger) hurt(state, b.dmg, `${b.name.toLowerCase()} ${intent.kind}`);
      else if (intent.kind === 'charge') {
        // the goat charges past where you stood and may crash
        const dir = [Math.sign(state.x - b.x), Math.sign(state.y - b.y)];
        for (let i = 0; i < 4; i++) {
          const nx = b.x + dir[0], ny = b.y + dir[1];
          const ch = tileAt(state.pass, state.region, nx, ny);
          if (isSolid(ch)) { b.stunned = 1; b.hp -= 1; say(state, `The Crag Goat charges past you into the rock and staggers (HP ${Math.max(0, b.hp)}/${b.maxHp}).`); break; }
          if (ch === ':' || beastAt(state, nx, ny) || (nx === state.x && ny === state.y)) break;
          b.x = nx; b.y = ny;
        }
        if (b.hp <= 0) killBeast(state, b, 'breaks itself on the rock');
      } else if (intent.kind === 'lunge' || intent.kind === 'bite' || intent.kind === 'swoop') {
        stepToward(state, b);
        say(state, `The ${b.name} ${intent.kind}s at the tile you left. Missed.`);
      } else {
        say(state, `The ${b.name}'s arrow thuds into the ground where you stood.`);
      }
      if (intent.kind === 'shoot') b.cooldown = 2; // nock, draw, loose: two quiet turns
    } else if (intent.kind === 'slam') {
      if (onDanger) hurt(state, b.dmg, 'golem slam');
      else say(state, 'The golem slams the empty red square. Scree jumps.');
    } else if (intent.kind === 'drain') {
      if (dist <= 1) {
        hurt(state, 1, 'wraith drain');
        state.stamina = Math.max(0, state.stamina - 1);
      } else stepToward(state, b);
    } else {
      stepToward(state, b);
      if (Math.abs(state.x - b.x) + Math.abs(state.y - b.y) <= 1 && b.kind !== 'archer') {
        // a beast that closed the distance this turn does not also hit:
        // its telegraph next turn is the warning
      }
    }
  }
}

// The mountain breathes: every tenth turn a gust front sweeps ridge regions.
function gustPhase(state) {
  state.gustIn--;
  if (state.gustIn > 0) return;
  state.gustIn = 10;
  if (state.region < 7) {
    say(state, 'Far above, the mountain breathes out. The ridge gust passes over you.');
    return;
  }
  const dir = DIRS[state.windDir];
  say(state, `GUST FRONT! The mountain breathes ${state.windDir} across the ridge.`);
  if (hasGear(state, 'cloak')) {
    say(state, 'Your Warm Cloak holds you planted. The gust cannot shove you.');
  } else {
    const nx = state.x + dir[0], ny = state.y + dir[1];
    const ch = tileAt(state.pass, state.region, nx, ny);
    if (!isSolid(ch) && ch !== ':' && !beastAt(state, nx, ny)) {
      state.x = nx; state.y = ny;
      say(state, `The gust shoves you ${state.windDir}. A Warm Cloak would hold you.`);
    } else {
      say(state, 'The gust slams you against the rock. A Warm Cloak would hold you.');
    }
  }
  for (const b of beastsHere(state)) {
    const nx = b.x + dir[0], ny = b.y + dir[1];
    const ch = tileAt(state.pass, state.region, nx, ny);
    if (!isSolid(ch) && ch !== ':' && !beastAt(state, nx, ny) && !(nx === state.x && ny === state.y)) {
      b.x = nx; b.y = ny;
    }
  }
}

function checkEnd(state) {
  if (state.hp <= 0 && state.screen === 'play') {
    state.hp = 0;
    state.screen = 'end';
    state.outcome = {
      won: false,
      head: 'THE MOUNTAIN KEEPS YOU',
      line: `Death ends the run in Region ${state.region}, ${REGIONS[state.region].name}, at ${REGIONS[state.region].alt.toLocaleString('en-US')} m.`,
    };
    state.score = scoreRun(state);
  }
}

function winRun(state) {
  state.screen = 'end';
  state.outcome = {
    won: true,
    head: 'YOU CAME DOWN ALIVE',
    line: 'Quest complete, and the pass crossed twice — up in daylight, down through the changed night.',
  };
  state.score = scoreRun(state);
}

export function scoreRun(state) {
  return Math.max(0,
    (state.questDone ? 500 : 0) +
    (state.outcome && state.outcome.won ? 300 : 0) +
    state.kills * 25 +
    state.visited.size * 20 +
    state.hp * 5 -
    state.turn);
}
