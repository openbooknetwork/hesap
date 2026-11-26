// What a page of the cut scene holds and what it reads out. A whole is a square, a rectangle, a circle or a triangle,
// and each cut is a straight line across it, set by its angle and by how far it lies from the whole's middle. The
// parts are the pieces the cuts leave. The build and the browser both use this file, so a page's text and its live
// values agree.
import { frac } from './fraction.js';
import { nameKey } from '../../kit/fraction.js';

export const SHAPES = ['square', 'rectangle', 'circle', 'triangle'];
export const LOOKS = ['shapes', 'sandwich', 'garden'];
export const MOVES = ['fixed', 'slide', 'turn', 'free'];
// A cut lies at most this many eighths of the whole's longest side from its middle, and a step of a turn is 15°.
export const FAR = 5, STEP = 15;
// Parts are equal when every part's area lies within this share of every other's.
export const EVEN = 0.01;
// The circle is taken as a polygon of this many sides, so one rule cuts every shape.
const ROUND = 192;
// A piece smaller than this share of its whole is a cut along an edge, and no part.
const CRUMB = 1e-6;

const rad = deg => deg * Math.PI / 180;
// sizeOf gives the width and the height of a whole, in units. A square, a circle and a triangle take one number, a
// rectangle two.
export function sizeOf(whole) {
  const s = whole.size ?? (whole.shape === 'rectangle' ? [8, 4] : 6);
  if (Array.isArray(s)) return { w: s[0], h: s[1] };
  return whole.shape === 'rectangle' ? { w: s, h: s / 2 } : { w: s, h: s };
}
// The longest side counts the eighths a cut moves by: the width across, for a circle.
export const longest = whole => { const { w, h } = sizeOf(whole); return Math.max(w, h); };
export const eighth = whole => longest(whole) / 8;
// outlineOf gives the corners of a whole round its middle, y down. A triangle's middle is the point where its three
// lines from a corner to the middle of the opposite side meet, a third of its height above its base.
export function outlineOf(whole) {
  const { w, h } = sizeOf(whole);
  if (whole.shape === 'circle') return Array.from({ length: ROUND }, (_, i) => ({ x: w / 2 * Math.cos(2 * Math.PI * i / ROUND), y: w / 2 * Math.sin(2 * Math.PI * i / ROUND) }));
  if (whole.shape === 'triangle') return [{ x: -w / 2, y: h / 3 }, { x: 0, y: -2 * h / 3 }, { x: w / 2, y: h / 3 }];
  return [{ x: -w / 2, y: -h / 2 }, { x: w / 2, y: -h / 2 }, { x: w / 2, y: h / 2 }, { x: -w / 2, y: h / 2 }];
}
// The box round a whole, from its middle: a triangle's box sits higher than its middle.
export function boxOf(whole) {
  const { w, h } = sizeOf(whole);
  return whole.shape === 'triangle' ? { x0: -w / 2, x1: w / 2, y0: -2 * h / 3, y1: h / 3 } : { x0: -w / 2, x1: w / 2, y0: -h / 2, y1: h / 2 };
}
// grassOf gives the box of the grass round a garden bed, far enough past the bed that a fence off the bed lies on the
// grass with room to spare.
export function grassOf(whole) {
  const { w, h } = sizeOf(whole), e = PAST + 0.6;
  return { x0: -w / 2 - e, x1: w / 2 + e, y0: -h / 2 - e, y1: h / 2 + e };
}
const hasCorners = whole => whole.shape === 'square' || whole.shape === 'rectangle';
// cornerAngle gives the angle of the cut from the top left corner to the bottom right one (corners-1), or from the top
// right corner to the bottom left one (corners-2).
export function cornerAngle(whole, which) {
  const { w, h } = sizeOf(whole), a = Math.atan2(w, h) * 180 / Math.PI;
  return which === 'corners-1' ? 180 - a : a;
}
// angleOf gives a cut's angle in degrees, clockwise from up and down.
export const angleOf = (whole, angle) => typeof angle === 'string' ? cornerAngle(whole, angle) : angle ?? 0;

// A line is { n, c }: the points p with p · n = c, where n points to the right of a cut up and down, and down for a
// cut across. lineOf gives the line of a cut whose angle is in degrees and whose at counts eighths.
export const normal = deg => ({ x: Math.cos(rad(deg)), y: Math.sin(rad(deg)) });
export const lineOf = (whole, cut) => ({ n: normal(angleOf(whole, cut.angle)), c: (cut.at ?? 0) * eighth(whole) });
const side = (p, l) => p.x * l.n.x + p.y * l.n.y - l.c;

// clip keeps the side of a convex polygon where p · n − c has the sign way.
function clip(poly, l, way) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], sa = side(a, l) * way, sb = side(b, l) * way;
    if (sa >= 0) out.push(a);
    if ((sa >= 0) !== (sb >= 0)) { const t = sa / (sa - sb); out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); }
  }
  return out;
}
export function areaOf(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a.x * b.y - b.x * a.y; }
  return Math.abs(s) / 2;
}
export function centreOf(poly) {
  let s = 0, x = 0, y = 0;
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], k = a.x * b.y - b.x * a.y; s += k; x += (a.x + b.x) * k; y += (a.y + b.y) * k; }
  return s ? { x: x / (3 * s), y: y / (3 * s) } : poly[0];
}
// inside says whether a point lies in a convex polygon.
export function inside(poly, p) {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], k = Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
    if (k && sign && k !== sign) return false;
    if (k) sign = k;
  }
  return true;
}

// cutWith cuts a whole's outline with lines in turn and gives the parts, each part left of a cut before the part
// right of it. A line that misses a part, or runs along its edge, leaves it whole.
export function cutWith(whole, lines) {
  const all = areaOf(outlineOf(whole));
  let parts = [outlineOf(whole)];
  for (const l of lines) parts = parts.flatMap(p => {
    const a = clip(p, l, -1), b = clip(p, l, 1);
    return areaOf(a) > CRUMB * all && areaOf(b) > CRUMB * all ? [a, b] : [p];
  });
  return parts;
}
export const partsOf = whole => cutWith(whole, (whole.cuts ?? []).map(c => lineOf(whole, c)));
// equalOf says whether parts of these areas are equal, and gives null for a whole in one part.
export function equalOf(areas) {
  if (areas.length < 2) return null;
  const most = Math.max(...areas), least = Math.min(...areas);
  return most - least <= EVEN * most;
}
// chordOf gives the two ends of a line inside a whole, or null for a line that misses it.
export function chordOf(whole, l) {
  const poly = outlineOf(whole), hits = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], sa = side(a, l), sb = side(b, l);
    if (sa === 0) hits.push(a);
    else if (sa * sb < 0) { const t = sa / (sa - sb); hits.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); }
  }
  if (hits.length < 2) return null;
  const d = { x: -l.n.y, y: l.n.x }, along = p => p.x * d.x + p.y * d.y;
  hits.sort((p, q) => along(p) - along(q));
  const a = hits[0], b = hits.at(-1);
  return Math.hypot(b.x - a.x, b.y - a.y) > 1e-9 ? [a, b] : null;
}

// mediansOf gives the angles of a triangle's three lines from a corner through its middle to the middle of the opposite
// side, each of which halves it, and nothing for another shape.
export function mediansOf(whole) {
  if (whole.shape !== 'triangle') return [];
  return outlineOf(whole).map(p => (((Math.atan2(-p.x, p.y) * 180 / Math.PI) % 180) + 180) % 180).map(a => Math.abs(a - 180) < 1e-9 ? 0 : a);
}
// A cut lies at most this many units past the whole's edge, where it cuts nothing and still stands by the whole.
export const PAST = 1;
// farOf gives how many eighths from the middle a cut at an angle may lie: FAR at most, and no further than PAST beyond
// the whole's edge on that side.
export function farOf(whole, angle) {
  const n = normal(angle), edge = Math.max(...outlineOf(whole).map(p => Math.abs(p.x * n.x + p.y * n.y)));
  return Math.min(FAR, Math.floor((edge + PAST) / eighth(whole) + 1e-9));
}
// reachOf gives the box a whole's cuts can reach: the whole, and a little more than PAST beyond it on the sides a cut
// slides to, so a cut beside a corner still runs across the box. The figure keeps every cut on the stage.
export function reachOf(whole) {
  const b = boxOf(whole), m = PAST + 0.6;
  let rx = 0, ry = 0;
  for (const c of whole.cuts ?? []) {
    if (c.move === 'free') { rx = ry = m; continue; }
    if (c.move !== 'slide') continue;
    const n = normal(angleOf(whole, c.angle));
    if (Math.abs(n.x) > 1e-9) rx = m;
    if (Math.abs(n.y) > 1e-9) ry = m;
  }
  return { x0: b.x0 - rx, x1: b.x1 + rx, y0: b.y0 - ry, y1: b.y1 + ry };
}
// stopsOf gives the angles a cut settles on, from 0° up to 180°: whole multiples of 15°, a square's or a rectangle's
// corner cuts and a triangle's lines from a corner to the middle of the opposite side.
export function stopsOf(whole) {
  const all = [...Array.from({ length: 180 / STEP }, (_, i) => i * STEP), ...(hasCorners(whole) ? [cornerAngle(whole, 'corners-1'), cornerAngle(whole, 'corners-2')] : []), ...mediansOf(whole)];
  return all.sort((a, b) => a - b).filter((a, i, l) => !i || a - l[i - 1] > 1e-9);
}
// settle puts a cut that the reader let go on the nearest place the scene allows: its angle on a whole multiple of
// 15° or on the angle of a cut from corner to corner, or for a triangle on a line from a corner to the middle of the
// opposite side, and its at on a whole eighth. The cut comes as an angle in
// degrees and an offset c in units, and goes back as an angle and an at. A cut that turns round the middle stays at
// 0. An angle that reaches 180° is the cut at 0° the other way round.
export function settle(whole, { angle, c }, move = 'free') {
  const stops = [...stopsOf(whole), 180];
  let best = stops[0];
  for (const s of stops) if (Math.abs(s - angle) < Math.abs(best - angle)) best = s;
  if (best >= 180) { best -= 180; c = -c; }
  // The line keeps its place across the whole as it settles on its angle: the point of it nearest the middle stays.
  const far = farOf(whole, best), at = move === 'turn' ? 0 : Math.max(-far, Math.min(far, Math.round(c / eighth(whole)) || 0));
  return { angle: best, at };
}
// turnStep turns a cut to the next angle it settles on round a pivot, −1 anticlockwise and 1 clockwise, and keeps its
// angle in [0°, 180°): a step back from 0° reaches the last stop below 180°. It gives the angle and the offset c of the
// line through the pivot.
export function turnStep(whole, angle, pivot, by) {
  const stops = stopsOf(whole), next = by > 0 ? stops.find(a => a > angle + 1e-9) ?? stops[0] : [...stops].reverse().find(a => a < angle - 1e-9) ?? stops.at(-1), n = normal(next);
  return { angle: next, c: pivot.x * n.x + pivot.y * n.y };
}
// turnTo gives the line through a pivot that points at p, its angle in [0°, 180°) and its offset c.
export function turnTo(pivot, p) {
  const a = (((Math.atan2(-(p.x - pivot.x), p.y - pivot.y) * 180 / Math.PI) % 180) + 180) % 180, n = normal(a);
  return { angle: a, c: pivot.x * n.x + pivot.y * n.y };
}

// fitOf turns the part right of a whole's one cut (below it, for a cut across) half a turn round the middle and lays
// it on the other part. It gives the turned part, and the piece of it that sticks out past the other part or the
// piece of the other part it leaves bare. A whole whose shape turns onto itself gives these as single pieces.
export function fitOf(whole) {
  const l = lineOf(whole, whole.cuts[0]), shape = outlineOf(whole);
  const right = clip(shape, l, 1), turned = right.map(p => ({ x: -p.x, y: -p.y }));
  // The turned part covers the shape left of the line −c, and the other part the shape left of c.
  const strip = (lo, hi) => clip(clip(shape, { n: l.n, c: lo }, 1), { n: l.n, c: hi }, -1);
  const tiny = p => areaOf(p) <= CRUMB * areaOf(shape) * 1e3;
  const out = l.c < 0 ? strip(l.c, -l.c) : null, bare = l.c > 0 ? strip(-l.c, l.c) : null;
  return { right, turned, out: out && !tiny(out) ? out : null, bare: bare && !tiny(bare) ? bare : null };
}

// ---------- what a page holds ----------
// wholesOf gives a page's wholes as they open: each with its shape, size, id and cuts, every cut with its angle in
// degrees and its at.
export function wholesOf(spec) {
  return spec.wholes.map(w => {
    const shape = typeof w.shape === 'object' ? w.shape.start ?? w.shape.segment[0] : w.shape;
    const base = { shape, size: w.size };
    return { shape, size: w.size, id: w.id ?? (typeof w.shape === 'object' ? 'shape' : shape), segment: typeof w.shape === 'object' ? w.shape.segment : null,
      cuts: (w.cuts ?? []).map(c => ({ angle: angleOf(base, c.angle ?? 0), at: c.at ?? 0, move: c.move ?? 'fixed' })),
      shaded: [...(w.shaded ?? [])], turned: false };
  });
}
export const opening = spec => ({ wholes: wholesOf(spec) });

// The link ids of one whole. A page with two wholes ends each with the whole's id, as parts-big. A page with tap
// reads the shaded parts, a page with written its top and bottom numbers, and two wholes with tap compare them.
export function ownOf(spec) {
  return ['parts', 'equal', ...(spec.tap ? ['shaded', 'name', 'fraction'] : []), ...(spec.written ? ['top', 'bottom'] : [])];
}
export function measuresOf(spec) {
  const own = ownOf(spec), ids = (spec.wholes ?? []).map(w => w.id ?? (typeof w.shape === 'object' ? 'shape' : w.shape));
  if (ids.length < 2) return own;
  return [...ids.flatMap(id => own.map(m => `${m}-${id}`)), ...(spec.tap ? ['compare'] : [])];
}
// whichOf splits a link id into its measure and the whole it reads.
export function whichOf(spec, s, id) {
  const own = ownOf(spec);
  if (s.wholes.length === 1) return own.includes(id) ? { m: id, w: s.wholes[0] } : null;
  if (id === 'compare' && spec.tap) return { m: id, w: null };
  for (const w of s.wholes) for (const m of own) if (id === `${m}-${w.id}`) return { m, w };
  return null;
}
// shadedOf gives the shaded parts of a whole: how many of how many parts, whether the parts are equal, and the area
// they cover, with the share of the parts as a fraction.
export function shadedOf(w) {
  const parts = partsOf(w), areas = parts.map(areaOf), on = w.shaded.filter(i => i < parts.length);
  return { n: on.length, d: parts.length, share: frac(on.length, parts.length), equal: equalOf(areas), area: on.reduce((a, i) => a + areas[i], 0) };
}
// writtenOf gives what the figure writes beside a whole: the fraction { n, d } of 1, 1 or 3 of 2, 4 or 4 equal parts,
// the kit's words key of two quarters and of the whole, or null while nothing is shaded or the parts are unequal.
const WRITTEN = ['1/2', '1/4', '3/4'];
export function writtenOf(w) {
  const sh = shadedOf(w);
  if (!sh.n || !sh.equal) return null;
  if (WRITTEN.includes(`${sh.n}/${sh.d}`)) return { frac: { n: sh.n, d: sh.d } };
  const key = nameKey(sh.n, sh.d);
  return key ? { kit: key } : null;
}
// valueOf gives what a link reads: a count, { key } for one of the family's words, { kit } for one of the kit's,
// { frac } for a fraction set as a formula, or null for a dash.
export function valueOf(spec, s, id) {
  const hit = whichOf(spec, s, id);
  if (!hit) return undefined;
  const { m, w } = hit;
  if (m === 'compare') {
    const [a, b] = s.wholes.map(shadedOf);
    if (!a.n || !b.n) return null;
    return { key: Math.abs(a.area - b.area) <= EVEN * Math.max(a.area, b.area) ? 'value-same' : a.area > b.area ? 'value-bigger' : 'value-smaller' };
  }
  const parts = partsOf(w);
  if (m === 'parts') return parts.length;
  if (m === 'equal') { const eq = equalOf(parts.map(areaOf)); return eq === null ? null : { key: eq ? 'value-equal' : 'value-unequal' }; }
  const sh = shadedOf(w);
  if (m === 'shaded') return sh.n;
  if (m === 'name') { const key = sh.equal ? nameKey(sh.n, sh.d) : null; return key ? { kit: key } : null; }
  const wr = writtenOf(w);
  if (m === 'fraction') return wr;
  return wr?.frac ? wr.frac[m === 'top' ? 'n' : 'd'] : null;
}
// wordsOf writes a value: int writes a count, T reads the family's strings and kit the kit's, and a fraction is
// written 1/2.
export function wordsOf(v, int, T, kit) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return int(v);
  if (v.frac) return `${int(v.frac.n)}/${int(v.frac.d)}`;
  return v.kit ? kit(v.kit) : T(v.key);
}

// ---------- cutting each part in half ----------
// halvesOf gives the cuts that halve each part of a whole with one cut through the middle. true: one cut through the
// middle at a right angle to the first, so halves become quarters in a cross. strips: a cut through the middle of each
// part along the first cut, so halves become four strips. A strip's cut lies at its part's exact middle, which on some
// sizes falls between two eighths.
export function halvesOf(whole, how) {
  const first = whole.cuts[0];
  if (how !== 'strips') return [{ angle: (first.angle + 90) % 180, at: 0, move: 'fixed', added: true }];
  const l = lineOf(whole, first);
  return partsOf({ ...whole, cuts: [first] }).map(p => { const m = centreOf(p); return { angle: first.angle, at: (m.x * l.n.x + m.y * l.n.y) / eighth(whole), move: 'fixed', added: true }; });
}
// halve cuts each part of a whole in half, and a shaded part leaves both its halves shaded. unhalve takes the new cuts
// away, and a part they joined is shaded only where all its pieces were.
export function halve(whole, how) {
  const before = partsOf(whole), cuts = [...whole.cuts, ...halvesOf(whole, how)], after = partsOf({ ...whole, cuts });
  const shaded = after.map((p, j) => [j, centreOf(p)]).filter(([, m]) => whole.shaded.some(i => before[i] && inside(before[i], m))).map(([j]) => j);
  return { ...whole, cuts, shaded, halved: true };
}
export function unhalve(whole) {
  const before = partsOf(whole), cuts = whole.cuts.filter(c => !c.added), after = partsOf({ ...whole, cuts });
  const shaded = after.map((p, j) => [j, before.map((q, i) => [i, centreOf(q)]).filter(([, m]) => inside(p, m)).map(([i]) => i)])
    .filter(([, pieces]) => pieces.length && pieces.every(i => whole.shaded.includes(i))).map(([j]) => j);
  return { ...whole, cuts, shaded, halved: false };
}
