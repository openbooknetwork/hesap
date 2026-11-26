// Checks the estimating section: Measure that slides a ruler in under a strip, the estimate and how far off it is,
// strides across a hall measured with a tape in metres, the goal estimate-line, and the scene sort with its cards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import measure from '../src/families/measure/index.mjs';
import { opening, drop } from '../src/families/measure/line-up-model.js';
import { ruledWords, measureNow, estimateTo, strideNext, canStride, drawTo, endTo } from '../src/families/measure/ruler-model.js';
import { RULER_GOALS } from '../src/families/measure/ruler-goals.js';
import { THINGS, betterOf, opening as sortOpening, sortInto, sortedOf, sortReading } from '../src/families/measure/sort-model.js';
import { string } from '../src/node.mjs';
import { pluralOf } from '../src/kit/format.js';
import { dice } from '../src/kit/random.js';

function read(scene, fields) {
  const problems = [], ctx = { fail: (at, words) => problems.push(words) };
  let data = null;
  try { data = measure.read({ scene, ...fields }, { at: 'page.yaml' }, ctx).data; } catch (err) { problems.push(err.message); }
  return { data, problems };
}
const spec = (scene, fields) => { const r = read(scene, fields); assert.deepEqual(r.problems, []); return r.data; };
const T = (key, vars) => string('en', `measure_${key}`, vars);
const say = (page, s, id) => ruledWords(page, s, id, String, T);

const PAGES = {
  known: ['ruler', { tool: 'strip', to: 20, objects: [{ kind: 'hand', place: 1, at: 0 }, { kind: 'fingernail', place: 2, at: 10 }], measure: true, readout: ['length-hand', 'length-fingernail'] }],
  estimate: ['ruler', { tool: 'strip', to: 20, objects: [{ kind: 'feather', length: 13, place: 1, at: 0, fixed: true }], estimate: { stepper: [1, 20], start: 10 }, measure: true, readout: ['length', 'check'] }],
  strides: ['ruler', { look: 'hall', tool: 'tape', marks: 'm', spaces: [{ kind: 'hall', length: 730, place: 1 }], unit: 'stride', measure: true, readout: ['count', 'metres'] }],
  sort: ['sort', { things: ['stamp', 'bus', 'pencil', 'room', 'shoe', 'car'], reading: true, readout: ['sorted'] }],
  eye: ['ruler', { challenge: { goal: 'estimate-line', length: [3, 18], within: 2 } }],
  board: ['ruler', { tool: 'tape', pull: 20, objects: [{ kind: 'board', length: 60, place: 1, at: 0, fixed: true }], readout: ['length'] }],
};
const page = name => spec(...PAGES[name]);

test('estimate: the pages of estimating read, and their links start as the plan writes them', () => {
  for (const [name, [scene, fields]] of Object.entries(PAGES)) assert.deepEqual(read(scene, fields).problems, [], name);
  const at = (name, ids) => ids.map(id => measure.start(page(name), 'en', id));
  assert.deepEqual(at('known', ['length-hand', 'length-fingernail']), ['–', '–']);
  assert.deepEqual(at('estimate', ['estimate', 'length', 'check']), ['about 10 cm', '–', '–']);
  assert.deepEqual(at('strides', ['count', 'metres']), ['0', '–']);
  assert.deepEqual(at('sort', ['sorted', 'reading']), ['0', '–']);
  assert.deepEqual(at('board', ['length']), ['–']);
});

test('estimate: on 410 Measure shows the hand and the fingernail, and a move keeps the ruler', () => {
  const p = page('known');
  let s = measureNow(p, opening(p));
  assert.deepEqual(['length-hand', 'length-fingernail'].map(id => say(p, s, id)), ['10 cm', '1 cm']);
  for (let at = 0; at <= 10; at++) assert.equal(say(p, drop(p, s, 0, 0, at), 'length-hand'), '10 cm', `${at}`);
  assert.equal(say(p, drop(p, s, 0, 0, 11), 'length-hand'), '–', 'past the strip\'s right edge');
  for (let at = 0; at <= 20; at++) assert.equal(say(p, drop(p, s, 1, 1, at), 'length-fingernail'), at <= 19 ? '1 cm' : '–', `the fingernail at ${at}`);
});

test('estimate: on 420 every estimate checks against 13 cm, and a step of it hides the ruler', () => {
  const p = page('estimate');
  for (let n = 1; n <= 20; n++) {
    const s = measureNow(p, estimateTo(p, opening(p), n)), d = n - 13;
    assert.deepEqual([say(p, s, 'estimate'), say(p, s, 'length'), say(p, s, 'check')], [`about ${n} cm`, '13 cm', d < 0 ? `${-d} cm too short` : d > 0 ? `${d} cm too long` : 'the same as the length you measure'], `${n}`);
    assert.deepEqual([say(p, estimateTo(p, s, n + 1), 'check'), estimateTo(p, s, n + 1).measured], ['–', false]);
  }
});

test('estimate: on 430 seven strides fit the hall, an 8th is refused, and Measure reads 7 m 30 cm', () => {
  const p = page('strides');
  let s = opening(p);
  for (let n = 1; n <= 8; n++) { s = strideNext(p, s); assert.equal(say(p, s, 'count'), String(Math.min(n, 7))); }
  assert.deepEqual([canStride(p, s), s.units.map(u => u.x)], [false, [0, 100, 200, 300, 400, 500, 600]]);
  assert.equal(say(p, s, 'metres'), '–');
  s = measureNow(p, s);
  assert.deepEqual([s.end, say(p, s, 'metres')], [0, '7 m 30 cm']);
  const measuredFirst = strideNext(p, measureNow(p, opening(p)));
  assert.deepEqual([measuredFirst.measured, say(p, measuredFirst, 'metres')], [false, '–'], 'a stride after Measure puts the tape back');
});

test('estimate: on 440 a card stays only in the bin of its better unit, and the reading says why', () => {
  const p = page('sort');
  let s = sortOpening(p);
  assert.equal(sortInto(p, s, 1, 'cm'), s, 'the bus in Centimetres goes back');
  s = sortInto(p, s, 1, 'm');
  assert.equal(sortReading(p, s, String, T, 'en'), 'A bus is about 12 m long, so metres are the better unit.');
  for (const [i, kind] of p.things.entries()) s = sortInto(p, s, i, betterOf(kind));
  assert.equal(sortedOf(s), 6);
  const said = Object.keys(THINGS).map(kind => { const q = { things: [kind] }; return sortReading(q, sortInto(q, sortOpening(q), 0, betterOf(kind)), String, T, 'en'); });
  assert.deepEqual(said.slice(0, 2), ['A stamp is about 3 cm long, so centimetres are the better unit.', 'A key is about 6 cm long, so centimetres are the better unit.']);
  assert.ok(said.every(x => / long, so (centimetres|metres) are the better unit\.$/.test(x)));
  assert.deepEqual(Object.keys(THINGS).map(betterOf).join(''), 'cmcmcmcmcmcmcmmmmmm');
});

test('estimate: the goal estimate-line draws a length other than 10, and a line within 2 cm reaches it', () => {
  const p = page('eye'), c = p.challenge, goal = RULER_GOALS['estimate-line'], seen = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const t = goal.draw(c, p, dice(seed)), drawn = { ...p, ...goal.page(t) };
    seen.add(t.length);
    assert.ok(t.length >= 3 && t.length <= 18 && t.length !== 10, JSON.stringify(t));
    for (let to = 0; to <= 20; to++) {
      const r = goal.holds({ ...drawTo(drawn, opening(drawn), to), checked: true }, p, c, t), d = to - t.length;
      assert.deepEqual(r, !to ? { done: false, note: 'draw' } : Math.abs(d) <= 2 ? { done: true } : { done: false, note: d < 0 ? 'short' : 'long', vars: { len: to, d: Math.abs(d) } });
    }
  }
  assert.ok(goal.final && !seen.has(10) && seen.size === 15);
  assert.equal(T('note-estimate-line-short', { len: 11, d: 3 }), 'Your line is 11 cm long, 3 cm too short. Try another one.');
  const hint = L => T(`hint-estimate-line-${goal.hintKey({ length: L })}-${pluralOf('en', Math.abs(L - 10))}`, { length: L, d: Math.abs(L - 10) });
  assert.equal(hint(14), '14 is 4 more than 10. Go past the mark at 10 by about 4 fingernails.');
  assert.equal(hint(6), '6 is 4 less than 10. Stop about 4 fingernails before the mark at 10.');
  assert.equal(hint(11), '11 is 1 more than 10. Go past the mark at 10 by about 1 fingernail.');
  assert.equal(hint(9), '9 is 1 less than 10. Stop about 1 fingernail before the mark at 10.');
});

test('estimate: on 810 the end of the tape on the board\'s left end reads 60 cm', () => {
  const p = page('board');
  assert.equal(say(p, endTo(p, opening(p), 0.4, 3), 'length'), '60 cm');
});

test('estimate: a page with estimating fields out of place is told what to write', () => {
  const fails = (scene, fields, words) => assert.match(read(scene, fields).problems.join('\n'), words);
  fails('ruler', { tool: 'ruler', objects: [{ kind: 'leaf', length: 6, place: 1 }], measure: true }, /measure takes a strip, or a tape/);
  fails('ruler', { tool: 'strip', objects: [{ kind: 'leaf', length: 6, place: 1 }], estimate: { stepper: [1, 20] } }, /estimate takes measure and one object/);
  fails('ruler', { look: 'hall', tool: 'tape', marks: 'm', spaces: [{ kind: 'hall', length: 735 }], unit: 'stride' }, /from 200 to 900 cm in whole tens/);
  fails('ruler', { look: 'hall', tool: 'tape', marks: 'm', spaces: [{ kind: 'hall', length: 730 }] }, /the hall takes unit: stride/);
  fails('ruler', { challenge: { goal: 'estimate-line', length: [10, 10] } }, /lengths other than 10/);
  fails('sort', { things: ['stamp', 'bus'] }, /a page sorts 3 to 8 cards/);
  fails('sort', { things: ['stamp', 'bus', 'boat'] }, /things\[2\] is "boat"/);
  fails('sort', { things: ['stamp', 'bus', 'car'], readout: ['reading'] }, /which the figure writes under itself/);
});

test('estimate: on 420 another feather has a new length, the estimate back at 10 and the ruler hidden', async () => {
  const { anotherLength } = await import('../src/families/measure/ruler-model.js');
  const p = page('estimate');
  const s = anotherLength(p, measureNow(p, estimateTo(p, opening(p), 13)), 7);
  assert.deepEqual([s.measured, s.estimate, say(p, s, 'length'), say(p, s, 'check')], [false, 10, '–', '–']);
  const m = measureNow(p, s);
  assert.deepEqual([say(p, m, 'length'), say(p, m, 'check')], ['7 cm', '3 cm too long']);
});

test('estimate: the hint of a line under 5 counts fingernails from the 0 mark', () => {
  const goal = RULER_GOALS['estimate-line'];
  assert.deepEqual([3, 4, 6, 9, 11, 18].map(L => goal.hintKey({ length: L })), ['zero', 'zero', 'less', 'less', 'more', 'more']);
  assert.equal(T('hint-estimate-line-zero-other', { length: 3 }), 'Draw the line about 3 fingernails past the 0 mark.');
  assert.equal(T('hint-estimate-line-zero-one', { length: 1 }), 'Draw the line about 1 fingernail past the 0 mark.');
});

test('estimate: a page with spell writes its length in full, and 110 lays hand spans B under hand spans A with no segment', () => {
  const cubes = spec('ruler', { tool: 'none', objects: [{ kind: 'crayon', length: 9, place: 1, laid: [0, 1, 2, 3, 4, 5, 6, 7, 8] }], unit: 'cube', spell: true, readout: ['count', 'length'] });
  assert.equal(measure.start(cubes, 'en', 'length'), '9 centimetres');
  const spans = spec('ruler', { tool: 'none', objects: [{ kind: 'board', length: 60, place: 1, fixed: true, laid: [0, 15, 30, 45].map(at => ({ at, unit: 'hand-span-a' })) }], unit: 'hand-span-b', readout: ['hand-spans-a', 'hand-spans-b'] });
  assert.deepEqual(['hand-spans-a', 'hand-spans-b'].map(id => measure.start(spans, 'en', id)), ['4', '0']);
});
