// Checks the square scene of the line family: the hundred square's count of jumps from any start, the tap and the
// stepper that move the start, and the counts a fill lights.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import line from '../src/families/line/index.mjs';
import { opening, pointOf, countOf, jump, resize, moveStart, fillOf, toggle, sharedOf, cellOf, counts, readoutsOf } from '../src/families/line/square-model.js';

function read(fields) {
  const problems = [], ctx = { fail: (at, words) => problems.push(words) };
  const r = line.read({ scene: 'square', ...fields }, { at: 'page.yaml' }, ctx);
  return { data: r.data, has: r.has, problems };
}
const spec = fields => { const r = read(fields); assert.deepEqual(r.problems, []); return r.data; };
const PAGES = {
  210: { start: 0, jump: 10, count: true, readout: ['jumps'] },
  220: { start: 3, jump: 10, count: true, readout: ['jumps'] },
};
const IDS = ['point', 'start', 'size', 'jumps', 'count'];
const presses = (s, dir, n) => { for (let i = 0; i < n; i++) s = jump(s, dir) ?? s; return s; };

test('square: pages 210 and 220 link what they show as they open', () => {
  assert.deepEqual(IDS.map(id => line.start(spec(PAGES[210]), 'en', id)), ['0', '0', '10', '0', '–']);
  assert.deepEqual(IDS.map(id => line.start(spec(PAGES[220]), 'en', id)), ['3', '3', '10', '0', '–']);
  assert.ok(IDS.every(read(PAGES[220]).has));
  assert.deepEqual(readoutsOf(spec(PAGES[220])), ['point', 'start', 'size', 'jumps', 'ten-more', 'ten-less']);
});

test('square: from every start the jumps of 10 run down and up its column, and a button rests at the edge', () => {
  const s0 = opening(spec(PAGES[220]));
  for (let k = 0; k <= 100; k++) {
    const s = moveStart(s0, k);
    assert.deepEqual([pointOf(s), s.start, s.hops.length, countOf(s).length], [k, k, 0, 0]);
    for (const dir of [1, -1]) {
      const most = dir > 0 ? Math.floor((100 - k) / 10) : Math.floor(k / 10);
      for (let j = 1; j <= most; j++) {
        const t = presses(s, dir, j), at = k + dir * 10 * j;
        assert.deepEqual([pointOf(t), counts({}, t).jumps, countOf(t)], [at, j, Array.from({ length: j }, (_, i) => k + dir * 10 * (i + 1))]);
        // A jump of 10 keeps the column, and the tile for 0 is a landing only for a start that ends in 0.
        assert.equal(cellOf(at).col, cellOf(k).col === -1 ? 9 : at === 0 ? -1 : cellOf(k).col, `${k} to ${at}`);
      }
      assert.equal(jump(presses(s, dir, most), dir), null, `start ${k} rests after ${most} jumps ${dir > 0 ? 'on' : 'back'}`);
    }
  }
  // 210 runs from the tile to 100 down the last column, and Jump back takes back the last jump.
  const ten = presses(opening(spec(PAGES[210])), 1, 10);
  assert.deepEqual(countOf(ten), [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  assert.deepEqual(countOf(jump(ten, -1)), [10, 20, 30, 40, 50, 60, 70, 80, 90]);
  assert.equal(pointOf(presses(ten, -1, 10)), 0);
  assert.equal(jump(opening(spec(PAGES[210])), -1), null);
  // 220 counts 13 to 93 in nine jumps, and a move of the start clears them.
  const nine = presses(opening(spec(PAGES[220])), 1, 9);
  assert.deepEqual([countOf(nine).join(', '), jump(nine, 1)], ['13, 23, 33, 43, 53, 63, 73, 83, 93', null]);
  assert.deepEqual([moveStart(nine, 47).hops, pointOf(moveStart(nine, 47))], [[], 47]);
  assert.deepEqual([moveStart(nine, -4).start, moveStart(nine, 140).start], [0, 100]);
});

test('square: a segment of sizes with mixed keeps the jumps, and tens then ones go on from where the point is', () => {
  const page = spec({ start: 34, jump: { segment: [1, 10], start: 10 }, mixed: true, count: true }), s = presses(resize(presses(opening(page), 1, 2), 1, true), 1, 5);
  assert.deepEqual([pointOf(s), countOf(s).join(', ')], [59, '44, 54, 55, 56, 57, 58, 59']);
  assert.deepEqual(countOf(presses(s, -1, 6)), [44]);
  assert.deepEqual(resize(s, 10).hops, []);
});

test('square: each fill lights its count from 0, and the cells two or three lit counts share', () => {
  const page = spec({ fill: [2, 5, 10], lit: [10], readout: ['shared'] });
  assert.deepEqual(['fill-2', 'fill-5', 'fill-10', 'shared'].map(id => line.start(page, 'en', id)), ['50', '20', '10', '–']);
  assert.deepEqual([fillOf(2).length, fillOf(5).length, fillOf(10).length, fillOf(10).at(-1)], [50, 20, 10, 100]);
  let s = opening(page);
  s = toggle(s, 5);
  assert.deepEqual([sharedOf(s), counts(page, s).shared], [[10, 20, 30, 40, 50, 60, 70, 80, 90, 100], 10]);
  s = toggle(s, 2);
  assert.equal(counts(page, s).shared, 10);
  s = toggle(toggle(s, 10), 5);
  assert.deepEqual([s.lit, sharedOf(s)], [[2], null]);
  s = toggle(s, 5);
  assert.equal(counts(page, s).shared, 10);
});

test('square: fields out of place are told what to write', () => {
  const fails = (fields, words) => assert.match(read(fields).problems.join('\n'), words);
  fails({ jump: 10 }, /jump counts from a start, write start/);
  fails({ start: 101, jump: 10 }, /start is 101, write a number from 0 on the tile to 100/);
  fails({ start: 3 }, /start goes with the jumps, write jump as well/);
  fails({ count: true }, /count goes with the jumps/);
  fails({ start: 50, jump: 60 }, /a jump of 60 either way from the start 50 leaves the square/);
  fails({ start: 0, jump: 10, mixed: true }, /write jump as a segment or a stepper/);
  fails({ start: 0, jump: { segment: [10, 1] } }, /from the least to the greatest/);
  fails({ start: 0, jump: 10, fill: [2] }, /fill lights whole counts and takes no jumps/);
  fails({ fill: [3] }, /fill is \[3\], write a list of different counts from 2, 5 or 10/);
  fails({ lit: [2] }, /lit names counts of fill/);
  fails({ fill: [2, 5], lit: [10] }, /lit has 10, write counts that fill lists, 2, 5/);
  fails({ fill: [2], readout: ['shared'] }, /readout names "shared", this page reads out nothing/);
  fails({ start: 0, jump: 10, readout: ['count'] }, /readout names "count"/);
  assert.deepEqual(read({}).problems, [], 'a square alone shows its rows and columns');
});

test('square: on 320 the fives, the tens and the twos light in the order the page lists, and their shared cells are the tens', () => {
  const page = spec({ fill: [5, 10, 2], lit: [], readout: ['shared'] });
  assert.deepEqual(['fill-5', 'fill-10', 'fill-2', 'shared'].map(id => line.start(page, 'en', id)), ['20', '10', '50', '–']);
  let s = toggle(opening(page), 5);
  assert.equal(counts(page, s).shared, null);
  s = toggle(s, 10);
  assert.deepEqual(sharedOf(s), fillOf(10));
  s = toggle(s, 2);
  assert.deepEqual([s.lit, sharedOf(s)], [[5, 10, 2], fillOf(10)]);
  assert.deepEqual(sharedOf(toggle(toggle(opening(page), 5), 2)), fillOf(10));
  assert.deepEqual(sharedOf(toggle(toggle(opening(page), 2), 10)), fillOf(10));
});

test('square: ten more and ten less follow the point, from 0 to 100, with a dash past the square', () => {
  const page = spec({ start: 58, jump: 10, readout: ['ten-more', 'ten-less'] }), s0 = opening(page);
  assert.deepEqual(['point', 'ten-more', 'ten-less'].map(id => line.start(page, 'en', id)), ['58', '68', '48']);
  for (let n = 0; n <= 100; n++) {
    const c = counts(page, moveStart(s0, n));
    assert.deepEqual([c['ten-more'], c['ten-less']], [n + 10 <= 100 ? n + 10 : null, n - 10 >= 0 ? n - 10 : null], `at ${n}`);
  }
  const s = presses(s0, 1, 3);
  assert.deepEqual([counts(page, s).point, counts(page, s)['ten-more'], counts(page, s)['ten-less']], [88, 98, 78]);
  assert.equal(line.start(spec({ start: 95, jump: 10 }), 'en', 'ten-more'), '–');
});

test('square: a start written as a stepper gives the page its "Start" stepper, and a number gives a start alone', () => {
  const with_ = spec({ start: { stepper: [0, 100], start: 3 }, jump: 10, count: true });
  assert.deepEqual([with_.start, with_.startCtl], [3, { kind: 'stepper', lo: 0, hi: 100 }]);
  assert.deepEqual(['point', 'start'].map(id => line.start(with_, 'en', id)), ['3', '3']);
  assert.equal(spec(PAGES[210]).startCtl, null);
  assert.match(read({ start: { stepper: [0, 120], start: 3 }, jump: 10 }).problems.join('\n'), /start.stepper is \[0, 120\] with start 3, write \[low, high\] from 0 to 100/);
});
