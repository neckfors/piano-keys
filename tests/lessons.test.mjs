import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, addGuess, check, hardest, makeSteps, mastered, practiceSteps, rights } from '../js/lessons.js';

const ROUNDS = 300;
const asked = (steps) => steps.filter((s) => s.k === 'find').map((s) => s.pc);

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
    for (const steps of [makeSteps('w-all', {}), practiceSteps({ 0: '1', 2: '0', 4: '111', 5: '01' })]) asked(steps).forEach((p, i, a) => assert.notEqual(p, a[i - 1]));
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
  for (let r = 0; r < ROUNDS; r++) for (const p of asked(practiceSteps({ 0: '1111', 2: '1111', 4: '1111', 5: '1111', 7: '0000' }))) { n++; hard += p === 7; }
  assert.ok(hard / n > 0.35, `${hard / n}`);
});

test('practice works with a single learned key', () => assert.equal(practiceSteps({ 0: '0' }).length, 10));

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

test('any octave counts', () => {
  assert.ok(check({ pc: 0 }, 48));
  assert.ok(check({ pc: 0 }, 72));
  assert.ok(!check({ pc: 0 }, 62));
});
