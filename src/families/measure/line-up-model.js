// What a line-up page holds and what it reads: things with a length, their places, the start line and the words
// that compare two of them. The build and the browser both load this file, so a page's text and its figure agree.
// Every length is a whole number of centimetres.

// A page draws its things on a bench seen from above, standing on one floor, in two rooms side by side, or on the
// tiled floor of a hall seen from above.
export const LOOKS = ['bench', 'floor', 'rooms', 'hall'];
// The objects each look draws. A book and a box are drawn from the front, standing, and the sofa from above.
export const KINDS = {
  bench: ['ribbon', 'pencil', 'crayon', 'stick', 'straw', 'snake', 'book', 'box'],
  floor: ['child', 'plant', 'tower', 'bottle'],
  rooms: ['sofa'],
  hall: ['rug'],
};
// The spaces each look draws: two posts in the ground and a door frame.
export const SPACE_KINDS = { bench: ['posts', 'doorway'], rooms: ['doorway'], hall: ['hall'] };
// A bent object is a ribbon or a snake. Widths are compared with the kinds drawn across.
export const BENDS = ['ribbon', 'snake'];
export const ACROSS = ['book', 'box', 'sofa'];
// The words of a comparison: longer, taller or wider, and the default of each look.
export const WORDS = ['long', 'tall', 'wide'];
export const WORDS_OF = { bench: 'long', floor: 'tall', rooms: 'long', hall: 'long' };
export const ORDERS = ['shortest-first', 'longest-first'];
export const LETTERS = 'ABCDEF';
// The units a row is laid with, in cm. A pencil is 5 clips, and 30 or 45 cm is a whole number of both. A cube is a
// centimetre, the two hand spans are two people's, and a stride is a metre.
export const UNITS = { clip: 3, 'large-clip': 5, pencil: 15, tile: 30, cube: 1, 'hand-span-a': 15, 'hand-span-b': 20, stride: 100 };
// The link that counts the units of a unit's row on a page with the unit segment.
export const UNIT_LINK = { clip: 'clips', pencil: 'pencils', 'hand-span-a': 'hand-spans-a', 'hand-span-b': 'hand-spans-b' };
// The objects whose length is fixed, in cm, which a page gives no length.
export const FIXED_LENGTH = { fingernail: 1, door: 100, hand: 10 };
// A sofa's length from arm to arm, longer than a doorway is wide, so it goes through arm first.
export const SOFA_ACROSS = 180;

export const PLACES = 6; // The most places a bench or a floor holds.
export const BENCH = 90; // The furthest an object on the bench reaches from the start line, in cm.
export const FLOOR = [20, 180]; // The heights a thing on the floor takes, in cm.
export const BOX = 60; // The highest box under a thing on the floor, in cm.
export const SNAP = 16; // A start end dropped this many pixels or fewer from the start line lines up on it.
export const TIP = 12; // The string's tip let go this many pixels or fewer from a thing's other end snaps to it.

// things gives each object of a page with its letter and its id. Two objects or more of one kind carry the letters
// A, B, C in the order listed, and the id of a lettered object is its kind and letter, as ribbon-a.
export function things(objects = []) {
  const count = kind => objects.filter(o => o.kind === kind).length, seen = {};
  return objects.map(o => {
    const n = seen[o.kind] = (seen[o.kind] ?? 0) + 1, letter = count(o.kind) > 1 ? LETTERS[n - 1] : null;
    return { ...o, length: o.length ?? FIXED_LENGTH[o.kind], across: o.across ?? (o.kind === 'sofa' ? SOFA_ACROSS : undefined), at: o.at ?? 0, fixed: !!o.fixed, bent: !!o.bent, letter, id: o.id ?? (letter ? `${o.kind}-${letter.toLowerCase()}` : o.kind) };
  });
}

// placesOf gives how many places a page has. On the bench each thing has a place, and an object that starts in the
// tray leaves its place empty. On the floor each box stands in a place.
export const placesOf = spec => spec.look === 'floor' ? spec.boxes?.length ?? Math.max(spec.objects.length, ...spec.objects.map(o => o.place ?? 0)) : spec.look === 'rooms' ? 0 : spec.objects.length + (spec.spaces?.length ?? 0);
// spaceAt gives the index of the space in place p, counted from 0, or -1. A space of the bench keeps its place.
export const spaceAt = (spec, p) => (spec.look === 'bench' || spec.look === 'hall') && p != null ? (spec.spaces ?? []).findIndex(sp => sp.place - 1 === p) : -1;
// A bench page has a tray when an object starts without a place.
export const hasTray = spec => spec.look === 'bench' && spec.objects.some(o => o.place == null);
export const wordsOf = spec => spec.words ?? WORDS_OF[spec.look];

// spanOf gives how far the bench reaches from the start line, in cm: a little past the furthest other end, so every
// object has room to slide. A challenge keeps one span for every draw.
// On the ruler scene the bench reaches to the tool's last mark and half a centimetre past it.
export const TO = { blank: 15, strip: 20, ruler: 15 };
// A tape runs by default to the least multiple of 10 past every thing.
const tapeTo = spec => Math.ceil((Math.max(0, ...spec.objects.map(o => (o.at ?? 0) + (o.length ?? FIXED_LENGTH[o.kind] ?? 0)), ...(spec.spaces ?? []).map(sp => sp.length)) + 1) / 10) * 10;
export const toolOf = spec => (spec.scene === 'ruler' ? spec.tool ?? 'ruler' : 'none');
export const firstOf = spec => spec.from ?? 0;
export const lastOf = spec => spec.to ?? (toolOf(spec) === 'tape' ? tapeTo(spec) : TO[toolOf(spec)]);
export function spanOf(spec) {
  if (toolOf(spec) === 'tape') return lastOf(spec);
  if (toolOf(spec) !== 'none') return lastOf(spec) + 0.5;
  const c = spec.challenge, drawn = c?.length ? c.length[1] + 12 : c?.space ? c.space[1] + 9 + 12 : 0;
  // A ribbon pulled out to 16 clips and one clip of room past it.
  if (c?.straw) return 17 * UNITS.clip;
  const reach = Math.max(...spec.objects.map(o => o.at + o.length), ...(spec.spaces ?? []).map(sp => (sp.at ?? 0) + sp.length), drawn);
  // The hall ends at its right wall, and its floor is tiles to the edge.
  if (spec.look === 'hall') return reach;
  // A row of units has room for one unit past the longest object, as the fourth hand span that reaches past a board.
  const unit = Math.max(0, ...(segmentOf(spec) ?? (unitOf(spec) ? [unitOf(spec)] : [])).map(u => UNITS[u]));
  if (unit) return Math.min(BENCH + 10, Math.ceil(Math.max(reach * 1.15 + 2, reach + unit) / 5) * 5);
  return Math.min(BENCH + 10, Math.ceil((reach * 1.15 + 2) / 5) * 5);
}

// opening gives the page's state as it opens: each object's place, counted from 0, or null in the tray, how far its
// start end lies from the start line, whether it is bent, and its home, the place outside a space it last lay in. A
// page with string opens with the string in its ball, null, and a challenge with no stick picked. A page with a unit
// has the units laid on it, the unit of its pile and the object touched last, and a ribbon that stretches its length.
export const opening = spec => {
  const place = spec.objects.map(o => o.place == null ? null : o.place - 1), at = spec.objects.map(o => o.at);
  const units = spec.objects.flatMap((o, i) => (o.laid ?? []).map(l => typeof l === 'number' ? { at: l } : l)
    .map(l => ({ p: place[i], row: rowOf(spec, l.unit ?? unitOf(spec)), unit: l.unit ?? unitOf(spec), x: o.at + l.at })));
  return { place, at, bent: spec.objects.map(o => o.bent), home: place.map((p, i) => spaceAt(spec, p) >= 0 ? null : { place: p, at: at[i] }), string: null, pick: null,
    units, unit: unitOf(spec), last: Math.max(0, place.findIndex(p => p != null)), len: spec.objects.map(o => o.length),
    line: spec.draw?.at != null ? { from: spec.draw.at, to: spec.draw.at } : null, taps: 0, marks: [],
    // The end of a tape lies its pull short of its case, and on the stall the tape is stuck down from 0.
    end: toolOf(spec) === 'tape' ? (spec.look === 'stall' ? 0 : spec.measure ? lastOf(spec) : lastOf(spec) - (spec.pull ?? 20)) : null,
    // A page with Measure opens with the tool's marks hidden, and with the reader's estimate where one is asked.
    measured: !spec.measure, estimate: spec.estimate ? spec.estimate.start ?? (spec.estimate.stepper ?? spec.estimate.slider)[0] : null,
    shown: segmentOfMarks(spec) };
};
export const copy = s => ({ ...s, place: [...s.place], at: [...s.at], bent: [...s.bent], home: s.home.map(h => h && { ...h }), units: (s.units ?? []).map(u => ({ ...u })), len: [...(s.len ?? [])], marks: [...(s.marks ?? [])], line: s.line && { ...s.line } });
// segmentOfMarks gives the marks a tape opens with, cm or m.
export const segmentOfMarks = spec => (typeof spec.marks === 'object' ? spec.marks.start ?? spec.marks.segment[0] : spec.marks ?? 'cm');
// lenOf gives object i's length, which a ribbon that stretches changes.
export const lenOf = (spec, s, i) => s.len?.[i] ?? spec.objects[i].length;

// maxAt gives the furthest an object's start end goes: on a ruler, where its right end still lies on the ruler's
// last mark, and elsewhere where its other end stays on the bench.
export const maxAt = (spec, i) => Math.floor((toolOf(spec) === 'ruler' ? lastOf(spec) : spanOf(spec)) - spec.objects[i].length);
// atOf turns where a start end was dropped into its distance from the start line: on the line when it is within
// SNAP pixels of it, else to the whole centimetre, and never so far that the other end leaves the bench. k is the
// pixels of a centimetre.
export function atOf(spec, i, cm, k) {
  if (spec.look === 'hall') return Math.max(0, Math.min(spanOf(spec) - spec.objects[i].length, Math.round(cm / UNITS.tile) * UNITS.tile));
  // On a ruler broken off before 0, an object stops at the ruler's first mark, and snaps onto it within SNAP pixels.
  const first = toolOf(spec) === 'ruler' ? firstOf(spec) : 0;
  if ((cm - first) * k <= SNAP) return first;
  return Math.max(first, Math.min(maxAt(spec, i), Math.round(cm)));
}

// drop moves object i to a place, or to the tray with place null, with its start end at. An object dropped on a
// full place trades places with the object there, which keeps its own distance from the start line. An object
// dropped into a space lies with its start end at the start post, and an object that lay there goes back to its
// home, or to where object i came from when another object took its home. A fixed object stays, so a drop on its
// place changes nothing. The string on an object that moves goes back into its ball.
export function drop(spec, s, i, place, at = 0) {
  if (spec.objects[i].fixed) return s;
  const n = copy(s), j = place == null ? -1 : s.place.indexOf(place), into = spaceAt(spec, place), from = { place: s.place[i], at: s.at[i] };
  const put = (o, to) => { const sp = spaceAt(spec, to.place); n.place[o] = to.place; n.at[o] = to.place == null ? 0 : sp >= 0 ? spec.spaces[sp].at ?? 0 : to.at; if (sp < 0) n.home[o] = to.place == null ? null : { place: to.place, at: n.at[o] }; };
  if (j >= 0 && j !== i) {
    if (spec.objects[j].fixed) return s;
    const taken = p => s.place.some((q, o) => o !== i && o !== j && q === p) || p === place;
    const home = s.home[j], free = home && !taken(home.place);
    if (into >= 0) put(j, free ? home : from);
    // On a ruler page with a tray, the object a drop displaces goes back to the tray.
    else if (spec.scene === 'ruler' && hasTray(spec)) put(j, { place: null });
    else if (spaceAt(spec, from.place) >= 0) {
      // An object taken out of a space leaves it empty: the object it displaces goes to its own home, the tray, or
      // the first empty place outside a space.
      const empty = Array.from({ length: placesOf(spec) }, (_, p) => p).find(p => !taken(p) && spaceAt(spec, p) < 0);
      put(j, free ? home : hasTray(spec) ? { place: null } : empty !== undefined ? { place: empty, at: 0 } : from);
    } else put(j, from);
  }
  put(i, { place, at });
  if (n.string?.on?.o !== undefined && [i, j].includes(n.string.on.o) && (n.place[n.string.on.o] !== s.place[n.string.on.o] || n.at[n.string.on.o] !== s.at[n.string.on.o])) n.string = null;
  return n;
}
// bend lays a bent object straight, or bends a straight one.
export const bend = (s, i) => { const n = copy(s); n.bent[i] = !n.bent[i]; if (n.string?.on?.o === i) n.string = null; return n; };
// pick rings object i for a challenge, or takes the ring off with null.
export const pick = (s, i) => ({ ...copy(s), pick: i });

// lined says whether object i is lined up: in a place with its start end on the start line and laid straight on
// the bench, or standing on the floor itself with no box under it. An object in a space lies at the start post.
export function lined(spec, s, i) {
  if (s.place[i] == null || s.bent[i]) return false;
  if (spec.look === 'floor') return !(spec.boxes?.[s.place[i]] ?? 0);
  return s.at[i] === 0 || spaceAt(spec, s.place[i]) >= 0;
}

// The string lies on a thing, { o } for an object and { sp } for a space, or on nothing. lengthOf gives a thing's
// length.
export const lengthOf = (spec, on, s) => on.side === 'wide' ? spec.objects[on.o].across : on.o !== undefined ? (s ? lenOf(spec, s, on.o) : spec.objects[on.o].length) : spec.spaces[on.sp].length;
// lay takes the string out of its ball and lays its start end at the start end of a thing, with no length yet.
export const lay = (s, on) => ({ ...copy(s), string: { on, len: 0, cut: false } });
// stretch gives the string a length of cm, to the whole centimetre and from 0 to most. Its tip snaps to the other
// end of the thing it lies on within TIP pixels, k pixels to the centimetre, and a key press, with k 0, moves it a
// centimetre with no snap.
export function stretch(spec, s, cm, k, most) {
  const str = s.string, len = str.on ? lengthOf(spec, str.on) : null;
  let to = k > 0 && len !== null && Math.abs(cm - len) * k <= TIP ? len : Math.max(0, Math.min(most, Math.round(cm)));
  // A cut string can be made shorter and no longer, and a new one comes from the ball.
  if (str.cut) to = Math.min(to, str.len);
  return { ...copy(s), string: { ...str, len: to } };
}
// cut cuts the string where its tip lies, so it keeps that length.
export const cut = s => ({ ...copy(s), string: { ...s.string, cut: true } });
// carry lays the string with its length on another thing, or on nothing at the place free gives.
export const carry = (s, on, free = null) => ({ ...copy(s), string: { ...s.string, on, free: on ? null : free } });
// strung says whether the string is ready to compare: cut, with a length, on a thing.
export const strung = s => !!(s.string?.on && s.string.cut && s.string.len > 0);

// compare gives the reading of a page with reading, or null while it shows a dash: the string and the thing it lies
// on, else an object and the space it lies in, else the two objects of the page. a and b name the things, the longer
// first, as an object's index or 'string'. Two of one length keep the object first.
const MORE = { long: 'longer', tall: 'taller', wide: 'wider' };
function versus(spec, p, lp, q, lq) {
  const w = wordsOf(spec);
  if (lp === lq) return { key: `reading-same-${w}`, a: p, b: q };
  return { key: `reading-${MORE[w]}`, ...(lp > lq ? { a: p, b: q } : { a: q, b: p }) };
}
function fit(space, a, len) {
  const how = len > space.length ? 'not-fit' : len === space.length ? 'fill' : 'fit';
  return { key: `reading-${how}-${space.kind}`, a };
}
export function compare(spec, s) {
  if (!spec.reading) return null;
  // On the ruler scene the reading compares the objects in places 1 and 2 while both lie on the tool.
  if (spec.scene === 'ruler') {
    const a = s.place.indexOf(0), b = s.place.indexOf(1), first = s.end ?? firstOf(spec);
    if (a < 0 || b < 0 || ![a, b].every(i => s.at[i] >= first && s.at[i] + lenOf(spec, s, i) <= lastOf(spec))) return null;
    return versus(spec, a, lenOf(spec, s, a), b, lenOf(spec, s, b));
  }
  if (spec.string) {
    if (!strung(s)) return null;
    const { on, len } = s.string;
    return on.sp !== undefined ? fit(spec.spaces[on.sp], 'string', len) : versus(spec, on.side ? on : on.o, lengthOf(spec, on, s), 'string', len);
  }
  const held = spec.objects.findIndex((o, i) => spaceAt(spec, s.place[i]) >= 0 && !s.bent[i]);
  if (held >= 0) return fit(spec.spaces[spaceAt(spec, s.place[held])], held, lenOf(spec, s, held));
  if (spec.objects.length !== 2 || ![0, 1].every(i => lined(spec, s, i))) return null;
  return versus(spec, 0, lenOf(spec, s, 0), 1, lenOf(spec, s, 1));
}

// nameOf gives the words for a thing inside a sentence: "ribbon A", "the box" or "the string". T reads the
// family's strings.
export function nameOf(spec, i, T) {
  if (i === 'string') return T('the-string');
  if (i?.side) return T(`side-${i.side}`, { thing: nameOf(spec, i.o, T) });
  const o = spec.objects[i], thing = T(`kind-${o.kind}`);
  return o.letter ? T('lettered', { thing, letter: o.letter }) : T('the', { thing });
}
// A sentence starts with a capital, in the language's own way.
export const capital = (text, lang) => text ? text[0].toLocaleUpperCase(lang) + text.slice(1) : text;
// readingWords gives the sentence of the reading, or null while it shows a dash.
export function readingWords(spec, s, T, lang) {
  const r = compare(spec, s);
  return r ? capital(T(r.key, { a: nameOf(spec, r.a, T), b: r.b === undefined ? '' : nameOf(spec, r.b, T) }), lang) : null;
}

// orderWords gives the words beside the first and the last place for an order, such as Shortest and Longest.
export function orderWords(spec, order) {
  const [lo, hi] = { long: ['shortest', 'longest'], tall: ['shortest', 'tallest'], wide: ['narrowest', 'widest'] }[wordsOf(spec)];
  return order === 'longest-first' ? [hi, lo] : [lo, hi];
}
// misplaced checks an order: the first two neighbouring places, counted from 0, whose objects run the wrong way, or
// null when every place holds an object and they run in the order. full is false while a place is empty.
export function misplaced(spec, s, order) {
  const n = placesOf(spec), at = Array.from({ length: n }, (_, k) => s.place.indexOf(k));
  if (at.some(i => i < 0)) return { full: false };
  const len = k => spec.objects[at[k]].length * (order === 'longest-first' ? -1 : 1);
  for (let k = 0; k + 1 < n; k++) if (len(k) >= len(k + 1)) return { full: true, k };
  return null;
}

// The units. unitOf gives the unit of a page's pile as it opens, and segmentOf the two units of a page that
// switches them. With the segment the first unit's row lies above an object and the second's under it.
export const unitOf = spec => spec.unit == null ? null : typeof spec.unit === 'string' ? spec.unit : spec.unit.start ?? spec.unit.segment[0];
export const segmentOf = spec => (spec.unit && typeof spec.unit === 'object' ? spec.unit.segment : null);
// rowsOf gives the units of a page's two rows, the first above the object and the second under it: the segment's, or a
// unit laid by someone else above and the page's own pile under, as one person's hand spans above and another's
// under. A page with one row gives null.
const SHARE = { clip: ['large-clip'] };
export function rowsOf(spec) {
  if (segmentOf(spec)) return segmentOf(spec);
  const own = unitOf(spec), other = spec.objects.flatMap(o => o.laid ?? []).map(l => l.unit).find(u => u && u !== own && !(SHARE[own] ?? []).includes(u));
  return other ? [other, own] : null;
}
export const rowOf = (spec, unit) => (rowsOf(spec) && unit === rowsOf(spec)[1] ? 'bottom' : 'top');
export const endOf = u => u.x + UNITS[u.unit];
// rowUnits gives the units laid in a row of place p, from the start line out.
export const rowUnits = (s, p, row) => s.units.filter(u => u.p === p && u.row === row).sort((a, b) => a.x - b.x || endOf(a) - endOf(b));
const reachOf = units => Math.max(...units.map(endOf));
// gapsOf counts the pieces between neighbouring units that no unit covers, and overlapsOf the places where a unit
// lies partly on the units before it.
export function gapsOf(units) {
  let n = 0, far = -Infinity;
  for (const u of units) { if (far > -Infinity && u.x > far) n++; far = Math.max(far, endOf(u)); }
  return n;
}
export function overlapsOf(units) {
  let n = 0, far = -Infinity;
  for (const u of units) { if (u.x < far) n++; far = Math.max(far, endOf(u)); }
  return n;
}
// measures says whether the row of object i measures it: all its units the row's unit, the first at the object's
// start end, each one where the one before it ends, and the last at the object's other end.
export function measures(spec, s, i, row = 'top', unit = rowsOf(spec)?.[row === 'bottom' ? 1 : 0] ?? unitOf(spec)) {
  const units = rowUnits(s, s.place[i], row);
  if (!units.length || units.some(u => u.unit !== unit)) return false;
  let x = s.at[i];
  for (const u of units) { if (u.x !== x) return false; x = endOf(u); }
  return x === s.at[i] + lenOf(spec, s, i);
}

// lay lays the next unit of the pile at the end of the row of the object touched last, the first one at the
// object's start end, or after the unit that reaches furthest. It changes nothing when the bench has no room left.
export function layNext(spec, s) {
  const i = s.last, unit = s.unit, row = rowOf(spec, unit), units = rowUnits(s, s.place[i], row);
  const x = units.length ? reachOf(units) : s.at[i];
  if (s.place[i] == null || x + UNITS[unit] > spanOf(spec)) return s;
  const n = copy(s); n.units.push({ p: s.place[i], row, unit, x });
  return n;
}
// dropUnit lays a unit dropped with its start end at cm in place p, or gives null when it goes back to its pile.
// Under snap it lands at the far end of its row, or, in an empty row, at the end of an object nearest the drop.
// Under free it lies where it is dropped, to the whole centimetre, and lands against the other end of a unit of its
// row or the object's start end when it is dropped within 1 cm of it.
export function dropUnit(spec, s, unit, p, cm) {
  const i = s.place.indexOf(p), u = UNITS[unit], span = spanOf(spec);
  if (i < 0 || cm < -u || cm > span) return null;
  const row = rowOf(spec, unit), units = rowUnits(s, p, row);
  let x;
  if ((spec.lay ?? 'snap') === 'free') {
    const catches = [s.at[i], ...units.map(endOf)].filter(c => Math.abs(cm - c) <= 1).sort((a, b) => Math.abs(cm - a) - Math.abs(cm - b));
    x = catches.length ? catches[0] : Math.round(cm);
  } else if (units.length) x = reachOf(units);
  else x = spec.objects.flatMap((o, j) => s.place[j] == null ? [] : [s.at[j], s.at[j] + lenOf(spec, s, j)]).sort((a, b) => Math.abs(cm - a) - Math.abs(cm - b))[0];
  x = Math.max(0, Math.min(span - u, x));
  const n = copy(s); n.units.push({ p, row, unit, x }); n.last = i;
  return n;
}
// lift takes laid unit k off the bench, to be dropped again or to go back to its pile.
export const lift = (s, k) => { const n = copy(s); n.units.splice(k, 1); return n; };
// clear puts every laid unit back in its pile, and the large clips away.
export const clear = s => ({ ...copy(s), units: [] });
// touch makes object i the one a tap on the pile lays units along, and switch changes the unit of the pile.
export const touch = (s, i) => ({ ...copy(s), last: i });
export const switchUnit = (s, unit) => ({ ...copy(s), unit });
// pull sets the length of a ribbon that stretches to cm, to whole units of the page's unit or to the whole cm.
export function pull(spec, s, i, cm) {
  const u = UNITS[unitOf(spec)] ?? 1, most = spanOf(spec) - s.at[i], n = copy(s);
  n.len[i] = Math.max(u, Math.min(Math.floor(most / u) * u, Math.round(cm / u) * u));
  return n;
}

// measuresOf gives the links a page offers. A page with a unit counts its rows: count for one object, gaps and
// overlaps with it, clips and pencils with the segment, count-<id> for each of two objects or more and their
// difference. In the hall the links count-<id> light the tiles of a thing and show no number.
export function measuresOf(spec) {
  if (spec.challenge) return [];
  const ids = spec.reading ? ['reading'] : [];
  if (spec.unit && !spec.objects.some(o => o.stretch)) {
    if (rowsOf(spec)) ids.push(...rowsOf(spec).map(u => UNIT_LINK[u]));
    else if (spec.objects.length === 1) ids.push('count', 'gaps', 'overlaps');
    else ids.push(...spec.objects.map(o => `count-${o.id}`), 'difference');
  }
  // On the ruler scene with no tool, a row of cubes that measures the object gives its length in centimetres.
  if (spec.scene === 'ruler' && spec.tool === 'none' && unitOf(spec) === 'cube' && spec.objects.length === 1) ids.push('length');
  return ids;
}
export const lightsOf = spec => spec.look === 'hall' && !spec.challenge ? [...spec.objects, ...spec.spaces].map(t => `count-${t.id}`) : [];
// counted gives the number of a counting link, or null for a dash.
export function counted(spec, s, id) {
  const row = (i, r = 'top') => rowUnits(s, s.place[i], r).length;
  if (id === 'count') return row(0);
  const seg = rowsOf(spec), k = seg ? seg.findIndex(u => UNIT_LINK[u] === id) : -1;
  if (k >= 0) return row(0, k ? 'bottom' : 'top');
  if (id === 'length') return measures(spec, s, 0) ? lenOf(spec, s, 0) : null;
  if (id === 'gaps') return gapsOf(rowUnits(s, s.place[0], 'top'));
  if (id === 'overlaps') return overlapsOf(rowUnits(s, s.place[0], 'top'));
  if (id === 'difference') {
    const both = spec.objects.map((o, i) => i).filter(i => measures(spec, s, i));
    return both.length === spec.objects.length && both.length >= 2 ? Math.max(...both.map(i => row(i))) - Math.min(...both.map(i => row(i))) : null;
  }
  const i = spec.objects.findIndex(o => `count-${o.id}` === id);
  return i >= 0 ? row(i) : null;
}
