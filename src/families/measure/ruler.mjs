// The Node half of the ruler scene: things with a length measured on a tool under them, or with units laid end to
// end where the page has no tool. It checks a page's fields and says what each link shows when the page opens. The
// objects, the places, the units and the rows are those of the line-up scene.
import { schema } from '@openbooknetwork/kitap';
import { KINDS, things, opening } from './line-up-model.js';
import { TOOLS, TENTHS, tenthOf, firstOf, lastOf, ruledWords, RULER_LINKS, toolOf, rulerMeasures as measuresOf } from './ruler-model.js';
import { RULER_GOALS } from './ruler-goals.js';
import { readPlaces, readUnits, start as unitStart } from './line-up.mjs';
import { list, string, challenge, drawn } from '../../node.mjs';
import { numbers } from '../../kit/format.js';

const { z, check } = schema;
const Int = z.number().int();
const Range = z.tuple([Int, Int]);
const UNIT = z.enum(['clip', 'pencil', 'cube', 'stride', 'hand-span-b']);
// The kinds the ruler scene draws on its bench: those of line-up and its own.
export const RULER_KINDS = [...KINDS.bench, 'board', 'fingernail', 'carrot', 'spoon', 'feather', 'leaf', 'scarf', 'hand'];
// The kinds of the other looks: things standing on the floor and the cloth of the stall.
const LOOK_KINDS = { floor: [...KINDS.floor, 'door'], stall: ['cloth'], pit: [], hall: [] };
const Obj = z.object({
  kind: z.string(), // What the object is drawn as.
  length: z.number().optional(), // How far it reaches, in cm, whole or with one tenth. A fingernail's is fixed.
  place: Int.optional(), // Place 1 above the tool or place 2 under it. An object without one starts in the tray.
  at: Int.optional(), // How far its left end lies from the start line, which is the number on the tool under it.
  fixed: z.boolean().optional(), // It stays where it is, and a drag gives it a shake.
  stretch: z.boolean().optional(), // A ribbon or a cloth pulled off its roll by a handle at its right end.
  // Units laid on it as the page opens, each at its distance from its left end, in cm, and of a unit of the page.
  laid: z.array(z.union([Int, z.object({ at: Int, unit: z.enum(['clip', 'large-clip', 'pencil', 'cube', 'hand-span-a', 'hand-span-b']) }).strict()])).optional(),
  id: z.string().optional(),
}).strict();
const Fields = z.object({
  look: z.enum(['bench', 'floor', 'pit', 'stall', 'hall']).default('bench'), // The bench, one floor, a long jump pit, a market stall, or a tiled hall.
  // The tool under the things: none, a blank strip, a strip with its 0 and 10 marks, or a ruler.
  tool: z.enum(TOOLS).default('ruler'),
  from: Int.optional(), // The number at the ruler's first mark. Above 0 the ruler is broken off at its left edge.
  to: Int.optional(), // The number at the tool's last mark, or the blank strip's length.
  objects: z.array(Obj).optional(),
  // A pile of units to lay end to end: cubes, clips, pencils, or a segment that switches between two units.
  unit: z.union([UNIT, z.object({ segment: z.union([z.tuple([z.literal('hand-span-a'), z.literal('hand-span-b')]), z.tuple([z.literal('clip'), z.literal('pencil')])]), start: z.string().optional() }).strict()]).optional(),
  lay: z.enum(['snap', 'free']).optional(), // A dropped unit lands end to end, or lies where it is dropped.
  clear: z.boolean().default(false), // A button puts every laid unit back in its pile.
  label: z.boolean().default(false), // A row of cubes that measures the object writes its length on it, "9 cm".
  spell: z.boolean().default(false), // The links of lengths write centimetres in full, "9 centimetres".
  build: z.boolean().default(false), // Each cube leaves a numbered mark on the blank strip under its right end.
  tap: z.enum(['spaces', 'marks']).optional(), // A tap on the ruler numbers the next space or mark of the thing.
  written: z.boolean().default(false), // The number sentence of the thing's two ends under the ruler.
  draw: z.union([z.literal(true), z.object({ at: Int }).strict()]).optional(), // A pencil that draws a line along the tool.
  // The jump of the pit, or the hall from its left wall to its far wall.
  spaces: z.array(z.object({ kind: z.enum(['jump', 'hall']), length: Int, place: Int.optional(), id: z.string().optional() }).strict()).optional(),
  // The reader's estimate of the thing's length, on a stepper or a slider, in cm.
  estimate: z.union([z.object({ stepper: Range, start: Int.optional() }).strict(), z.object({ slider: Range, start: Int.optional() }).strict()]).optional(),
  measure: z.boolean().default(false), // The tool hides its marks until the reader presses Measure.
  pull: Int.optional(), // How much tape is out of its case as the page opens, in cm.
  // The tape writes centimetres or metres, or a segment switches them.
  marks: z.union([z.enum(['cm', 'm']), z.object({ segment: z.tuple([z.literal('cm'), z.literal('m')]), start: z.enum(['cm', 'm']).optional() }).strict()]).optional(),
  metre: z.boolean().default(false), // A bracket over the tape's first metre, and a second over the centimetres more.
  reading: z.boolean().default(false), // A line of words compares the objects in places 1 and 2.
  readout: z.array(z.string()).default([]),
  // A challenge names a goal of ruler-goals.js and the ranges it draws from.
  challenge: z.object({ goal: z.string(), length: Range.optional(), at: Range.optional(), to: Int.optional(), within: Int.optional() }).strict().optional(),
}).strict();

function read(fields, { at }, ctx) {
  const pg = check(Fields, fields, at), fail = words => ctx.fail(at, words), tool = pg.tool;
  const spec = { ...pg, scene: 'ruler', objects: things(pg.objects ?? []), spaces: (pg.spaces ?? []).map(sp => ({ ...sp, at: 0, id: sp.id ?? sp.kind })), string: false, ruler: false };
  if (pg.draw === true) spec.draw = { at: null };
  if (pg.challenge) { readChallenge(pg, spec, at, ctx); return { data: spec, has: () => false, offers: 'nothing, a challenge page draws its line as it opens' }; }
  const objs = spec.objects, one = objs.length + (pg.draw ? 1 : 0);
  if (pg.unit?.segment && pg.unit.start !== undefined && !pg.unit.segment.includes(pg.unit.start)) fail(`unit.start is "${pg.unit.start}", write one of ${list(pg.unit.segment)}`);
  if (pg.look === 'hall') spec.spaces.forEach(sp => { sp.place = sp.place ?? 1; });
  if (tool === 'tape' || pg.look !== 'bench') readTape(pg, spec, fail);
  else if (tool === 'none') {
    if (!pg.unit) fail('unit is missing, the bench with no tool measures with units, write unit: cube');
    for (const f of ['from', 'to', 'tap', 'draw']) if (pg[f] !== undefined) fail(`${f} takes a tool, write tool: ruler or leave it out`);
    for (const f of ['build', 'written']) if (pg[f]) fail(`${f} takes a tool, write tool: ruler or leave it out`);
  } else {
    const first = firstOf(spec), last = lastOf(spec);
    if (pg.from !== undefined && (tool !== 'ruler' || pg.from < 0 || pg.from > 5)) fail(`from is ${pg.from}, the number at a ruler's first mark is from 0 to 5, write tool: ruler`);
    if (tool === 'ruler' && (last < 10 || last > 100)) fail(`to is ${last}, a ruler runs to 10 up to 100`);
    if (tool === 'strip' && ![20, 30].includes(last)) fail(`to is ${last}, a strip runs to 20 or 30`);
    if (last - first < 5) fail(`to is ${last} and from ${first}, a tool has 5 cm or more`);
    if (pg.build && (tool !== 'blank' || pg.unit !== 'cube' || objs.length !== 1 || objs[0].place !== 1 || objs[0].at !== 0)) fail('build takes tool: blank, unit: cube and one object in place 1 at 0');
    if ((pg.tap || pg.written) && (tool !== 'ruler' || one !== 1)) fail(`${pg.tap ? 'tap' : 'written'} takes a ruler and one thing on it, an object or a drawn line`);
    if (pg.tap && last - first > 16) fail(`tap takes a ruler of at most 16 spaces, so a space is a 20px target on a phone, and this one has ${last - first}`);
    if (pg.draw) {
      if (!['ruler', 'strip'].includes(tool) || objs.length) fail('draw takes a ruler or a strip and no objects, since the line is the page\'s thing');
      if (tool === 'strip' && pg.draw.at !== undefined && pg.draw.at !== 0) fail('draw on a strip starts at 0, write draw: { at: 0 }');
      if (pg.draw.at !== undefined && (pg.draw.at < first || pg.draw.at > last)) fail(`draw.at is ${pg.draw.at}, a mark of the tool from ${first} to ${last}`);
    }
    for (const [k, o] of objs.entries()) if (o.length !== undefined && !Number.isInteger(o.length)) {
      if (!TENTHS.includes(tenthOf(o.length))) fail(`objects[${k}].length is ${o.length}, a length takes one tenth of ${TENTHS.join(', ')}, so its end lies near a mark`);
      if (tool !== 'ruler' || pg.unit || pg.tap || pg.written) fail(`objects[${k}].length is ${o.length}, a length in tenths takes a ruler and leaves out unit, tap and written`);
    }
  }
  if (objs.length > (pg.reading && tool === 'tape' ? 3 : 2)) fail(`objects lists ${objs.length}, the tool lies between places 1 and 2, so a page holds at most 2 objects, or 3 with reading and the third in the tray`);
  if (objs.length && pg.look === 'bench') readPlaces({ ...pg, look: 'bench', reading: false, spaces: undefined, boxes: undefined, objects: (pg.objects ?? []).map(o => ({ ...o })) }, spec, fail, RULER_KINDS, 1);
  if (pg.look === 'bench' && pg.unit !== 'stride') readUnits({ ...pg, look: 'bench' }, spec, fail);
  if (pg.label && (pg.unit !== 'cube' || objs.length !== 1)) fail('label writes the length a row of cubes measures, write unit: cube and one object');
  if (pg.measure && !(tool === 'strip' || (tool === 'tape' && ['bench', 'hall'].includes(pg.look)))) fail('measure takes a strip, or a tape on the bench or in the hall');
  if (pg.estimate) {
    const [lo, hi] = pg.estimate.stepper ?? pg.estimate.slider, start = pg.estimate.start ?? lo;
    if (!pg.measure || objs.length !== 1) fail('estimate takes measure and one object, whose length the reader estimates');
    if (lo > hi || start < lo || start > hi || lo < 1) fail(`estimate has the range [${lo}, ${hi}] and starts at ${start}, write [low, high] from 1 and a start between them`);
  }
  const ids = measuresOf(spec), outs = ids.filter(id => id !== 'written');
  for (const id of pg.readout) if (!outs.includes(id)) fail(`readout names "${id}", ${id === 'written' ? 'which the figure writes under the ruler, leave it out' : `this page reads out ${list(outs) || 'nothing'}`}`);
  return { data: spec, has: id => ids.includes(id), offers: ids.length ? `one of ${list(ids)}` : 'nothing' };
}

// The tape: its case, its end and its marks, and the looks that only the tape measures on.
function readTape(pg, spec, fail) {
  const look = pg.look, objs = spec.objects, last = lastOf(spec);
  if (pg.tool !== 'tape') return fail(`the ${look} look measures with the tape, write tool: tape`);
  for (const f of ['from', 'tap', 'draw']) if (pg[f] !== undefined) fail(`${f} belongs to a ruler on the bench, leave it out of the tape`);
  if (pg.unit !== undefined && pg.unit !== 'stride') fail('unit belongs to the bench with no tool, the tape takes unit: stride in the hall');
  for (const f of ['build', 'written', 'label']) if (pg[f]) fail(`${f} belongs to a ruler on the bench, leave it out of the tape`);
  const marks = typeof pg.marks === 'object' ? 'segment' : pg.marks ?? 'cm';
  if (last > 1000 || (last > 200 && marks !== 'm')) fail(`to is ${last}, a tape runs to 200 with marks: cm and to 1000 with marks: m`);
  if (pg.pull !== undefined && (pg.pull < 0 || pg.pull > last)) fail(`pull is ${pg.pull}, the tape pulls out from 0 to ${last} cm`);
  if (look === 'stall' && pg.pull !== undefined) fail('pull belongs to a tape with a case, the stall\'s tape is stuck down from 0');
  if (pg.metre && (marks !== 'cm' || (objs.length + spec.spaces.length && ![...objs.map(o => o.length), ...spec.spaces.map(sp => sp.length)].every(n => n >= 100 && n <= 199)))) fail('metre takes marks: cm and a thing from 100 to 199 cm, or the tape alone');
  const kinds = look === 'bench' ? RULER_KINDS : LOOK_KINDS[look];
  for (const [k, o] of objs.entries()) {
    const at = `objects[${k}]`;
    if (!kinds.includes(o.kind)) fail(`${at}.kind is "${o.kind}", the ${look} look draws ${list(kinds) || 'no objects'}`);
    if (o.length === undefined) fail(`${at}.length is missing, write how far it reaches in cm`);
    else if (o.length < 3 || o.length + o.at > last) fail(`${at} reaches ${o.length + o.at} cm, the tape runs to ${last}`);
    if (o.place != null && ![1, 2].includes(o.place)) fail(`${at}.place is ${o.place}, write 1 or 2, or leave it out for the tray`);
    if (o.place != null && objs.findIndex(p => p.place === o.place) !== k) fail(`${at}.place is ${o.place}, which an object before it takes, give each object its own place`);
    if (o.stretch && (look !== 'stall' && o.kind !== 'ribbon')) fail(`${at} stretches, which the cloth of the stall and a ribbon take`);
  }
  if (look === 'floor' && (objs.length < 1 || objs.length > 2 || objs.some(o => o.place == null))) fail('the floor takes 1 or 2 things, in places 1 and 2');
  if (look === 'pit' && (objs.length || spec.spaces.length !== 1 || spec.spaces[0].kind !== 'jump' || spec.spaces[0].length < 100 || spec.spaces[0].length > 199)) fail('the pit takes one space { kind: jump, length } from 100 to 199 cm and no objects');
  if (look === 'hall' && (objs.length || spec.spaces.length !== 1 || spec.spaces[0].kind !== 'hall' || spec.spaces[0].length < 200 || spec.spaces[0].length > 900 || spec.spaces[0].length % 10)) fail('the hall takes one space { kind: hall, length } from 200 to 900 cm in whole tens and no objects');
  if (!['pit', 'hall'].includes(look) && spec.spaces.length) fail('spaces takes the pit or the hall, write look: pit or look: hall');
  if ((pg.unit === 'stride') !== (look === 'hall')) fail('unit: stride takes the hall, and the hall takes unit: stride');
  if (look === 'stall' && (objs.length !== 1 || objs[0].kind !== 'cloth' || !objs[0].stretch || last !== 200)) fail('the stall takes one cloth with stretch: true and a tape to 200');
  if (look === 'stall') objs[0].place = 1;
  if (pg.reading && (objs.length < 2 || objs.length > 3)) fail('reading compares the objects in places 1 and 2, give the page two objects or three, the third in the tray');
}

// A challenge page names its goal alone with its ranges, since the goal draws the tool and the thing.
function readChallenge(pg, spec, at, ctx) {
  const c = pg.challenge, goal = challenge(c, RULER_GOALS, { scene: 'ruler', at, ctx });
  if (!goal) return;
  for (const f of ['objects', 'unit', 'from', 'to', 'draw', 'tap', 'pull', 'marks', 'spaces']) if (pg[f] !== undefined) ctx.fail(at, `${f} is set by challenge.goal ${c.goal}, leave it out`);
  if (pg.metre || pg.reading) ctx.fail(at, `${pg.metre ? 'metre' : 'reading'} gives the answer of challenge.goal ${c.goal} away, leave it out`);
  for (const f of ['build', 'written', 'clear', 'label']) if (pg[f]) ctx.fail(at, `${f} is set by challenge.goal ${c.goal}, leave it out`);
  if (pg.readout.length) ctx.fail(at, 'readout gives the answer of the challenge away, leave it out');
  const problem = goal.problem(c);
  if (problem) return ctx.fail(at, `challenge.${problem}`);
  drawn(goal, c, spec, { at, ctx, starts: (sp, t) => ({ ...opening({ ...sp, ...goal.page(t) }), checked: false }) });
}

function start(spec, lang, id) {
  if (!measuresOf(spec).includes(id)) return null;
  if (([...RULER_LINKS, 'written', 'metres', 'estimate', 'check'].includes(id) || /^(length|metres|left|right)-/.test(id) || (id === 'count' && spec.unit === 'stride')) && toolOf(spec) !== 'none') return ruledWords(spec, opening(spec), id, numbers(lang).int, (key, vars) => string(lang, `measure_${key}`, vars), lang);
  return unitStart(spec, lang, id);
}

export default { read, start };
