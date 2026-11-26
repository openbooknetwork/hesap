// Checks the line-up scene of the measure family: what its Node half accepts, what the reading shows as each object
// moves across its whole range, how a drop trades places, and that the goal in-order draws orderings the places reach.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import measure from '../src/families/measure/index.mjs';
import { opening, spanOf, atOf, drop, bend, lined, compare, readingWords, misplaced, orderWords, placesOf, hasTray, things, SNAP } from '../src/families/measure/line-up-model.js';
import { GOALS } from '../src/families/measure/goals.js';
import { meander, reachOf, rulerMarks } from '../src/families/measure/figures.js';
import { string } from '../src/node.mjs';
import { dice } from '../src/kit/random.js';

function read(fields) {
  const problems = [], ctx = { fail: (at, words) => problems.push(words) };
  let data = null;
  try { data = measure.read({ scene: 'line-up', ...fields }, { at: 'page.yaml' }, ctx).data; } catch (err) { problems.push(err.message); }
  return { data, problems };
}
const spec = fields => { const r = read(fields); assert.deepEqual(r.problems, []); return r.data; };
const T = (key, vars) => string('en', `measure_${key}`, vars);
const said = (page, s) => readingWords(page, s, T, 'en') ?? '–';

// The pages of section side-by-side, as their Contract writes them.
const PAGES = {
  sofa: { look: 'rooms', objects: [{ kind: 'sofa', length: 85 }], spaces: [{ kind: 'doorway', length: 90 }] },
  ribbons: { objects: [{ kind: 'ribbon', length: 30, place: 1, at: 18 }, { kind: 'ribbon', length: 40, place: 2, at: 6 }], reading: true },
  snakes: { objects: [{ kind: 'snake', length: 36, place: 1, bent: true }, { kind: 'snake', length: 36, place: 2 }], reading: true },
  children: { look: 'floor', objects: [{ kind: 'child', length: 120, place: 1 }, { kind: 'child', length: 114, place: 3 }], boxes: [0, 0, 20], reading: true },
  widths: { objects: [{ kind: 'box', length: 36, place: 1, fixed: true }, { kind: 'book', length: 30 }], words: 'wide', reading: true },
  order: { objects: [{ kind: 'stick', length: 25 }, { kind: 'crayon', length: 10 }, { kind: 'straw', length: 21 }, { kind: 'pencil', length: 18 }], order: 'shortest-first' },
  challenge: { challenge: { goal: 'in-order', kind: 'ribbon', objects: [4, 6], length: [12, 60], apart: 3, order: ['shortest-first', 'longest-first'] } },
  ribbons4: { challenge: { goal: 'in-order', kind: 'ribbon', objects: [4, 4], length: [12, 60], apart: 4, order: ['shortest-first', 'longest-first'] } },
};

test('line-up: the family lists the scene', () => assert.deepEqual(measure.scenes, ['line-up', 'ruler', 'sort']));

test('line-up: the pages of side-by-side read, and the reading starts at a dash', () => {
  for (const [name, fields] of Object.entries(PAGES)) assert.deepEqual(read(fields).problems, [], name);
  for (const name of ['ribbons', 'snakes', 'children', 'widths']) assert.equal(measure.start(spec(PAGES[name]), 'en', 'reading'), '–', name);
  for (const name of ['sofa', 'order', 'challenge']) assert.equal(measure.start(spec(PAGES[name]), 'en', 'reading'), null, name);
  assert.equal(measure.start(spec(PAGES.ribbons), 'tr', 'reading'), '–');
});

test('line-up: two objects of one kind carry letters, and others their kind', () => {
  const page = spec(PAGES.ribbons);
  assert.deepEqual(page.objects.map(o => [o.letter, o.id]), [['A', 'ribbon-a'], ['B', 'ribbon-b']]);
  assert.deepEqual(spec(PAGES.widths).objects.map(o => [o.letter, o.id]), [[null, 'box'], [null, 'book']]);
  assert.deepEqual([placesOf(page), hasTray(page), placesOf(spec(PAGES.widths)), hasTray(spec(PAGES.widths)), placesOf(spec(PAGES.children))], [2, false, 2, true, 3]);
});

test('line-up: on 120 the reading is a dash at every place of the ribbons until both start ends are on the start line', () => {
  const page = spec(PAGES.ribbons), span = spanOf(page);
  assert.equal(span, 60);
  for (let a = 0; a <= span - 30; a++) for (let b = 0; b <= span - 40; b++) {
    const s = { ...opening(page), at: [a, b] };
    assert.equal(said(page, s), a === 0 && b === 0 ? 'Ribbon B is longer than ribbon A.' : '–', `${a}, ${b}`);
  }
});

test('line-up: a start end snaps onto the start line within 16 pixels, and stays on the bench', () => {
  const page = spec(PAGES.ribbons), k = 5;
  assert.deepEqual([atOf(page, 0, 0, k), atOf(page, 0, SNAP / k, k), atOf(page, 0, SNAP / k + 0.2, k), atOf(page, 0, -9, k)], [0, 0, 3, 0]);
  assert.deepEqual([atOf(page, 0, 7.4, k), atOf(page, 0, 7.6, k), atOf(page, 0, 99, k), atOf(page, 1, 99, k)], [7, 8, 30, 20]);
});

test('line-up: on 130 the reading follows each tap and each slide of the snakes', () => {
  const page = spec(PAGES.snakes), s = opening(page), span = spanOf(page);
  assert.equal(said(page, s), '–');
  const straight = bend(s, 0);
  assert.equal(said(page, straight), 'Snake A and snake B are the same length.');
  assert.equal(said(page, bend(straight, 0)), '–');
  for (let a = 0; a <= span - 36; a++) assert.equal(said(page, drop(page, straight, 1, 1, a)), a ? '–' : 'Snake A and snake B are the same length.');
});

test('line-up: a bent object keeps its length and reaches less far', () => {
  for (const len of [60, 150, 300]) {
    const flat = meander(len, 0, 70), bent = meander(len, 1, 70);
    assert.ok(Math.abs(reachOf(flat) - len) < 1e-9);
    const along = bent.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - bent[i].x, p.y - bent[i].y), 0);
    assert.ok(Math.abs(along - len) < 1e-9, `${len} long along its bends`);
    assert.ok(reachOf(bent) < len * 0.9 && reachOf(bent) > len * 0.7, `${len} reaches ${reachOf(bent)}`);
  }
});

test('line-up: on 140 a child moves to every place, swaps with the other and stands on the box', () => {
  const page = spec(PAGES.children), s = opening(page);
  assert.deepEqual(s.place, [0, 2]);
  const at = [0, 1, 2].map(p => drop(page, s, 1, p));
  assert.deepEqual(at.map(t => t.place), [[2, 0], [0, 1], [0, 2]]);
  assert.deepEqual(at.map(t => said(page, t)), ['–', 'Child A is taller than child B.', '–']);
  assert.deepEqual([0, 1, 2].map(p => lined(page, drop(page, s, 0, p), 0)), [true, true, false]);
});

test('line-up: on 150 the box stays, and the book is wider than nothing until it lies at the start line', () => {
  const page = spec(PAGES.widths), s = opening(page), span = spanOf(page);
  assert.deepEqual(s.place, [0, null]);
  assert.equal(said(page, s), '–');
  assert.equal(drop(page, s, 0, 1, 0), s, 'a fixed object stays');
  assert.equal(drop(page, s, 1, 0, 0), s, 'a drop on the fixed object\'s place changes nothing');
  for (let a = 0; a <= span - 30; a++) assert.equal(said(page, drop(page, s, 1, 1, a)), a ? '–' : 'The box is wider than the book.');
  assert.equal(said(page, drop(page, drop(page, s, 1, 1, 0), 1, null)), '–');
});

test('line-up: on 160 the places run in order once every one holds its object', () => {
  const page = spec(PAGES.order), s = opening(page);
  assert.deepEqual(orderWords(page, 'shortest-first'), ['shortest', 'longest']);
  const floor = spec({ look: 'floor', objects: [{ kind: 'child', length: 120, place: 1 }, { kind: 'plant', length: 60, place: 2 }, { kind: 'tower', length: 90, place: 3 }], boxes: [0, 0, 0], order: 'shortest-first' });
  const wide = spec({ objects: [{ kind: 'box', length: 30 }, { kind: 'book', length: 20 }, { kind: 'box', length: 40 }], words: 'wide', order: 'longest-first' });
  assert.deepEqual([orderWords(floor, 'shortest-first'), orderWords(wide, 'shortest-first'), orderWords(wide, 'longest-first'), orderWords(page, 'longest-first')].map(w => w.map(k => T(k))),
    [['Shortest', 'Tallest'], ['Narrowest', 'Widest'], ['Widest', 'Narrowest'], ['Longest', 'Shortest']]);
  assert.deepEqual(misplaced(page, s, 'shortest-first'), { full: false });
  // crayon 10, pencil 18, straw 21, stick 25, listed as stick, crayon, straw, pencil
  let t = s;
  for (const [i, p] of [[1, 0], [3, 1], [2, 2], [0, 3]]) t = drop(page, t, i, p, 0);
  assert.equal(misplaced(page, t, 'shortest-first'), null);
  assert.deepEqual(misplaced(page, t, 'longest-first'), { full: true, k: 0 });
  const traded = drop(page, t, 2, 1, 4);
  assert.deepEqual([traded.place, traded.at], [[3, 0, 1, 2], [0, 0, 4, 0]]);
  assert.deepEqual(misplaced(page, traded, 'shortest-first'), { full: true, k: 1 });
});

test('line-up: the goal in-order draws ribbons apart enough in the places, and swapping them into order reaches every draw', () => {
  const page = spec(PAGES.challenge), c = page.challenge, goal = GOALS['in-order'];
  const counts = new Set(), orders = new Set();
  for (let seed = 1; seed <= 400; seed++) {
    const t = goal.draw(c, page, dice(seed)), drawn = { ...page, ...goal.page(t) }, sorted = [...t.lengths].sort((a, b) => a - b);
    counts.add(t.lengths.length); orders.add(t.order);
    assert.ok(t.lengths.length >= 4 && t.lengths.length <= 6);
    assert.ok(sorted[0] >= 12 && sorted.at(-1) <= 60, JSON.stringify(t));
    sorted.slice(1).forEach((l, i) => assert.ok(l - sorted[i] >= 3, JSON.stringify(t)));
    let s = { ...opening(drawn), checked: true };
    assert.deepEqual(s.place, t.lengths.map((_, i) => i), 'ribbon A in place 1 and on down');
    assert.ok(t.at.every(a => a >= 3 && a <= 12) && t.at.length === t.lengths.length, JSON.stringify(t));
    assert.equal(goal.holds(s, page, c, t).note, 'line', 'the ribbons start off the start line');
    const lined = { ...s, at: s.at.map(() => 0) };
    assert.deepEqual(goal.holds(lined, page, c, t), { done: false, note: 'order' }, 'lined up, the places start in neither order');
    assert.ok(t.lengths.every((l, i) => l + t.at[i] <= spanOf(drawn)));
    const rank = t.lengths.map((l, i) => [l, i]).sort((a, b) => t.order === 'shortest-first' ? a[0] - b[0] : b[0] - a[0]);
    rank.forEach(([, i], p) => { s = { ...drop(drawn, s, i, p, seed % 7), checked: true }; });
    assert.deepEqual(goal.holds(s, page, c, t), seed % 7 ? { done: false, note: 'line' } : { done: true }, 'in order and off the line');
    rank.forEach(([, i], p) => { s = { ...drop(drawn, s, i, p, 0), checked: true }; });
    assert.deepEqual(goal.holds(s, page, c, t), { done: true }, JSON.stringify(t));
    assert.deepEqual(goal.holds({ ...s, checked: false }, page, c, t), { done: false });
    const [i0, i1] = [s.place.indexOf(1), s.place.indexOf(2)], swapped = { ...drop(drawn, s, i0, 2, 0), checked: true };
    assert.equal(swapped.place[i1], 1);
    assert.deepEqual(goal.holds(swapped, page, c, t), { done: false, note: 'order' }, 'the note names no pair');
    assert.equal(goal.reach(page, c, t), null);
  }
  assert.deepEqual([[...counts].sort(), [...orders].sort()], [[4, 5, 6], ['longest-first', 'shortest-first']]);
});

test('line-up: the four ribbons of 710 stand at least 4 cm apart and spread over the whole range', () => {
  const page = spec(PAGES.ribbons4), c = page.challenge, goal = GOALS['in-order'], gaps = [], longest = [], shortest = [];
  for (let seed = 1; seed <= 400; seed++) {
    const t = goal.draw(c, page, dice(seed)), sorted = [...t.lengths].sort((a, b) => a - b);
    assert.equal(t.lengths.length, 4);
    sorted.slice(1).forEach((l, i) => { assert.ok(l - sorted[i] >= 4, JSON.stringify(t)); gaps.push(l - sorted[i]); });
    shortest.push(sorted[0]); longest.push(sorted[3]);
  }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  // A spread draw puts the four ends about 10 cm apart on average, the shortest low and the longest high.
  assert.ok(mean(gaps) > 8, `mean gap ${mean(gaps)}`);
  assert.ok(mean(shortest) < 25 && mean(longest) > 47, `${mean(shortest)}, ${mean(longest)}`);
});

test('line-up: the strings of a challenge read with the numbers of the case', () => {
  assert.equal(T('goal-in-order-shortest-first', { things: T('kinds-ribbon') }), 'Put the ribbons in order of length, from shortest to longest.');
  assert.equal(T('note-in-order-line', { thing: T('kind-ribbon') }), 'Line every ribbon up at the start line first.');
  assert.equal(T('note-in-order-order', { things: T('kinds-ribbon') }), 'The ribbons are not in order of length yet.');
  assert.equal(T('hint-in-order-shortest-first', { thing: T('kind-ribbon') }), 'First slide every ribbon to the start line. Then the ribbon whose other end reaches least far goes first.');
});

test('line-up: a page with a field out of place is told what to write', () => {
  const fails = (fields, words) => assert.match(read(fields).problems.join('\n'), words);
  const two = [{ kind: 'ribbon', length: 30, place: 1 }, { kind: 'ribbon', length: 40, place: 2 }];
  fails({ objects: [two[0]] }, /holds 2 to 6 things/);
  fails({ objects: [{ kind: 'child', length: 30, place: 1 }, two[1]] }, /the bench look draws/);
  fails({ objects: [{ ...two[0], at: 70 }, two[1]] }, /the bench reaches 90 cm/);
  fails({ objects: [two[0], { ...two[1], place: 1 }] }, /give each object its own place/);
  fails({ objects: [two[0], { ...two[1], place: 3 }] }, /places 1 to 2/);
  fails({ objects: [{ kind: 'pencil', length: 20, place: 1, bent: true }, two[1]] }, /a ribbon or a snake/);
  fails({ objects: [{ kind: 'ribbon', length: 20, fixed: true }, two[1]] }, /is fixed, give it a place/);
  fails({ objects: two, words: 'wide' }, /words: wide compares widths/);
  fails({ objects: two, words: 'tall' }, /words: tall belongs to the floor/);
  fails({ objects: [...two, { kind: 'pencil', length: 20 }], reading: true }, /reading compares two objects, a string/);
  fails({ objects: [...two, { kind: 'pencil', length: 30 }], order: 'shortest-first' }, /different lengths/);
  fails({ objects: two, reading: true, readout: ['reading'] }, /which the figure writes/);
  fails({ objects: two, boxes: [0, 0] }, /boxes belongs to the floor/);
  fails({ look: 'floor', objects: [{ kind: 'child', length: 120, place: 1 }, { kind: 'plant', length: 60, place: 2 }] }, /boxes is missing/);
  fails({ look: 'floor', objects: [{ kind: 'child', length: 220, place: 1 }, { kind: 'plant', length: 60, place: 2 }], boxes: [0, 0] }, /a height on the floor look is from 20 to 180/);
  fails({ look: 'floor', objects: [{ kind: 'child', length: 120, place: 1, at: 3 }, { kind: 'plant', length: 60, place: 2 }], boxes: [0, 0] }, /at belongs to the bench/);
  fails({ look: 'rooms', objects: [{ kind: 'sofa', length: 85 }], spaces: [] }, /the rooms hold 1 or 2 spaces/);
  fails({ look: 'rooms', objects: [{ kind: 'sofa', length: 85, place: 1 }], spaces: [{ kind: 'doorway', length: 90 }] }, /place belongs to the bench/);
  fails({ look: 'rooms', objects: [{ kind: 'sofa', length: 85 }], spaces: [{ kind: 'doorway', length: 90 }], reading: true }, /write string: true/);
  fails({ challenge: { goal: 'in-order', objects: [4, 7], length: [12, 60] } }, /from 3 to 6/);
  fails({ challenge: { goal: 'in-order', objects: [4, 6], length: [12, 20] } }, /holds no 6 lengths 3 cm apart/);
  fails({ challenge: { goal: 'in-order', objects: [4, 6], length: [12, 60], order: ['up'] } }, /order is \["up"\]/);
  fails({ challenge: { goal: 'in-order', objects: [4, 6], length: [12, 60] }, reading: true }, /gives the answer of challenge.goal in-order away/);
  fails({ challenge: { goal: 'nope' } }, /the goals are in-order/);
});

test('line-up: a ruler numbers every mark while marks stand 20px apart, else every fifth', () => {
  const wide = rulerMarks(0, 15, 24), close = rulerMarks(0, 15, 12), broken = rulerMarks(3, 12, 30, [5, 10]);
  assert.deepEqual([wide.length, wide.every(m => m.shows), wide[15].x], [16, true, 360]);
  assert.deepEqual(close.filter(m => m.shows).map(m => m.n), [0, 5, 10, 15]);
  assert.deepEqual(close.filter(m => m.long).map(m => m.n), [0, 5, 10, 15]);
  assert.deepEqual([broken[0].n, broken[0].x, broken.filter(m => m.shows).map(m => m.n)], [3, 0, [5, 10]]);
  assert.deepEqual(rulerMarks(0, 4, 30, 'none').filter(m => m.shows), []);
});

test('line-up: things letters A to F and leaves a lone kind without one', () => {
  const six = things(Array.from({ length: 6 }, () => ({ kind: 'ribbon', length: 10 })));
  assert.deepEqual(six.map(o => o.letter).join(''), 'ABCDEF');
  assert.deepEqual(compare({ reading: true, look: 'bench', objects: things([{ kind: 'box', length: 9 }, { kind: 'box', length: 12 }]) }, { place: [0, 1], at: [0, 0], bent: [false, false] }), { key: 'reading-longer', a: 1, b: 0 });
});
