// The goals a challenge page of the ruler scene can name. The page declares ranges, and the goal draws from them each
// time the page opens and each time the reader asks for another one. The build and the browser both load this file.
import { lineLength, pullOf, endTo } from './ruler-model.js';
import { opening } from './line-up-model.js';

// The pixels of a centimetre on a tape to 200 on a 390px phone, the closest marks a reader drags on.
export const PHONE_K = 1.3;

const range = (r, lo, hi) => Array.isArray(r) && r.length === 2 && r.every(Number.isInteger) && r[0] <= r[1] && r[0] >= lo && r[1] <= hi;
const words = v => JSON.stringify(v ?? null);

export const RULER_GOALS = {
  // A pencil stands on a drawn mark of a ruler, and the reader draws a line of a drawn length from it.
  'draw-line': {
    scenes: ['ruler'],
    once: true, // One Check a draw, so homing in by the notes costs a draw.
    prompts: ['draw'], // A Check before a line is drawn asks for one and leaves Check open.
    problem(c) {
      const to = c.to ?? 15, extra = Object.keys(c).find(k => !['goal', 'length', 'at', 'to'].includes(k));
      if (extra) return `${extra} belongs to another goal, this one draws from length, at and to`;
      if (!Number.isInteger(to) || to < 10 || to > 100) return `to is ${words(c.to)}, a ruler runs to 10 up to 100`;
      if (!range(c.length, 1, to)) return `length is ${words(c.length)}, write the line's length in cm as [low, high] from 1, such as [3, 10]`;
      if (!range(c.at, 1, to - 1)) return `at is ${words(c.at)}, write the mark the line starts at as [low, high] from 1, such as [1, 5]`;
      return null;
    },
    draw(c, spec, dice) { return { length: dice.int(c.length[0], c.length[1]), at: dice.int(c.at[0], c.at[1]), to: c.to ?? 15 }; },
    page: t => ({ tool: 'ruler', to: t.to, draw: { at: t.at } }),
    holds(state, spec, c, t) {
      if (!state.checked) return { done: false };
      const len = lineLength(state) ?? 0;
      // A Check with no line drawn says what to do, and keeps the Check.
      if (!len) return { done: false, note: 'draw' };
      return len === t.length ? { done: true } : { done: false, note: len < t.length ? 'short' : 'long', vars: { len, d: Math.abs(len - t.length) } };
    },
    reach(spec, c, t) { return t.at + t.length > t.to ? `the line from ${t.at} ends at ${t.at + t.length}, past the ruler's last mark ${t.to}` : null; },
  },
  // A tape to 200 opens with its end some way off, and the reader pulls it out until the number at the mouth of the
  // case is a drawn length said in metres and centimetres.
  'pull-tape': {
    scenes: ['ruler'],
    once: true, // One Check a draw, so homing in by the notes costs a draw.
    problem(c) {
      const extra = Object.keys(c).find(k => !['goal', 'length'].includes(k));
      if (extra) return `${extra} belongs to another goal, this one draws from length`;
      if (!range(c.length, 101, 199)) return `length is ${words(c.length)}, write the length in cm as [low, high] from 101 to 199, such as [105, 195]`;
      return null;
    },
    // The tape opens at least 20 cm from the drawn length, out or in.
    draw(c, spec, dice) {
      const length = dice.int(c.length[0], c.length[1]);
      let pull;
      do pull = dice.int(20, 200); while (Math.abs(pull - length) < 20);
      return { length, pull };
    },
    page: t => ({ tool: 'tape', to: 200, pull: t.pull, marks: 'cm' }),
    holds(state, spec, c, t) {
      if (!state.checked) return { done: false };
      const n = pullOf({ ...spec, tool: 'tape', to: 200 }, state);
      return n === t.length ? { done: true } : { done: false, note: n < t.length ? 'short' : 'long', vars: { got: n, d: Math.abs(n - t.length) } };
    },
    // A drag must reach the drawn length: the end of the tape dropped at its mark lands there, with no snap that
    // pulls it away.
    reach(spec, c, t) {
      const page = { ...spec, ...RULER_GOALS['pull-tape'].page(t), scene: 'ruler', objects: [], spaces: [] }, s = opening(page);
      return pullOf(page, endTo(page, s, 200 - t.length, PHONE_K)) === t.length ? null : `a drag of the end to ${t.length} snaps elsewhere`;
    },
    // hintKey picks the hint's form: tens alone past 100, fewer than 10 past 100, or tens and ones.
    hintKey: t => (t.length % 10 === 0 ? 'tens' : t.length < 110 ? 'ones' : 'both'),
  },
  // A strip with its 0 and 10 marks alone and a pencil at 0. The reader draws a line of a drawn length by eye, from
  // the hand that reaches to 10 and a fingernail for each centimetre, and checks it once, when the ruler slides in.
  'estimate-line': {
    scenes: ['ruler'],
    final: true, // An estimate is checked once, and the line stays as drawn until Another one.
    prompts: ['draw'],
    problem(c) {
      const extra = Object.keys(c).find(k => !['goal', 'length', 'within', 'to'].includes(k));
      if (extra) return `${extra} belongs to another goal, this one draws from length, within and to`;
      const to = c.to ?? 20;
      if (![20, 30].includes(to)) return `to is ${words(c.to)}, a strip runs to 20 or 30`;
      if (!range(c.length, 1, to - 1) || (c.length[0] === 10 && c.length[1] === 10)) return `length is ${words(c.length)}, write the line's length in cm as [low, high] from 1 to ${to - 1}, with lengths other than 10, such as [3, 18]`;
      if (c.within !== undefined && (!Number.isInteger(c.within) || c.within < 0 || c.within > 5)) return `within is ${words(c.within)}, write how close counts in cm, from 0 to 5`;
      return null;
    },
    draw(c, spec, dice) {
      let length;
      do length = dice.int(c.length[0], c.length[1]); while (length === 10);
      return { length, within: c.within ?? 2, to: c.to ?? 20 };
    },
    page: t => ({ tool: 'strip', to: t.to, draw: { at: 0 }, measure: true }),
    holds(state, spec, c, t) {
      if (!state.checked) return { done: false };
      const len = lineLength(state) ?? 0, d = len - t.length;
      if (!len) return { done: false, note: 'draw' };
      return Math.abs(d) <= t.within ? { done: true } : { done: false, note: d < 0 ? 'short' : 'long', vars: { len, d: Math.abs(d) } };
    },
    reach() { return null; },
    // The hint counts fingernails from the 0 mark for a line under 5, back from the mark at 10 for one up to 9, and
    // past the mark at 10 for one longer.
    hintKey: t => (t.length > 10 ? 'more' : t.length < 5 ? 'zero' : 'less'),
  },
};
