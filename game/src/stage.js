// Screenshot staging: ?shot=play|start|return|end puts a real run into the
// state each screenshot must show — a mid-climb tactical fight on the ice,
// the title card, the flooded night return, and the run's outcome. Nothing
// here fakes a render; it moves the same pieces a player would move.

import { setTile } from './pass.js';
import { makeBeast } from './beasts.js';
import { computeIntents, say } from './rules.js';

function clearRegionBeasts(state, region) {
  state.pass.beasts = state.pass.beasts.filter((b) => b.region !== region);
}

export function stageShot(state, shot) {
  if (shot === 'start') {
    state.screen = 'title';
    return;
  }
  state.screen = 'play';
  state.clueRead = true;

  if (shot === 'play') {
    // Frozen Shelf fight: wolf lunging, goat charging, archer shooting,
    // gear on the ice, pack full — every telegraph lit at once.
    state.region = 3;
    state.visited = new Set([1, 2, 3]);
    state.turn = 37;
    state.hp = 12; state.stamina = 4; state.stones = 4; state.rations = 1;
    state.pack = ['crampons', 'rope', 'shield'];
    state.x = 14; state.y = 10;
    for (let y = 4; y < 17; y++) for (let x = 5; x < 31; x++) {
      const ch = state.pass.regions[3].grid[y][x];
      if (ch === '.' || ch === ',') setTile(state.pass, 3, x, y, '*');
    }
    setTile(state.pass, 3, 14, 10, '^');
    setTile(state.pass, 3, 18, 7, '#');
    setTile(state.pass, 3, 18, 8, '#');
    setTile(state.pass, 3, 11, 13, 'T');
    setTile(state.pass, 3, 24, 13, 'T');
    clearRegionBeasts(state, 3);
    const wolf = makeBeast('wolf', 3, 15, 10);
    const goat = makeBeast('goat', 3, 14, 14);
    const archer = makeBeast('archer', 3, 20, 10);
    const wraith = makeBeast('wraith', 3, 9, 6);
    state.pass.beasts.push(wolf, goat, archer, wraith);
    state.pass.features.gearSpots = state.pass.features.gearSpots.filter((s) => s.region !== 3);
    state.pass.features.gearSpots.push({ gear: 'bell', region: 3, x: 17, y: 12, taken: false });
    state.log = [];
    say(state, 'You take the Oak Shield. Guarding blocks all damage. Pack 3/4.');
    say(state, 'The wolf drops its head. It means to lunge — the red tile is yours.');
    say(state, 'High ground ^ under your boots: +1 damage if you strike from here.');
    computeIntents(state);
    return;
  }

  if (shot === 'return') {
    // The changed pass: night, flood in Clue Vale, wolves moved in,
    // the player mid-bridge with the relic, heading for the exit.
    state.region = 2;
    state.visited = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    state.turn = 84;
    state.hp = 10; state.stamina = 4; state.stones = 3; state.rations = 1;
    state.pack = ['crampons', 'rope', 'lantern', 'cloak'];
    state.questDone = true; state.returning = true; state.night = true;
    state.relicHeld = state.quest.id === 'relic';
    state.windDir = 'west';
    // apply the same world changes finishQuest applies
    for (let x = 4; x < 32; x++) {
      setTile(state.pass, 2, x, 12, '~');
      setTile(state.pass, 2, x, 13, '~');
    }
    setTile(state.pass, 2, 6, 12, '=');
    setTile(state.pass, 2, 6, 13, '=');
  setTile(state.pass, 2, 7, 12, '=');
  setTile(state.pass, 2, 7, 13, '=');
    state.x = 6; state.y = 12;
    clearRegionBeasts(state, 2);
    state.pass.beasts.push(makeBeast('wolf', 2, 11, 9));
    state.pass.beasts.push(makeBeast('wolf', 2, 20, 15));
    state.log = [];
    say(state, 'You hold the quest prize. Now get back to the exit gate > in Region 1.');
    say(state, 'Meltwater blocks the vale. The west bridge = is the way home.');
    say(state, 'Wolves have migrated into Regions 2 and 4. The ridge wind now blows west.');
    computeIntents(state);
    return;
  }

  if (shot === 'end') {
    state.region = 1;
    state.visited = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    state.turn = 96; state.kills = 8; state.hp = 9;
    state.pack = ['crampons', 'rope', 'lantern'];
    state.questDone = true; state.returning = true; state.night = true;
    state.x = 3; state.y = 10;
    state.screen = 'end';
    state.outcome = {
      won: true,
      head: 'YOU CAME DOWN ALIVE',
      line: 'Quest complete, and the pass crossed twice — up in daylight, down through the changed night.',
    };
    state.score = 500 + 300 + state.kills * 25 + state.visited.size * 20 + state.hp * 5 - state.turn;
  }
}
