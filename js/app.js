// Start: the tabs, lesson list, practice, about, and update notice.
import { h, mini, SHARP, FLAT, isBlack } from './keys.js';
import { LESSONS, hardest } from './lessons.js';
import { mic, stayAwake, wantsAwake } from './audio.js';
import { S, save, resetProgress } from './store.js';
import { startLesson } from './lesson.js';
import { pianoScreen, heat, scale } from './piano.js';
import { playScreen, setupMic } from './play.js';

const root = document.getElementById('app');
let now = {};

// Puts a screen up. keepMic: it listens itself; leave: called when it goes; resume: called when the app is looked at again
export function show(el, opts = {}) {
  now.leave?.();
  now = opts;
  if (!opts.keepMic) mic.stop();
  root.replaceChildren(el);
  root.scrollTop = 0;
}
const SCREENS = { home, practice, about, piano: pianoScreen, play: playScreen };
export function go(name) {
  stayAwake(false);
  SCREENS[name]();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { mic.stop(); return; } // never listen in the background
  if (wantsAwake()) stayAwake(true);
  if (now.keepMic) now.resume?.();
});

export function toggle(label, on, change) {
  const b = h('button.toggle', { type: 'button', role: 'switch', 'aria-checked': String(!!on) }, label, h('span.sw'));
  b.onclick = () => { on = !on; b.setAttribute('aria-checked', String(on)); change(on); };
  return b;
}

export const tabs = (here) => h('nav.tabs', null, [['home', 'Lessons'], ['practice', 'Practice'], ['piano', 'Piano'], ['play', 'Play']].map(([id, t]) =>
  h('button', { 'aria-current': id === here ? 'page' : null, onclick: () => go(id) }, t)));

function home() {
  const next = S.run && S.run.id !== 'practice' ? LESSONS.find((l) => l.id === S.run.id) : LESSONS.find((l) => !S.done[l.id]);
  const number = next && LESSONS.indexOf(next) + 1;
  const left = S.run ? S.run.steps.length - S.run.at : 12;
  const going = S.run && next?.id === S.run.id && S.run.at > 0;
  show(h('div.home', null,
    h('header.top', null,
      h('button.link', { onclick: () => go('about') }, 'About'),
      h('h2', null, next ? `Lesson ${number}: ${next.title}` : 'All lessons done'),
      h('p.soft', null, next ? `${going ? `${S.run.at} of ${S.run.steps.length} done. ` : ''}About ${Math.max(1, Math.round(left / 4))} min${going ? ' left' : ''}.` : 'Keep the keys fresh with a little practice.'),
      h('button.btn', { onclick: () => startLesson(next ? next.id : 'practice') }, next ? (going ? 'Continue' : 'Start') : 'Practice'),
      toggle('Listen to my piano', S.listen, (on) => {
        if (on && !S.mic) return setupMic();
        S.listen = on;
        save();
      })),
    h('ul.list', null, LESSONS.map((l, i) => {
      const status = S.run?.id === l.id && S.run.at ? h('small', null, `${S.run.at} of ${S.run.steps.length}`) : S.done[l.id] ? h('span.tick', null, 'Done') : '';
      return h('li', null, h(l === next ? 'button.now' : S.done[l.id] ? 'button' : 'button.later', { onclick: () => startLesson(l.id) },
        mini(l.pcs), h('span', null, h('b', null, l.title), h('small', null, l.sub)), status));
    })),
    tabs('home')));
}

function practice() {
  const any = Object.keys(S.last).length;
  const hard = hardest(S.last).slice(0, 4).map((p) => (isBlack(p) ? `${SHARP[p]}/${FLAT[p]}` : SHARP[p])).join(', ');
  show(h('div.lesson', null,
    h('div.body.result', null, h('h2', null, 'Practice'),
      h('p', null, !any ? 'Practice mixes the keys you have learned. Do lesson 1 first to have some.' : hard ? `Ten quick questions, with more of these: ${hard}.` : 'Ten quick questions on the keys you know.')),
    scale(), heat(),
    h('div.foot', null, any ? h('button.btn', { onclick: () => startLesson('practice') }, S.run?.id === 'practice' ? 'Continue' : 'Start practice') : h('button.btn', { onclick: () => go('home') }, 'Go to lessons')),
    tabs('practice')));
}

function about() {
  const version = h('span', null, 'not installed');
  askVersion((v) => { version.textContent = v; });
  const wipe = h('button.btn.line', { onclick: () => {
    if (wipe.dataset.sure) { resetProgress(); go('home'); return; }
    wipe.dataset.sure = 1;
    wipe.textContent = 'Tap again to erase your progress';
  } }, 'Start over');
  show(h('div.lesson', null,
    h('div.bar', null, h('button.x', { 'aria-label': 'Back', onclick: () => go('home') }, '×'), h('b', null, 'About')),
    h('div.body', null, h('h2', null, 'Piano Keys'), h('p', null, 'Version ', version),
      h('p.soft', null, 'Learn the piano keys and their notes. Works offline. Your progress stays on this device, and sound from the microphone never leaves it.'),
      h('p.soft', null, 'Piano sound: Salamander Grand Piano by Alexander Holm, ', h('a', { href: 'https://creativecommons.org/licenses/by/3.0/', target: '_blank', rel: 'noopener' }, 'CC BY 3.0'), '.'),
      h('p', null, h('a', { href: 'https://paypal.me/neckfors', target: '_blank', rel: 'noopener' }, '\u2665 Support the author'))),
    h('div.foot', null, h('button.btn', { onclick: () => setupMic() }, 'Set up the microphone'), wipe)));
}

// ---- installed app: version and updates. On localhost only with ?sw, so edits show at once.
const useWorker = 'serviceWorker' in navigator && (!/^(localhost|127\.)/.test(location.hostname) || location.search.includes('sw'));
function askVersion(then) {
  const worker = navigator.serviceWorker?.controller;
  if (!worker) return;
  navigator.serviceWorker.addEventListener('message', (e) => e.data?.version && then(e.data.version), { once: true });
  worker.postMessage('version');
}
async function watchUpdates() {
  const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  let asked = false;
  const offer = () => {
    if (!reg.waiting || !navigator.serviceWorker.controller || document.querySelector('.update')) return;
    document.body.prepend(h('div.update', { role: 'status' }, 'New version available', h('button', { onclick: () => { asked = true; reg.waiting?.postMessage('skipWaiting'); } }, 'Update')));
  };
  offer();
  reg.addEventListener('updatefound', () => {
    const fresh = reg.installing;
    fresh.addEventListener('statechange', () => { if (fresh.state === 'installed') offer(); });
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (asked) location.reload(); });
  const look = () => { if (!document.hidden) reg.update().catch(() => {}); };
  document.addEventListener('visibilitychange', look);
  setInterval(look, 30 * 60 * 1000);
}
if (useWorker) watchUpdates().catch(() => {});

go('home');
