// The lessons, how their steps are made, and how well each key is known. No browser APIs, so it can be tested in Node.
// A step: { k: 'teach', pcs } shows keys; { k: 'find', pc, name } asks for one.
import { SHARP, FLAT, WHITE, BLACK, isBlack, bothNames } from './keys.js';

export const LESSONS = [
  { id: 'w-cd', title: 'C and D', sub: 'The first two white keys', pcs: [0, 2], teach: true },
  { id: 'w-ef', title: 'E and F', sub: 'Two more white keys', pcs: [4, 5], teach: true },
  { id: 'w-cdef', title: 'C, D, E, F', sub: 'All four together', pcs: [0, 2, 4, 5] },
  { id: 'w-gab', title: 'G, A, B', sub: 'The last three white keys', pcs: [7, 9, 11], teach: true, where: 'They come right after F, around the three black keys.' },
  { id: 'w-all', title: 'All white keys', sub: 'All seven together', pcs: WHITE, what: 'all the white keys' },
  { id: 'b-two', title: 'Two black keys', sub: 'C♯ and D♯', pcs: [1, 3], teach: true },
  { id: 'b-three', title: 'Three black keys', sub: 'F♯, G♯ and A♯', pcs: [6, 8, 10], teach: true },
  { id: 'b-all', title: 'All black keys', sub: 'All five together', pcs: BLACK, what: 'all the black keys' },
  { id: 'all', title: 'All keys', sub: 'White and black together', pcs: [...Array(12).keys()], what: 'all the keys' },
];
const STEPS = 12;

// ---- how well a key is known: a string of the last 10 guesses, newest last, '1' = right on the first try
export const addGuess = (last = '', right) => (last + (right ? '1' : '0')).slice(-10);
export const rights = (last) => last.split('1').length - 1;
export const mastered = (last) => last === '1111111111';
const missShare = (last) => (last ? 1 - rights(last) / last.length : 0);
// keys with misses, hardest first
export const hardest = (all) => Object.keys(all).map(Number).filter((p) => missShare(all[p]) > 0)
  .sort((a, b) => missShare(all[b]) - missShare(all[a]) || a - b);

// ---- questions
const rnd = (n) => Math.floor(Math.random() * n);
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const find = (pc) => ({ k: 'find', pc, name: isBlack(pc) && rnd(2) ? FLAT[pc] : SHARP[pc] });

// With two or three keys the same one may come twice in a row (or you could guess it), otherwise never.
const free = (out, pcs) => (pc) => pcs.length < 2 || pc !== out.at(-1) || (pcs.length < 4 && pc !== out.at(-2));

// n questions where every key comes up, and hard keys more often
function lessonDrill(pcs, n, last) {
  const out = [], ok = free(out, pcs);
  const round = () => shuffle([...pcs, ...(pcs.length < 4 ? pcs : []), ...pcs.filter((p) => missShare(last[p]) > 0.2)]);
  let bag = shuffle(pcs);
  while (out.length < n) {
    if (!bag.some(ok)) bag.push(...round());
    out.push(bag.splice(bag.findIndex(ok), 1)[0]);
  }
  return out.map(find);
}

// n questions picked by chance, where a key you always miss is seven times as likely as one you know
function practiceDrill(pcs, n, last) {
  const out = [];
  while (out.length < n) {
    const now = pcs.filter(free(out, pcs)), weight = now.map((p) => 1 + 6 * missShare(last[p]));
    let at = Math.random() * weight.reduce((a, b) => a + b, 0), i = 0;
    while (i < now.length - 1 && (at -= weight[i]) > 0) i++;
    out.push(now[i]);
  }
  return out.map(find);
}

export function makeSteps(id, last = {}) {
  const { pcs, teach, where } = LESSONS.find((l) => l.id === id);
  return teach ? [{ k: 'teach', pcs, where }, ...lessonDrill(pcs, STEPS - 1, last)] : lessonDrill(pcs, STEPS, last);
}
export const practiceSteps = (last) => practiceDrill(Object.keys(last).map(Number), 10, last);

// any octave counts
export const check = (step, midi) => midi % 12 === step.pc;

export const join = (n) => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`);
export const listNames = (pcs) => join(pcs.map((p) => bothNames(p)));
