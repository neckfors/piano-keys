// The lessons and how their steps are made. No browser APIs, so it can be tested in Node.
// A step: { k: 'teach'|'find'|'name', ok: [pc], midi?: exact key, title, big?, text?, lit: [midi], choices?, hint, stat?: pc }
import { SHARP, FLAT, WHITE, BLACK, isBlack, place, bothNames } from './keys.js';

export const LESSONS = [
  { id: 'pattern', title: 'Twos and threes', sub: 'The black key pattern', mini: BLACK, pcs: [] },
  { id: 'cde', title: 'C, D, E', sub: 'Around the two black keys', mini: [0, 2, 4], pcs: [0, 2, 4] },
  { id: 'fgab', title: 'F, G, A, B', sub: 'Around the three black keys', mini: [5, 7, 9, 11], pcs: [5, 7, 9, 11] },
  { id: 'white', title: 'All white keys', sub: 'Mixed together', mini: WHITE, pcs: WHITE },
  { id: 'octaves', title: 'Octaves', sub: 'The same key, higher up', mini: [0, 12], octaves: 2, pcs: WHITE },
  { id: 'black', title: 'Sharps and flats', sub: 'Names of the black keys', mini: BLACK, pcs: BLACK },
];
export const KNOWN = 2; // right first try this many times in a row = you know it
const STEPS = 12;

const rnd = (n) => Math.floor(Math.random() * n);
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const nameOf = (pc) => (isBlack(pc) && rnd(2) ? FLAT[pc] : SHARP[pc]);

const teach = (pc) => {
  const both = isBlack(pc);
  return {
    k: 'teach', ok: [pc], lit: [60 + pc], big: both ? `${SHARP[pc]} ${FLAT[pc]}` : SHARP[pc], title: place(pc),
    text: both ? `It is also just left of ${SHARP[pc + 1]}, so it has a second name: ${FLAT[pc]}.` : 'Find the black keys first, then step to this one.',
  };
};
const find = (pc) => {
  const name = nameOf(pc);
  return { k: 'find', ok: [pc], stat: pc, big: name, lit: [], hint: place(pc, name) };
};
const name = (pc) => {
  const label = nameOf(pc);
  const same = isBlack(pc) ? BLACK : WHITE;
  const spell = label.includes('♭') ? FLAT : SHARP;
  const others = shuffle(same.filter((x) => x !== pc)).slice(0, 3);
  const choices = [pc, ...others].sort((a, b) => a - b).map((x) => spell[x]);
  return { k: 'name', ok: [pc], stat: pc, title: 'Which key is lit?', answer: label, lit: [60 + pc], choices, hint: place(pc, label) };
};
const group = (title, ok, hint) => ({ k: 'find', ok, title, lit: [], hint });
const octave = (pc, high) => ({
  k: 'find', ok: [pc], midi: 60 + pc + (high ? 12 : 0), stat: pc, big: SHARP[pc], which: high ? 'higher' : 'lower', lit: [],
  hint: `${place(pc)}. Use the ${high ? 'right' : 'left'} half of this keyboard`,
});

// n exercises over pcs, never the same key twice in a row, keys that need work more often
function drill(pcs, n, score, avoid, tapOnly) {
  const out = [];
  let bag = [], last = avoid;
  for (let i = 0; i < n; i++) {
    if (!bag.length) bag = shuffle([...pcs, ...pcs.filter((p) => score[p] !== undefined && score[p] < KNOWN)]);
    let at = bag.findIndex((p) => p !== last);
    if (at < 0) { bag.push(...shuffle(pcs)); at = Math.max(0, bag.findIndex((p) => p !== last)); }
    last = bag.splice(at, 1)[0];
    out.push(!tapOnly && (i + rnd(2)) % 3 === 2 ? name(last) : find(last));
  }
  return out;
}

const weakOutside = (pcs, score) => Object.keys(score).map(Number).filter((p) => score[p] < KNOWN && !pcs.includes(p));

export function makeSteps(id, score = {}) {
  if (id === 'pattern') {
    const two = [1, 3], three = [6, 8, 10], T = 'Black keys come in a group of two, then a group of three';
    return [
      { k: 'teach', ok: two, lit: [61, 63], big: '2', title: 'The black keys come in groups. This is the group of two', text: 'The pattern repeats along the whole piano.' },
      group('Tap any key in the group of two', two, T),
      { k: 'teach', ok: three, lit: [66, 68, 70], big: '3', title: 'This is the group of three', text: 'It comes right after the group of two.' },
      group('Tap any key in the group of three', three, T),
      ...shuffle([
        group('Tap the left key in the group of two', [1], T), group('Tap the right key in the group of two', [3], T),
        group('Tap the left key in the group of three', [6], T), group('Tap the middle key in the group of three', [8], T),
        group('Tap the right key in the group of three', [10], T), group('Tap a white key between the two black keys', [2], 'Only one white key is between the two'),
        group('Tap the white key just left of the group of two', [0], T), group('Tap the white key just left of the group of three', [5], T),
      ]),
    ];
  }
  if (id === 'octaves') {
    const out = [
      { k: 'teach', ok: [0], lit: [60, 72], big: 'C', title: 'The pattern starts over, and so do the names', text: 'Both lit keys are C. The right one sounds higher. Play either.' },
      { k: 'teach', ok: [7], lit: [67, 79], big: 'G', title: 'From one G to the next is called an octave', text: 'Every key has a twin with the same name in the next octave. Play either G.' },
    ];
    for (const pc of shuffle([...WHITE, ...shuffle(WHITE).slice(0, 3)])) out.push(octave(pc, rnd(2) === 1));
    return out;
  }
  const { pcs } = LESSONS.find((l) => l.id === id);
  const out = [];
  if (id !== 'white') for (const pc of pcs) { out.push(teach(pc)); out.push(id === 'black' && out.length > 8 ? name(pc) : find(pc)); }
  const last = pcs[pcs.length - 1];
  return out.concat(drill([...pcs, ...weakOutside(pcs, score).slice(0, 2)], STEPS - out.length, score, out.length ? last : undefined));
}

// practice only names a key to tap or play, never answer buttons
export const practiceSteps = (score) => drill(Object.keys(score).map(Number), 10, score, undefined, true);

// Is this key right for the step? 'octave' = right name, wrong octave
export function check(step, midi) {
  if (!step.ok.includes(midi % 12)) return 'wrong';
  return step.midi && step.midi !== midi ? 'octave' : 'right';
}

export const listNames = (pcs) => {
  const n = pcs.map((p) => bothNames(p));
  return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
};
