// Run: node --test tests/   (add PIANO_SAMPLES=<folder of .f32 files> to also test real recordings, see README)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { detect, Tracker, BLOCK } from '../js/pitch.js';

const RATE = 48000, HOP = 1200; // 25 ms, as in mic.js
const NAMES = { C: 0, Ds: 3, Fs: 6, A: 9 };

// A made-up piano string: slightly stretched overtones, weak fundamental in the bass, fading.
function tone(midi, seconds = 1.2, level = 0.2) {
  const f = 440 * 2 ** ((midi - 69) / 12), out = new Float32Array(RATE * seconds);
  const stretch = 0.0002 * 2 ** ((midi - 60) / 14);
  for (let h = 1; h <= 12; h++) {
    const fh = f * h * Math.sqrt(1 + stretch * h * h);
    if (fh > 16000) break;
    const amp = (level / h) * (h === 1 && midi < 45 ? 0.25 : 1), fade = 0.8 + h * 0.5;
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE;
      out[i] += amp * Math.min(1, t / 0.004) * Math.exp(-t * fade) * Math.sin(2 * Math.PI * fh * t + h);
    }
  }
  return out;
}

function join(parts) {
  const end = Math.max(...parts.map(([at, s]) => Math.round(at * RATE) + s.length));
  const out = new Float32Array(end + RATE / 4);
  for (const [at, s] of parts) for (let i = 0, o = Math.round(at * RATE); i < s.length; i++) out[o + i] += s[i];
  return out;
}
const damp = (s, at) => s.map((v, i) => { const t = i / RATE - at; return t > 0 ? v * Math.exp(-t * 25) : v; });
let seed = 1;
const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
const addNoise = (s, level) => s.map((v) => v + noise() * level);

function play(signal, options) {
  const tracker = new Tracker(options), events = [];
  const padded = new Float32Array(signal.length + BLOCK);
  padded.set(signal, BLOCK);
  for (let i = 0; i + BLOCK <= padded.length; i += HOP) {
    const e = tracker.push(detect(padded.subarray(i, i + BLOCK), RATE));
    if (e) events.push({ ...e, at: i / RATE });
  }
  return events;
}

test('names every key from A1 to C7 exactly once', () => {
  for (let m = 33; m <= 96; m++) assert.deepEqual(play(addNoise(tone(m), 0.004)).map((e) => e.midi), [m], `key ${m}`);
});

test('a melody, each key let go as the next is played', () => {
  const tune = [60, 62, 64, 65, 67, 69, 71, 72, 66, 61];
  const s = join(tune.map((m, i) => [i * 0.45, damp(tone(m), 0.43)]));
  assert.deepEqual(play(s).map((e) => e.midi), tune);
});

test('the same key three times is three events', () => {
  const s = join([0, 1, 2].map((i) => [i * 0.6, damp(tone(64), 0.5)]));
  assert.deepEqual(play(s).map((e) => e.midi), [64, 64, 64]);
});

test('noise and silence are no key', () => {
  assert.deepEqual(play(addNoise(new Float32Array(RATE * 2), 0.05)), []);
  assert.deepEqual(play(new Float32Array(RATE)), []);
});

test('a piano tuned 40 cents low works once calibrated', () => {
  const e = play(tone(68.6), { tune: -0.4 });
  assert.deepEqual(e.map((x) => x.midi), [69]);
  assert.ok(Math.abs(e[0].cents) < 8, `${e[0].cents} cents`);
});

test('answers within 0.25 seconds', () => {
  assert.ok(play(tone(60))[0].at < 0.25);
});

const dir = process.env.PIANO_SAMPLES;
test('real piano recordings', { skip: !dir }, () => {
  const bad = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.f32'))) {
    const [, n, o] = /^([A-Z]s?)(\d)/.exec(path.basename(f)), want = NAMES[n] + 12 * (+o + 1);
    if (want > 96) continue; // above C7 the hammer is louder than the string; not promised
    const b = fs.readFileSync(path.join(dir, f));
    const s = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    for (const level of [1, 0.2]) {
      const got = play(addNoise(s.map((v) => v * level), 0.002)).map((e) => `${e.midi}(${e.cents}c ${e.at.toFixed(2)}s)`);
      if (got.length !== 1 || !got[0].startsWith(want + '(')) bad.push(`${f} x${level}: want ${want}, got ${got.join(' ') || 'nothing'}`);
    }
  }
  assert.deepEqual(bad, []);
});
