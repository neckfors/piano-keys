// Notes on the five lines (treble clef), from middle C to the B above it. Drawn here, so no music font is needed.
import { h, spoken } from './keys.js';

const LINES = [36, 48, 60, 72, 84]; // bottom line is E, middle line is B
const INK = '#14181f';
const step = (name) => 'CDEFGAB'.indexOf(name[0]);
const CLEF = `<g fill="none" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">
<path stroke-width="3" d="M32 79C26 78 25 69 32 67C40 65 46 72 43 79C40 87 28 87 22 80C15 71 21 60 30 52C38 45 42 35 38 25C36 19 30 22 29 31C28 43 33 66 36 91C37 101 28 103 25 97"/>
<path stroke-width="5" d="M21 76C18 68 23 60 30 53M39 38C41 33 40 29 38.5 26M42 73C44 76 43 80 40 82"/></g><circle cx="27" cy="95" r="4" fill="${INK}"/>`;
const SIGN = {
  '♯': (x, y) => `<path d="M${x - 2.5} ${y - 10}v21M${x + 2.5} ${y - 11}v21" stroke="${INK}" stroke-width="1.6"/><path d="M${x - 6} ${y - 2.5}l12 -3.5M${x - 6} ${y + 5}l12 -3.5" stroke="${INK}" stroke-width="3.2"/>`,
  '♭': (x, y) => `<path d="M${x - 3} ${y - 17}V${y + 6}C${x + 3} ${y + 2} ${x + 6} ${y - 2} ${x + 4} ${y - 4.5}C${x + 2} ${y - 6.5} ${x - 1} ${y - 4} ${x - 3} ${y - 2}" fill="none" stroke="${INK}" stroke-width="2"/>`,
};

// notes: [[name, colour?]], colour = 'gold' | 'bad'; names: write the letters under the notes
export function staff(notes, names = true) {
  const tall = names ? 134 : 112, gap = 270 / notes.length;
  let s = LINES.map((y) => `<path d="M6 ${y}H344" stroke="${INK}" stroke-width="1.5"/>`).join('') + CLEF;
  notes.forEach(([name, colour], i) => {
    const x = 70 + gap * (i + 0.5), n = step(name), y = 96 - n * 6;
    if (colour) {
      s += `<rect x="${x - 19}" y="14" width="38" height="${tall - 16}" rx="8" fill="${colour === 'bad' ? '#eda3a7' : '#ffc23d'}"/>`;
      s += LINES.map((l) => `<path d="M${x - 19} ${l}h38" stroke="${INK}" stroke-width="1.5"/>`).join('');
    }
    if (n === 0) s += `<path d="M${x - 13} 96h26" stroke="${INK}" stroke-width="2"/>`;
    s += `<ellipse cx="${x}" cy="${y}" rx="7.6" ry="5.6" transform="rotate(-20 ${x} ${y})" fill="${INK}"/>`;
    s += `<path d="${n === 6 ? `M${x - 6.8} ${y + 2}v38` : `M${x + 6.8} ${y - 2}v-38`}" stroke="${INK}" stroke-width="2"/>`;
    if (name[1]) s += SIGN[name[1]](x - 14.5, y);
    if (names) s += `<text x="${x}" y="127">${name}</text>`;
  });
  const el = h('div.staff', { role: 'img', 'aria-label': `On the lines: ${notes.map(([n]) => spoken(n)).join(', ')}` });
  el.innerHTML = `<svg viewBox="0 0 350 ${tall}" aria-hidden="true">${s}</svg>`;
  return el;
}

const LINE = ['has its own short line below the others', 'hangs just under the lowest line', 'sits on the lowest line', 'sits in the lowest gap',
  'sits on the second line from below', 'sits in the second gap from below', 'sits on the middle line'];
export const onLine = (name) => LINE[step(name)];
