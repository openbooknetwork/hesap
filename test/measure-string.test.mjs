// Checks the second part of the line-up scene: the string laid, stretched, cut and carried, objects laid in a space
// with the rule that a space holds one object, the readings that fit, and the goal fill.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import measure from '../src/families/measure/index.mjs';
import { opening, drop, lay, stretch, cut, carry, strung, readingWords, placesOf, spanOf, pick, TIP } from '../src/families/measure/line-up-model.js';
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

const PAGES = {
  carry: { objects: [{ kind: 'ribbon', length: 36, place: 1, at: 0, fixed: true }, { kind: 'ribbon', length: 30, place: 2, at: 12, fixed: true }], string: true, reading: true },
  posts: { spaces: [{ kind: 'posts', length: 30, place: 1, at: 0 }], objects: [{ kind: 'stick', length: 36, place: 2, at: 6 }, { kind: 'stick', length: 24, place: 3, at: 0 }, { kind: 'stick', length: 30, place: 4, at: 9 }], reading: true },
  sticks: { spaces: [{ kind: 'posts', length: 27, place: 1, at: 0 }], objects: [{ kind: 'stick', length: 33, place: 2, at: 3, fixed: true }, { kind: 'stick', length: 21, place: 3, at: 12, fixed: true }], string: true, reading: true },
  sofa: { look: 'rooms', objects: [{ kind: 'sofa', length: 85 }], spaces: [{ kind: 'doorway', length: 90 }], string: true, reading: true },
  fill: { challenge: { goal: 'fill', space: [24, 60], sticks: [4, 5] } },
};

test('string: the pages of third-object read, and the reading starts at a dash', () => {
  for (const [name, fields] of Object.entries(PAGES)) assert.deepEqual(read(fields).problems, [], name);
  for (const name of ['carry', 'posts', 'sticks', 'sofa']) assert.equal(measure.start(spec(PAGES[name]), 'en', 'reading'), '–', name);
  assert.equal(measure.start(spec(PAGES.fill), 'en', 'reading'), null);
  assert.equal(placesOf(spec(PAGES.posts)), 4);
});

test('string: on 210 the string laid on ribbon A reads at every length once cut, and carried to ribbon B', () => {
  const page = spec(PAGES.carry), k = 5, most = spanOf(page);
  let s = lay(opening(page), { o: 0 });
  assert.deepEqual([s.string, strung(s), said(page, s)], [{ on: { o: 0 }, len: 0, cut: false }, false, '–']);
  for (let len = 0; len <= most; len++) {
    const t = cut(stretch(page, s, len, k, most)), l = t.string.len;
    assert.equal(said(page, t), l === 0 ? '–' : l === 36 ? 'Ribbon A and the string are the same length.' : l > 36 ? 'The string is longer than ribbon A.' : 'Ribbon A is longer than the string.', `${len}`);
    assert.equal(said(page, stretch(page, s, len, k, most)), '–', 'uncut');
  }
  // The tip snaps to the other end within 12 pixels.
  assert.deepEqual([36 - TIP / k, 36 + TIP / k, 36 + TIP / k + 0.5].map(cm => stretch(page, s, cm, k, most).string.len), [36, 36, 39]);
  s = cut(stretch(page, s, 36, k, most));
  assert.equal(said(page, carry(s, { o: 1 })), 'The string is longer than ribbon B.');
  assert.equal(said(page, carry(s, null, { x: 3, y: 9 })), '–');
  const fromB = carry(cut(stretch(page, lay(opening(page), { o: 1 }), 30, k, most)), { o: 0 });
  assert.equal(said(page, fromB), 'Ribbon A is longer than the string.');
});

test('string: on 220 a stick laid in the space lies at the start post and the reading says whether it fits', () => {
  const page = spec(PAGES.posts), s = opening(page);
  const words = [0, 1, 2].map(i => said(page, drop(page, s, i, 0, 17)));
  assert.deepEqual(words, ['Stick A does not fit between the posts.', 'Stick B fits between the posts.', 'Stick C fits between the posts and fills the space exactly.']);
  assert.deepEqual(drop(page, s, 0, 0, 17).at[0], 0);
  // A second stick sends the first back to the place it came from.
  const a = drop(page, s, 0, 0), b = drop(page, a, 2, 0);
  assert.deepEqual([b.place, b.at], [[1, 2, 0], [6, 0, 0]]);
  assert.equal(said(page, b), 'Stick C fits between the posts and fills the space exactly.');
  // A stick dragged out of the space empties it, and the dash comes back.
  const out = drop(page, b, 2, 3, 4);
  assert.deepEqual([out.place, said(page, out)], [[1, 2, 3], '–']);
  // When the first stick's place was taken, it goes where the second stick came from.
  const moved = drop(page, drop(page, a, 1, 1, 0), 2, 0);
  assert.deepEqual(moved.place, [3, 1, 0]);
});

test('string: on 230 the string laid on the posts reads at every length, and carried to each stick', () => {
  const page = spec(PAGES.sticks), k = 4, most = spanOf(page), base = lay(opening(page), { sp: 0 });
  for (let len = 1; len <= most; len++) {
    const s = cut(stretch(page, base, len, 0, most)), l = s.string.len;
    assert.equal(said(page, s), l < 27 ? 'The string fits between the posts.' : l === 27 ? 'The string fits between the posts and fills the space exactly.' : 'The string does not fit between the posts.', `${len}`);
    assert.equal(said(page, carry(s, { o: 0 })), l === 33 ? 'Stick A and the string are the same length.' : l > 33 ? 'The string is longer than stick A.' : 'Stick A is longer than the string.');
    assert.equal(said(page, carry(s, { o: 1 })), l === 21 ? 'Stick B and the string are the same length.' : l > 21 ? 'The string is longer than stick B.' : 'Stick B is longer than the string.');
  }
  const s = cut(stretch(page, base, 26, k, most));
  assert.equal(said(page, s), 'The string fits between the posts and fills the space exactly.', 'the tip snaps to the far post');
  assert.equal(drop(page, s, 0, 2, 0), s, 'a fixed stick stays');
});

test('string: on 610 the string reads at every length on the sofa and in the doorway', () => {
  const page = spec(PAGES.sofa), base = lay(opening(page), { o: 0 });
  for (let len = 1; len <= 200; len++) {
    const s = cut(stretch(page, base, len, 0, 200)), door = carry(s, { sp: 0 });
    assert.equal(said(page, s), len === 85 ? 'The sofa and the string are the same length.' : len > 85 ? 'The string is longer than the sofa.' : 'The sofa is longer than the string.', `${len}`);
    assert.equal(said(page, door), len < 90 ? 'The string fits through the doorway.' : len === 90 ? 'The string fits through the doorway and fills the space exactly.' : 'The string does not fit through the doorway.', `${len}`);
  }
  assert.equal(cut(stretch(page, base, 80, 1.2, 200)).string.len, 85, 'the tip snaps to the sofa\'s back within 12px');
});

test('string: a key moves the tip a centimetre with no snap, and a cut string grows no longer', () => {
  const page = spec(PAGES.carry), most = spanOf(page);
  let s = lay(opening(page), { o: 0 });
  for (let n = 1; n <= 40; n++) { s = stretch(page, s, s.string.len + 1, 0, most); assert.equal(s.string.len, n); }
  s = cut(stretch(page, s, 30, 0, most));
  assert.deepEqual([stretch(page, s, 35, 0, most).string.len, stretch(page, s, 20, 0, most).string.len, stretch(page, s, 36, 5, most).string.len], [30, 20, 30]);
  // A new string from the ball starts again.
  assert.deepEqual(lay(s, { o: 1 }).string, { on: { o: 1 }, len: 0, cut: false });
});

test('string: on 220 a stick taken out of the space onto a full place leaves the space empty', () => {
  const page = spec(PAGES.posts), s = opening(page);
  // Stick C into the space, then onto stick B's place: B's home is that place, so B goes to the empty place C left.
  const inC = drop(page, s, 2, 0);
  const out = drop(page, inC, 2, 2, 4);
  assert.notEqual(out.place[1], 0, 'stick B does not go between the posts');
  assert.ok(!out.place.includes(0), 'the space is empty');
  assert.equal(said(page, out), '–');
  assert.deepEqual(out.place, [1, 3, 2]);
  // Stick A into the space and onto C's place: C keeps out of the space too.
  const out2 = drop(page, drop(page, s, 0, 0), 0, 3, 0);
  assert.ok(!out2.place.includes(0));
  assert.deepEqual(out2.place, [3, 2, 1]);
});

test('string: the goal fill draws sticks the string tells apart, and picking the one that fills reaches every draw', () => {
  const page = spec(PAGES.fill), c = page.challenge, goal = GOALS.fill, counts = new Set();
  for (let seed = 1; seed <= 400; seed++) {
    const t = goal.draw(c, page, dice(seed)), drawn = { ...page, ...goal.page(t) }, n = t.lengths.length;
    counts.add(n);
    assert.ok(t.space % 3 === 0 && t.space >= 24 && t.space <= 60, JSON.stringify(t));
    assert.equal(new Set(t.lengths).size, n);
    assert.ok(t.at.every(a => a >= 3 && a <= 12), JSON.stringify(t));
    const ends = [t.space, ...t.lengths.map((l, i) => l + t.at[i])];
    ends.forEach((a, i) => ends.forEach((b, j) => assert.ok(i === j || Math.abs(a - b) >= 2, `ends ${ends}`)));
    assert.equal(t.lengths.filter(l => l === t.space).length, 1);
    assert.ok(t.lengths.some(l => l < t.space) && t.lengths.some(l => l > t.space));
    assert.ok(t.lengths.every(l => [3, 6, 9].includes(Math.abs(l - t.space)) || l === t.space));
    assert.equal(goal.reach(page, c, t), null);
    const s = { ...opening(drawn), checked: true };
    assert.deepEqual(goal.holds(s, page, c, t), { done: false, note: 'pick' });
    t.lengths.forEach((l, i) => assert.deepEqual(goal.holds({ ...pick(s, i), checked: true }, page, c, t), l === t.space ? { done: true } : { done: false, note: l > t.space ? 'long' : 'short', vars: { pick: i } }));
    assert.ok(goal.once, 'one Check a draw');
    assert.deepEqual(goal.holds({ ...pick(s, t.lengths.indexOf(t.space)), checked: false }, page, c, t), { done: false });
  }
  assert.deepEqual([...counts].sort(), [4, 5]);
  assert.equal(string('en', 'measure_note-fill-long', { name: 'Stick C' }), 'Stick C is too long for the space. Press Another one for a new space.');
  assert.equal(string('en', 'measure_note-fill-short', { name: 'Stick C' }), 'Stick C fits but leaves room between the posts. Press Another one for a new space.');
});

test('string: a page with a space or a string out of place is told what to write', () => {
  const fails = (fields, words) => assert.match(read(fields).problems.join('\n'), words);
  const one = [{ kind: 'stick', length: 20, place: 2 }];
  fails({ spaces: [{ kind: 'posts', length: 30 }], objects: one }, /takes a place/);
  fails({ spaces: [{ kind: 'gate', length: 30, place: 1 }], objects: one }, /the bench look draws posts, doorway/);
  fails({ spaces: [{ kind: 'posts', length: 95, place: 1 }], objects: one }, /a space on the bench lies from 0 to 90/);
  fails({ spaces: [{ kind: 'posts', length: 30, place: 3 }], objects: one }, /give each space its own place/);
  fails({ spaces: [{ kind: 'posts', length: 30, place: 1 }], objects: [{ kind: 'stick', length: 20, place: 1, at: 4 }] }, /leave at out/);
  fails({ look: 'floor', objects: [{ kind: 'child', length: 120, place: 1 }, { kind: 'plant', length: 60, place: 2 }], boxes: [0, 0], string: true }, /string belongs to the bench and the rooms/);
  fails({ look: 'rooms', objects: [{ kind: 'sofa', length: 85 }], spaces: [{ kind: 'doorway', length: 90, place: 1 }] }, /place belongs to the bench/);
  fails({ challenge: { goal: 'fill', space: [24, 60], sticks: [4, 6] } }, /from 3 to 5/);
  fails({ challenge: { goal: 'fill', space: [10, 60], sticks: [4, 5] } }, /space is \[10,60\]/);
  fails({ challenge: { goal: 'fill', space: [25, 26], sticks: [4, 5] } }, /holds no whole number of clips/);
  fails({ challenge: { goal: 'fill', space: [24, 60], sticks: [4, 5] }, string: true }, /string is set by challenge.goal fill/);
});
