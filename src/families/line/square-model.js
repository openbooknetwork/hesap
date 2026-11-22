// What a page of the square scene holds and what it reads out. The hundred square has the numbers 1 to 100 in ten
// rows of ten, and a tile for 0 left of the cell 1. A count jumps from a start, and a fill lights a whole count from
// 0 at once. The build and the browser both use this file, so a page's text and its live values agree.

export const TOP = 100, ROW = 10;
// The counts a fill lights, and the marks they take in the order the page lists them: a tint, a ring round the
// number and a thick border round the cell.
export const FILLS = [2, 5, 10], MARKS = ['tint', 'ring', 'border'];

// opening gives the page's state as it opens. start is the number the jumps start from, hops the jumps from it in
// order, each as the number it adds or takes away, size the number a jump adds, and lit the counts of fill that show.
export const opening = spec => ({ start: spec.start ?? 0, hops: [], size: spec.size ?? null, lit: [...(spec.lit ?? [])] });
export const pointOf = s => s.hops.reduce((a, h) => a + h, s.start);
// countOf gives the numbers the jumps land on, in order. The start is no jump.
export const countOf = s => { let at = s.start; return s.hops.map(h => at += h); };
// jump moves the point one jump, dir 1 on and -1 back. A press against the last jump takes it back, whatever its
// size, and a jump that would leave the square, past 100 or below the tile for 0, gives null.
export function jump(s, dir) {
  const last = s.hops.at(-1);
  if (last && Math.sign(last) !== dir) return { ...s, hops: s.hops.slice(0, -1) };
  const at = pointOf(s) + dir * s.size;
  return at >= 0 && at <= TOP ? { ...s, hops: [...s.hops, dir * s.size] } : null;
}
// resize sets the size of a jump, which clears the jumps, or keeps them with mixed.
export const resize = (s, size, mixed = false) => ({ ...s, size, hops: mixed ? s.hops : [] });
// moveStart moves the start to the number n, which clears the jumps.
export const moveStart = (s, n) => ({ ...s, start: Math.max(0, Math.min(TOP, n)), hops: [] });
// fillOf gives the numbers a count from 0 lands on up to 100, and toggle lights a count or takes it away.
export const fillOf = n => Array.from({ length: TOP / n }, (_, i) => (i + 1) * n);
export const toggle = (s, n) => ({ ...s, lit: s.lit.includes(n) ? s.lit.filter(v => v !== n) : [...s.lit, n] });
// sharedOf gives the numbers every lit count lands on, or null while fewer than two counts are lit.
export function sharedOf(s) {
  if (s.lit.length < 2) return null;
  return fillOf(s.lit[0]).filter(n => s.lit.every(m => n % m === 0));
}
// The place of number n: its row and its column from 0, with the tile for 0 in column -1 of the first row.
export const cellOf = n => n === 0 ? { row: 0, col: -1 } : { row: Math.floor((n - 1) / ROW), col: (n - 1) % ROW };

// The ids a page offers its text. A page of jumps offers the point, the start, the size, the jumps, the numbers ten
// more and ten less than the point, and the count, and a page of fill the cells of each count and the cells they
// share.
export function measuresOf(spec) {
  return [...(spec.jump ? ['point', 'start', 'size', 'jumps', 'ten-more', 'ten-less'] : []), ...(spec.count ? ['count'] : []),
    ...(spec.fill ?? []).map(n => `fill-${n}`), ...((spec.fill ?? []).length > 1 ? ['shared'] : [])];
}
// The readouts a page may show: the fills have chips of their own, and the figure writes the count.
export const readoutsOf = spec => measuresOf(spec).filter(id => id !== 'count' && !id.startsWith('fill-'));
// counts gives every number a page can read out, as the page stands, and null for a dash.
export function counts(spec, s) {
  // Ten more reads up to 100 and ten less from 0, and each a dash past them.
  const shared = sharedOf(s), at = pointOf(s);
  return { 'ten-more': at + 10 <= TOP ? at + 10 : null, 'ten-less': at - 10 >= 0 ? at - 10 : null, point: at, start: s.start, size: s.size, jumps: s.hops.length, shared: shared && shared.length,
    ...Object.fromEntries(FILLS.map(n => [`fill-${n}`, TOP / n])) };
}
