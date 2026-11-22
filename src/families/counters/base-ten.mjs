// The Node half of the base ten scene: rods of ten and single cubes, with or without the place value chart, or the
// pencils of a jar, the florist's roses and the stationery shop. It checks a page's fields and says what each link
// shows when the page opens.
import { schema } from '@openbooknetwork/kitap';
import { LOOKS, RODS, LOOSE, COLUMN, MOST, TAG, opening, counts, measuresOf, textOf } from './base-ten-model.js';
import { numbers, named } from '../../kit/format.js';
import { BASE_TEN_GOALS } from './base-ten-goals.js';
import { list, value, string, challenge, drawn } from '../../node.mjs';

const { z, check } = schema;
const Int = z.number().int();
const Range = z.tuple([Int, Int]);
const Stepper = z.object({ stepper: Range, start: Int.optional() }).strict();
const Fields = z.object({
  look: z.enum(LOOKS).default('blocks'), // Base ten blocks, or a world page.
  chart: z.boolean().default(true), // The place value chart, or the blocks set out without it.
  tens: z.union([Int, Stepper]).optional(), // The rods as the page opens, or on the stepper "Tens".
  ones: z.union([Int, Stepper]).optional(), // The cubes as the page opens, or on the stepper "Ones".
  // A rod and a cube to take, by a drag or a tap, or on the shop a shelf of so many packs and pencils.
  supply: z.union([z.literal(true), z.object({ tens: Int, ones: Int }).strict()]).optional(),
  bundle: z.boolean().default(false), // A button bundles ten cubes into a rod.
  tap: z.enum(['tag', 'break']).optional(), // A tap gives a piece the next number, or breaks the last rod into cubes.
  mix: z.boolean().default(false), // A button sets the rods among the cubes and takes the numbers off.
  swap: z.boolean().default(false), // A button trades the number of rods and the number of cubes.
  number: z.boolean().default(false), // The number the blocks show, in digits above them.
  name: z.boolean().default(false), // The number name of the number, under it or above the blocks.
  digits: z.boolean().optional(), // The count of each column under it, true by default with the chart.
  values: z.union([z.literal(true), z.literal('cards')]).optional(), // The value of each column, or two value cards.
  // The written line: the value of the tens plus the value of the ones, or with a second number the first plus the
  // second, and with ten the two steps of making ten under it.
  // places writes the line of the tens and the line of the ones under it.
  written: z.union([z.literal(true), z.literal('ten'), z.literal('places')]).optional(),
  // A second number whose blocks join the first number's, as a number, on a stepper, or as its tens and its ones,
  // each a number or a stepper. On a take page, the number taken away as the page opens.
  second: z.union([Int, Stepper, z.object({ tens: z.union([Int, Stepper]), ones: z.union([Int, Stepper]) }).strict()]).optional(),
  take: z.boolean().default(false), // The reader takes pieces off the chart, and each leaves its outline.
  days: z.tuple([Int.min(1), Int.min(1)]).optional(), // On the album, the stickers used on each of two days.
  waiting: Int.min(1).max(MOST).optional(), // The second number's blocks, waiting beside the chart to join.
  list: z.boolean().default(false), // A list logs each way the blocks have shown the number.
  order: Int.min(1).max(MOST).optional(), // On the shop, the pencils a customer's order asks for.
  readout: z.array(z.string()).default([]),
  // A challenge names a goal of base-ten-goals.js and the ranges it draws its targets from.
  challenge: z.object({ goal: z.string(), number: Range.optional(), ones: Range.optional(), order: Range.optional(), short: Range.optional(),
    start: Range.optional(), add: Range.optional(), first: Range.optional(), second: Range.optional() }).strict().optional(),
}).strict();
// The fields a page sets as it is written, with their defaults, which a challenge page leaves to its goal.
const DEFAULTS = { look: 'blocks', chart: true, bundle: false, mix: false, swap: false, number: false, name: false, list: false, take: false };

function read(fields, { at }, ctx) {
  const pg = check(Fields, fields, at), fail = words => ctx.fail(at, words);
  if (pg.challenge) return readChallenge(pg, at, ctx);
  // second as { tens, ones } is two steppers, Tens added and Ones added, whose value is tens × 10 + ones.
  const parts = pg.second != null && typeof pg.second === 'object' && 'tens' in pg.second ? { tens: value(pg.second.tens), ones: value(pg.second.ones) } : null;
  const second = parts ? { n: parts.tens.n * 10 + parts.ones.n, ctl: null } : value(pg.second);
  const tens = value(pg.tens), ones = value(pg.ones), shelf = typeof pg.supply === 'object' ? pg.supply : null;
  const spec = { ...pg, scene: 'base-ten', tens: tens.n ?? 0, tensCtl: tens.ctl, ones: ones.n ?? 0, onesCtl: ones.ctl, supply: !!pg.supply, shelf,
    digits: pg.digits ?? (pg.chart && pg.look !== 'scoreboard'), secondN: pg.take ? null : second.n, secondCtl: second.ctl, secondTensCtl: parts?.tens.ctl ?? null, secondOnesCtl: parts?.ones.ctl ?? null,
    taken: pg.take ? second.n ?? 0 : 0 };
  if (parts) for (const [v, name, top] of [[parts.tens, 'second.tens', RODS], [parts.ones, 'second.ones', 9]]) {
    const [a, b] = v.ctl ? [v.ctl.lo, v.ctl.hi] : [v.n, v.n];
    if (v.ctl && (a > b || v.n < a || v.n > b)) fail(`${name} has the range [${a}, ${b}] and starts at ${v.n}, write [low, high] and a start between them`);
    if (a < 0 || b > top) fail(`${name} reaches ${b}, write a number from 0 to ${top}`);
  }
  const stepped = !!(tens.ctl || ones.ctl), cubes = pg.chart ? COLUMN : LOOSE, hi = { tens: tens.ctl?.hi ?? spec.tens, ones: ones.ctl?.hi ?? spec.ones };

  for (const [v, name, top] of [[tens, 'tens', RODS], [ones, 'ones', cubes]]) {
    if (v.ctl && (v.ctl.lo > v.ctl.hi || v.n < v.ctl.lo || v.n > v.ctl.hi)) fail(`${name} has the range [${v.ctl.lo}, ${v.ctl.hi}] and starts at ${v.n}, write [low, high] and a start between them`);
    const [a, b] = v.ctl ? [v.ctl.lo, v.ctl.hi] : [v.n ?? 0, v.n ?? 0];
    if (a < 0 || b > top) fail(`${name} reaches ${v.ctl ? `[${a}, ${b}]` : b}, write a number of ${name === 'tens' ? 'rods' : 'cubes'} from 0 to ${top}${name === 'ones' && pg.chart ? ', the ones column holds 29' : ''}`);
  }
  // A second number joins the first: its blocks follow its stepper, or wait beside the chart.
  if (second.ctl && (second.ctl.lo > second.ctl.hi || second.n < second.ctl.lo || second.n > second.ctl.hi)) fail(`second has the range [${second.ctl.lo}, ${second.ctl.hi}] and starts at ${second.n}, write [low, high] and a start between them`);
  const add = pg.take ? 0 : parts ? (parts.tens.ctl?.hi ?? parts.tens.n) * 10 + (parts.ones.ctl?.hi ?? parts.ones.n) : second.ctl?.hi ?? second.n ?? pg.waiting ?? 0;
  const stepsSecond = !!(second.ctl || parts?.tens.ctl || parts?.ones.ctl);
  if (pg.take) {
    if (!pg.chart) fail('take takes pieces off the place value chart, leave chart out');
    if (pg.waiting || pg.supply) fail('take leaves out waiting and supply, the reader takes pieces off the chart');
    if (stepsSecond) fail('second on a take page is the number taken as the page opens, write it as a number');
    if (stepped) fail('the steppers of tens and ones would change the blocks a take page takes, write tens and ones as numbers');
    const t = second.n ?? 0;
    if (Math.floor(t / 10) > spec.tens || t % 10 > spec.ones) fail(`second takes ${t} away, write a number whose tens and ones the columns hold without a break`);
    for (const f of ['swap', 'mix', 'list']) if (pg[f]) fail(`${f} leaves out take, leave it out`);
    if (pg.values) fail('values leaves out take, leave it out');
    if (pg.tap === 'tag') fail('tap: tag leaves out take, leave it out');
  }
  if (!pg.take && (pg.second != null || pg.waiting)) {
    if (!pg.chart) fail('a second number joins the first on the place value chart, leave chart out');
    if (pg.second != null && pg.waiting) fail('waiting is the second number, leave second out of a page with waiting');
    if (stepped && (pg.waiting || pg.supply || pg.bundle)) fail('the steppers of tens and ones would change the blocks the second number joins, write tens and ones as numbers on a page with waiting, supply or bundle');
    for (const f of ['swap', 'mix', 'list']) if (pg[f]) fail(`${f} leaves out a second number, leave it out`);
    if (pg.values) fail('values leaves out a second number, leave it out');
    if (pg.tap) fail(`tap: ${pg.tap} leaves out a second number, leave it out`);
    if (pg.supply && (stepsSecond || second.n !== 0)) fail('supply builds the second number from 0, write second: 0');
    if (stepsSecond && pg.bundle) fail('bundle would change the blocks under the stepper of second, leave it out');
    if (pg.waiting && (spec.ones > 9 || pg.waiting % 10 + spec.ones > 18 || hi.tens + Math.floor(pg.waiting / 10) > RODS)) fail('waiting joins its rods and cubes to the first number\'s, keep each number\'s ones at 9 or less and the rods at 9');
    if (Math.floor(add / 10) + spec.tens > RODS || add % 10 + spec.ones > COLUMN) fail(`the second number reaches ${add}, and the columns hold ${RODS} rods and ${COLUMN} cubes`);
  }
  if (pg.written === 'ten' && !(add >= 1 && add <= 9)) fail('written: ten writes the two steps of adding ones, write second or waiting from 1 to 9');
  if (pg.written === 'places' && pg.second == null && !pg.waiting && !pg.take) fail('written: places writes the line of each place of two numbers, write second, waiting or take');
  if (pg.look === 'bakery' && !pg.waiting) fail('the bakery bakes a batch that waits beside the counter, write waiting');
  if (pg.look === 'album' && (!pg.take || pg.tap !== 'break' || !pg.days)) fail('the album takes stickers away over two days, write take: true, tap: break and days: [first, second]');
  if (pg.look === 'album' && (pg.second != null || pg.bundle)) fail('the album leaves out second and bundle, the days say what is taken');
  if (pg.days && pg.look !== 'album') fail('days are the two days of the sticker album, write look: album');
  if (pg.days && pg.days[0] + pg.days[1] > hi.tens * 10 + hi.ones) fail(`the two days use ${pg.days[0] + pg.days[1]} stickers, more than the album's ${hi.tens * 10 + hi.ones}`);
  if (pg.look === 'scoreboard') {
    if (!pg.waiting) fail('the scoreboard adds the second half, which waits beside the chart, write waiting');
    if (pg.number || pg.digits) fail('the scoreboard\'s Game box writes the points, leave number and digits out');
  }
  const most = hi.tens * 10 + hi.ones + add;
  if (most > MOST) fail(`the blocks reach ${most}, keep tens × 10 + ones at ${MOST} or less`);
  if (!most && !spec.supply) fail('the blocks hold nothing, write tens or ones, or supply: true');

  // The looks.
  if (pg.look === 'jar') {
    if (pg.chart) fail('the jar look lays its pencils out without the chart, write chart: false');
    if (!pg.bundle) fail('the jar look ties the pencils in bundles, write bundle: true');
    for (const f of ['supply', 'tap']) if (pg[f]) fail(`${f} belongs to the blocks look, the jar's pencils are tied with the button`);
    if (pg.mix) fail('mix belongs to the blocks look, leave it out of the jar');
    if (stepped) fail('the jar look takes tens and ones as numbers, the reader ties the pencils with the button');
  }
  if (['florist', 'shop', 'bakery', 'scoreboard', 'album'].includes(pg.look) && !pg.chart) fail(`the ${pg.look} look is a place value chart, leave chart out`);
  if (pg.look === 'shop' && !shelf) fail('the shop sells from its shelf, write supply: { tens, ones } with the packs and pencils on it');
  if (shelf) {
    if (pg.look !== 'shop') fail('supply as { tens, ones } is the shelf of the shop, write look: shop or supply: true');
    if (shelf.tens < 0 || shelf.tens > RODS || shelf.ones < 0 || shelf.ones > COLUMN) fail(`the shelf holds ${shelf.tens} packs and ${shelf.ones} pencils, write packs from 0 to ${RODS} and pencils from 0 to ${COLUMN}`);
  }
  if (pg.order != null && pg.look !== 'shop') fail('order is the slip of a customer at the shop, write look: shop');

  // What takes the chart and what takes the blocks without it.
  if (!pg.chart) for (const f of ['values', 'swap', 'list']) if (pg[f]) fail(`${f} belongs to the place value chart, leave chart out`);
  if (!pg.chart && pg.digits) fail('digits counts the columns of the place value chart, leave chart out');
  if (pg.chart && pg.mix) fail('mix sets the blocks out anywhere, write chart: false');
  if (pg.chart && pg.tap === 'tag') fail('tap: tag counts the pieces one by one without the chart, write chart: false');
  if (!pg.chart && pg.tap === 'break') fail('tap: break breaks the last rod of the tens column, leave chart out');

  if (stepped) for (const f of ['supply', 'bundle', 'tap', 'swap']) if (pg[f]) fail(`${f} would change the blocks under a stepper, leave it out of a page with a stepper`);
  if (pg.tap === 'tag') {
    if (spec.tens > TAG || spec.ones > TAG) fail(`tap: tag takes at most ${TAG} rods and ${TAG} cubes, so each keeps a touch area of its own`);
    for (const f of ['supply', 'bundle']) if (pg[f]) fail(`${f} changes the pieces a tag page counts, leave it out`);
  }
  if (pg.mix) {
    if (!spec.tens || !spec.ones) fail('mix sets the rods among the cubes, write tens and ones from 1 up');
    for (const f of ['supply', 'bundle']) if (pg[f]) fail(`${f} changes the blocks a mix sets out, leave it out of a page with mix`);
  }
  if (pg.swap) {
    if (hi.tens > 9 || hi.ones > 9) fail('swap trades the tens digit and the ones digit, keep tens and ones at 9 or less');
    for (const f of ['supply', 'bundle', 'tap']) if (pg[f]) fail(`${f} would let a column pass 9, leave it out of a page with swap`);
  }
  if (pg.values === 'cards') {
    if (hi.ones > 9) fail('values: cards writes a card for each digit, keep ones at 9 or less');
    for (const f of ['supply', 'bundle', 'tap', 'swap']) if (pg[f]) fail(`${f} would let a column pass 9, leave it out of a page with values: cards`);
  }
  if (pg.list) {
    if (pg.tap !== 'break' || !pg.bundle) fail('list logs the ways a number is shown by breaking and bundling, write tap: break and bundle: true');
    for (const f of ['supply', 'swap', 'written']) if (pg[f]) fail(`${f} leaves the list, leave it out of a page with list`);
    if (pg.values === 'cards') fail('values: cards leaves the list, leave it out of a page with list');
  }
  if (pg.bundle && !spec.supply && !stepped && !pg.waiting && pg.tap !== 'break' && spec.ones < 10) fail(`bundle needs 10 cubes, and the page opens with ${spec.ones}, write ones: 10 or more`);

  const ids = measuresOf(spec);
  for (const id of pg.readout) if (!ids.includes(id)) fail(`readout names "${id}", this page reads out ${list(ids)}`);
  return { data: spec, has: id => ids.includes(id), offers: `one of ${list(ids)}` };
}

// A challenge page names its goal, which sets the blocks, the supply, the buttons and what shows. Every target it can
// draw must be open as the page starts and in reach of the page's controls.
function readChallenge(pg, at, ctx) {
  const c = pg.challenge, spec = { ...pg, scene: 'base-ten', tens: 0, ones: 0, digits: true, supply: false, shelf: null };
  const none = { data: spec, has: () => false, offers: 'nothing, a challenge page draws its numbers as it opens' };
  const goal = challenge(c, BASE_TEN_GOALS, { scene: 'base-ten', at, ctx });
  if (!goal) return none;
  for (const [f, v] of Object.entries(pg)) if (!['challenge', 'look', 'readout'].includes(f) && v !== undefined && v !== DEFAULTS[f]) ctx.fail(at, `${f} is set by challenge.goal ${c.goal}, leave it out`);
  if (pg.readout.length) ctx.fail(at, 'readout would give the challenge\'s answer away, leave it out');
  if (!goal.looks.includes(pg.look)) { ctx.fail(at, `challenge.goal ${c.goal} works on the ${list(goal.looks)} look, write look: ${goal.looks[0]}`); return none; }
  const problem = goal.problem(c);
  if (problem) { ctx.fail(at, `challenge.${problem}`); return none; }
  drawn(goal, c, spec, { at, ctx, starts: (sp, t) => ({ checked: false, ...goal.start(t) }) });
  return none;
}

// A link shows a count or its words as the page opens. A language without the family's string reads the English one.
function start(spec, lang, id) {
  if (!measuresOf(spec).includes(id)) return null;
  const S = (key, vars) => string(lang, `counters_${key}`, vars) ?? string('en', `counters_${key}`, vars);
  const K = (key, vars) => string(lang, `hesap_${key}`, vars) ?? string('en', `hesap_${key}`, vars);
  return textOf(id, counts(spec, opening(spec)), { int: numbers(lang).int, name: named(lang).name, S, K });
}

export default { read, start };
