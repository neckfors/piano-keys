// Everything the app remembers, kept on this device.
const KEY = 'piano-keys';
const fresh = () => ({
  done: {},        // lesson id -> times finished
  last: {},        // pc -> last 10 guesses, newest last, '1' = right on the first try
  run: null,       // lesson in progress: { id, at, steps, keys, right, missed }
  listen: false,   // listen to the real piano in lessons
  keys: null,      // keys (pc) chosen for practice; null = the learned ones
  secs: 5,         // seconds for each key in practice
  letters: true,   // show the letter of the key to find; false = only the note on the lines
  midiSound: false, // the app sounds when a MIDI keyboard is played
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
if (saved.run?.id === 'practice') delete saved.run; // practice was once a lesson of ten questions
export const S = { ...fresh(), ...saved };
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } };
export const resetProgress = () => { Object.assign(S, { done: {}, last: {}, run: null }); save(); };
