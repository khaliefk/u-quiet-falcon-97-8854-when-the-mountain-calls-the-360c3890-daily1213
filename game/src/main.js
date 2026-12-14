// main.js - browser boot: read seed and shot from the URL, build the run,
// render it, and route keyboard turns into the engine. No network, no build.

import { newGame, step } from './engine.js';
import { render } from './render.js';
import { bindInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
let seed = params.get('seed') || 'falcon-97';
const shot = params.get('shot');
let state = newGame(seed);
if (shot) stageShot(state, shot);
render(state);

// Scale the fixed 1280x800 stage down to smaller windows; at 1280x800 it is 1:1.
function fitStage() {
  const scale = Math.min(1, innerWidth / 1280, innerHeight / 800);
  document.getElementById('stage').style.transform = 'scale(' + scale + ')';
  document.getElementById('stage').style.transformOrigin = 'top center';
}
addEventListener('resize', fitStage);
fitStage();

bindInput(
  (action) => { step(state, action); render(state); },
  () => { state = newGame(seed); render(state); },
  () => {
    seed = 'seed-' + Math.floor(Math.random() * 90000 + 10000);
    state = newGame(seed);
    render(state);
  },
);
