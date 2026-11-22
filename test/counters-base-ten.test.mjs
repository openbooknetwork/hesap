// Checks the base ten scene of the counters family: what its Node half accepts, what each link shows as a page opens
// and after each change, and where the rods and the cubes lie at every count the controls reach.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import counters from '../src/families/counters/index.mjs';
import { firstOf, opening, counts, textOf, bundled, canBundle, canAdd, canBreak, canSwap, waysOf, lineOf, said, reachOf, cellsOf, still, scatter, ways, spots, mixed, kinds, U, ROD } from '../src/families/counters/base-ten-model.js';
import { generator } from '../src/kit/random.js';
import { named } from '../src/kit/format.js';
import { string } from '../src/node.mjs';

function read(fields) {
  const problems = [], ctx = { fail: (at, words) => problems.push(words) };
  let data = null;
  try { data = counters.read({ scene: 'base-ten', ...fields }, { at: 'page.yaml' }, ctx).data; } catch (err) { problems.push(err.message); }
  return { data, problems };
}
const spec = fields => { const r = read(fields); assert.deepEqual(r.problems, []); return r.data; };
const start = (fields, ids) => ids.map(id => counters.start(spec(fields), 'en', id));
const PAGES = {
  110: { look: 'jar', chart: false, tens: 0, ones: 60, bundle: true, readout: ['tens'] },
  120: { chart: false, tens: 5, ones: 2, tap: 'tag', readout: ['count'] },
  130: { chart: false, tens: 4, ones: 6, tap: 'tag', mix: true, readout: ['count'] },
};

// layout gives where every piece lies for a page and a state, in each way the figure can be set out.
function layouts(page, state, order = null, seed = 'page') {
  const reach = reachOf(page), cells = cellsOf(reach.ones, still(page)), sc = scatter(seed, cells);
  return ways(reach, cells).map(way => ({ way, cells, ...spots(way, cells, sc, { tens: state.tens, order, cell: [...Array(state.ones).keys()] }) }));
}
// Every piece lies inside its way, no two cubes overlap, and no cube lies on a rod.
function apart({ way, cells, rods, cubes }, what) {
  const box = { x0: 0, y0: 0, x1: way.w, y1: way.h };
  for (const r of rods) assert.ok(r.x - U / 2 >= box.x0 && r.x + U / 2 <= box.x1 && r.y - ROD / 2 >= cells.top - 1 && r.y + ROD / 2 <= box.y1, `${what}: a rod at ${r.x}, ${r.y} lies outside ${way.w} by ${way.h}`);
  for (const c of cubes) assert.ok(c.x - U / 2 >= box.x0 && c.x + U / 2 <= box.x1 && c.y - U / 2 >= box.y0 && c.y + U / 2 <= box.y1, `${what}: a cube at ${c.x}, ${c.y} lies outside`);
  for (let i = 0; i < cubes.length; i++) for (let j = i + 1; j < cubes.length; j++) assert.ok(Math.abs(cubes[i].x - cubes[j].x) >= U || Math.abs(cubes[i].y - cubes[j].y) >= U, `${what}: cubes ${i} and ${j} overlap`);
  for (const c of cubes) for (const r of rods) assert.ok(Math.abs(c.x - r.x) >= U || Math.abs(c.y - r.y) >= ROD / 2 + U / 2, `${what}: a cube lies on a rod`);
  for (let i = 0; i < rods.length; i++) for (let j = i + 1; j < rods.length; j++) assert.ok(Math.abs(rods[i].x - rods[j].x) >= cells.pitch - 1e-6 || Math.abs(rods[i].y - rods[j].y) >= ROD, `${what}: rods ${i} and ${j} overlap`);
}

test('base-ten: the family lists the scene', () => assert.ok(counters.scenes.includes('base-ten')));

test('base-ten: the pages of ten-ones link their counts as they open', () => {
  assert.deepEqual(start(PAGES[110], ['number', 'tens', 'ones', 'count']), ['60', '0', '60', null]);
  assert.deepEqual(start(PAGES[120], ['name', 'tens-and-ones']), ['fifty-two', '5 tens and 2 ones']);
  assert.deepEqual(start(PAGES[120], ['number', 'tens', 'ones', 'count']), ['52', '5', '2', '0']);
  assert.deepEqual(start(PAGES[130], ['number', 'tens', 'ones', 'count']), ['46', '4', '6', '0']);
});

test('base-ten: a page with a field out of place is told what to write', () => {
  const fails = (fields, words) => assert.match(read(fields).problems.join('\n'), words);
  fails({ look: 'jar', ones: 60, bundle: true }, /write chart: false/);
  fails({ chart: false, look: 'jar', ones: 60 }, /write bundle: true/);
  fails({ chart: false, look: 'jar', ones: 60, bundle: true, tap: 'tag' }, /tap belongs to the blocks look/);
  fails({ chart: false, look: 'jar', ones: { stepper: [10, 60] }, bundle: true }, /tens and ones as numbers/);
  fails({ chart: false, tens: 10 }, /from 0 to 9/);
  fails({ chart: false, ones: 100 }, /from 0 to 99/);
  fails({ ones: 30 }, /from 0 to 29, the ones column holds 29/);
  fails({ chart: false, tens: 9, ones: 10 }, /reach 100/);
  fails({ chart: false, tens: { stepper: [1, 9] }, ones: { stepper: [0, 10] } }, /reach 100/);
  fails({ chart: false, tens: { stepper: [3, 5], start: 7 } }, /start between them/);
  fails({ chart: false }, /hold nothing/);
  fails({ chart: false, tens: 5, ones: 10, tap: 'tag' }, /at most 9 rods and 9 cubes/);
  fails({ chart: false, ones: 12, tap: 'tag', bundle: true }, /bundle changes the pieces/);
  fails({ chart: false, ones: { stepper: [0, 20] }, bundle: true }, /bundle would change the blocks under a stepper/);
  fails({ chart: false, tens: 4, ones: 6, tap: 'tag', supply: true }, /supply changes the pieces/);
  fails({ chart: false, tens: 4, tap: 'tag', mix: true }, /tens and ones from 1 up/);
  fails({ chart: false, ones: 6, bundle: true }, /bundle needs 10 cubes/);
  fails({ chart: false, tens: 4, ones: 6, tap: 'tag', readout: ['found'] }, /reads out number, tens, ones, name, tens-and-ones, tens-digit, ones-digit, tens-value, ones-value, count$/m);
  fails({ chart: false, tens: 4, ones: 6, readout: ['count'] }, /reads out number, tens, ones, name, tens-and-ones, tens-digit, ones-digit, tens-value, ones-value$/m);
  fails({ tens: 4, ones: 6, tap: 'tag' }, /write chart: false/);
  fails({ tens: 4, ones: 6, mix: true }, /write chart: false/);
  fails({ chart: false, tens: 4, ones: 6, tap: 'break' }, /leave chart out/);
  for (const f of ['swap', 'list']) fails({ chart: false, tens: 4, ones: 6, [f]: true }, new RegExp(`${f} belongs to the place value chart`));
  fails({ chart: false, tens: 4, ones: 6, values: true }, /values belongs to the place value chart/);
  fails({ chart: false, tens: 4, ones: 6, digits: true }, /digits counts the columns/);
  fails({ tens: 4, ones: 12, swap: true }, /keep tens and ones at 9 or less/);
  fails({ tens: 4, ones: 2, swap: true, supply: true }, /supply would let a column pass 9/);
  fails({ tens: 4, ones: 12, values: 'cards' }, /keep ones at 9 or less/);
  fails({ tens: 4, ones: 2, values: 'cards', tap: 'break' }, /tap would let a column pass 9/);
  fails({ tens: 2, ones: 3, list: true }, /write tap: break and bundle: true/);
  fails({ tens: 2, ones: 3, list: true, tap: 'break', bundle: true, written: true }, /written leaves the list/);
  fails({ look: 'florist', chart: false, tens: 2, ones: 8 }, /florist look is a place value chart/);
  fails({ look: 'shop', tens: 0, ones: 0, supply: true }, /write supply: \{ tens, ones \}/);
  fails({ tens: 0, ones: 0, supply: { tens: 3, ones: 2 } }, /write look: shop or supply: true/);
  fails({ look: 'shop', supply: { tens: 3, ones: 40 } }, /pencils from 0 to 29/);
  fails({ tens: 2, ones: 3, order: 37 }, /order is the slip of a customer at the shop/);
  assert.deepEqual(read({ chart: false, supply: true, bundle: true, number: true }).problems, []);
});

test('base-ten: each stepper links its count at every step, with every piece in its place', () => {
  const page = spec({ chart: false, tens: { stepper: [0, 9], start: 1 }, ones: { stepper: [0, 9], start: 4 }, number: true, readout: ['number', 'tens', 'ones'] });
  assert.deepEqual(reachOf(page), { tens: 9, ones: 9 });
  for (let tens = 0; tens <= 9; tens++) for (let ones = 0; ones <= 9; ones++) {
    const { lines, ...plain } = counts(page, { tens, ones, said: 0 });
    assert.deepEqual(plain, { number: tens * 10 + ones, tens, ones, 'tens-digit': tens, 'ones-digit': ones, 'tens-value': tens * 10, 'ones-value': ones });
    for (const l of layouts(page, { tens, ones })) { assert.equal(l.rods.length, tens); assert.equal(l.cubes.length, ones); apart(l, `${tens} tens and ${ones} ones in ${l.way.bands} bands`); }
  }
  // A page of many cubes keeps them apart too, at its lowest and its highest count.
  const many = spec({ chart: false, ones: { stepper: [0, 99], start: 40 } });
  for (const ones of [0, 1, 40, 99]) for (const l of layouts(many, { tens: 0, ones })) apart(l, `${ones} ones in ${l.way.bands} bands`);
  const teens = spec({ chart: false, tens: 1, ones: { stepper: [1, 9], start: 6 } });
  assert.deepEqual([1, 6, 9].map(ones => counts(teens, { tens: 1, ones, said: 0 }).number), [11, 16, 19]);
});

test('base-ten: each press of the jar ties ten pencils into a bundle and keeps the number', () => {
  const page = spec(PAGES[110]);
  let s = opening(page);
  const seen = [];
  while (canBundle(s)) { s = bundled(s); seen.push(counts(page, s)); }
  assert.deepEqual(seen.map(c => [c.tens, c.ones, c.number]), [[1, 50, 60], [2, 40, 60], [3, 30, 60], [4, 20, 60], [5, 10, 60], [6, 0, 60]]);
  assert.equal(bundled(s), s, 'the button rests once the jar is empty');
  assert.deepEqual(reachOf(page), { tens: 6, ones: 60 });
  // Nine rods take no tenth, and the supply stops at 9 rods and 99 in all.
  assert.equal(canBundle({ tens: 9, ones: 9 }), false);
  assert.equal(canBundle({ tens: 8, ones: 19 }), true);
  assert.deepEqual([canAdd({ tens: 9, ones: 0 }, 'rod'), canAdd({ tens: 8, ones: 19 }, 'rod'), canAdd({ tens: 8, ones: 9 }, 'rod'), canAdd({ tens: 9, ones: 9 }, 'cube'), canAdd({ tens: 0, ones: 98 }, 'cube')], [false, false, true, false, true]);
});

test('base-ten: a tap gives the next number, ten more for a rod and one more for a cube', () => {
  const page = spec(PAGES[120]), run = kinds => kinds.reduce((out, k) => [...out, said(out.at(-1) ?? 0, k)], []);
  const rodsFirst = run(['rod', 'rod', 'rod', 'rod', 'rod', 'cube', 'cube']);
  assert.deepEqual(rodsFirst, [10, 20, 30, 40, 50, 51, 52]);
  assert.deepEqual(rodsFirst.map(n => counts(page, { tens: 5, ones: 2, said: n }).count), rodsFirst);
  assert.deepEqual(run(['cube', 'rod']), [1, 11]);
  assert.deepEqual(run(['rod', 'rod', 'rod', 'rod', 'cube', 'cube', 'cube', 'cube', 'cube', 'cube']), [10, 20, 30, 40, 41, 42, 43, 44, 45, 46]);
  // Every order of the taps ends on the number the blocks show.
  const rnd = generator(7);
  for (let i = 0; i < 50; i++) { const order = [...Array(4).fill('rod'), ...Array(6).fill('cube')].sort(() => rnd() - 0.5); assert.equal(run(order).at(-1), 46); }
});

test('base-ten: a mix sets the rods among the cubes in a new order every time', () => {
  const page = spec(PAGES[130]), cells = cellsOf(reachOf(page).ones), rnd = generator(3);
  let before = null;
  for (let i = 0; i < 200; i++) {
    const order = mixed(4, cells.cols, before, rnd);
    assert.equal(order.filter(k => k === 'r').length, 4);
    assert.notEqual(order.join(''), kinds(4, cells.cols).join(''), 'the rods no longer all stand first');
    assert.notEqual(order.join(''), before?.join(''), 'a mix changes the order');
    for (const l of layouts(page, { tens: 4, ones: 6 }, order, `mix-${i}`)) apart(l, `mix ${i} in ${l.way.bands} bands`);
    before = order;
  }
});

test('base-ten: the teens pages link the number, its name and its tens and ones at every step', () => {
  const words = (page, st) => ['number', 'name', 'tens-and-ones'].map(id => textOf(id, counts(page, { ...st, said: 0 }), { int: String, name: named('en').name, S: (key, vars) => string('en', `counters_${key}`, vars) }));
  const p210 = spec({ chart: false, tens: 1, ones: { stepper: [1, 9], start: 6 }, number: true, name: true, readout: ['tens-and-ones'] });
  assert.deepEqual(start({ chart: false, tens: 1, ones: { stepper: [1, 9], start: 6 }, number: true, name: true }, ['number', 'tens', 'ones', 'name', 'tens-and-ones']), ['16', '1', '6', 'sixteen', '1 ten and 6 ones']);
  const teens = ['eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  for (let ones = 1; ones <= 9; ones++) assert.deepEqual(words(p210, { tens: 1, ones }), [String(10 + ones), teens[ones - 1], `1 ten and ${ones} one${ones === 1 ? '' : 's'}`]);
  const p220 = spec({ chart: false, tens: { stepper: [1, 9], start: 1 }, ones: { stepper: [0, 9], start: 4 }, number: true, name: true, readout: ['tens-and-ones'] });
  assert.deepEqual(start({ chart: false, tens: { stepper: [1, 9], start: 1 }, ones: { stepper: [0, 9], start: 4 }, number: true, name: true }, ['number', 'name', 'tens-and-ones']), ['14', 'fourteen', '1 ten and 4 ones']);
  for (let tens = 1; tens <= 9; tens++) for (let ones = 0; ones <= 9; ones++) {
    const [n, name, tao] = words(p220, { tens, ones });
    assert.equal(n, String(10 * tens + ones)); assert.equal(name, named('en').name(10 * tens + ones));
    assert.equal(tao, `${tens} ten${tens === 1 ? '' : 's'} and ${ones} one${ones === 1 ? '' : 's'}`);
  }
  assert.deepEqual(words(p220, { tens: 4, ones: 0 }), ['40', 'forty', '4 tens and 0 ones']);
  assert.deepEqual(words(p220, { tens: 4, ones: 1 }), ['41', 'forty-one', '4 tens and 1 one']);
  // The steppers set the blocks, which take no tap, so they stand close and the widest way of the range is 9 rods and
  // the cells of 9 cubes, 30 units each, in one band.
  assert.ok(still(p220) && !still(spec({ chart: false, tens: 5, ones: 2, tap: 'tag' })));
  assert.deepEqual(ways(reachOf(p220), cellsOf(9, true))[0], { bands: 1, cap: 360, w: 360, h: 220 });
  for (const tens of [1, 9]) for (const ones of [0, 9]) for (const l of layouts(p220, { tens, ones })) apart(l, `220 at ${tens} tens and ${ones} ones in ${l.way.bands} bands`);
});

test('base-ten: the chart holds 9 rods and 29 cubes in their columns, the cubes in rows of five', async () => {
  const { rodSpot, cubeSpot, TW, OW, CH0: CH, CELL } = await import('../src/families/counters/base-ten-figures.js');
  const rods = Array.from({ length: 9 }, (_, i) => rodSpot(i)), cubes = Array.from({ length: 29 }, (_, i) => cubeSpot(i));
  for (const r of rods) assert.ok(r.x - U / 2 >= 0 && r.x + U / 2 <= TW && r.y - ROD / 2 >= 0 && r.y + ROD / 2 <= CH);
  for (const c of cubes) assert.ok(c.x - U / 2 >= 0 && c.x + U / 2 <= OW && c.y - U / 2 >= 0 && c.y + U / 2 <= CH);
  for (let i = 0; i < 29; i++) for (let j = i + 1; j < 29; j++) assert.ok(Math.abs(cubes[i].x - cubes[j].x) >= U || Math.abs(cubes[i].y - cubes[j].y) >= U);
  assert.deepEqual([0, 4, 5].map(i => cubeSpot(i).y === cubeSpot(0).y), [true, true, false], 'a row holds five cubes');
  assert.ok(cubeSpot(10).y - cubeSpot(9).y > CELL, 'a gap follows each ten');
});

test('base-ten: the chart pages of two-digits link the digits, which follow the number, and the counts, which follow the blocks', () => {
  const ids = ['number', 'tens', 'ones', 'tens-digit', 'ones-digit', 'tens-and-ones'];
  const words = (page, st) => ids.map(id => textOf(id, counts(page, { ...st, said: 0 }), { int: String, name: named('en').name, S: (key, vars) => string('en', `counters_${key}`, vars) }));
  assert.deepEqual(start({ tens: 2, ones: 6, supply: true, number: true, readout: ['tens-and-ones'] }, ids), ['26', '2', '6', '2', '6', '2 tens and 6 ones']);
  const p320 = spec({ tens: { stepper: [0, 9], start: 2 }, ones: { stepper: [0, 9], start: 8 }, number: true, name: true });
  assert.deepEqual(start({ tens: { stepper: [0, 9], start: 2 }, ones: { stepper: [0, 9], start: 8 }, number: true, name: true }, [...ids, 'name']), ['28', '2', '8', '2', '8', '2 tens and 8 ones', 'twenty-eight']);
  for (let tens = 0; tens <= 9; tens++) for (let ones = 0; ones <= 9; ones++) assert.deepEqual(words(p320, { tens, ones }).slice(0, 5), [String(10 * tens + ones), String(tens), String(ones), String(tens), String(ones)]);
  // 330: a tenth cube makes 10 ones and a ones digit of 0, and a bundle keeps the number.
  const p330 = spec({ tens: 5, ones: 9, supply: true, bundle: true, number: true, readout: ['tens-and-ones'] });
  assert.deepEqual(words(p330, { tens: 5, ones: 9 }), ['59', '5', '9', '5', '9', '5 tens and 9 ones']);
  assert.deepEqual(words(p330, { tens: 5, ones: 10 }), ['60', '5', '10', '6', '0', '5 tens and 10 ones']);
  assert.deepEqual(words(p330, bundled({ tens: 5, ones: 10 })), ['60', '6', '0', '6', '0', '6 tens and 0 ones']);
  assert.deepEqual([canAdd({ tens: 6, ones: 28 }, 'cube', 29), canAdd({ tens: 6, ones: 29 }, 'cube', 29), canAdd({ tens: 9, ones: 9 }, 'cube', 29)], [true, false, false]);
  assert.deepEqual(start({ tens: 8, ones: 6, values: 'cards', name: true }, [...ids, 'name']), ['86', '8', '6', '8', '6', '8 tens and 6 ones', 'eighty-six']);
});

test('base-ten: the pages of place link the values, the written line and its words, and a swap trades the digits', () => {
  const ids = ['number', 'tens-digit', 'ones-digit', 'tens-value', 'ones-value', 'written', 'reading'];
  const S = (key, vars) => string('en', `counters_${key}`, vars), K = (key, vars) => string('en', `hesap_${key}`, vars);
  const words = (page, st, which = ids) => which.map(id => textOf(id, counts(page, { ...st, said: 0 }), { int: String, name: named('en').name, S, K }));
  const p410 = spec({ tens: { stepper: [0, 9], start: 7 }, ones: { stepper: [0, 9], start: 0 }, number: true, values: true });
  assert.deepEqual(start({ tens: { stepper: [0, 9], start: 7 }, ones: { stepper: [0, 9], start: 0 }, number: true, values: true }, ids.slice(0, 5)), ['70', '7', '0', '70', '0']);
  for (let tens = 0; tens <= 9; tens++) for (let ones = 0; ones <= 9; ones++) assert.deepEqual(words(p410, { tens, ones }, ids.slice(3, 5)), [String(10 * tens), String(ones)]);
  // 420: a swap trades the rods and the cubes, and swaps back.
  const p420 = spec({ tens: 1, ones: 7, swap: true, number: true, name: true, values: true, readout: ['tens-and-ones'] });
  assert.deepEqual(words(p420, { tens: 7, ones: 1 }, ['number', 'tens-value', 'ones-value', 'name', 'tens-and-ones']), ['71', '70', '1', 'seventy-one', '7 tens and 1 one']);
  assert.deepEqual([canSwap({ tens: 9, ones: 9 }), canSwap({ tens: 3, ones: 12 })], [true, false]);
  // 430: the line stays through every mix.
  assert.deepEqual(start({ chart: false, tens: 5, ones: 6, mix: true, number: true, written: true, readout: ['tens-value', 'ones-value'] }, ids), ['56', '5', '6', '50', '6', '50 + 6 = 56', '50 plus 6 is equal to 56']);
  // 610: each bunch tied changes the values and the line and keeps the number and its digits.
  const p610 = { look: 'florist', tens: 2, ones: 28, bundle: true, values: true, written: true, readout: ['tens', 'ones'] };
  assert.deepEqual(start(p610, ids), ['48', '4', '8', '20', '28', '20 + 28 = 48', '20 plus 28 is equal to 48']);
  let s = opening(spec(p610));
  const seen = [];
  while (canBundle(s)) { s = bundled(s); seen.push(words(spec(p610), s).slice(0, 6)); }
  assert.deepEqual(seen, [['48', '4', '8', '30', '18', '30 + 18 = 48'], ['48', '4', '8', '40', '8', '40 + 8 = 48']]);
});

test('base-ten: a break keeps the number, the list logs each way, and the shop counts its shelf', () => {
  const S = (key, vars) => string('en', `counters_${key}`, vars), K = (key, vars) => string('en', `hesap_${key}`, vars);
  const words = (page, st, ids) => ids.map(id => textOf(id, counts(page, { said: 0, ...st }), { int: String, name: named('en').name, S, K }));
  const broken = st => ({ ...st, tens: st.tens - 1, ones: st.ones + 10 });
  // 510: two breaks from 32, and a third that the ones column has no room for.
  const p510 = spec({ tens: 3, ones: 2, tap: 'break', bundle: true, number: true, readout: ['tens', 'ones', 'number'] });
  const ids = ['tens', 'ones', 'number', 'tens-and-ones', 'tens-digit', 'ones-digit'];
  let st = opening(p510);
  assert.deepEqual(words(p510, st, ids), ['3', '2', '32', '3 tens and 2 ones', '3', '2']);
  st = broken(st); assert.deepEqual(words(p510, st, ids), ['2', '12', '32', '2 tens and 12 ones', '3', '2']);
  assert.ok(canBreak(st)); st = broken(st); assert.deepEqual(words(p510, st, ids), ['1', '22', '32', '1 ten and 22 ones', '3', '2']);
  assert.equal(canBreak(st), false, 'a third break would pass 29 cubes');
  assert.deepEqual([canBreak({ tens: 0, ones: 5 }), canBreak({ tens: 1, ones: 19 }), canBreak({ tens: 1, ones: 20 })], [false, true, false]);
  // 520: the ways of 23, and the number of rows found.
  assert.deepEqual([waysOf(23), waysOf(32), waysOf(99), waysOf(7), waysOf(40)], [[2, 1, 0], [3, 2, 1], [9, 8, 7], [0], [4, 3, 2]]);
  const p520 = spec({ tens: 2, ones: 3, tap: 'break', bundle: true, number: true, list: true, readout: ['tens', 'ones', 'found'] });
  assert.deepEqual(start({ tens: 2, ones: 3, tap: 'break', bundle: true, number: true, list: true }, ['found', 'tens-value', 'ones-value']), ['1', '20', '3']);
  assert.deepEqual(words(p520, { tens: 0, ones: 23, ways: new Set([2, 1, 0]) }, ['found', 'tens-and-ones', 'written']), ['3', '0 tens and 23 ones', '0 + 23 = 23']);
  // 620: the order, the tray and the shelf.
  const p620 = { look: 'shop', tens: 0, ones: 0, supply: { tens: 6, ones: 2 }, order: 37, tap: 'break', number: true, readout: ['order', 'number', 'supply-tens', 'supply-ones'] };
  assert.deepEqual(start(p620, ['order', 'number', 'tens', 'ones', 'supply-tens', 'supply-ones']), ['37', '0', '0', '0', '6', '2']);
  assert.deepEqual(words(spec(p620), { tens: 3, ones: 7, shelf: { tens: 2, ones: 5 } }, ['number', 'tens', 'ones', 'supply-tens', 'supply-ones']), ['37', '3', '7', '2', '5']);
  // 810: the line follows each break.
  const p810 = { tens: 6, ones: 4, tap: 'break', bundle: true, number: true, name: true, written: true, readout: ['tens-and-ones'] };
  assert.deepEqual(start(p810, ['number', 'name', 'written', 'reading', 'tens-and-ones']), ['64', 'sixty-four', '60 + 4 = 64', '60 plus 4 is equal to 64', '6 tens and 4 ones']);
  assert.deepEqual(words(spec(p810), { tens: 5, ones: 14 }, ['written', 'reading', 'tens-and-ones']), ['50 + 14 = 64', '50 plus 14 is equal to 64', '5 tens and 14 ones']);
});

test('base-ten: the columns and the cards have names a screen reader reads, and the links follow the supply over its range', async () => {
  const { columnKey, cardsLabel } = await import('../src/families/counters/base-ten-model.js');
  const { fill } = await import('../src/kit/format.js');
  const name = (look, k, n) => fill(string('en', `counters_${look}-${columnKey(k, n)}`) ?? string('en', `counters_bt-${columnKey(k, n)}`), { n: String(n) });
  assert.deepEqual([name('blocks', 'tens', 4), name('blocks', 'tens', 1), name('blocks', 'ones', 0), name('blocks', 'ones', 29)], ['Tens column, 4 rods', 'Tens column, 1 rod', 'Ones column, 0 cubes', 'Ones column, 29 cubes']);
  assert.deepEqual([name('florist', 'tens', 2), name('shop', 'ones', 1)], ['Bucket, 2 bunches', 'Pencils in the tray, 1 pencil']);
  for (const n of [0, 1, 7, 99]) for (const k of ['tens', 'ones']) assert.doesNotMatch(name('blocks', k, n), /undefined|\{n\}/);
  assert.deepEqual([cardsLabel({ tens: 8, ones: 6 }, false, String), cardsLabel({ tens: 8, ones: 6 }, true, String), cardsLabel({ tens: 0, ones: 6 }, false, String), cardsLabel({ tens: 4, ones: 0 }, false, String)], ['80 6', '86', '6', '40 0']);
  // 310: the supply puts from 0 to 29 cubes in the ones column beside 0 to 9 rods, up to 99.
  const p310 = spec({ tens: 2, ones: 6, supply: true, number: true, readout: ['tens-and-ones'] });
  const ids = ['number', 'tens', 'ones', 'tens-digit', 'ones-digit', 'tens-value', 'ones-value'];
  for (let tens = 0; tens <= 9; tens++) for (let ones = 0; ones <= 29; ones++) {
    if (tens * 10 + ones > 99) { assert.equal(canAdd({ tens, ones: ones - 1 }, 'cube', 29) && tens * 10 + ones - 1 < 99, false); continue; }
    const n = tens * 10 + ones;
    assert.deepEqual(ids.map(id => textOf(id, counts(p310, { tens, ones, said: 0 }), { int: String, name: named('en').name, S: () => '', K: () => '' })),
      [n, tens, ones, Math.floor(n / 10), n % 10, tens * 10, ones].map(String));
  }
  assert.equal(canAdd({ tens: 2, ones: 29 }, 'cube', 29), false);
});

test('base-ten: every drawn target of the three goals is open as the page starts and reached by the page controls', async () => {
  const { BASE_TEN_GOALS: G, goalKey, noteKey, doneKey } = await import('../src/families/counters/base-ten-goals.js');
  const { dice } = await import('../src/kit/random.js');
  const f = { int: String, S: (key, vars) => string('en', `counters_${key}`, vars) };
  const say = (key, vars) => { const t = f.S(key, vars); assert.ok(t && !/\{\w+\}|undefined/.test(t), `${key} reads ${t}`); return t; };
  const pages = { 'build-number': { goal: 'build-number', number: [11, 99] }, 'show-with-ones': { goal: 'show-with-ones', number: [21, 99], ones: [10, 29] }, 'fill-order': { goal: 'fill-order', order: [31, 79], short: [1, 2] } };
  for (const [name, c] of Object.entries(pages)) {
    const g = G[name];
    assert.equal(g.problem(c), null);
    for (let seed = 1; seed <= 400; seed++) {
      const t = g.draw(c, {}, dice(seed)), start = { checked: true, ...g.start(t) };
      assert.equal(g.holds(start, {}, c, t).done, false, `${name} ${JSON.stringify(t)} is solved as the page opens`);
      assert.equal(g.reach?.(null, c, t) ?? null, null);
      // The answer the plan names, reached with the page's own moves.
      let answer;
      if (name === 'build-number') answer = { tens: Math.floor(t.number / 10), ones: t.number % 10 };
      if (name === 'show-with-ones') { let s = { ...g.start(t) }; while (s.ones < t.ones) s = { tens: s.tens - 1, ones: s.ones + 10 }; assert.ok(s.tens >= 0 && s.ones <= 29); answer = s; }
      if (name === 'fill-order') { answer = { tens: t.packs, ones: t.order - 10 * t.packs }; assert.ok(answer.ones <= t.pencils && answer.ones <= 29 && t.packs >= 1); }
      assert.equal(g.holds({ checked: true, ...answer }, {}, c, t).done, true, `${name} ${JSON.stringify(t)}`);
      assert.equal(g.holds({ checked: false, ...answer }, {}, c, t).done, false, 'the goal holds only after Check');
      const w = g.words(c, t, f, answer);
      say(goalKey(name, t), w); say(g.hint(t), w);
      if (name !== 'build-number') say(doneKey(name, t, answer), w);
    }
  }
  // The notes, in the reader's own numbers.
  const t = { number: 47 }, w = s => G['build-number'].words(null, t, f, s);
  const note = s => { const r = G['build-number'].holds({ checked: true, ...s }, {}, null, t); return r.done ? 'done' : say(noteKey('build-number', r.note), w(s)); };
  assert.deepEqual([note({ tens: 5, ones: 2 }), note({ tens: 3, ones: 8 }), note({ tens: 3, ones: 17 }), note({ tens: 4, ones: 7 })],
    ['The tens column has too many rods.', 'The tens column has too few rods.', 'The ones column holds 10 cubes or more. Bundle ten ones into a ten.', 'done']);
  assert.equal(note({ tens: 4, ones: 9 }), 'The ones column has too many cubes.');
  assert.equal(say(doneKey('build-number'), w({ tens: 4, ones: 7 })), '47 is 4 tens and 7 ones.');
  assert.equal(say(G['build-number'].hint(t), w({ tens: 0, ones: 0 })), '47 is 4 tens and 7 ones. Put 4 rods in the tens column and 7 cubes in the ones column.');
  const sw = G['show-with-ones'], u = { number: 57, ones: 17 }, ws = s => sw.words(null, u, f, s);
  assert.equal(say(noteKey('show-with-ones', sw.holds({ checked: true, tens: 5, ones: 7 }, {}, null, u).note), ws({ tens: 5, ones: 7 })), 'The ones column holds 7 ones, and you need 17. Break a ten to get more ones.');
  assert.equal(say(noteKey('show-with-ones', sw.holds({ checked: true, tens: 3, ones: 27 }, {}, null, u).note), ws({ tens: 3, ones: 27 })), 'The ones column holds 27 ones, and you need 17. Bundle ten ones into a ten.');
  assert.equal(say(sw.hint(u), ws({})), '17 ones are 7 ones and 10 more. Break 1 ten into ten ones.');
  assert.equal(say(sw.hint({ number: 74, ones: 24 }), sw.words(null, { number: 74, ones: 24 }, f, {})), '24 ones are 4 ones and 20 more. Break 2 tens, each into ten ones.');
  assert.equal(say(doneKey('show-with-ones'), ws({ tens: 4, ones: 17 })), '57 is 5 tens and 7 ones, and also 4 tens and 17 ones.');
  const fo = G['fill-order'], o = { order: 43, short: 2, packs: 2, pencils: 25 }, wo = s => fo.words(null, o, f, s);
  assert.equal(say(goalKey('fill-order', o), wo({})), 'A customer asks for 43 pencils, and the shelf has only 2 packs. Fill the order, then press Check.');
  assert.equal(say(fo.hint(o), wo({})), 'The 2 packs make 20. 43 needs 23 more, so put the 2 packs and 23 pencils in the tray.');
  assert.equal(say(fo.hint({ order: 43, packs: 3 }), fo.words(null, { order: 43, packs: 3 }, f, {})), 'The 3 packs make 30. 43 needs 13 more, so put the 3 packs and 13 pencils in the tray.');
  assert.equal(say(noteKey('fill-order', fo.holds({ checked: true, tens: 2, ones: 27 }, {}, null, o).note), wo({ tens: 2, ones: 27 })), 'The tray holds more pencils than the order. Count on from what the packs make.');
  assert.equal(say(noteKey('fill-order', fo.holds({ checked: true, tens: 0, ones: 1 }, {}, null, o).note), wo({ tens: 0, ones: 1 })), 'The tray holds fewer pencils than the order. Count on from what the packs make.');
  assert.equal(say(doneKey('fill-order', o, { tens: 2, ones: 23 }), wo({ tens: 2, ones: 23 })), '2 packs and 23 pencils make 43 pencils.');
  assert.equal(say(fo.hint({ order: 25, packs: 1 }), fo.words(null, { order: 25, packs: 1 }, f, {})), 'The 1 pack makes 10. 25 needs 15 more, so put the pack and 15 pencils in the tray.');
});

test('base-ten: a challenge page leaves the blocks to its goal and offers no link', () => {
  const fails = (fields, words) => assert.match(read(fields).problems.join('\n'), words);
  assert.deepEqual(read({ challenge: { goal: 'build-number', number: [11, 99] } }).problems, []);
  assert.deepEqual(read({ look: 'shop', challenge: { goal: 'fill-order', order: [31, 79], short: [1, 2] } }).problems, []);
  fails({ tens: 3, challenge: { goal: 'build-number', number: [11, 99] } }, /tens is set by challenge.goal build-number/);
  fails({ readout: ['number'], challenge: { goal: 'build-number', number: [11, 99] } }, /give the challenge's answer away/);
  fails({ challenge: { goal: 'fill-order', order: [31, 79], short: [1, 2] } }, /write look: shop/);
  fails({ challenge: { goal: 'show-with-ones', number: [21, 99], ones: [10, 40] } }, /write the ones to show as \[low, high\] from 10 to 29/);
  fails({ challenge: { goal: 'build', number: [11, 99] } }, /the goals are build-number, show-with-ones, fill-order/);
  assert.equal(counters.start(spec({ challenge: { goal: 'build-number', number: [11, 99] } }), 'en', 'number'), null);
});

test('base-ten: a second number joins the first, from a stepper or from blocks waiting, with the steps of making ten', () => {
  const S = (key, vars) => string('en', `counters_${key}`, vars) ?? string('en', `hesap_${key}`, vars), K = (key, vars) => string('en', `hesap_${key}`, vars);
  const words = (page, st, ids) => ids.map(id => textOf(id, counts(page, { said: 0, ...st }), { int: String, name: named('en').name, S, K }));
  const ids = ['first', 'second', 'waiting', 'sum', 'number', 'tens', 'ones', 'written', 'reading'];
  // 110: the batch waits, joins, and fills a packet.
  const p110 = { look: 'bakery', tens: 6, ones: 7, waiting: 8, bundle: true, written: true, readout: ['waiting', 'tens', 'ones', 'number'] };
  assert.deepEqual(start(p110, ids), ['67', '0', '8', '67', '67', '6', '7', '67 + 8', '67 plus 8']);
  assert.deepEqual(words(spec(p110), { tens: 6, ones: 15, second: 8, waiting: 0 }, ids), ['67', '8', '0', '75', '75', '6', '15', '67 + 8 = 75', '67 plus 8 is equal to 75']);
  assert.deepEqual(words(spec(p110), { tens: 7, ones: 5, second: 8, waiting: 0 }, ids), ['67', '8', '0', '75', '75', '7', '5', '67 + 8 = 75', '67 plus 8 is equal to 75']);
  // 120: every step of the stepper.
  const p120 = spec({ tens: 2, ones: 3, second: { stepper: [0, 7], start: 5 }, number: true, written: true, readout: ['tens-digit', 'ones-digit'] });
  assert.deepEqual(start({ tens: 2, ones: 3, second: { stepper: [0, 7], start: 5 }, number: true, written: true }, ['first', 'second', 'sum', 'number', 'tens', 'ones', 'tens-digit', 'ones-digit', 'written']), ['23', '5', '28', '28', '2', '8', '2', '8', '23 + 5 = 28']);
  for (let v = 0; v <= 7; v++) assert.deepEqual(words(p120, { tens: 2, ones: 3 + v, second: v, waiting: 0 }, ['sum', 'number', 'tens-digit', 'ones-digit', 'written']), [String(23 + v), String(23 + v), String(Math.floor((23 + v) / 10)), String((23 + v) % 10), `23 + ${v} = ${23 + v}`]);
  // 130: the steps show once every cube has joined, and stay after the bundle.
  const p130 = { tens: 3, ones: 8, waiting: 5, bundle: true, number: true, written: 'ten', readout: ['waiting', 'to-ten', 'rest'] };
  const steps = ['to-ten', 'rest', 'written-to-ten', 'written-rest', 'reading-to-ten', 'reading-rest'];
  assert.deepEqual(start(p130, ['waiting', 'written', ...steps]), ['5', '38 + 5', '–', '–', '–', '–', '–', '–']);
  for (let joined = 1; joined < 5; joined++) assert.deepEqual(words(spec(p130), { tens: 3, ones: 8 + joined, second: joined, waiting: 5 - joined }, steps), ['–', '–', '–', '–', '–', '–']);
  const done = ['2', '3', '38 + 2 = 40', '40 + 3 = 43', '38 plus 2 is equal to 40', '40 plus 3 is equal to 43'];
  assert.deepEqual(words(spec(p130), { tens: 3, ones: 13, second: 5, waiting: 0 }, steps), done);
  assert.deepEqual(words(spec(p130), { tens: 4, ones: 3, second: 5, waiting: 0 }, steps), done);
  // A second number that reaches the ten and stops there writes no steps.
  assert.deepEqual(words(spec({ tens: 3, ones: 8, waiting: 2, number: true, written: 'ten' }), { tens: 3, ones: 10, second: 2, waiting: 0 }, ['to-ten', 'written-to-ten']), ['–', '–']);
  const fails = (fields, words_) => assert.match(read(fields).problems.join('\n'), words_);
  fails({ tens: 3, ones: 8, waiting: 15, written: 'ten' }, /second or waiting from 1 to 9/);
  fails({ look: 'bakery', tens: 3, ones: 8 }, /write waiting/);
  fails({ chart: false, tens: 3, ones: 8, waiting: 5 }, /on the place value chart/);
  fails({ tens: 3, ones: 8, second: 4, waiting: 5 }, /leave second out/);
  fails({ tens: 3, ones: 8, second: { stepper: [0, 9] }, bundle: true }, /bundle would change the blocks under the stepper of second/);
});

test('base-ten: tens added one rod at a time read ten more and ten less, and a take away leaves the first number written', () => {
  const S = (key, vars) => string('en', `counters_${key}`, vars) ?? string('en', `hesap_${key}`, vars), K = (key, vars) => string('en', `hesap_${key}`, vars);
  const words = (page, st, ids) => ids.map(id => textOf(id, counts(page, { said: 0, ...st }), { int: String, name: named('en').name, S, K }));
  const f210 = { tens: 2, ones: 6, second: { tens: { stepper: [0, 7], start: 0 }, ones: 0 }, number: true, written: true, readout: ['sum', 'ten-more', 'ten-less'] };
  assert.deepEqual(start(f210, ['first', 'second', 'sum', 'number', 'tens', 'ones', 'tens-digit', 'ones-digit', 'ten-more', 'ten-less', 'written', 'reading']),
    ['26', '0', '26', '26', '2', '6', '2', '6', '36', '16', '26 + 0 = 26', '26 plus 0 is equal to 26']);
  const p210 = spec(f210);
  for (let k = 0; k <= 7; k++) {
    const n = 26 + 10 * k;
    assert.deepEqual(words(p210, { tens: 2 + k, ones: 6, second: 10 * k }, ['sum', 'ten-more', 'ten-less', 'written']), [String(n), n + 10 <= 100 ? String(n + 10) : '–', String(n - 10), `26 + ${10 * k} = ${n}`]);
  }
  assert.deepEqual(words(spec({ tens: 0, ones: 4, number: true }), { tens: 0, ones: 4 }, ['ten-more', 'ten-less']), ['14', '–']);
  assert.deepEqual(words(spec({ tens: 9, ones: 0, number: true }), { tens: 9, ones: 0 }, ['ten-more', 'ten-less']), ['100', '80']);
  const f230 = { tens: 7, ones: 3, take: true, number: true, written: true, readout: ['second', 'left'] };
  assert.deepEqual(start(f230, ['first', 'second', 'left', 'number', 'tens', 'ones', 'tens-digit', 'ones-digit', 'written', 'reading']),
    ['73', '0', '73', '73', '7', '3', '7', '3', '73 − 0 = 73', '73 minus 0 is equal to 73']);
  for (let k = 0; k <= 7; k++) assert.deepEqual(words(spec(f230), { tens: 7 - k, ones: 3, second: 10 * k }, ['left', 'number', 'written']), [String(73 - 10 * k), String(73 - 10 * k), `73 − ${10 * k} = ${73 - 10 * k}`]);
  assert.deepEqual(words(spec(f230), { tens: 3, ones: 2, second: 41 }, ['written']), ['73 − 41 = 32']);
  assert.deepEqual(start({ tens: 7, ones: 3, take: true, second: 12 }, ['second', 'left', 'tens', 'ones']), ['12', '61', '6', '1']);
  const fails = (fields, w) => assert.match(read(fields).problems.join('\n'), w);
  fails({ tens: 7, ones: 3, take: true, second: 15 }, /without a break/);
  fails({ chart: false, tens: 7, ones: 3, take: true }, /off the place value chart/);
  fails({ tens: 7, ones: 3, take: true, waiting: 4 }, /take leaves out waiting/);
  fails({ tens: 2, ones: 6, second: { tens: { stepper: [0, 8] }, ones: 0 } }, /the second number reaches 80/);
});

test('base-ten: place by place, the line of each place follows its own pieces, and add-to-target is reached by the difference of each place', async () => {
  const { BASE_TEN_GOALS: G, goalKey, noteKey } = await import('../src/families/counters/base-ten-goals.js');
  const { dice } = await import('../src/kit/random.js');
  const S = (key, vars) => string('en', `counters_${key}`, vars) ?? string('en', `hesap_${key}`, vars), K = (key, vars) => string('en', `hesap_${key}`, vars);
  const words = (page, st, ids) => ids.map(id => textOf(id, counts(page, { said: 0, ...st }), { int: String, name: named('en').name, S, K }));
  const lines = ['written', 'written-tens', 'written-ones', 'reading-tens'];
  // 310: the supply builds the second number, and each line waits for a piece of its own.
  const p310 = spec({ tens: 3, ones: 4, second: 0, supply: true, number: true, written: 'places', readout: ['second', 'sum'] });
  assert.deepEqual(start({ tens: 3, ones: 4, second: 0, supply: true, number: true, written: 'places' }, ['first', 'second', 'sum', ...lines]), ['34', '0', '34', '–', '–', '–', '–']);
  for (let t = 0; t <= 5; t++) for (let o = 0; o <= 5; o++) {
    const got = words(p310, { tens: 3 + t, ones: 4 + o, first: 34, second: 10 * t + o, blue: { tens: t, ones: o } }, ['sum', 'written', 'written-tens', 'written-ones']);
    assert.deepEqual(got, [String(34 + 10 * t + o), t || o ? `34 + ${10 * t + o} = ${34 + 10 * t + o}` : '–', t ? `30 + ${10 * t} = ${30 + 10 * t}` : '–', o ? `4 + ${o} = ${4 + o}` : '–']);
  }
  // 330: four steppers, and only the place stepped changes its line.
  const f330 = { tens: { stepper: [1, 5], start: 4 }, ones: { stepper: [0, 5], start: 5 }, second: { tens: { stepper: [1, 4], start: 3 }, ones: { stepper: [0, 4], start: 1 } }, number: true, written: 'places', readout: ['first', 'second', 'sum'] };
  assert.deepEqual(start(f330, ['first', 'second', 'sum', 'number', 'tens-digit', 'ones-digit', ...lines, 'reading-ones']), ['45', '31', '76', '76', '7', '6', '45 + 31 = 76', '40 + 30 = 70', '5 + 1 = 6', '40 plus 30 is equal to 70', '5 plus 1 is equal to 6']);
  const p330 = spec(f330);
  for (const [ft, fo, st, so] of [[1, 0, 1, 0], [5, 5, 4, 4], [5, 0, 4, 0], [2, 3, 1, 4]]) {
    const first = 10 * ft + fo, second = 10 * st + so;
    assert.deepEqual(words(p330, { tens: ft + st, ones: fo + so, first, second }, ['sum', 'written', 'written-tens', 'written-ones']), [String(first + second), `${first} + ${second} = ${first + second}`, `${10 * ft} + ${10 * st} = ${10 * (ft + st)}`, `${fo} + ${so} = ${fo + so}`]);
  }
  // 710: every draw is open as the page opens, and the difference of each place reaches it.
  const g = G['add-to-target'], c = { goal: 'add-to-target', start: [11, 59], add: [11, 39] }, f = { int: String, S };
  assert.equal(g.problem(c), null);
  for (let seed = 1; seed <= 400; seed++) {
    const t = g.draw(c, {}, dice(seed));
    assert.ok(t.add % 10 >= 1 && t.add >= 11 && t.start % 10 + t.add % 10 <= 9 && t.target <= 99);
    assert.equal(g.holds({ checked: true, ...g.start(t) }, {}, c, t).done, false);
    assert.equal(g.holds({ checked: true, tens: Math.floor(t.target / 10), ones: t.target % 10 }, {}, c, t).done, true);
    for (const key of [goalKey('add-to-target', t), g.hint(t)]) assert.doesNotMatch(S(key, g.words(c, t, f, {})), /\{\w+\}|undefined/);
  }
  const t = { start: 34, add: 25, target: 59 }, note = s => S(noteKey('add-to-target', g.holds({ checked: true, ...s }, {}, c, t).note), g.words(c, t, f, s));
  // The notes name the column that is off and keep the number back.
  assert.deepEqual([note({ tens: 6, ones: 4 }), note({ tens: 4, ones: 9 }), note({ tens: 5, ones: 8 }), note({ tens: 5, ones: 6 }), note({ tens: 4, ones: 19 })],
    ['The tens column has too many rods.', 'The tens column has too few rods.', 'The ones column has too few cubes.', 'The ones column has too few cubes.', 'The ones column has too many cubes.']);
  // The goal has no Bundle button, so 10 cubes or more are too many cubes: 51 and 1 rod and 9 cubes for 79.
  assert.equal(note({ tens: 5, ones: 11 }), 'The ones column has too many cubes.');
  assert.equal(S(noteKey('add-to-target', g.holds({ checked: true, tens: 6, ones: 10 }, {}, c, { start: 51, add: 28, target: 79 }).note), {}), 'The ones column has too many cubes.');
  assert.equal(S(noteKey('add-to-target', g.holds({ checked: true, tens: 5, ones: 9 }, {}, c, { ...t, target: 58 }).note), {}), 'The ones column has too many cubes.');
  assert.equal(S(g.hint(t), g.words(c, t, f, {})), '34 has 3 tens and 59 has 5 tens, so put on 2 rods. 34 has 4 ones and 59 has 9 ones, so put on 5 cubes.');
  assert.equal(S(goalKey('add-to-target', t), g.words(c, t, f, {})), 'The chart shows 34. Put on rods and cubes until it shows 59, then press Check.');
});

test('base-ten: the ones of two numbers make a new ten, on the chart, on the scoreboard and in build-sum', async () => {
  const { BASE_TEN_GOALS: G, goalKey, noteKey } = await import('../src/families/counters/base-ten-goals.js');
  const { dice } = await import('../src/kit/random.js');
  const S = (key, vars) => string('en', `counters_${key}`, vars) ?? string('en', `hesap_${key}`, vars), K = (key, vars) => string('en', `hesap_${key}`, vars);
  const words = (page, st, ids) => ids.map(id => textOf(id, counts(page, { said: 0, ...st }), { int: String, name: named('en').name, S, K }));
  const f410 = { tens: 3, ones: 8, waiting: 25, bundle: true, written: 'places', readout: ['tens', 'ones', 'new-ten'] };
  const ids = ['first', 'second', 'waiting', 'sum', 'tens', 'ones', 'new-ten', 'written', 'written-tens', 'written-ones'];
  assert.deepEqual(start(f410, ids), ['38', '0', '25', '38', '3', '8', '0', '38 + 25', '–', '–']);
  assert.deepEqual(words(spec(f410), { tens: 5, ones: 13, first: 38, second: 25, waiting: 0, newTens: 0 }, ids), ['38', '25', '0', '63', '5', '13', '0', '38 + 25 = 63', '30 + 20 = 50', '8 + 5 = 13']);
  assert.deepEqual(words(spec(f410), { tens: 6, ones: 3, first: 38, second: 25, waiting: 0, newTens: 1 }, ids), ['38', '25', '0', '63', '6', '3', '1', '38 + 25 = 63', '30 + 20 = 50', '8 + 5 = 13']);
  const f610 = { look: 'scoreboard', tens: 3, ones: 9, waiting: 44, bundle: true, readout: ['new-ten'] };
  assert.deepEqual(start(f610, ['first', 'second', 'waiting', 'sum', 'tens', 'ones', 'new-ten']), ['39', '0', '44', '39', '3', '9', '0']);
  assert.equal(spec(f610).digits, false, 'the scoreboard leaves out the counts under the columns');
  assert.match(read({ ...f610, number: true }).problems.join('\n'), /leave number and digits out/);
  const g = G['build-sum'], c = { goal: 'build-sum', first: [15, 69], second: [15, 69] }, f = { int: String, S };
  assert.equal(g.problem(c), null);
  for (let seed = 1; seed <= 400; seed++) {
    const t = g.draw(c, {}, dice(seed));
    assert.ok(t.first % 10 + t.second % 10 >= 10 && t.sum <= 99 && t.first >= 15 && t.second <= 69);
    assert.equal(g.holds({ checked: true, ...g.start(t) }, {}, c, t).done, false);
    assert.equal(g.holds({ checked: true, tens: Math.floor(t.sum / 10), ones: t.sum % 10 }, {}, c, t).done, true);
    for (const key of [goalKey('build-sum', t), g.hint(t)]) assert.doesNotMatch(S(key, g.words(c, t, f, {})), /\{\w+\}|undefined/);
  }
  const t = { first: 38, second: 25, sum: 63 }, note = s => S(noteKey('build-sum', g.holds({ checked: true, ...s }, {}, c, t).note), g.words(c, t, f, s));
  assert.deepEqual([note({ tens: 5, ones: 3 }), note({ tens: 7, ones: 0 }), note({ tens: 5, ones: 5 }), note({ tens: 5, ones: 13 })], [
    'The tens column has one rod too few. The 8 ones and 5 ones make a new ten. Count it with the other tens.',
    'The tens column has too many rods.', 'The tens column has too few rods.', 'The ones column holds 10 cubes or more. Bundle ten ones into a ten.']);
  assert.equal(S(g.hint({ first: 34, second: 26, sum: 60 }), g.words(c, { first: 34, second: 26, sum: 60 }, f, {})), '3 tens and 2 tens make 5 tens. 4 ones and 6 ones make 10 ones, which make a new ten. Count the new ten with the 5 tens.');
  assert.equal(S(g.hint(t), g.words(c, t, f, {})), '3 tens and 2 tens make 5 tens. 8 ones and 5 ones make 13 ones, which are 1 new ten and 3 ones. Count the new ten with the 5 tens.');
  assert.equal(S(goalKey('build-sum', t), g.words(c, t, f, {})), 'Show the sum 38 + 25 with rods and cubes, then press Check.');
  assert.equal(counters.start(spec({ challenge: c }), 'en', 'written'), null, 'a challenge page offers no link');
});

test('base-ten: a take away writes each place as its column stands, the album writes each day, and take-to-target needs a ten broken', async () => {
  const { BASE_TEN_GOALS: G, goalKey, noteKey } = await import('../src/families/counters/base-ten-goals.js');
  const { dice } = await import('../src/kit/random.js');
  const S = (key, vars) => string('en', `counters_${key}`, vars) ?? string('en', `hesap_${key}`, vars), K = (key, vars) => string('en', `hesap_${key}`, vars);
  const words = (page, st, ids) => ids.map(id => textOf(id, counts(page, { said: 0, ...st }), { int: String, name: named('en').name, S, K }));
  const lines = ['written', 'written-tens', 'written-ones', 'reading-ones'];
  // 510: a dash until a piece is taken, then each place's line from its first piece.
  const f510 = { tens: 6, ones: 8, take: true, written: 'places', readout: ['second', 'left'] };
  assert.deepEqual(start(f510, ['first', 'second', 'left', ...lines]), ['68', '0', '68', '–', '–', '–', '–']);
  const p510 = spec(f510);
  for (let t = 0; t <= 6; t++) for (let o = 0; o <= 8; o++) {
    const got = words(p510, { tens: 6 - t, ones: 8 - o, second: 10 * t + o, taken: { tens: t, ones: o } }, ['left', 'written', 'written-tens', 'written-ones']);
    assert.deepEqual(got, [String(68 - 10 * t - o), t || o ? `68 − ${10 * t + o} = ${68 - 10 * t - o}` : '–', t ? `60 − ${10 * t} = ${60 - 10 * t}` : '–', o ? `8 − ${o} = ${8 - o}` : '–']);
  }
  // 520: after a ten is broken, the ones line counts the column as it stands.
  const p520 = spec({ tens: 8, ones: 2, take: true, tap: 'break', bundle: true, written: 'places', readout: ['tens', 'ones', 'second', 'left'] });
  assert.deepEqual(words(p520, { tens: 7, ones: 12, second: 0, taken: { tens: 0, ones: 0 } }, ['tens', 'ones', 'left', 'written']), ['7', '12', '82', '–']);
  assert.deepEqual(words(p520, { tens: 3, ones: 5, second: 47, taken: { tens: 4, ones: 7 } }, ['tens', 'ones', 'second', 'left', ...lines.slice(0, 3)]), ['3', '5', '47', '35', '82 − 47 = 35', '70 − 40 = 30', '12 − 7 = 5']);
  assert.deepEqual(words(p520, { tens: 7, ones: 10, second: 2, taken: { tens: 0, ones: 2 } }, ['written', 'written-ones']), ['82 − 2 = 80', '12 − 2 = 10']);
  // 620: the line of each day, open until its stickers are all taken.
  const f620 = { look: 'album', tens: 9, ones: 5, take: true, tap: 'break', days: [42, 28], written: true, readout: ['number', 'second'] };
  const days = ['number', 'second', 'day-1', 'day-2', 'written-day-1', 'written-day-2'];
  assert.deepEqual(start(f620, days), ['95', '0', '42', '28', '95 − 42', '–']);
  assert.deepEqual(words(spec(f620), { tens: 5, ones: 3, second: 0, day: 1 }, days), ['53', '0', '42', '28', '95 − 42 = 53', '53 − 28']);
  assert.deepEqual(words(spec(f620), { tens: 2, ones: 5, second: 28, day: 1 }, [...days, 'reading-day-2']), ['25', '28', '42', '28', '95 − 42 = 53', '53 − 28 = 25', '53 minus 28 is equal to 25']);
  assert.equal(counters.start(spec(f620), 'en', 'written'), null, 'the album writes its days in the place of the line');
  const fails = (fields, w) => assert.match(read(fields).problems.join('\n'), w);
  fails({ look: 'album', tens: 9, ones: 5, take: true, days: [42, 28] }, /write take: true, tap: break and days/);
  fails({ look: 'album', tens: 3, ones: 5, take: true, tap: 'break', days: [42, 28] }, /more than the album's 35/);
  fails({ tens: 3, ones: 5, take: true, days: [4, 2] }, /write look: album/);
  // 730: every draw needs a ten broken, and the page's moves reach it.
  const g = G['take-to-target'], c = { goal: 'take-to-target', start: [41, 95] }, f = { int: String, S };
  assert.equal(g.problem(c), null);
  for (let seed = 1; seed <= 400; seed++) {
    const t = g.draw(c, {}, dice(seed));
    assert.ok(t.start % 10 <= 8 && t.target % 10 > t.start % 10 && t.target >= 11 && t.target <= t.start - 11);
    assert.equal(g.holds({ checked: true, ...g.start(t) }, {}, c, t).done, false);
    assert.equal(g.holds({ checked: true, tens: Math.floor(t.target / 10), ones: t.target % 10 }, {}, c, t).done, true);
    for (const key of [goalKey('take-to-target', t), g.hint(t)]) assert.doesNotMatch(S(key, g.words(c, t, f, {})), /\{\w+\}|undefined/);
  }
  const t = { start: 52, target: 35 }, note = s => S(noteKey('take-to-target', g.holds({ checked: true, ...s }, {}, c, t).note), g.words(c, t, f, s));
  assert.deepEqual([note({ tens: 4, ones: 1 }), note({ tens: 3, ones: 2 }), note({ tens: 2, ones: 15 })],
    ['The ones column has too few cubes. Break a ten to get ten more ones.', 'The tens column has no ten to spare. Put a rod back from the pile and break it.', 'The ones column holds 10 cubes or more. Bundle ten ones into a ten.']);
  // 41 for 28, the extra cube taken and no ten broken: the ones come first and ask for a break.
  const t41 = { start: 41, target: 28 }, n41 = s => { const r = g.holds({ checked: true, ...s }, {}, c, t41); return r.done ? 'done' : S(noteKey('take-to-target', r.note), g.words(c, t41, f, s)); };
  assert.deepEqual([n41({ tens: 4, ones: 0 }), n41({ tens: 3, ones: 11 }), n41({ tens: 3, ones: 8 }), n41({ tens: 1, ones: 18 }), n41({ tens: 2, ones: 8 })],
    ['The ones column has too few cubes. Break a ten to get ten more ones.', 'The ones column has too many cubes.', 'The tens column has too many rods.', 'The ones column holds 10 cubes or more. Bundle ten ones into a ten.', 'done']);
  assert.equal(S(g.hint({ start: 50, target: 27 }), {}) != null, true);
  assert.equal(S(g.hint({ start: 50, target: 27 }), g.words(c, { start: 50, target: 27 }, f, {})), '27 has 7 ones, and 50 has no extra ones. Its ones are inside its tens, so break a ten: 50 is 4 tens and 10 ones. Then take away cubes until 7 are left, and rods until 2 are left.');
  assert.equal(S(g.hint(t), g.words(c, t, f, {})), '35 has 5 ones, more than the 2 extra ones of 52. The other ones of 52 are inside its tens, so break a ten: 52 is 4 tens and 12 ones. Then take away cubes until 5 are left, and rods until 3 are left.');
  assert.equal(S(goalKey('take-to-target', t), g.words(c, t, f, {})), 'The chart shows 52. Take away rods and cubes until 35 is left, then press Check.');
  assert.equal(S(g.hint({ start: 61, target: 27 }), g.words(c, { start: 61, target: 27 }, f, {})), '27 has 7 ones, more than the 1 extra one of 61. The other ones of 61 are inside its tens, so break a ten: 61 is 5 tens and 11 ones. Then take away cubes until 7 are left, and rods until 2 are left.');
});

test('base-ten: the rules of the break, the list and the shelf, 23 to 13 to 3 and back, and a shelf running out', async () => {
  const { broken, logWay, rowsOf, fromShelf, toShelf, cubesOf } = await import('../src/families/counters/base-ten-model.js');
  const S = (key, vars) => string('en', `counters_${key}`, vars), K = (key, vars) => string('en', `hesap_${key}`, vars);
  const row = r => ['tens-and-ones', 'written'].map(id => textOf(id, r, { int: String, name: named('en').name, S, K }));
  let st = { tens: 2, ones: 3 }, ways = new Set([2]);
  const seen = [];
  for (const move of ['break', 'break', 'break', 'bundle', 'bundle', 'bundle']) {
    st = move === 'break' ? broken(st) : bundled(st);
    ways = logWay(ways, st.tens);
    seen.push([st.tens, st.ones, rowsOf(23, ways, st.tens).map(r => [...row(r), r.now].join(' | '))]);
  }
  const all = ['2 tens and 3 ones | 20 + 3 = 23', '1 ten and 13 ones | 10 + 13 = 23', '0 tens and 23 ones | 0 + 23 = 23'];
  assert.deepEqual(seen, [
    [1, 13, [`${all[0]} | false`, `${all[1]} | true`]],
    [0, 23, [`${all[0]} | false`, `${all[1]} | false`, `${all[2]} | true`]],
    [0, 23, [`${all[0]} | false`, `${all[1]} | false`, `${all[2]} | true`]], // An empty tens column breaks nothing.
    [1, 13, [`${all[0]} | false`, `${all[1]} | true`, `${all[2]} | false`]],
    [2, 3, [`${all[0]} | true`, `${all[1]} | false`, `${all[2]} | false`]],
    [2, 3, [`${all[0]} | true`, `${all[1]} | false`, `${all[2]} | false`]], // Three cubes bundle nothing.
  ]);
  assert.deepEqual(broken({ tens: 1, ones: 22 }), { tens: 1, ones: 22 }, 'a break past 29 cubes breaks nothing');
  // The shelf of 620 gives its 2 pencils, then nothing, and takes back what is sent back.
  let shelf = { tens: 6, ones: 2 };
  shelf = fromShelf(shelf, 'cube'); shelf = fromShelf(shelf, 'cube');
  assert.deepEqual(shelf, { tens: 6, ones: 0 });
  assert.equal(fromShelf(shelf, 'cube'), null);
  shelf = toShelf(toShelf(shelf, 'cube'), 'cube'); shelf = toShelf(shelf, 'cube');
  assert.deepEqual(shelf, { tens: 6, ones: 3 }, 'the shelf holds more pencils than it opened with once pencils come back');
  for (let i = 0; i < 6; i++) shelf = fromShelf(shelf, 'rod');
  assert.equal(fromShelf(shelf, 'rod'), null);
  // Without bundle the supply stops the ones column at 9, with bundle at 29, and the shop at 29.
  assert.deepEqual([cubesOf(spec({ tens: 2, ones: 6, supply: true })), cubesOf(spec({ tens: 5, ones: 9, supply: true, bundle: true })), cubesOf(spec({ look: 'shop', supply: { tens: 6, ones: 2 }, order: 37, tap: 'break' })), cubesOf(spec({ chart: false, supply: true }))], [9, 29, 29, 99]);
});

test('base-ten: the new ten is counted from the cubes bundled, and 810 writes its lines at every step of its four steppers', async () => {
  const { bundleFirst } = await import('../src/families/counters/base-ten-model.js');
  const S = (key, vars) => string('en', `counters_${key}`, vars) ?? string('en', `hesap_${key}`, vars), K = (key, vars) => string('en', `hesap_${key}`, vars);
  const words = (page, st, ids) => ids.map(id => textOf(id, counts(page, { said: 0, ...st }), { int: String, name: named('en').name, S, K }));
  // The ones column of 410 once 25 has joined: 8 cubes of 38, then 5 of 25. Of 610: 9 of 39, then 4 of 44.
  for (const [page, first, second, tens] of [[{ tens: 3, ones: 8, waiting: 25, bundle: true, written: 'places' }, 8, 5, 5], [{ look: 'scoreboard', tens: 3, ones: 9, waiting: 44, bundle: true }, 9, 4, 7]]) {
    const column = [...Array(first).fill('a'), ...Array(second).fill('b')], made = bundleFirst(column);
    assert.deepEqual([made.rod.filter(g => g === 'a').length, made.rod.filter(g => g === 'b').length, made.rest.length, made.isNew], [first, 10 - first, first + second - 10, true]);
    const st = { tens: tens + 1, ones: made.rest.length, second: page.waiting, waiting: 0, newTens: [made].filter(m => m.isNew).length };
    assert.deepEqual(words(spec(page), st, ['tens', 'ones', 'new-ten', 'sum']), [String(tens + 1), String(first + second - 10), '1', String(firstOf(spec(page)) + page.waiting)]);
  }
  assert.equal(bundleFirst(Array(12).fill('a')).isNew, false, 'ten cubes of one number make no new ten');
  // 810: the first number's tens 1 to 5 and ones 0 to 9, the second's tens 1 to 3 and ones 0 to 9.
  const p810 = spec({ tens: { stepper: [1, 5], start: 4 }, ones: { stepper: [0, 9], start: 7 }, second: { tens: { stepper: [1, 3], start: 3 }, ones: { stepper: [0, 9], start: 6 } }, written: 'places', readout: ['sum'] });
  for (let ft = 1; ft <= 5; ft++) for (let fo = 0; fo <= 9; fo++) for (let st = 1; st <= 3; st++) for (let so = 0; so <= 9; so++) {
    const first = 10 * ft + fo, second = 10 * st + so;
    assert.deepEqual(words(p810, { tens: ft + st, ones: fo + so, first, second }, ['sum', 'written', 'written-tens', 'written-ones']),
      [String(first + second), `${first} + ${second} = ${first + second}`, `${10 * ft} + ${10 * st} = ${10 * (ft + st)}`, `${fo} + ${so} = ${fo + so}`]);
  }
});

test('base-ten: on take-to-target, following the notes in turn from any state a reader can reach ends on the target', async () => {
  const { BASE_TEN_GOALS: G } = await import('../src/families/counters/base-ten-goals.js');
  const g = G['take-to-target'], c = { goal: 'take-to-target', start: [41, 95] };
  // A state is the rods and cubes on the chart and the rods and cubes on the pile. The moves are the page's own.
  const moves = s => [
    s.t > 0 && { ...s, t: s.t - 1, pt: s.pt + 1 }, s.o > 0 && { ...s, o: s.o - 1, po: s.po + 1 },
    s.pt > 0 && { ...s, t: s.t + 1, pt: s.pt - 1 }, s.po > 0 && s.o < 29 && { ...s, o: s.o + 1, po: s.po - 1 },
    s.t > 0 && s.o + 10 <= 29 && { ...s, t: s.t - 1, o: s.o + 10 }, s.o >= 10 && s.t < 9 && { ...s, t: s.t + 1, o: s.o - 10 },
  ].filter(Boolean);
  // follow does what a note says.
  const follow = (s, note) => ({
    'col-bundle': { ...s, t: s.t + 1, o: s.o - 10 }, 'col-ones-break': { ...s, t: s.t - 1, o: s.o + 10 },
    'col-ones-more': { ...s, o: s.o - 1, po: s.po + 1 }, 'col-tens-more': { ...s, t: s.t - 1, pt: s.pt + 1 },
    'cubes-back': { ...s, o: s.o + 1, po: s.po - 1 }, 'rod-back': { ...s, t: s.t + 1, pt: s.pt - 1 }, 'rod-back-break': { ...s, t: s.t + 1, pt: s.pt - 1 },
  })[note];
  const valid = s => s.t >= 0 && s.o >= 0 && s.pt >= 0 && s.po >= 0 && s.o <= 29 && s.t <= 9;
  for (const [start, target] of [[80, 55], [41, 28], [91, 74], [60, 37], [50, 27], [95, 18]]) {
    const t = { start, target }, key = s => `${s.t},${s.o},${s.pt},${s.po}`, seen = new Set(), queue = [{ t: Math.floor(start / 10), o: start % 10, pt: 0, po: 0 }];
    while (queue.length) {
      const s = queue.shift();
      if (seen.has(key(s)) || seen.size > 4000) continue;
      seen.add(key(s));
      // From this state the notes lead to the target without a loop.
      let now = s, steps = 0;
      const path = new Set();
      for (;;) {
        const r = g.holds({ checked: true, tens: now.t, ones: now.o, taken: { tens: now.pt, ones: now.po } }, {}, c, t);
        if (r.done) break;
        assert.ok(!path.has(key(now)) && steps < 400, `${start} to ${target} loops from ${key(s)} at ${key(now)} on ${r.note}`);
        path.add(key(now));
        now = follow(now, r.note);
        assert.ok(now && valid(now), `${start} to ${target}: the note at ${key(s)} asks for a move the page cannot make`);
        steps++;
      }
      queue.push(...moves(s));
    }
    assert.ok(seen.size > 50, `${start} to ${target} walked ${seen.size} states`);
  }
});
