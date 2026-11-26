// Checks the tape measure of the ruler scene: the end pulled out of its case, its marks in centimetres and metres,
// the links in metres and centimetres, the reading of two of three objects, the long jump, the stall and the goal
// pull-tape with its three hints.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import measure from '../src/families/measure/index.mjs';
import { opening, drop, lenOf, pull, readingWords } from '../src/families/measure/line-up-model.js';
import { endTo, pullOf, ruledWords, metresWords, tapeMarks, showMarks, rulerMeasures } from '../src/families/measure/ruler-model.js';
import { RULER_GOALS } from '../src/families/measure/ruler-goals.js';
import { string } from '../src/node.mjs';
import { dice } from '../src/kit/random.js';

function read(fields) {
  const problems = [], ctx = { fail: (at, words) => problems.push(words) };
  let data = null;
  try { data = measure.read({ scene: 'ruler', ...fields }, { at: 'page.yaml' }, ctx).data; } catch (err) { problems.push(err.message); }
  return { data, problems };
}
const spec = fields => { const r = read(fields); assert.deepEqual(r.problems, []); return r.data; };
const T = (key, vars) => string('en', `measure_${key}`, vars);
const say = (page, s, id) => ruledWords(page, s, id, String, T);

const PAGES = {
  door: { look: 'floor', tool: 'tape', to: 120, pull: 40, objects: [{ kind: 'door', place: 1 }], readout: ['length'] },
  marks: { tool: 'tape', to: 150, pull: 100, marks: { segment: ['cm', 'm'], start: 'cm' }, readout: ['length'] },
  metre: { tool: 'tape', to: 200, pull: 100, metre: true, readout: ['length', 'metres'] },
  three: { tool: 'tape', to: 70, pull: 70, objects: [{ kind: 'scarf', length: 63 }, { kind: 'ribbon', length: 36 }, { kind: 'stick', length: 68 }], reading: true, readout: ['length-scarf', 'length-ribbon', 'length-stick'] },
  jump: { look: 'pit', tool: 'tape', to: 200, pull: 10, spaces: [{ kind: 'jump', length: 185 }], readout: ['length', 'metres'] },
  stall: { look: 'stall', tool: 'tape', to: 200, objects: [{ kind: 'cloth', length: 40, stretch: true }], readout: ['length'] },
  goal: { challenge: { goal: 'pull-tape', length: [105, 195] } },
};

test('tape: the pages of metres read, and their links start as the plan writes them', () => {
  for (const [name, fields] of Object.entries(PAGES)) assert.deepEqual(read(fields).problems, [], name);
  const at = (name, ids) => ids.map(id => measure.start(spec(PAGES[name]), 'en', id));
  assert.deepEqual(at('door', ['length']), ['–']);
  assert.deepEqual(at('marks', ['length']), ['100 cm']);
  assert.deepEqual(at('metre', ['length', 'metres']), ['100 cm', '1 m']);
  assert.deepEqual(at('three', ['length-scarf', 'length-ribbon', 'length-stick', 'reading']), ['–', '–', '–', '–']);
  assert.deepEqual(at('jump', ['length', 'metres']), ['–', '–']);
  assert.deepEqual(at('stall', ['length', 'metres']), ['40 cm', '40 cm']);
  assert.equal(opening(spec(PAGES.jump)).end, 190, 'the end of 610 opens short of the heel mark, between it and the case');
});

test('tape: metres and centimetres are written with both units, one, or centimetres below a metre', () => {
  assert.deepEqual([140, 100, 106, 60, 200, 0].map(n => metresWords(n, String, T)), ['1 m 40 cm', '1 m', '1 m 6 cm', '60 cm', '2 m', '0 cm']);
});

test('tape: on 310 the end snaps onto the floor within 12px and the handle reads 100 cm', () => {
  const page = spec(PAGES.door), k = 4;
  let s = opening(page);
  assert.equal(s.end, 80);
  for (let cm = 80; cm >= 4; cm--) { s = endTo(page, s, cm, 0); assert.equal(say(page, s, 'length'), '–', `${cm}`); }
  assert.deepEqual([2.9, 3.1, 3.6].map(cm => endTo(page, opening(page), cm, k).end), [0, 3, 4]);
  assert.equal(say(page, endTo(page, s, 1, k), 'length'), '100 cm');
});

test('tape: on 320 the marks switch between centimetres and metres, and the length stays', () => {
  const page = spec(PAGES.marks), s = opening(page);
  assert.equal(s.shown, 'cm');
  const cm = tapeMarks(100, 2, 'cm'), m = tapeMarks(100, 2, showMarks(s, 'm').shown);
  assert.deepEqual([cm.filter(x => x.num).map(x => x.num.n), m.filter(x => x.num).map(x => x.num.m)], [[0, 50, 100], [1]]);
  assert.deepEqual(tapeMarks(30, 30, 'cm').filter(x => x.num).map(x => x.num.n), [0, 10, 20, 30]);
  assert.equal(tapeMarks(20, 5).length, 21, 'a mark at every centimetre while they stand 4px apart');
  assert.equal(say(page, showMarks(s, 'm'), 'length'), '100 cm');
});

test('tape: on 330 the length reads in both units at every pull of the tape', () => {
  const page = spec(PAGES.metre);
  for (let n = 0; n <= 200; n++) {
    const s = endTo(page, opening(page), 200 - n, 0);
    assert.equal(pullOf(page, s), n);
    assert.deepEqual([say(page, s, 'length'), say(page, s, 'metres')], [`${n} cm`, metresWords(n, String, T)], `${n}`);
  }
});

test('tape: on 340 two of three objects compare, and one dropped on a full place sends the other back to the tray', () => {
  const page = spec(PAGES.three);
  let s = drop(page, drop(page, opening(page), 0, 0, 0), 1, 1, 0);
  assert.deepEqual(['length-scarf', 'length-ribbon', 'length-stick', 'metres-scarf'].map(id => say(page, s, id)), ['63 cm', '36 cm', '–', '63 cm']);
  assert.equal(measure.start(page, 'en', 'reading'), '–');
  assert.equal(readingWords(page, s, T, 'en'), 'The scarf is longer than the ribbon.');
  s = drop(page, s, 2, 1, 0);
  assert.deepEqual([s.place, ...['length-ribbon', 'length-stick'].map(id => say(page, s, id))], [[0, null, 1], '–', '68 cm']);
  assert.equal(readingWords(page, s, T, 'en'), 'The stick is longer than the scarf.');
  s = drop(page, s, 1, 0, 0);
  assert.deepEqual(s.place, [null, 0, 1], 'the scarf goes back to the tray too');
  assert.ok(rulerMeasures(page).includes('reading'));
});

test('tape: on 610 the end laid on the board reads the jump, 185 cm, 1 m 85 cm', () => {
  const page = spec(PAGES.jump), k = 1.5;
  let s = opening(page);
  for (let cm = 190; cm >= 1; cm--) assert.equal(say(page, endTo(page, s, cm, 0), 'length'), '–', `${cm}`);
  s = endTo(page, s, 4, k);
  assert.deepEqual([s.end, say(page, s, 'length'), say(page, s, 'metres')], [0, '185 cm', '1 m 85 cm']);
});

test('tape: on 620 the cloth comes off its roll to every centimetre', () => {
  const page = spec(PAGES.stall), s = opening(page);
  assert.equal(s.end, 0, 'the stall\'s tape is stuck down from 0');
  for (let cm = 1; cm <= 200; cm++) assert.deepEqual([lenOf(page, pull(page, s, 0, cm + 0.4), 0), say(page, pull(page, s, 0, cm + 0.4), 'length')], [cm, `${cm} cm`]);
});

test('tape: the goal pull-tape draws a length a pull away, and pulling to it reaches each one, with its hint', () => {
  const page = spec(PAGES.goal), c = page.challenge, goal = RULER_GOALS['pull-tape'], forms = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const t = goal.draw(c, page, dice(seed)), drawn = { ...page, ...goal.page(t) }, s = { ...opening(drawn), checked: true };
    assert.ok(t.length >= 105 && t.length <= 195 && Math.abs(t.pull - t.length) >= 20, JSON.stringify(t));
    assert.equal(pullOf(drawn, s), t.pull);
    assert.notDeepEqual(goal.holds(s, page, c, t), { done: true });
    assert.deepEqual(goal.holds({ ...endTo(drawn, s, 200 - t.length, 0), checked: true }, page, c, t), { done: true });
    assert.deepEqual(goal.holds({ ...endTo(drawn, s, 201 - t.length, 0), checked: true }, page, c, t), { done: false, note: 'short', vars: { got: t.length - 1, d: 1 } });
    assert.ok(goal.once, 'one Check a draw');
    forms.add(goal.hintKey(t));
  }
  assert.deepEqual([...forms].sort(), ['both', 'ones', 'tens']);
  const hint = (L, form) => T(`hint-pull-tape-${form}`, { m: metresWords(L, String, T), c: L - 100, n: L, tens: Math.floor(L / 10) * 10, ones: L % 10 });
  assert.deepEqual([goal.hintKey({ length: 140 }), goal.hintKey({ length: 107 }), goal.hintKey({ length: 145 })], ['tens', 'ones', 'both']);
  assert.equal(hint(140, 'tens'), '1 m is 100 cm, so 1 m 40 cm is 100 cm and 40 cm more. Count in tens past 100 to 140.');
  assert.equal(hint(107, 'ones'), '1 m is 100 cm, so 1 m 7 cm is 100 cm and 7 cm more. Count 7 spaces past 100, to 107.');
  assert.equal(hint(145, 'both'), '1 m is 100 cm, so 1 m 45 cm is 100 cm and 45 cm more. Count in tens past 100 to 140, then 5 more.');
  assert.equal(T('goal-pull-tape', { m: '1 m 45 cm' }), 'Pull the tape out to 1 m 45 cm.');
  assert.equal(T('note-pull-tape-short', { got: '1 m 40 cm', d: 5, m: '1 m 45 cm' }), 'The tape is out to 1 m 40 cm, 5 cm short of 1 m 45 cm. Press Another one for a new length.');
});

test('tape: a tape page with a field out of place is told what to write', () => {
  const fails = (fields, words) => assert.match(read(fields).problems.join('\n'), words);
  fails({ tool: 'tape', to: 300, pull: 20 }, /to 200 with marks: cm and to 1000 with marks: m/);
  fails({ tool: 'tape', to: 200, pull: 250 }, /pull is 250/);
  fails({ look: 'pit', tool: 'ruler', spaces: [{ kind: 'jump', length: 185 }] }, /the pit look measures with the tape/);
  fails({ look: 'pit', tool: 'tape', to: 200, spaces: [{ kind: 'jump', length: 250 }] }, /from 100 to 199 cm/);
  fails({ look: 'stall', tool: 'tape', to: 200, objects: [{ kind: 'cloth', length: 40 }] }, /one cloth with stretch: true/);
  fails({ look: 'stall', tool: 'tape', to: 200, pull: 30, objects: [{ kind: 'cloth', length: 40, stretch: true }] }, /pull belongs to a tape with a case/);
  fails({ look: 'floor', tool: 'tape', to: 120, objects: [{ kind: 'door' }] }, /in places 1 and 2/);
  fails({ tool: 'tape', to: 200, metre: true, objects: [{ kind: 'scarf', length: 63, place: 1 }] }, /metre takes marks: cm and a thing from 100 to 199/);
  fails({ tool: 'tape', to: 70, objects: [{ kind: 'scarf', length: 63 }], reading: true }, /reading compares the objects in places 1 and 2/);
  fails({ tool: 'tape', to: 70, objects: [{ kind: 'scarf', length: 63, place: 1 }], tap: 'spaces' }, /tap belongs to a ruler on the bench/);
});

test('tape: the end snaps onto a thing\'s left end and nowhere else, so a tape alone sets to every centimetre', async () => {
  const { PHONE_K } = await import('../src/families/measure/ruler-goals.js');
  const alone = spec(PAGES.metre);
  for (let n = 0; n <= 200; n++) assert.equal(pullOf(alone, endTo(alone, opening(alone), 200 - n + 0.3, PHONE_K)), n, `${n} on a phone`);
  const jump = spec(PAGES.jump), door = spec(PAGES.door);
  assert.deepEqual([endTo(jump, opening(jump), 8, PHONE_K).end, endTo(door, opening(door), 8, PHONE_K).end], [0, 0], 'the board\'s edge and the door\'s foot');
  const goal = RULER_GOALS['pull-tape'], page = spec(PAGES.goal);
  for (let seed = 1; seed <= 300; seed++) assert.equal(goal.reach(page, page.challenge, goal.draw(page.challenge, page, dice(seed))), null);
});

test('tape: an object dropped from the tray within 16px of the start line lies on the 0 mark', async () => {
  const { atOf } = await import('../src/families/measure/line-up-model.js');
  const page = spec(PAGES.three), k = 4.3;
  assert.deepEqual([3.6, 3.8, 4].map(cm => atOf(page, 0, cm, k)), [0, 4, 4]);
});

test('tape: the lens keeps its window on the stage and its view on the place it shows', async () => {
  const { lensShift } = await import('../src/kit/lens.js');
  assert.deepEqual([lensShift(20, 336, 2, 340), lensShift(170, 336, 2, 340), lensShift(330, 336, 2, 340), lensShift(500, 336, 2, 1000)], [170, 170, 172, 500]);
});
