// data.js - the mountain's fixed facts: nine regions, terrain tiles, gear
// that gates danger, enemy kinds with named intents, and the three quests.

export const MAP_W = 27;
export const MAP_H = 16;
export const PACK_CAP = 3;

// Terrain tiles. `gate` names the gear a tile demands; `blocks` stops movement.
export const TILES = {
  '#': { glyph: '▲', name: 'peak rock', fg: '#8d99ae', bg: '#232936', blocks: true },
  '.': { glyph: '·', name: 'ground', fg: '#7d8f6a', bg: '#242e1f' },
  ':': { glyph: ':', name: 'trail', fg: '#d8c08a', bg: '#38301c' },
  'T': { glyph: '♣', name: 'pine', fg: '#57cc6a', bg: '#12291a', blocks: true, cover: true },
  'R': { glyph: '●', name: 'boulder', fg: '#b8c0cc', bg: '#262b33', blocks: true, cover: true },
  'i': { glyph: '❄', name: 'icefall', fg: '#bfe9ff', bg: '#17384d', gate: 'crampons', hazard: 'Icefall' },
  '~': { glyph: '≈', name: 'deep river', fg: '#7fd4ff', bg: '#0d2f4d', gate: 'rope', hazard: 'Deep river' },
  '=': { glyph: '═', name: 'rotten bridge', fg: '#e0b36a', bg: '#3a2a14', gate: 'rope', hazard: 'Rotten bridge' },
  'f': { glyph: '≈', name: 'flood ford', fg: '#ffe08a', bg: '#14506e', ford: true, hazard: 'Flood ford' },
  'm': { glyph: '§', name: 'curse mist', fg: '#e3a6ff', bg: '#33173f', gate: 'bell', hazard: 'Curse mist' },
  'w': { glyph: '≋', name: 'wind ridge', fg: '#ffffff', bg: '#2c3e50', gate: 'cloak', hazard: 'Wind ridge' },
  's': { glyph: '*', name: 'snow', fg: '#ffffff', bg: '#33404f' },
  'g': { glyph: ',', name: 'grass', fg: '#8fce62', bg: '#21351b' },
  'o': { glyph: '†', name: 'standing stone', fg: '#ffd97a', bg: '#2e2a1a', blocks: true, cover: true },
  'H': { glyph: '⌂', name: 'trailhead', fg: '#ffe9a8', bg: '#4d3a10' },
  '<': { glyph: '◀', name: 'west pass', fg: '#ffe9a8', bg: '#3d3418' },
  '>': { glyph: '▶', name: 'east pass', fg: '#ffe9a8', bg: '#3d3418' },
  'Q': { glyph: '◆', name: 'quest mark', fg: '#ffd700', bg: '#4d3a10' },
  'a': { glyph: '▲', name: 'avalanche rubble', fg: '#e8eef5', bg: '#3a4353', blocks: true },
};

// The nine connected regions of the pass, west to east, climbing all the way.
export const REGIONS = [
  { name: 'Trailhead', full: 'Trailhead Pines', alt: 1200, ground: 'g', feature: 'T', density: 0.13, landmark: 'the trailhead shrine', enemies: ['wolf'] },
  { name: 'Pinewood', full: 'Pinewood', alt: 1450, ground: 'g', feature: 'T', density: 0.2, landmark: 'the split pine', enemies: ['wolf', 'slinger'] },
  { name: 'Icefall', full: 'The Icefall', alt: 1700, ground: 's', feature: 'R', density: 0.08, landmark: 'the blue ice arch', enemies: ['fox', 'slinger'], gateBand: 'i' },
  { name: 'Scree', full: 'Scree Slopes', alt: 1950, ground: '.', feature: 'R', density: 0.14, landmark: 'the fallen cairn', enemies: ['ram', 'wolf', 'slinger'] },
  { name: 'River Gorge', full: 'River Gorge', alt: 2100, ground: '.', feature: 'T', density: 0.09, landmark: 'the rope bridge', enemies: ['slinger', 'wolf'], gateBand: '~' },
  { name: 'Stones', full: 'Standing Stones', alt: 2350, ground: 'g', feature: 'o', density: 0.07, landmark: 'the standing stones', enemies: ['hex', 'ram'] },
  { name: 'Mist Hollow', full: 'Mist Hollow', alt: 2550, ground: '.', feature: 'T', density: 0.12, landmark: 'the drowned bell tower', enemies: ['hex', 'fox'], gateBand: 'm' },
  { name: 'Wind Shoulder', full: 'Wind Shoulder', alt: 2800, ground: 's', feature: 'R', density: 0.08, landmark: 'the prayer-flag ridge', enemies: ['ram', 'fox'], gateBand: 'w' },
  { name: 'Summit', full: 'Summit Shrine', alt: 3050, ground: 's', feature: 'o', density: 0.05, landmark: 'the summit shrine', enemies: ['hex', 'ram', 'fox'] },
];

// Gear found in the pass. `gates` is the danger it opens; `returnNote` is why
// dropping it before the walk home can hurt. The pack holds only three.
export const GEAR = {
  crampons: { icon: '‡', name: 'Crampons', gates: 'Icefall R3', note: 'Bite into ice. Avalanche rubble is safer too.', color: '#bfe9ff' },
  rope: { icon: '∞', name: 'Rope Coil', gates: 'River bridge R5', note: 'Mends the rotten bridge. On return, fords the flood dry.', color: '#e0b36a' },
  bell: { icon: '♪', name: 'Salt Bell', gates: 'Curse mist R7', note: 'Its ring thins curse mist and breaks curses.', color: '#e3a6ff' },
  cloak: { icon: '≋', name: 'Anchor Cloak', gates: 'Wind ridge R8', note: 'Weighted hem. Gusts cannot move you.', color: '#ffffff' },
  spear: { icon: '†', name: 'Wolf Spear', gates: 'No gate: fights', note: '+2 bump damage, shoves push one tile farther.', color: '#ffb3a0' },
  helm: { icon: '∩', name: 'Iron Helm', gates: 'No gate: guard', note: 'Guarding blocks 2 more damage every time.', color: '#cfd8e3' },
  lantern: { icon: '✦', name: 'Storm Lantern', gates: 'Night return', note: 'On the night walk home, enemies deal 1 less.', color: '#ffe08a' },
  ration: { icon: '♥', name: 'Trail Ration', gates: 'Eat: +10 HP', note: 'Press Q to eat. Not carried in the pack.', color: '#ff8fa3' },
};

// Ordinary enemies. Each telegraphs a named intent on exact tiles; each has a
// different right answer, which is where ordinary fights are decided.
export const ENEMIES = {
  wolf: { glyph: 'W', name: 'Wolf', hp: 8, dmg: 2, color: '#ffb3a0', intent: 'LUNGE', answer: 'step aside off the red line' },
  ram: { glyph: 'R', name: 'Crag Ram', hp: 11, dmg: 3, color: '#ffd97a', intent: 'CHARGE', answer: 'break the line behind rock or pine' },
  slinger: { glyph: 'S', name: 'Stone-slinger', hp: 6, dmg: 2, color: '#9be15d', intent: 'VOLLEY', answer: 'guard (G): the 3x3 cannot be outwalked' },
  hex: { glyph: 'H', name: 'Mist Hexer', hp: 7, dmg: 2, color: '#e3a6ff', intent: 'HEX RING', answer: 'shove (F) to interrupt, or step out of the ring' },
  fox: { glyph: 'F', name: 'Snow Fox', hp: 6, dmg: 2, color: '#ffffff', intent: 'LUNGE', answer: 'step aside off the red line' },
  beast: { glyph: 'B', name: 'The Pass Beast', hp: 22, dmg: 4, color: '#ff5d5d', intent: 'MAUL', answer: 'guard its maul, shove it off balance' },
};

export const QUESTS = {
  relic: { icon: '◆', verb: 'Recover', noun: 'the Sun Relic', done: 'Relic in your pack. Walk it home.' },
  curse: { icon: '§', verb: 'Break', noun: 'the Pass Curse', done: 'The curse is broken. Walk home.' },
  beast: { icon: 'B', verb: 'Drive out', noun: 'the Pass Beast', done: 'The beast is driven out. Walk home.' },
};
