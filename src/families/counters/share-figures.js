// The blocks a share figure is built from: the tray the counters lie in or the chocolate bar in its wrapper, and the
// plates they are shared onto. A block offers one or more ways to be set out, each with its size and a draw that puts
// it at a corner. draw gives the block's nodes, its places for counters and the parts the scene updates.
import { svg as el } from '../../kit/dom.js';
import { generator, hash } from '../../kit/random.js';
import { R } from './counter.js';
import { cluster, reach } from './places.js';
import { txt } from './figures.js';

export const CELL = 42; // A counter of the tray has a cell this wide, and lies a little off its middle.
export const GAP = 36; // Counters on a plate stand this far apart.
const SMALL_GAP = 34; // Counters on a small plate stand this far apart.
const PAD = 16; // The edge of the tray round its counters.
const BETWEEN = 28; // The gap between two round plates.
const ACROSS = 84; // The gap between the two columns of a pair page, which the pair lines cross.
const COLUMN = 10; // A column of a pair page holds this many counters, and the next ones start a column further out.
const RIM = 10; // The rim of a plate round its counters.
const SIDE = 16; // The rim of a plate of a pair page beside its columns.
const FOOT = 52; // The room under a plate for its number and the turn arrow.
const DOWN = 30; // The room between a plate's foot and the small plates under it.
const PIECE = 38; // A piece of the chocolate bar is this wide, with its groove round it.
export const LINE = 92; // The room under the plates for the written line.
const near = (b, m) => q => q.x > b.x - m && q.x < b.x + b.w + m && q.y > b.y - m && q.y < b.y + b.h + m;

// tray lays n counters in rows, each in its own cell, the counters of a row in cols cells. Each counter keeps its
// place by its number, so a counter sent back lies where it lay. The tray offers each width from a square to a wide
// strip.
export function tray(n) {
  const rnd = generator(hash(`share-${n}`)), shift = Array.from({ length: n }, () => ({ x: (rnd() - 0.5) * 8, y: (rnd() - 0.5) * 8 }));
  const widths = [];
  for (let cols = Math.ceil(Math.sqrt(n)); cols <= Math.min(n, 10); cols++) if (!widths.length || Math.ceil(n / cols) < Math.ceil(n / widths.at(-1))) widths.push(cols);
  return widths.map(cols => {
    const rows = Math.ceil(n / cols), w = cols * CELL + 2 * PAD, h = rows * CELL + 2 * PAD;
    return { w, h, draw(x, y) {
      const box = { x, y, w, h }, spots = shift.map((d, i) => ({ x: x + PAD + (i % cols + 0.5) * CELL + d.x, y: y + PAD + (Math.floor(i / cols) + 0.5) * CELL + d.y }));
      const nodes = [el('rect', { class: 'counters-tray', x, y, width: w, height: h, rx: 14, 'data-ref': 'tray' })];
      return { nodes, places: { tray: { pos: i => spots[i], hit: near(box, 8), box } } };
    } };
  });
}

// bar is a chocolate bar of n pieces in two rows, lying in its open wrapper. Under each piece the foil shows its empty
// place, which shows once the piece leaves.
export function bar(n) {
  const cols = n / 2, fw = cols * PIECE + 12, fh = 2 * PIECE + 12, w = fw + 56, h = fh + 20;
  return [{ w, h, draw(x, y) {
    const fx = x + 28, fy = y + 10, box = { x, y, w, h };
    const spots = Array.from({ length: n }, (_, i) => ({ x: fx + 6 + (i % cols + 0.5) * PIECE, y: fy + 6 + (Math.floor(i / cols) + 0.5) * PIECE }));
    const end = side => el('path', { class: 'counters-wrapper-end', d: side < 0 ? `M ${x + 30} ${y} L ${x} ${y + 8} L ${x + 8} ${y + h / 2} L ${x} ${y + h - 8} L ${x + 30} ${y + h} Z`
      : `M ${x + w - 30} ${y} L ${x + w} ${y + 8} L ${x + w - 8} ${y + h / 2} L ${x + w} ${y + h - 8} L ${x + w - 30} ${y + h} Z` });
    const nodes = [end(-1), end(1), el('rect', { class: 'counters-wrapper', x: x + 24, y, width: w - 48, height: h, rx: 4, 'data-ref': 'tray' }),
      el('rect', { class: 'counters-foil', x: fx, y: fy, width: fw, height: fh, rx: 3 }),
      ...spots.map(p => el('rect', { class: 'counters-piece-gone', x: p.x - PIECE / 2 + 3, y: p.y - PIECE / 2 + 3, width: PIECE - 6, height: PIECE - 6, rx: 3 }))];
    return { nodes, places: { tray: { pos: i => spots[i], hit: near(box, 8), box } } };
  } }];
}

// room gives the counters a plate is drawn round: one more than a fair share of n among k plates. A plate that holds
// more sets them closer together.
export const room = (n, k) => Math.min(n, Math.ceil(n / k) + 1);
// round gives the radius of a round plate drawn round cap counters, and its place for counters: the short rows of
// cluster, drawn closer together on a plate that holds more than cap.
const radiusOf = (cap, gap) => Math.max(44, reach(cap, gap) + R + RIM);
function round(c, cap, gap) {
  const r = radiusOf(cap, gap), full = reach(cap, 1);
  return { r, pos: (i, m) => { const g = m <= cap ? gap : gap * full / reach(m, 1), p = cluster(m, g)[i]; return { x: c.x + p.x, y: c.y + p.y }; } };
}

// plates sets out k plates in a row, or four plates in two rows of two, each drawn round cap counters. A pair page has
// two plates whose counters stand in columns facing each other, the first counter of each at the top. Under each
// plate stand its number and the place of the turn arrow. A halve page keeps room under each plate for two small
// plates, drawn round small counters, which show once they are set out. Under it all stands the written line when
// the page has one.
export function plates(k, cap, { pair = false, line = false, halve = 0 } = {}) {
  const rows = Math.min(cap, COLUMN), cols = Math.ceil(cap / COLUMN);
  const pw = pair ? cols * GAP + 2 * SIDE : 2 * radiusOf(cap, GAP), ph = pair ? rows * GAP + 2 * RIM : pw;
  const sr = halve ? radiusOf(halve, SMALL_GAP) : 0, under = halve ? 4 * sr + 12 : 0, cw = Math.max(pw, under);
  const space = pair ? ACROSS : BETWEEN, tier = ph + FOOT + (halve ? DOWN + 2 * sr : 0);
  return [...new Set([k, Math.min(k, 2)])].map(per => {
    const lines = Math.ceil(k / per), row = per * cw + (per - 1) * space, tall = lines * tier;
    const w = Math.max(row, line ? 300 : 0), h = tall + (line ? LINE : 0);
    return { w, h, draw(x, y) {
      const nodes = [], places = {}, arrows = [], small = [], left = x + (w - row) / 2;
      for (let j = 0; j < k; j++) {
        const top = y + Math.floor(j / per) * tier, cx = left + (j % per) * (cw + space) + cw / 2, box = { x: cx - pw / 2, y: top, w: pw, h: ph };
        const c = { x: cx, y: top + ph / 2 }, ref = `plate-${j + 1}`;
        nodes.push(pair ? el('rect', { class: 'counters-plate', x: box.x, y: top, width: pw, height: ph, rx: RIM + R, 'data-ref': ref })
          : el('circle', { class: 'counters-plate', cx: c.x, cy: c.y, r: pw / 2, 'data-ref': ref }),
        pair ? el('rect', { class: 'counters-plate-well', x: box.x + 5, y: top + 5, width: pw - 10, height: ph - 10, rx: RIM + R - 5 })
          : el('circle', { class: 'counters-plate-well', cx: c.x, cy: c.y, r: pw / 2 - 7 }),
        txt('counters-plate-num', c.x, top + ph + 15, String(j + 1)));
        // The first plate of a pair page fills its columns from its right edge outward, and the second from its left.
        const inner = j === 0 ? box.x + pw - SIDE - GAP / 2 : box.x + SIDE + GAP / 2, out = j === 0 ? -1 : 1;
        const pos = pair ? i => ({ x: inner + out * Math.floor(i / COLUMN) * GAP, y: top + RIM + (i % COLUMN + 0.5) * GAP }) : round(c, cap, GAP).pos;
        const hit = pair ? near(box, space / 2) : q => Math.hypot(q.x - c.x, q.y - c.y) < pw / 2 + space / 2;
        places[ref] = { pos, hit, box, c, r: pw / 2 };
        arrows.push({ x: c.x, y: top + ph + 38 });
        if (!halve) continue;
        // The two small plates under the plate, each joined to it by a line.
        ['a', 'b'].forEach((side, m) => {
          const sc = { x: cx + (m ? 1 : -1) * (sr + 6), y: top + ph + FOOT + DOWN + sr }, id = `${ref}${side}`, P = round(sc, halve, SMALL_GAP);
          const g = el('g', { class: 'counters-small', display: 'none' }, [
            el('line', { class: 'counters-link', x1: cx, y1: top + ph + FOOT - 4, x2: sc.x, y2: sc.y - sr }),
            el('circle', { class: 'counters-plate', cx: sc.x, cy: sc.y, r: sr, 'data-ref': id }),
            el('circle', { class: 'counters-plate-well', cx: sc.x, cy: sc.y, r: sr - 6 })]);
          small.push(g); nodes.push(g);
          places[id] = { pos: P.pos, hit: q => Math.hypot(q.x - sc.x, q.y - sc.y) < sr + 6, box: { x: sc.x - sr, y: sc.y - sr, w: 2 * sr, h: 2 * sr }, c: sc, r: sr };
        });
      }
      return { nodes, places, refs: { arrows, small, line: line ? { x: x + w / 2, y: y + tall + LINE / 2 + 4 } : null } };
    } };
  });
}
