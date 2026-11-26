// Checks the kit's fraction words and the written line of a fraction of a number.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fractionName, nameKey } from '../src/kit/fraction.js';
import { words, reading, readingKey, parts, answerOf } from '../src/kit/written.js';
import { numbers } from '../src/kit/format.js';
import { string } from '../src/node.mjs';

const T = lang => (key, vars) => string(lang, `hesap_${key}`, vars) ?? string('en', `hesap_${key}`, vars);

test('fraction: a beginner names one half, one quarter, two quarters, three quarters and the whole', () => {
  const name = (n, d) => fractionName(n, d, T('en'));
  assert.deepEqual([name(1, 2), name(1, 4), name(2, 4), name(3, 4), name(2, 2), name(4, 4), name(8, 8)],
    ['one half', 'one quarter', 'two quarters', 'three quarters', 'the whole', 'the whole', 'the whole']);
  assert.deepEqual([name(3, 8), name(0, 2), name(2, 8), name(1, 3)], [null, null, null, null]);
  assert.equal(nameKey(0, 0), null);
});

test('written: a fraction of a number writes its fraction, the word of and the number, and its answer once shared', () => {
  const int = numbers('en').int;
  assert.equal(words({ part: { n: 1, d: 2 }, of: 8 }, int), '1/2 of 8 = 4');
  assert.equal(words({ part: { n: 1, d: 4 }, of: 12, open: true }, int), '1/4 of 12');
  assert.equal(words({ part: { n: 1, d: 4 }, of: 12 }, int, T('en')), '1/4 of 12 = 3');
  assert.equal(answerOf({ part: { n: 1, d: 2 }, of: 20 }), 10);
  assert.deepEqual(parts({ part: { n: 1, d: 2 }, of: 8 }).filter(p => p.role).map(p => [p.role, p.n]), [['n', 1], ['d', 2], ['a', 8], ['c', 4]]);
  assert.equal(readingKey({ part: { n: 1, d: 2 }, of: 8, open: true }), 'written-of-open');
  assert.equal(reading({ part: { n: 1, d: 2 }, of: 8 }, int, T('en')), 'one half of 8 is 4');
  assert.equal(reading({ part: { n: 1, d: 4 }, of: 12, open: true }, int, T('en')), 'one quarter of 12');
  for (let n = 2; n <= 20; n += 2) assert.equal(words({ part: { n: 1, d: 2 }, of: n }, int), `1/2 of ${n} = ${n / 2}`);
});

test('written: the lines of a calculation read as before', () => {
  const int = numbers('en').int;
  assert.equal(words({ a: 5, sign: '+', b: 3 }, int), '5 + 3 = 8');
  assert.equal(words({ a: 13, sign: '−', b: 8, open: true }, int), '13 − 8');
});
