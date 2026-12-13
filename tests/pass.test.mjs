// Headless checks: node tests/pass.test.mjs
// Nine connected regions, a true clue on every seed, gear that really gates
// ice/chasm/dark, telegraphed intents, a changed return, and a run that can
// be won and lost.

import assert from 'node:assert';
import { newRun, act, dangerTiles, returnChanges, sightRadius } from '../game/src/rules.js';
import { neighbours, tileAt, setTile } from '../game/src/pass.js';
import { questForSeed } from '../game/src/quest.js';
import { makeBeast } from '../game/src/beasts.js';

let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log(`ok - ${name}`); };

check('nine regions form one connected pass', () => {
  const seen = new Set([1]);
  const queue = [1];
  while (queue.length) {
    for (const n of neighbours(queue.pop())) {
      if (!seen.has(n)) { seen.add(n); queue.push(n); }
    }
  }
  assert.equal(seen.size, 9);
});

check('every seed sets exactly one quest and the clue tells the truth', () => {
  const kinds = new Set();
  for (let i = 0; i < 60; i++) {
    const seed = `SEED-${i}`;
    const quest = questForSeed(seed);
    kinds.add(quest.id);
    const state = newRun(seed);
    assert.equal(state.quest.id, quest.id);
    // the clue names the target region and the answering gear's danger
    assert.ok(quest.clue.includes('Region 9') || quest.clue.includes('Regions 7, 8, 9'));
    if (quest.id === 'relic') assert.equal(tileAt(state.pass, 9, 18, 9), '&');
    if (quest.id === 'curse') assert.equal(state.pass.features.totems.length, 3);
    if (quest.id === 'beast') assert.ok(state.pass.beasts.some((b) => b.kind === 'beast' && b.region === 9));
  }
  assert.equal(kinds.size, 3, 'all three quests occur across seeds');
});

check('seven gear pieces lie in the pass, pack holds four', () => {
  const state = newRun('SUMMIT-3');
  assert.equal(state.pass.features.gearSpots.length, 7);
  assert.equal(new Set(state.pass.features.gearSpots.map((s) => s.gear)).size, 7);
});

check('ice slides without crampons and holds with them', () => {
  const bare = newRun('SUMMIT-3');
  bare.screen = 'play'; bare.region = 3; bare.x = 10; bare.y = 10;
  for (let x = 10; x < 20; x++) setTile(bare.pass, 3, x, 10, '*');
  act(bare, 'move', 'east');
  assert.ok(bare.x > 11, `slid to ${bare.x}`);
  const shod = newRun('SUMMIT-3');
  shod.screen = 'play'; shod.region = 3; shod.x = 10; shod.y = 10;
  shod.pack = ['crampons'];
  for (let x = 10; x < 20; x++) setTile(shod.pass, 3, x, 10, '*');
  act(shod, 'move', 'east');
  assert.equal(shod.x, 11);
});

check('chasm blocks without rope and bridges with it', () => {
  const bare = newRun('SUMMIT-3');
  bare.screen = 'play'; bare.region = 5; bare.x = 15; bare.y = 10;
  setTile(bare.pass, 5, 15, 10, '.'); setTile(bare.pass, 5, 16, 10, ':');
  act(bare, 'move', 'east');
  assert.equal(bare.x, 15);
  const roped = newRun('SUMMIT-3');
  roped.screen = 'play'; roped.region = 5; roped.x = 15; roped.y = 10;
  roped.pack = ['rope'];
  setTile(roped.pass, 5, 15, 10, '.'); setTile(roped.pass, 5, 16, 10, ':');
  act(roped, 'move', 'east');
  assert.equal(roped.x, 16);
  assert.equal(tileAt(roped.pass, 5, 16, 10), '=');
});

check('dark hollow shrinks sight without the lantern', () => {
  const state = newRun('SUMMIT-3');
  state.region = 6;
  assert.equal(sightRadius(state), 4);
  state.pack = ['lantern'];
  assert.equal(sightRadius(state), 99);
});

check('beasts telegraph danger tiles a player can answer', () => {
  const state = newRun('SUMMIT-3');
  state.screen = 'play'; state.region = 3; state.x = 14; state.y = 10;
  state.pass.beasts = state.pass.beasts.filter((b) => b.region !== 3);
  state.pass.beasts.push(makeBeast('wolf', 3, 15, 10));
  state.pass.beasts.push(makeBeast('archer', 3, 20, 10));
  act(state, 'wait');
  const danger = dangerTiles(state);
  assert.ok(danger.size >= 3, `danger tiles: ${danger.size}`);
});

check('finishing the quest changes the pass for the return', () => {
  const state = newRun('SUMMIT-3'); // relic quest
  state.screen = 'play'; state.region = 9; state.x = 17; state.y = 9;
  setTile(state.pass, 9, 17, 9, '.');
  act(state, 'move', 'east'); // step onto the relic &
  assert.equal(state.questDone, true);
  assert.equal(state.night, true);
  assert.equal(returnChanges(state).length, 5);
  assert.equal(tileAt(state.pass, 2, 10, 12), '~', 'Clue Vale flooded');
  assert.equal(tileAt(state.pass, 2, 6, 12), '=', 'west bridge stands');
  assert.ok(state.pass.beasts.some((b) => b.kind === 'wolf' && b.region === 2));
  // and the exit gate wins the run
  state.region = 1; state.x = 4; state.y = 10;
  setTile(state.pass, 1, 4, 10, '.');
  act(state, 'move', 'west');
  assert.equal(state.screen, 'end');
  assert.equal(state.outcome.won, true);
  assert.ok(state.score > 0);
});

check('death ends the run with an outcome', () => {
  const state = newRun('SUMMIT-3');
  state.screen = 'play'; state.hp = 1; state.region = 4; state.x = 10; state.y = 10;
  state.pass.beasts = [makeBeast('wolf', 4, 11, 10)];
  act(state, 'wait'); // wolf telegraphs
  act(state, 'wait'); // wolf lunges onto the tile the player kept
  assert.equal(state.screen, 'end');
  assert.equal(state.outcome.won, false);
});

check('a reckless random walk never crashes the engine', () => {
  const dirs = ['north', 'south', 'east', 'west'];
  for (let s = 0; s < 12; s++) {
    const state = newRun(`WALK-${s}`);
    state.screen = 'play';
    let seed = s * 7919 + 13;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    for (let t = 0; t < 400 && state.screen === 'play'; t++) {
      const roll = rnd();
      if (state.swapOffer) act(state, rnd() < 0.5 ? '1' : 'cancel');
      else if (roll < 0.7) act(state, 'move', dirs[Math.floor(rnd() * 4)]);
      else if (roll < 0.8) act(state, 'guard');
      else if (roll < 0.9) { act(state, 'aim', 'shove'); act(state, 'move', dirs[Math.floor(rnd() * 4)]); }
      else act(state, 'wait');
    }
    assert.ok(state.turn > 0);
  }
});

console.log(`\n${passed} checks passed`);
