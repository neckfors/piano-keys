// Piano sound out, and the microphone in.
import { detect, Tracker, BLOCK } from './pitch.js';
import { S } from './store.js';

let ctx = null;
export function context() {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state !== 'running') ctx.resume();
  return ctx;
}

// ---- sound out: recorded piano (Salamander Grand, CC BY 3.0), one recording per three keys
const FILES = { 57: 'A3', 60: 'C4', 63: 'Ds4', 66: 'Fs4', 69: 'A4', 72: 'C5', 75: 'Ds5', 78: 'Fs5', 81: 'A5', 84: 'C6' };
const buffers = new Map(), ringing = new Map();
let loading = null;

export function loadSounds() {
  const c = context();
  loading ||= Promise.all(Object.entries(FILES).map(async ([midi, f]) => {
    const res = await fetch(`samples/${f}.mp3`);
    buffers.set(+midi, await c.decodeAudioData(await res.arrayBuffer()));
  })).catch(() => { loading = null; });
  return loading;
}

export async function noteOn(midi) {
  if (mic.on) return; // never sound while listening: the app would hear itself
  const c = context();
  const mark = {};
  noteOff(midi);
  ringing.set(midi, mark);
  await loadSounds();
  const root = Math.max(57, Math.min(84, 57 + Math.round((midi - 57) / 3) * 3)), buffer = buffers.get(root);
  if (!buffer || mic.on) return;
  const src = c.createBufferSource(), gain = c.createGain();
  src.buffer = buffer;
  src.playbackRate.value = 2 ** ((midi - root) / 12);
  gain.gain.value = 0.9;
  src.connect(gain).connect(c.destination);
  src.start();
  mark.stop = (after) => { gain.gain.setTargetAtTime(0, c.currentTime + after, 0.12); src.stop(c.currentTime + after + 1); };
  if (mark.off) mark.stop(0.35);
}
export function noteOff(midi) {
  const mark = ringing.get(midi);
  if (!mark) return;
  ringing.delete(midi);
  mark.off = true;
  mark.stop?.(0.35); // short taps still ring a little
}

// ---- microphone in
// mic.use(handler) starts listening; handler gets { note } for each key played, and { level } many times a second.
export const mic = {
  on: false,
  handler: null,
  async use(handler) {
    mic.handler = handler;
    if (mic.on) { tracker = newTracker(); return; }
    const turn = ++session;
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no microphone'), { name: 'NotSupportedError' });
    const c = context();
    // phone "voice call" processing would distort the piano, so ask for the raw sound
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    if (turn !== session) { s.getTracks().forEach((t) => t.stop()); return; } // switched off while asking
    for (const m of [...ringing.keys()]) noteOff(m);
    stream = s;
    source = c.createMediaStreamSource(s);
    const analyser = c.createAnalyser();
    analyser.fftSize = BLOCK;
    source.connect(analyser);
    tracker = newTracker();
    mic.on = true;
    const buf = new Float32Array(BLOCK);
    timer = setInterval(() => {
      analyser.getFloatTimeDomainData(buf);
      const found = detect(buf, c.sampleRate);
      const note = tracker.push(found);
      mic.handler?.({ level: found.rms });
      if (note) mic.handler?.({ note });
    }, 25);
  },
  stop() {
    session++;
    mic.handler = null;
    mic.on = false;
    clearInterval(timer);
    source?.disconnect();
    stream?.getTracks().forEach((t) => t.stop());
    stream = source = null;
  },
};
let session = 0, stream = null, source = null, timer = 0, tracker = null;
const newTracker = () => new Tracker({ gate: S.mic?.gate, tune: S.mic?.tune });

export const micProblem = (e) => (e?.name === 'NotAllowedError'
  ? 'The microphone is blocked. Allow it for this site in the browser settings, then try again.'
  : e?.name === 'NotFoundError' ? 'No microphone was found on this device.' : 'The microphone could not be started.');

// keep the screen on while your hands are on the piano
let lock = null, wantLock = false;
export async function stayAwake(yes) {
  wantLock = yes;
  if (!yes) { lock?.release(); lock = null; return; }
  if (lock && !lock.released) return;
  try { lock = await navigator.wakeLock?.request('screen'); if (!wantLock) stayAwake(false); } catch { /* battery saver: fine */ }
}
export const wantsAwake = () => wantLock;
