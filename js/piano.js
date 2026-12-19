// The Piano tab: how well you know each key, from red to green, and where its note sits on the lines.
import { h, keyboard, place, bothNames, spoken, SHARP, FLAT, WHITE, isBlack } from './keys.js';
import { hardest, mastered, rights, join } from './lessons.js';
import { staff, onLine } from './staff.js';
import { noteOn, noteOff } from './audio.js';
import { S } from './store.js';
import { show, tabs } from './app.js';

const RED = [226, 85, 90], YELLOW = [255, 200, 70], GREEN = [62, 178, 120], WHITISH = [251, 252, 253];
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
// paler the fewer guesses there are
function colour(last) {
  const t = rights(last) / last.length;
  const c = t < 0.5 ? mix(RED, YELLOW, t * 2) : mix(YELLOW, GREEN, t * 2 - 1);
  return `rgb(${mix(WHITISH, c, 0.35 + 0.065 * last.length).join(',')})`;
}
export const star = () => h('span.star', { 'aria-hidden': 'true' }, '★');
const slash = (pc) => (isBlack(pc) ? `${SHARP[pc]} / ${FLAT[pc]}` : SHARP[pc]);

// The keyboard coloured by your last guesses. down: what to do when a key is tapped
export function heat(down) {
  const piano = keyboard({ down, up: down && noteOff });
  for (const [midi, k] of piano.keys) {
    const pc = midi % 12, last = S.last[pc];
    const about = !last ? 'not learned yet' : mastered(last) ? 'mastered' : `${rights(last)} of the last ${last.length} right`;
    k.setAttribute('aria-label', `${spoken(bothNames(pc))}, ${about}`);
    const mark = last && (mastered(last) ? star() : h('em', null, `${rights(last)}/${last.length}`));
    k.firstChild.replaceChildren(...[mark, isBlack(pc) ? `${SHARP[pc]}\n${FLAT[pc]}` : SHARP[pc]].filter(Boolean));
    if (last) { k.style.background = colour(last); k.classList.add('has'); }
  }
  return piano;
}
export const scale = () => h('div.scale', { 'aria-hidden': 'true' }, 'Hard for you', h('i'), 'You know it', star(), 'Mastered');

const dots = (last) => h('span.dots', { role: 'img', 'aria-label': `${rights(last)} of ${last.length} right` },
  [...last].map((c) => (c === '1' ? h('i.y', null, '✓') : h('i.n', null, '×'))), Array.from({ length: 10 - last.length }, () => h('i')));

export function pianoScreen() {
  const body = h('div.body', { 'aria-live': 'polite' });
  const piano = heat((midi) => { noteOn(midi); pick(midi % 12); });
  const row = (lit) => staff(WHITE.map((p) => [SHARP[p], p === lit ? 'gold' : null]));

  function pick(pc) {
    for (const [m, k] of piano.keys) k.classList.toggle('sel', m % 12 === pc);
    if (pc === null) return overview();
    const last = S.last[pc], n = last?.length;
    body.replaceChildren(...[
      h('div.head', null, h('h2', null, slash(pc)), h('button.back', { onclick: () => pick(null) }, 'All keys')),
      !last ? h('p', null, 'Not learned yet.')
        : mastered(last) ? h('p.got', null, star(), 'Mastered: your last 10 guesses were all right')
          : h('p', null, n < 10 ? `${rights(last)} of ${n} right so far.` : `${rights(last)} of the last 10 right.`),
      last && dots(last),
      h('p.soft', null, isBlack(pc) ? `The same key, written two ways: ${SHARP[pc][0]} with a ♯, or ${FLAT[pc][0]} with a ♭.` : `${place(pc)}. Its note ${onLine(SHARP[pc])}.`),
      isBlack(pc) ? staff([[SHARP[pc], 'gold'], [FLAT[pc], 'gold']]) : row(pc),
    ].filter(Boolean));
  }
  function overview() {
    const hard = hardest(S.last).slice(0, 3), known = Object.values(S.last);
    body.replaceChildren(...[
      known.length && h('p.got', null, star(), `${known.filter(mastered).length} of 12 keys mastered`),
      h('h2', null, hard.length ? `Hardest for you: ${join(hard.map((p) => SHARP[p]))}` : known.length ? 'No trouble keys right now' : 'Your piano'),
      !known.length && h('p.soft', null, 'Do a lesson, and the keys take colour here: red for the ones you miss, green for the ones you know. Tap any key to hear it and see its note.'),
      hard.length && h('ul.hard', null, hard.map((p) => h('li', null, h('b', null, slash(p)), dots(S.last[p]), h('small', null, `${rights(S.last[p])} of ${S.last[p].length}`)))),
      row(),
    ].filter(Boolean));
  }
  overview();
  show(h('div.lesson', null, body, scale(), piano, tabs('piano')), { key: (m) => pick(m % 12) });
}
