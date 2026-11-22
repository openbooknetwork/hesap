// The Node half of the square scene: it checks a page's fields and says what each link shows as the page opens.
import { schema } from '@openbooknetwork/kitap';
import { TOP, FILLS, opening, countOf, counts, measuresOf, readoutsOf } from './square-model.js';
import { numbers } from '../../kit/format.js';
import { DASH } from '../../kit/written.js';
import { list, value } from '../../node.mjs';

const { z, check } = schema;
const Int = z.number().int();
const Fields = z.object({
  // The size of a jump: a number, a stepper or a segment.
  jump: z.union([Int.min(1), z.object({ stepper: z.tuple([Int, Int]), start: Int.optional() }).strict(), z.object({ segment: z.array(Int.min(1)).min(2), start: Int.optional() }).strict()]).optional(),
  // The start of the jumps, from 0 on the tile to 100, or a "Start" stepper that moves it one number at a time.
  start: z.union([Int, z.object({ stepper: z.tuple([Int, Int]), start: Int.optional() }).strict()]).optional(),
  mixed: z.boolean().default(false), // A change of the size keeps the jumps made.
  count: z.boolean().default(false), // The cells the jumps land on light, and the count line lists their numbers.
  fill: z.array(Int).optional(), // A button for each count from 0 that lights its cells at once.
  lit: z.array(Int).optional(), // The counts of fill lit as the page opens.
  readout: z.array(z.string()).default([]),
}).strict();
const or = vs => vs.length > 1 ? `${vs.slice(0, -1).join(', ')} or ${vs.at(-1)}` : `${vs[0]}`;

export function read(fields, at, ctx) {
  const pg0 = check(Fields, fields, at), fail = words => ctx.fail(at, words), size = value(pg0.jump), first = value(pg0.start);
  const pg = { ...pg0, start: first.n ?? undefined }, spec = { ...pg, scene: 'square', size: size.n, sizeCtl: size.ctl, startCtl: first.ctl };
  if (first.ctl && (first.ctl.lo < 0 || first.ctl.hi > TOP || first.ctl.lo >= first.ctl.hi || first.n < first.ctl.lo || first.n > first.ctl.hi)) fail(`start.stepper is [${first.ctl.lo}, ${first.ctl.hi}] with start ${first.n}, write [low, high] from 0 to ${TOP} with low under high and a start between them`);
  const done = () => { const ids = measuresOf(spec); return { data: spec, has: id => ids.includes(id), offers: ids.length ? `one of ${list(ids)}` : 'nothing, a square alone shows its rows and columns' }; };
  if (pg.jump !== undefined) {
    const c = size.ctl, sizes = c?.items ?? (c ? [c.lo, c.hi] : [size.n]);
    if (pg.start === undefined) fail('jump counts from a start, write start, such as start: 0');
    else if (pg.start < 0 || pg.start > TOP) fail(`start is ${pg.start}, write a number from 0 on the tile to ${TOP}`);
    if (c?.kind === 'segment' && sizes.some((v, i) => i && v <= sizes[i - 1])) fail(`jump.segment is [${sizes}], write different sizes from the least to the greatest, such as [1, 10]`);
    else if (c?.kind === 'segment' && !sizes.includes(size.n)) fail(`jump.start is ${size.n}, write one of the sizes ${list(sizes.map(String))}`);
    else if (c && c.kind !== 'segment' && (c.lo < 1 || c.lo >= c.hi || size.n < c.lo || size.n > c.hi)) fail(`jump.stepper is [${c.lo}, ${c.hi}] with start ${size.n}, write [low, high] from 1 with low under high and a start between them`);
    else if (pg.start >= 0 && pg.start <= TOP) for (const v of sizes) if (pg.start - v < 0 && pg.start + v > TOP) fail(`jump has ${v}, and a jump of ${v} either way from the start ${pg.start} leaves the square, write a smaller size or another start`);
    if (pg.mixed && !c) fail('mixed keeps jumps of two sizes in one count, write jump as a segment or a stepper, such as jump: { segment: [1, 10] }');
  } else {
    for (const f of ['start', 'mixed', 'count']) if (fields[f] !== undefined && fields[f] !== false) fail(`${f} goes with the jumps, write jump as well, such as jump: 10`);
  }
  if (pg.fill !== undefined) {
    if (pg.jump !== undefined) fail('fill lights whole counts and takes no jumps, leave jump, start, mixed and count out');
    if (!pg.fill.length || pg.fill.some(n => !FILLS.includes(n)) || new Set(pg.fill).size !== pg.fill.length) fail(`fill is [${pg.fill}], write a list of different counts from ${or(FILLS)}, such as [2, 5, 10]`);
  }
  if (pg.lit !== undefined) {
    if (pg.fill === undefined) fail('lit names counts of fill, write fill as well');
    else for (const n of pg.lit) if (!pg.fill.includes(n)) fail(`lit has ${n}, write counts that fill lists, ${list(pg.fill.map(String))}`);
  }
  const outs = readoutsOf(spec);
  for (const id of pg.readout) if (!outs.includes(id)) fail(`readout names "${id}", this page reads out ${list(outs) || 'nothing'}`);
  return done();
}

export function start(spec, lang, id) {
  if (!measuresOf(spec).includes(id)) return null;
  const s = opening(spec), int = numbers(lang).int;
  if (id === 'count') { const c = countOf(s); return c.length ? c.map(int).join(', ') : DASH; }
  const v = counts(spec, s)[id];
  return v === null || v === undefined ? DASH : int(v);
}
