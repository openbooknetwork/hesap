// The Node half of the cut scene: wholes cut by lines the reader slides and turns. It checks a page's fields and says
// what each link shows when the page opens.
import { schema } from '@openbooknetwork/kitap';
import { SHAPES, LOOKS, MOVES, FAR, opening, measuresOf, valueOf, wordsOf } from './cut-model.js';
import { GOALS } from './cut-goals.js';
import { list, string, challenge, drawn } from '../../node.mjs';
import { numbers } from '../../kit/format.js';
import { DASH } from '../../kit/written.js';

const { z, check } = schema;
const Int = z.number().int();
const Shape = z.enum(SHAPES);
const Cut = z.object({
  angle: z.union([z.number().min(0).max(179), z.enum(['corners-1', 'corners-2'])]).default(0), // Degrees clockwise from up and down, or a cut from corner to corner.
  at: Int.min(-FAR).max(FAR).default(0), // Eighths of the whole's longest side from its middle, to the right or down.
  move: z.enum(MOVES).default('fixed'), // The cut stays, slides, turns round the middle, or slides and turns.
}).strict();
const Whole = z.object({
  shape: z.union([Shape, z.object({ segment: z.array(Shape).min(2), start: Shape.optional() }).strict()]),
  size: z.union([Int.min(2).max(8), z.tuple([Int.min(2).max(8), Int.min(2).max(8)])]).optional(), // The side, the width across, or [width, height].
  cuts: z.array(Cut).max(4).default([]),
  id: z.string().regex(/^[a-z][a-z0-9]*$/).optional(), // Names the whole in the links of a page with two wholes.
}).strict();
const Fields = z.object({
  look: z.enum(LOOKS).default('shapes'),
  wholes: z.array(Whole).min(1).max(2).optional(), // A challenge page draws its whole and leaves this out.
  tap: z.literal('shade').optional(), // A tap on a part shades it, and a second tap clears it.
  middle: z.boolean().default(false), // A dot at the middle of each whole.
  fit: z.boolean().default(false), // A button turns the part right of the cut round onto the other part.
  written: z.boolean().default(false), // The fraction of the shaded parts written beside each whole.
  halve: z.union([z.literal(true), z.literal('strips')]).optional(), // A button cuts each part in half: in a cross, or in strips.
  readout: z.array(z.string()).default([]),
  // A challenge names a goal of cut-goals.js and what it draws from.
  challenge: z.object({ goal: z.string() }).passthrough().optional(),
}).strict();

// A challenge page names its goal alone: the goal draws the whole and its cuts, and the page offers no link and no
// readout.
function readChallenge(pg, spec, at, ctx) {
  const c = pg.challenge, goal = challenge(c, GOALS, { scene: 'cut', at, ctx });
  if (!goal) return;
  for (const f of ['wholes', 'tap', 'halve']) if (pg[f] !== undefined) ctx.fail(at, `${f} is set by challenge.goal ${c.goal}, leave it out`);
  for (const f of ['middle', 'fit', 'written']) if (pg[f]) ctx.fail(at, `${f} gives the answer of challenge.goal ${c.goal} away or does not belong to it, leave it out`);
  if (pg.readout.length) ctx.fail(at, `readout names ${list(pg.readout)}, a challenge page offers no readout, leave it out`);
  if (pg.look !== 'shapes') ctx.fail(at, `challenge.goal ${c.goal} draws plain shapes, leave look out`);
  const problem = goal.problem(c);
  if (problem) return ctx.fail(at, `challenge.${problem}`);
  drawn(goal, c, spec, { at, ctx, starts: (sp, t) => ({ ...opening({ ...sp, ...goal.page(t) }), checked: false }) });
}

export function read(fields, { at }, ctx) {
  const pg = check(Fields, fields, at), fail = words => ctx.fail(at, words), spec = { ...pg, scene: 'cut' };
  if (pg.challenge) { readChallenge(pg, spec, at, ctx); return { data: spec, has: () => false, offers: 'nothing, a challenge page draws its shape as it opens' }; }
  if (!pg.wholes) { fail('wholes is missing, write the wholes as wholes: [{ shape: square, cuts: [{ angle: 0 }] }]'); return { data: { ...spec, wholes: [] }, has: () => false, offers: 'nothing' }; }
  pg.wholes.forEach((w, i) => {
    const where = `wholes[${i}]`, shapes = typeof w.shape === 'object' ? w.shape.segment : [w.shape];
    if (typeof w.shape === 'object' && w.shape.start && !shapes.includes(w.shape.start)) fail(`${where}.shape.start is ${w.shape.start}, write one of ${list(shapes)}`);
    if (Array.isArray(w.size) && shapes.some(s => s !== 'rectangle')) fail(`${where}.size is [${w.size}], a [width, height] takes a rectangle, write one number for a ${shapes.find(s => s !== 'rectangle')}`);
    if (Array.isArray(w.size) && w.size[0] === w.size[1]) fail(`${where}.size is [${w.size}], a rectangle has two different sides, write shape: square`);
    if (w.cuts.filter(c => c.move !== 'fixed').length > 3) fail(`${where} has ${w.cuts.filter(c => c.move !== 'fixed').length} cuts that move, keep at most 3 so their knobs stay apart on a phone`);
    w.cuts.forEach((c, j) => {
      if (c.move === 'turn' && c.at !== 0) fail(`${where}.cuts[${j}] turns round the middle and lies at ${c.at}, write at: 0 or move: free`);
      if (typeof c.angle === 'string' && shapes.some(s => s === 'circle' || s === 'triangle')) fail(`${where}.cuts[${j}] is ${c.angle}, a cut from corner to corner takes a square or a rectangle`);
    });
  });
  if (pg.wholes.length > 1) {
    const ids = pg.wholes.map(w => w.id ?? w.shape);
    if (ids[0] === ids[1]) fail(`the two wholes are both "${ids[0]}", give each an id, such as id: big and id: small`);
    if (pg.wholes.some(w => typeof w.shape === 'object')) fail('two wholes take one shape each, leave the segment out');
    if (pg.fit) fail('fit takes one whole, leave the second whole or fit out');
  }
  if (pg.fit) {
    const w = pg.wholes[0], shapes = typeof w.shape === 'object' ? w.shape.segment : [w.shape];
    if (w.cuts.length !== 1) fail(`fit turns one part round onto the other, so the whole takes one cut, and it has ${w.cuts.length}`);
    if (shapes.includes('triangle')) fail('fit takes a square, a rectangle or a circle, which a half turn lays on itself, leave the triangle out');
  }
  if (pg.tap) {
    if (pg.wholes.some(w => w.cuts.some(c => c.move !== 'fixed'))) fail('tap: shade takes fixed cuts, so a part keeps its shading, leave move out');
    if (pg.look !== 'shapes') fail(`tap: shade takes look: shapes, and this page has look: ${pg.look}`);
    if (pg.fit) fail('fit takes no tap, a turned part would cover the parts to tap, leave tap or fit out');
  }
  if (pg.written && !pg.tap) fail('written writes the shaded parts, write tap: shade as well');
  if (pg.halve) {
    const w = pg.wholes[0], shapes = typeof w.shape === 'object' ? w.shape.segment : [w.shape];
    if (pg.wholes.length > 1 || w.cuts.length !== 1 || w.cuts[0].move !== 'fixed' || w.cuts[0].at !== 0 || typeof w.cuts[0].angle === 'string') fail('halve takes one whole with one fixed cut through the middle, as cuts: [{ angle: 0 }]');
    if (pg.halve === 'strips' && shapes.some(sh => sh !== 'square' && sh !== 'rectangle')) fail('halve: strips takes a square or a rectangle, write halve: true for a cross');
    if (pg.fit) fail('fit and halve each take the one cut, leave one of them out');
  }
  if (pg.look === 'garden') {
    const w = pg.wholes[0];
    if (pg.wholes.length > 1 || w.shape !== 'rectangle' || !w.cuts.length || w.cuts.some(c => c.move === 'fixed')) fail('look: garden takes one rectangle whole whose cuts move, the fences');
    if (pg.tap) fail('look: garden leaves tap out');
  }
  if (pg.look === 'sandwich' && (pg.wholes.length > 1 || pg.wholes[0].shape !== 'square')) fail('look: sandwich takes one square whole');
  const ids = measuresOf(spec);
  for (const id of pg.readout) if (!ids.includes(id)) fail(`readout names "${id}", this page reads out ${list(ids)}`);
  return { data: spec, has: id => ids.includes(id), offers: `one of ${list(ids)}` };
}

// word reads one of the family's strings, in English while the language's string waits for its school term.
export const word = (lang, key) => string(lang, `parts_${key}`) ?? string(lang, `hesap_${key}`) ?? string('en', `parts_${key}`) ?? string('en', `hesap_${key}`);

export function start(spec, lang, id) {
  if (!measuresOf(spec).includes(id)) return null;
  return wordsOf(valueOf(spec, opening(spec), id), numbers(lang).int, key => word(lang, key), key => word(lang, key)) ?? DASH;
}
