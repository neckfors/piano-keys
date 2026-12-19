// The Play tab (freestyle: names any key you play on a real piano or a MIDI keyboard) and the microphone setup.
import { h, keyboard, SHARP, FLAT, isBlack, spoken } from './keys.js';
import { noteOn, noteOff, mic, micProblem, stayAwake, loadSounds } from './audio.js';
import { midi } from './midi.js';
import { S, save } from './store.js';
import { go, show, tabs, toggle } from './app.js';

const meter = () => {
  const bars = Array.from({ length: 12 }, () => h('i'));
  const el = h('div.level', { 'aria-hidden': 'true' }, bars);
  let held = 0;
  el.set = (rms) => {
    // 0.0005 (quiet room) .. 0.25 (loud) on a logarithmic scale
    const v = Math.max(0, Math.min(1, Math.log(rms / 0.0005) / Math.log(500)));
    held = Math.max(v, held - 0.02);
    bars.forEach((b, i) => b.classList.toggle('on', held * 12 > i + 0.2));
  };
  return el;
};

export function playScreen() {
  const pick = (how) => { S.play = how; save(); go('play'); };
  const seg = h('div.seg', { role: 'group', 'aria-label': 'How to play' },
    h('button', { 'aria-pressed': S.play === 'listen', onclick: () => pick('listen') }, 'Listen to piano'),
    h('button', { 'aria-pressed': S.play === 'screen', onclick: () => pick('screen') }, 'Play on screen'));
  if (S.play === 'screen') screenPiano(seg);
  else freestyle(seg);
}

function freestyle(seg) {
  const piano = keyboard({}), level = meter(), past = [];
  const tone = h('div.body.ask', { 'aria-live': 'polite' }), by = h('p.midi', null, 'MIDI keyboard connected'), row = h('div.past');
  const waiting = () => tone.replaceChildren(h('h2', null, 'Play a key on your piano'), h('p.soft', null, 'One key at a time. The app shows which tone it was.'));
  const note = ({ midi: m, cents, freq }) => {
    const pc = m % 12, off = Math.abs(cents);
    tone.replaceChildren(
      h('p.soft', null, 'You played'),
      h('div.big.huge', null, SHARP[pc]),
      isBlack(pc) ? h('p.also', null, h('b', null, spoken(SHARP[pc])), `, also called ${spoken(FLAT[pc])}`) : '',
      h('p.soft', null, `Octave ${Math.floor(m / 12) - 1}${!freq ? '' : `, ${freq < 100 ? freq.toFixed(1) : Math.round(freq)} Hz, ${off <= 10 ? 'in tune' : `${off} cents ${cents < 0 ? 'low' : 'high'}`}`}`));
    past.push(SHARP[pc]);
    if (past.length > 5) past.shift();
    row.replaceChildren(...past.map((n) => h('span', null, n)));
    piano.light({ [60 + pc]: 'gold' }, new Set([60 + pc]));
  };
  const start = async () => {
    waiting();
    level.hidden = midi.on;
    by.hidden = !midi.on;
    if (midi.on) { mic.stop(); stayAwake(true); return; }
    try {
      await mic.use((e) => { if (e.note) note(e.note); else level.set(e.level); });
      stayAwake(true);
    } catch (e) {
      tone.replaceChildren(h('p.warn', { role: 'alert' }, micProblem(e)), h('button.btn', { onclick: start }, 'Try again'));
    }
  };
  show(h('div.lesson', null, h('div.pad', null, seg), tone,
    h('div.pad', null, level, by, h('p.small', null, 'Last played'), row), piano, tabs('play')), { keepMic: true, resume: start, input: start, key: (m) => note({ midi: m }) });
  start();
}

function screenPiano(seg) {
  loadSounds();
  const piano = keyboard({ octaves: 2, down: noteOn, up: noteOff });
  const draw = () => piano.light({}, S.names ? 'white' : undefined);
  draw();
  show(h('div.lesson.free', null, h('div.pad', null, seg, toggle('Key names', S.names, (on) => { S.names = on; save(); draw(); })),
    h('div.body.turn', null, h('p.soft', null, 'Turn the phone on its side for bigger keys.')), piano, tabs('play')));
}

// ---- microphone setup: 1 quiet room, 2 and 3 play a key. Finds the noise level and how the piano is tuned.
const ASK = [
  null,
  { pc: 0, title: 'Play the lit key on your piano', text: 'It is the C nearest the middle. Put the phone on or beside the piano.' },
  { pc: 9, title: 'Now play this one', text: 'A, between the last two of the three black keys.' },
];

export function setupMic(then = 'home') {
  let quiet = [], tunes = [], old = S.mic;
  S.mic = null; // measure without earlier corrections
  const cancel = () => { S.mic = old; S.listen = false; save(); go(then); };
  step(0);

  function step(n) {
    const ask = ASK[n], level = meter(), piano = keyboard({}), told = h('p', { 'aria-live': 'polite' });
    if (ask) piano.light({ [60 + ask.pc]: 'gold' }, new Set([60 + ask.pc]));
    let settled = false;
    const main = n === 0
      ? [h('h2', null, 'First, a moment of quiet'), h('p.soft', null, 'The app uses the microphone to hear your piano. Tap Start, allow the microphone, and stay quiet for two seconds.')]
      : [h('h2', null, ask.title), h('p.soft', null, ask.text)];
    const button = n === 0 ? h('button.btn', { onclick: begin }, 'Start') : null;

    async function begin() {
      button.disabled = true;
      told.textContent = '';
      try {
        await mic.use((e) => { if (e.level !== undefined) { level.set(e.level); quiet.push(e.level); } });
      } catch (e) {
        button.disabled = false;
        button.textContent = 'Try again';
        told.textContent = micProblem(e);
        return;
      }
      quiet = [];
      told.textContent = 'Listening to the room...';
      setTimeout(() => {
        if (gone) return;
        quiet.sort((a, b) => a - b);
        const loud = quiet[Math.floor(quiet.length * 0.8)] || 0;
        S.mic = { gate: Math.min(0.02, Math.max(0.0015, loud * 3)), tune: 0 };
        step(1);
      }, 2000);
    }
    let gone = false;
    const listen = () => mic.use((e) => {
      if (e.level !== undefined) return level.set(e.level);
      if (settled) return;
      const off = ((e.note.raw - ask.pc + 6) % 12 + 12) % 12 - 6; // distance to the asked key, any octave
      if (Math.abs(off) > 0.7) { told.textContent = `I heard ${SHARP[e.note.midi % 12]}. Try the lit key.`; return; }
      settled = true;
      tunes.push(off);
      told.replaceChildren(h('b', null, 'I can hear you.'));
      piano.light({ [60 + ask.pc]: 'good' }, new Set([60 + ask.pc]));
      setTimeout(() => { if (!gone) { if (n === 1) step(2); else finish(); } }, 1000);
    });
    show(h('div.lesson', null,
      h('div.bar', null, h('button.x', { 'aria-label': 'Close setup', onclick: cancel }, '×'), h('span.p', null, h('i', { style: `width:${(n / 3) * 100}%` })), h('small', null, `${n + 1} of 3`)),
      h('div.body', null, main, level, told, h('p.small', null, 'The sound is checked on this device. Nothing is recorded or sent.')),
      piano,
      h('div.foot', null, button, h('button.btn.line', { onclick: cancel }, 'Use the screen instead'))), {
      keepMic: n > 0, leave: () => { gone = true; }, resume: () => (n ? listen() : setupMic(then)),
    });
    if (n) listen();
  }

  function finish() {
    const tune = (tunes[0] + tunes[1]) / 2;
    S.mic = { ...S.mic, tune: Math.max(-0.5, Math.min(0.5, tune)) };
    S.listen = true;
    save();
    const c = Math.round(S.mic.tune * 100);
    show(h('div.lesson', null,
      h('div.body.result', null, h('h2', null, 'Your piano is ready'),
        h('p', null, Math.abs(c) <= 10 ? 'It is in tune.' : `It is tuned ${Math.abs(c)} cents ${c < 0 ? 'low' : 'high'}. The app now adjusts for that.`),
        h('p.soft', null, 'Play one key at a time in the lessons. You can turn listening off whenever you like.')),
      h('div.foot', null, h('button.btn', { onclick: () => go(then) }, 'Done'), h('button.btn.line', { onclick: () => { S.play = 'listen'; save(); go('play'); } }, 'Try it in freestyle'))));
  }
}
