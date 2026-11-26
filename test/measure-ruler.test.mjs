// Checks the ruler scene of the measure family with no tool: hand spans of two people on one board, centimetre cubes
// laid along a crayon, the length they measure and the length written on the crayon.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import measure from '../src/families/measure/index.mjs';
import { opening, layNext, lift, rowUnits, counted, measures, spanOf, clear, drop, atOf } from '../src/families/measure/line-up-model.js';
import { ruledWords, marked, tapNext, untap, drawTo } from '../src/families/measure/ruler-model.js';
import { RULER_GOALS } from '../src/families/measure/ruler-goals.js';
import { dice } from '../src/kit/random.js';
import { string } from '../src/node.mjs';
import { pluralOf } from '../src/kit/format.js';

function read(fields) {
  const problems = [], ctx = { fail: (at, words) => problems.push(words) };
  let data = null;
  try { data = measure.read({ scene: 'ruler', ...fields }, { at: 'page.yaml' }, ctx).data; } catch (err) { problems.push(err.message); }
  return { data, problems };
}
const spec = fields => { const r = read(fields); assert.deepEqual(r.problems, []); return r.data; };
const times = (n, f, s) => { for (let i = 0; i < n; i++) s = f(s); return s; };

const PAGES = {
  spans: { tool: 'none', objects: [{ kind: 'board', length: 60, place: 1, fixed: true, laid: [0, 15, 30, 45].map(at => ({ at, unit: 'hand-span-a' })) }], unit: { segment: ['hand-span-a', 'hand-span-b'], start: 'hand-span-b' }, readout: ['hand-spans-a', 'hand-spans-b'] },
  cubes: { tool: 'none', objects: [{ kind: 'crayon', length: 9, place: 1 }], unit: 'cube', readout: ['count', 'length'] },
  label: { tool: 'none', objects: [{ kind: 'crayon', length: 9, place: 1, laid: [0, 1, 2, 3, 4, 5, 6, 7, 8] }], unit: 'cube', label: true, readout: ['count'] },
};
const start = (name, ids) => ids.map(id => measure.start(spec(PAGES[name]), 'en', id));

test('ruler: the pages of centimetres read, and their links start as the plan writes them', () => {
  for (const [name, fields] of Object.entries(PAGES)) assert.deepEqual(read(fields).problems, [], name);
  assert.deepEqual(start('spans', ['hand-spans-a', 'hand-spans-b', 'count']), ['4', '0', null]);
  assert.deepEqual(start('cubes', ['count', 'length']), ['0', '–']);
  assert.deepEqual(start('label', ['count', 'length']), ['9', '9 cm']);
});

test('ruler: on 110 hand span A lies above the board and each tap lays a hand span B under it, the 4th past its end', () => {
  const page = spec(PAGES.spans);
  let s = opening(page);
  assert.deepEqual([rowUnits(s, 0, 'top').map(u => u.x), rowUnits(s, 0, 'bottom').length, s.unit, measures(page, s, 0, 'top')], [[0, 15, 30, 45], 0, 'hand-span-b', true]);
  assert.ok(spanOf(page) >= 80, 'the bench has room for the 4th hand span B');
  for (let n = 1; n <= 4; n++) {
    s = layNext(page, s);
    assert.deepEqual([counted(page, s, 'hand-spans-b'), counted(page, s, 'hand-spans-a'), rowUnits(s, 0, 'bottom').at(-1).x], [n, 4, 20 * (n - 1)]);
    assert.equal(measures(page, s, 0, 'bottom'), n === 3, `${n} hand spans B measure the board`);
  }
});

test('ruler: on 120 the length shows once 9 cubes reach the crayon\'s end, and goes back to a dash with a 10th', () => {
  const page = spec(PAGES.cubes), say = s => counted(page, s, 'length') === null ? '–' : string('en', 'measure_cm', { n: counted(page, s, 'length') });
  let s = opening(page);
  for (let n = 1; n <= 10; n++) {
    s = layNext(page, s);
    assert.deepEqual([counted(page, s, 'count'), say(s)], [n, n === 9 ? '9 cm' : '–'], `${n} cubes`);
  }
  assert.equal(spanOf(page), 15, 'a cube is a 20px target on a phone');
  s = lift(s, s.units.findIndex(u => u.x === 9));
  assert.deepEqual([counted(page, s, 'count'), say(s)], [9, '9 cm']);
});

test('ruler: the written length of 140 reads short and in words, with the plural of its language', () => {
  assert.deepEqual([string('en', 'measure_cm', { n: '9' }), string('en', `measure_cm-long-${pluralOf('en', 9)}`, { n: '9' }), string('en', `measure_cm-long-${pluralOf('en', 1)}`, { n: '1' })], ['9 cm', '9 centimetres', '1 centimetre']);
  assert.deepEqual([pluralOf('tr', 1), pluralOf('tr', 9), pluralOf('en', 0)], ['one', 'other', 'other']);
  const page = spec(PAGES.label);
  assert.equal(measures(page, opening(page), 0), true);
  assert.equal(measures(page, layNext(page, opening(page)), 0), false, 'a 10th cube takes the written length away');
});

test('ruler: a page with a field out of place is told what to write', () => {
  const fails = (fields, words) => assert.match(read(fields).problems.join('\n'), words);
  fails({ tool: 'none', objects: [{ kind: 'crayon', length: 9, place: 1 }] }, /unit is missing/);
  fails({ tool: 'none', objects: [{ kind: 'crayon', length: 17, place: 1 }], unit: 'cube' }, /reaches at most 16 cm/);
  fails({ tool: 'none', objects: [{ kind: 'board', length: 50, place: 1 }], unit: { segment: ['hand-span-a', 'hand-span-b'] } }, /no whole number of hand-span-as/);
  fails({ tool: 'none', objects: [{ kind: 'crayon', length: 9, place: 1 }], unit: 'clip', label: true }, /label writes the length a row of cubes measures/);
  fails({ tool: 'none', objects: [{ kind: 'crayon', length: 9, place: 1, laid: [{ at: 0, unit: 'hand-span-a' }] }], unit: 'cube' }, /this page lays cube/);
  fails({ tool: 'none', objects: [{ kind: 'fingernail', length: 2, place: 1 }], unit: 'cube' }, /set by the kind fingernail/);
  fails({ tool: 'none', objects: [{ kind: 'sofa', length: 9, place: 1 }], unit: 'cube' }, /board, fingernail/);
  fails({ tool: 'none', objects: [{ kind: 'crayon', length: 9, place: 1 }], unit: 'cube', readout: ['hand-spans-a'] }, /reads out count, gaps, overlaps, length/);
  assert.deepEqual(read({ tool: 'none', objects: [{ kind: 'fingernail', place: 1 }, { kind: 'crayon', length: 9, place: 2 }], unit: 'cube' }).problems, []);
});

// The pages of section ruler, as their Contract writes them.
const TOOLED = {
  build: { tool: 'blank', to: 12, objects: [{ kind: 'carrot', length: 8, place: 1, at: 0 }], unit: 'cube', build: true, clear: true, readout: ['count'] },
  spoon: { tool: 'ruler', to: 15, objects: [{ kind: 'spoon', length: 11, place: 1, at: 1 }], readout: ['left', 'right'] },
  feather: { tool: 'ruler', to: 15, objects: [{ kind: 'feather', length: 7, place: 1, at: 4 }], tap: 'spaces', readout: ['left', 'right', 'spaces', 'marks'] },
  leaf: { tool: 'ruler', from: 3, to: 15, objects: [{ kind: 'leaf', length: 6, place: 1, at: 3 }], written: true, readout: ['left', 'right'] },
  crayon: { tool: 'ruler', to: 15, objects: [{ kind: 'crayon', length: 6.8 }], readout: ['left', 'right', 'length'] },
  draw: { tool: 'ruler', to: 15, draw: { at: 0 }, readout: ['right', 'length'] },
  challenge: { challenge: { goal: 'draw-line', length: [3, 10], at: [1, 5], to: 15 } },
};
const tooled = name => spec(TOOLED[name]);
const say = (page, s, id) => ruledWords(page, s, id, n => String(n), (key, vars) => string('en', `measure_${key}`, vars));

test('ruler: the pages of the ruler section read, and their links start as the plan writes them', () => {
  for (const [name, fields] of Object.entries(TOOLED)) assert.deepEqual(read(fields).problems, [], name);
  const at = (name, ids) => ids.map(id => measure.start(tooled(name), 'en', id));
  assert.deepEqual(at('build', ['count', 'left']), ['0', null]);
  assert.deepEqual(at('spoon', ['left', 'right', 'length']), ['1', '12', '11 cm']);
  assert.deepEqual(at('feather', ['left', 'right', 'spaces', 'marks', 'length']), ['4', '11', '0', '–', '7 cm']);
  assert.deepEqual(at('leaf', ['left', 'right', 'written', 'length']), ['3', '9', '9 − 3 = 6', '6 cm']);
  assert.deepEqual(at('crayon', ['left', 'right', 'length']), ['–', '–', '–']);
  assert.deepEqual(at('draw', ['right', 'length']), ['0', '0 cm']);
});

test('ruler: on 210 each cube leaves a numbered mark under its right end, and the marks stay when the cubes go back', () => {
  const page = tooled('build');
  let s = opening(page);
  for (let n = 1; n <= 9; n++) {
    s = marked(page, layNext(page, s));
    assert.deepEqual(s.marks.map(m => [m.x, m.n]), Array.from({ length: n + 1 }, (_, j) => [j, j]), `${n} cubes`);
  }
  s = marked(page, clear(s));
  assert.deepEqual([counted(page, s, 'count'), s.marks.length], [0, 10]);
});

test('ruler: on 220 and 240 both ends move together at every mark, and the sentence keeps its answer', () => {
  const spoon = tooled('spoon');
  for (let at = 0; at <= 4; at++) {
    const s = { ...opening(spoon), at: [at] };
    assert.deepEqual(['left', 'right', 'length'].map(id => say(spoon, s, id)), [String(at), String(at + 11), '11 cm'], `${at}`);
  }
  assert.equal(say(spoon, { ...opening(spoon), at: [5] }, 'right'), '–', 'past the last mark the spoon is off the ruler');
  const leaf = tooled('leaf');
  for (let at = 0; at <= 10; at++) {
    const s = { ...opening(leaf), at: [at] };
    assert.equal(say(leaf, s, 'written'), at < 3 || at + 6 > 15 ? '–' : `${at + 6} − ${at} = 6`, `${at}`);
  }
});

test('ruler: on 230 each tap numbers the next space up to the 7th, and a move takes the numbers off', () => {
  const page = tooled('feather');
  let s = opening(page);
  for (let n = 1; n <= 9; n++) { s = tapNext(page, s); assert.deepEqual([s.taps, say(page, s, 'spaces'), say(page, s, 'marks')], [Math.min(n, 7), String(Math.min(n, 7)), n >= 7 ? '8' : '–']); }
  assert.equal(untap(s).taps, 0);
  const marks = spec({ ...TOOLED.feather, tap: 'marks' });
  assert.equal(times(12, t => tapNext(marks, t), opening(marks)).taps, 8, 'the marks of the feather, both ends counted');
});

test('ruler: on 250 the crayon reads "nearly" at its right end and 7 cm on every mark', () => {
  const page = tooled('crayon'), k = 20;
  let s = opening(page);
  assert.equal(atOf(page, 0, 0.6, k), 0, 'a left end dropped near the start line lies on the 0 mark');
  for (let at = 0; at <= 8; at++) {
    s = drop(page, opening(page), 0, 0, at);
    assert.deepEqual(['left', 'right', 'length'].map(id => say(page, s, id)), [String(at), `nearly ${at + 7}`, '7 cm'], `${at}`);
  }
  assert.equal(atOf(page, 0, 12, k), 8, 'its left end stays on a whole mark with the crayon on the ruler');
  const more = spec({ ...TOOLED.crayon, objects: [{ kind: 'crayon', length: 6.2, place: 1, at: 2 }] });
  assert.deepEqual(['right', 'length'].map(id => say(more, opening(more), id)), ['a bit more than 8', '6 cm']);
});

test('ruler: on 260 the line follows the tip to every mark, and its length is the spaces from its start', () => {
  const page = tooled('draw');
  for (let cm = -2; cm <= 17; cm++) {
    const s = drawTo(page, opening(page), cm + 0.3), to = Math.max(0, Math.min(15, cm));
    assert.deepEqual([say(page, s, 'right'), say(page, s, 'length')], [String(to), `${to} cm`], `${cm}`);
  }
  const fresh = spec({ tool: 'ruler', to: 15, draw: true });
  assert.equal(opening(fresh).line, null);
  assert.deepEqual(drawTo(fresh, opening(fresh), 4.4).line, { from: 4, to: 4 }, 'the first press puts the pencil on the nearest mark');
});

test('ruler: the goal draw-line draws a length and a mark that fit the ruler, and the line drawn to them reaches each one', () => {
  const page = tooled('challenge'), c = page.challenge, goal = RULER_GOALS['draw-line'];
  for (let seed = 1; seed <= 300; seed++) {
    const t = goal.draw(c, page, dice(seed)), drawn = { ...page, ...goal.page(t) };
    assert.ok(t.length >= 3 && t.length <= 10 && t.at >= 1 && t.at <= 5 && goal.reach(page, c, t) === null, JSON.stringify(t));
    const s0 = { ...opening(drawn), checked: true };
    assert.deepEqual(goal.holds(s0, page, c, t), { done: false, note: 'draw' }, 'a Check with no line says what to do');
    assert.ok(goal.once, 'one Check a draw');
    assert.deepEqual(goal.holds({ ...drawTo(drawn, s0, t.at + t.length), checked: true }, page, c, t), { done: true });
    if (t.at + t.length < t.to) assert.deepEqual(goal.holds({ ...drawTo(drawn, s0, t.at + t.length + 1), checked: true }, page, c, t), { done: false, note: 'long', vars: { len: t.length + 1, d: 1 } });
  }
  assert.equal(string('en', 'measure_goal-draw-line', { length: '7', at: '3' }), 'Draw a line 7 cm long from the mark at 3.');
  assert.match(read({ challenge: { goal: 'draw-line', length: [3, 14], at: [1, 5], to: 15 } }).problems.join(), /past the ruler's last mark/);
});

test('ruler: a tool page with a field out of place is told what to write', () => {
  const fails = (fields, words) => assert.match(read(fields).problems.join('\n'), words);
  fails({ tool: 'strip', from: 2, objects: [{ kind: 'leaf', length: 6, place: 1 }] }, /from is 2/);
  fails({ tool: 'ruler', to: 8, objects: [{ kind: 'leaf', length: 6, place: 1 }] }, /a ruler runs to 10 up to 100/);
  fails({ tool: 'strip', to: 25, draw: { at: 0 } }, /a strip runs to 20 or 30/);
  fails({ tool: 'ruler', objects: [{ kind: 'carrot', length: 8, place: 1 }], unit: 'cube', build: true }, /build takes tool: blank/);
  fails({ tool: 'ruler', to: 30, objects: [{ kind: 'leaf', length: 6, place: 1 }], tap: 'spaces' }, /at most 16 spaces/);
  fails({ tool: 'ruler', objects: [{ kind: 'leaf', length: 6, place: 1 }, { kind: 'spoon', length: 9, place: 2 }], written: true }, /written takes a ruler and one thing/);
  fails({ tool: 'ruler', objects: [{ kind: 'crayon', length: 6.5, place: 1 }] }, /one tenth of 0.2, 0.3, 0.7, 0.8/);
  fails({ tool: 'ruler', objects: [{ kind: 'crayon', length: 6.8, place: 1 }], tap: 'spaces' }, /a length in tenths takes a ruler and leaves out unit, tap and written/);
  fails({ tool: 'ruler', draw: { at: 0 }, objects: [{ kind: 'crayon', length: 6, place: 1 }] }, /draw takes a ruler or a strip and no objects/);
  fails({ tool: 'strip', draw: { at: 3 } }, /draw on a strip starts at 0/);
  fails({ tool: 'none', objects: [{ kind: 'crayon', length: 6, place: 1 }], unit: 'cube', tap: 'spaces' }, /tap takes a tool/);
  fails({ tool: 'ruler', objects: [{ kind: 'leaf', length: 6, place: 1 }], readout: ['written'] }, /which the figure writes under the ruler/);
});

test('ruler: 210 at its highest lays 12 cubes on the 12 cm strip and refuses a 13th, each leaving its mark', () => {
  const page = tooled('build');
  let s = opening(page);
  for (let n = 1; n <= 13; n++) s = marked(page, layNext(page, s));
  assert.deepEqual([counted(page, s, 'count'), s.marks.length, s.marks.at(-1)], [12, 13, { x: 12, n: 12 }]);
});

test('ruler: a line on a strip starts at 0, and a line drawn left of its start keeps its start', () => {
  const page = spec({ tool: 'strip', to: 20, draw: { at: 0 }, readout: ['right', 'length'] });
  assert.deepEqual(['right', 'length'].map(id => measure.start(page, 'en', id)), ['0', '0 cm']);
  assert.deepEqual(['right', 'length'].map(id => say(page, drawTo(page, opening(page), 14.2), id)), ['14', '14 cm']);
  const ruled = tooled('draw'), from3 = { ...opening(ruled), line: { from: 3, to: 3 } };
  assert.deepEqual(drawTo(ruled, from3, 1).line, { from: 3, to: 3 }, 'the tip stops at the start mark');
  const goal = RULER_GOALS['draw-line'], t = { length: 2, at: 3, to: 15 };
  assert.deepEqual(goal.holds({ ...drawTo(ruled, from3, 4), checked: true }, ruled, {}, t), { done: false, note: 'short', vars: { len: 1, d: 1 } });
  assert.deepEqual(goal.holds({ ...drawTo(ruled, from3, 1), checked: true }, ruled, {}, t), { done: false, note: 'draw' });
  assert.equal(string('en', 'measure_note-draw-line-short', { len: 9, d: 3, length: 12 }), 'Your line is 9 cm long, 3 cm short of 12 cm. Press Another one for a new line.');
});

test('ruler: the lead of a page names its object', async () => {
  globalThis.addEventListener ??= () => {};
  const { leadKey } = await import('../src/families/measure/client.js');
  const lead = fields => string('en', `measure_${leadKey({ scene: 'ruler', ...fields })}`, { thing: string('en', `measure_kind-${fields.objects[0].kind}`) });
  assert.equal(lead(TOOLED.build), 'Lay cubes along the carrot and watch the marks they leave on the strip.');
  assert.equal(lead(PAGES.label), 'Tap the length written on the crayon to write it in words.');
  assert.equal(lead(PAGES.spans), 'Tap the hand or drag it onto the board, and count the hand spans.');
});

test('ruler: on 240 the leaf stops at the broken ruler\'s first mark, and snaps onto it', () => {
  const page = tooled('leaf'), k = 20;
  assert.deepEqual([-2, 0, 2, 3, 3.6, 4.4, 9].map(cm => atOf(page, 0, cm, k)), [3, 3, 3, 3, 3, 4, 9]);
  for (let at = 3; at <= 9; at++) assert.equal(say(page, drop(page, opening(page), 0, 0, atOf(page, 0, at, k)), 'written'), `${at + 6} − ${at} = 6`);
});

test('ruler: on a ruler with two objects each has its own ends and length', () => {
  const page = spec({ tool: 'ruler', to: 15, objects: [{ kind: 'crayon', length: 6.8 }, { kind: 'leaf', length: 4.2 }], readout: ['left-crayon', 'right-crayon', 'length-crayon', 'left-leaf', 'right-leaf', 'length-leaf'] });
  let s = drop(page, drop(page, opening(page), 0, 0, 0), 1, 1, 2);
  assert.deepEqual(['left-crayon', 'right-crayon', 'length-crayon', 'left-leaf', 'right-leaf', 'length-leaf'].map(id => say(page, s, id)), ['0', 'nearly 7', '7 cm', '2', 'a bit more than 6', '4 cm']);
  s = drop(page, s, 1, 1, 9);
  assert.deepEqual(['right-leaf', 'length-leaf', 'right-crayon'].map(id => say(page, s, id)), ['a bit more than 13', '4 cm', 'nearly 7']);
  assert.deepEqual(['left-leaf', 'length-leaf'].map(id => measure.start(page, 'en', id)), ['–', '–'], 'in the tray');
});

test('ruler: an object stops where its right end still lies on the ruler', () => {
  const page = spec({ tool: 'ruler', to: 15, objects: [{ kind: 'crayon', length: 6.8 }, { kind: 'leaf', length: 4.3 }] });
  assert.deepEqual([atOf(page, 0, 14, 20), atOf(page, 1, 14, 20)], [8, 10]);
  assert.equal(say(page, drop(page, opening(page), 1, 1, atOf(page, 1, 14, 20)), 'right-leaf'), 'a bit more than 14');
});
