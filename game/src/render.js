// render.js - draws the whole screen from state: top bar, nine-region trail,
// ASCII map with red telegraph tiles, pack strip, and the side panel (quest
// and true clue, enemy intents, priced move options, return changes).

import { MAP_W, MAP_H, PACK_CAP, REGIONS, TILES, GEAR, ENEMIES, QUESTS } from './data.js';
import { regionOf, score } from './engine.js';
import { previewMoves } from './tactics.js';

const el = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function renderTop(state) {
  const p = state.player;
  const region = regionOf(state);
  const phase = state.phase === 'return' ? 'RETURN HOME' : state.phase === 'won' ? 'QUEST COMPLETE' : state.phase === 'dead' ? 'RUN ENDED' : 'OUTBOUND';
  el('topbar').innerHTML =
    '<div class="title">WHEN THE MOUNTAIN CALLS</div>' +
    '<div class="stat">seed <b>' + esc(state.seedText) + '</b></div>' +
    '<div class="stat">region <b>' + (state.regionIdx + 1) + '/9</b></div>' +
    '<div class="stat">turn <b>' + state.turn + '</b></div>' +
    '<div class="stat hp">HP <b>' + p.hp + '/' + p.maxHp + '</b></div>' +
    '<div class="stat">stamina <b>' + '●'.repeat(p.stamina) + '○'.repeat(3 - p.stamina) + '</b></div>' +
    '<div class="stat">gust ' + (state.windDir > 0 ? '→' : '←') + ' in <b>' + state.gustIn + '</b></div>' +
    '<div class="phase' + (state.phase === 'return' ? ' return' : '') + '">' + phase + '</div>';
  el('banner').innerHTML =
    '<div class="region">' + region.def.full + ' · ' + region.def.alt + ' m' + (state.night ? ' · NIGHT' : '') + '</div>' +
    '<div class="msg">' + esc(state.message) + '</div>';
}

function renderTrail(state) {
  el('trail').innerHTML = REGIONS.map((def, i) => {
    const cls = i === state.regionIdx ? 'active' : state.regions[i].visited ? 'done' : '';
    const star = i === state.quest.targetRegion ? ' ★' : '';
    return '<div class="stop ' + cls + '"><div class="nm">' + (i + 1) + ' ' + def.name + star + '</div>' +
      '<div class="al">' + def.alt + ' m</div></div>';
  }).join('');
}

function renderMap(state) {
  const region = regionOf(state);
  const danger = new Set();
  for (const enemy of region.enemies)
    for (const [x, y] of enemy.intent?.tiles || []) danger.add(x + ',' + y);
  const items = new Map(region.items.map((it) => [it.x + ',' + it.y, it]));
  const foes = new Map(region.enemies.map((e) => [e.x + ',' + e.y, e]));
  let html = '';
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const at = x + ',' + y;
      const tile = TILES[region.grid[y][x]];
      let glyph = tile.glyph, fg = tile.fg, bg = tile.bg, cls = 'tile';
      if (danger.has(at)) cls += ' danger';
      const item = items.get(at);
      if (item) { glyph = GEAR[item.gear].icon; fg = GEAR[item.gear].color; cls += ' item'; }
      const foe = foes.get(at);
      if (foe) { glyph = ENEMIES[foe.type].glyph; fg = ENEMIES[foe.type].color; cls += ' enemy'; }
      if (state.player.x === x && state.player.y === y) { glyph = '@'; cls += ' player'; }
      html += '<div class="' + cls + '" style="color:' + fg + ';background:' + bg + '">' + glyph + '</div>';
    }
  }
  const map = el('map');
  map.innerHTML = html;
  map.className = state.night ? 'night' : '';
}

function renderPack(state) {
  const p = state.player;
  let html = '<div class="packlabel">PACK ' + p.pack.length + '/' + PACK_CAP + '</div>';
  for (let i = 0; i < PACK_CAP; i++) {
    const gear = p.pack[i];
    html += gear
      ? '<div class="gearchip"><div class="gn" style="color:' + GEAR[gear].color + '">' + GEAR[gear].icon + ' ' + GEAR[gear].name + '</div><div class="gg">gates: ' + GEAR[gear].gates + '</div></div>'
      : '<div class="gearchip empty">empty slot</div>';
  }
  html += '<div class="gearchip"><div class="gn" style="color:#ff8fa3">♥ Rations x' + p.rations + '</div><div class="gg">Q eats: +10 HP</div></div>';
  el('packstrip').innerHTML = html;
}

function moveChip(option) {
  const cls = option.dmg === 0 ? 'safe' : option.dmg <= 2 ? 'hurt' : 'bad';
  return '<div class="movechip ' + cls + '">' + option.label + '<b>' + option.dmg + ' dmg</b></div>';
}

function renderPanel(state) {
  const q = QUESTS[state.quest.type];
  const region = regionOf(state);
  let html = '<div class="questbox"><h2>QUEST · REGION ' + (state.quest.targetRegion + 1) + ' ★' + (state.quest.done ? ' · DONE ✓' : '') + '</h2>' +
     '<div class="qt">' + q.icon + ' ' + q.verb + ' ' + q.noun + '</div>' +
    '<div class="clue">' + esc(state.quest.clue) + '</div></div>';

  if (state.phase === 'return' && state.changes.length) {
    html += '<div><h2>THE PASS HAS CHANGED</h2>' +
      state.changes.map((c) => '<div class="changerow">' + esc(c) + '</div>').join('') + '</div>';
  }

  if (region.enemies.length) {
    html += '<div><h2>ENEMY INTENTS · RED = WHERE IT LANDS</h2>' + region.enemies.map((e) => {
      const def = ENEMIES[e.type];
      const intent = e.intent || { kind: 'STALK', answer: 'it closes in' };
      const calm = intent.kind === 'STALK' || intent.kind === 'STUNNED';
      return '<div class="intentrow' + (calm ? ' calm' : '') + '"><div class="glyph" style="color:' + def.color + '">' + def.glyph + '</div>' +
        '<div><div class="it">' + def.name + ' HP ' + e.hp + ': ' + intent.kind + (intent.dmg ? ' ' + intent.dmg + ' dmg' : '') + '</div>' +
        '<div class="ans">Answer: ' + intent.answer + '.</div></div></div>';
    }).join('') + '</div>';
    const preview = previewMoves(state);
    const options = state.phase === 'return'
      ? preview.moves
      : [...preview.moves, preview.guard, preview.shove || preview.wait];
    html += '<div><h2>YOUR MOVE · DAMAGE IF YOU CHOOSE IT</h2><div class="moves' + (state.phase === 'return' ? ' compact' : '') + '">' +
      options.map(moveChip).join('') + '</div></div>';
  } else {
    html += '<div><h2>READING THE PASS</h2><div class="legend">' +
      '<b>♣ pine / ● boulder</b> are cover: break charge lines behind them.<br>' +
      '<b>❄ ice, ≈ river, § mist, ≋ wind</b> are gear gates: the pack strip names the key.<br>' +
      '<b>Red ✕ tiles</b> are exact enemy telegraphs. Guard (G), shove (F), or step off.<br>' +
      'Every 6 turns the mountain breathes: a gust shoves everyone one tile.</div></div>' +
      '<div><h2>CONTROLS</h2><div class="legend">' +
      '<b>WASD / arrows</b> move and bump-attack<br><b>G</b> guard · <b>F</b> shove · <b>Q</b> ration · <b>Space</b> wait<br>' +
      '<b>1/2/3/Esc</b> pack swap · <b>R</b> retry seed · <b>N</b> new seed<br>' +
      'Death ends the run. Finish the quest, then walk the changed pass home.</div></div>';
  }
  el('panel').innerHTML = html;
}

function gearCard(gear, keyLabel, found) {
  const g = GEAR[gear];
  return '<div class="swapcard' + (found ? ' found' : '') + '"><div class="key">' + keyLabel + '</div>' +
    '<div class="gn" style="color:' + g.color + '">' + g.icon + ' ' + g.name + '</div>' +
    '<div class="gg">Gates: ' + g.gates + '</div><div class="note">' + g.note + '</div></div>';
}

function renderOverlay(state) {
  const overlay = el('overlay');
  if (state.swap) {
    const found = state.swap.gear;
    overlay.className = 'show';
    overlay.innerHTML = '<div class="card"><h1>PACK FULL ' + PACK_CAP + '/' + PACK_CAP + '</h1>' +
      '<div class="sub">You found the <b>' + GEAR[found].name + '</b>. Take it and drop one thing you carry, ' +
      'or leave it. Remember the walk home: the pass changes, and dropped gear stays where it fell.</div>' +
      '<div class="swapgrid">' + gearCard(found, 'FOUND', true) +
      state.player.pack.map((gear, i) => gearCard(gear, 'PRESS ' + (i + 1) + ' TO DROP', false)).join('') +
      '</div><div class="foot">Press <b>1 / 2 / 3</b> to swap that slot, or <b>Esc</b> to leave the ' + GEAR[found].name + '.</div></div>';
    return;
  }
  if (state.phase === 'won' || state.phase === 'dead') {
    const won = state.phase === 'won';
    const q = QUESTS[state.quest.type];
    overlay.className = 'show';
    overlay.innerHTML = '<div class="card"><h1>' + (won ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU') + '</h1>' +
      '<div class="sub">' + (won
        ? q.verb + ' ' + q.noun + ': done, and home by the changed pass.'
        : 'Death ends the run in Region ' + (state.regionIdx + 1) + ', ' + regionOf(state).def.full + '. The quest goes unfinished.') +
      ' Seed ' + esc(state.seedText) + '.</div>' +
      '<div class="bigscore">' + score(state) + '</div><div class="sub">final score</div>' +
      '<div class="statgrid">' +
      '<div class="cell"><div class="v">' + state.stats.visited + '/9</div><div class="k">REGIONS</div></div>' +
      '<div class="cell"><div class="v">' + state.stats.kills + '</div><div class="k">ENEMIES DOWN</div></div>' +
      '<div class="cell"><div class="v">' + state.turn + '</div><div class="k">TURNS</div></div>' +
      '<div class="cell"><div class="v">' + state.player.hp + '/' + state.player.maxHp + '</div><div class="k">HP LEFT</div></div>' +
      '<div class="cell"><div class="v">' + state.stats.swaps + '</div><div class="k">PACK SWAPS</div></div>' +
      '<div class="cell"><div class="v">' + (state.quest.done ? 'YES' : 'NO') + '</div><div class="k">QUEST DONE</div></div>' +
      '</div><div class="foot">Press <b>R</b> to retry seed ' + esc(state.seedText) + ', or <b>N</b> for a new seed and a new quest.</div></div>';
    return;
  }
  overlay.className = '';
  overlay.innerHTML = '';
}

export function render(state) {
  renderTop(state);
  renderTrail(state);
  renderMap(state);
  renderPack(state);
  renderPanel(state);
  renderOverlay(state);
  el('keys').innerHTML =
    '<div><b>WASD/arrows</b> move · <b>G</b> guard · <b>F</b> shove · <b>Q</b> ration · <b>Space</b> wait · <b>R</b> retry · <b>N</b> new seed</div>' +
    '<div class="credit">Art: original ASCII tiles drawn for this game.<br>No external asset pack; code and art by the maker.</div>';
}
