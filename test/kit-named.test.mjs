// Checks the number names of the kit in English and Turkish, from 0 to 99.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { named } from '../src/kit/format.js';

test('named: English names, with the teens and a hyphen after the tens', () => {
  const { name } = named('en');
  assert.deepEqual([0, 7, 10, 11, 12, 13, 14, 19, 20, 21, 40, 42, 70, 99].map(name),
    ['zero', 'seven', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'nineteen', 'twenty', 'twenty-one', 'forty', 'forty-two', 'seventy', 'ninety-nine']);
});

test('named: Turkish names, the tens and the ones as two words', () => {
  const { name } = named('tr');
  assert.deepEqual([0, 4, 10, 11, 14, 40, 42, 60, 99].map(name), ['sıfır', 'dört', 'on', 'on bir', 'on dört', 'kırk', 'kırk iki', 'altmış', 'doksan dokuz']);
});

test('named: every number from 0 to 99 has a name of its own, and a number outside is refused', () => {
  for (const lang of ['en', 'tr']) {
    const names = Array.from({ length: 100 }, (_, n) => named(lang).name(n));
    assert.equal(new Set(names).size, 100);
  }
  assert.equal(named('de').name(42), 'forty-two');
  assert.throws(() => named('en').name(100), /0 to 99/);
});
