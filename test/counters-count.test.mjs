// Checks the sides page of the count scene: a number with the number before and the number after.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import counters from '../src/families/counters/index.mjs';
import { opening, counts } from '../src/families/counters/count-model.js';

function read(fields) {
  const problems = [], ctx = { fail: (at, words) => problems.push(words) };
  let data = null;
  try { data = counters.read({ scene: 'count', ...fields }, { at: 'page.yaml' }, ctx).data; } catch (err) { problems.push(err.message); }
  return { data, problems };
}

test('count: a sides page links the number, the number before and the number after', () => {
  const r = read({ rows: true, n: 38, sides: true });
  assert.deepEqual(r.problems, []);
  assert.deepEqual(['count', 'before', 'after', 'total'].map(id => counters.start(r.data, 'en', id)), ['38', '37', '39', null]);
  const s = opening(r.data);
  assert.deepEqual(counts(r.data, { ...s, here: [...s.here, true, true] }), { count: 40, before: 39, after: 41 });
});

test('count: a sides page is told what it needs', () => {
  const fails = (fields, words) => assert.match(read(fields).problems.join('\n'), words);
  fails({ n: 38, sides: true }, /rows: true and n from 1 to 99/);
  fails({ rows: true, n: 100, sides: true }, /n from 1 to 99/);
  fails({ rows: true, sides: true }, /n from 1 to 99/);
  fails({ rows: true, n: 38, sides: true, tap: 'tag' }, /tap belongs to other pages/);
  fails({ rows: true, n: 38, sides: true, marker: 3 }, /marker belongs to other pages/);
  fails({ rows: true, n: 38, sides: true, counted: true }, /counted belongs to other pages/);
  fails({ rows: true, n: 38, sides: true, box: 3 }, /box belongs to other pages/);
});

// The figures draw into a document, which a test stands in for with elements that keep their attributes.
const fakeDocument = () => { globalThis.document ??= { createElementNS: (ns, tag) => ({ tag, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, append() {} }) }; };
// The figure's room on a 390px phone, inside the stage's edge, and on a wide screen.
const PHONE = { w: 328, h: 454 }, WIDE = { w: 762, h: 790 };

test('count: the birds of the wire keep a touch target a finger wide on a phone, from 1 bird to 9', async () => {
  fakeDocument();
  const { place } = await import('../src/families/counters/count-figures.js'), { arrange } = await import('../src/families/counters/places.js');
  const { HIT } = await import('../src/families/counters/counter.js');
  for (let n = 1; n <= 9; n++) for (const room of [PHONE, WIDE]) {
    const best = arrange([place('wire', n)], room.w, room.h), scale = Math.min(1.7, best.scale), d = best.items[0].v.draw(0, 0), spots = d.places.slots.all;
    assert.equal(spots.length, n);
    assert.ok(2 * HIT * scale >= 44, `${n} birds: a touch target is ${(2 * HIT * scale).toFixed(1)}px`);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) assert.ok(Math.hypot(spots[i].x - spots[j].x, spots[i].y - spots[j].y) >= 2 * HIT, `${n} birds: birds ${i} and ${j} share a touch target`);
  }
  // The nine birds of page 070 sit on more than one wire on a phone, and are drawn larger than on one wire.
  const nine = arrange([place('wire', 9)], PHONE.w, PHONE.h);
  assert.ok(nine.scale > PHONE.w / place('wire', 9)[0].w);
});

test('count: the step numbers keep 13px on a phone, and each starts at its riser', async () => {
  fakeDocument();
  const { stairs } = await import('../src/families/counters/count-figures.js'), { arrange } = await import('../src/families/counters/places.js');
  const css = (await import('node:fs')).readFileSync(new URL('../src/families/counters/client.css', import.meta.url), 'utf8');
  const size = Number(/\.counters-step-num\{font-size:(\d+)px/.exec(css)[1]);
  const best = arrange([stairs()], PHONE.w, PHONE.h);
  assert.ok(size * best.scale >= 13, `a step number is ${(size * best.scale).toFixed(1)}px`);
  const d = best.items[0].v.draw(0, 0), tread = best.items[0].v.w / 22;
  d.refs.labels.forEach((l, k) => assert.ok(Math.abs(Number(l.t.attrs.x) - ((k + 1) * tread + 3)) < 1e-6, `step ${k + 1} starts at its riser`));
});

// A challenge page's room on a 390px phone, under the goal and above the text card.
const CHALLENGE = { w: 328, h: 244 };
const drawOn = (blocks, room) => {
  const best = arrange(blocks, room.w, room.h), scale = Math.min(1.7, best.scale);
  return { scale, drawn: best.items.map(it => it.v.draw(it.x, it.y)) };
};
let arrange;
const load = async () => {
  fakeDocument();
  ({ arrange } = await import('../src/families/counters/places.js'));
  return { ...await import('../src/families/counters/count-figures.js'), ...await import('../src/families/counters/figures.js'), css: (await import('node:fs')).readFileSync(new URL('../src/families/counters/client.css', import.meta.url), 'utf8') };
};
// floor reads a label's size from client.css: its size in the figure's units, and the pixels it keeps at least.
const floor = (css, cls) => { const m = new RegExp(`\\.${cls}\\{font-size:max\\((\\d+)px,calc\\((\\d+)px / var\\(--counters-k,1\\)\\)\\)`).exec(css); return m && { units: Number(m[1]), px: Number(m[2]) }; };

test('count: the names over the basket, the pile and the tray, and the tens at the row ends, keep 14px on a phone and clear what they name', async () => {
  const { basket, pile, boxRow, rows, parts, trayPile, css } = await load();
  for (const cls of ['counters-tray-label', 'counters-row-label', 'counters-tile-word', 'counters-badge']) assert.equal(floor(css, cls)?.px, 14, `${cls} keeps 14px`);
  const name = floor(css, 'counters-tray-label');
  const pages = { 120: [basket(35, 'Basket'), pile(35, 'Pile')], 130: [boxRow(12, true), pile(12, 'Pile')], 190: [parts({ max: [19, 0], cupped: true, gap: 26, r: 11 }), trayPile({ size: 20, labels: ['Tray', 'Pile'] })] };
  for (const [page, blocks] of Object.entries(pages)) for (const room of [CHALLENGE, WIDE]) {
    const { scale, drawn } = drawOn(blocks, room), f = Math.max(name.units, name.px / scale);
    const labels = drawn.flatMap(d => d.nodes).filter(n => n.attrs.class === 'counters-tray-label'), places = drawn.flatMap(d => d.refs?.press ?? []);
    assert.ok(labels.length >= 1);
    // A name stands over the place it names, and its letters end above the place's top.
    for (const l of labels) {
      const under = places.filter(p => Math.abs(Number(p.attrs.x) + Number(p.attrs.width) / 2 - Number(l.attrs.x)) < 1 && Number(p.attrs.y) > Number(l.attrs.y));
      assert.ok(under.length, `${page}: ${l.textContent} stands over its place`);
      assert.ok(Number(l.attrs.y) + f / 2 <= Math.min(...under.map(p => Number(p.attrs.y))), `${page}: ${l.textContent} at ${(f * scale).toFixed(1)}px reaches into its place`);
    }
  }
  const tens = floor(css, 'counters-row-label');
  for (const room of [PHONE, CHALLENGE, WIDE]) {
    const { scale, drawn: [d] } = drawOn([rows(100)], room), f = Math.max(tens.units, tens.px / scale), tray = d.nodes.find(n => n.attrs.class === 'counters-tray');
    const right = Number(tray.attrs.x) + Number(tray.attrs.width), end = Number(tray.attrs.x) + rows(100)[0].w, half = 0.62 * f * 3 / 2;
    // The widest count, 100, stands clear of the tray and inside the figure.
    for (const l of d.refs.labels) assert.ok(Number(l.t.attrs.x) - half >= right && Number(l.t.attrs.x) + half <= end, `${l.n} at ${(f * scale).toFixed(1)}px leaves its room`);
  }
});

test('count: on a phone, a press anywhere on the pile, the basket, the room beside the box or the tray takes a counter, and each is a finger wide', async () => {
  const { basket, pile, boxRow, trayPile, parts } = await load();
  const { nearest } = await import('../src/families/counters/places.js');
  const pages = { 120: [basket(35, 'Basket'), pile(35, 'Pile')], 130: [boxRow(12, true), pile(12, 'Pile')], 190: [parts({ max: [19, 0], cupped: true, gap: 26, r: 11 }), trayPile({ size: 20, labels: ['Tray', 'Pile'] })] };
  for (const [page, blocks] of Object.entries(pages)) {
    const { scale, drawn } = drawOn(blocks, CHALLENGE), places = drawn.flatMap(d => d.refs?.press ?? []);
    assert.deepEqual(places.map(p => p.attrs['data-place']).sort(), { 120: ['basket', 'pile'], 130: ['beside', 'pile'], 190: ['pile', 'tray'] }[page]);
    for (const p of places) assert.ok(Math.min(Number(p.attrs.width), Number(p.attrs.height)) * scale >= 44, `${page}: the ${p.attrs['data-place']} is ${(Number(p.attrs.height) * scale).toFixed(1)}px tall`);
  }
  // The apples of 120 lie in a basket of rows of five and a tall heap, which a phone draws at least 22px wide.
  const { R } = await import('../src/families/counters/counter.js');
  assert.ok(2 * R * drawOn(pages[120], CHALLENGE).scale >= 22);
  // Only the room beside the box of a page where counters come and go takes a press.
  assert.deepEqual(boxRow(3)[0].draw(0, 0).refs.press, []);
  // A drag carries the counter nearest the finger.
  const at = { a: { x: 0, y: 0 }, b: { x: 30, y: 0 }, c: { x: 60, y: 10 } };
  assert.equal(nearest(['a', 'b', 'c'], id => at[id], { x: 50, y: 0 }), 'c');
  assert.equal(nearest([], id => at[id], { x: 0, y: 0 }), null);
});

test('count: a heap narrows to the top by one every row, or every second row, holds every object, and lays each over a gap', async () => {
  const { heapRows, pile } = await load(), { R } = await import('../src/families/counters/counter.js');
  assert.deepEqual(heapRows(35, 1), [8, 7, 6, 5, 4, 3, 2]);
  assert.deepEqual(heapRows(35, 2), [6, 6, 5, 5, 4, 4, 3, 2]);
  for (let n = 1; n <= 40; n++) for (const every of [1, 2]) {
    const rows = heapRows(n, every);
    assert.equal(rows.reduce((a, b) => a + b, 0), n);
    rows.forEach((k, r) => { if (r) assert.ok(k <= rows[r - 1], `${n}: row ${r} is wider than the row under it`); });
  }
  // In both heaps of a pile, every object of a row above the bottom lies half a step off each object of the row below,
  // and inside the heap's width.
  for (let n = 2; n <= 40; n++) for (const way of pile(n, 'Pile')) {
    const d = way.draw(0, 0), spots = Array.from({ length: n }, (_, i) => d.places.pile.pos(i)), ys = [...new Set(spots.map(p => p.y))].sort((a, b) => b - a);
    const row = y => spots.filter(p => p.y === y).map(p => p.x), bottom = row(ys[0]), step = bottom.length > 1 ? bottom[1] - bottom[0] : 28;
    for (let r = 1; r < ys.length; r++) for (const x of row(ys[r])) for (const under of row(ys[r - 1])) assert.ok(Math.abs(x - under) >= step * 0.49, `${n}: row ${r} stands on the row below`);
    for (const p of spots) assert.ok(p.x - R >= 0 && p.x + R <= way.w, `${n}: an object leaves the heap`);
  }
});
