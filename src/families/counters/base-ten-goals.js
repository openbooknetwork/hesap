// The goals a base ten page can name. The page declares ranges, and the goal draws a target from them each time the
// page opens and each time the reader asks for another one. setup gives the page the goal opens: its blocks, its
// supply, its buttons and what it shows, and reveal names what shows once the goal holds. Each goal holds once the
// reader presses Check on the right blocks. The build and the browser both use this file.
import { COLUMN } from './base-ten-model.js';

const span = (lo, hi) => Array.from({ length: Math.max(0, hi - lo + 1) }, (_, i) => lo + i);
const range = (r, lo, hi) => Array.isArray(r) && r.length === 2 && r.every(Number.isInteger) && r[0] <= r[1] && r[0] >= lo && r[1] <= hi;
const words = r => JSON.stringify(r ?? null);
// The words of a count, such as "4 rods", "1 rod" or "7 ones", from the family's strings. f.S reads a string of the
// family without its prefix, and f.int writes a number.
const count = (f, what, n) => f.S(`bt-${what}-${n === 1 ? 'one' : 'many'}`, { n: f.int(n) });
const tensAndOnes = (f, tens, ones) => f.S(`bt-tao-${tens === 1 ? 'one' : 'many'}-${ones === 1 ? 'one' : 'many'}`, { tens: f.int(tens), ones: f.int(ones) });
const many = n => n === 1 ? 'one' : 'many';
// byColumn judges blocks against a number the page keeps hidden. A wrong Check names the column that is off and the
// way it is off, and keeps the number back, so Check does not read the chart out. Ten ones or more ask for a bundle.
function byColumn(state, n, bundles = true) {
  if (state.ones > 9) return { done: false, note: bundles ? 'col-bundle' : 'col-ones-more' };
  const tens = Math.floor(n / 10), ones = n % 10;
  if (state.tens !== tens) return { done: false, note: state.tens > tens ? 'col-tens-more' : 'col-tens-less' };
  if (state.ones !== ones) return { done: false, note: state.ones > ones ? 'col-ones-more' : 'col-ones-less' };
  return { done: true };
}

export const BASE_TEN_GOALS = {
  // The reader builds the drawn number on an empty chart with rods and cubes from the supply.
  'build-number': {
    looks: ['blocks'],
    problem: c => range(c.number, 1, 99) ? null : `number is ${words(c.number)}, write the numbers to build as [low, high] from 1 to 99, such as [11, 99]`,
    draw: (c, spec, dice) => ({ number: dice.int(c.number[0], c.number[1]) }),
    setup: () => ({ tens: 0, ones: 0, supply: true, bundle: true, number: false, digits: false, reveal: ['number', 'digits'] }),
    start: () => ({ tens: 0, ones: 0 }),
    holds(state, spec, c, t) {
      if (!state.checked) return { done: false };
      return byColumn(state, t.number);
    },
    words: (c, t, f, state) => ({ number: f.int(t.number), shown: f.int((state?.tens ?? 0) * 10 + (state?.ones ?? 0)), ones: f.int(state?.ones ?? 0),
      tao: tensAndOnes(f, Math.floor(t.number / 10), t.number % 10), rods: count(f, 'rods', Math.floor(t.number / 10)), cubes: count(f, 'cubes', t.number % 10) }),
    hint: () => 'hint-build-number',
  },
  // The chart opens with the drawn number in tens and ones, and the reader breaks tens until the ones column holds the
  // drawn ones. The number stays the same throughout.
  'show-with-ones': {
    looks: ['blocks'],
    problem(c) {
      if (!range(c.number, 10, 99)) return `number is ${words(c.number)}, write the numbers as [low, high] from 10 to 99, such as [21, 99]`;
      if (!range(c.ones, 10, COLUMN)) return `ones is ${words(c.ones)}, write the ones to show as [low, high] from 10 to ${COLUMN}, such as [10, 29]`;
      return null;
    },
    // The drawn ones end in the number's ones digit and are at most the number, so they are its ones and one or two
    // broken tens.
    draw(c, spec, dice) {
      const pairs = span(c.number[0], c.number[1]).flatMap(number => span(c.ones[0], c.ones[1]).filter(o => o % 10 === number % 10 && o <= number).map(ones => ({ number, ones })));
      return pairs.length ? dice.pick(pairs) : null;
    },
    setup: t => ({ tens: Math.floor(t.number / 10), ones: t.number % 10, tap: 'break', bundle: true, number: true, digits: false, reveal: ['digits'] }),
    start: t => ({ tens: Math.floor(t.number / 10), ones: t.number % 10 }),
    holds(state, spec, c, t) {
      if (!state.checked) return { done: false };
      return state.ones === t.ones ? { done: true } : { done: false, note: state.ones < t.ones ? 'fewer' : 'more' };
    },
    words: (c, t, f, state) => ({ number: f.int(t.number), ones: f.int(t.ones), digit: f.int(t.number % 10), held: count(f, 'ones', state?.ones ?? 0), digitOnes: count(f, 'ones', t.number % 10),
      first: tensAndOnes(f, Math.floor(t.number / 10), t.number % 10), second: tensAndOnes(f, (t.number - t.ones) / 10, t.ones) }),
    hint: t => `hint-show-with-ones-${(t.ones - t.number % 10) / 10 === 1 ? 'one' : 'two'}`,
    reach: (spec, c, t) => t.ones <= COLUMN && (t.ones - t.number % 10) / 10 <= Math.floor(t.number / 10) ? null : 'the chart has too few tens to break into those ones',
  },
  // On the shop, a customer orders more pencils than the shelf's packs hold, and the reader makes up the missing packs
  // with single pencils.
  'fill-order': {
    looks: ['shop'],
    problem(c) {
      if (!range(c.order, 11, 99)) return `order is ${words(c.order)}, write the pencils ordered as [low, high] from 11 to 99, such as [31, 79]`;
      if (!range(c.short, 1, 2)) return `short is ${words(c.short)}, write the packs missing from the shelf as [low, high] from 1 to 2, such as [1, 2]`;
      return null;
    },
    // The shelf holds the order's tens less the missing packs, and pencils for the rest with 1 to 9 more, so the heap
    // of pencils is not the answer.
    draw(c, spec, dice) {
      const all = span(c.order[0], c.order[1]).flatMap(order => span(c.short[0], c.short[1]).filter(short => Math.floor(order / 10) - short >= 1)
        .flatMap(short => span(1, 9).map(extra => ({ order, short, packs: Math.floor(order / 10) - short, pencils: order % 10 + 10 * short + extra }))))
        .filter(t => t.pencils <= COLUMN);
      return all.length ? dice.pick(all) : null;
    },
    setup: t => ({ tens: 0, ones: 0, supply: true, shelf: { tens: t.packs, ones: t.pencils }, order: t.order, number: false, digits: true, reveal: ['number'] }),
    start: () => ({ tens: 0, ones: 0 }),
    holds(state, spec, c, t) {
      if (!state.checked) return { done: false };
      const n = state.tens * 10 + state.ones;
      return n === t.order ? { done: true } : { done: false, note: n > t.order ? 'more' : 'fewer' }; // The notes keep the tray's total back.
    },
    words: (c, t, f, state) => ({ order: f.int(t.order), packs: f.int(t.packs), value: f.int(t.packs * 10), rest: f.int(t.order - t.packs * 10),
      held: f.int((state?.tens ?? 0) * 10 + (state?.ones ?? 0)), pencils: f.int(state?.ones ?? 0), tens: f.int(state?.tens ?? 0) }),
    // The words say "pack" and "makes" for one pack on the shelf.
    hint: t => `hint-fill-order-${many(t.packs)}`,
    reach: (spec, c, t) => t.packs * 10 + t.pencils >= t.order ? null : 'the shelf holds too few pencils for the order',
  },
  // The chart shows a start in red, and the reader puts on blue rods and cubes from the supply until it shows the
  // target. The rods to put on are the difference of the tens and the cubes the difference of the ones.
  'add-to-target': {
    looks: ['blocks'],
    problem(c) {
      if (!range(c.start, 10, 89)) return `start is ${words(c.start)}, write the start as [low, high] from 10 to 89, such as [11, 59]`;
      if (!range(c.add, 11, 89)) return `add is ${words(c.add)}, write the number to put on as [low, high] from 11 to 89, such as [11, 39]`;
      return null;
    },
    // The amount has 1 ten or more and 1 one or more, and its ones and the start's ones make 9 or less.
    draw(c, spec, dice) {
      const all = span(c.start[0], c.start[1]).flatMap(start => span(c.add[0], c.add[1]).filter(a => a % 10 && a >= 10 && start % 10 + a % 10 <= 9 && start + a <= 99).map(add => ({ start, add, target: start + add })));
      return all.length ? dice.pick(all) : null;
    },
    setup: t => ({ tens: Math.floor(t.start / 10), ones: t.start % 10, secondN: 0, supply: true, written: true, number: false, digits: false, reveal: ['number', 'written'] }),
    start: t => ({ tens: Math.floor(t.start / 10), ones: t.start % 10 }),
    // The ones of the start and of the number put on make 9 or less, so the goal needs no new ten and has no Bundle
    // button. Ten cubes or more are too many cubes.
    holds(state, spec, c, t) {
      if (!state.checked) return { done: false };
      return byColumn(state, t.target, false);
    },
    words: (c, t, f, state) => ({ start: f.int(t.start), target: f.int(t.target), ones: f.int(state?.ones ?? 0),
      startTens: count(f, 'tens', Math.floor(t.start / 10)), targetTens: count(f, 'tens', Math.floor(t.target / 10)), rods: count(f, 'rods', Math.floor(t.add / 10)),
      startOnes: count(f, 'ones', t.start % 10), targetOnes: count(f, 'ones', t.target % 10), cubes: count(f, 'cubes', t.add % 10) }),
    hint: () => 'hint-add-to-target',
    reach: (spec, c, t) => t.target <= 99 ? null : 'the target passes 99',
  },
  // The chart opens empty, and the reader builds the sum of two numbers whose ones make a new ten.
  'build-sum': {
    looks: ['blocks'],
    problem(c) {
      if (!range(c.first, 10, 89)) return `first is ${words(c.first)}, write the first number as [low, high] from 10 to 89, such as [15, 69]`;
      if (!range(c.second, 10, 89)) return `second is ${words(c.second)}, write the second number as [low, high] from 10 to 89, such as [15, 69]`;
      return null;
    },
    draw(c, spec, dice) {
      const all = span(c.first[0], c.first[1]).flatMap(first => span(c.second[0], c.second[1]).filter(second => first % 10 + second % 10 >= 10 && first + second <= 99).map(second => ({ first, second, sum: first + second })));
      return all.length ? dice.pick(all) : null;
    },
    setup: t => ({ tens: 0, ones: 0, supply: true, bundle: true, written: true, goalLine: { a: t.first, b: t.second }, number: false, digits: false, reveal: ['number', 'written'] }),
    start: () => ({ tens: 0, ones: 0 }),
    holds(state, spec, c, t) {
      if (!state.checked) return { done: false };
      // The chart 10 short of the sum left the new ten out.
      if (state.ones <= 9 && state.tens * 10 + state.ones === t.sum - 10) return { done: false, note: 'ten' };
      return byColumn(state, t.sum);
    },
    words(c, t, f, state) {
      const ft = Math.floor(t.first / 10), st = Math.floor(t.second / 10), fo = t.first % 10, so = t.second % 10;
      return { first: f.int(t.first), second: f.int(t.second), sum: f.int(t.sum), shown: f.int((state?.tens ?? 0) * 10 + (state?.ones ?? 0)), ones: f.int(state?.ones ?? 0),
        firstTens: count(f, 'tens', ft), secondTens: count(f, 'tens', st), tens: count(f, 'tens', ft + st), firstOnes: count(f, 'ones', fo), secondOnes: count(f, 'ones', so),
        allOnes: count(f, 'ones', fo + so), left: count(f, 'ones', fo + so - 10) };
    },
    // Ones that make exactly 10 make a new ten and leave no ones.
    hint: t => t.first % 10 + t.second % 10 === 10 ? 'hint-build-sum-ten' : 'hint-build-sum',
  },
  // The chart shows a start in red, and the reader takes pieces away until the target is left. The target has more
  // ones than the start, so a ten has to be broken.
  'take-to-target': {
    looks: ['blocks'],
    problem: c => range(c.start, 20, 99) ? null : `start is ${words(c.start)}, write the start as [low, high] from 20 to 99, such as [41, 95]`,
    draw(c, spec, dice) {
      const all = span(c.start[0], c.start[1]).filter(start => start % 10 <= 8).flatMap(start => span(11, start - 11).filter(t => t % 10 > start % 10).map(target => ({ start, target })));
      return all.length ? dice.pick(all) : null;
    },
    setup: t => ({ tens: Math.floor(t.start / 10), ones: t.start % 10, take: true, tap: 'break', bundle: true, written: true, number: false, digits: false, reveal: ['number', 'written'] }),
    start: t => ({ tens: Math.floor(t.start / 10), ones: t.start % 10 }),
    holds(state, spec, c, t) {
      if (!state.checked) return { done: false };
      // Each note names one move that brings the chart closer to the target, so following the notes in turn ends on it.
      // Short of tens, a rod comes back from the pile, or ten cubes are bundled, putting cubes back first. Then the
      // ones: a ten is broken for more ones only while the tens column has one to spare, and otherwise pieces come back
      // from the pile.
      const tt = Math.floor(t.target / 10), to = t.target % 10, pile = state.taken ?? { tens: 0, ones: 0 };
      if (state.tens < tt) return { done: false, note: pile.tens ? 'rod-back' : state.ones >= 10 ? 'col-bundle' : 'cubes-back' };
      if (state.ones > 9 || state.ones > to) return { done: false, note: 'col-ones-more' };
      if (state.ones < to) return { done: false, note: state.tens > tt ? 'col-ones-break' : pile.ones ? 'cubes-back' : 'rod-back-break' };
      if (state.tens > tt) return { done: false, note: 'col-tens-more' };
      return { done: true };
    },
    words(c, t, f, state) {
      const st = Math.floor(t.start / 10), so = t.start % 10, tt = Math.floor(t.target / 10), to = t.target % 10;
      return { start: f.int(t.start), target: f.int(t.target), shown: f.int((state?.tens ?? 0) * 10 + (state?.ones ?? 0)), ones: f.int(state?.ones ?? 0),
        targetOnes: count(f, 'ones', to), extra: count(f, 'extra', so), broken: tensAndOnes(f, st - 1, so + 10), cubesLeft: count(f, 'left', to), rodsLeft: count(f, 'left', tt) };
    },
    // A start that ends in 0 has no extra ones, and its hint says so.
    hint: t => t.start % 10 ? 'hint-take-to-target' : 'hint-take-to-target-zero',
  },
};

// The keys of a goal's lines: the goal line, the note after a wrong Check and the line once the goal holds.
export const goalKey = (name, t) => name === 'fill-order' ? `goal-fill-order-${many(t.packs)}` : `goal-${name}`;
// The notes that name a column are shared by the goals.
export const noteKey = (name, note) => note.startsWith('col-') ? `note-${note}` : `note-${name}-${note}`;
export const doneKey = (name, t, state) => name === 'fill-order' ? `done-fill-order-${many(state?.tens ?? 0)}` : `done-${name}`;
