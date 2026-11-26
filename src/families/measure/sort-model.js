// What a sorting page holds: cards of things of very different lengths, and two bins, centimetres and metres. A
// card goes into the bin of its better unit. The build and the browser both load this file.
import { capital } from './line-up-model.js';

// The things a card shows, with their lengths in cm. A thing shorter than a metre has centimetres as its better
// unit, and a thing of 2 m or more has metres.
export const THINGS = { stamp: 3, key: 6, crayon: 9, spoon: 15, pencil: 17, shoe: 20, book: 25, door: 200, car: 400, room: 500, bus: 1200, pool: 2500 };
export const BINS = ['cm', 'm'];
export const betterOf = kind => (THINGS[kind] < 100 ? 'cm' : 'm');
// opening gives each card's bin, null in its row, and the card sorted last.
export const opening = spec => ({ bin: spec.things.map(() => null), last: null });
// sortInto puts card i into a bin. A card in the bin of its better unit stays there, and a card in the other bin
// changes nothing, since it goes back to its row.
export function sortInto(spec, s, i, bin) {
  if (s.bin[i] || betterOf(spec.things[i]) !== bin) return s;
  const bins = [...s.bin]; bins[i] = bin;
  return { bin: bins, last: i };
}
export const sortedOf = s => s.bin.filter(Boolean).length;
// aboutWords says a thing's length with "about" in its better unit, "about 12 m". T reads the family's strings and
// int writes a number.
export function aboutWords(kind, int, T) {
  const n = THINGS[kind];
  return betterOf(kind) === 'cm' ? T('about', { n: int(n) }) : T('about-m', { n: int(n / 100) });
}
// readingWords gives the sentence about the card sorted last, or null before the first.
export function sortReading(spec, s, int, T, lang) {
  if (s.last == null) return null;
  const kind = spec.things[s.last];
  return T(`sort-reading-${betterOf(kind)}`, { a: capital(T('a', { thing: T(`kind-${kind}`) }), lang), about: aboutWords(kind, int, T) });
}
export const measuresOf = spec => ['sorted', ...(spec.reading ? ['reading'] : [])];
