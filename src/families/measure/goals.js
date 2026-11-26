// The goals a challenge page of the measure family can name. The page declares ranges, and the goal draws its
// objects from them each time the page opens and each time the reader asks for another one. The build and the
// browser both load this file.
import { KINDS, ORDERS, PLACES, BENCH, UNITS, things, misplaced, lenOf } from './line-up-model.js';

const AT = [3, 12]; // How far a drawn object's start end lies from the start line, in cm.
const MOST = 16; // The most clips a ribbon pulls out to, so a clip stays about 17px wide on a 390px phone.
// apartEnds says whether every two of the ends stand at least gap cm apart.
const apartEnds = (ends, gap) => ends.every((a, i) => ends.every((b, j) => i === j || Math.abs(a - b) >= gap));
const range = (r, lo, hi) => Array.isArray(r) && r.length === 2 && r.every(Number.isInteger) && r[0] <= r[1] && r[0] >= lo && r[1] <= hi;
const words = v => JSON.stringify(v ?? null);
const extra = (c, names) => { const f = Object.keys(c).find(k => k !== 'goal' && !names.includes(k)); return f ? `${f} belongs to another goal, this one draws from ${names.join(', ')}` : null; };

export const GOALS = {
  // Ribbons of drawn lengths lie one in each place, each with its start end 3 to 12 cm from the start line and in an
  // order that runs neither way. The reader lines them up and swaps their places until they run in the drawn order.
  // A wrong check names two neighbouring places that run the wrong way.
  'in-order': {
    scenes: ['line-up'],
    problem(c) {
      const stop = extra(c, ['kind', 'objects', 'length', 'apart', 'order']);
      if (stop) return stop;
      const kind = c.kind ?? 'ribbon', apart = c.apart ?? 3;
      if (!KINDS.bench.includes(kind)) return `kind is ${words(c.kind)}, the ordered objects are one of ${KINDS.bench.join(', ')}`;
      if (!range(c.objects, 3, PLACES)) return `objects is ${words(c.objects)}, write how many objects to draw as [low, high] from 3 to ${PLACES}, such as [4, 6]`;
      if (!range(c.length, 3, BENCH - AT[1])) return `length is ${words(c.length)}, write the lengths in cm as [low, high] from 3 to ${BENCH - AT[1]}, such as [12, 60]`;
      if (!Number.isInteger(apart) || apart < 1) return `apart is ${words(c.apart)}, write how many cm two lengths differ at least, such as 3`;
      if (c.length[0] + apart * (c.objects[1] - 1) > c.length[1]) return `length [${c.length}] holds no ${c.objects[1]} lengths ${apart} cm apart, widen length or draw fewer objects`;
      if (c.order !== undefined && (!Array.isArray(c.order) || !c.order.length || c.order.some(o => !ORDERS.includes(o)))) return `order is ${words(c.order)}, write a list of one or both of ${ORDERS.join(', ')}`;
      return null;
    },
    // The ribbons lie in the places in the order of the lengths, which runs neither way.
    draw(c, spec, dice) {
      const n = dice.int(c.objects[0], c.objects[1]), apart = c.apart ?? 3, order = dice.pick(c.order ?? ['shortest-first']);
      // n lengths spread evenly over the range: n values drawn from the range shrunk by the gaps, sorted, and each
      // pushed up by apart for every length below it.
      const top = c.length[1] - apart * (n - 1), sorted = Array.from({ length: n }, () => dice.int(c.length[0], top)).sort((a, b) => a - b).map((v, k) => v + apart * k);
      let lengths = dice.shuffle(sorted);
      while (lengths.join() === sorted.join() || lengths.join() === [...sorted].reverse().join()) lengths = dice.shuffle(sorted);
      return { kind: c.kind ?? 'ribbon', lengths, at: lengths.map(() => dice.int(AT[0], AT[1])), order };
    },
    // page gives the objects of a draw, ribbon A in place 1 and on down, and the order words of its places.
    page: t => ({ objects: things(t.lengths.map((length, i) => ({ kind: t.kind, length, place: i + 1, at: t.at[i] }))), order: t.order }),
    holds(state, spec, c, t) {
      if (!state.checked) return { done: false };
      // Every ribbon lies at the start line first, and then they run in the drawn order. The note names no pair, so
      // the reader compares the ribbons and does not swap as told.
      if (state.at.some((a, i) => state.place[i] == null || a !== 0)) return { done: false, note: 'line' };
      return misplaced({ ...spec, ...GOALS['in-order'].page(t) }, state, t.order) ? { done: false, note: 'order' } : { done: true };
    },
    reach(spec, c, t) {
      if (t.lengths.length > PLACES) return `the bench holds ${PLACES} places, fewer than the ${t.lengths.length} objects drawn`;
      return null;
    },
  },
  // A space between two posts, a whole number of clips, and 4 or 5 sticks nailed in their own places, none at the
  // start line and no two other ends together. One stick fills the space, and the others are 1 to 3 clips shorter or longer. The reader
  // measures with the string, taps a stick and checks.
  fill: {
    scenes: ['line-up'],
    once: true, // One Check a draw, so trying each stick costs a draw.
    prompts: ['pick'], // A Check before a stick is picked asks for one and leaves Check open.
    problem(c) {
      const stop = extra(c, ['space', 'sticks']);
      if (stop) return stop;
      const clip = UNITS.clip;
      if (!range(c.space, 4 * clip, BENCH - 12 - 3 * clip)) return `space is ${words(c.space)}, write the space between the posts in cm as [low, high] from ${4 * clip} to ${BENCH - 12 - 3 * clip}, such as [24, 60]`;
      if (Math.floor(c.space[1] / clip) < Math.ceil(c.space[0] / clip)) return `space [${c.space}] holds no whole number of clips, widen it`;
      if (!range(c.sticks, 3, PLACES - 1)) return `sticks is ${words(c.sticks)}, write how many sticks to draw as [low, high] from 3 to ${PLACES - 1}, such as [4, 5]`;
      return null;
    },
    draw(c, spec, dice) {
      const clip = UNITS.clip, space = clip * dice.int(Math.ceil(c.space[0] / clip), Math.floor(c.space[1] / clip)), n = dice.int(c.sticks[0], c.sticks[1]);
      const offs = [-3, -2, -1, 1, 2, 3].map(d => d * clip);
      let others;
      do others = dice.some(offs, n - 1); while (!others.some(d => d < 0) || !others.some(d => d > 0));
      // Each stick starts 3 to 12 cm from the start line, and no two other ends, the far post's among them, stand
      // within 2 cm of each other, so the eye cannot pair a stick with the space.
      const lengths = dice.shuffle([space, ...others.map(d => space + d)]);
      let at;
      do at = lengths.map(() => dice.int(AT[0], AT[1])); while (!apartEnds([space, ...lengths.map((l, i) => l + at[i])], 2));
      return { space, lengths, at };
    },
    // page gives the posts in place 1, the sticks nailed in the places under them and the string in its ball.
    page: t => ({ spaces: [{ kind: 'posts', length: t.space, place: 1, at: 0, id: 'posts' }],
      objects: things(t.lengths.map((length, i) => ({ kind: 'stick', length, place: i + 2, at: t.at[i], fixed: true }))), string: true }),
    holds(state, spec, c, t) {
      if (!state.checked) return { done: false };
      if (state.pick == null) return { done: false, note: 'pick' };
      const len = t.lengths[state.pick];
      return len === t.space ? { done: true } : { done: false, note: len > t.space ? 'long' : 'short', vars: { pick: state.pick } };
    },
    reach(spec, c, t) {
      if (t.lengths.length + 1 > PLACES) return `the bench holds ${PLACES} places, fewer than the posts and ${t.lengths.length} sticks`;
      const far = Math.max(...t.lengths.map((l, i) => l + t.at[i]));
      if (far > BENCH) return `a stick reaches ${far} cm from the start line, past the bench's ${BENCH} cm`;
      if (!t.lengths.includes(t.space)) return 'no stick fills the space';
      return null;
    },
  },
  // A straw of a drawn number of clips lies a little in from the start line, and a ribbon in a roll at the start line
  // under it. The reader lines the straw up, lays the drawn number of clips past its other end and pulls the ribbon
  // out to the end of the last clip.
  'longer-by': {
    scenes: ['line-up'],
    once: true, // One Check a draw, so halving the ribbon by the notes costs a draw.
    problem(c) {
      const stop = extra(c, ['straw', 'by']);
      if (stop) return stop;
      if (!range(c.straw, 1, MOST - 1)) return `straw is ${words(c.straw)}, write the straw's length in clips as [low, high] from 1 to ${MOST - 1}, such as [3, 8]`;
      if (!range(c.by, 1, MOST - 1)) return `by is ${words(c.by)}, write how many clips longer as [low, high] from 1, such as [2, 6]`;
      return null;
    },
    draw(c, spec, dice) {
      const straw = dice.int(c.straw[0], c.straw[1]), by = dice.int(c.by[0], c.by[1]);
      let ribbon;
      do ribbon = dice.int(1, MOST); while (ribbon === straw + by);
      return { straw, by, ribbon, at: dice.int(AT[0], AT[1]) };
    },
    page: t => ({ objects: things([{ kind: 'straw', length: t.straw * UNITS.clip, place: 1, at: t.at }, { kind: 'ribbon', length: t.ribbon * UNITS.clip, place: 2, stretch: true }]), unit: 'clip', lay: 'snap' }),
    holds(state, spec, c, t) {
      if (!state.checked) return { done: false };
      const len = lenOf(spec, state, 1), want = (t.straw + t.by) * UNITS.clip;
      return len === want ? { done: true } : { done: false, note: 'off', vars: { len: len / UNITS.clip, want: t.straw + t.by, straw: t.straw, by: t.by } };
    },
    reach(spec, c, t) {
      if (t.straw + t.by > MOST) return `the ribbon pulls out to ${MOST} clips, fewer than the ${t.straw + t.by} clips it needs`;
      return null;
    },
  },
};
