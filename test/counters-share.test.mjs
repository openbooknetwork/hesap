// Checks the share scene: counters in a tray shared onto plates, the links a text reads, and the figure's room on a
// phone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import counters from '../src/families/counters/index.mjs';
import { opening, counts, lineOf, pairsOf, turnOf, stuck, shared, move, tap, halve, unhalve, measuresOf } from '../src/families/counters/share-model.js';
import { SHARE_GOALS, ANSWER, answerOf, shareStart, verdict } from '../src/families/counters/share-goals.js';
import { checkState, lock, frozen } from '../src/kit/goal.js';
import { dice } from '../src/kit/random.js';
import { words, reading } from '../src/kit/written.js';
import { string } from '../src/node.mjs';

function read(fields) {
  const problems = [], ctx = { fail: (at, words) => problems.push(words) };
  let data = null;
  try { data = counters.read({ scene: 'share', ...fields }, { at: 'page.yaml' }, ctx).data; } catch (err) { problems.push(err.message); }
  return { data, problems };
}
const LINKS = ['plate-1', 'plate-2', 'tray', 'whole', 'same', 'over', 'written', 'reading'];
const opens = (fields, want) => {
  const r = read(fields);
  assert.deepEqual(r.problems, []);
  assert.deepEqual(Object.fromEntries(Object.keys(want).map(id => [id, counters.start(r.data, 'en', id)])), want);
  return r.data;
};

// The pages of section half-of-a-set, with the links their texts read as they open.
const P410 = { n: 10, plates: 2, readout: ['plate-1', 'plate-2', 'same'] };
const P420 = { n: 8, plates: 2, written: true, readout: ['plate-1', 'plate-2', 'same'] };
const P430 = { n: { stepper: [2, 20], start: 7 }, plates: 2, pair: 'auto', written: true, readout: ['plate-1', 'plate-2', 'over'] };

test('share: the pages of half-of-a-set open with the links their texts read', () => {
  opens(P410, { 'plate-1': '0', 'plate-2': '0', tray: '10', whole: '10', same: '–', over: '–', written: null, reading: null });
  opens(P420, { 'plate-1': '0', 'plate-2': '0', tray: '8', whole: '8', same: '–', over: '–', written: '1/2 of 8', reading: 'one half of 8' });
  opens(P430, { 'plate-1': '0', 'plate-2': '0', tray: '7', whole: '7', same: '–', over: '–', written: '1/2 of 7', reading: 'one half of 7' });
});

test('share: a page is told what it needs', () => {
  const fails = (fields, words) => assert.match(read(fields).problems.join('\n'), words);
  fails({ plates: 2 }, /n is missing/);
  fails({ n: 1, plates: 2 }, /from 2 to 20 counters/);
  fails({ n: 21, plates: 2 }, /from 2 to 20 counters/);
  fails({ n: { stepper: [2, 24], start: 7 }, plates: 2 }, /from 2 to 20 counters/);
  fails({ n: { stepper: [2, 20], start: 30 }, plates: 2 }, /a start between them/);
  fails({ n: 8, plates: 3 }, /write 2 or 4/);
  fails({ n: 8, plates: 4, pair: 'auto' }, /pair joins the counters of two plates/);
  fails({ n: 8, plates: 2, readout: ['written'] }, /readout names "written"/);
  fails({ n: 8, plates: 2, readout: ['plate-3'] }, /readout names "plate-3"/);
  fails({ n: 8, plates: 2, tap: 'tag' }, /tap/);
  assert.deepEqual(read({ n: 8 }).data.plates, 2);
});

// share taps every counter of the tray in turn, as a reader does, and gives the state after each tap.
function share(s) {
  const out = [s];
  while (s.lists.tray.length) { const next = tap(s, s.lists.tray[0]); if (!next) break; s = next; out.push(s); }
  return out;
}
const T = (key, vars) => string('en', `hesap_${key}`, vars);
const int = String;
const sizes = s => Object.fromEntries(Object.entries(s.lists).map(([id, l]) => [id, l.length]));

test('share: tapping the tray shares every number from 2 to 20 one at a time, and every link follows', () => {
  const spec = read(P430).data;
  for (const n of [spec.nCtl.lo, ...Array.from({ length: 17 }, (_, i) => i + 3), spec.nCtl.hi]) {
    const steps = share(opening(spec, n));
    // A set shares into halves when none is left over, and an odd set leaves one in the tray.
    assert.equal(steps.length - 1, n - (n % 2), `${n} counters: the taps given out`);
    steps.forEach((s, k) => {
      const c = counts(spec, s), whole = k === n && n % 2 === 0;
      assert.equal(c['plate-1'], Math.ceil(k / 2), `${n} counters, ${k} taps: plate 1`);
      assert.equal(c['plate-2'], Math.floor(k / 2), `${n} counters, ${k} taps: plate 2`);
      assert.equal(c.tray, n - k);
      assert.equal(c.whole, n);
      assert.equal(c.same, k === 0 ? null : k % 2 ? 'different' : 'same');
      assert.equal(c.over, n - k < 2 && k % 2 === 0 ? n - k : null, `${n} counters, ${k} taps: left over`);
      assert.equal(turnOf(s, ['plate-1', 'plate-2']), `plate-${k % 2 + 1}`);
      assert.equal(pairsOf(spec, s).length, Math.floor(k / 2));
      const line = lineOf(spec, s);
      assert.equal(words(line, int, T), whole ? `1/2 of ${n} = ${n / 2}` : `1/2 of ${n}`);
      assert.equal(reading(line, int, T), whole ? `one half of ${n} is ${n / 2}` : `one half of ${n}`);
      assert.equal(shared(s), whole);
    });
    const last = steps.at(-1);
    assert.equal(stuck(last), n % 2 === 1, `${n} counters: the last counter stays in the tray`);
    if (n % 2) assert.equal(tap(last, last.lists.tray[0]), null);
  }
});

test('share: a drag carries a counter onto either plate, from plate to plate, and back to its place in the tray', () => {
  const spec = read(P420).data;
  // Oak's slip: 2 counters on plate 1 and none on plate 2 is no half.
  let s = move(move(opening(spec), 0, 'plate-1'), 1, 'plate-1');
  assert.deepEqual([counts(spec, s)['plate-1'], counts(spec, s)['plate-2'], counts(spec, s).same], [2, 0, 'different']);
  assert.equal(words(lineOf(spec, s), int, T), '1/2 of 8');
  // The muddle: 5 and 3 with an empty tray keeps the line open, and one counter moved across makes 4 and 4.
  for (const id of [2, 3, 4]) s = move(s, id, 'plate-1');
  for (const id of [5, 6, 7]) s = move(s, id, 'plate-2');
  assert.deepEqual(sizes(s), { tray: 0, 'plate-1': 5, 'plate-2': 3 });
  assert.equal(counts(spec, s).over, null);
  assert.equal(words(lineOf(spec, s), int, T), '1/2 of 8');
  s = move(s, 4, 'plate-2');
  assert.equal(words(lineOf(spec, s), int, T), '1/2 of 8 = 4');
  assert.equal(reading(lineOf(spec, s), int, T), 'one half of 8 is 4');
  assert.deepEqual([counts(spec, s).same, counts(spec, s).over], ['same', 0]);
  // A tap on a plate sends a counter back to its own place in the tray, which opens the line again.
  s = tap(s, 4);
  assert.deepEqual(s.lists.tray, [4]);
  assert.equal(words(lineOf(spec, s), int, T), '1/2 of 8');
  s = move(move(s, 0, 'tray'), 6, 'tray');
  assert.deepEqual(s.lists.tray, [0, 4, 6]);
});

test('share: 7 marbles leave 1 over, and a drag of the last one onto a plate leaves it alone at the foot of its column', () => {
  const spec = read(P430).data;
  let s = share(opening(spec, 7)).at(-1);
  assert.deepEqual([s.lists['plate-1'].length, s.lists['plate-2'].length, counts(spec, s).over], [3, 3, 1]);
  s = move(s, s.lists.tray[0], 'plate-1');
  assert.deepEqual([s.lists['plate-1'].length, s.lists['plate-2'].length, counts(spec, s).over, pairsOf(spec, s).length], [4, 3, null, 3]);
  assert.equal(words(lineOf(spec, s), int, T), '1/2 of 7');
});

test('share: the readouts and links a page offers', () => {
  assert.deepEqual(measuresOf(read(P410).data), ['plate-1', 'plate-2', 'tray', 'whole', 'same', 'over']);
  assert.deepEqual(measuresOf(read(P420).data), LINKS);
  assert.deepEqual(measuresOf(read({ n: 12, plates: 4 }).data), ['plate-1', 'plate-2', 'plate-3', 'plate-4', 'tray', 'whole', 'same', 'over']);
  assert.deepEqual(measuresOf(read(P520).data), ['plate-1', 'plate-2', 'plate-1a', 'plate-1b', 'plate-2a', 'plate-2b', 'tray', 'whole', 'same', 'over', 'written', 'reading']);
  assert.deepEqual(measuresOf(read(P730).data), []);
});

// The pages of section quarter-of-a-set.
const P510 = { n: 12, plates: 4, on: [4, 0, 0, 0], written: true, readout: ['plate-1', 'plate-2', 'plate-3', 'plate-4', 'same'] };
const P520 = { n: 20, plates: 2, halve: true, written: true, readout: ['plate-1', 'plate-1a', 'plate-1b', 'same'] };
const P610 = { look: 'chocolate', n: 8, plates: { segment: [2, 4], start: 2 }, written: true, readout: ['tray', 'plate-1', 'same'] };
const P730 = { challenge: { goal: 'fraction-of-set', fractions: ['one-half', 'one-quarter'], n: [4, 20] } };

test('share: the pages of quarter-of-a-set open with the links their texts read', () => {
  opens(P510, { 'plate-1': '4', 'plate-2': '0', 'plate-3': '0', 'plate-4': '0', tray: '8', whole: '12', same: 'different numbers', over: '–', written: '1/4 of 12', reading: 'one quarter of 12' });
  opens(P520, { 'plate-1': '0', 'plate-2': '0', 'plate-1a': '–', 'plate-1b': '–', 'plate-2a': '–', 'plate-2b': '–', tray: '20', whole: '20', same: '–', written: '1/2 of 20', reading: 'one half of 20' });
  opens(P610, { tray: '8', whole: '8', 'plate-1': '0', 'plate-2': '0', 'plate-3': '–', same: '–', written: '1/2 of 8', reading: 'one half of 8' });
  assert.deepEqual(read(P730).problems, []);
  assert.equal(counters.start(read(P730).data, 'en', 'plate-1'), null);
});

test('share: 510 puts a wrong quarter right, both ways the plan names', () => {
  const spec = read(P510).data, s0 = opening(spec);
  // The arrow starts under plate 2, the leftmost of the plates with the fewest counters.
  assert.equal(turnOf(s0, ['plate-1', 'plate-2', 'plate-3', 'plate-4']), 'plate-2');
  // Shared first: the 8 go to plates 2, 3, 4, 2, 3, 4, 2, 3, which gives 4, 3, 3 and 2.
  const taps = share(s0);
  assert.deepEqual(taps.slice(1).map(s => [1, 2, 3, 4].map(j => s.lists[`plate-${j}`].length).join('')),
    ['4100', '4110', '4111', '4211', '4221', '4222', '4322', '4332']);
  taps.forEach((s, k) => assert.deepEqual([counts(spec, s).tray, counts(spec, s).same, words(lineOf(spec, s), int, T)], [8 - k, 'different', '1/4 of 12'], `510, ${k} taps`));
  let s = taps.at(-1);
  assert.deepEqual(sizes(s), { tray: 0, 'plate-1': 4, 'plate-2': 3, 'plate-3': 3, 'plate-4': 2 });
  assert.equal(counts(spec, s).same, 'different');
  s = move(s, s.lists['plate-1'][0], 'plate-4');
  assert.deepEqual([counts(spec, s).same, counts(spec, s).over, words(lineOf(spec, s), int, T), reading(lineOf(spec, s), int, T)], ['same', 0, '1/4 of 12 = 3', 'one quarter of 12 is 3']);
  // One counter back from plate 1 first, then the tray shared.
  s = share(tap(s0, s0.lists['plate-1'][0])).at(-1);
  assert.deepEqual(sizes(s), { tray: 0, 'plate-1': 3, 'plate-2': 3, 'plate-3': 3, 'plate-4': 3 });
  assert.equal(words(lineOf(spec, s), int, T), '1/4 of 12 = 3');
});

test('share: 520 halves each plate onto two small plates, and taking them away sends the counters up', () => {
  const spec = read(P520).data;
  let s = share(opening(spec)).at(-1);
  assert.deepEqual([counts(spec, s)['plate-1'], counts(spec, s).same, words(lineOf(spec, s), int, T)], [10, 'same', '1/2 of 20 = 10']);
  s = halve(s);
  const c = counts(spec, s);
  assert.deepEqual([c['plate-1a'], c['plate-2b'], c.same, words(lineOf(spec, s), int, T)], [0, 0, null, '1/4 of 20']);
  // Each tap on a counter of a plate puts it on the next small plate under that plate in turn.
  const steps = [];
  for (const p of ['plate-1', 'plate-2']) while (s.lists[p].length) { s = tap(s, s.lists[p][0]); steps.push(counts(spec, s)); }
  steps.forEach((c, k) => {
    const j = k + 1, first = Math.min(j, 10), second = Math.max(0, j - 10);
    assert.deepEqual([c['plate-1'], c['plate-1a'], c['plate-1b'], c['plate-2'], c['plate-2a'], c['plate-2b']],
      [10 - first, Math.ceil(first / 2), Math.floor(first / 2), 10 - second, Math.ceil(second / 2), Math.floor(second / 2)], `520, ${j} taps after halving`);
    assert.equal(c.same, j === 20 ? 'same' : 'different', `520, ${j} taps after halving`);
  });
  assert.deepEqual(sizes(s), { tray: 0, 'plate-1': 0, 'plate-2': 0, 'plate-1a': 5, 'plate-1b': 5, 'plate-2a': 5, 'plate-2b': 5 });
  assert.deepEqual([counts(spec, s).same, words(lineOf(spec, s), int, T), reading(lineOf(spec, s), int, T)], ['same', '1/4 of 20 = 5', 'one quarter of 20 is 5']);
  // A tap on a counter of a small plate sends it back up.
  assert.deepEqual(sizes(tap(s, s.lists['plate-2b'][0])), { tray: 0, 'plate-1': 0, 'plate-2': 1, 'plate-1a': 5, 'plate-1b': 5, 'plate-2a': 5, 'plate-2b': 4 });
  s = unhalve(s);
  assert.deepEqual(sizes(s), { tray: 0, 'plate-1': 10, 'plate-2': 10 });
  assert.deepEqual([counts(spec, s)['plate-1a'], words(lineOf(spec, s), int, T)], [null, '1/2 of 20 = 10']);
});

test('share: 610 shares the bar onto 2 plates and then onto 4, with the segment at both its values', () => {
  const spec = read(P610).data;
  for (const [k, want] of [[2, '1/2 of 8 = 4'], [4, '1/4 of 8 = 2']]) {
    const s0 = opening({ ...spec, on: null }, 8, k), s = share(s0).at(-1), c = counts(spec, s);
    assert.deepEqual([counts(spec, s0).tray, counts(spec, s0)['plate-4'] ?? null], [8, k === 4 ? 0 : null]);
    assert.deepEqual([c.tray, c['plate-1'], c.same, words(lineOf(spec, s), int, T)], [0, 8 / k, 'same', want]);
    assert.equal(reading(lineOf(spec, s), int, T), k === 2 ? 'one half of 8 is 4' : 'one quarter of 8 is 2');
  }
});

test('share: the fields of quarter-of-a-set are told what they need', () => {
  const fails = (fields, words) => assert.match(read(fields).problems.join('\n'), words);
  fails({ n: 12, plates: 4, on: [4, 0, 0] }, /one number for each of the 4 plates/);
  fails({ n: 12, plates: 4, on: [10, 4, 0, 0] }, /at most the 12 counters/);
  fails({ n: 12, plates: 2, on: [4, 0], halve: true }, /leave halve and pair out/);
  fails({ n: 20, plates: 4, halve: true }, /halve sets small plates under two plates/);
  fails({ n: 20, plates: { segment: [2, 4] }, halve: true }, /write plates: 2/);
  fails({ n: 8, plates: { segment: [2, 3] } }, /segment of 2 and 4/);
  fails({ look: 'chocolate', n: 10, plates: 2 }, /8 or 12 pieces/);
  fails({ look: 'chocolate', n: { stepper: [8, 12] }, plates: 2 }, /8 or 12 pieces/);
  fails({ n: 20, plates: 2, halve: true, pair: 'auto' }, /leave halve out/);
  fails({ ...P730, n: 8 }, /n is set by challenge.goal/);
  fails({ ...P730, readout: ['tray'] }, /give the challenge's answer away/);
  fails({ challenge: { goal: 'fraction-of-set', fractions: ['one-third'], n: [4, 20] } }, /fractions/);
  fails({ challenge: { goal: 'fraction-of-set', fractions: ['one-quarter'], n: [5, 7] } }, /shares into one-quarter/);
  fails({ challenge: { goal: 'fraction-of-set', fractions: ['one-half'], n: [1, 30] } }, /from 2 to 20/);
  fails({ challenge: { goal: 'make-whole', n: [4, 20] } }, /the goals are fraction-of-set/);
});

test('fraction-of-set: every draw shares with none left over, starts the stepper on 1 or, for an answer of 1, on 2, and sharing finds the answer', () => {
  const spec = read(P730).data, c = spec.challenge, g = SHARE_GOALS['fraction-of-set'], starts = { 2: 0, 4: 0 }, fr = { 'one-half': 0, 'one-quarter': 0 };
  for (let seed = 1; seed <= 400; seed++) {
    const roll = dice(seed), t = g.draw(c, spec, roll), k = g.plates(roll), a = g.answerStart(roll, t);
    starts[k]++; fr[t.fraction]++;
    assert.deepEqual(Object.keys(t), ['fraction', 'd', 'n'], 'the starts of the segment and the stepper stay out of the target');
    assert.equal(t.n % t.d, 0); assert.ok(t.n >= 4 && t.n <= 20);
    assert.equal(a, answerOf(t) === 1 ? 2 : 1, `seed ${seed}: the stepper starts on ${a}, and the answer is ${answerOf(t)}`);
    assert.equal(g.holds(shareStart(spec, t), spec, c, t).done, false);
    assert.equal(g.holds({ checked: true, answer: a }, spec, c, t).done, false);
    assert.equal(g.reach(spec, c, t), null);
    // The reader sets out as many plates as the fraction's bottom number, shares every counter and counts one plate.
    const shared = share(opening({ plates: t.d }, t.n, t.d)).at(-1);
    assert.deepEqual(g.holds({ checked: true, answer: shared.lists['plate-1'].length }, spec, c, t), { done: true }, `seed ${seed}: ${JSON.stringify(t)}`);
    // The plates and the tray do not count: the answer alone reaches the goal, before Check it does not.
    assert.equal(g.holds({ checked: false, answer: answerOf(t) }, spec, c, t).done, false);
  }
  assert.ok(starts[2] > 100 && starts[4] > 100 && fr['one-half'] > 100 && fr['one-quarter'] > 100, JSON.stringify([starts, fr]));
});

test('fraction-of-set: a Check ends the draw, and its words name what is off in the reader\'s numbers', () => {
  const spec = read(P730).data, c = spec.challenge, en = (key, vars) => string('en', `counters_${key}`, vars);
  // checked presses Check on answer a, and the kit locks its verdict.
  const checked = (t, a) => { const cs = checkState(), g = SHARE_GOALS[c.goal]; cs.checked = true; lock(g, cs, g.holds({ checked: true, answer: a }, null, c, t)); return cs; };
  const say = (t, a, cs = checked(t, a)) => verdict(c, t, cs, a, en, String);
  const half14 = { fraction: 'one-half', d: 2, n: 14 }, q12 = { fraction: 'one-quarter', d: 4, n: 12 };
  // Before Check the line states the goal, the stepper is named, and the status says the goal is not reached yet.
  const open = checkState();
  assert.deepEqual(say(half14, 6, open), { goal: 'Find one half of the 14 counters, set your answer, then press Check.', label: 'One half of 14 is', done: false, note: undefined });
  assert.equal(say(q12, 2, open).label, 'One quarter of 12 is');
  assert.equal(frozen(open), false);
  // Check locks the draw, so the figure and the controls rest until Another one.
  assert.equal(frozen(checked(half14, 6)), true);
  assert.equal(frozen(checked(half14, 7)), true);
  // A wrong answer says what it is not and how to find it, and keeps the answer back.
  assert.equal(say(half14, 6).note, 'One half of 14 is more than 6. Share the 14 counters onto 2 plates and count the counters on one plate.');
  assert.equal(say({ fraction: 'one-half', d: 2, n: 4 }, 19).note, 'One half of 4 is less than 19. Share the 4 counters onto 2 plates and count the counters on one plate.');
  assert.equal(say(q12, 6).note, 'One quarter of 12 is less than 6. Share the 12 counters onto 4 plates and count the counters on one plate.');
  assert.equal(say(q12, 1).note, 'One quarter of 12 is more than 1. Share the 12 counters onto 4 plates and count the counters on one plate.');
  // An answer of 1, such as one quarter of 4, starts the stepper on 2.
  assert.equal(SHARE_GOALS['fraction-of-set'].answerStart(dice(1), { fraction: 'one-half', d: 2, n: 2 }), 2);
  assert.deepEqual(say(half14, 7), { goal: 'Find one half of the 14 counters, set your answer, then press Check.', label: 'One half of 14 is', done: true, note: undefined });
  assert.equal(say(q12, 3).done, true);
  assert.match(en('hint-fraction-of-set-quarter'), /^One quarter is one of 4 equal parts\. Set out 4 plates/);
});

// The figures draw into a document, which a test stands in for with elements that keep their attributes.
const fakeDocument = () => { globalThis.document ??= { createElementNS: (ns, tag) => ({ tag, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, append() {} }) }; };
// The figure's room on a 390px phone, inside the stage's edge, and on a wide screen.
const PHONE = { w: 362, h: 454 }, WIDE = { w: 762, h: 790 };

// The figure of each kind of page, as the scene builds it, for n counters on k plates.
const KINDS = [['plates', {}], ['pair', { pair: true }], ['halve', { halve: true }], ['chocolate', { chocolate: true }]];

test('share: on a phone, at every number from 2 to 20, a counter stays 18px wide, a round plate 56px, and every counter fits its place', async () => {
  fakeDocument();
  const { tray, bar, plates, room } = await import('../src/families/counters/share-figures.js'), { arrange } = await import('../src/families/counters/places.js');
  const { R } = await import('../src/families/counters/counter.js');
  for (const [kind, o] of KINDS) for (const k of o.pair || o.halve ? [2] : [2, 4]) for (const n of o.chocolate ? [8, 12] : Array.from({ length: 19 }, (_, i) => i + 2)) {
    const name = `${n} counters on ${k} plates, ${kind}`;
    const blocks = [o.chocolate ? bar(n) : tray(n), plates(k, o.pair ? n : room(n, k), { pair: o.pair, line: true, halve: o.halve ? room(n, 4) : 0 })];
    const best = arrange(blocks, PHONE.w, PHONE.h), scale = Math.min(1.7, best.scale);
    assert.ok(2 * R * scale >= 18, `${name}: a counter is ${(2 * R * scale).toFixed(1)}px on a phone`);
    const drawn = Object.assign({}, ...best.items.map(it => it.v.draw(it.x, it.y).places)), ids = Object.keys(drawn).filter(id => id !== 'tray');
    const inside = (b, p) => p.x - R >= b.x && p.x + R <= b.x + b.w && p.y - R >= b.y && p.y + R <= b.y + b.h;
    for (let i = 0; i < n; i++) assert.ok(inside(drawn.tray.box, drawn.tray.pos(i)), `${name}: counter ${i} lies in the tray`);
    assert.equal(ids.length, k + (o.halve ? 4 : 0));
    for (const id of ids) {
      const P = drawn[id];
      // A plate of a pair page is one column wide, a finger wide at least, and takes a drop in the gap beside it too.
      const narrow = Math.min(P.box.w, P.box.h) * scale;
      assert.ok(narrow >= (o.pair ? 44 : 56), `${name}: ${id} is ${narrow.toFixed(0)}px on a phone`);
      // A plate holds every counter of the set, closer together once it holds more than it is drawn round.
      for (let m = 1; m <= n; m++) for (let i = 0; i < m; i++) {
        const p = P.pos(i, m);
        if (o.pair) assert.ok(inside(P.box, p), `${name}: ${m} counters on ${id}, counter ${i} lies on it`);
        else assert.ok(Math.hypot(p.x - P.c.x, p.y - P.c.y) + R <= P.r - 6 + 1e-9, `${name}: ${m} counters on ${id}, counter ${i} lies on it`);
        assert.ok(P.hit(p), `${name}: a counter dropped on ${id} lands there`);
        for (const other of ids) if (other !== id) assert.ok(!drawn[other].hit(p), `${name}: a counter on ${id} is not on ${other}`);
        assert.ok(!drawn.tray.hit(p), `${name}: a counter on ${id} is not in the tray`);
      }
    }
  }
  // The wide screen draws the page of 10 counters near full size.
  const wide = arrange([tray(10), plates(2, room(10, 2))], WIDE.w, WIDE.h);
  assert.ok(Math.min(1.7, wide.scale) >= 1);
});
