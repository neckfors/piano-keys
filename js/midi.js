// A MIDI keyboard plugged into the phone (or computer). Chrome and Edge can do this, iPhone browsers cannot.
import { noteOn, noteOff } from './audio.js';
import { S } from './store.js';

// midi bytes -> { midi, down }, or null when it is not a key
export function parse([status, key, force]) {
  const kind = status & 0xf0;
  if (kind !== 0x90 && kind !== 0x80) return null;
  return { midi: key, down: kind === 0x90 && force > 0 }; // many keyboards send "key down with no force" for key up
}

export const midi = {
  on: false, // a keyboard is connected
  can: typeof navigator !== 'undefined' && !!navigator.requestMIDIAccess,
  key: null, // called with the key number when a key goes down
  changed: null, // called when a keyboard comes or goes
  // Asks for permission the first time. After that, a keyboard that is plugged in connects by itself.
  async connect() {
    if (!access) {
      access = await navigator.requestMIDIAccess();
      access.onstatechange = look;
    }
    look();
  },
  // at start: only if permission was given before, so nobody gets a question out of the blue
  async resume() {
    if (!midi.can) return;
    const asked = await navigator.permissions.query({ name: 'midi' });
    if (asked.state === 'granted') await midi.connect();
  },
};
let access = null;

function look() {
  const inputs = [...access.inputs.values()].filter((i) => i.state === 'connected' && !/through|peripheral/i.test(i.name || '')); // those are not keyboards
  for (const i of inputs) i.onmidimessage = heard;
  if (inputs.length > 0 === midi.on) return;
  midi.on = inputs.length > 0;
  midi.changed?.();
}

function heard(e) {
  const k = parse(e.data);
  if (!k || document.hidden) return;
  if (!k.down) { noteOff(k.midi); return; }
  if (S.midiSound) noteOn(k.midi);
  midi.key?.(k.midi);
}

export const midiProblem = (e) => (['NotAllowedError', 'SecurityError'].includes(e?.name)
  ? 'MIDI is blocked. Allow it for this site in the browser settings, then try again.' : 'The MIDI keyboard could not be started.');
