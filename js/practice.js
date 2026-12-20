// The Practice tab: choose keys, then find them one by one while a timer runs down, until you stop.
import { h, keyboard, spoken, bothNames, SHARP, WHITE, BLACK, isBlack } from './keys.js';
import { addGuess, nextKey } from './lessons.js';
import { noteOn, noteOff, mic, micProblem, stayAwake } from './audio.js';
import { midi } from './midi.js';
import { staff } from './staff.js';
import { S, save } from './store.js';
import { letterSwitch, listenSwitch, show, tabs } from './app.js';

const LEAST = 1, MOST = 20; // seconds for each key
const FLASH = 350, LOOK = 2000; // how long the right key stays green, and how long a missed key is shown (ms)
const ALL = [...Array(12).keys()];

const chosen = () => {
  const learned = Object.keys(S.last).map(Number);
  return S.keys || (learned.length ? learned : [0, 2]).sort((a, b) => a - b);
};
const same = (a, b) => a.length === b.length && a.every((p) => b.includes(p));

// − 5 s +
function pace(changed) {
  const b = h('b'), less = h('button.rnd', { 'aria-label': 'Less time', onclick: () => by(-1) }, '−'), more = h('button.rnd', { 'aria-label': 'More time', onclick: () => by(1) }, '+');
  const draw = () => { b.textContent = `${S.secs} s`; less.disabled = S.secs <= LEAST; more.disabled = S.secs >= MOST; };
  const by = (n) => { const old = S.secs; S.secs = Math.min(MOST, Math.max(LEAST, old + n)); save(); draw(); changed?.(S.secs / old); };
  draw();
  return h('div.pace', null, less, h('div', { 'aria-live': 'polite' }, b, h('small', null, 'for each key')), more);
}

export function practiceScreen() {
  let keys = chosen();
  const quick = [['White', WHITE], ['Black', BLACK], ['All', ALL]].map(([name, pcs]) =>
    [pcs, h('button', { onclick: () => choose(pcs) }, name)]);
  const text = h('p', { 'aria-live': 'polite' }), start = h('button.btn', { onclick: () => run(keys) }, 'Start practice');
  const piano = keyboard({ up: noteOff, down: (m) => { noteOn(m); const p = m % 12; choose(keys.includes(p) ? keys.filter((k) => k !== p) : [...keys, p]); } });

  function choose(pcs) {
    keys = [...pcs].sort((a, b) => a - b);
    S.keys = keys;
    save();
    draw();
  }
  function draw() {
    const what = [[WHITE, 'all the white keys'], [BLACK, 'all the black keys'], [ALL, 'all the keys']].find(([pcs]) => same(pcs, keys))?.[1];
    text.textContent = !keys.length ? 'No keys chosen.' : `${keys.length} ${keys.length > 1 ? 'keys' : 'key'} chosen: ${what || keys.map((p) => SHARP[p]).join(', ')}`;
    start.disabled = !keys.length;
    for (const [pcs, b] of quick) b.setAttribute('aria-pressed', String(same(pcs, keys)));
    piano.light(Object.fromEntries(keys.map((p) => [60 + p, 'gold'])), new Set(piano.keys.keys()));
    for (const [m, k] of piano.keys) { k.setAttribute('aria-label', spoken(bothNames(m % 12))); k.setAttribute('aria-pressed', String(keys.includes(m % 12))); }
  }
  draw();
  show(h('div.lesson.pick', null,
    h('div.body', null, h('h2', null, 'Practice'), text, h('p.soft', null, 'Tap a key to add it or take it away.'), h('div.chips', null, quick.map(([, b]) => b)), letterSwitch()),
    piano, pace(), h('div.foot', null, start), tabs('practice')));
}

function run(pcs) {
  const asked = [], count = {}; // count: pc -> { n, miss }
  let right = 0, spent = 0, step = null;
  stayAwake(true);
  play();

  function play() {
    let open = false, left = 0, before = 0, clock = 0, later = 0, gone = false;
    const score = h('b.cnt', { 'aria-live': 'polite' }), fill = h('i'), secs = h('b'), timer = h('div.timer', { 'aria-hidden': 'true' }, h('div.tb', null, fill), secs);
    const body = h('div.body.ask'), piano = keyboard({ down: (m) => { noteOn(m); answer(m % 12); }, up: noteOff });
    const total = () => S.secs * 1000;
    const bar = () => { fill.style.width = `${(left / total()) * 100}%`; secs.textContent = Math.ceil(left / 1000); };
    const tally = () => { score.textContent = `${right} of ${asked.length - (open ? 1 : 0)} right`; };

    function ask() {
      if (!step) { step = nextKey(pcs, S.last, asked.map((s) => s.pc)); asked.push(step); }
      open = true;
      left = total();
      before = performance.now();
      timer.className = 'timer';
      piano.light();
      body.classList.toggle('noletter', !S.letters);
      body.replaceChildren(S.letters && h('div.big.huge', { 'aria-live': 'assertive', 'aria-label': spoken(step.name) }, step.name) || '', staff([[step.name]], false));
      bar();
      tally();
    }
    function tick() {
      if (!open) return;
      const t = performance.now();
      left = Math.max(0, left - (t - before));
      before = t;
      bar();
      if (!left) answer(null);
    }
    // pc = null: the time is up
    function answer(pc) {
      if (!open) return;
      open = false;
      const { pc: want } = step, ok = pc === want, c = count[want] ||= { n: 0, miss: 0 };
      step = null;
      S.last[want] = addGuess(S.last[want], ok);
      save();
      c.n++;
      if (ok) { right++; spent += total() - left; } else c.miss++;
      timer.classList.add(ok ? 'ok' : 'no');
      const lit = { [60 + want]: ok ? 'good' : 'gold' };
      if (!ok && pc !== null) lit[60 + pc] = 'bad';
      piano.light(lit, new Set(Object.keys(lit).map(Number)));
      tally();
      later = setTimeout(ask, ok ? FLASH : LOOK);
    }

    const leave = () => { gone = true; open = false; clearInterval(clock); clearTimeout(later); };
    show(h('div.lesson', null,
      h('div', null, h('div.bar', null, h('button.x', { 'aria-label': 'Finish', onclick: finish }, '×'), score, h('button.pz', { onclick: () => pause() }, 'Pause')), timer),
      body, piano, pace((share) => { left *= share; bar(); })), { keepMic: S.listen, leave, hide: () => pause(),
      key: (m) => answer(m % 12), input: () => (midi.on ? mic.stop() : pause()) });

    // the timer starts when the microphone is ready
    const begin = () => { if (!gone) { ask(); clock = setInterval(tick, 50); } };
    if (!S.listen || midi.on) begin();
    else {
      mic.use((e) => { if (e.note) answer(e.note.midi % 12); }).then(() => (gone ? document.hidden && mic.stop() : begin()), (e) => {
        S.listen = false;
        save();
        if (!gone) pause(micProblem(e));
      });
    }
  }

  // the key is hidden, so a pause gives no extra time to think
  function pause(problem) {
    show(h('div.lesson', null,
      h('div.body.ask', null, h('h2', null, 'Paused'), problem && h('p.warn', { role: 'alert' }, problem), listenSwitch('Listen to my piano', (on) => { S.listen = on; save(); }), letterSwitch()),
      pace(),
      h('div.foot', null, h('button.btn', { onclick: play }, 'Go on'), h('button.btn.line', { onclick: finish }, 'Finish'))), { input: () => pause() });
  }

  function finish() {
    const done = Object.values(count).reduce((n, c) => n + c.n, 0);
    stayAwake(false);
    if (!done) return practiceScreen();
    const missed = Object.keys(count).map(Number).filter((p) => count[p].miss).sort((a, b) => count[b].miss - count[a].miss || a - b);
    const mean = Math.max(0.1, spent / 1000 / right).toFixed(1).replace('.0', '');
    show(h('div.lesson', null,
      h('div.body.result', null, h('h2', null, `${right} of ${done} right`),
        right > 0 && h('p', null, `About ${mean} ${mean === '1' ? 'second' : 'seconds'} for each right key.`),
        missed.length > 0 && h('ul.hard.missed', null, missed.map((p) => h('li', null, h('b', null, isBlack(p) ? bothNames(p).replace(' or ', ' / ') : SHARP[p]), h('span', null, `Missed ${count[p].miss} of ${count[p].n}`))))),
      h('div.foot', null, h('button.btn', { onclick: () => run(pcs) }, 'Practice more'), h('button.btn.line', { onclick: practiceScreen }, 'Choose other keys')),
      tabs('practice')));
  }
}
