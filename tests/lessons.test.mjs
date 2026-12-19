import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, addGuess, check, hardest, makeSteps, mastered, nextKey, rights } from '../js/lessons.js';

import { parse } from '../js/midi.js';

const ROUNDS = 300;
const asked = (steps) => steps.filter((s) => s.k === 'find').map((s) => s.pc);
const practice = (pcs, last, n = 10) => { const out = []; while (out.length < n) out.push(nextKey(pcs, last, out).pc); return out; };

test('every lesson has 12 steps, asks only for its own keys, and for all of them', () => {
  for (let r = 0; r < ROUNDS; r++) {
    for (const l of LESSONS) {
      const steps = makeSteps(l.id, { 0: '0101', 4: '1111111111', 9: '0' }), pcs = asked(steps);
      assert.equal(steps.length, 12, l.id);
      assert.equal(steps.filter((s) => s.k === 'teach').length, l.teach ? 1 : 0);
      assert.ok(steps.every((s) => s.k === 'teach' || s.name));
      assert.deepEqual([...new Set(pcs)].sort((a, b) => a - b), [...l.pcs].sort((a, b) => a - b), l.id);
    }
  }
});

test('the same key never comes twice in a row, or three times with only a few keys', () => {
  for (let r = 0; r < ROUNDS; r++) {
    for (const pcs of [asked(makeSteps('w-all', {})), practice([0, 2, 4, 5], { 0: '1', 2: '0', 4: '111', 5: '01' })]) pcs.forEach((p, i, a) => assert.notEqual(p, a[i - 1]));
    asked(makeSteps('w-cd', { 0: '0000' })).forEach((p, i, a) => assert.ok(!(p === a[i - 1] && p === a[i - 2])));
  }
});

test('with two keys you cannot just tap every other one', () => {
  let same = 0;
  for (let r = 0; r < ROUNDS; r++) same += asked(makeSteps('w-cd', {})).filter((p, i, a) => p === a[i - 1]).length;
  assert.ok(same > ROUNDS * 2, `${same}`);
});

test('practice asks for the hard keys more often', () => {
  let hard = 0, n = 0;
  for (let r = 0; r < ROUNDS; r++) for (const p of practice([0, 2, 4, 5, 7], { 0: '1111', 2: '1111', 4: '1111', 5: '1111', 7: '0000' })) { n++; hard += p === 7; }
  assert.ok(hard / n > 0.35, `${hard / n}`);
});

test('practice asks only for the chosen keys, learned or not', () => {
  assert.deepEqual(practice([6], {}, 3), [6, 6, 6]);
  assert.deepEqual([...new Set(practice([1, 5, 11], { 0: '0' }, 200))].sort((a, b) => a - b), [1, 5, 11]);
});

test('the last 10 guesses decide: ten right in a row is mastered, one miss ends it', () => {
  let last;
  for (let i = 0; i < 3; i++) last = addGuess(last, false);
  for (let i = 0; i < 9; i++) last = addGuess(last, true);
  assert.equal(last, '0111111111');
  assert.ok(!mastered(last));
  last = addGuess(last, true);
  assert.ok(mastered(last));
  last = addGuess(last, false);
  assert.ok(!mastered(last));
  assert.equal(rights(last), 9);
  assert.ok(!mastered('111'));
  assert.ok(!mastered(undefined));
});

test('hardest keys first, keys without misses left out', () => assert.deepEqual(hardest({ 0: '1111', 2: '10', 9: '0001', 4: '1101' }), [9, 2, 4]));

test('MIDI: key down and key up on any channel, everything else ignored', () => {
  assert.deepEqual(parse([0x90, 60, 80]), { midi: 60, down: true });
  assert.deepEqual(parse([0x95, 61, 1]), { midi: 61, down: true });
  assert.deepEqual(parse([0x90, 60, 0]), { midi: 60, down: false });
  assert.deepEqual(parse([0x83, 60, 64]), { midi: 60, down: false });
  for (const other of [[0xb0, 64, 127], [0xfe], [0xf8], [0xe0, 0, 64]]) assert.equal(parse(other), null);
});

test('any octave counts', () => {
  assert.ok(check({ pc: 0 }, 48));
  assert.ok(check({ pc: 0 }, 72));
  assert.ok(!check({ pc: 0 }, 62));
});
