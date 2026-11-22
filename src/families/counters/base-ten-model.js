// What a base ten page holds, what it counts and where its blocks lie. The build and the browser both use this file,
// so a page's text and its live values agree.
import { generator, hash } from '../../kit/random.js';
import { PLUS, MINUS, DASH, words, reading } from '../../kit/written.js';

// A page draws base ten blocks, or a world page: the jar of pencils, the florist's roses, the stationery shop or the
// bakery.
export const LOOKS = ['blocks', 'jar', 'florist', 'shop', 'bakery', 'scoreboard', 'album'];
export const RODS = 9; // The rods a page holds at most.
export const LOOSE = 99; // The cubes the blocks hold without the chart.
export const COLUMN = 29; // The cubes the ones column of the chart holds, a number's ones and two broken tens.
export const MOST = 99; // The number the blocks show at most.
export const TAG = 9; // The rods and the cubes a tag page holds at most, so each keeps a touch area of its own.

export const numberOf = s => s.tens * 10 + s.ones;
// A page with a second number joins its blocks to the first number's, from a stepper or from the blocks waiting
// beside the chart. tens and ones count the blocks of both numbers on the chart.
export const hasSecond = spec => spec.secondN != null || !!spec.waiting;
// The lines of a take away. The whole line is the first number minus the pieces taken. With written: places it reads
// a dash until the first piece is taken, and each place's line reads its column as it stands, the pieces on and
// taken against the pieces taken, from the first piece taken in that place, so after a ten of 82 is broken and 47
// taken they read 70 − 40 = 30 and 12 − 7 = 5. With days, each day's line takes that day's pieces from what the
// day began with, open until the day's pieces are all taken.
function takeLines(spec, st) {
  const tk = st.taken ?? { tens: Math.floor(st.second / 10), ones: st.second % 10 }, out = {}, first = firstOf(spec);
  if (spec.days) {
    const [d1, d2] = spec.days, day = st.day ?? 0, used = st.second;
    out['written-day-1'] = { a: first, sign: MINUS, b: d1, open: day === 0 };
    if (day === 1) out['written-day-2'] = { a: first - d1, sign: MINUS, b: d2, open: used < d2 };
    return out;
  }
  if (spec.written !== 'places' || tk.tens || tk.ones) out.written = { a: first, sign: MINUS, b: st.second, refs: { a: 'first', b: 'second', c: 'left' } };
  if (spec.written === 'places') {
    if (tk.tens) out['written-tens'] = { a: (st.tens + tk.tens) * 10, sign: MINUS, b: tk.tens * 10 };
    if (tk.ones) out['written-ones'] = { a: st.ones + tk.ones, sign: MINUS, b: tk.ones };
  }
  return out;
}
// A take page takes pieces of the first number away, and second counts what is taken.
export const takes = spec => !!spec.take;
export const firstOf = spec => spec.tens * 10 + spec.ones;
// The links ten more and ten less come with the chart on a page with neither blocks waiting nor a take away.
const tensMore = spec => !!spec.chart && !spec.waiting && !spec.take && !spec.challenge;
// opening gives the rods and the cubes as the page opens, the last number said, 0 before the first tap, and the
// second number's blocks joined and waiting.
export function opening(spec) {
  const second = spec.secondN ?? 0, taken = spec.taken ?? 0;
  if (spec.take) return { tens: spec.tens - Math.floor(taken / 10), ones: spec.ones - taken % 10, said: 0, second: taken, waiting: 0 };
  return { tens: spec.tens + Math.floor(second / 10), ones: spec.ones + second % 10, said: 0, second, waiting: spec.waiting ?? 0 };
}

// The lines of a page with a second number: the first number plus the second, open until every waiting block has
// joined, and with written: ten the two steps of making ten once the second number has joined and the sum crosses a
// ten, such as 38 + 2 = 40 and 40 + 3 = 43.
const ADD_REFS = { a: 'first', b: 'second', c: 'sum' };
export function linesOf(spec, st) {
  // A goal that names a sum writes it as the line, whatever the blocks show.
  if (spec.goalLine) return { written: { a: spec.goalLine.a, sign: PLUS, b: spec.goalLine.b, refs: {} } };
  if (takes(spec)) return takeLines(spec, st);
  if (!hasSecond(spec)) return { written: { a: st.tens * 10, sign: PLUS, b: st.ones, refs: REFS } };
  const first = st.first ?? firstOf(spec), b = spec.waiting ? spec.waiting : st.second, open = !!spec.waiting && st.waiting > 0;
  // On a supply page the reader builds the second number, so the line waits for the first piece of it, and each place's
  // line follows the second number's pieces in that place.
  const blue = spec.supply ? st.blue ?? { tens: 0, ones: 0 } : { tens: Math.floor(b / 10), ones: b % 10 };
  const out = spec.supply && !blue.tens && !blue.ones ? {} : { written: { a: first, sign: PLUS, b, open, refs: ADD_REFS } };
  if (spec.written === 'places' && !open) {
    if (!spec.supply || blue.tens) out['written-tens'] = { a: Math.floor(first / 10) * 10, sign: PLUS, b: blue.tens * 10 };
    if (!spec.supply || blue.ones) out['written-ones'] = { a: first % 10, sign: PLUS, b: blue.ones };
  }
  const toTen = 10 - first % 10;
  if (spec.written === 'ten' && !open && first % 10 && b > toTen && b <= 9) {
    out['written-to-ten'] = { a: first, sign: PLUS, b: toTen, refs: { a: 'first', b: 'to-ten' } };
    out['written-rest'] = { a: first + toTen, sign: PLUS, b: b - toTen, refs: { b: 'rest', c: 'sum' } };
  }
  return out;
}

// counts gives every number a page can show: the number, the rods and the cubes, the digits of the number and the
// values of the rods and of the cubes, and what the page adds: the last number said, the ways found, the order and
// what is left on the shop's shelf.
export function counts(spec, s) {
  const number = numberOf(s);
  const out = { number, tens: s.tens, ones: s.ones, 'tens-digit': Math.floor(number / 10), 'ones-digit': number % 10, 'tens-value': s.tens * 10, 'ones-value': s.ones };
  if (spec.tap === 'tag') out.count = s.said;
  if (spec.list) out.found = s.ways?.size ?? 1;
  if (spec.order != null) out.order = spec.order;
  if (spec.shelf) { out['supply-tens'] = s.shelf?.tens ?? spec.shelf.tens; out['supply-ones'] = s.shelf?.ones ?? spec.shelf.ones; }
  if (hasSecond(spec)) {
    const first = s.first ?? firstOf(spec);
    Object.assign(out, { first, second: s.second, sum: first + s.second });
    if (spec.waiting) out.waiting = s.waiting;
    if (spec.bundle) out['new-ten'] = s.newTens ?? 0;
  }
  if (takes(spec)) Object.assign(out, { first: firstOf(spec), second: s.second, left: number });
  if (spec.days) Object.assign(out, { 'day-1': spec.days[0], 'day-2': spec.days[1] });
  // Ten more and ten less than the number the blocks show, a dash past 100 and below 0.
  if (tensMore(spec)) { out['ten-more'] = number + 10 <= 100 ? number + 10 : null; out['ten-less'] = number - 10 >= 0 ? number - 10 : null; }
  out.lines = linesOf(spec, s);
  if (spec.written === 'ten') { const l = out.lines; out['to-ten'] = l['written-to-ten']?.b ?? null; out.rest = l['written-rest']?.b ?? null; }
  return out;
}
// The measures a page can read out and link in its text.
export const measuresOf = spec => spec.challenge ? [] : ['number', 'tens', 'ones', 'name', 'tens-and-ones', 'tens-digit', 'ones-digit', 'tens-value', 'ones-value',
  ...(spec.tap === 'tag' ? ['count'] : []), ...(spec.written ? ['written', 'reading'] : []), ...(spec.list ? ['found'] : []),
  ...(spec.order != null ? ['order'] : []), ...(spec.shelf ? ['supply-tens', 'supply-ones'] : []),
  ...(hasSecond(spec) ? ['first', 'second', 'sum'] : []), ...(hasSecond(spec) && spec.bundle ? ['new-ten'] : []), ...(spec.waiting ? ['waiting'] : []), ...(takes(spec) ? ['first', 'second', 'left'] : []),
  ...(tensMore(spec) ? ['ten-more', 'ten-less'] : []),
  ...(spec.written === 'ten' ? ['to-ten', 'rest', 'written-to-ten', 'written-rest', 'reading-to-ten', 'reading-rest'] : []),
  ...(spec.written === 'places' ? ['written-tens', 'written-ones', 'reading-tens', 'reading-ones'] : []),
  ...(spec.days ? ['day-1', 'day-2', ...(spec.written ? ['written-day-1', 'written-day-2', 'reading-day-1', 'reading-day-2'] : [])] : [])].filter(id => !(spec.days && ['written', 'reading', 'first', 'left'].includes(id)));

// The written line of the number as the value of its rods and the value of its cubes, such as 50 + 6 = 56, and 30 +
// 12 = 42 after a ten is broken. Each number carries its link id.
export const REFS = { a: 'tens-value', b: 'ones-value', c: 'number' };
export const lineOf = st => ({ a: st.tens * 10, sign: PLUS, b: st.ones, refs: REFS });

// textOf writes a measure: the number name, such as "forty-two", the number as its tens and ones, such as "4 tens and
// 2 ones", the written line and its words, or a count. int writes a number, name gives a number name, S reads a
// string of the family without its prefix and K a string of the kit, so the build and the browser write the same
// words.
export function textOf(id, st, { int, name, S, K }) {
  if (id === 'name') return name(st.number);
  if (id === 'tens-and-ones') return S(`bt-tao-${st.tens === 1 ? 'one' : 'many'}-${st.ones === 1 ? 'one' : 'many'}`, { tens: int(st.tens), ones: int(st.ones) });
  if (id.startsWith('written') || id.startsWith('reading')) {
    const line = (st.lines ?? { written: lineOf(st) })[id.replace(/^reading/, 'written')];
    return !line ? DASH : id.startsWith('written') ? words(line, int) : reading(line, int, K);
  }
  return st[id] == null ? DASH : int(st[id]);
}

// columnKey names the string of a column's name for a screen reader, such as "Tens column, 4 rods", and cardsLabel
// reads the two value cards, "80 6" apart and "86" with the ones card over the 0.
export const columnKey = (k, n) => `column-${k}-${n === 1 ? 'one' : 'many'}`;
export const cardsLabel = (st, slid, int) => slid || !st.tens ? int(numberOf(st)) : `${int(st.tens * 10)} ${int(st.ones)}`;

// waysOf gives the tens of every way to show a number with up to 29 cubes, the most tens first.
export const waysOf = n => Array.from({ length: Math.floor(n / 10) + 1 }, (_, i) => Math.floor(n / 10) - i).filter(t => n - 10 * t <= COLUMN);

// A tapped piece takes the next number of the count: a rod adds 10 and a cube adds 1.
export const said = (n, kind) => n + (kind === 'rod' ? 10 : 1);
// Ten cubes bundle into a rod while there are 10 cubes and room for one more rod.
export const canBundle = s => s.ones >= 10 && s.tens < RODS;
// A swap trades the rods and the cubes while each column holds 9 or fewer.
export const canSwap = s => s.tens <= 9 && s.ones <= 9;
export const bundled = s => canBundle(s) ? { ...s, tens: s.tens + 1, ones: s.ones - 10 } : s;
// A piece from the supply joins the blocks while they stay within 9 rods, the cubes the page holds and 99 in all.
export const canAdd = (s, kind, cubes = LOOSE) => kind === 'rod' ? s.tens < RODS && numberOf(s) + 10 <= MOST : s.ones < cubes && numberOf(s) + 1 <= MOST;
// A rod breaks into ten cubes while the ones column has room for them.
export const canBreak = (s, cubes = COLUMN) => s.tens > 0 && s.ones + 10 <= cubes;
// bundleFirst bundles the first ten cubes of the ones column, each given as the number it belongs to, a or b. The rod
// keeps each cube's number, and it is a new ten when both numbers gave it cubes.
export const bundleFirst = groups => { const rod = groups.slice(0, 10); return { rod, rest: groups.slice(10), isNew: rod.includes('a') && rod.includes('b') }; };
// broken gives the blocks once the last rod is broken into ten cubes, the same blocks when the ones column has no room.
export const broken = (s, cubes = COLUMN) => canBreak(s, cubes) ? { ...s, tens: s.tens - 1, ones: s.ones + 10 } : s;
// logWay adds the way the blocks show now, by its tens, to the ways found.
export const logWay = (ways, tens) => new Set([...ways, tens]);
// rowsOf gives the rows of the list of ways: each way found, the most tens first, as its tens and ones, and whether the
// blocks show it now. A row's line is its own, the value of its tens plus the value of its ones.
export const rowsOf = (number, ways, tensNow) => waysOf(number).filter(t => ways.has(t)).map(t => ({ tens: t, ones: number - 10 * t, now: t === tensNow }));
// The shop's shelf gives a pack or a pencil while it has one, and takes back what is sent back.
const shelfKey = kind => kind === 'rod' ? 'tens' : 'ones';
export const fromShelf = (shelf, kind) => shelf[shelfKey(kind)] > 0 ? { ...shelf, [shelfKey(kind)]: shelf[shelfKey(kind)] - 1 } : null;
export const toShelf = (shelf, kind) => ({ ...shelf, [shelfKey(kind)]: shelf[shelfKey(kind)] + 1 });
// cubesOf gives the cubes a supply or a stepper may put in the ones column: up to 9 on a chart without bundle, since
// the digit under the column reads one digit, 29 on a chart that bundles or breaks or on the shop, and 99 without the
// chart.
export const cubesOf = spec => !spec.chart ? LOOSE : spec.bundle || spec.tap === 'break' || spec.look === 'shop' ? COLUMN : 9;

// reachOf gives the most rods and the most cubes a page can show, so the figure has room for them from the start.
export function reachOf(spec) {
  const t = spec.tensCtl?.hi ?? spec.tens, o = spec.onesCtl?.hi ?? spec.ones;
  if (spec.supply) return { tens: RODS, ones: LOOSE };
  if (spec.bundle) return { tens: Math.min(RODS, t + Math.floor(o / 10)), ones: o };
  return { tens: t, ones: o };
}

// The blocks without the chart. A cube is U wide, and a rod is ten cubes standing in a row. The rods stand in columns
// PITCH apart, and the cubes lie in columns of cells after them, one cube to a cell somewhere off the cell's middle.
export const U = 20, ROD = 10 * U, PITCH = 44;
export const TOP = 30; // Room above the pieces for the number a tap gives.
const FOOT = 10; // Room under the pieces.
const BAND = 18; // The gap between two bands of columns.
// The cells of the cubes: 44 wide while there are few cubes to tap, and closer when there are many. Blocks that take
// no tap and no drag, such as those a stepper sets, stand close, rods 30 apart with no room above them for a number,
// so the figure draws them larger. pitch is the room of a rod and top the room above a band.
export function cellsOf(most, still = false) {
  const g = still || most > TAG ? 30 : 44, k = Math.floor(ROD / g), cols = most ? Math.max(most > 1 ? 2 : 1, Math.ceil(most * 1.5 / k)) : 0;
  return { g, k, cols, h: ROD / k, pitch: still ? 30 : PITCH, top: still ? 10 : TOP };
}
// still tells whether the blocks of a page without the chart take no tap and no drag.
export const still = spec => !spec.chart && spec.look !== 'jar' && spec.tap !== 'tag' && !spec.supply;

// scatter gives each cube a cell: the order the cells are taken in, and how far off its middle each cell's cube lies.
// One seed always gives the same scatter.
export function scatter(seed, cells) {
  const rnd = generator(hash(seed)), n = cells.cols * cells.k, order = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const room = { x: (cells.g - U) * 0.32, y: (cells.h - U) * 0.32 };
  return { order, off: order.map(() => ({ x: (rnd() * 2 - 1) * room.x, y: (rnd() * 2 - 1) * room.y })) };
}

// The columns in order from the left: 'r' a rod's column and 'c' a column of cells. The rods stand first, unless the
// blocks were mixed up.
export const kinds = (tens, cols, order) => order ?? [...Array(tens).fill('r'), ...Array(cols).fill('c')];
const widthOf = (kind, cells) => kind === 'r' ? cells.pitch : cells.g;

// ways gives the ways to set the columns out, in 1 to 4 bands one under another. Each way has a width that holds
// every order of the page's columns, so a mix or a new rod never leaves the figure.
export function ways(reach, cells) {
  const all = kinds(reach.tens, cells.cols), total = all.reduce((t, k) => t + widthOf(k, cells), 0), most = Math.max(...all.map(k => widthOf(k, cells)), 0);
  const out = [];
  for (let b = 1; b <= Math.min(4, all.length); b++) {
    const cap = b === 1 ? total : Math.ceil(total / b) + most;
    out.push({ bands: b, cap, w: Math.max(cap, cells.pitch), h: b * (cells.top + ROD + FOOT) + (b - 1) * BAND });
  }
  return out.length ? out : [{ bands: 1, cap: cells.pitch, w: cells.pitch, h: cells.top + ROD + FOOT }];
}

// spots gives the place of every rod, by its middle, and of every cube, by its middle, for a way set out at 0, 0.
// cell gives the cell each cube takes, an index into the scatter's order.
export function spots(way, cells, sc, { tens, order, cell }) {
  const seq = kinds(tens, cells.cols, order), rods = [], cols = [];
  let x = 0, band = 0;
  for (const k of seq) {
    const w = widthOf(k, cells);
    if (x + w > way.cap + 1e-6 && x > 0) { band++; x = 0; }
    const top = band * (cells.top + ROD + FOOT + BAND) + cells.top;
    if (k === 'r') rods.push({ x: x + w / 2, y: top + ROD / 2 }); else cols.push({ x, y: top });
    x += w;
  }
  const cubes = cell.map(i => {
    const c = sc.order[i], col = cols[Math.floor(c / cells.k)], row = c % cells.k, off = sc.off[i];
    return { x: col.x + cells.g / 2 + off.x, y: col.y + (row + 0.5) * cells.h + off.y };
  });
  return { rods, cubes };
}

// mixed gives a new order of the columns, with the rods among the cells and unlike the order before.
export function mixed(tens, cols, before, rnd) {
  const seq = kinds(tens, cols), first = seq.join('');
  for (let i = 0; i < 40; i++) {
    const a = [...seq];
    for (let j = a.length - 1; j > 0; j--) { const k = Math.floor(rnd() * (j + 1)); [a[j], a[k]] = [a[k], a[j]]; }
    const now = a.join('');
    if (now !== first && now !== before?.join('')) return a;
  }
  return seq;
}
