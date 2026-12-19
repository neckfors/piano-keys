// Key names, where each key sits, and the on-screen keyboard. midi 60 = middle C; pc = midi % 12.
export const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
export const WHITE = [0, 2, 4, 5, 7, 9, 11];
export const BLACK = [1, 3, 6, 8, 10];
export const isBlack = (pc) => BLACK.includes(pc % 12);
export const spoken = (name) => name.replaceAll('♯', ' sharp').replaceAll('♭', ' flat');
export const bothNames = (pc) => (isBlack(pc) ? `${SHARP[pc]} or ${FLAT[pc]}` : SHARP[pc]);

const PLACE = {
  0: 'just left of the two black keys',
  2: 'between the two black keys',
  4: 'just right of the two black keys',
  5: 'just left of the three black keys',
  7: 'between the first two of the three black keys',
  9: 'between the last two of the three black keys',
  11: 'just right of the three black keys',
};
export const place = (pc, name = SHARP[pc]) => {
  if (!isBlack(pc)) return `${SHARP[pc]} is ${PLACE[pc]}`;
  return name.includes('♭') ? `${name} is the black key just left of ${FLAT[pc + 1]}` : `${name} is the black key just right of ${SHARP[pc - 1]}`;
};

// tiny element helper: h('div.cls', { onclick }, children...)
export function h(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || (v === false && !k.startsWith('aria-'))) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true && !k.startsWith('aria-') ? '' : v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}

const BLACK_AT = { 1: 48, 3: 102, 6: 198, 8: 250, 10: 302 }; // middle of each black key, octave = 350 wide

// The keyboard. light({ midi: 'gold'|'good'|'bad' }, names?) colours keys; names is a set of midis or 'white'.
// only: the keys (pc) in use, the others are grey and silent. el.keys: midi -> key element
export function keyboard({ from = 60, octaves = 1, only, down, up } = {}) {
  const keys = new Map();
  const box = h('div.keys', { role: 'group', 'aria-label': 'Piano keyboard' });
  const wide = 350 * octaves;
  let n = 0;
  for (let o = 0; o < octaves; o++) {
    for (let pc = 0; pc < 12; pc++) {
      const midi = from + o * 12 + pc, black = isBlack(pc), off = only && !only.includes(pc);
      const left = black ? BLACK_AT[pc] - 15 : WHITE.indexOf(pc) * 50;
      const el = h(`button.k.${black ? 'bk' : 'wk'}${off ? '.off' : ''}`, {
        type: 'button', 'data-midi': midi, disabled: !down || off, 'aria-label': `${black ? 'Black' : 'White'} key ${++n}`,
        style: `left:${((o * 350 + left) / wide) * 100}%;width:${((black ? 30 : 50) / wide) * 100}%`,
      }, h('span'));
      if (down && !off) {
        const lift = () => { if (el.classList.contains('down')) { el.classList.remove('down'); up?.(midi); } };
        el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture?.(e.pointerId); el.classList.add('down'); down(midi); });
        for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, lift);
        el.addEventListener('click', (e) => { if (e.detail === 0) { down(midi); up?.(midi); } }); // keyboard or screen reader
      }
      keys.set(midi, el);
      box.append(el);
    }
  }
  const el = h('div.piano', null, h('div.felt'), box);
  el.keys = keys;
  el.light = (lit = {}, names = new Set()) => {
    for (const [midi, k] of keys) {
      k.classList.remove('gold', 'good', 'bad');
      if (lit[midi]) k.classList.add(lit[midi]);
      const show = names === 'white' ? !isBlack(midi) : names.has(midi);
      k.firstChild.textContent = !show ? '' : isBlack(midi) ? `${SHARP[midi % 12]}\n${FLAT[midi % 12]}` : SHARP[midi % 12];
    }
  };
  return el;
}

// small picture of one octave with some keys coloured
export function mini(lit) {
  const w = 350;
  let s = `<rect width="${w}" height="210" fill="#fbfcfd"/>`, blacks = '';
  for (let pc = 0; pc < 12; pc++) {
    const on = lit.includes(pc);
    if (isBlack(pc)) blacks += `<rect x="${BLACK_AT[pc] - 15}" width="30" height="126" fill="${on ? '#ffc23d' : '#14181f'}"/>`;
    else s += `<rect x="${WHITE.indexOf(pc) * 50}" width="50" height="210" fill="${on ? '#ffc23d' : '#fbfcfd'}" stroke="#14181f" stroke-width="2"/>`;
  }
  const el = h('div.mini', { 'aria-hidden': 'true' });
  el.innerHTML = `<svg viewBox="0 0 ${w} 210" preserveAspectRatio="none">${s}${blacks}</svg>`;
  return el;
}
