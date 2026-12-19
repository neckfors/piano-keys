// The lesson (and practice) screens: teach, find, name, and the result.
import { h, keyboard, place, spoken, SHARP, bothNames } from './keys.js';
import { LESSONS, KNOWN, check, listNames, makeSteps, practiceSteps } from './lessons.js';
import { noteOn, noteOff, mic, micProblem, stayAwake } from './audio.js';
import { S, save } from './store.js';
import { go, show, toggle, scoreBoard } from './app.js';

export function startLesson(id) {
  const old = id === 'practice' && S.run?.steps.some((s) => s.k === 'name'); // saved before practice was tap only
  if (S.run?.id !== id || old) {
    const steps = id === 'practice' ? practiceSteps(S.score) : makeSteps(id, S.score);
    S.run = { id, at: 0, steps, right: 0, missed: [] };
    save();
  }
  stayAwake(true);
  showStep();
}

const played = (step, title) => (S.listen ? title.replace(/^Tap /, 'Play ') : title);

function showStep() {
  const run = S.run, step = run.steps[run.at];
  const tries = run.steps.filter((s) => s.k !== 'teach').length;
  let state = 'ask', first = true, timer = 0, problem = '';
  const two = run.id === 'octaves';
  const piano = keyboard({ octaves: two ? 2 : 1, down: (m) => { noteOn(m); answer(m); }, up: noteOff });
  const body = h('div.body'), foot = h('div.foot', { 'aria-live': 'polite' });
  const key = step.midi ?? (step.k === 'name' ? step.lit[0] : step.ok.length === 1 ? 60 + step.ok[0] : null);

  const leave = () => { clearTimeout(timer); go('home'); };
  const next = () => {
    clearTimeout(timer);
    if (step.k !== 'teach') {
      if (first) run.right++;
      if (step.stat !== undefined) {
        S.score[step.stat] = first ? Math.min(3, (S.score[step.stat] ?? 0) + 1) : 0;
        if (!first && !run.missed.includes(step.stat)) run.missed.push(step.stat);
      }
    }
    run.at++;
    if (run.at >= run.steps.length) return finish(run, tries);
    save();
    showStep();
  };

  function good(text) {
    state = 'done';
    foot.className = 'foot say good';
    foot.replaceChildren(h('b', null, text));
    timer = setTimeout(next, first ? 900 : 1500);
  }
  const litNow = (extra = {}) => ({ ...Object.fromEntries(step.lit.map((m) => [m, 'gold'])), ...extra });

  // a key was pressed on the screen, or heard from the piano
  function answer(midi, heard) {
    if (state === 'done' || (step.k === 'name' && state === 'ask')) return;
    const result = check(step, midi), shown = heard && !step.midi ? 60 + (midi % 12) : midi;
    if (result === 'right') {
      piano.light({ [shown]: 'good' }, new Set([shown]));
      const n = step.answer || step.big;
      return good(step.k === 'teach' ? 'That is it' : step.stat === undefined ? 'Yes, that is right' : `Yes, that was ${step.answer || step.big}`);
    }
    if (step.k === 'teach') return; // just exploring
    first = false;
    state = 'retry';
    piano.light({ ...(key && { [key]: 'gold' }), ...(!key && Object.fromEntries(step.ok.map((p) => [60 + p, 'gold']))), [shown]: 'bad' }, new Set(step.stat === undefined ? [] : [shown, key]));
    wrong(result === 'octave' ? `Right name, but the ${step.which === 'higher' ? 'lower' : 'higher'} one` : step.stat === undefined ? 'Not that one' : `That was ${bothNames(midi % 12)}`);
  }
  function wrong(title) {
    const what = step.stat === undefined ? 'a lit key' : step.answer || step.big;
    foot.className = 'foot say bad';
    foot.replaceChildren(h('b', null, title), h('p', null, `${step.hint}.`), h('p', null, h('b', null, `${S.listen && mic.on ? 'Play' : 'Tap'} ${what} to go on.`)));
  }
  // an answer button in "name the key"
  function choose(label, btn) {
    if (state !== 'ask') return;
    if (label === step.answer) {
      btn.classList.add('good');
      piano.light({ [key]: 'good' });
      return good(`Yes, that is ${label}`);
    }
    first = false;
    state = 'retry';
    piano.light(litNow());
    wrong(`Not ${label}. This is ${step.answer}`);
  }

  function drawBody() {
    const title = step.title || (step.which ? `Tap the ${step.which} ${step.big}` : 'Tap this key');
    const listen = step.k === 'name' ? null : toggle('Listening', S.listen, async (on) => { S.listen = on; save(); await listenNow(); });
    body.replaceChildren(...[
      step.k === 'teach' && h('div.big', { 'aria-hidden': 'true' }, step.big),
      h('h2', null, played(step, title)),
      step.k === 'find' && step.big && h('div.big.huge', { 'aria-label': spoken(step.big) }, step.big),
      step.text && h('p.soft', null, step.text),
      problem && h('p.warn', { role: 'alert' }, problem),
      listen,
    ].filter(Boolean));
    body.classList.toggle('ask', step.k !== 'teach');
  }
  function drawFoot() {
    foot.className = 'foot';
    if (step.k === 'teach') foot.replaceChildren(h('button.btn', { onclick: next }, 'Next'));
    else if (step.k === 'name') foot.replaceChildren(h('div.choices', null, step.choices.map((c) => h('button.btn', { 'aria-label': spoken(c), onclick: (e) => choose(c, e.currentTarget) }, c))));
    else {
      foot.replaceChildren(h('button.btn.line', {
        onclick: (e) => { first = false; e.currentTarget.replaceWith(h('p.hint', null, `${step.hint}.`)); },
      }, 'Show me a hint'));
    }
  }
  async function listenNow() {
    problem = '';
    if (!S.listen) mic.stop();
    else {
      try { await mic.use((e) => { if (e.note) answer(e.note.midi, true); }); } catch (e) { problem = micProblem(e); S.listen = false; save(); }
    }
    drawBody();
  }

  drawBody();
  drawFoot();
  piano.light(litNow(), step.k === 'teach' && run.id !== 'pattern' ? new Set(step.lit) : undefined);
  show(h('div.lesson', null,
    h('div.bar', null,
      h('button.x', { 'aria-label': 'Close lesson', onclick: leave }, '×'),
      h('span.p', null, h('i', { style: `width:${(run.at / run.steps.length) * 100}%` })),
      h('small', null, `${run.at + 1} of ${run.steps.length}`)),
    body, piano, foot), { keepMic: S.listen, leave: () => clearTimeout(timer), resume: listenNow });
  listenNow();
}

function finish(run, tries) {
  const lesson = LESSONS.find((l) => l.id === run.id);
  if (lesson) S.done[run.id] = (S.done[run.id] || 0) + 1;
  S.run = null;
  save();
  const well = run.right >= tries * 0.75;
  const next = lesson && LESSONS[LESSONS.indexOf(lesson) + 1];
  const what = !lesson ? 'Practice' : lesson.id === 'pattern' ? 'the black key pattern' : lesson.id === 'octaves' ? 'your octaves' : lesson.id === 'black' ? 'the black keys' : lesson.id === 'white' ? 'all the white keys' : listNames(lesson.pcs);
  const title = !lesson ? 'Practice done' : well ? `You know ${what}` : `A good start on ${what}`;
  const again = () => startLesson(run.id);
  show(h('div.lesson', null,
    h('div.body.result', null,
      h('h2', null, title),
      h('p', null, `${run.right} of ${tries} right on the first try.`),
      run.missed.length ? h('p.soft', null, `${listNames(run.missed)} gave you trouble, so you will see more of ${run.missed.length > 1 ? 'them' : 'it'}.`) : null),
    Object.keys(S.score).length ? scoreBoard() : null,
    h('div.foot', null,
      !well || !next ? h('button.btn', { onclick: again }, lesson ? 'Do it again' : 'Practice more') : h('button.btn', { onclick: () => startLesson(next.id) }, `Next: ${next.title}`),
      h('button.btn.line', { onclick: () => go('home') }, 'Back to lessons'))));
}
