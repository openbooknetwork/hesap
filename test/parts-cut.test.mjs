// Checks the cut scene of the parts family: the parts a cut leaves at every place it settles, whether they are
// equal, a part turned round onto the other, and the links of the pages of halves-and-quarters.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import parts from '../src/families/parts/index.mjs';
import { opening, partsOf, areaOf, equalOf, settle, fitOf, valueOf, eighth, chordOf, lineOf, cornerAngle, halve, unhalve, turnStep, turnTo, grassOf, mediansOf, reachOf, stopsOf, farOf, FAR } from '../src/families/parts/cut-model.js';

function read(fields) {
  const problems = [], ctx = { fail: (at, words) => problems.push(words) };
  const r = parts.read({ scene: 'cut', ...fields }, { at: 'page.yaml' }, ctx);
  return { data: r.data, has: r.has, problems };
}
const spec = fields => { const r = read(fields); assert.deepEqual(r.problems, []); return r.data; };
const PAGES = {
  110: { look: 'sandwich', wholes: [{ shape: 'square', cuts: [{ angle: 0, at: -3, move: 'slide' }] }] },
  120: { wholes: [{ shape: 'rectangle', cuts: [{ angle: 0, at: -1, move: 'slide' }] }], fit: true, readout: ['equal'] },
  130: { wholes: [{ shape: 'square', cuts: [{ angle: 0, at: -1, move: 'free' }, { angle: 90, at: 2, move: 'free' }] }], readout: ['parts', 'equal'] },
};
const at = (sp, s, j, a, angle) => { const w = s.wholes[0]; w.cuts[j] = { ...w.cuts[j], at: a, ...(angle === undefined ? {} : { angle }) }; return s; };
const eq = v => v ? v.key.replace('value-', '') : v;
const shares = w => partsOf(w).map(p => Math.round(areaOf(p) / areaOf(partsOf({ ...w, cuts: [] })[0]) * 64 * 100) / 100);

test('cut: the pages of equal-parts read and link what they show as they open', () => {
  assert.deepEqual(read(PAGES[110]).problems, []);
  assert.deepEqual(['parts', 'equal'].map(id => parts.start(spec(PAGES[120]), 'en', id)), ['2', 'unequal']);
  assert.deepEqual(['parts', 'equal'].map(id => parts.start(spec(PAGES[130]), 'en', id)), ['4', 'unequal']);
  assert.deepEqual(['parts', 'equal'].map(id => parts.start(spec(PAGES[130]), 'tr', id)), ['4', 'unequal']);
  assert.equal(parts.start(spec(PAGES[120]), 'en', 'shaded'), null);
  assert.ok(read(PAGES[130]).has('equal'));
});

test('cut: the sandwich cut leaves two parts at every whole eighth inside the bread, and one at the edge and past it', () => {
  const sp = spec(PAGES[110]);
  for (let a = -FAR; a <= FAR; a++) {
    const s = at(sp, opening(sp), 0, a), w = s.wholes[0], n = partsOf(w).length;
    assert.equal(n, Math.abs(a) >= 4 ? 1 : 2, `at ${a}`);
    assert.equal(eq(valueOf(sp, s, 'equal')), n === 1 ? null : a === 0 ? 'equal' : 'unequal');
    if (n === 2) assert.deepEqual(shares(w), [(a + 4) * 8, (4 - a) * 8]);
    assert.equal(chordOf(w, lineOf(w, w.cuts[0])) === null, Math.abs(a) > 4);
  }
  // The page opens on 1/8 of the bread left of the cut and 7/8 right of it.
  assert.deepEqual(shares(opening(sp).wholes[0]), [8, 56]);
});

test('cut: the rectangle turned round sticks out by twice the cut\'s distance from the middle, and covers exactly at it', () => {
  const sp = spec(PAGES[120]);
  for (let a = -FAR; a <= FAR; a++) {
    const s = at(sp, opening(sp), 0, a), w = s.wholes[0], f = fitOf(w), n = partsOf(w).length;
    assert.equal(eq(valueOf(sp, s, 'equal')), n === 1 ? null : a === 0 ? 'equal' : 'unequal', `at ${a}`);
    if (Math.abs(a) >= 4) continue;
    // A cut left of the middle leaves the right part bigger, so it sticks out. Right of it, it leaves the other bare.
    assert.equal(!!f.out, a < 0); assert.equal(!!f.bare, a > 0);
    if (a) assert.ok(Math.abs(areaOf(f.out ?? f.bare) - 2 * Math.abs(a) * 4) < 1e-9, `the strip at ${a} is ${2 * Math.abs(a)} by 4`);
  }
  const f = fitOf(opening(sp).wholes[0]);
  assert.ok(Math.abs(areaOf(f.out) - 8) < 1e-9 && f.bare === null, 'the opening sticks out a strip 2 by 4');
});

test('cut: two cuts make 4 parts of 18, 30, 6 and 10 sixty-fourths, and a cross through the middle 4 equal parts', () => {
  const sp = spec(PAGES[130]), s = opening(sp);
  assert.deepEqual(shares(s.wholes[0]).sort((a, b) => a - b), [6, 10, 18, 30]);
  for (let a = -FAR; a <= FAR; a++) for (let b = -FAR; b <= FAR; b++) {
    const t = at(sp, at(sp, opening(sp), 0, a), 1, b), n = valueOf(sp, t, 'parts');
    assert.equal(n, (Math.abs(a) < 4 ? 2 : 1) * (Math.abs(b) < 4 ? 2 : 1), `${a}, ${b}`);
    assert.equal(eq(valueOf(sp, t, 'equal')), n === 1 ? null : (a === 0 || Math.abs(a) >= 4) && (b === 0 || Math.abs(b) >= 4) ? 'equal' : 'unequal', `${a}, ${b}`);
  }
  // Every angle a cut through the middle settles on keeps the cross's parts equal when the other cut turns with it at
  // a right angle, and one cut turned off it leaves 4 unequal parts.
  for (let angle = 0; angle < 180; angle += 15) {
    const t = at(sp, at(sp, opening(sp), 0, 0, angle), 1, 0, angle + 90 >= 180 ? angle - 90 : angle + 90);
    assert.deepEqual([valueOf(sp, t, 'parts'), eq(valueOf(sp, t, 'equal'))], [4, 'equal'], `${angle}°`);
  }
  const off = at(sp, at(sp, opening(sp), 0, 0, 15), 1, 0, 90);
  assert.deepEqual([valueOf(sp, off, 'parts'), eq(valueOf(sp, off, 'equal'))], [4, 'unequal']);
  // Two cuts that run the same way apart make 3 parts, and two on one another 2.
  assert.equal(valueOf(sp, at(sp, at(sp, opening(sp), 0, -2, 0), 1, 2, 0), 'parts'), 3);
  assert.equal(valueOf(sp, at(sp, at(sp, opening(sp), 0, 1, 0), 1, 1, 0), 'parts'), 2);
});

test('cut: a cut let go settles on a whole eighth and on a step of 15° or a corner, and past 180° turns round', () => {
  const sq = { shape: 'square' }, rect = { shape: 'rectangle' };
  assert.deepEqual(settle(sq, { angle: 7, c: 0.4 * eighth(sq) }), { angle: 0, at: 0 });
  assert.deepEqual(settle(sq, { angle: 8, c: 0.6 * eighth(sq) }), { angle: 15, at: 1 });
  assert.deepEqual(settle(sq, { angle: 44, c: 0 }), { angle: 45, at: 0 });
  assert.deepEqual(settle(rect, { angle: 62, c: 0 }), { angle: cornerAngle(rect, 'corners-2'), at: 0 });
  assert.deepEqual(settle(sq, { angle: 178, c: 2 * eighth(sq) }), { angle: 0, at: -2 });
  assert.deepEqual(settle(sq, { angle: 30, c: 9 * eighth(sq) }), { angle: 30, at: FAR });
  assert.deepEqual(settle(sq, { angle: 30, c: 1.4 * eighth(sq) }, 'turn'), { angle: 30, at: 0 });
  assert.deepEqual(settle({ shape: 'circle' }, { angle: 50, c: 0 }), { angle: 45, at: 0 });
});

test('cut: equal parts lie within 1% of each other', () => {
  assert.equal(equalOf([1]), null);
  assert.equal(equalOf([1, 1.009]), true);
  assert.equal(equalOf([1, 1.02]), false);
});

test('cut: a page that breaks the rules of its fields is told what to write', () => {
  const words = fields => read(fields).problems.join(' | ');
  assert.match(words({ look: 'sandwich', wholes: [{ shape: 'circle' }] }), /sandwich takes one square/);
  assert.match(words({ wholes: [{ shape: 'square', cuts: [{ at: 1, move: 'turn' }] }] }), /write at: 0/);
  assert.match(words({ wholes: [{ shape: 'circle', cuts: [{ angle: 'corners-1' }] }] }), /corner to corner takes a square/);
  assert.match(words({ fit: true, wholes: [{ shape: 'square', cuts: [{}, { angle: 90 }] }] }), /takes one cut/);
  assert.match(words({ fit: true, wholes: [{ shape: 'triangle', cuts: [{}] }] }), /leave the triangle out/);
  assert.match(words({ wholes: [{ shape: 'square' }, { shape: 'square' }] }), /give each an id/);
  assert.match(words({ wholes: [{ shape: 'square' }], readout: ['shaded'] }), /reads out parts, equal/);
  assert.match(words({ wholes: [{ shape: 'square', cuts: [{ move: 'free' }, { move: 'free' }, { move: 'free' }, { move: 'free' }] }] }), /at most 3/);
});

const PAGES_HALVES = {
  210: { tap: 'shade', wholes: [{ shape: 'circle', cuts: [{ angle: 0 }] }], readout: ['parts', 'equal', 'name'] },
  220: { middle: true, fit: true, wholes: [{ shape: { segment: ['square', 'rectangle', 'circle'], start: 'square' }, cuts: [{ angle: 0, move: 'turn' }] }], readout: ['parts', 'equal'] },
  230: { middle: true, wholes: [{ shape: 'triangle', cuts: [{ angle: 90, move: 'turn' }] }], readout: ['parts', 'equal'] },
  240: { tap: 'shade', written: true, wholes: [{ shape: 'rectangle', cuts: [{ angle: 0 }] }], readout: ['parts', 'shaded'] },
  250: { tap: 'shade', written: true, wholes: [{ shape: 'square', size: 6, id: 'big', cuts: [{ angle: 0 }] }, { shape: 'square', size: 4, id: 'small', cuts: [{ angle: 0 }] }], readout: ['compare'] },
};
// subsets gives every set of the parts 0 to n − 1.
const subsets = n => Array.from({ length: 2 ** n }, (_, m) => Array.from({ length: n }, (_, i) => i).filter(i => m >> i & 1));
const words = (sp, s, id) => { const v = valueOf(sp, s, id); return v === null ? '–' : typeof v === 'number' ? String(v) : v.frac ? `${v.frac.n}/${v.frac.d}` : (v.key ?? v.kit).replace(/^(value|fraction)-/, ''); };
const shade = (s, i, on) => { s.wholes[i].shaded = on; return s; };

test('cut: the pages of halves link what they show as they open', () => {
  const ids = { 210: ['parts', 'equal', 'shaded', 'name'], 220: ['parts', 'equal'], 230: ['parts', 'equal'], 240: ['parts', 'shaded', 'bottom', 'top', 'fraction'], 250: ['compare', 'name-big', 'name-small', 'fraction-big', 'fraction-small'] };
  const want = { 210: ['2', 'equal', '0', '–'], 220: ['2', 'equal'], 230: ['2', 'unequal'], 240: ['2', '0', '–', '–', '–'], 250: ['–', '–', '–', '–', '–'] };
  for (const [n, list] of Object.entries(ids)) assert.deepEqual(list.map(id => parts.start(spec(PAGES_HALVES[n]), 'en', id)), want[n], `page ${n}`);
});

test('cut: every shading of two halves names one half or the whole, and writes 1/2', () => {
  for (const n of [210, 240]) {
    const sp = spec(PAGES_HALVES[n]);
    for (const on of subsets(2)) {
      const s = shade(opening(sp), 0, on);
      assert.equal(words(sp, s, 'shaded'), String(on.length));
      assert.equal(words(sp, s, 'name'), ['–', 'one-half', 'whole'][on.length]);
      assert.equal(words(sp, s, 'fraction'), ['–', '1/2', 'whole'][on.length]);
      if (n === 240) assert.deepEqual([words(sp, s, 'top'), words(sp, s, 'bottom')], on.length === 1 ? ['1', '2'] : ['–', '–']);
    }
  }
});

test('cut: a cut turned round the middle halves a square, a rectangle and a circle at every step, and a triangle only up and down', () => {
  const sp = spec(PAGES_HALVES[220]);
  for (const shape of ['square', 'rectangle', 'circle']) for (let angle = 0; angle < 180; angle += 15) {
    const s = opening(sp); s.wholes[0].shape = shape; s.wholes[0].cuts[0].angle = angle;
    assert.deepEqual([words(sp, s, 'parts'), words(sp, s, 'equal')], ['2', 'equal'], `${shape} at ${angle}°`);
    assert.equal(fitOf(s.wholes[0]).out, null); assert.equal(fitOf(s.wholes[0]).bare, null);
  }
  const t = spec(PAGES_HALVES[230]);
  for (let angle = 0; angle < 180; angle += 15) {
    const s = opening(t); s.wholes[0].cuts[0].angle = angle;
    assert.deepEqual([words(t, s, 'parts'), words(t, s, 'equal')], ['2', angle === 0 ? 'equal' : 'unequal'], `triangle at ${angle}°`);
  }
  // Across through the middle the triangle's top part is 8 of its 18 squares.
  const s = opening(t), [top, bottom] = partsOf(s.wholes[0]).map(areaOf);
  assert.ok(Math.abs(top - 8) < 1e-9 && Math.abs(bottom - 10) < 1e-9);
});

test('cut: a half of the big square is bigger than a half of the small one, and two halves of one size are the same size', () => {
  const sp = spec(PAGES_HALVES[250]);
  for (const a of subsets(2)) for (const b of subsets(2)) {
    const s = shade(shade(opening(sp), 0, a), 1, b);
    const want = !a.length || !b.length ? '–' : 'bigger';
    assert.equal(words(sp, s, 'compare'), want, `${a} and ${b}`);
    assert.equal(words(sp, s, 'name-big'), ['–', 'one-half', 'whole'][a.length]);
    assert.equal(words(sp, s, 'fraction-small'), ['–', '1/2', 'whole'][b.length]);
  }
  const same = spec({ ...PAGES_HALVES[250], wholes: [{ shape: 'square', id: 'a', cuts: [{ angle: 0 }] }, { shape: 'square', id: 'b', cuts: [{ angle: 90 }] }] });
  assert.equal(words(same, shade(shade(opening(same), 0, [0]), 1, [1]), 'compare'), 'same');
  assert.equal(words(same, shade(shade(opening(same), 0, [0]), 1, [0, 1]), 'compare'), 'smaller');
});

const PAGES_QUARTERS = {
  310: { middle: true, halve: true, wholes: [{ shape: 'square', cuts: [{ angle: 0 }] }], readout: ['parts', 'equal'] },
  320: { tap: 'shade', halve: true, wholes: [{ shape: 'circle', cuts: [{ angle: 0 }] }], readout: ['shaded', 'name'] },
  330: { tap: 'shade', written: true, wholes: [{ shape: 'rectangle', cuts: [{ angle: 0 }, { angle: 90 }] }], readout: ['shaded', 'name'] },
  340: { look: 'sandwich', middle: true, wholes: [{ shape: 'square', cuts: [{ angle: 0, move: 'turn' }, { angle: 90, move: 'turn' }] }], readout: ['parts', 'equal'] },
  350: { tap: 'shade', wholes: [{ shape: 'rectangle', id: 'cross', cuts: [{ angle: 0 }, { angle: 90 }] }, { shape: 'rectangle', id: 'strips', cuts: [{ angle: 90, at: -1 }, { angle: 90 }, { angle: 90, at: 1 }] }], readout: ['compare'] },
  620: { look: 'garden', wholes: [{ shape: 'rectangle', size: [6, 4], cuts: [{ angle: 0, at: -3, move: 'free' }, { angle: 0, at: 1, move: 'free' }, { angle: 0, at: 2, move: 'free' }] }], readout: ['parts', 'equal'] },
};

test('cut: each part cut in half keeps the parts equal, and the shading covers the same ground', () => {
  const sp = spec(PAGES_QUARTERS[310]), s = opening(sp);
  s.wholes[0] = halve(s.wholes[0], true);
  assert.deepEqual([words(sp, s, 'parts'), words(sp, s, 'equal')], ['4', 'equal']);
  s.wholes[0] = unhalve(s.wholes[0]);
  assert.deepEqual([words(sp, s, 'parts'), words(sp, s, 'equal'), s.wholes[0].cuts.length], ['2', 'equal', 1]);
  const t = spec(PAGES_QUARTERS[320]);
  for (const on of subsets(2)) {
    const u = shade(opening(t), 0, on);
    u.wholes[0] = halve(u.wholes[0], true);
    assert.deepEqual([words(t, u, 'parts'), words(t, u, 'shaded'), words(t, u, 'name')], ['4', String(on.length * 2), ['–', 'two-quarters', 'whole'][on.length]]);
    // Every shading of the quarters joins back to the halves whose two quarters were both shaded.
    for (const q of subsets(4)) {
      const v = { wholes: [{ ...u.wholes[0], shaded: q }] }, joined = unhalve(v.wholes[0]);
      const whole = partsOf(joined).map(p => q.filter(j => { const c = partsOf(v.wholes[0])[j]; return c.every(pt => pt.x * Math.sign(p[1].x + p[2].x) >= -1e-9); }).length);
      assert.equal(joined.shaded.length, whole.filter(n => n === 2).length, `quarters ${q}`);
      assert.equal(words(t, v, 'name'), ['–', 'one-quarter', 'two-quarters', 'three-quarters', 'whole'][q.length]);
    }
  }
  const strips = halve({ shape: 'rectangle', cuts: [{ angle: 0, at: 0, move: 'fixed' }], shaded: [0] }, 'strips');
  assert.deepEqual(partsOf(strips).map(areaOf), [8, 8, 8, 8]);
  assert.equal(strips.shaded.length, 2);
});

test('cut: every shading of four quarters writes 1/4, two quarters, 3/4 or the whole', () => {
  const sp = spec(PAGES_QUARTERS[330]);
  for (const on of subsets(4)) {
    const s = shade(opening(sp), 0, on), n = on.length;
    assert.equal(words(sp, s, 'name'), ['–', 'one-quarter', 'two-quarters', 'three-quarters', 'whole'][n]);
    assert.equal(words(sp, s, 'fraction'), ['–', '1/4', 'two-quarters', '3/4', 'whole'][n]);
    assert.deepEqual([words(sp, s, 'top'), words(sp, s, 'bottom')], n === 1 || n === 3 ? [String(n), '4'] : ['–', '–']);
  }
});

test('cut: two cuts turned round the middle of the sandwich make 4 equal parts in a cross and from corner to corner only', () => {
  const sp = spec(PAGES_QUARTERS[340]), stops = [...Array.from({ length: 12 }, (_, i) => i * 15)];
  for (const a of stops) for (const b of stops) {
    const s = opening(sp); s.wholes[0].cuts[0].angle = a; s.wholes[0].cuts[1].angle = b;
    const n = a === b ? '2' : '4', eq = a === b || Math.abs(a - b) === 90;
    assert.deepEqual([words(sp, s, 'parts'), words(sp, s, 'equal')], [n, eq ? 'equal' : 'unequal'], `${a}° and ${b}°`);
  }
  const s = opening(sp); s.wholes[0].cuts[0].angle = cornerAngle({ shape: 'square' }, 'corners-1'); s.wholes[0].cuts[1].angle = cornerAngle({ shape: 'square' }, 'corners-2');
  assert.deepEqual([words(sp, s, 'parts'), words(sp, s, 'equal')], ['4', 'equal']);
});

test('cut: a quarter of the cross is the same size as a strip, and every shading compares by the area it covers', () => {
  const sp = spec(PAGES_QUARTERS[350]);
  for (const a of subsets(4)) for (const b of subsets(4)) {
    const s = shade(shade(opening(sp), 0, a), 1, b);
    assert.equal(words(sp, s, 'compare'), !a.length || !b.length ? '–' : a.length === b.length ? 'same' : a.length > b.length ? 'bigger' : 'smaller');
    assert.equal(words(sp, s, 'name-strips'), ['–', 'one-quarter', 'two-quarters', 'three-quarters', 'whole'][b.length]);
  }
});

test('cut: the garden fences make equal plots in strips and in a cross with one fence on the grass', () => {
  const sp = spec(PAGES_QUARTERS[620]), set = (...cuts) => { const s = opening(sp); cuts.forEach((c, j) => Object.assign(s.wholes[0].cuts[j], c)); return s; };
  assert.deepEqual([words(sp, opening(sp), 'parts'), words(sp, opening(sp), 'equal')], ['4', 'unequal']);
  const strips = set({ at: -2 }, { at: 0 }, { at: 2 });
  assert.deepEqual([words(sp, strips, 'parts'), words(sp, strips, 'equal')], ['4', 'equal']);
  const cross = set({ at: 5 }, { angle: 90, at: 0 }, { at: 0 });
  assert.deepEqual([words(sp, cross, 'parts'), words(sp, cross, 'equal')], ['4', 'equal']);
  // A fence up and down at 5 or −5, or across at 3 to 5 or −3 to −5, lies off the bed.
  for (let at = -FAR; at <= FAR; at++) {
    assert.equal(partsOf(set({ at }, { at: 5 }, { at: -5 }).wholes[0]).length, Math.abs(at) >= 4 ? 1 : 2, `up and down at ${at}`);
    assert.equal(partsOf(set({ angle: 90, at }, { at: 5 }, { at: -5 }).wholes[0]).length, Math.abs(at) >= 3 ? 1 : 2, `across at ${at}`);
  }
  assert.equal(words(sp, set({ at: -2 }, { at: 2 }, { at: 5 }), 'parts'), '3');
  assert.equal(words(sp, set({ at: -2 }, { angle: 90, at: 0 }, { at: 2 }), 'parts'), '6');
  assert.equal(words(sp, set({ at: 0 }, { at: 0 }, { at: 5 }), 'parts'), '2');
});

test('cut: the rules of tap, written, halve and garden', () => {
  const words2 = fields => read(fields).problems.join(' | ');
  assert.match(words2({ tap: 'shade', wholes: [{ shape: 'square', cuts: [{ move: 'slide' }] }] }), /takes fixed cuts/);
  assert.match(words2({ written: true, wholes: [{ shape: 'square' }] }), /write tap: shade/);
  assert.match(words2({ halve: true, wholes: [{ shape: 'square', cuts: [{ at: 1 }] }] }), /through the middle/);
  assert.match(words2({ halve: 'strips', wholes: [{ shape: 'circle', cuts: [{}] }] }), /takes a square or a rectangle/);
  assert.match(words2({ look: 'garden', wholes: [{ shape: 'rectangle', cuts: [{}] }] }), /cuts move/);
  assert.match(words2({ wholes: [{ shape: { segment: ['square', 'circle'] }, cuts: [{ angle: 'corners-1' }] }] }), /corner to corner takes a square/);
  assert.match(words2({ fit: true, wholes: [{ shape: 'square', cuts: [{}] }, { shape: 'circle' }] }), /fit takes one whole/);
});

import { GOALS } from '../src/families/parts/cut-goals.js';
import { checkState, lock, frozen } from '../src/kit/goal.js';
import { dice } from '../src/kit/random.js';
import { string } from '../src/node.mjs';

const CHALLENGES = {
  710: { challenge: { goal: 'cut-quarters', shapes: ['square', 'rectangle', 'circle'] } },
  720: { challenge: { goal: 'shade-fraction', shapes: ['square', 'rectangle', 'circle'], parts: [4, 8], fractions: ['one-half', 'one-quarter', 'three-quarters'] } },
};
const stateOf = (sp, t, g) => opening({ ...sp, ...g.page(t) });

test('cut-quarters: every draw leaves 3 or 4 unequal parts with both cuts off the middle, and a cross through it is reached', () => {
  const sp = spec(CHALLENGES[710]), c = sp.challenge, g = GOALS[c.goal], seen = new Set();
  for (let seed = 1; seed <= 500; seed++) {
    const t = g.draw(c, sp, dice(seed)), s = stateOf(sp, t, g), w = s.wholes[0];
    seen.add(t.shape);
    assert.ok(t.cuts.every(cut => cut.at !== 0) && w.cuts.every(cut => cut.move === 'free'), `seed ${seed}`);
    assert.ok([3, 4].includes(partsOf(w).length) && !equalOf(partsOf(w).map(areaOf)), `seed ${seed}`);
    assert.equal(g.holds(s).done, false);
    assert.equal(g.holds({ ...s, checked: true }).done, false);
    // The reader slides both cuts to the middle and turns them into a cross.
    w.cuts[0] = { ...w.cuts[0], angle: 0, at: 0 }; w.cuts[1] = { ...w.cuts[1], angle: 90, at: 0 };
    assert.equal(g.holds({ ...s, checked: true }).done, true, `seed ${seed}`);
  }
  assert.deepEqual([...seen].sort(), ['circle', 'rectangle', 'square']);
});

test('cut-quarters: the notes name the parts the reader\'s cuts leave', () => {
  const sp = spec(CHALLENGES[710]), g = GOALS['cut-quarters'];
  const s = stateOf(sp, { shape: 'square', size: 6, cuts: [{ angle: 0, at: 0 }, { angle: 0, at: 2 }] }, g);
  assert.deepEqual(g.holds({ ...s, checked: true }), { done: false, note: 'count', vars: { n: 3 } });
  s.wholes[0].cuts[1].at = 0;
  assert.deepEqual(g.holds({ ...s, checked: true }).vars, { n: 2 });
  s.wholes[0].cuts[1] = { ...s.wholes[0].cuts[1], angle: 90, at: 1 };
  assert.equal(g.holds({ ...s, checked: true }).note, 'below');
  s.wholes[0].cuts = s.wholes[0].cuts.map(cut => ({ ...cut, angle: 0, at: 5 }));
  assert.equal(g.holds({ ...s, checked: true }).note, 'none');
  assert.equal(string('en', 'parts_note-cut-quarters-count', { n: '3' }), 'The two cuts make 3 parts, and quarters are 4 equal parts.');
});

test('shade-fraction: every draw cuts its shape into equal parts, and shading the parts of the fraction is reached, one more or less is not', () => {
  const sp = spec(CHALLENGES[720]), c = sp.challenge, g = GOALS[c.goal], seen = new Set();
  for (let seed = 1; seed <= 500; seed++) {
    const t = g.draw(c, sp, dice(seed)), s = stateOf(sp, t, g), w = s.wholes[0], parts = partsOf(w);
    seen.add(`${t.shape} ${t.parts} ${t.fraction}`);
    assert.equal(parts.length, t.parts, `seed ${seed}`);
    assert.ok(equalOf(parts.map(areaOf)), `seed ${seed} ${JSON.stringify(t)}`);
    assert.equal(g.reach(sp, c, t), null);
    const f = { 'one-half': 1 / 2, 'one-quarter': 1 / 4, 'three-quarters': 3 / 4 }[t.fraction], k = t.parts * f;
    const shaded = n => g.holds({ ...s, wholes: [{ ...w, shaded: Array.from({ length: n }, (_, i) => i) }], checked: true }, sp, c, t);
    assert.equal(shaded(k).done, true, `seed ${seed}`);
    assert.equal(shaded(0).note, 'none');
    assert.match(shaded(k - 1).note ?? 'none', /^(less|none)/);
    if (k < t.parts) assert.match(shaded(k + 1).note, /^more/);
    // Any k parts cover the fraction, as 2 of 8 parts cover one quarter.
    assert.equal(g.holds({ ...s, wholes: [{ ...w, shaded: Array.from({ length: k }, (_, i) => t.parts - 1 - i) }], checked: true }, sp, c, t).done, true);
    assert.ok(string('en', `parts_hint-${g.hintKey(t)}`), g.hintKey(t));
    // Corner cuts into 4 parts come on a square alone, and the rectangle's 8 triangles all match.
    if (t.parts === 4 && t.cuts.some(cut => typeof cut.angle === 'string')) assert.equal(t.shape, 'square');
  }
  // Every shape and every fraction of 4 and 8 parts is drawn.
  assert.equal(seen.size, 3 * 2 * 3);
});

test('the challenge pages check, and a page that sets what the goal draws is told what to leave out', () => {
  assert.deepEqual(read(CHALLENGES[710]).problems, []);
  assert.deepEqual(read(CHALLENGES[720]).problems, []);
  const words = fields => read(fields).problems.join(' | ');
  assert.match(words({ ...CHALLENGES[710], wholes: [{ shape: 'square' }] }), /wholes is set by challenge.goal/);
  assert.match(words({ ...CHALLENGES[720], readout: ['shaded'] }), /offers no readout/);
  assert.match(words({ challenge: { goal: 'shade-fraction', parts: [2], fractions: ['one-quarter'] } }), /need 4 or 8 parts/);
  assert.match(words({ challenge: { goal: 'cut-quarters', shapes: ['triangle'] } }), /write some of square/);
  assert.match(words({ challenge: { goal: 'halve-it' } }), /the goals are cut-quarters, shade-fraction/);
});

test('cut: a key turns a cut to the next stop either way and wraps past 0°, keeping the line through its pivot', () => {
  const o = { x: 0, y: 0 }, sq = { shape: 'square' };
  assert.deepEqual(turnStep(sq, 0, o, -1), { angle: 165, c: 0 });
  assert.equal(turnStep(sq, 165, o, 1).angle, 0);
  assert.equal(turnStep(sq, 30, o, 1).angle, 45);
  for (const w of [sq, { shape: 'rectangle' }, { shape: 'triangle' }, { shape: 'circle' }]) {
    const stops = stopsOf(w);
    // Stepping clockwise from 0° visits every stop once and comes back to 0°.
    let a = 0;
    for (let i = 1; i <= stops.length; i++) { a = turnStep(w, a, o, 1).angle; assert.equal(a, stops[i % stops.length]); }
    for (const b of stops) for (const by of [-1, 1]) {
      const p = { x: 1.2, y: -0.7 }, t = turnStep(w, b, p, by), n = { x: Math.cos(t.angle * Math.PI / 180), y: Math.sin(t.angle * Math.PI / 180) };
      assert.ok(t.angle >= 0 && t.angle < 180 && Math.abs(p.x * n.x + p.y * n.y - t.c) < 1e-9);
      assert.equal(settle(w, { angle: t.angle, c: 0 }, 'turn').angle, t.angle);
    }
  }
  assert.ok(stopsOf({ shape: 'rectangle' }).some(a => Math.abs(a - cornerAngle({ shape: 'rectangle' }, 'corners-2')) < 1e-9));
  assert.equal(turnTo(o, { x: -1, y: -1 }).angle, 135);
});

test('cut: strips halve a rectangle of any size into 4 equal strips', () => {
  for (const size of [[6, 4], [3, 2], [8, 4], [5, 3], [7, 2]]) for (const angle of [0, 90]) {
    const w = halve({ shape: 'rectangle', size, cuts: [{ angle, at: 0, move: 'fixed' }], shaded: [] }, 'strips');
    assert.ok(equalOf(partsOf(w).map(areaOf)) && partsOf(w).length === 4, `${size} at ${angle}°`);
  }
});

test('cut: a cut goes no further than just past its whole, and the grass and the figure reach past every place it can go', () => {
  for (const size of [[6, 4], [8, 2], [8, 3], [3, 2]]) {
    const w = { shape: 'rectangle', size }, g = grassOf(w), r = reachOf({ ...w, cuts: [{ angle: 0, move: 'free' }] });
    for (const angle of stopsOf(w)) for (let at = -farOf(w, angle); at <= farOf(w, angle); at++) {
      // The line runs across the grass and across the figure's box for 2 units or more, so it shows and can be grabbed.
      const l = lineOf(w, { angle, at }), across = box => { const ch = chordOf({ shape: 'rectangle', size: [box.x1 - box.x0, box.y1 - box.y0] }, l); return ch ? Math.hypot(ch[1].x - ch[0].x, ch[1].y - ch[0].y) : 0; };
      assert.ok(across(g) >= 2 && across(r) >= 2, `${size} ${angle}° at ${at}`);
    }
  }
  // The sandwich and the rectangle of 120 reach at 5, past their edge at 4, and the bed's fence across reaches 4.
  assert.equal(farOf({ shape: 'square' }, 0), 5);
  assert.equal(farOf({ shape: 'rectangle' }, 0), 5);
  assert.equal(farOf({ shape: 'rectangle', size: [6, 4] }, 90), 4);
  assert.deepEqual(settle({ shape: 'rectangle', size: [6, 4] }, { angle: 90, c: 9 }, 'free'), { angle: 90, at: 4 });
});

test('both goals freeze the figure once their one Check has a result, until Another one', () => {
  for (const name of ['cut-quarters', 'shade-fraction']) {
    const g = GOALS[name], cs = checkState();
    assert.equal(g.once, true);
    assert.equal(frozen(cs), false);
    cs.checked = true;
    lock(g, cs, { done: false, note: 'none' });
    assert.equal(frozen(cs), true);
  }
});

test('cut: a triangle\'s cut settles on its three lines from a corner to the middle of the opposite side, and each halves it', () => {
  const t = { shape: 'triangle', size: 6 }, ms = mediansOf(t);
  assert.deepEqual(ms.map(a => Math.round(a * 10) / 10).sort((a, b) => a - b), [0, 56.3, 123.7]);
  for (const a of ms) {
    assert.equal(settle(t, { angle: a + 1.5, c: 0 }, 'turn').angle, a);
    const sp = spec(PAGES_HALVES[230]), s = opening(sp); s.wholes[0].cuts[0].angle = a;
    assert.equal(words(sp, s, 'equal'), 'equal', `${a}°`);
  }
  assert.deepEqual(mediansOf({ shape: 'square' }), []);
});

test('cut: the figure keeps room for a sliding cut at every stop', () => {
  for (const fields of [PAGES[110], PAGES[120], PAGES[130]]) {
    const sp = spec(fields), w = opening(sp).wholes[0], r = reachOf(w);
    for (const c of w.cuts) for (let at = -FAR; at <= FAR; at++) {
      const l = lineOf(w, { ...c, at }), x = l.n.x * l.c, y = l.n.y * l.c;
      assert.ok(x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1, `at ${at}`);
    }
  }
});

test('cut-quarters: a note says which way a cut is off the middle, or that the cuts through it need turning', () => {
  const sp = spec(CHALLENGES[710]), g = GOALS['cut-quarters'];
  const note = cuts => g.holds({ ...stateOf(sp, { shape: 'square', size: 6, cuts }, g), checked: true }).note;
  assert.equal(note([{ angle: 0, at: -1 }, { angle: 90, at: 0 }]), 'left');
  assert.equal(note([{ angle: 0, at: 1 }, { angle: 90, at: 0 }]), 'right');
  assert.equal(note([{ angle: 0, at: 0 }, { angle: 90, at: -2 }]), 'above');
  assert.equal(note([{ angle: 0, at: 0 }, { angle: 90, at: 1 }]), 'below');
  assert.equal(note([{ angle: 0, at: 0 }, { angle: 60, at: 0 }]), 'angle');
  assert.equal(note([{ angle: 165, at: 1 }, { angle: 75, at: 0 }]), 'left');
  for (const k of ['left', 'right', 'above', 'below', 'angle']) assert.ok(string('en', `parts_note-cut-quarters-${k}`));
});
