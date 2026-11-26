// The goals a share page can name. The page declares ranges, and the goal draws a target from them each time the
// page opens and each time the reader asks for another one. The build and the browser both use this file.
import { COUNTERS, PLATES } from './share-model.js';

// The fractions a goal can draw, by name, with the plates each needs.
export const FRACTIONS = { 'one-half': 2, 'one-quarter': 4 };
const span = (lo, hi) => Array.from({ length: Math.max(0, hi - lo + 1) }, (_, i) => lo + i);
const words = r => JSON.stringify(r ?? null);

export const ANSWER = [1, 20]; // The answer stepper runs over these numbers.
const kindOf = t => t.fraction === 'one-half' ? 'half' : 'quarter';

export const SHARE_GOALS = {
  // A set and a fraction, one half or one quarter, and the reader finds that fraction of the set and sets it on the
  // answer stepper. The number shares with none left over. The plates, the tray and the segment "Plates" are the tool
  // to find it and do not count toward the goal. The segment's start, drawn by plates, and the stepper's start, from
  // answerStart, stay out of the target, so Another one always changes the task.
  'fraction-of-set': {
    scenes: ['share'],
    problem(c) {
      const names = Object.keys(FRACTIONS), [lo, hi] = COUNTERS;
      if (!Array.isArray(c.fractions) || !c.fractions.length || c.fractions.some(f => !names.includes(f))) return `fractions is ${words(c.fractions)}, write some of ${names.join(', ')}, such as [one-half, one-quarter]`;
      if (!Array.isArray(c.n) || c.n.length !== 2 || !c.n.every(Number.isInteger) || c.n[0] > c.n[1] || c.n[0] < lo || c.n[1] > hi) return `n is ${words(c.n)}, write the counters as [low, high] from ${lo} to ${hi}, such as [4, 20]`;
      const none = c.fractions.find(f => !span(c.n[0], c.n[1]).some(n => n % FRACTIONS[f] === 0));
      return none ? `n is ${words(c.n)}, which holds no number that shares into ${none} with none left over, widen it` : null;
    },
    draw(c, spec, dice) {
      const fraction = dice.pick(c.fractions), d = FRACTIONS[fraction];
      return { fraction, d, n: dice.pick(span(c.n[0], c.n[1]).filter(n => n % d === 0)) };
    },
    once: true, // A Check ends the draw: its answer stands, and the figure and its controls rest until Another one.
    plates: dice => dice.pick(PLATES),
    // The stepper starts on 1, a few presses below the answer, or on 2 for an answer of 1.
    answerStart: (dice, t) => answerOf(t) === ANSWER[0] ? ANSWER[0] + 1 : ANSWER[0],
    // On Check the stepper shows the drawn fraction of the set. A wrong answer's note says which way the answer lies.
    holds(state, spec, c, t) {
      if (!state.checked) return { done: false };
      if (state.answer === answerOf(t)) return { done: true };
      return { done: false, note: `${answerOf(t) < state.answer ? 'less' : 'more'}-${kindOf(t)}` };
    },
    reach: (spec, c, t) => answerOf(t) >= ANSWER[0] && answerOf(t) <= ANSWER[1] ? null : `the answer ${answerOf(t)} lies past the stepper's ${ANSWER.join(' to ')}`,
    words: (c, t, f) => ({ n: f.int(t.n) }),
  },
};
// answerOf gives the drawn fraction of the set, such as 7 for one half of 14.
export const answerOf = t => t.n / t.d;

// The reader's state as a challenge opens: nothing checked, and the stepper on a start other than the answer.
export const shareStart = (spec, t, answer = answerOf(t) === 1 ? 2 : 1) => ({ checked: false, answer });

// verdict gives the words of a challenge as the reader sees them, from the verdict a Check locked (the kit's lock):
// the goal line, the name of the answer stepper, whether the goal holds, and the note of a Check that missed, in the
// reader's numbers. Without a note the goal line says the goal is not reached yet. answer is the number on the
// stepper. T reads the family's strings and int writes a number.
export function verdict(c, t, cs, answer, T, int) {
  const k = kindOf(t), g = SHARE_GOALS[c.goal], vars = { n: int(t.n), a: int(answer) };
  const out = { goal: T(`goal-${c.goal}-${k}`, vars), label: T(`ctl-answer-${k}`, vars), done: false, note: undefined };
  if (!cs.checked) return out;
  const r = cs.locked ?? g.holds({ checked: true, answer }, null, c, t);
  return { ...out, done: r.done, note: r.note ? T(`note-${c.goal}-${r.note}`, vars) : undefined };
}
