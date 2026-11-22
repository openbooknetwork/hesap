// The written line of a calculation under a figure, such as 5 + 3 = 8, or 13 − 8 before the figure shows the
// answer. The model half gives a line's words and its reading aloud, and the build and the browser both use it, so a
// text and its live value agree. writtenLine draws a line in a family's figure.
import { svg as el } from './dom.js';

export const PLUS = '+', MINUS = '−';
// A line is { a, sign, b }, the number before the sign, the sign and the number after it. A line with open: true
// leaves out its answer, and a line with c writes c as its answer, such as a sum a reader claims.
export const answerOf = line => line.c ?? (line.sign === PLUS ? line.a + line.b : line.a - line.b);
// tenSteps gives the two steps of making ten for start and n, added with way 1 or taken away with way -1, while the
// answer goes past the ten after start or below the ten before it: the ten, the part to it, the rest, and the two lines
// "38 + 2 = 40" and "40 + 3 = 43". The ten before a start that is a ten is the ten below it, so 20 − 12 goes by 10. It
// gives null while the answer stops short of the ten or on it.
export function tenSteps(start, n, way) {
  const ten = way > 0 ? Math.floor(start / 10) * 10 + 10 : Math.ceil(start / 10) * 10 - 10, at = start + way * n;
  if ((at - ten) * way <= 0) return null;
  const sign = way > 0 ? PLUS : MINUS, toTen = Math.abs(ten - start), rest = Math.abs(at - ten);
  return { ten, toTen, rest, lines: [{ a: start, sign, b: toTen, c: ten }, { a: ten, sign, b: rest, c: at }] };
}

// parts gives the pieces of a line in order. A number carries its role: a and b for the numbers either side of the
// sign, and c for the answer.
export function parts(line) {
  const out = [{ role: 'a', n: line.a }, { sign: line.sign }, { role: 'b', n: line.b }];
  if (!line.open) out.push({ sign: '=' }, { role: 'c', n: answerOf(line) });
  return out;
}
// words writes a line, such as "5 + 3 = 8". int writes a number in the page's language.
export const words = (line, int) => parts(line).map(p => p.sign ?? int(p.n)).join(' ');
// The kit's string of the line in words. The four strings take the numbers as {a}, {b} and {c}.
export const readingKey = line => `written-${line.sign === PLUS ? 'plus' : 'minus'}${line.open ? '-open' : ''}`;
// reading says a line in words, such as "5 plus 3 is equal to 8". T reads the kit's strings without their prefix
// hesap_, as a family's T does in the browser.
export const reading = (line, int, T) => T(readingKey(line), { a: int(line.a), b: int(line.b), c: int(answerOf(line)) });

// The facts of a family: a whole and its two parts give the two parts added in either order and either part
// subtracted from the whole. FACTS are their link ids in the order a figure writes them, the additions first.
export const FACTS = ['written', 'written-swap', 'written-minus-second', 'written-minus-first'];
// The reading of a fact takes the id of the fact with reading for written, such as reading-swap.
export const readingOf = id => id.replace(/^written/, 'reading');
export const writtenOf = id => id.replace(/^reading/, 'written');
// FACT_IDS are the eight links a page that writes the facts offers.
export const FACT_IDS = [...FACTS, ...FACTS.map(readingOf)];
// The link id of each number of a fact, by its role in the line.
const REFS = { written: { a: 'first', b: 'second', c: 'whole' }, 'written-swap': { a: 'second', b: 'first', c: 'whole' },
  'written-minus-second': { a: 'whole', b: 'second', c: 'first' }, 'written-minus-first': { a: 'whole', b: 'first', c: 'second' } };
// factsOf gives the four facts of a first part and a second part as lines, each carrying the link ids of its numbers.
export function factsOf(first, second) {
  const whole = first + second;
  return { written: { a: first, sign: PLUS, b: second, refs: REFS.written }, 'written-swap': { a: second, sign: PLUS, b: first, refs: REFS['written-swap'] },
    'written-minus-second': { a: whole, sign: MINUS, b: second, refs: REFS['written-minus-second'] }, 'written-minus-first': { a: whole, sign: MINUS, b: first, refs: REFS['written-minus-first'] } };
}
// factLine gives the line of a fact id or of its reading.
export const factLine = (id, first, second) => factsOf(first, second)[writtenOf(id)];
// sameFact gives the fact that shows for an id. Two equal parts give two facts, so the swap is the first addition and
// the whole minus the first part is the whole minus the second.
export const sameFact = (id, first, second) => first !== second ? writtenOf(id) : writtenOf(id) === 'written-swap' ? 'written' : writtenOf(id) === 'written-minus-first' ? 'written-minus-second' : writtenOf(id);
// shownFacts gives the facts a figure writes out of the ones a page lists, each once.
export const shownFacts = (first, second, listed = FACTS) => FACTS.filter(id => listed.includes(id) && sameFact(id, first, second) === id);
// takenBy gives the part a subtraction takes away from the whole, and null for an addition.
export const takenBy = id => ({ 'written-minus-second': 'second', 'written-minus-first': 'first' })[writtenOf(id)] ?? null;
// finding gives the calculation that finds a covered number: the first part plus the second part for the whole, and
// the whole minus the other part for a part. open leaves out its answer while the number is covered.
export function finding(first, second, covered, open) {
  const id = covered === 'whole' ? 'written' : covered === 'first' ? 'written-minus-second' : 'written-minus-first';
  return { ...factsOf(first, second)[id], open };
}

// The size of a written line in a figure's units, the size of the numbers of the line of two numbers in counters/match.
export const SIZE = 34;
// The size of a step line.
export const STEP_SIZE = 26;
// widthOf gives the room a line of these words takes, a little wider than its digits and signs.
export const widthOf = text => text.length * SIZE * 0.6;

// A link of a line that does not show reads this, such as a step of making ten while the figure does not show it.
export const DASH = '–';

// writtenLine makes a line with its middle at 0, 0. refs gives the link id of each role, and cls the class that
// colours a number in its group's colour, such as { a: 'counters-a', b: 'counters-b' }. A role without a class is
// written in ink, as the signs are. A line whose roles change with the figure carries its own refs and cls. A step
// line, such as a step of making ten under the line of the calculation, is written smaller.
export function writtenLine({ refs = {}, cls = {}, step = false } = {}) {
  const text = el('text', { class: `hesap-written${step ? ' hesap-written-step' : ''}`, display: 'none' });
  let said = null, drawn = null, lit = new Set();
  const paint = () => { for (const t of text.querySelectorAll('[data-ref]')) t.classList.toggle('hesap-written-hot', lit.has(t.dataset.ref)); };
  return {
    el: text,
    // set writes the line and says whether it changed words it showed already, for a flash. A line of null takes the
    // line off the figure.
    set(line, int) {
      text.setAttribute('display', line ? 'inline' : 'none');
      const r = line?.refs ?? refs, c = line?.cls ?? cls, now = line ? words(line, int) : null, key = line ? JSON.stringify([now, r, c]) : null;
      if (key === drawn) return false;
      const first = said === null, changed = now !== said;
      said = now; drawn = key;
      text.replaceChildren(...(line ? parts(line).flatMap((p, i) => {
        const gap = i ? ' ' : '';
        if (p.sign) return [`${gap}${p.sign}`];
        const span = el('tspan', { class: ['hesap-written-num', c[p.role]].filter(Boolean).join(' '), 'data-ref': r[p.role] });
        span.textContent = int(p.n);
        return [gap, span];
      }) : []));
      paint();
      return !first && !!line && changed;
    },
    words: () => said,
    at(x, y) { text.setAttribute('x', x); text.setAttribute('y', y); },
    // light marks the numbers a link points to, together with the family's part of the figure. whole names the
    // links that mark the whole line, such as written and reading.
    light(id, on, whole = []) { if (on) lit.add(id); else lit.delete(id); paint(); text.classList.toggle('hesap-written-hot', whole.some(w => lit.has(w))); },
  };
}
