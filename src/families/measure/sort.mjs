// The Node half of the sort scene: cards of things sorted into the bins of their better unit, centimetres or
// metres. It checks a page's fields and says what each link shows when the page opens.
import { schema } from '@openbooknetwork/kitap';
import { THINGS, opening, sortedOf, sortReading, measuresOf } from './sort-model.js';
import { DASH } from '../../kit/written.js';
import { numbers } from '../../kit/format.js';
import { list, string } from '../../node.mjs';

const { z, check } = schema;
const Fields = z.object({
  things: z.array(z.string()), // The cards, in the order listed.
  reading: z.boolean().default(false), // A line of words about the card sorted last.
  readout: z.array(z.string()).default([]),
}).strict();

function read(fields, { at }, ctx) {
  const pg = check(Fields, fields, at), fail = words => ctx.fail(at, words), spec = { ...pg, scene: 'sort' };
  if (pg.things.length < 3 || pg.things.length > 8) fail(`things lists ${pg.things.length}, a page sorts 3 to 8 cards`);
  for (const [k, kind] of pg.things.entries()) if (!(kind in THINGS)) fail(`things[${k}] is "${kind}", the cards are ${list(Object.keys(THINGS))}`);
  if (new Set(pg.things).size !== pg.things.length) fail('things lists a card twice, give each card once');
  const ids = measuresOf(spec), outs = ids.filter(id => id !== 'reading');
  for (const id of pg.readout) if (!outs.includes(id)) fail(`readout names "${id}", ${id === 'reading' ? 'which the figure writes under itself, leave it out' : `this page reads out ${list(outs)}`}`);
  return { data: spec, has: id => ids.includes(id), offers: `one of ${list(ids)}` };
}

function start(spec, lang, id) {
  if (!measuresOf(spec).includes(id)) return null;
  const s = opening(spec), int = numbers(lang).int;
  if (id === 'sorted') return int(sortedOf(s));
  return sortReading(spec, s, int, (key, vars) => string(lang, `measure_${key}`, vars), lang) ?? DASH;
}

export default { read, start };
