// Checks the kit's Check of a challenge: a goal checked once a draw keeps the verdict of its Check until Another one,
// a prompt leaves the Check open, and the figure freezes while the verdict stands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkState, lock, frozen, restCheck } from '../src/kit/goal.js';

const press = (goal, cs, r) => { cs.checked = true; return lock(goal, cs, r); };

test('goal: a goal checked once a draw keeps the verdict of its Check, and later verdicts do not replace it', () => {
  for (const goal of [{ once: true }, { final: true }]) {
    const cs = checkState();
    assert.deepEqual(cs, { checked: false, locked: null });
    assert.equal(frozen(cs), false);
    // Before Check the figure is judged without a verdict, and nothing locks.
    assert.deepEqual(lock(goal, cs, { done: false }), { done: false });
    assert.equal(frozen(cs), false);
    const miss = { done: false, note: 'short' };
    assert.equal(press(goal, cs, miss), miss);
    assert.equal(frozen(cs), true);
    assert.equal(lock(goal, cs, { done: true }), miss, 'the verdict stands until Another one');
    // Another one starts a fresh state.
    assert.equal(frozen(checkState()), false);
  }
});

test('goal: a prompt leaves the Check open, and a goal without once judges each Check afresh', () => {
  const pick = { once: true, prompts: ['pick'] }, cs = checkState();
  assert.deepEqual(press(pick, cs, { done: false, note: 'pick' }), { done: false, note: 'pick' });
  assert.equal(frozen(cs), false);
  assert.deepEqual(press(pick, cs, { done: true }), { done: true });
  assert.equal(frozen(cs), true);
  const free = {}, fs = checkState();
  press(free, fs, { done: false, note: 'long' });
  assert.equal(frozen(fs), false);
  assert.equal(frozen(null), false);
});

test('goal: Check rests while the draw is ended', () => {
  const btn = { disabled: false }, cs = checkState();
  restCheck(btn, cs); assert.equal(btn.disabled, false);
  press({ once: true }, cs, { done: true });
  restCheck(btn, cs); assert.equal(btn.disabled, true);
  restCheck(btn, checkState()); assert.equal(btn.disabled, false);
  restCheck(null, cs);
});
