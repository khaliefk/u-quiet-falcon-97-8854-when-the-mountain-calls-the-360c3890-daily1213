// Entry point: build a run from the seed in the URL (or a fresh one),
// wire input to the turn engine, and paint map, trail, panel and overlay.

import { newRun } from './rules.js';
import { renderMap, renderTrail, renderPanel, renderOverlay, renderFooter } from './view.js';
import { attachInput } from './keys.js';
import { stageShot } from './stage.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let seed = (params.get('seed') || 'SUMMIT-3').toUpperCase();
let state = newRun(seed);
if (shot) stageShot(state, shot);

const mapEl = document.getElementById('map');
const trailEl = document.getElementById('trail');
const panelEl = document.getElementById('panel');
const overlayEl = document.getElementById('overlay');
const statusEl = document.getElementById('status');
const footerEl = document.getElementById('footer');

function redraw() {
  mapEl.innerHTML = renderMap(state);
  trailEl.innerHTML = renderTrail(state);
  panelEl.innerHTML = renderPanel(state);
  overlayEl.innerHTML = renderOverlay(state);
  footerEl.innerHTML = renderFooter(state);
  statusEl.textContent = state.log[state.log.length - 1] || '';
}

attachInput(() => state, {
  redraw,
  start() {
    state.screen = 'play';
    redraw();
  },
  newSeed(typed) {
    seed = typed || `PASS-${Math.floor(Math.random() * 9000 + 1000)}`;
    state = newRun(seed);
    redraw();
  },
  restartSame() {
    state = newRun(seed);
    state.screen = 'play';
    redraw();
  },
  seedTyping(buffer) {
    statusEl.textContent = buffer ? `Seed: ${buffer} — press S to build that mountain` : '';
  },
});

redraw();
