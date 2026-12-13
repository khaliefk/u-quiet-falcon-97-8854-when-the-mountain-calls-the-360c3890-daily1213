// Rendering: the map is the game. Big coloured ASCII tiles fill most of the
// screen, red paint shows every telegraphed hit, and the panel answers three
// questions at a glance — what is the quest, what gear decides, who hits me
// next and how do I answer it.

import { W, H, REGIONS, tileAt } from './pass.js';
import { GEAR, PACK_SIZE } from './gear.js';
import { beastsHere, dangerTiles, returnChanges, sightRadius } from './rules.js';

const TILE_STYLE = {
  '#': ['#4a5468', '#9fb2cc'], 'T': ['#173d22', '#57d977'], '^': ['#5c4a2e', '#ffd94d'],
  '*': ['#7fb6d9', '#ffffff'], '~': ['#1d4e89', '#bfe6ff'], ':': ['#0a0a12', '#8b93ff'],
  '=': ['#6e4f2a', '#ffe3ae'], '%': ['#6b5836', '#e8d5a8'], '+': ['#8c6d1f', '#fff3c4'],
  'S': ['#2e6b4f', '#c8ffe0'], '>': ['#1f7a3d', '#ffffff'], '&': ['#8c1f6e', '#ffd94d'],
  'Y': ['#5c1f1f', '#ff9e64'], 'X': ['#5c4632', '#ffb37a'], ',': [null, '#7ee787'],
  '.': [null, null],
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function tileHtml(state, x, y, danger, beastMap, gearMap) {
  const ch = tileAt(state.pass, state.region, x, y);
  const info = REGIONS[state.region];
  const dist = Math.max(Math.abs(x - state.x), Math.abs(y - state.y));
  const seen = dist <= sightRadius(state);
  let glyph = ch, bg = TILE_STYLE[ch]?.[0] || info.floor, ink = TILE_STYLE[ch]?.[1] || info.ink;
  if (ch === '.') { bg = info.floor; ink = info.ink; glyph = '·'; }
  if (ch === ',') { bg = info.floor; }
  if (state.night && seen) bg = shade(bg);
  const key = `${x},${y}`;
  const beast = beastMap.get(key);
  const gear = gearMap.get(key);
  let cls = 'tile';
  if (gear && !beast) { glyph = '$'; bg = '#8c6d1f'; ink = '#fff3c4'; cls += ' gear'; }
  if (beast) {
    glyph = beast.glyph;
    bg = beast.kind === 'beast' ? '#7a1020' : '#6e2430';
    ink = '#ffd9d4';
    cls += ' beast';
  }
  if (x === state.x && y === state.y) { glyph = '@'; bg = '#ffd94d'; ink = '#161006'; cls += ' player'; }
  if (danger.has(key) && !(x === state.x && y === state.y)) { bg = '#c92a2a'; ink = '#ffffff'; cls += ' danger'; }
  if (danger.has(key) && x === state.x && y === state.y) { cls += ' player-danger'; }
  if (!seen) { glyph = ' '; bg = '#0b0e16'; ink = '#0b0e16'; cls += ' unseen'; }
  return `<span class="${cls}" style="background:${bg};color:${ink}">${esc(glyph)}</span>`;
}

function shade(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.floor(((n >> 16) & 255) * 0.62);
  const g = Math.floor(((n >> 8) & 255) * 0.66);
  const b = Math.min(255, Math.floor((n & 255) * 0.95) + 18);
  return `rgb(${r},${g},${b})`;
}

export function renderMap(state) {
  const danger = dangerTiles(state);
  const beastMap = new Map(beastsHere(state).map((b) => [`${b.x},${b.y}`, b]));
  const gearMap = new Map(state.pass.features.gearSpots
    .filter((s) => !s.taken && s.region === state.region)
    .map((s) => [`${s.x},${s.y}`, s]));
  let html = '';
  for (let y = 0; y < H; y++) {
    html += '<div class="row">';
    for (let x = 0; x < W; x++) html += tileHtml(state, x, y, danger, beastMap, gearMap);
    html += '</div>';
  }
  return html;
}

export function renderTrail(state) {
  let html = '';
  for (let id = 1; id <= 9; id++) {
    const info = REGIONS[id];
    const cls = id === state.region ? 'here' : state.visited.has(id) ? 'seen' : 'unseen';
    const mark = id === state.quest.targetRegion && !state.questDone ? ' ★' : id === 1 && state.questDone ? ' >' : '';
    html += `<div class="trail-cell ${cls}"><b>${id}${mark}</b><span>${esc(info.name)}</span><small>${info.alt.toLocaleString('en-US')} m</small></div>`;
    if (id < 9) html += '<div class="trail-arrow">›</div>';
  }
  return html;
}

function bar(value, max, cls) {
  const filled = Math.round((value / max) * 9);
  return `<span class="bar ${cls}">${'█'.repeat(filled)}${'░'.repeat(9 - filled)}</span>`;
}

export function renderPanel(state) {
  const info = REGIONS[state.region];
  const questLine = state.questDone
    ? `RETURN: reach the exit gate &gt; in Region 1`
    : `QUEST: ${esc(state.quest.short)}`;
  const clueLine = state.clueRead
    ? `TRUE CLUE: ${esc(state.quest.clue)}`
    : 'Clue: not read yet — the shrine stone S stands in Region 2 (Clue Vale). It never lies.';
  const pack = [];
  for (let i = 0; i < PACK_SIZE; i++) {
    const id = state.pack[i];
    pack.push(id
      ? `<div class="pack-slot full"><b>${i + 1}. ${esc(GEAR[id].name)}</b><span>${esc(GEAR[id].answers)}</span></div>`
      : `<div class="pack-slot empty"><b>${i + 1}. — empty —</b><span>room for one more answer</span></div>`);
  }
  const intents = beastsHere(state)
    .filter((b) => b.intent)
    .map((b) => `<div class="intent"><b>${esc(b.glyph)} ${esc(b.name)} HP ${b.hp}/${b.maxHp}</b> — ${esc(b.intent.text)}</div>`)
    .join('') || '<div class="intent none">No enemy in sight. The pass is quiet — for now.</div>';
  const changes = returnChanges(state);
  const changeBox = changes.length
    ? `<div class="changed"><b>THE PASS HAS CHANGED — RETURN JOURNEY</b>${changes.map((c) => `<div>· ${esc(c)}</div>`).join('')}</div>`
    : '';
  const aimBox = state.aim
    ? `<div class="aim">Choose a direction: arrows / WASD. Esc cancels.</div>`
    : state.swapOffer
      ? `<div class="aim swap">PACK FULL — press 1-${PACK_SIZE} to swap in the ${esc(GEAR[state.swapOffer.gear].name)}, Esc to leave it.</div>`
      : '';
  const gust = state.region >= 7
    ? ` · <b class="gust">gust front ${state.windDir} in ${state.gustIn} turns${state.pack.includes('cloak') ? ' (cloak holds you)' : ' — no cloak!'}</b>`
    : ` · gust front above in ${state.gustIn} turns`;

  return `
  <div class="panel-head">SEED <b>${esc(state.seed)}</b> · TURN ${state.turn} · REGION <b>${state.region}/9 ${esc(info.name)}</b> · ${info.alt.toLocaleString('en-US')} m${state.night ? ' · <b class="night">NIGHT</b>' : ''}</div>
  <div class="quest">${questLine}</div>
  <div class="clue">${clueLine}</div>
  ${changeBox}
  <div class="stats">HP ${bar(state.hp, state.maxHp, 'hp')} <b>${state.hp}/${state.maxHp}</b>
    · STAMINA ${bar(state.stamina, state.maxStamina, 'st')} <b>${state.stamina}/${state.maxStamina}</b>${state.region >= 7 ? ' (thin air)' : ''}
    · Stones o ${state.stones} · Rations r ${state.rations}${gust}</div>
  <div class="pack-head">PACK — gear decides (${state.pack.length}/${PACK_SIZE}) · $ on the map is gear</div>
  <div class="pack">${pack.join('')}</div>
  <div class="intents-head">ENEMY INTENTS — red tiles are where they will hit; they act after you</div>
  <div class="intents">${intents}</div>
  ${aimBox}
  <div class="tactics"><b>TACTICS</b> — Answer the telegraph: step out of the red, <b>2</b> guard through it, <b>3</b> shove the attacker off its line, <b>1</b> heavy blow, <b>4</b> throw a stone. High ground ^ adds +1 damage; rock # and pine T block arrows.</div>
  <div class="credits">Art: original ASCII drawn for this game (no external assets). Code: original, MIT.</div>`;
}

const PEAKS = [
  '                    /\\',
  '                   /  \\        /\\',
  '          /\\      / /\\ \\      /  \\',
  '         /  \\    / /  \\ \\    / /\\ \\',
  '        / /\\ \\  / /    \\_\\  / /  \\ \\',
  '       / /  \\ \\/ /  @      \\/ /    \\_\\',
  '      /_/    \\_\\/______________\\_\\',
].join('\n');

export function renderOverlay(state) {
  if (state.screen === 'title') {
    return `<div class="overlay"><div class="card">
      <pre class="peaks">${esc(PEAKS)}</pre>
      <div class="game-title">WHEN THE MOUNTAIN CALLS</div>
      <div class="game-sub">The ASCII Roguelike · nine regions · one @ · gear decides · the way back changes</div>
      <div class="title-quest">SEED ${esc(state.seed)} — ${esc(state.quest.title)}</div>
      <p>${esc(state.quest.deed)}</p>
      <p>Read the <b>true clue</b> on the shrine stone <b>S</b> in Region 2. Your pack holds <b>4 gear of seven</b> — choose what answers the ice, the chasm, the dark and the gust fronts. Every beast <b>telegraphs</b> its next hit in red; answer it or bleed. Death ends the run.</p>
      <p class="controls">Move/strike: <b>Arrows / WASD</b> · <b>1</b> heavy · <b>2</b> guard · <b>3</b> shove · <b>4</b> throw stone · <b>r</b> ration · <b>b</b> bell · <b>.</b> wait · <b>c</b> clue</p>
      <p class="start-hint">Press <b>Enter</b> to climb. Type a seed and press <b>S</b> for a new mountain.</p>
      <div class="credits">Art: original ASCII drawn for this game (no external assets). Code: original, MIT.</div>
    </div></div>`;
  }
  if (state.screen === 'end' && state.outcome) {
    const gear = state.pack.map((id) => GEAR[id].name).join(', ') || 'nothing';
    return `<div class="overlay"><div class="card">
      <pre class="peaks">${esc(PEAKS)}</pre>
      <div class="end-head ${state.outcome.won ? 'won' : 'dead'}">${esc(state.outcome.head)}</div>
      <p>${esc(state.outcome.line)}</p>
      <div class="end-grid">
        <div>Seed</div><b>${esc(state.seed)} — ${esc(state.quest.title)}</b>
        <div>Turns</div><b>${state.turn}</b>
        <div>Kills</div><b>${state.kills}</b>
        <div>Regions visited</div><b>${state.visited.size}/9</b>
        <div>Gear carried</div><b>${esc(gear)}</b>
        <div>HP left</div><b>${state.hp}/${state.maxHp}</b>
      </div>
      <div class="end-score">SCORE ${state.score}</div>
      <p class="start-hint">Press <b>Enter</b> to climb again on seed ${esc(state.seed)}, or <b>N</b> for a new seed.</p>
      <div class="credits">Art: original ASCII drawn for this game (no external assets). Code: original, MIT.</div>
    </div></div>`;
  }
  return '';
}

export function renderFooter(state) {
  const log = state.log.slice(-2).map((l) => `<div>${esc(l)}</div>`).join('');
  return `<div class="log">${log}</div>
  <div class="legend">@ you · # rock · T pine cover · ^ high ground +1 dmg · * ice · : chasm · = bridge · % scree · ~ flood · + pass door · &gt; exit · S shrine · $ gear · &amp; relic · Y totem · X rubble</div>`;
}
