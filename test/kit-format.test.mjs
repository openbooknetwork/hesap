// Checks how the kit writes a count: no separator up to four digits, the language's grouping from five on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { numbers } from '../src/kit/format.js';

test('format: int groups thousands from five digits on', () => {
  const en = numbers('en'), tr = numbers('tr');
  assert.deepEqual([0, 100, 1000, 9999, 10000].map(en.int), ['0', '100', '1000', '9999', '10,000']);
  assert.deepEqual([1000, 10000].map(tr.int), ['1000', '10.000']);
  assert.equal(en.int(-12000), '−12,000');
});
