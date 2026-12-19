import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, makeSteps, practiceSteps, check } from '../js/lessons.js';

test('every lesson has 12 sound steps', () => {
  for (let round = 0; round < 300; round++) {
    for (const l of LESSONS) {
      const steps = makeSteps(l.id, { 0: 0, 4: 3 });
      assert.equal(steps.length, 12, l.id);
      for (const s of steps) {
        assert.ok(s.ok.length && s.ok.every((p) => p >= 0 && p < 12));
        assert.ok(s.title || s.big);
        assert.ok(!JSON.stringify(s).includes('undefined'), JSON.stringify(s));
        if (s.k !== 'teach') assert.ok(s.hint);
        if (s.k === 'name') { assert.ok(s.choices.includes(s.answer)); assert.equal(new Set(s.choices).size, 4); }
      }
    }
  }
});

test('mixed drills never ask the same key twice in a row', () => {
  for (let r = 0; r < 300; r++) {
    for (const steps of [makeSteps('white', {}), practiceSteps({ 0: 1, 2: 0, 4: 3 })]) {
      steps.slice(1).forEach((s, i) => assert.notEqual(s.ok[0], steps[i].ok[0]));
    }
  }
});

test('practice only asks you to tap a key', () => {
  for (let r = 0; r < 300; r++) assert.ok(practiceSteps({ 0: 1, 1: 0, 2: 0, 4: 3 }).every((s) => s.k === 'find' && s.big));
});

test('practice works with a single learned key', () => assert.equal(practiceSteps({ 0: 0 }).length, 10));

test('any octave counts, except where the octave is the question', () => {
  assert.equal(check({ ok: [0] }, 48), 'right');
  assert.equal(check({ ok: [0] }, 62), 'wrong');
  assert.equal(check({ ok: [0], midi: 72 }, 60), 'octave');
});
