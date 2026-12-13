// Keyboard and button input. One keypress is one turn; aim modes (heavy,
// shove, throw) take the next direction key as their target.

import { act } from './rules.js';

const MOVE_KEYS = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
  ArrowRight: 'east', KeyD: 'east',
};

export function attachInput(getState, hooks) {
  let seedBuffer = '';

  window.addEventListener('keydown', (event) => {
    const state = getState();
    const code = event.code;

    if (state.screen === 'title') {
      if (code === 'Enter') { hooks.start(); return; }
      if (code === 'KeyS' && seedBuffer.length >= 2) { hooks.newSeed(seedBuffer); seedBuffer = ''; return; }
      if (/^Key[A-Z]$/.test(code) || /^Digit[0-9]$/.test(code) || code === 'Minus') {
        seedBuffer = (seedBuffer + event.key.toUpperCase()).slice(0, 24);
        hooks.seedTyping(seedBuffer);
      }
      if (code === 'Backspace') { seedBuffer = seedBuffer.slice(0, -1); hooks.seedTyping(seedBuffer); }
      return;
    }

    if (state.screen === 'end') {
      if (code === 'Enter') hooks.restartSame();
      if (code === 'KeyN') hooks.newSeed(null);
      return;
    }

    if (MOVE_KEYS[code]) {
      event.preventDefault();
      act(state, 'move', MOVE_KEYS[code]);
    } else if (code === 'Escape') {
      act(state, 'cancel');
    } else if (state.swapOffer && /^Digit[1-4]$/.test(code)) {
      act(state, code.slice(5));
    } else if (code === 'Digit1') act(state, 'aim', 'heavy');
    else if (code === 'Digit2') act(state, 'guard');
    else if (code === 'Digit3') act(state, 'aim', 'shove');
    else if (code === 'Digit4') act(state, 'aim', 'throw');
    else if (code === 'KeyR') act(state, 'ration');
    else if (code === 'KeyB') act(state, 'bell');
    else if (code === 'KeyC') act(state, 'clue');
    else if (code === 'Period') act(state, 'wait');
    else return;
    hooks.redraw();
  });

  document.querySelectorAll('#buttons button').forEach((button) => {
    button.addEventListener('click', () => {
      const state = getState();
      if (state.screen !== 'play') { if (state.screen === 'title') hooks.start(); return; }
      const which = button.dataset.act;
      if (which === 'heavy' || which === 'shove' || which === 'throw') act(state, 'aim', which);
      else act(state, which);
      hooks.redraw();
    });
  });
}
