// The lesson (and practice) screens: see the keys, tap the key, and the result.
import { h, keyboard, place, spoken, SHARP, FLAT, isBlack, bothNames } from './keys.js';
import { LESSONS, addGuess, check, join, listNames, makeSteps, mastered, practiceSteps } from './lessons.js';
import { noteOn, noteOff, mic, micProblem, stayAwake } from './audio.js';
import { staff, onLine } from './staff.js';
import { heat, scale, star } from './piano.js';
import { S, save } from './store.js';
import { go, show, toggle } from './app.js';

export function startLesson(id) {
  if (S.run?.id !== id) {
    const practice = id === 'practice';
    const keys = practice ? Object.keys(S.last).map(Number) : LESSONS.find((l) => l.id === id).pcs;
    S.run = { id, at: 0, steps: practice ? practiceSteps(S.last) : makeSteps(id, S.last), keys, right: 0, missed: [] };
    save();
  }
  stayAwake(true);
  if (S.run.at >= S.run.steps.length) finish(S.run); // closed right after the last answer
  else showStep();
}

function showStep() {
  const run = S.run, at = run.at, step = run.steps[at], teach = step.k === 'teach';
  let state = 'ask', first = true, timer = 0, problem = '', lines = null;
  const piano = keyboard({ only: run.keys, down: (m) => { noteOn(m); answer(m); }, up: noteOff });
  const body = h('div.body'), foot = h('div.foot', { 'aria-live': 'polite' }), listenBox = h('div');
  const key = 60 + step.pc;
  const draw = (notes, names) => { const el = staff(notes, names); lines?.replaceWith(el); lines = el; };
  // black keys are written both ways when they are shown for the first time
  const teachNotes = (lit) => step.pcs.flatMap((p) => (isBlack(p) ? [SHARP[p], FLAT[p]] : [SHARP[p]]).map((n) => [n, p === lit ? 'gold' : null]));

  // saved at once, so closing the app does not ask (and count) the same question again
  const answered = () => { run.at = at + 1; save(); };
  const next = () => { clearTimeout(timer); if (run.at >= run.steps.length) finish(run); else showStep(); };

  // a key was pressed on the screen, or heard from the piano
  function answer(midi) {
    if (state === 'done') return;
    const pc = midi % 12, shown = 60 + pc;
    if (teach) { // just exploring
      if (step.pcs.includes(pc)) draw(teachNotes(pc));
      return;
    }
    if (check(step, midi)) {
      state = 'done';
      const before = S.last[pc];
      S.last[pc] = addGuess(before, first);
      if (first) run.right++;
      else if (!run.missed.includes(pc)) run.missed.push(pc);
      answered();
      const won = mastered(S.last[pc]) && !mastered(before);
      piano.light({ [shown]: 'good' }, new Set([shown]));
      foot.className = 'foot say good';
      foot.replaceChildren(h('b', null, `Yes, that was ${step.name}`), won ? h('p.got', null, star(), `You have mastered ${step.name}`) : '');
      timer = setTimeout(next, won ? 2200 : first ? 900 : 1500);
      return;
    }
    first = false;
    state = 'retry';
    piano.light({ [key]: 'gold', [shown]: 'bad' }, new Set([shown, key]));
    const wrong = [step.name[1] === '♭' ? FLAT[pc] : SHARP[pc], 'bad'], right = [step.name, 'gold'];
    draw(pc < step.pc ? [wrong, right] : [right, wrong]);
    foot.className = 'foot say bad';
    foot.replaceChildren(h('b', null, `That was ${bothNames(pc)}`), h('p', null, `${place(step.pc, step.name)}.`),
      h('p', null, h('b', null, `${S.listen && mic.on ? 'Play' : 'Tap'} ${step.name} to go on.`)));
  }

  function drawListen() {
    listenBox.replaceChildren(problem ? h('p.warn', { role: 'alert' }, problem) : '', toggle('Listening', S.listen, async (on) => { S.listen = on; save(); await listenNow(); }));
    if (!teach) body.firstChild.textContent = S.listen ? 'Play this key' : 'Tap this key';
  }
  async function listenNow() {
    problem = '';
    if (!S.listen) mic.stop();
    else {
      try { await mic.use((e) => { if (e.note) answer(e.note.midi); }); } catch (e) { problem = micProblem(e); S.listen = false; save(); }
    }
    drawListen();
  }

  if (teach) {
    const names = step.pcs.map((p) => SHARP[p]), lit = step.pcs.map((p) => 60 + p);
    const tips = isBlack(step.pcs[0])
      ? [`They are also called ${join(step.pcs.map((p) => FLAT[p]))}.`, 'Each key can be written two ways. ♯ means one key up, ♭ means one key down.']
      : [step.where || `${step.pcs.map((p) => place(p)).join('. ')}.`, `${names.map((n) => `${n} ${onLine(n)}`).join('. ')}.`];
    draw(teachNotes());
    body.append(h('h2', null, `These are ${join(names)}`), h('p.soft', null, tips[0]), lines, h('p.soft', null, tips[1]), listenBox);
    piano.light(Object.fromEntries(lit.map((m) => [m, 'gold'])), new Set(lit));
    foot.append(h('button.btn', { onclick: () => { answered(); next(); } }, 'I am ready'));
  } else {
    draw([[step.name]], false);
    body.classList.add('ask');
    body.append(h('h2', null, 'Tap this key'), h('div.big.huge', { 'aria-label': spoken(step.name) }, step.name), lines, listenBox);
    foot.append(h('button.btn.line', { onclick: (e) => { first = false; e.currentTarget.replaceWith(h('p.hint', null, `${place(step.pc, step.name)}.`)); } }, 'Show me a hint'));
  }
  drawListen();
  show(h('div.lesson', null,
    h('div.bar', null,
      h('button.x', { 'aria-label': 'Close lesson', onclick: () => go('home') }, '×'),
      h('span.p', null, h('i', { style: `width:${(at / run.steps.length) * 100}%` })),
      h('small', null, `${at + 1} of ${run.steps.length}`)),
    body, piano, foot), { keepMic: S.listen, leave: () => clearTimeout(timer), resume: listenNow });
  listenNow();
}

function finish(run) {
  const lesson = LESSONS.find((l) => l.id === run.id), tries = run.steps.filter((s) => s.k === 'find').length;
  if (lesson) S.done[run.id] = (S.done[run.id] || 0) + 1;
  S.run = null;
  save();
  const well = run.right >= tries * 0.75;
  const next = lesson && LESSONS[LESSONS.indexOf(lesson) + 1];
  const what = lesson && (lesson.what || join(lesson.pcs.map((p) => SHARP[p])));
  show(h('div.lesson', null,
    h('div.body.result', null,
      h('h2', null, !lesson ? 'Practice done' : well ? `You know ${what}` : `A good start on ${what}`),
      h('p', null, `${run.right} of ${tries} right on the first try.`),
      run.missed.length ? h('p.soft', null, `${listNames(run.missed)} gave you trouble, so you will see more of ${run.missed.length > 1 ? 'them' : 'it'}.`) : null),
    scale(), heat(),
    h('div.foot', null,
      !well || !next ? h('button.btn', { onclick: () => startLesson(run.id) }, lesson ? 'Do it again' : 'Practice more') : h('button.btn', { onclick: () => startLesson(next.id) }, `Next: ${next.title}`),
      h('button.btn.line', { onclick: () => go('home') }, 'Back to lessons'))));
}
