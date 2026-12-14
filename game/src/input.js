// input.js - keyboard turns only. Maps keys to engine actions; R retries the
// same seed, N rolls a new seed with a new quest.

const KEYS = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
  ArrowRight: 'east', KeyD: 'east',
  KeyG: 'guard', KeyF: 'shove', KeyQ: 'ration', Space: 'wait',
  Digit1: 'swap0', Digit2: 'swap1', Digit3: 'swap2', Escape: 'leave',
};

export function bindInput(onAction, onRestart, onNewSeed) {
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyR') { onRestart(); return; }
    if (event.code === 'KeyN') { onNewSeed(); return; }
    const action = KEYS[event.code];
    if (!action) return;
    event.preventDefault();
    onAction(action);
  });
}
