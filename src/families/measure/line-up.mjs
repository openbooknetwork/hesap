// The Node half of the line-up scene: things with a length lined up at a start line and compared. It checks a page's
// fields and says what each link shows when the page opens.
import { schema } from '@openbooknetwork/kitap';
import { LOOKS, KINDS, FIXED_LENGTH, SPACE_KINDS, BENDS, ACROSS, WORDS, ORDERS, PLACES, BENCH, FLOOR, BOX, UNITS, things, placesOf, wordsOf, opening, measuresOf, lightsOf, counted, readingWords, unitOf, segmentOf } from './line-up-model.js';
import { GOALS } from './goals.js';
import { cmWords } from './ruler-model.js';
import { DASH } from '../../kit/written.js';
import { list, string, challenge, drawn } from '../../node.mjs';
import { numbers } from '../../kit/format.js';

const { z, check } = schema;
const Int = z.number().int();
const Range = z.tuple([Int, Int]);
const Obj = z.object({
  kind: z.string(), // What the object is drawn as.
  length: Int.optional(), // How far it reaches from end to end, in cm. A fingernail's is fixed.
  place: Int.optional(), // Its place, counted from 1. An object on the bench without one starts in the tray.
  at: Int.optional(), // How far its start end lies from the start line, in cm.
  fixed: z.boolean().optional(), // It stays where it is, and a drag gives it a shake.
  bent: z.boolean().optional(), // A ribbon or a snake starts bent into waves.
  across: Int.optional(), // The sofa's length from arm to arm, in cm, 180 by default.
  stretch: z.boolean().optional(), // A ribbon whose start end sits in a roll, pulled out by a handle at its other end.
  // Units laid on it as the page opens, each at its distance from the object's start end, in cm.
  laid: z.array(z.union([Int, z.object({ at: Int, unit: z.enum(['clip', 'large-clip', 'pencil', 'cube', 'hand-span-a', 'hand-span-b']) }).strict()])).optional(),
  id: z.string().optional(),
}).strict();
const Space = z.object({
  kind: z.string(), // Two posts in the ground or a door frame.
  length: Int, // How far it reaches across from its start post to its other post, in cm.
  place: Int.optional(), // On the bench, its place, counted from 1.
  at: Int.optional(), // On the bench, how far its start post lies from the start line, in cm.
  id: z.string().optional(),
}).strict();
const Fields = z.object({
  look: z.enum(LOOKS).default('bench'), // A bench seen from above, one floor, or two rooms.
  objects: z.array(Obj).optional(),
  spaces: z.array(Space).optional(), // Spaces a thing goes through, such as a doorway.
  boxes: z.array(Int).optional(), // On the floor, the height of the box under each place, 0 for none.
  words: z.enum(WORDS).optional(), // The words of a comparison: longer, taller or wider.
  reading: z.boolean().default(false), // A line of words under the figure compares two things.
  order: z.enum(ORDERS).optional(), // The words beside the first and the last place.
  string: z.boolean().default(false), // A ball of string to stretch along one thing and carry to another.
  // A pile of units to lay end to end: clips, pencils, or a segment that switches between them.
  unit: z.union([z.enum(['clip', 'pencil']), z.object({ segment: z.tuple([z.literal('clip'), z.literal('pencil')]), start: z.enum(['clip', 'pencil']).optional() }).strict()]).optional(),
  lay: z.enum(['snap', 'free']).optional(), // A dropped unit lands end to end, or lies where it is dropped.
  clear: z.boolean().default(false), // A button puts every laid unit back in its pile.
  ruler: z.boolean().default(false), // A ruler under the object in place 1, its 0 on the start line.
  readout: z.array(z.string()).default([]),
  // A challenge names a goal of goals.js and the ranges it draws its objects from.
  challenge: z.object({ goal: z.string(), kind: z.string().optional(), objects: Range.optional(), length: Range.optional(), apart: Int.optional(), order: z.array(z.string()).optional(), space: Range.optional(), sticks: Range.optional(), straw: Range.optional(), by: Range.optional() }).strict().optional(),
}).strict();

// The longest object a row of each unit lies on, so 16 clips or 16 cubes fill a phone's bench.
const CAP = { clip: 16 * UNITS.clip, pencil: 16 * UNITS.clip, cube: 16 };

function read(fields, { at }, ctx) {
  const pg = check(Fields, fields, at), fail = words => ctx.fail(at, words), look = pg.look;
  const spec = { ...pg, scene: 'line-up', objects: things(pg.objects ?? []), spaces: (pg.spaces ?? []).map(sp => ({ ...sp, at: sp.at ?? 0, id: sp.id ?? sp.kind })) };
  if (look === 'rooms') for (const o of spec.objects) o.fixed = true;
  for (const [n, o] of (pg.objects ?? []).entries()) if (o.across !== undefined && o.kind !== 'sofa') fail(`objects[${n}].across belongs to the sofa of the rooms`);
  if (pg.challenge) readChallenge(pg, spec, at, ctx);
  else if (look === 'rooms') readRooms(pg, spec, fail);
  else readPlaces(pg, spec, fail);
  if (!pg.challenge) readUnits(pg, spec, fail);
  const ids = [...measuresOf(spec), ...lightsOf(spec)], outs = measuresOf(spec).filter(id => id !== 'reading');
  for (const id of pg.readout) if (!outs.includes(id)) fail(`readout names "${id}", ${id === 'reading' ? 'which the figure writes under itself, leave it out' : `this page reads out ${list(outs) || 'nothing'}`}`);
  return { data: spec, has: id => ids.includes(id), offers: ids.length ? `one of ${list(ids)}` : 'nothing, this page has no reading' };
}

// The kinds and lengths every object of a look takes.
function readKinds(pg, spec, fail, kinds = KINDS[pg.look]) {
  for (const [n, o] of spec.objects.entries()) {
    const at = `objects[${n}]`;
    if (!kinds.includes(o.kind)) fail(`${at}.kind is "${o.kind}", the ${pg.look} look draws ${list(kinds)}`);
    const [lo, hi] = pg.look === 'floor' ? FLOOR : pg.look === 'hall' ? [UNITS.tile, 10 * UNITS.tile] : [3, BENCH];
    if (FIXED_LENGTH[o.kind]) { if (pg.objects[n].length !== undefined) fail(`${at}.length is set by the kind ${o.kind}, ${FIXED_LENGTH[o.kind]} cm, leave it out`); continue; }
    if (o.length === undefined) { fail(`${at}.length is missing, write how far it reaches in cm`); continue; }
    if (o.length < lo || o.length > hi) fail(`${at}.length is ${o.length}, ${pg.look === 'floor' ? 'a height' : 'a length'} on the ${pg.look} look is from ${lo} to ${hi} cm`);
  }
}

// The bench and the floor hold their things in places.
export function readPlaces(pg, spec, fail, kinds, fewest) {
  const floor = pg.look === 'floor', hall = pg.look === 'hall', objs = spec.objects;
  const spaces = spec.spaces, least = fewest ?? (spaces.length || pg.unit ? 1 : 2);
  if (objs.length < least || objs.length + spaces.length > PLACES) return fail(`objects lists ${objs.length}${spaces.length ? ` and spaces ${spaces.length}` : ''}, the ${pg.look} look holds ${least} to ${PLACES} things`);
  readKinds(pg, spec, fail, kinds);
  if (floor && pg.spaces) fail('spaces belongs to the bench and the rooms, the floor compares heights');
  if (floor && pg.string) fail('string belongs to the bench and the rooms, the floor compares heights');
  for (const [k, sp] of (floor ? [] : spaces).entries()) {
    const at = `spaces[${k}]`;
    const kinds = SPACE_KINDS[pg.look];
    if (!kinds.includes(sp.kind)) fail(`${at}.kind is "${sp.kind}", the ${pg.look} look draws ${list(kinds)}`);
    if (hall && (sp.length % UNITS.tile || sp.length > 10 * UNITS.tile)) fail(`${at}.length is ${sp.length}, the hall is a whole number of tiles of ${UNITS.tile} cm, at most 10`);
    if (sp.place == null) fail(`${at} takes a place, write place: 1 to ${objs.length + spaces.length}`);
    if (!hall && (sp.length < 3 || sp.at < 0 || sp.at + sp.length > BENCH)) fail(`${at} reaches from ${sp.at} to ${sp.at + sp.length} cm, a space on the bench lies from 0 to ${BENCH} cm and is 3 cm wide or more`);
  }
  if (floor) {
    if (!pg.boxes) fail(`boxes is missing, write the height of the box under each place, 0 for none, such as [0, 0, 20]`);
    else if (pg.boxes.length < objs.length || pg.boxes.length > PLACES) fail(`boxes lists ${pg.boxes.length} places for ${objs.length} objects, write one height for each place, from ${objs.length} to ${PLACES} places`);
    else if (pg.boxes.some(b => b < 0 || b > BOX)) fail(`boxes is ${JSON.stringify(pg.boxes)}, a box is from 0 to ${BOX} cm high`);
    for (const f of ['at', 'fixed', 'bent']) if (pg.objects.some(o => o[f] !== undefined)) fail(`${f} belongs to the bench, the things on the floor stand in places`);
    if (objs.some(o => o.place == null)) fail('every object on the floor takes a place, write place: 1 to the number of boxes');
  } else if (pg.boxes) fail('boxes belongs to the floor, write look: floor');
  const n = placesOf(spec);
  for (const [k, sp] of (floor ? [] : spaces).entries()) if (sp.place != null && (sp.place < 1 || sp.place > n || spaces.findIndex(x => x.place === sp.place) !== k)) fail(`spaces[${k}].place is ${sp.place}, give each space its own place from 1 to ${n}`);
  for (const [k, o] of objs.entries()) {
    const at = `objects[${k}]`;
    if (o.place != null && (o.place < 1 || o.place > n)) fail(`${at}.place is ${o.place}, this page has places 1 to ${n}`);
    if (o.place != null && objs.findIndex(p => p.place === o.place) !== k) fail(`${at}.place is ${o.place}, which an object before it takes, give each object its own place`);
    const sp = floor ? -1 : spaces.findIndex(x => x.place === o.place);
    if (sp >= 0 && pg.objects[k].at !== undefined && o.at !== spaces[sp].at) fail(`${at} lies in the space of place ${o.place}, which lays its start end at the start post, leave at out`);
    if (sp >= 0) o.at = spaces[sp].at;
    if (hall && (o.length % UNITS.tile || o.at % UNITS.tile || o.length > 10 * UNITS.tile)) fail(`${at} is ${o.length} cm long at ${o.at} cm, a rug and its place in the hall are whole tiles of ${UNITS.tile} cm, at most 10`);
    if (!floor && !hall && o.at + o.length > BENCH) fail(`${at} reaches ${o.at + o.length} cm from the start line, the bench reaches ${BENCH} cm`);
    if (o.at < 0) fail(`${at}.at is ${o.at}, write a distance from the start line from 0`);
    if (o.fixed && o.place == null) fail(`${at} is fixed, give it a place`);
    if (o.bent && (!BENDS.includes(o.kind) || o.fixed)) fail(`${at} is bent, which a ribbon or a snake takes, and not a fixed one`);
  }
  const words = wordsOf(pg.words ? pg : { look: pg.look });
  if (floor && words !== 'tall') fail(`words is ${words}, the floor compares heights, write words: tall or leave it out`);
  if (!floor && words === 'tall') fail('words: tall belongs to the floor, write look: floor');
  if (words === 'wide' && objs.some(o => !ACROSS.includes(o.kind))) fail(`words: wide compares widths, which the ${list(ACROSS)} take`);
  if (pg.reading && objs.length !== 2 && !pg.string && !spaces.length) fail(`reading compares two objects, a string and a thing, or an object and a space, and this page has ${objs.length} objects and neither`);
  if (pg.order && (objs.length < 3 || new Set(objs.map(o => o.length)).size !== objs.length)) fail('order puts 3 to 6 objects of different lengths in order, give each object its own length');
}

// The rooms hold a fixed sofa and a doorway.
function readRooms(pg, spec, fail) {
  const objs = spec.objects;
  if (objs.length < 1 || objs.length > 2) fail(`objects lists ${objs.length}, the rooms hold 1 or 2 objects`);
  if (spec.spaces.length < 1 || spec.spaces.length > 2) fail(`spaces lists ${spec.spaces.length}, the rooms hold 1 or 2 spaces, such as { kind: doorway, length: 90 }`);
  readKinds(pg, spec, fail);
  for (const [n, sp] of spec.spaces.entries()) {
    if (!SPACE_KINDS.rooms.includes(sp.kind)) fail(`spaces[${n}].kind is "${sp.kind}", the rooms draw ${list(SPACE_KINDS.rooms)}`);
    if (sp.length < 50 || sp.length > 150) fail(`spaces[${n}].length is ${sp.length}, a doorway is from 50 to 150 cm wide`);
  }
  for (const [n, o] of (pg.objects ?? []).entries()) for (const f of ['place', 'at', 'bent']) if (o[f] !== undefined) fail(`objects[${n}].${f} belongs to the bench, the rooms lay out their things themselves`);
  for (const [n, o] of spec.objects.entries()) if (o.across !== undefined && o.across <= o.length) fail(`objects[${n}].across is ${o.across}, the sofa's length from arm to arm is longer than from front to back, ${o.length}`);
  for (const f of ['boxes', 'order']) if (pg[f] !== undefined) fail(`${f} belongs to the bench and the floor, leave it out of the rooms`);
  if (pg.reading && !pg.string) fail('reading in the rooms compares the string with the thing it lies on, write string: true');
  for (const [n, sp] of (pg.spaces ?? []).entries()) for (const f of ['place', 'at']) if (sp[f] !== undefined) fail(`spaces[${n}].${f} belongs to the bench, the rooms lay out their things themselves`);
  if (pg.words && pg.words !== 'long') fail(`words is ${pg.words}, the rooms take the default`);
}

// The units, the ruler and the ribbon that stretches.
export function readUnits(pg, spec, fail) {
  const bench = pg.look === 'bench', objs = spec.objects, unit = unitOf(spec), seg = segmentOf(spec);
  if (pg.look === 'hall') for (const f of ['unit', 'lay', 'string']) if (pg[f] !== undefined && pg[f] !== false) fail(`${f} belongs to the bench, the hall's unit is its tiles`);
  if (unit && !bench) return fail('unit belongs to the bench, write look: bench or leave it out');
  if (unit && (pg.string || spec.spaces.length)) fail('unit takes the bench without string and spaces, leave them out');
  for (const f of ['lay', 'clear']) if (pg[f] && !unit) fail(`${f} takes a unit, write unit: clip or unit: pencil`);
  if (seg && objs.length !== 1) fail('the unit segment takes one object, so both rows lie along it');
  for (const [k, o] of objs.entries()) {
    const at = `objects[${k}]`, units = seg ?? (unit ? [unit] : []);
    for (const u of units) if (o.length % UNITS[u] && !o.stretch) fail(`${at}.length is ${o.length}, which is no whole number of ${u}s of ${UNITS[u]} cm`);
    for (const u of units) if (CAP[u] && o.length > CAP[u]) fail(`${at}.length is ${o.length}, an object with ${u}s reaches at most ${CAP[u]} cm, so a ${u} stays wide enough to touch on a phone`);
    if (o.laid) {
      if (!unit) fail(`${at}.laid takes a unit, write unit: clip`);
      if (o.place == null) fail(`${at}.laid takes an object in a place`);
      // Someone else's hand spans may lie above the board while the reader lays the other person's.
      const may = [...(seg ?? [unit]), ...(unit === 'clip' ? ['large-clip'] : []), ...(unit === 'hand-span-b' ? ['hand-span-a'] : [])];
      for (const l of o.laid) if (typeof l === 'object' && !may.includes(l.unit)) fail(`${at}.laid has a ${l.unit}, and this page lays ${list(may)}`);
      for (const l of o.laid.map(l => typeof l === 'number' ? { at: l, unit: unit ?? 'clip' } : l)) if (l.at < 0 || l.at + UNITS[l.unit] > o.length) fail(`${at}.laid has a ${l.unit} at ${l.at}, which reaches past the object, lay each unit on it from 0 to ${o.length} cm`);
    }
    if (o.stretch && (o.kind !== 'ribbon' || o.fixed || o.bent || objs.filter(x => x.stretch).length > 1)) fail(`${at} stretches, which one ribbon on a page takes, not fixed and not bent`);
  }
  if (pg.ruler && (!bench || !objs.some(o => o.place === 1))) fail('ruler takes the bench and an object in place 1');
}

// A challenge page names its goal alone with its ranges, since the goal draws the objects.
function readChallenge(pg, spec, at, ctx) {
  const c = pg.challenge, goal = challenge(c, GOALS, { scene: 'line-up', at, ctx });
  if (!goal) return;
  for (const f of ['objects', 'spaces', 'boxes', 'order', 'words']) if (pg[f] !== undefined) ctx.fail(at, `${f} is set by challenge.goal ${c.goal}, leave it out`);
  for (const f of ['string', 'unit', 'lay', 'clear', 'ruler']) if (pg[f]) ctx.fail(at, `${f} is set by challenge.goal ${c.goal}, leave it out`);
  if (pg.reading) ctx.fail(at, `reading gives the answer of challenge.goal ${c.goal} away, leave it out`);
  if (pg.look !== 'bench') ctx.fail(at, `challenge.goal ${c.goal} works on the bench, leave look out`);
  const problem = goal.problem(c);
  if (problem) return ctx.fail(at, `challenge.${problem}`);
  drawn(goal, c, spec, { at, ctx, starts: (sp, t) => ({ ...opening({ ...sp, ...goal.page(t) }), checked: false }) });
}

// The reading shows its sentence, or a dash while the two objects are not lined up.
export function start(spec, lang, id) {
  if (!measuresOf(spec).includes(id)) return null;
  if (id === 'reading') return readingWords(spec, opening(spec), (key, vars) => string(lang, `measure_${key}`, vars), lang) ?? DASH;
  const n = counted(spec, opening(spec), id);
  if (n === null) return DASH;
  return id === 'length' ? cmWords(spec, n, numbers(lang).int, (key, vars) => string(lang, `measure_${key}`, vars), lang) : numbers(lang).int(n);
}

export default { read, start };
