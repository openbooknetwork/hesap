// Checks the count and the groups of the line scene: the numbers the jumps land on, the groups of objects over them,
// and the objects left over, from every start and at every jump of the pages of skip-counting's section twos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import line from '../src/families/line/index.mjs';
import { opening, jump, moveStart, resize, counts, countOf, groupsOf, arcsOf, gapsOf, runsOf, writtenOf, stepsOf, readoutsOf, countBoxes, boxWidth, gapOn, PHONE, RING_ROOM, tagRows, toTenWay, restart } from '../src/families/line/model.js';
import { words as kitWords, reading as kitReading } from '../src/kit/written.js';
import { GOALS } from '../src/families/line/goals.js';
import { dice } from '../src/kit/random.js';
import { string } from '../src/node.mjs';

function read(fields) {
  const problems = [], ctx = { fail: (at, words) => problems.push(words) };
  const r = line.read({ scene: 'line', ...fields }, { at: 'page.yaml' }, ctx);
  return { data: r.data, has: r.has, problems };
}
const spec = fields => { const r = read(fields); assert.deepEqual(r.problems, []); return r.data; };
const PAGES = {
  110: { to: 20, start: 0, jump: 2, count: true, groups: 'socks', readout: ['groups'] },
  120: { to: 20, start: 18, jump: 2, count: true, groups: 'counters', readout: ['groups'] },
  130: { to: 20, start: 1, jump: 2, count: true, groups: 'counters', readout: ['groups', 'left-over'] },
  610: { to: 20, start: 10, jump: 2, count: true, groups: 'bikes', readout: ['groups', 'point'] },
};
const IDS = ['point', 'start', 'size', 'jumps', 'count', 'groups', 'left-over', 'step', 'from', 'to'];
const links = (page, s) => IDS.map(id => id === 'count' ? (countOf(page, s).join(', ') || '–') : String(counts(page, s)[id]));
const presses = (page, s, dir, n) => { for (let i = 0; i < n; i++) s = jump(page, s, dir) ?? s; return s; };

test('line count: the pages of twos link what they show as they open', () => {
  const want = { 110: ['0', '0', 0, 1], 120: ['18', '18', 9, 0], 130: ['1', '1', 0, 1], 610: ['10', '10', 5, 0] };
  for (const [id, [point, start, groups, leftOver]] of Object.entries(want)) {
    const page = spec(PAGES[id]), r = read(PAGES[id]);
    assert.deepEqual(IDS.map(i => line.start(page, 'en', i)), [point, start, '2', '0', '–', String(groups), String(id === '130' ? 1 : 0), '1', '0', '20'], id);
    assert.ok(IDS.every(r.has), `${id} offers every link of the contract`);
  }
  // 110's own left-over is 0, as the start 0 leaves none.
  assert.equal(line.start(spec(PAGES[110]), 'en', 'left-over'), '0');
});

test('line count: from every start the jumps count in twos both ways, and the groups and the objects left over follow', () => {
  for (const id of [110, 120, 130]) {
    const page = spec(PAGES[id]), s0 = opening(page);
    for (let k = 0; k <= 20; k++) {
      const s = moveStart(page, s0, k);
      assert.deepEqual(links(page, s), [k, k, 2, 0, '–', Math.floor(k / 2), k % 2, 1, 0, 20].map(String), `${id} start ${k}`);
      for (const dir of [1, -1]) {
        const most = dir > 0 ? Math.floor((20 - k) / 2) : Math.floor(k / 2);
        for (let j = 1; j <= most; j++) {
          const t = presses(page, s, dir, j), say = Array.from({ length: j }, (_, i) => k + dir * 2 * (i + 1));
          assert.deepEqual(links(page, t), [k + dir * 2 * j, k, 2, j, say.join(', '), Math.floor(k / 2) + dir * j, k % 2, 1, 0, 20].map(String), `${id} start ${k}, ${j} jumps ${dir > 0 ? 'right' : 'left'}`);
        }
        // The button of the count's way rests once the next jump would leave the line.
        assert.equal(jump(page, presses(page, s, dir, most), dir), null, `${id} start ${k} rests after ${most} jumps`);
      }
    }
  }
});

test('line count: the other button takes back the last jump with its number and its group', () => {
  const p110 = spec(PAGES[110]), seven = presses(p110, opening(p110), 1, 7);
  assert.equal(countOf(p110, seven).join(', '), '2, 4, 6, 8, 10, 12, 14');
  assert.equal(counts(p110, seven).groups, 7);
  const back = jump(p110, seven, -1);
  assert.deepEqual([counts(p110, back).point, countOf(p110, back).join(', '), counts(p110, back).groups], [12, '2, 4, 6, 8, 10, 12', 6]);
  assert.equal(jump(p110, opening(p110), -1), null, 'Jump left rests on 0 before a jump');
  // 120 counts back to 0 in nine jumps, and Jump right takes back the last jump back, so its group stands again.
  const p120 = spec(PAGES[120]), nine = presses(p120, opening(p120), -1, 9);
  assert.deepEqual([counts(p120, nine).point, countOf(p120, nine).join(', '), counts(p120, nine).groups], [0, '16, 14, 12, 10, 8, 6, 4, 2, 0', 0]);
  assert.equal(jump(p120, nine, -1), null);
  const again = jump(p120, presses(p120, opening(p120), -1, 3), 1);
  assert.deepEqual([counts(p120, again).point, countOf(p120, again).join(', '), counts(p120, again).groups], [14, '16, 14', 7]);
});

test('line count: the groups stand over their stretches, a jump back leaves its group gone, and an odd start one loose', () => {
  const p120 = spec(PAGES[120]), three = presses(p120, opening(p120), -1, 3), all = groupsOf(p120, three);
  assert.deepEqual(all.map(g => [g.from, g.to, g.gone]), Array.from({ length: 9 }, (_, i) => [2 * i, 2 * i + 2, i >= 6]));
  const p130 = spec(PAGES[130]), four = presses(p130, opening(p130), 1, 4);
  assert.deepEqual(groupsOf(p130, four).map(g => [g.from, g.to, g.loose]), [[0, 1, true], [1, 3, false], [3, 5, false], [5, 7, false], [7, 9, false]]);
  assert.deepEqual([countOf(p130, four).join(', '), counts(p130, four).groups, counts(p130, four)['left-over']], ['3, 5, 7, 9', 4, 1]);
  // Each group stands over a jump: the right ends of the groups a count adds are its landings.
  for (const [k, j] of [[0, 7], [1, 4], [8, 6]]) {
    const s = presses(p130, moveStart(p130, opening(p130), k), 1, j), added = groupsOf(p130, s).slice(-j);
    assert.deepEqual(added.map(g => g.to), countOf(p130, s));
  }
});

test('line count: a drag of the start clears the jumps, and the start of the bikes moves a whole bike at a time', () => {
  const p130 = spec(PAGES[130]), s = presses(p130, opening(p130), 1, 3);
  for (const k of [0, 8, 9, 20]) {
    const t = moveStart(p130, s, k);
    assert.deepEqual([t.base, t.at, arcsOf(t).length, counts(p130, t).groups, counts(p130, t)['left-over']], [k, k, 0, Math.floor(k / 2), k % 2]);
  }
  const p610 = spec(PAGES[610]), s0 = opening(p610);
  for (let k = 0; k <= gapsOf(p610); k++) {
    const t = moveStart(p610, s0, k), want = Math.min(20, Math.round(k / 2) * 2);
    assert.deepEqual([counts(p610, t).start, counts(p610, t).groups, counts(p610, t)['left-over']], [want, want / 2, 0], `bikes asked for ${k}`);
  }
  // 610 counts on from 10 to 16 in three jumps, and a jump to the left from the start takes a bike away.
  const on = presses(p610, s0, 1, 3);
  assert.deepEqual([countOf(p610, on).join(', '), counts(p610, on).groups, counts(p610, on).point], ['12, 14, 16', 8, 16]);
  const out = jump(p610, s0, -1);
  assert.deepEqual([counts(p610, out).groups, groupsOf(p610, out).filter(g => g.gone).map(g => g.from)], [4, [8]]);
});

test('line count: fields of count and groups out of place are told what to write', () => {
  const fails = (fields, words) => assert.match(read(fields).problems.join('\n'), words);
  fails({ to: 20, start: 0, count: true }, /count says the numbers the jumps land on, write jump/);
  fails({ to: 20, jump: 2, count: true }, /write start/);
  fails({ to: 20, start: 0, point: 4, jump: 2, count: true }, /point is the start on a count page/);
  fails({ to: 20, start: 0, jump: 2, count: true, written: true }, /written belongs to pages without count/);
  fails({ to: 20, start: 0, jump: 2, groups: 'socks' }, /groups stand over the jumps of a count, write count: true/);
  fails({ from: 2, to: 20, start: 2, jump: 2, count: true, groups: 'socks' }, /counted from 0, and from is 2/);
  fails({ to: 20, start: 0, jump: 5, count: true, groups: 'socks' }, /socks, which come in groups of 1 or 2, and a jump adds 5, write a jump of 1 or 2/);
  fails({ to: 20, start: 3, jump: 2, count: true, groups: 'bikes' }, /start is 3, and bikes come whole in groups of 2/);
  fails({ to: 40, start: 0, jump: 2, count: true, groups: 'socks' }, /a group of 2 over 16px of a 390px phone, and a group needs 28px/);
  fails({ to: 100, step: 2, start: 0, jump: 3, count: true }, /write a size that is a multiple of 2/);
  fails({ to: 20, step: { segment: [1, 2] }, start: 0, jump: 2 }, /jump has a size, which takes a line of one step/);
  fails({ to: 20, start: 0, point: 3, jump: 2 }, /point is 3, and jumps of 2 from the start 0 do not reach it/);
  assert.match(read({ to: 20, start: 0, jump: 2, count: true, readout: ['count'] }).problems.join('\n'), /readout names "count"/);
  assert.match(read({ to: 20, start: 0, jump: 2, count: true, readout: ['groups'] }).problems.join('\n'), /readout names "groups"/);
});

test('line count: a jump on a line in tens counts in numbers, ten gaps under one arc for a jump of 100', () => {
  const page = spec({ to: 1000, step: 10, labels: 100, start: 0, jump: 100, count: true }), s = presses(page, opening(page), 1, 3);
  assert.deepEqual(arcsOf(s).map(a => a.to - a.from), [10, 10, 10]);
  assert.deepEqual([countOf(page, s).join(', '), counts(page, s).jumps, counts(page, s).size], ['100, 200, 300', 3, 100]);
  assert.equal(jump(page, presses(page, opening(page), 1, 10), 1), null);
});

// Page 620 of section tens: a segment of sizes 1 and 10 with mixed, and pencils over the jumps.
const P620 = { to: 50, labels: 10, start: 0, jump: { segment: [1, 10], start: 10 }, mixed: true, count: true, groups: 'pencils', readout: ['jumps'] };

test('line count: page 620 links what it shows as it opens', () => {
  const page = spec(P620);
  assert.deepEqual(IDS.map(i => line.start(page, 'en', i)), ['0', '0', '10', '0', '–', '0', '0', '1', '0', '50']);
});

test('line count: on 620 a change of the size keeps the jumps, and every count of tens then ones reads its numbers', () => {
  const page = spec(P620), s0 = opening(page);
  for (let tens = 0; tens <= 5; tens++) for (let ones = 0; ones <= 50 - 10 * tens; ones++) {
    const s = presses(page, resize(presses(page, s0, 1, tens), 1, true), 1, ones), say = [...Array.from({ length: tens }, (_, i) => 10 * (i + 1)), ...Array.from({ length: ones }, (_, i) => 10 * tens + i + 1)];
    assert.deepEqual([counts(page, s).point, counts(page, s).jumps, countOf(page, s).join(', ') || '–', counts(page, s).groups, counts(page, s).size], [10 * tens + ones, tens + ones, say.join(', ') || '–', tens + ones, 1]);
    assert.deepEqual(groupsOf(page, s).map(g => g.size), [...Array(tens).fill(10), ...Array(ones).fill(1)]);
    // Jump right rests where a jump of 10 would pass 50, and works at the size 1 while the point is under 50.
    assert.equal(jump(page, resize(s, 10, true), 1) === null, 10 * tens + ones > 40, `${tens} tens and ${ones} ones at the size 10`);
    assert.equal(jump(page, s, 1) === null, 10 * tens + ones === 50, `${tens} tens and ${ones} ones at the size 1`);
  }
  // Jump left takes back the last jump, whatever its size, and then the one before.
  const mix = presses(page, resize(presses(page, s0, 1, 4), 1, true), 1, 6);
  const back = presses(page, mix, -1, 7);
  assert.deepEqual([counts(page, back).point, countOf(page, back).join(', '), groupsOf(page, back).map(g => g.size)], [30, '10, 20, 30', [10, 10, 10]]);
  // Without mixed a change of the size clears the jumps.
  assert.deepEqual([resize(mix, 10).hops, pointOfLine(page, resize(mix, 10))], [[], 0]);
});
const pointOfLine = (page, s) => counts(page, s).point;

test('line count: fields of a segment of sizes and of mixed out of place are told what to write', () => {
  const fails = (fields, words) => assert.match(read(fields).problems.join('\n'), words);
  fails({ ...P620, jump: { segment: [10, 1] } }, /write different sizes from the least to the greatest/);
  fails({ ...P620, jump: { segment: [1, 10], start: 5 } }, /jump.start is 5, write one of the sizes 1, 10/);
  fails({ ...P620, jump: { segment: [1, 60] }, groups: undefined }, /a size of 60, and the line has 50 gaps/);
  fails({ to: 100, step: 10, start: 0, jump: { segment: [10, 25] } }, /write sizes that are multiples of 10/);
  fails({ ...P620, jump: 10 }, /mixed keeps jumps of two sizes in one count, write jump as a segment or a stepper/);
  fails({ ...P620, groups: 'socks' }, /socks, which come in groups of 1 or 2, and a jump adds 10/);
  fails({ ...P620, to: 100, labels: 10 }, /a group of 1 over 3px of a 390px phone, and one object needs 5px/);
  fails({ to: 20, start: 5, jump: 4, mixed: true, undo: true, written: true }, /mixed and undo both take back jumps/);
});

test('line count: the goal land-on draws twos and tens, both ways, never 5 jumps, and the jumps reach every target', () => {
  const goal = GOALS['land-on'], c = { goal: 'land-on', size: [2, 10], back: true }, seen = new Set();
  assert.deepEqual(read({ challenge: c }).problems, []);
  for (let seed = 1; seed <= 400; seed++) {
    const t = goal.draw(c, {}, dice(seed)), page = { ...spec({ challenge: c }), ...goal.page(t) }, dir = t.back ? -1 : 1, n = Math.abs(t.target - t.start) / t.size;
    seen.add(`${t.size}${t.back ? 'back' : 'on'}${n}`);
    assert.ok([2, 10].includes(t.size) && n >= 2 && n <= 9 && n !== 5 && t.to === 10 * t.size && t.start === (t.back ? t.to : 0), JSON.stringify(t));
    let s = opening(page);
    for (let i = 0; i < n; i++) {
      assert.deepEqual(goal.holds({ checked: true, point: counts(page, s).point }, page, c, t), { done: false, note: 'short' });
      s = jump(page, s, dir);
    }
    assert.deepEqual(goal.holds({ checked: true, point: counts(page, s).point }, page, c, t), { done: true });
    assert.equal(countOf(page, s).at(-1), t.target);
    if (n < 9) assert.deepEqual(goal.holds({ checked: true, point: counts(page, jump(page, s, dir)).point }, page, c, t), { done: false, note: 'past' });
    assert.ok(![goal.hint(t).vars.first].flat().includes(t.target), 'the hint keeps the target back');
  }
  assert.equal(seen.size, 2 * 2 * 7, 'each size, each way and each count of jumps comes up');
});

test('line count: land-on reads its goal line, hint and notes with the numbers of its case', () => {
  const g = GOALS['land-on'], say = ({ key, vars }) => string('en', `line_${key}`, Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, Array.isArray(v) ? v.join(', ') : v])));
  const on = { size: 10, back: false, to: 100, start: 0, n: 7, target: 70 }, back = { size: 2, back: true, to: 20, start: 20, n: 2, target: 16 };
  assert.equal(say(g.goal(on)), 'Count in tens from 0 and land on 70, then press Check.');
  assert.equal(say(g.goal(back)), 'Count back in twos from 20 and land on 16, then press Check.');
  assert.equal(say(g.hint(on)), 'Press Jump right and say the count in tens at each jump: 10, 20, 30. Stop when you say 70.');
  assert.equal(say(g.hint(back)), 'Count back in twos from 20: say 18 at the first jump, and stop when you say 16.');
  assert.equal(say(g.hint({ size: 5, back: false, to: 50, start: 0, n: 2, target: 10 })), 'Count in fives from 0: say 5 at the first jump, and stop when you say 10.');
  assert.equal(say(g.hint({ size: 5, back: false, to: 50, start: 0, n: 3, target: 15 })), 'Press Jump right and say the count in fives at each jump: 5, 10. Stop when you say 15.');
  assert.equal(say(g.note(on, 'short')), 'The point was short of 70. Count the jumps again from the start.');
  assert.equal(say(g.note(on, 'past')), 'The point was past 70. Count the jumps again from the start.');
  const fails = (c, words) => assert.match(read({ challenge: { goal: 'land-on', ...c } }).problems.join('\n'), words);
  fails({ size: [3] }, /size is \[3\], write a list of sizes from 2, 5, 10/);
  assert.match(read({ to: 20, challenge: { goal: 'land-on', size: [2] } }).problems.join('\n'), /to is drawn by challenge.goal land-on/);
});

test('line count: the build checks the widest group of each look on a 390px phone, and passes a line it fits', () => {
  const problems = fields => read({ start: 0, count: true, ...fields }).problems.join('\n');
  assert.equal(problems({ to: 20, jump: 2, groups: 'socks' }), '');
  assert.match(problems({ to: 40, jump: 2, groups: 'socks' }), /a group of 2 over 16px.*write a shorter line$/);
  assert.equal(problems({ to: 20, jump: 2, groups: 'bikes' }), '');
  assert.match(problems({ to: 40, jump: 2, groups: 'bikes' }), /a group of 2 over 16px.*write a shorter line$/);
  assert.equal(problems({ to: 50, jump: 10, groups: 'counters' }), '');
  assert.match(problems({ to: 100, jump: 5, groups: 'counters' }), /a group of 5 over 16px.*write a shorter line or a jump of 10\n/);
  assert.equal(problems({ to: 50, labels: 10, jump: 10, groups: 'pencils' }), '');
  assert.match(problems({ to: 100, labels: 10, jump: { segment: [1, 10] }, groups: 'pencils' }), /a group of 1 over 3px.*one object needs 5px, write a shorter line$/);
});

// Page 310 of section fives: a hand over each jump of 5, and the count back to 0.
const P310 = { to: 50, labels: 10, start: 0, jump: 5, count: true, groups: 'hands', readout: ['groups'] };

test('line count: on 310 each jump of 5 adds a hand, and each jump back takes one away, at every jump', () => {
  const page = spec(P310), s0 = opening(page);
  assert.deepEqual(['start', 'point', 'size', 'jumps', 'count', 'groups'].map(i => line.start(page, 'en', i)), ['0', '0', '5', '0', '–', '0']);
  for (let j = 0; j <= 10; j++) {
    const s = presses(page, s0, 1, j);
    assert.deepEqual([counts(page, s).point, counts(page, s).groups, countOf(page, s).join(', ') || '–'], [5 * j, j, Array.from({ length: j }, (_, i) => 5 * (i + 1)).join(', ') || '–']);
    assert.deepEqual(groupsOf(page, s).map(g => [g.from, g.to]), Array.from({ length: j }, (_, i) => [5 * i, 5 * i + 5]));
    const back = presses(page, presses(page, s0, 1, 10), -1, 10 - j);
    assert.deepEqual([counts(page, back).point, counts(page, back).groups], [5 * j, j]);
  }
  assert.equal(jump(page, s0, -1), null);
  assert.equal(jump(page, presses(page, s0, 1, 10), 1), null);
  // The start of hands moves a whole hand at a time.
  assert.deepEqual([3, 7, 48].map(k => moveStart(page, s0, k).base), [5, 5, 50]);
  assert.match(read({ ...P310, start: 3 }).problems.join('\n'), /start is 3, and hands come whole in groups of 5/);
});

test('line count: land-on draws twos, fives and tens for 720, each size about a third of the time', () => {
  const goal = GOALS['land-on'], c = { goal: 'land-on', size: [2, 5, 10], back: true }, by = { 2: 0, 5: 0, 10: 0 };
  assert.deepEqual(read({ challenge: c }).problems, []);
  for (let seed = 1; seed <= 600; seed++) {
    const t = goal.draw(c, {}, dice(seed)), page = { ...spec({ challenge: c }), ...goal.page(t) }, n = Math.abs(t.target - t.start) / t.size;
    by[t.size]++;
    assert.equal(countOf(page, presses(page, opening(page), t.back ? -1 : 1, n)).at(-1), t.target);
  }
  for (const n of [2, 5, 10]) assert.ok(by[n] > 150, `${n} drawn ${by[n]} times in 600`);
});

// The pages of section hundreds: lines to 1000 in hundreds and in tens, flats of 100 and packs of paper.
const H = {
  410: { to: 1000, step: 100, start: 0, jump: 100, count: true, groups: 'counters', readout: ['point', 'groups'] },
  420: { from: 3, to: 993, step: 10, labels: [3, 103, 203, 303, 403, 503, 603, 703, 803, 903, 993], start: 863, jump: 100, count: true, readout: ['start', 'point'] },
  430: { to: 1000, step: 10, labels: 100, start: 520, jump: { segment: [10, 100], start: 10 }, count: true, readout: ['point', 'jumps'] },
  630: { to: 1000, step: 100, start: 0, jump: 100, count: true, groups: 'paper', readout: ['start', 'jumps', 'groups'] },
  810: { to: 20, start: 0, jump: 5, count: true, groups: 'counters', readout: ['point', 'groups'] },
};

test('line count: the pages of hundreds link what they show as they open, with 1000 written without a separator', () => {
  const at = (id, ids) => ids.map(i => line.start(spec(H[id]), 'en', i));
  assert.deepEqual(at(410, IDS), ['0', '0', '100', '0', '–', '0', '0', '100', '0', '1000']);
  assert.deepEqual(at(420, ['point', 'start', 'size', 'jumps', 'count', 'step', 'from', 'to']), ['863', '863', '100', '0', '–', '10', '3', '993']);
  assert.deepEqual(at(430, ['point', 'start', 'size', 'jumps', 'count', 'step', 'from', 'to']), ['520', '520', '10', '0', '–', '10', '0', '1000']);
  assert.deepEqual(at(630, IDS), ['0', '0', '100', '0', '–', '0', '0', '100', '0', '1000']);
  assert.deepEqual(at(810, IDS), ['0', '0', '5', '0', '–', '0', '0', '1', '0', '20']);
});

test('line count: 410 and 630 count in hundreds to 1000 with a flat or a pack over each jump, from every start', () => {
  for (const id of [410, 630]) {
    const page = spec(H[id]), s0 = opening(page);
    for (let k = 0; k <= 10; k++) {
      const s = moveStart(page, s0, k);
      for (let j = 0; j <= 10 - k; j++) {
        const t = presses(page, s, 1, j);
        assert.deepEqual([counts(page, t).point, counts(page, t).groups, counts(page, t).jumps, countOf(page, t).join(', ')], [100 * (k + j), k + j, j, Array.from({ length: j }, (_, i) => 100 * (k + i + 1)).join(', ')]);
      }
      assert.deepEqual([counts(page, presses(page, s, -1, k)).groups, groupsOf(page, presses(page, s, -1, k)).filter(g => g.gone).length], [0, k]);
    }
  }
  // 630 from 200 with five jumps: 7 packs in all.
  const p630 = spec(H[630]), s = presses(p630, moveStart(p630, opening(p630), 2), 1, 5);
  assert.deepEqual([counts(p630, s).start, counts(p630, s).point, counts(p630, s).jumps, counts(p630, s).groups, countOf(p630, s).join(', ')], [200, 700, 5, 7, '300, 400, 500, 600, 700']);
});

test('line count: on 420 the count in hundreds keeps the last two digits from every start, and rests at the ends', () => {
  const page = spec(H[420]), s0 = opening(page);
  assert.equal(countOf(page, presses(page, s0, -1, 8)).join(', '), '763, 663, 563, 463, 363, 263, 163, 63');
  assert.equal(jump(page, presses(page, s0, -1, 8), -1), null);
  for (let k = 0; k <= gapsOf(page); k++) {
    const s = moveStart(page, s0, k), start = 3 + 10 * k;
    for (const dir of [1, -1]) {
      const most = dir > 0 ? Math.floor((993 - start) / 100) : Math.floor((start - 3) / 100), t = presses(page, s, dir, most);
      assert.ok(countOf(page, t).every(n => n % 100 === start % 100), `from ${start}`);
      assert.equal(jump(page, t, dir), null, `from ${start} rests after ${most}`);
    }
  }
});

test('line count: on 430 ten jumps of 10 and one of 100 reach 620, and a change of the size clears the jumps', () => {
  const page = spec(H[430]), ten = presses(page, opening(page), 1, 10);
  assert.deepEqual([counts(page, ten).point, counts(page, ten).jumps, countOf(page, ten).join(', ')], [620, 10, '530, 540, 550, 560, 570, 580, 590, 600, 610, 620']);
  const hundred = resize(ten, 100);
  assert.deepEqual([counts(page, hundred).point, counts(page, hundred).jumps, counts(page, hundred).size], [520, 0, 100]);
  const one = jump(page, hundred, 1);
  assert.deepEqual([counts(page, one).point, counts(page, one).jumps, countOf(page, one).join(', ')], [620, 1, '620']);
});

test('line count: few-jumps draws starts under 100 and targets that take both sizes, both ways, all reached in nine jumps', () => {
  const goal = GOALS['few-jumps'], c = { goal: 'few-jumps', start: [11, 99], most: 9, back: true }, ways = new Set();
  assert.deepEqual(read({ challenge: c }).problems, []);
  for (let seed = 1; seed <= 400; seed++) {
    const t = goal.draw(c, {}, dice(seed)), page = { ...spec({ challenge: c }), ...goal.page(t) }, dir = t.back ? -1 : 1;
    ways.add(t.back);
    const low = Math.min(t.start, t.target), high = Math.max(t.start, t.target);
    assert.ok(low >= 11 && low <= 99 && high < 1000 && (high - low) % 10 === 0 && t.a >= 1 && t.b >= 1 && t.a + t.b <= 9, JSON.stringify(t));
    assert.ok(page.labels.includes(t.from) && page.labels.includes(t.to) && page.labels.every(n => (n - t.from) % 100 === 0 || n === t.to));
    // Jumps of 10 alone run out at nine jumps short of the target.
    let s = presses(page, opening(page), dir, 9);
    assert.equal(jump(page, s, dir), null, 'the button of the count\'s way rests at nine jumps');
    assert.deepEqual(goal.holds({ checked: true, point: counts(page, s).point, jumps: 9 }, page, c, t), { done: false, note: 'most' });
    // Hundreds and then tens reach it.
    s = presses(page, resize(presses(page, resize(opening(page), 100, true), dir, t.a), 10, true), dir, t.b);
    assert.deepEqual([counts(page, s).point, counts(page, s).jumps], [t.target, t.a + t.b]);
    assert.deepEqual(goal.holds({ checked: true, point: counts(page, s).point, jumps: t.a + t.b }, page, c, t), { done: true });
    const past = jump(page, s, dir);
    if (past) assert.equal(goal.holds({ checked: true, point: counts(page, past).point, jumps: t.a + t.b + 1 }, page, c, t).note, 'past');
  }
  assert.equal(ways.size, 2);
});

test('line count: few-jumps reads its goal line, hints and notes with the numbers of its case', () => {
  const g = GOALS['few-jumps'], say = ({ key, vars }) => string('en', `line_${key}`, Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, Array.isArray(v) ? v.join(', ') : v])));
  const on = { start: 35, target: 365, a: 3, b: 3, most: 9, back: false }, back = { start: 365, target: 35, a: 3, b: 3, most: 9, back: true };
  assert.equal(say(g.goal(on)), 'Jump from 35 to 365 in 9 jumps or fewer, then press Check.');
  assert.equal(say(g.hint(on)), 'Pick 100 and jump from 35 while you stay under 365: 135, 235, 335. Then pick 10 and jump until you say 365.');
  assert.equal(say(g.hint(back)), 'Pick 100 and jump back from 365 while you stay over 35: 265, 165, 65. Then pick 10 and jump back until you say 35.');
  assert.equal(say(g.note(on, 'most')), 'That was 9 jumps, and the point was short of 365. Start again, and jump in hundreds first.');
  assert.equal(say(g.note(on, 'short')), 'The point was short of 365. Count the jumps again from the start.');
  const fails = (c, words) => assert.match(read({ challenge: { goal: 'few-jumps', ...c } }).problems.join('\n'), words);
  fails({ start: [0, 99], most: 9 }, /start is \[0,99\], write the range of the start as \[low, high\] from 1 to 99/);
  fails({ start: [11, 99] }, /most is null, write the most jumps/);
});

// The line pages of adding-tens-and-ones: tags over each run of jumps of one size, and the written line of a count of
// two sizes.
const ADD = {
  240: { to: 100, labels: 10, start: 56, jump: 10, written: true, readout: ['jumps'] },
  320: { from: 30, to: 60, labels: 10, start: 34, jump: { segment: [1, 10], start: 10 }, mixed: true, totals: true, written: true, readout: ['point', 'jumps'] },
  420: { from: 30, to: 70, labels: 10, start: 38, jump: { stepper: [1, 10], start: 10 }, mixed: true, totals: true, written: true, readout: ['point', 'size'] },
  530: { from: 30, to: 80, labels: 10, start: 36, second: 73, flag: true, jump: { segment: [1, 10], start: 1 }, mixed: true, totals: true, written: 'difference', readout: ['point'] },
};
const tags = (page, s) => runsOf(page, s).map(r => `${r.dir > 0 ? '+' : '−'}${r.n}`);
const said = (page, s) => kitWords(writtenOf(page, s), String);

test('line count: 240 writes the tens its jumps add or take away from 56, at every jump', () => {
  const page = spec(ADD[240]), s0 = opening(page);
  assert.deepEqual(['point', 'written', 'jumps'].map(id => line.start(page, 'en', id)), ['56', '56 + 0 = 56', '0']);
  for (let j = -5; j <= 4; j++) {
    const s = presses(page, s0, Math.sign(j) || 1, Math.abs(j));
    assert.equal(said(page, s), j >= 0 ? `56 + ${10 * j} = ${56 + 10 * j}` : `56 − ${-10 * j} = ${56 + 10 * j}`);
    assert.equal(writtenOf(page, s).ids.b, null, 'the number between the signs is no count of jumps');
  }
  assert.equal(jump(page, presses(page, s0, 1, 4), 1), null);
});

test('line count: on 320, 420 and 530 a tag over each run of one size says what it adds, and the written line adds them up', () => {
  const p320 = spec(ADD[320]), s320 = page2(p320, opening(p320), [[10, 2], [1, 5]]);
  assert.deepEqual([tags(p320, s320), said(p320, s320), counts(p320, s320).jumps], [['+20', '+5'], '34 + 25 = 59', 7]);
  assert.deepEqual(tags(p320, jump(p320, s320, -1)), ['+20', '+4']);
  assert.deepEqual(tags(p320, presses(p320, s320, -1, 5)), ['+20']);
  const p420 = spec(ADD[420]), s420 = page2(p420, opening(p420), [[10, 2], [2, 1], [3, 1]]);
  assert.deepEqual([tags(p420, s420), said(p420, s420)], [['+20', '+2', '+3'], '38 + 25 = 63']);
  const p530 = spec(ADD[530]), s530 = page2(p530, opening(p530), [[1, 4], [10, 3], [1, 3]]);
  assert.deepEqual([tags(p530, s530), said(p530, s530), counts(p530, s530).jumps], [['+4', '+30', '+3'], '73 − 36 = 37', 10]);
  assert.equal(said(p530, jump(p530, s530, -1)), '73 − 36');
  // Jumps to the left make tags that take away.
  assert.deepEqual(tags(p320, page2(p320, moveStart(p320, opening(p320), 20), [[10, 1], [1, 3]].map(([n, k]) => [n, k, -1]))), ['−10', '−3']);
  assert.match(read({ ...ADD[320], mixed: false }).problems.join('\n'), /totals tags each run of jumps of one size.*write mixed: true/);
});
// page2 makes runs of jumps: each step picks a size and jumps k times, to the right or with -1 to the left.
function page2(page, s, steps) { for (const [n, k, dir = 1] of steps) s = presses(page, resize(s, n, true), dir, k); return s; }

// Page 140 of adding-tens-and-ones: jumps of one from 43 with the two steps of making ten.
const P140 = { from: 30, to: 50, labels: 10, start: 43, jump: true, written: 'ten', readout: ['jumps', 'to-ten', 'rest'] };

test('line count: written: ten writes the two steps once the jumps pass the ten, at every jump both ways', () => {
  const page = spec(P140), s0 = opening(page), ids = ['written-to-ten', 'written-rest', 'reading-to-ten', 'reading-rest', 'to-ten', 'rest'];
  assert.deepEqual(['point', 'written', ...ids].map(id => line.start(page, 'en', id)), ['43', '43 − 0 = 43', '–', '–', '–', '–', '–', '–']);
  assert.deepEqual(readoutsOf(page).filter(id => ['to-ten', 'rest', ...ids].includes(id)), ['to-ten', 'rest']);
  const link = (s, id) => { const l = stepsOf(page, s)?.[id.replace(/^(written|reading)-/, '')]; return l ? (id.startsWith('reading') ? kitReading(l, String, (k, v) => string('en', `hesap_${k}`, v)) : kitWords(l, String)) : '–'; };
  for (let j = 1; j <= 13; j++) {
    const s = presses(page, s0, -1, j), at = 43 - j;
    if (j <= 3) assert.deepEqual([link(s, 'written-to-ten'), counts(page, s)['to-ten']], ['–', null], `${j} back stops at or short of 40`);
    else assert.deepEqual([link(s, 'written-to-ten'), link(s, 'written-rest'), link(s, 'reading-rest'), counts(page, s)['to-ten'], counts(page, s).rest], ['43 − 3 = 40', `40 − ${j - 3} = ${at}`, `40 minus ${j - 3} is equal to ${at}`, 3, j - 3]);
  }
  // From 43 the jumps to the right reach 50, the end of this line, and stop on the ten, so they show no steps.
  for (let j = 1; j <= 7; j++) assert.deepEqual([link(presses(page, s0, 1, j), 'written-to-ten'), counts(page, presses(page, s0, 1, j))['to-ten']], ['–', null], `${j} right from 43`);
  // From 38 every jump to the right past 40 shows both steps.
  const p38 = spec({ ...P140, start: 38 }), linkOf = (s, id) => { const l = stepsOf(p38, s)?.[id]; return l ? kitWords(l, String) : '–'; };
  for (let j = 1; j <= 12; j++) {
    const s = presses(p38, opening(p38), 1, j);
    assert.deepEqual([linkOf(s, 'to-ten'), linkOf(s, 'rest'), counts(p38, s)['to-ten'], counts(p38, s).rest], j <= 2 ? ['–', '–', null, null] : ['38 + 2 = 40', `40 + ${j - 2} = ${38 + j}`, 2, j - 2], `${j} right from 38`);
  }
  // The readout to-ten is named for the way to the nearer ten until the first jump, then for the way of the jumps.
  assert.deepEqual([toTenWay(page, s0), toTenWay(p38, opening(p38)), toTenWay(page, presses(page, s0, 1, 2))], [-1, 1, 1]);
  assert.equal(line.start(p38, 'en', 'written'), '38 + 0 = 38', 'a start nearer the ten after adds');
  assert.equal(said(page, presses(page, s0, 1, 2)), '43 + 2 = 45', 'a jump to the right adds');
  // A start on a ten has no ten to make.
  const p40 = spec({ ...P140, start: 40 });
  assert.equal(stepsOf(p40, presses(p40, opening(p40), 1, 5)), null);
  assert.match(read({ ...P140, jump: 2 }).problems.join('\n'), /written: ten writes the steps of making ten for jumps of one from a start/);
});

// boxesOn lays a count's boxes out as the scene does on a 390px phone, and gives the numbers whose boxes show.
function boxesOn(page, s, W = PHONE) {
  const gap = gapOn(W - 2 * RING_ROOM, gapsOf(page), false), arcs = arcsOf(s), nums = countOf(page, s);
  const shown = countBoxes(arcs.map((a, i) => ({ words: String(nums[i]), x: a.to * gap, from: a.from * gap, len: Math.abs(a.to - a.from), down: a.dir < 0 })));
  return { nums: shown.kept.map(i => nums[i]), compact: shown.compact };
}

test('line count: on a phone 620 keeps the box of 40 that ends the tens, and the newest box of the ones beside it', () => {
  const page = spec(P620), tens = presses(page, opening(page), 1, 4);
  assert.deepEqual(boxesOn(page, tens).nums, [10, 20, 30, 40]);
  assert.deepEqual(boxesOn(page, jump(page, resize(tens, 1, true), 1)).nums, [10, 20, 30, 40]);
  assert.deepEqual(boxesOn(page, presses(page, resize(tens, 1, true), 1, 6)).nums, [10, 20, 30, 40, 46]);
  // A wide screen shows every box of the tens and more of the ones.
  assert.ok(boxesOn(page, presses(page, resize(tens, 1, true), 1, 6), 1000).nums.length > 5);
});

test('line count: boxes turn compact where a full box is wider than a jump, so 410 shows every hundred on a phone', () => {
  const p410 = spec(H[410]), ten = presses(p410, opening(p410), 1, 9);
  assert.deepEqual(boxesOn(p410, ten), { nums: [100, 200, 300, 400, 500, 600, 700, 800, 900], compact: true });
  const p110 = spec(PAGES[110]);
  assert.deepEqual(boxesOn(p110, presses(p110, opening(p110), 1, 7)), { nums: [2, 4, 6, 8, 10, 12, 14], compact: false });
  assert.equal(boxWidth('300', true) < boxWidth('300'), true);
});

test('line count: a change of the size with mixed takes a Check back, and keeps the jumps', () => {
  const page = spec(P620), s = { ...presses(page, opening(page), 1, 2), checked: true };
  const t = resize(s, 1, true);
  assert.deepEqual([t.checked, t.hops.length, t.size], [false, 2, 1]);
  assert.equal(jump(page, s, 1).checked, false, 'a jump takes a Check back as well');
});

test('line count: page 810 reads 20 and 4 groups after four jumps of 5, a row of 5 counters over each', () => {
  const page = spec(H[810]), s = presses(page, opening(page), 1, 4);
  assert.deepEqual(IDS.map(id => id === 'count' ? countOf(page, s).join(', ') : String(counts(page, s)[id])), ['20', '0', '5', '4', '5, 10, 15, 20', '4', '0', '1', '0', '20']);
  assert.deepEqual(groupsOf(page, s).map(g => g.size), [5, 5, 5, 5]);
  assert.equal(jump(page, s, 1), null);
});

test('line count: few-jumps labels each hundredth number from the left end once, the right end too', () => {
  const goal = GOALS['few-jumps'], c = { goal: 'few-jumps', start: [10, 10], most: 9 };
  for (let seed = 1; seed <= 40; seed++) {
    const p = goal.page(goal.draw(c, {}, dice(seed)));
    assert.deepEqual([new Set(p.labels).size, p.labels.at(-1), p.labels[0]], [p.labels.length, 1000, 0]);
  }
});

test('line count: 420 reads 58, 60 and 63 as the Contract has them, and its stepper jumps from 1 to 10', () => {
  const page = spec(ADD[420]), s0 = opening(page), at = s => ['point', 'size'].map(id => counts(page, s)[id]).concat(said(page, s));
  assert.deepEqual(['point', 'size', 'written'].map(id => line.start(page, 'en', id)), ['38', '10', '38 + 0 = 38']);
  const two = presses(page, s0, 1, 2), sixty = jump(page, resize(two, 2, true), 1), end = jump(page, resize(sixty, 3, true), 1);
  assert.deepEqual([at(two), at(sixty), at(end)], [[58, 10, '38 + 20 = 58'], [60, 2, '38 + 22 = 60'], [63, 3, '38 + 25 = 63']]);
  for (let n = 1; n <= 10; n++) assert.deepEqual(at(jump(page, resize(s0, n, true), 1)), [38 + n, n, `38 + ${n} = ${38 + n}`]);
  assert.deepEqual(tags(page, presses(page, resize(s0, 1, true), 1, 3)), ['+3']);
});

test('line count: a tag that would crowd the tag before it on the same side stands one row further from the line', () => {
  assert.deepEqual(tagRows([{ x: 0, w: 30, dir: 1 }, { x: 100, w: 30, dir: 1 }]), [0, 0]);
  assert.deepEqual(tagRows([{ x: 0, w: 30, dir: 1 }, { x: 20, w: 30, dir: 1 }, { x: 40, w: 30, dir: 1 }]), [0, 1, 0]);
  assert.deepEqual(tagRows([{ x: 0, w: 30, dir: 1 }, { x: 20, w: 30, dir: -1 }]), [0, 0], 'tags on two sides of the line never crowd');
  assert.deepEqual(tagRows([{ x: 0, w: 30, dir: 1 }, { x: 33, w: 30, dir: 1 }, { x: 34, w: 30, dir: 1 }]), [0, 1, 0]);
});

test('line count: a wrong Check on land-on and few-jumps takes the jumps back to the start and keeps the note', () => {
  assert.ok(GOALS['land-on'].restarts && GOALS['few-jumps'].restarts && !GOALS.place.restarts && !GOALS['jump-to'].restarts);
  const goal = GOALS['land-on'], c = { goal: 'land-on', size: [2] }, t = goal.draw(c, {}, dice(3)), page = { ...spec({ challenge: c }), ...goal.page(t) };
  const s = presses(page, opening(page), t.back ? -1 : 1, 1), r = goal.holds({ checked: true, point: counts(page, s).point, jumps: 1 }, page, c, t);
  const back = restart({ ...s, checked: true }, r.note);
  assert.deepEqual([r.note, counts(page, back).point, counts(page, back).jumps, back.missed, back.checked], ['short', t.start, 0, 'short', true]);
  // The next jump takes the Check back, so the note goes with it.
  assert.equal(jump(page, back, t.back ? -1 : 1).checked, false);
});

test('line count: on a phone 410 keeps all ten boxes to 1000, raising the one a wider neighbour crowds', () => {
  const p410 = spec(H[410]), ten = presses(p410, opening(p410), 1, 10), gap = gapOn(PHONE - 2 * RING_ROOM, gapsOf(p410), false), arcs = arcsOf(ten);
  const shown = countBoxes(arcs.map((a, i) => ({ words: String(countOf(p410, ten)[i]), x: a.to * gap, from: a.from * gap, len: 1, down: false })));
  assert.deepEqual(shown.kept.map(i => countOf(p410, ten)[i]), [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000]);
  assert.equal(shown.raised.length, 1);
  // The short jumps of 1 on 620 stay hidden rather than raised.
  const p620 = spec(P620);
  assert.deepEqual(boxesOn(p620, presses(p620, resize(presses(p620, opening(p620), 1, 4), 1, true), 1, 6)).nums, [10, 20, 30, 40, 46]);
});

test('line count: land-on and few-jumps give their line the way the count goes, so it keeps room on that side alone', () => {
  for (const [name, c] of [['land-on', { goal: 'land-on', size: [2, 5, 10], back: true }], ['few-jumps', { goal: 'few-jumps', start: [11, 99], most: 9, back: true }]]) {
    const ways = new Set();
    for (let seed = 1; seed <= 60; seed++) { const t = GOALS[name].draw(c, {}, dice(seed)), p = GOALS[name].page(t); assert.equal(p.way, t.back ? -1 : 1); ways.add(p.way); }
    assert.deepEqual([...ways].sort(), [-1, 1], `${name} draws both ways`);
  }
});
