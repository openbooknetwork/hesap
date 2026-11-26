// The goals a challenge page of the cut scene can name. The page declares what to draw from, and the goal draws a
// shape and its cuts each time the page opens and each time the reader asks for another one. The build and the
// browser both load this file.
import { partsOf, areaOf, equalOf, lineOf, EVEN, STEP } from './cut-model.js';

const SHAPES = ['square', 'rectangle', 'circle'];
export const FRACTIONS = { 'one-half': { n: 1, d: 2 }, 'one-quarter': { n: 1, d: 4 }, 'three-quarters': { n: 3, d: 4 } };
const words = v => JSON.stringify(v ?? null);
// some says whether a list holds only items of all, each once.
const some = (list, all) => Array.isArray(list) && list.length > 0 && list.every(x => all.includes(x)) && new Set(list).size === list.length;
const extra = (c, keys) => Object.keys(c).find(k => !['goal', ...keys].includes(k));
// sizeFor draws the size of a whole: a square of side 4 to 8, a rectangle of two different sides from 3 to 8, and a
// circle 4 to 8 across.
function sizeFor(shape, dice) {
  if (shape !== 'rectangle') return dice.int(4, 8);
  const w = dice.int(3, 8);
  let h;
  do h = dice.int(3, 8); while (h === w);
  return [w, h];
}

// The fixed cuttings of a shape into equal parts, by the number of parts. Each is a list of cuts. The sizes are the
// defaults, 6 and [8, 4], so the strips lie on whole eighths.
function cuttingsOf(shape, parts) {
  const corners = shape !== 'circle';
  const all = {
    2: [[{ angle: 0 }], [{ angle: 90 }]],
    // Corner cuts make 4 quarters of one shape on a square alone, the only shape the story cuts so.
    4: [[{ angle: 0 }, { angle: 90 }], ...(shape === 'square' ? [[{ angle: 'corners-1' }, { angle: 'corners-2' }]] : []),
      ...(corners ? [[{ angle: 0, at: -2 }, { angle: 0 }, { angle: 0, at: 2 }]] : [[{ angle: 45 }, { angle: 135 }]]),
      ...(shape === 'rectangle' ? [[{ angle: 90, at: -1 }, { angle: 90 }, { angle: 90, at: 1 }]] : [])],
    8: [[{ angle: 0 }, { angle: 90 }, { angle: corners ? 'corners-1' : 45 }, { angle: corners ? 'corners-2' : 135 }],
      ...(corners ? [[{ angle: 0, at: -2 }, { angle: 0 }, { angle: 0, at: 2 }, { angle: 90 }]] : [])],
  };
  return all[parts] ?? [];
}

// offOf says what keeps two cuts that make 4 parts from making quarters: the first cut that misses the middle and the
// side of the middle it passes, or, with both through the middle, the angle between them.
function offOf(whole) {
  for (const c of whole.cuts) {
    const l = lineOf(whole, c);
    if (Math.abs(l.c) < 1e-9) continue;
    const x = l.n.x * l.c, y = l.n.y * l.c;
    return Math.abs(x) >= Math.abs(y) ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'above' : 'below');
  }
  return 'angle';
}

export const GOALS = {
  // A shape with two cuts off its middle that leave 3 or 4 unequal parts. The reader slides and turns them until they
  // cut the shape into quarters, and checks once.
  'cut-quarters': {
    scenes: ['cut'],
    once: true,
    problem(c) {
      const k = extra(c, ['shapes']);
      if (k) return `${k} belongs to another goal, this one draws from shapes`;
      if (c.shapes !== undefined && !some(c.shapes, SHAPES)) return `shapes is ${words(c.shapes)}, write some of ${SHAPES.join(', ')}`;
      return null;
    },
    draw(c, spec, dice) {
      const shape = dice.pick(c.shapes ?? SHAPES), size = sizeFor(shape, dice);
      // Each cut is off the middle and crosses the shape alone, and together they leave 3 or 4 unequal parts.
      for (;;) {
        const cuts = [0, 1].map(() => ({ angle: dice.int(0, 11) * STEP, at: dice.pick([-3, -2, -1, 1, 2, 3]) }));
        const whole = { shape, size, cuts };
        if (cuts.some(cut => partsOf({ shape, size, cuts: [cut] }).length !== 2)) continue;
        const parts = partsOf(whole);
        if ((parts.length === 3 || parts.length === 4) && !equalOf(parts.map(areaOf))) return { shape, size, cuts };
      }
    },
    page: t => ({ wholes: [{ shape: t.shape, size: t.size, cuts: t.cuts.map(cut => ({ ...cut, move: 'free' })) }] }),
    holds(state) {
      if (!state.checked) return { done: false };
      const parts = partsOf(state.wholes[0]);
      if (parts.length !== 4) return { done: false, note: parts.length === 1 ? 'none' : 'count', vars: { n: parts.length } };
      if (equalOf(parts.map(areaOf))) return { done: true };
      return { done: false, note: offOf(state.wholes[0]) };
    },
    // Both cuts slide to the middle and turn into a cross, which every shape takes.
    reach: () => null,
    hintKey: () => 'cut-quarters',
  },
  // A shape cut into equal parts by one of its fixed cuttings, and a fraction its parts can make. The reader shades
  // the fraction and checks once. The shaded area counts, so 2 of 8 parts is one quarter.
  'shade-fraction': {
    scenes: ['cut'],
    once: true,
    problem(c) {
      const k = extra(c, ['shapes', 'parts', 'fractions']);
      if (k) return `${k} belongs to another goal, this one draws from shapes, parts and fractions`;
      if (c.shapes !== undefined && !some(c.shapes, SHAPES)) return `shapes is ${words(c.shapes)}, write some of ${SHAPES.join(', ')}`;
      if (c.parts !== undefined && !some(c.parts, [2, 4, 8])) return `parts is ${words(c.parts)}, write some of 2, 4, 8`;
      if (c.fractions !== undefined && !some(c.fractions, Object.keys(FRACTIONS))) return `fractions is ${words(c.fractions)}, write some of ${Object.keys(FRACTIONS).join(', ')}`;
      if (!(c.parts ?? [2, 4, 8]).some(p => (c.fractions ?? Object.keys(FRACTIONS)).some(f => p % FRACTIONS[f].d === 0))) return `fractions ${words(c.fractions)} need 4 or 8 parts, add them to parts`;
      return null;
    },
    draw(c, spec, dice) {
      const pairs = (c.parts ?? [2, 4, 8]).flatMap(p => (c.fractions ?? Object.keys(FRACTIONS)).filter(f => p % FRACTIONS[f].d === 0).map(f => [p, f]));
      const [parts, fraction] = dice.pick(pairs), shape = dice.pick(c.shapes ?? SHAPES);
      return { shape, parts, fraction, cuts: dice.pick(cuttingsOf(shape, parts)) };
    },
    page: t => ({ tap: 'shade', wholes: [{ shape: t.shape, cuts: t.cuts }] }),
    holds(state, spec, c, t) {
      if (!state.checked) return { done: false };
      const w = state.wholes[0], parts = partsOf(w), all = parts.reduce((a, p) => a + areaOf(p), 0);
      const on = w.shaded.filter(j => j < parts.length), share = on.reduce((a, j) => a + areaOf(parts[j]), 0) / all, f = FRACTIONS[t.fraction], want = f.n / f.d;
      if (Math.abs(share - want) <= EVEN * want) return { done: true };
      return { done: false, note: !on.length ? 'none' : `${share < want ? 'less' : 'more'}${on.length === 1 ? '-one' : ''}`, vars: { n: on.length } };
    },
    reach(spec, c, t) {
      const parts = partsOf({ shape: t.shape, cuts: t.cuts.map(cut => ({ ...cut })) }), f = FRACTIONS[t.fraction];
      return equalOf(parts.map(areaOf)) && parts.length === t.parts && (parts.length * f.n) % f.d === 0 ? null : `the cutting ${words(t.cuts)} of the ${t.shape} leaves no ${parts.length * f.n / f.d} equal parts for ${t.fraction}`;
    },
    hintKey: t => `shade-fraction-${t.parts}-${t.fraction}`,
  },
};

