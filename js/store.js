// Everything the app remembers, kept on this device.
const KEY = 'piano-keys';
const fresh = () => ({
  done: {},        // lesson id -> times finished
  score: {},       // pc -> right first try in a row (0 = needs practice)
  run: null,       // lesson in progress: { id, at, steps, right, missed }
  listen: false,   // listen to the real piano in lessons
  mic: null,       // from the setup: { gate, tune }
  names: true,     // key names on the Play keyboard
  play: 'listen',  // Play tab: 'listen' or 'screen'
});
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* start fresh */ }
export const S = { ...fresh(), ...saved };
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } };
export const resetProgress = () => { Object.assign(S, { done: {}, score: {}, run: null }); save(); };
