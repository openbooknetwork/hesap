// Checks the third part of the line-up scene: units laid in rows by tap and by drop, the catch under lay: free, the
// counting links, the unit segment, the hall's tiles and rugs, the ribbon that stretches and the goal longer-by.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import measure from '../src/families/measure/index.mjs';
import { opening, drop, atOf, layNext, dropUnit, lift, clear, touch, switchUnit, pull, counted, measures, rowUnits, readingWords, lenOf, spanOf, UNITS } from '../src/families/measure/line-up-model.js';
import { GOALS } from '../src/families/measure/goals.js';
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
const times = (n, f, s) => { for (let i = 0; i < n; i++) s = f(s); return s; };

const PAGES = {
  clips: { objects: [{ kind: 'snake', length: 24, place: 1 }], unit: 'clip', readout: ['count'] },
  free: { objects: [{ kind: 'straw', length: 24, place: 1, laid: [2, 5, 9, 11, 14, 18, 21] }], unit: 'clip', lay: 'free', readout: ['count', 'gaps', 'overlaps'] },
  mixed: { objects: [{ kind: 'stick', length: 27, place: 1, laid: [{ at: 0, unit: 'large-clip' }, 5, { at: 8, unit: 'large-clip' }, 13, { at: 16, unit: 'large-clip' }, 21, 24] }], unit: 'clip', clear: true, readout: ['count'] },
  two: { objects: [{ kind: 'ribbon', length: 27, place: 1 }, { kind: 'stick', length: 18, place: 2 }], unit: 'clip', readout: ['count-ribbon', 'count-stick', 'difference'] },
  segment: { objects: [{ kind: 'ribbon', length: 30, place: 1 }], unit: { segment: ['clip', 'pencil'], start: 'clip' }, readout: ['clips', 'pencils'] },
  hall: { look: 'hall', spaces: [{ kind: 'hall', length: 240, place: 2 }], objects: [{ kind: 'rug', length: 180, place: 1, at: 30 }, { kind: 'rug', length: 150, place: 3, at: 90 }], reading: true },
  longer: { challenge: { goal: 'longer-by', straw: [3, 8], by: [2, 6] } },
  ruler: { objects: [{ kind: 'ribbon', length: 24, place: 1 }], unit: 'clip', ruler: true, readout: ['count'] },
};
const start = (name, ids) => ids.map(id => measure.start(spec(PAGES[name]), 'en', id));

test('units: the pages of units read, and their links start as the plan writes them', () => {
  for (const [name, fields] of Object.entries(PAGES)) assert.deepEqual(read(fields).problems, [], name);
  assert.deepEqual(start('clips', ['count', 'gaps', 'overlaps']), ['0', '0', '0']);
  assert.deepEqual(start('free', ['count', 'gaps', 'overlaps']), ['7', '2', '1']);
  assert.deepEqual(start('mixed', ['count']), ['7']);
  assert.deepEqual(start('two', ['count-ribbon', 'count-stick', 'difference']), ['0', '0', '–']);
  assert.deepEqual(start('segment', ['clips', 'pencils', 'count']), ['0', '0', null]);
  assert.deepEqual(start('hall', ['reading', 'count-rug-a', 'count-rug-b', 'count-hall']), ['–', null, null, null]);
  assert.deepEqual(start('ruler', ['count']), ['0']);
  // The hall's counting links light their tiles, so a text may link them with any words.
  const { has } = measure.read({ scene: 'line-up', ...PAGES.hall }, { at: 'page.yaml' }, { fail() {} });
  assert.deepEqual(['count-rug-a', 'count-rug-b', 'count-hall', 'reading', 'count'].map(has), [true, true, true, true, false]);
});

test('units: on 310 each tap lays the next clip end to end, a ninth reaches past, and one taken back counts down', () => {
  const page = spec(PAGES.clips);
  let s = opening(page);
  for (let n = 1; n <= 8; n++) { s = layNext(page, s); assert.equal(counted(page, s, 'count'), n); assert.equal(rowUnits(s, 0, 'top').at(-1).x, 3 * (n - 1)); }
  assert.equal(measures(page, s, 0), true);
  s = layNext(page, s);
  assert.deepEqual([counted(page, s, 'count'), measures(page, s, 0)], [9, false]);
  const k = s.units.findIndex(u => u.x === 24);
  assert.equal(counted(page, lift(s, k), 'count'), 8);
  // The bench has room for the clips up to its span and no more.
  const full = times(40, t => layNext(page, t), opening(page));
  assert.equal(counted(page, full, 'count'), Math.floor(spanOf(page) / 3));
});

test('units: under snap a dropped clip lands at the far end of its row, or at the end nearest the drop', () => {
  const page = spec(PAGES.two);
  let s = opening(page);
  assert.equal(dropUnit(page, s, 'clip', 0, 1.4).units[0].x, 0);
  assert.equal(dropUnit(page, s, 'clip', 1, 17).units[0].x, 18, 'the stick\'s other end');
  assert.equal(dropUnit(page, s, 'clip', 1, 25).units[0].x, 27, 'the ribbon\'s other end, beside it');
  s = dropUnit(page, s, 'clip', 0, 0);
  assert.equal(dropUnit(page, s, 'clip', 0, 20).units[1].x, 3);
  assert.equal(dropUnit(page, s, 'clip', 5, 2), null, 'a place with no object');
  assert.equal(dropUnit(page, s, 'clip', 0, -9), null, 'off the bench');
});

test('units: on 320 a clip dropped within 1 cm of an end lands against it, and the row is put right', () => {
  const page = spec(PAGES.free);
  let s = opening(page);
  // Each clip in turn, from the left, is lifted and dropped 0.9 cm from the end of the one before it.
  for (let j = 0; j < 7; j++) {
    const row = rowUnits(s, 0, 'top'), u = row[j], want = j ? row[j - 1].x + 3 : 0, k = s.units.indexOf(u);
    for (const off of [-1, -0.6, 0, 0.6, 1]) assert.equal(dropUnit(page, lift(s, k), 'clip', 0, want + off).units.at(-1).x, want, `clip ${j + 1} dropped ${off} from ${want}`);
    s = dropUnit(page, lift(s, k), 'clip', 0, want + 0.9);
    // Moving the first clip to the start line opens a gap where it lay, and each next clip closes one.
    assert.deepEqual(['gaps', 'overlaps'].map(id => counted(page, s, id)), [[3, 1], [2, 1], [2, 0], [2, 0], [1, 0], [1, 0], [0, 0]][j], `after clip ${j + 1}`);
  }
  assert.deepEqual(['count', 'gaps', 'overlaps'].map(id => counted(page, s, id)), [7, 0, 0]);
  s = layNext(page, s);
  assert.deepEqual(['count', 'gaps', 'overlaps'].map(id => counted(page, s, id)), [8, 0, 0]);
  assert.equal(measures(page, s, 0), true);
  // Further than 1 cm it lies where it is dropped, to the whole centimetre.
  assert.deepEqual([4.6, 6.4].map(x => dropUnit(page, lift(opening(page), 0), 'clip', 0, x).units.at(-1).x), [5, 6]);
});

test('units: on 330 the row of two units counts 7, and after the units go back 9 clips measure the stick', () => {
  const page = spec(PAGES.mixed);
  let s = opening(page);
  assert.deepEqual([counted(page, s, 'count'), counted(page, s, 'gaps'), measures(page, s, 0)], [7, 0, false]);
  s = clear(s);
  assert.equal(counted(page, s, 'count'), 0);
  s = times(9, t => layNext(page, t), s);
  assert.deepEqual([counted(page, s, 'count'), measures(page, s, 0)], [9, true]);
});

test('units: on 340 the rows follow the object touched last, and the difference shows once both rows measure', () => {
  const page = spec(PAGES.two);
  let s = times(9, t => layNext(page, t), opening(page));
  assert.deepEqual(['count-ribbon', 'count-stick', 'difference'].map(id => counted(page, s, id)), [9, 0, null]);
  s = touch(s, 1);
  s = times(5, t => layNext(page, t), s);
  assert.equal(counted(page, s, 'difference'), null);
  s = layNext(page, s);
  assert.deepEqual(['count-ribbon', 'count-stick', 'difference'].map(id => counted(page, s, id)), [9, 6, 3]);
  assert.equal(counted(page, layNext(page, s), 'difference'), null, 'a seventh clip on the stick reaches past it');
});

test('units: on 350 the clips lie above the ribbon and the pencils under it, 10 and 2', () => {
  const page = spec(PAGES.segment);
  let s = times(10, t => layNext(page, t), opening(page));
  s = switchUnit(s, 'pencil');
  s = times(2, t => layNext(page, t), s);
  assert.deepEqual([counted(page, s, 'clips'), counted(page, s, 'pencils')], [10, 2]);
  assert.deepEqual([rowUnits(s, 0, 'top').length, rowUnits(s, 0, 'bottom').map(u => u.x)], [10, [0, 15]]);
  assert.deepEqual([measures(page, s, 0, 'top'), measures(page, s, 0, 'bottom')], [true, true]);
});

test('units: on 620 a rug snaps to the tiles, fits in the hall, and two rugs at the wall compare', () => {
  const page = spec(PAGES.hall), s = opening(page), k = 1.2;
  assert.deepEqual([14, 16, 44, 200].map(cm => atOf(page, 0, cm, k)), [0, 30, 30, 60]);
  assert.equal(said(page, drop(page, s, 0, 1, 77)), 'Rug A fits in the hall.');
  assert.equal(drop(page, s, 0, 1, 77).at[0], 0);
  assert.equal(said(page, drop(page, drop(page, s, 0, 0, 0), 1, 2, 0)), 'Rug A is longer than rug B.');
  assert.equal(said(page, drop(page, s, 0, 0, 0)), '–');
  const long = spec({ ...PAGES.hall, objects: [{ kind: 'rug', length: 270, place: 1 }, PAGES.hall.objects[1]] });
  assert.equal(said(long, drop(long, opening(long), 0, 1, 0)), 'Rug A does not fit in the hall.');
  const exact = spec({ ...PAGES.hall, objects: [{ kind: 'rug', length: 240, place: 1 }, PAGES.hall.objects[1]] });
  assert.equal(said(exact, drop(exact, opening(exact), 0, 1, 0)), 'Rug A fits in the hall and fills the space exactly.');
});

test('units: the goal longer-by draws a straw and a number of clips, and pulling the ribbon to the target reaches each one', () => {
  const page = spec(PAGES.longer), c = page.challenge, goal = GOALS['longer-by'];
  for (let seed = 1; seed <= 300; seed++) {
    const t = goal.draw(c, page, dice(seed)), drawn = { ...page, ...goal.page(t) }, want = (t.straw + t.by) * UNITS.clip;
    assert.ok(t.straw >= 3 && t.straw <= 8 && t.by >= 2 && t.by <= 6 && t.at >= 3 && t.at <= 12 && t.ribbon !== t.straw + t.by, JSON.stringify(t));
    assert.equal(goal.reach(page, c, t), null);
    let s = { ...opening(drawn), checked: true };
    assert.notDeepEqual(goal.holds(s, page, c, t), { done: true });
    // Line the straw up, lay the clips from its other end in the ribbon's place, pull the ribbon to the last one.
    s = drop(drawn, s, 0, 0, 0);
    for (let n = 0; n < t.by; n++) s = dropUnit(drawn, s, 'clip', 1, t.straw * 3 + 3 * n + 0.4);
    const last = Math.max(...rowUnits(s, 1, 'top').map(u => u.x + 3));
    assert.equal(last, want);
    s = { ...pull(drawn, s, 1, last + 1.2), checked: true };
    assert.deepEqual(goal.holds(s, page, c, t), { done: true }, JSON.stringify(t));
    assert.deepEqual(goal.holds({ ...pull(drawn, s, 1, want - 3), checked: true }, page, c, t), { done: false, note: 'off', vars: { len: t.straw + t.by - 1, want: t.straw + t.by, straw: t.straw, by: t.by } });
    assert.equal(goal.holds({ ...pull(drawn, s, 1, want + 3), checked: true }, page, c, t).vars.len, t.straw + t.by + 1);
  }
  const drawn = { ...page, ...goal.page({ straw: 3, by: 2, ribbon: 4, at: 5 }) }, s = opening(drawn);
  assert.deepEqual([0.4, 1.6, 4.4, 99].map(cm => lenOf(drawn, pull(drawn, s, 1, cm), 1)), [3, 3, 3, 51]);
  assert.equal(T('goal-longer-by-other', { n: 3 }), 'Make the ribbon 3 clips longer than the straw.');
  assert.equal(T('goal-longer-by-one', { n: 1 }), 'Make the ribbon 1 clip longer than the straw.');
  assert.equal(T('note-longer-by-off-other', { len: 11, want: 13, straw: 10, by: 3 }), 'The ribbon is 11 clips long, and it needs 13, which is 10 for the straw and 3 more. Press Another one for a new straw.');
  assert.equal(T('note-longer-by-off-one', { len: 1, want: 9, straw: 5, by: 4 }), 'The ribbon is 1 clip long, and it needs 9, which is 5 for the straw and 4 more. Press Another one for a new straw.');
  assert.ok(goal.once, 'one Check a draw');
});

test('units: a page with units out of place is told what to write', () => {
  const fails = (fields, words) => assert.match(read(fields).problems.join('\n'), words);
  const one = [{ kind: 'ribbon', length: 24, place: 1 }];
  fails({ objects: [{ kind: 'ribbon', length: 25, place: 1 }], unit: 'clip' }, /no whole number of clips/);
  fails({ objects: [{ kind: 'ribbon', length: 51, place: 1 }], unit: 'clip' }, /an object with clips reaches at most 48 cm/);
  fails({ objects: one, lay: 'free' }, /lay takes a unit/);
  fails({ objects: [{ kind: 'ribbon', length: 24, place: 1, laid: [22] }], unit: 'clip' }, /reaches past the object/);
  fails({ objects: [...one, { kind: 'stick', length: 30, place: 2 }], unit: { segment: ['clip', 'pencil'] } }, /segment takes one object/);
  fails({ objects: [{ kind: 'ribbon', length: 24 }, { kind: 'stick', length: 30, place: 2 }], ruler: true }, /ruler takes the bench and an object in place 1/);
  fails({ objects: one, unit: 'clip', readout: ['difference'] }, /reads out count, gaps, overlaps/);
  fails({ look: 'hall', spaces: [{ kind: 'hall', length: 250, place: 2 }], objects: [{ kind: 'rug', length: 180, place: 1 }] }, /whole number of tiles/);
  fails({ look: 'hall', spaces: [{ kind: 'hall', length: 240, place: 2 }], objects: [{ kind: 'rug', length: 180, place: 1 }], unit: 'clip' }, /the hall's unit is its tiles/);
  fails({ challenge: { goal: 'longer-by', straw: [3, 20], by: [2, 6] } }, /straw is \[3,20\]/);
});
