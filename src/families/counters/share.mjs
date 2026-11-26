// The Node half of the share scene: counters in a tray shared onto plates. It checks a page's fields and says what
// each link shows when the page opens.
import { schema } from '@openbooknetwork/kitap';
import { SHARE_LOOKS, COUNTERS, PLATES, BARS, opening, counts, lineOf, measuresOf, sameKey } from './share-model.js';
import { SHARE_GOALS, FRACTIONS, shareStart } from './share-goals.js';
import { words, reading, DASH } from '../../kit/written.js';
import { numbers } from '../../kit/format.js';
import { list, value, string, challenge, drawn } from '../../node.mjs';

const { z, check } = schema;
const Int = z.number().int();
const Range = z.tuple([Int, Int]);
const Fields = z.object({
  look: z.enum(SHARE_LOOKS).default('tray'), // The tray, or a chocolate bar whose pieces are shared.
  n: z.union([Int, z.object({ stepper: Range, start: Int.optional() }).strict()]).optional(), // The counters of the set, or the stepper "Counters".
  plates: z.union([Int, z.object({ segment: Range, start: Int.optional() }).strict()]).optional(), // The plates, or the segment "Plates".
  on: z.array(Int).optional(), // The counters on each plate as the page opens, counted in n.
  halve: z.boolean().default(false), // A button sets out two small plates under each plate.
  pair: z.literal('auto').optional(), // Lines join the counters of the two plates in pairs.
  written: z.boolean().default(false), // The line under the plates, such as 1/2 of 8 = 4.
  readout: z.array(z.string()).default([]),
  // A challenge names a goal of share-goals.js and what it draws from.
  challenge: z.object({ goal: z.string(), fractions: z.array(z.enum(Object.keys(FRACTIONS))).optional(), n: Range.optional() }).strict().optional(),
}).strict();

function read(fields, { at }, ctx) {
  const pg = check(Fields, fields, at), fail = words => ctx.fail(at, words);
  const n = value(pg.n), plates = value(pg.plates), [lo, hi] = COUNTERS;
  const spec = { ...pg, scene: 'share', n: n.n, nCtl: n.ctl, plates: plates.n ?? 2, platesCtl: plates.ctl };
  if (pg.challenge) { readChallenge(pg, spec, at, ctx); return { data: spec, has: () => false, offers: 'nothing, a challenge page draws its numbers as it opens' }; }
  if (n.n == null) fail(`n is missing, write the counters in the tray, such as 8, or { stepper: [${lo}, ${hi}], start: 7 }`);
  else {
    const a = n.ctl?.lo ?? n.n, b = n.ctl?.hi ?? n.n;
    if (a > b || n.n < a || n.n > b) fail(`n has the range [${a}, ${b}] and starts at ${n.n}, write [low, high] and a start between them`);
    else if (a < lo || b > hi) fail(`n reaches ${n.ctl ? `[${a}, ${b}]` : b}, a tray holds from ${lo} to ${hi} counters`);
  }
  if (plates.ctl && (plates.ctl.items.join() !== PLATES.join() || !PLATES.includes(spec.plates))) fail(`plates is a segment of ${PLATES.join(' and ')}, write { segment: [${PLATES.join(', ')}], start: 2 }`);
  else if (!PLATES.includes(spec.plates)) fail(`plates is ${spec.plates}, write ${PLATES.join(' or ')}`);
  if (pg.pair && (spec.plates !== 2 || plates.ctl || pg.halve)) fail('pair joins the counters of two plates, write plates: 2 and leave halve out');
  if (pg.halve && (spec.plates !== 2 || plates.ctl)) fail('halve sets small plates under two plates, write plates: 2');
  if (pg.look === 'chocolate' && (n.ctl || !BARS.includes(n.n))) fail(`a chocolate bar has ${BARS.join(' or ')} pieces, write n: ${BARS[0]} or n: ${BARS[1]}`);
  if (pg.on) {
    if (plates.ctl || n.ctl || pg.halve || pg.pair) fail('on sets the counters of each plate as the page opens, write plates and n as numbers and leave halve and pair out');
    else if (pg.on.length !== spec.plates || pg.on.some(v => v < 0) || pg.on.reduce((a, b) => a + b, 0) > (n.n ?? 0)) fail(`on is ${JSON.stringify(pg.on)}, write one number for each of the ${spec.plates} plates, which together hold at most the ${n.n} counters`);
  }
  const ids = measuresOf(spec);
  for (const id of pg.readout) if (!ids.includes(id)) fail(`readout names "${id}", this page reads out ${list(ids)}`);
  return { data: spec, has: id => ids.includes(id), offers: `one of ${list(ids)}` };
}

// A challenge page names its goal and what it draws from, and leaves every other field out. Every target it can draw
// must be open as the page starts and in reach of the segment "Plates".
function readChallenge(pg, spec, at, ctx) {
  const c = pg.challenge, goal = challenge(c, SHARE_GOALS, { scene: 'share', at, ctx });
  if (!goal) return;
  for (const [f, v] of Object.entries(pg)) if (!['challenge', 'look', 'halve', 'written', 'readout'].includes(f) && v !== undefined) ctx.fail(at, `${f} is set by challenge.goal ${c.goal}, leave it out`);
  for (const f of ['halve', 'written']) if (pg[f]) ctx.fail(at, `${f} belongs to pages without a challenge, leave it out`);
  if (pg.readout.length) ctx.fail(at, 'readout would give the challenge\'s answer away, leave it out');
  if (pg.look !== 'tray') ctx.fail(at, `look is ${pg.look}, a challenge shares counters from the tray, leave look out`);
  const problem = goal.problem(c, spec);
  if (problem) return ctx.fail(at, `challenge.${problem}`);
  drawn(goal, c, spec, { at, ctx, starts: shareStart });
}

// A link shows a count, the words of same, or the written line, as the page opens. A value that waits reads a dash.
function start(spec, lang, id) {
  if (!measuresOf(spec).includes(id)) return null;
  // A string that waits for its words in a language reads English, as the page does.
  const s = opening(spec), int = numbers(lang).int, T = (key, vars) => string(lang, `hesap_${key}`, vars) ?? string('en', `hesap_${key}`, vars);
  if (id === 'written') return words(lineOf(spec, s), int, T);
  if (id === 'reading') return reading(lineOf(spec, s), int, T);
  const v = counts(spec, s)[id];
  if (v == null) return DASH;
  return id === 'same' ? string(lang, `counters_${sameKey(v)}`) : int(v);
}

export default { read, start };
