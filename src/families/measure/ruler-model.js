// What a ruler page holds and reads beyond the objects and units of line-up: the tool under the things, the numbers
// at a thing's two ends, the spaces and marks between them, the number sentence of its length, the marks the cubes
// leave on a blank strip, and the line a pencil draws. The build and the browser both load this file.
import { TO, TIP, toolOf, firstOf, lastOf, lenOf, rowUnits, endOf, copy, measuresOf } from './line-up-model.js';
import { MINUS, DASH, words } from '../../kit/written.js';
import { pluralOf } from '../../kit/format.js';

export const TOOLS = ['none', 'blank', 'strip', 'ruler', 'tape'];
export { TO, toolOf, firstOf, lastOf };
// A length may take one tenth that puts its right end near a mark, to read as "nearly 7" or "a bit more than 6".
export const TENTHS = [0.2, 0.3, 0.7, 0.8];
export const tenthOf = n => Math.round((n - Math.floor(n)) * 10) / 10;

// endsOf gives the left and right ends of a thing on the tool, in cm from the start line, or null while it is off
// the tool: an object in the tray, an end past the tool's first or last mark, or no line drawn yet. With no i it is
// the page's thing: the drawn line on a page that draws, else the object in place 1, else the page's space, else on
// a tape alone the tape from its end to the mouth of its case. With i it is object i.
export function endsOf(spec, s, i = null) {
  const tape = toolOf(spec) === 'tape', first = tape ? s.end : firstOf(spec), last = lastOf(spec);
  if (spec.draw) return s.line ? { left: s.line.from, right: s.line.to } : null;
  let e;
  if (i === null && !spec.objects.length && tape) return spec.spaces?.length ? on({ left: spec.spaces[0].at ?? 0, right: spec.spaces[0].length }) : { left: s.end, right: last };
  const o = i ?? s.place.indexOf(0);
  if (o < 0 || s.place[o] == null) return null;
  e = { left: s.at[o], right: s.at[o] + lenOf(spec, s, o) };
  return on(e);
  function on(x) { return x.left >= first && x.right <= last ? x : null; }
}
// nearest gives the mark nearest a right end, so a thing's length is to the nearest centimetre.
export const nearest = x => Math.round(x);
// lineOf gives the number sentence of the thing's length, the right end minus the left end.
export const lineOf = e => ({ a: nearest(e.right), sign: MINUS, b: e.left });

// rulerLink gives what a link of the tool shows: { n } for a number, { key, n } for words such as "nearly 7", and
// { line } for the number sentence, or null for a dash.
export function rulerLink(spec, s, id) {
  if (id === 'estimate') return s.estimate == null ? null : { estimate: s.estimate };
  // A page with Measure keeps its lengths to itself until the reader measures.
  if (spec.measure && !s.measured && id !== 'count') return null;
  if (id === 'check') {
    const e = endsOf(spec, s);
    return e && s.estimate != null ? { check: s.estimate - (nearest(e.right) - e.left) } : null;
  }
  if (id === 'count') return { n: s.units.filter(u => u.unit === 'stride').length };
  const [, base, key] = /^(length|metres|left|right)-(.+)$/.exec(id) ?? [null, id, null];
  const i = key ? spec.objects.findIndex(o => o.id === key) : null;
  if (key && i < 0) return null;
  const e = endsOf(spec, s, i);
  if (!e) return null;
  const spaces = nearest(e.right) - e.left;
  // On a tape past 200 cm, which writes metres alone, a length in centimetres reads a dash.
  if (base === 'length' && toolOf(spec) === 'tape' && lastOf(spec) > 200) return null;
  if (base === 'left') return { n: e.left };
  if (base === 'right') {
    const t = tenthOf(e.right);
    return !t ? { n: e.right } : t > 0.5 ? { key: 'nearly', n: Math.ceil(e.right) } : { key: 'bit-more', n: Math.floor(e.right) };
  }
  // On a page that taps, the spaces (or the marks) count those the reader has numbered, and the other count shows
  // once every one is numbered.
  if (spec.tap === 'spaces' && (base === 'spaces' || base === 'marks')) return base === 'spaces' ? { n: s.taps } : s.taps === spaces ? { n: spaces + 1 } : null;
  if (spec.tap === 'marks' && (base === 'spaces' || base === 'marks')) return base === 'marks' ? { n: s.taps } : s.taps === spaces + 1 ? { n: spaces } : null;
  if (base === 'spaces') return { n: spaces };
  if (base === 'marks') return { n: spaces + 1 };
  if (base === 'length') return { n: spaces };
  if (base === 'metres') return { metres: spaces };
  if (base === 'written') return { line: lineOf(e) };
  return null;
}
// metresWords writes a length in metres and centimetres: "1 m 40 cm", "1 m", or "60 cm" below a metre.
export function metresWords(n, int, T) {
  const m = Math.floor(n / 100), c = n % 100;
  return !m ? T('cm', { n: int(c) }) : !c ? T('m', { m: int(m) }) : T('m-cm', { m: int(m), c: int(c) });
}
export const RULER_LINKS = ['left', 'right', 'spaces', 'marks', 'length'];

// marked adds the marks a row of cubes leaves on a blank strip: the 0 mark under the object's left end and a mark
// with each cube's number under its right end. Marks stay when the cubes go back.
export function marked(spec, s) {
  if (!spec.build) return s;
  const i = s.place.indexOf(0), row = i < 0 ? [] : rowUnits(s, 0, 'top');
  if (!row.length) return s;
  const n = copy(s), add = (x, num) => { if (!n.marks.some(m => m.x === x)) n.marks.push({ x, n: num }); };
  add(s.at[i], 0);
  row.forEach((u, j) => add(endOf(u), j + 1));
  return n.marks.length === s.marks.length ? s : n;
}

// tapNext numbers the next space, or the next mark, of the thing from its left end, and stops at the last one.
export function tapNext(spec, s) {
  const e = endsOf(spec, s);
  if (!e) return s;
  const most = nearest(e.right) - e.left + (spec.tap === 'marks' ? 1 : 0);
  return s.taps >= most ? s : { ...copy(s), taps: s.taps + 1 };
}
// untap takes the numbers off, after a move of the thing.
export const untap = s => (s.taps ? { ...copy(s), taps: 0 } : s);

// drawTo moves the pencil's tip to cm, to the whole centimetre and on the tool. A pencil not on the tool yet starts
// its line at the mark nearest the press.
export function drawTo(spec, s, cm) {
  const to = Math.max(firstOf(spec), Math.min(lastOf(spec), Math.round(cm)));
  // The line runs to the right of its start mark, so its length is never less than 0.
  const n = copy(s); n.line = s.line ? { ...s.line, to: Math.max(s.line.from, to) } : { from: to, to };
  return n;
}
export const lineLength = s => (s.line ? s.line.to - s.line.from : null);

// ruledWords writes a link of the tool: a number, words such as "nearly 7", a length "7 cm" or the number sentence,
// or a dash. int writes a number in the page's language, and T reads the family's strings.
export function ruledWords(spec, s, id, int, T, lang = 'en') {
  const v = rulerLink(spec, s, id);
  if (!v) return DASH;
  if (v.line) return words(v.line, int);
  if (v.key) return T(v.key, { n: int(v.n) });
  if (v.metres !== undefined) return metresWords(v.metres, int, T);
  if (v.estimate !== undefined) return T('about', { n: int(v.estimate) });
  if (v.check !== undefined) return v.check ? T(v.check < 0 ? 'check-short' : 'check-long', { n: int(Math.abs(v.check)) }) : T('check-same');
  return /^length/.test(id) ? cmWords(spec, v.n, int, T, lang) : int(v.n);
}

// rulerMeasures gives the links of a ruler page: those of its units, and those of the tool and its one thing.
export function rulerMeasures(spec) {
  if (spec.challenge) return [];
  const ids = measuresOf(spec), tool = toolOf(spec);
  if (spec.unit === 'stride') return ['count', 'metres'];
  if (spec.estimate) ids.push('estimate', 'check');
  if (tool === 'strip' && spec.objects.length) ids.push(...(spec.objects.length > 1 ? spec.objects.map(o => `length-${o.id}`) : ['length']));
  if (tool === 'tape') {
    const many = spec.objects.length > 1, big = lastOf(spec) > 200;
    if (many) ids.push(...spec.objects.flatMap(o => big ? [`metres-${o.id}`] : [`length-${o.id}`, `metres-${o.id}`]));
    else ids.push(...(big ? ['metres'] : ['length', 'metres']));
    if (spec.reading && !ids.includes('reading')) ids.push('reading');
    return ids;
  }
  if (tool === 'ruler' || (tool === 'strip' && spec.draw)) ids.push(...RULER_LINKS.filter(id => !ids.includes(id)));
  // A ruler with two objects gives each its own ends and length, as left-crayon, right-leaf and length-crayon.
  if (tool === 'ruler' && spec.objects.length > 1) ids.push(...spec.objects.flatMap(o => [`left-${o.id}`, `right-${o.id}`, `length-${o.id}`]));
  if (spec.written) ids.push('written');
  return ids;
}

// endTo moves the end of the tape to cm, to the whole centimetre and between the start line and the case, and onto
// a thing's left end within TIP pixels, k pixels to the centimetre. k 0, for a key or the lens, moves it with no snap.
export function endTo(spec, s, cm, k) {
  // The end snaps onto the left end of a thing on the page, and nowhere else, so a tape alone sets to every centimetre.
  const lefts = [...spec.objects.map((o, i) => s.place[i] == null ? null : s.at[i]).filter(x => x !== null), ...(spec.spaces ?? []).map(sp => sp.at ?? 0)];
  const near = k > 0 ? lefts.filter(x => Math.abs(cm - x) * k <= TIP).sort((a, b) => Math.abs(cm - a) - Math.abs(cm - b))[0] : undefined;
  const end = Math.max(0, Math.min(lastOf(spec), near ?? Math.round(cm)));
  return end === s.end ? s : { ...copy(s), end };
}
// pullOf gives how much tape is out of its case: the number at the mouth of the case.
export const pullOf = (spec, s) => lastOf(spec) - s.end;
// showMarks switches the tape's marks between centimetres and metres.
export const showMarks = (s, marks) => ({ ...copy(s), shown: marks });
// tapeMarks gives the marks of a tape from its end, n cm from the end at k pixels a centimetre: a mark at every
// centimetre while they stand 4px apart, else at every fifth, long at every tenth, and numbers at every tenth while
// they stand 28px apart, else at every fiftieth. In metres, a long mark with its metres at every 100 and a short one
// at every tenth.
export function tapeMarks(n, k, shown = 'cm') {
  const step = k >= 4 ? 1 : k * 5 >= 4 ? 5 : 10, every = k * 10 >= 28 ? 10 : 50, out = [];
  for (let c = 0; c <= n; c += step) {
    if (shown === 'm') { if (c % 10 === 0) out.push({ c, long: c % 100 === 0, num: c % 100 === 0 && c > 0 ? { m: c / 100 } : null }); continue; }
    out.push({ c, long: c % 10 === 0, mid: c % 5 === 0, num: c % every === 0 ? { n: c } : null });
  }
  return out;
}

// measureNow slides the ruler in under the strip, or pulls the tape out with its end at the start line, and hide
// takes the marks away again after a change to the estimate, the drawn line or the strides.
export function measureNow(spec, s) {
  const n = { ...copy(s), measured: true };
  if (toolOf(spec) === 'tape') n.end = 0;
  return n;
}
export function hide(spec, s) {
  if (!spec.measure || !s.measured) return s;
  const n = { ...copy(s), measured: false };
  if (toolOf(spec) === 'tape') n.end = lastOf(spec);
  return n;
}
// estimateTo sets the reader's estimate, and hides the marks.
export const estimateTo = (spec, s, n) => ({ ...hide(spec, s), estimate: n });
// strideNext lays a footprint a stride on from the last, the first a stride from the left wall, and changes nothing
// when the next stride would end past the far wall. It hides the marks.
export function strideNext(spec, s) {
  const strides = s.units.filter(u => u.unit === 'stride'), x = strides.length * STRIDE, wall = spec.spaces[0].length;
  if (x + STRIDE > wall) return s;
  const n = hide(spec, s), m = n === s ? copy(s) : n;
  m.units = [...m.units, { p: 0, row: 'top', unit: 'stride', x }];
  return m;
}
export const STRIDE = 100;
export const canStride = (spec, s) => (s.units.filter(u => u.unit === 'stride').length + 1) * STRIDE <= spec.spaces[0].length;

// cmWords writes a length in centimetres, "9 cm", or in full, "9 centimetres", on a page with spell.
export const cmWords = (spec, n, int, T, lang = 'en') => (spec.spell ? T(`cm-long-${pluralOf(lang, n)}`, { n: int(n) }) : T('cm', { n: int(n) }));
// anotherLength gives the page's object a new length, puts the estimate back where it starts and hides the ruler.
export function anotherLength(spec, s, n) {
  const m = { ...copy(s), measured: false, estimate: spec.estimate ? spec.estimate.start ?? (spec.estimate.stepper ?? spec.estimate.slider)[0] : s.estimate };
  m.len[0] = n;
  return m;
}
