// Everything the app remembers, kept on this device.
const KEY = 'piano-keys';
const fresh = () => ({
  done: {},        // lesson id -> times finished
  last: {},        // pc -> last 10 guesses, newest last, '1' = right on the first try
  run: null,       // lesson in progress: { id, at, steps, keys, right, missed }
  listen: false,   // listen to the real piano in lessons
  mic: null,       // from the setup: { gate, tune }
  names: true,     // key names on the Play keyboard
  play: 'listen',  // Play tab: 'listen' or 'screen'
});
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* start fresh */ }
if (saved.score) { // versions before the nine lessons kept a count of 0 to 3 for each key
  saved.last = Object.fromEntries(Object.entries(saved.score).map(([pc, n]) => [pc, '1'.repeat(n) || '0']));
  for (const old of ['score', 'done', 'run']) delete saved[old];
}
export const S = { ...fresh(), ...saved };
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } };
export const resetProgress = () => { Object.assign(S, { done: {}, last: {}, run: null }); save(); };
