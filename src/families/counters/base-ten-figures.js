// The pieces and blocks of the base ten scene: a rod of ten cubes, a cube, a pencil and a bundle of ten pencils, the
// blocks without the chart, the supply, and the jar on its table with room for the bundles. A block offers one or
// more ways to be set out, each with its size and a draw that puts it at a corner.
import { svg as el } from '../../kit/dom.js';
import { generator, hash } from '../../kit/random.js';
import { txt } from './figures.js';
import { U, ROD, PITCH, ways as columnWays, spots } from './base-ten-model.js';

export const NUM = 70; // The strip above the blocks that holds the number in digits.
export const NAME = 40; // The strip that holds the number name.
const LINE = 54; // The strip under the figure that holds the written line.
const STEP = 40; // The strip of a step of making ten under the written line.
const PAD = 12; // The edge of the mat round its pieces.

// The pieces stand round their middle. A rod shows its ten cubes with a line between each two.
export function rodGlyph(groups = null) {
  if (groups) return mixedRod(groups);
  const lines = Array.from({ length: 9 }, (_, i) => el('line', { class: 'counters-bt-line', x1: -U / 2, x2: U / 2, y1: -ROD / 2 + (i + 1) * U, y2: -ROD / 2 + (i + 1) * U }));
  return [el('rect', { class: 'counters-bt-hit', x: -PITCH / 2, y: -ROD / 2 - 8, width: PITCH, height: ROD + 16 }),
    el('rect', { class: 'counters-bt-face', x: -U / 2, y: -ROD / 2, width: U, height: ROD, rx: 2 }), ...lines];
}
// A rod bundled from the cubes of two numbers keeps each cube's colour and dot.
function mixedRod(groups) {
  const cubes = groups.map((g, i) => el('g', { class: `counters-bt-inner counters-${g}`, transform: `translate(0 ${-ROD / 2 + (i + 0.5) * U})` }, [el('rect', { class: 'counters-bt-face', x: -U / 2, y: -U / 2, width: U, height: U }), ...(g === 'b' ? [dot()] : [])]));
  return [el('rect', { class: 'counters-bt-hit', x: -PITCH / 2, y: -ROD / 2 - 8, width: PITCH, height: ROD + 16 }), ...cubes];
}
// The dot of the second number's pieces, so they differ from the first number's by more than their colour.
export const dot = (cy = 0) => el('circle', { class: 'counters-bt-dot', cy, r: U * 0.17 });
// A rod of the second number carries a dot on each of its ten cubes.
export const dots = () => Array.from({ length: 10 }, (_, i) => dot(-ROD / 2 + (i + 0.5) * U));
export const cubeGlyph = (hit = 44) => [el('rect', { class: 'counters-bt-hit', x: -hit / 2, y: -hit / 2, width: hit, height: hit }),
  el('rect', { class: 'counters-bt-face', x: -U / 2, y: -U / 2, width: U, height: U, rx: 2 })];

// A pencil stands upright round its middle with its point up: the painted body, the wood and the lead.
export const PL = 128, PW = 7, TIP = 16;
export function pencilGlyph() {
  const top = -PL / 2, w = PW / 2;
  return [el('rect', { class: 'counters-bt-face', x: -w, y: top + TIP, width: PW, height: PL - TIP }),
    el('rect', { class: 'counters-bt-end', x: -w, y: PL / 2 - 7, width: PW, height: 7 }),
    el('path', { class: 'counters-bt-wood', d: `M ${-w} ${top + TIP} L ${w} ${top + TIP} L 0 ${top} Z` }),
    el('path', { class: 'counters-bt-lead', d: `M ${-w * 0.36} ${top + TIP * 0.36} L ${w * 0.36} ${top + TIP * 0.36} L 0 ${top} Z` })];
}
// A bundle is ten pencils lying side by side with a band round their middle. Each pencil lies where bundlePencil
// says, so ten pencils from the jar glide into the bundle's place before it takes their place.
export const BW = 140, BH = 76, SPACE = 6.4;
export const bundlePencil = j => ({ x: 0, y: (j - 4.5) * SPACE, rot: 90 });
export function bundleGlyph() {
  const pencils = Array.from({ length: 10 }, (_, j) => { const p = bundlePencil(j); return el('g', { transform: `translate(${p.x} ${p.y}) rotate(${p.rot})` }, pencilGlyph()); });
  const band = el('rect', { class: 'counters-bt-band', x: -7, y: -5.5 * SPACE, width: 14, height: 11 * SPACE, rx: 3 });
  return { nodes: [el('rect', { class: 'counters-bt-hit', x: -BW / 2, y: -BH / 2, width: BW, height: BH }), ...pencils, band], band };
}

// blocks is the mat the rods and cubes lie on, in each way its columns can be set out, with the number and its name
// above the mat when the page shows them.
export function blocks(reach, cells, { number = false, name = false, written = false } = {}) {
  const top = (number ? NUM : 0) + (name ? NAME : 0), below = written ? LINE : 0;
  return columnWays(reach, cells).map(way => ({ w: way.w + 2 * PAD, h: top + way.h + 2 * PAD + below, draw(x, y) {
    const o = { x: x + PAD, y: y + top + PAD }, box = { x, y: y + top, w: way.w + 2 * PAD, h: way.h + 2 * PAD };
    const mat = el('rect', { class: 'counters-bt-mat', x: box.x, y: box.y, width: box.w, height: box.h, rx: 12 });
    const num = number ? txt('counters-bt-number', x + box.w / 2, y + NUM / 2, '') : null;
    const said = name ? txt('counters-bt-name', x + box.w / 2, y + (number ? NUM : 0) + NAME / 2 - 4, '') : null;
    // place gives the spots of the pieces, moved to the mat.
    const place = (sc, cellsNow, state) => {
      const p = spots(way, cellsNow, sc, state), at = q => ({ x: o.x + q.x, y: o.y + q.y, rot: 0 });
      return { rods: p.rods.map(at), cubes: p.cubes.map(at) };
    };
    const lineAt = written ? { x: x + box.w / 2, y: box.y + box.h + LINE / 2 } : null;
    return { nodes: [mat, ...[num, said].filter(Boolean)], refs: { num, said, box, place, lineAt } };
  } }));
}

// table is the table top under the jar and the bundles, round a figure w by h.
export const table = (w, h) => el('rect', { class: 'counters-bt-top', x: -14, y: -14, width: w + 28, height: h + 28, rx: 14 });

// supply holds one rod and one cube to take, each with a touch area wider than a finger, under its name.
export function supply(label, spot = SPOT_MIN) {
  const w = 2 * spot + 12, h = ROD + 60;
  return [{ w, h, draw(x, y) {
    const box = { x, y: y + 30, w, h: h - 30 };
    const nodes = [txt('counters-bt-label', x + w / 2, y + 12, label), el('rect', { class: 'counters-bt-supply', x: box.x, y: box.y, width: box.w, height: box.h, rx: 12 })];
    const rod = { x: x + spot / 2, y: box.y + box.h / 2, rot: 0 }, cube = { x: x + spot * 1.5 + 12, y: box.y + box.h / 2, rot: 0 };
    return { nodes, refs: { shelf: box, rod, cube } };
  } }];
}
// The room of each piece of a supply or a shelf, at least this wide, and wider on a figure drawn small, so that each
// touch area is a finger wide and the two do not overlap.
export const SPOT_MIN = 84;

// jar is a glass jar of pencils, with the number above it. Each pencil stands in the jar where the
// page's seed puts it, leaning a little, so the pencils form a heap too thick to count at a glance.
export const JW = 150, JH = 104, RISE = 70;
export function jar(most, seed, top) {
  const rnd = generator(hash(`${seed}-jar`)), lean = Array.from({ length: most }, () => ({ u: rnd(), dy: rnd() * 16, tilt: (rnd() - 0.5) * 10 }));
  const w = JW + 40, h = top + RISE + JH + 6;
  return [{ w, h, draw(x, y) {
    const jx = x + 20, jy = y + top + RISE, mid = jx + JW / 2;
    const glass = el('path', { class: 'counters-bt-glass', d: `M ${jx} ${jy} L ${jx} ${jy + JH - 14} Q ${jx} ${jy + JH} ${jx + 14} ${jy + JH} L ${jx + JW - 14} ${jy + JH} Q ${jx + JW} ${jy + JH} ${jx + JW} ${jy + JH - 14} L ${jx + JW} ${jy}` });
    const rim = el('rect', { class: 'counters-bt-rim', x: jx - 4, y: jy - 4, width: JW + 8, height: 8, rx: 4 });
    const num = top ? txt('counters-bt-number', x + w / 2, y + top / 2, '') : null;
    const pencils = lean.map(l => {
      const px = jx + 12 + l.u * (JW - 24);
      return { x: px, y: jy + JH - 6 - PL / 2 - l.dy, rot: (px - mid) / (JW / 2) * 14 + l.tilt };
    });
    return { nodes: num ? [num] : [], front: [glass, rim], refs: { num, pencils, box: { x: jx, y: jy, w: JW, h: JH } } };
  } }];
}

// bundles is the room beside the jar where the bundles lie, in rows of cols bundles, for each way to set it out.
export function bundles(most) {
  const n = Math.max(1, most), out = [];
  for (const cols of [...new Set([Math.min(n, 2), Math.min(n, 3), n])]) {
    const rows = Math.ceil(n / cols), w = cols * BW + 24, h = rows * BH + 24;
    out.push({ w, h, draw(x, y) {
      const spot = i => ({ x: x + 12 + (i % cols + 0.5) * BW, y: y + 12 + (Math.floor(i / cols) + 0.5) * BH, rot: 0 });
      return { nodes: [], refs: { spot } };
    } });
  }
  return out;
}

// The place value chart: the tens column on the left and the ones column on the right, under their heads. The rods
// stand side by side in the tens column, and the cubes lie in the ones column in rows of five, each ten of them two
// rows with a small gap after them, so ten cubes read as a ten before they are bundled. Each column is the touch
// target of its pieces.
export const RP = 26, CELL = 24, TEN_GAP = 10, CP = 12; // Rod pitch, cube cell, the gap after a ten, the column edge.
const HEAD = 36, COUNT = 46, VALUE = 34, CARDS = 78;
export const TW = 9 * RP + 2 * CP, OW = 5 * CELL + 2 * CP, CH0 = ROD + 2 * CP;
export const rodSpot = i => ({ x: CP + (i + 0.5) * RP, y: CP + ROD / 2 });
export const cubeSpot = i => ({ x: CP + (i % 5 + 0.5) * CELL, y: CP + (Math.floor(i / 5) + 0.5) * CELL + Math.floor(i / 10) * TEN_GAP });
// The card of the tens writes its two digits this far either side of its middle, so the card of the ones slides
// over the 0.
export const CARD_GAP = 22;

// chart draws the chart with what the page shows round it: the number and its name above, the slip of an order on
// the right of them, and under the columns the count of each column, their values or the two cards, and the written
// line. heads names the columns, look picks the drawing of the columns, and board the names of the scoreboard's boxes.
// unit gives the size in the figure's units of text that keeps a size in pixels on the screen, so the slip grows with
// its text. tall gives the ones column room for a fourth ten of cubes.
export function chart({ number, name, digits, values, written, slip, heads, look, board = null, unit = px => px, tall = false }) {
  const CH = CH0 + (tall ? 30 : 0);
  const word = Math.max(22, unit(13)), big = Math.max(30, unit(16)), slipH = word + big + 18, slipW = Math.max(120, word * 3.2, big * 1.4) + 16;
  const strip = Math.max(NUM, slip ? slipH + 10 : 0);
  const steps = written === 'ten' || written === 'places' ? 2 * STEP : 0;
  const bWord = Math.max(13, unit(13)), bNum = Math.max(30, unit(16)), BOARD = board ? 2 * bWord + bNum + 34 + bWord + 6 : 0;
  const top = BOARD + (slip ? strip : number ? NUM : 0) + (name ? NAME : 0);
  const below = (digits ? COUNT : 0) + (values === true ? VALUE : 0) + (values === 'cards' ? CARDS : 0) + (written ? LINE + steps : 0) + (written === 'days' ? LINE : 0);
  const w = TW + OW, h = top + HEAD + CH + below;
  return [{ w, h, draw(x, y) {
    const mid = x + TW, cy = y + top + HEAD, nodes = [], refs = { box: { x, y: y + top, w, h: HEAD + CH } };
    if (board) { const b = scoreboard(x, y, w, BOARD - bWord - 14, board, bWord, bNum); nodes.push(b.g); refs.board = b.refs; y += BOARD; }
    // The number's tens digit stands just left of the line between the columns and its ones digit just right of it.
    if (number) {
      const ny = y + (slip ? strip : NUM) / 2;
      refs.num = { tens: txt('counters-bt-number counters-bt-digit-tens', mid - 2, ny), ones: txt('counters-bt-number counters-bt-digit-ones', mid + 2, ny) };
      nodes.push(refs.num.tens, refs.num.ones);
    }
    if (name) nodes.push(refs.said = txt('counters-bt-name', number ? mid : x + w / 2, y + (slip ? strip : number ? NUM : 0) + NAME / 2 - 4, '')); // The name stands under the number.
    if (slip) {
      // The slip stands on the left and the tray's name on the right, so the number in the middle shows whole.
      const sx = x, sy = y + 4, sized = (t, size) => { t.style.fontSize = `${size}px`; return t; };
      refs.slip = sized(txt('counters-bt-slip-num', sx + slipW / 2, sy + 8 + word + big / 2 + 2, ''), big);
      nodes.push(el('g', { class: 'counters-bt-slip', 'data-ref': 'order' }, [el('rect', { x: sx, y: sy, width: slipW, height: slipH, rx: 4 }), sized(txt('counters-bt-slip-word', sx + slipW / 2, sy + 6 + word / 2, slip.order), word), refs.slip]),
        sized(txt('counters-bt-label counters-bt-tray-word', x + w - 4, y + strip / 2, slip.tray), word));
    }
    const col = (k, cx, cw) => {
      const box = { x: cx, y: cy, w: cw, h: CH };
      const back = look === 'florist' ? vessel(k, box) : el('rect', { class: `counters-bt-col counters-bt-col-${look}`, x: box.x, y: box.y, width: box.w, height: box.h });
      const hit = el('rect', { class: 'counters-bt-target', x: box.x, y: box.y - HEAD, width: box.w, height: box.h + HEAD, tabindex: 0, role: 'button', 'data-col': k });
      nodes.push(back, txt('counters-bt-head', cx + cw / 2, cy - HEAD / 2, heads[k]));
      return { box, hit, spot: k === 'tens' ? i => ({ x: cx + rodSpot(i).x, y: cy + rodSpot(i).y, rot: 0 }) : i => ({ x: cx + cubeSpot(i).x, y: cy + cubeSpot(i).y, rot: 0 }) };
    };
    refs.cols = { tens: col('tens', x, TW), ones: col('ones', mid, OW) };
    nodes.push(el('line', { class: 'counters-bt-rule', x1: x, y1: cy, x2: x + w, y2: cy }));
    let yb = cy + CH;
    if (digits) { refs.counts = { tens: txt('counters-bt-count', x + TW / 2, yb + COUNT / 2, ''), ones: txt('counters-bt-count', mid + OW / 2, yb + COUNT / 2, '') }; nodes.push(refs.counts.tens, refs.counts.ones); yb += COUNT; }
    if (values === true) { refs.values = { tens: txt('counters-bt-value', x + TW / 2, yb + VALUE / 2 - 4, ''), ones: txt('counters-bt-value', mid + OW / 2, yb + VALUE / 2 - 4, '') }; nodes.push(refs.values.tens, refs.values.ones); yb += VALUE; }
    if (values === 'cards') { refs.cards = { tens: { x: x + TW / 2, y: yb + CARDS / 2 }, ones: { x: mid + OW / 2, y: yb + CARDS / 2 } }; yb += CARDS; }
    if (written) refs.lineAt = { x: x + w / 2, y: yb + LINE / 2 };
    if (written === 'days') refs.line2At = { x: x + w / 2, y: yb + LINE * 1.5 }; // The line of the second day.
    if (steps) refs.stepsAt = [0, 1].map(i => ({ x: x + w / 2, y: yb + LINE + (i + 0.5) * STEP }));
    return { nodes, refs };
  } }];
}

// The florist keeps the bunches in a bucket and the single roses in a jug.
function vessel(k, b) {
  if (k === 'tens') return el('path', { class: 'counters-bt-bucket', d: `M ${b.x + 4} ${b.y + 30} L ${b.x + 16} ${b.y + b.h} L ${b.x + b.w - 16} ${b.y + b.h} L ${b.x + b.w - 4} ${b.y + 30} Z` });
  return el('path', { class: 'counters-bt-jug', d: `M ${b.x + 14} ${b.y + 30} Q ${b.x + 4} ${b.y + b.h - 10} ${b.x + 24} ${b.y + b.h} L ${b.x + b.w - 24} ${b.y + b.h} Q ${b.x + b.w - 4} ${b.y + b.h - 10} ${b.x + b.w - 14} ${b.y + 30} Z` });
}

// card draws a value card round 0, 0: the tens card with its two digits apart, and the ones card with one digit, as
// wide as a finger.
export function card(kind) {
  const w = kind === 'tens' ? 2 * CARD_GAP + 52 : 46, h = 60;
  const box = el('rect', { class: `counters-bt-card counters-bt-card-${kind}`, x: -w / 2, y: -h / 2, width: w, height: h, rx: 6 });
  const digits = kind === 'tens' ? [txt('counters-bt-card-num', -CARD_GAP, 2, ''), txt('counters-bt-card-num', CARD_GAP, 2, '0')] : [txt('counters-bt-card-num', 0, 2, '')];
  return { nodes: [box, ...digits], digits };
}

// A rose seen from above with a little of its stem, and a bunch of ten roses tied with a ribbon. A bunch holds its
// roses where a rod holds its cubes, so ten roses glide into a bunch and out of it.
export const roseGlyph = () => [el('path', { class: 'counters-bt-stem', d: `M 0 2 L ${U * 0.45} ${U * 0.55}` }), el('circle', { class: 'counters-bt-face', r: U * 0.42 }),
  el('path', { class: 'counters-bt-petal', d: `M ${-U * 0.18} 0 Q 0 ${-U * 0.26} ${U * 0.18} 0 Q 0 ${U * 0.22} ${-U * 0.12} ${-U * 0.04}` })];
export function bunchGlyph() {
  const heads = Array.from({ length: 10 }, (_, j) => el('g', { transform: `translate(0 ${-ROD / 2 + (j + 0.5) * U})` }, [el('circle', { class: 'counters-bt-face', r: U * 0.48 }),
    el('path', { class: 'counters-bt-petal', d: `M ${-U * 0.2} 0 Q 0 ${-U * 0.28} ${U * 0.2} 0 Q 0 ${U * 0.24} ${-U * 0.14} ${-U * 0.04}` })]));
  const band = el('rect', { class: 'counters-bt-ribbon', x: -U * 0.7, y: -8, width: U * 1.4, height: 16, rx: 4 });
  return { nodes: [el('rect', { class: 'counters-bt-leaves', x: -U * 0.35, y: -ROD / 2, width: U * 0.7, height: ROD, rx: 5 }), ...heads, band], band };
}
// A pencil lying across its cell, and a pack of ten pencils lying one above another with a band round them.
const lying = (len = U * 1.1, th = 7) => [el('rect', { class: 'counters-bt-face', x: -len / 2, y: -th / 2, width: len - 6, height: th }),
  el('path', { class: 'counters-bt-wood', d: `M ${len / 2 - 6} ${-th / 2} L ${len / 2} 0 L ${len / 2 - 6} ${th / 2} Z` }), el('rect', { class: 'counters-bt-end', x: -len / 2, y: -th / 2, width: 4, height: th })];
export const smallPencilGlyph = () => lying(U * 0.9, 8);
// The pencil on the shop's shelf is drawn len long and th thick, as wide as its touch area, so a reader sees what to tap.
export function shelfPencilGlyph(len, th) {
  const tip = th * 0.9, end = th * 0.45;
  return [el('rect', { class: 'counters-bt-face', x: -len / 2, y: -th / 2, width: len - tip, height: th, rx: 1.5 }),
    el('path', { class: 'counters-bt-wood', d: `M ${len / 2 - tip} ${-th / 2} L ${len / 2} 0 L ${len / 2 - tip} ${th / 2} Z` }),
    el('path', { class: 'counters-bt-lead', d: `M ${len / 2 - tip * 0.3} ${-th * 0.15} L ${len / 2} 0 L ${len / 2 - tip * 0.3} ${th * 0.15} Z` }),
    el('rect', { class: 'counters-bt-end', x: -len / 2, y: -th / 2, width: end, height: th })];
}
export function packGlyph() {
  const pencils = Array.from({ length: 10 }, (_, j) => el('g', { transform: `translate(0 ${-ROD / 2 + (j + 0.5) * U})` }, lying(U * 1.1, 9)));
  const band = el('rect', { class: 'counters-bt-band', x: -U * 0.65, y: -10, width: U * 1.3, height: 20, rx: 3 });
  return { nodes: [el('rect', { class: 'counters-bt-pack', x: -U * 0.7, y: -ROD / 2 - 3, width: U * 1.4, height: ROD + 6, rx: 3 }), ...pencils, band], band };
}

// shelf is the shop's shelf beside the tray: a pack and a pencil to take, each with the number left on the shelf
// beside it.
export function shelf(label, spot = SPOT_MIN) {
  const w = 2 * spot + 2 * 40 + 12, h = ROD + 60;
  return [{ w, h, draw(x, y) {
    const box = { x, y: y + 30, w, h: h - 30 }, mid = box.y + box.h / 2;
    const nodes = [txt('counters-bt-label', x + w / 2, y + 12, label), el('rect', { class: 'counters-bt-shelf', x: box.x, y: box.y, width: box.w, height: box.h, rx: 8 })];
    const rod = { x: x + spot / 2, y: mid, rot: 0 }, cube = { x: x + spot + 52 + spot / 2, y: mid, rot: 0 };
    const left = { tens: txt('counters-bt-left', x + spot + 20, mid, ''), ones: txt('counters-bt-left', x + 2 * spot + 72, mid, '') };
    left.tens.setAttribute('data-ref', 'supply-tens'); left.ones.setAttribute('data-ref', 'supply-ones');
    nodes.push(left.tens, left.ones);
    return { nodes, refs: { shelf: box, rod, cube, left } };
  } }];
}

// list is the list of the ways found, one row for each way the number can be shown, the most tens first.
export function list(title, rows) {
  const w = 330, rh = 66, h = 40 + rows * rh;
  return [{ w, h, draw(x, y) {
    const slots = Array.from({ length: rows }, (_, i) => {
      const top = y + 40 + i * rh, box = el('rect', { class: 'counters-bt-row-box', x: x + 4, y: top, width: w - 8, height: rh - 8, rx: 8 });
      const a = txt('counters-bt-row-way', x + w / 2, top + 17, ''), b = txt('counters-bt-row-line', x + w / 2, top + 41, '');
      return { g: el('g', { class: 'counters-bt-row', role: 'listitem' }, [box, a, b]), a, b };
    });
    const g = el('g', { class: 'counters-bt-list', 'data-ref': 'found', role: 'list' }, [txt('counters-bt-label', x + w / 2, y + 14, title), ...slots.map(r => r.g)]);
    return { nodes: [g], refs: { rows: slots, listEl: g } };
  } }];
}

// waiting is the second number's blocks waiting beside the chart: its rods and its cubes, each kind one touch target
// under the name of the place they wait in.
export function waiting(rods, cubes, label) {
  const rw = rods ? rods * RP + 2 * CP : 0, cw = cubes ? 5 * CELL + 2 * CP : 0, gap = rods && cubes ? 12 : 0;
  const ch = Math.max(84, Math.ceil(cubes / 5) * CELL + 2 * CP), w = Math.max(rw + gap + cw, 120, label.length * 12.5), h = 24 + Math.max(rods ? CH0 : 0, ch); // Wide enough for its whole name.
  return [{ w, h, draw(x, y) {
    const x0 = x + (w - rw - gap - cw) / 2, top = y + 24, tray = el('rect', { class: 'counters-bt-tray', x, y: top, width: w, height: h - 24, rx: 10 });
    const area = (k, ax, aw, ah) => ({ box: { x: ax, y: top, w: aw, h: ah }, hit: el('rect', { class: 'counters-bt-target counters-bt-live', x: ax, y: top, width: aw, height: ah, tabindex: 0, role: 'button', 'data-wait': k }) });
    const wait = { rods: rods ? area('rods', x0, rw, h - 24) : null, cubes: cubes ? area('cubes', x0 + rw + gap, cw, h - 24) : null,
      rodAt: i => ({ x: x0 + rodSpot(i).x, y: top + rodSpot(i).y, rot: 0 }), cubeAt: i => ({ x: x0 + rw + gap + cubeSpot(i).x, y: top + cubeSpot(i).y, rot: 0 }) };
    return { nodes: [txt('counters-bt-label', x + w / 2, y + 12, label), tray], refs: { wait, waitBox: { x, y: top, w, h: h - 24 } } };
  } }];
}

// A packet of the bakery holds ten biscuits behind its window, where a rod holds its cubes, and a biscuit of the
// second batch has a chocolate chip.
export function packetGlyph(groups = null) {
  const biscuits = Array.from({ length: 10 }, (_, i) => el('g', { transform: `translate(0 ${-ROD / 2 + (i + 0.5) * U})` }, biscuitGlyph(groups?.[i] === 'b')));
  const band = el('rect', { class: 'counters-bt-packet-top', x: -U * 0.65, y: -ROD / 2 - 12, width: U * 1.3, height: 14, rx: 3 });
  return { nodes: [el('rect', { class: 'counters-bt-packet', x: -U * 0.62, y: -ROD / 2 - 4, width: U * 1.24, height: ROD + 8, rx: 3 }), ...biscuits, band], band };
}
export const biscuitGlyph = chip => [el('circle', { class: 'counters-bt-biscuit', r: U * 0.45 }), ...(chip ? [el('circle', { class: 'counters-bt-chip', cx: U * 0.08, cy: -U * 0.05, r: U * 0.16 })] : [])];

// pile is the pile of pieces taken away beside the chart, or on the album one envelope for each day: a rod and a cube,
// each with the number taken beside it and a touch target that puts the last piece of its kind back.
// On the album a note above the envelopes writes the stickers each day uses.
export function pile(labels, note = []) {
  const one = 176, w = labels.length * one + (labels.length - 1) * 12, top = note.length ? note.length * 32 + 16 : 0, h = top + ROD + 54;
  return [{ w, h, draw(x0, y0) {
    const nodes = [], y = y0 + top;
    if (note.length) nodes.push(el('g', { class: 'counters-bt-note' }, [el('rect', { x: x0 + w / 2 - 110, y: y0, width: 220, height: top - 8, rx: 6 }),
      ...note.map((line, i) => { const t = txt('counters-bt-label', x0 + w / 2, y0 + 20 + i * 32, line); t.setAttribute('data-ref', `day-${i + 1}`); return t; })]));
    const piles = labels.map((label, i) => {
      const x = x0 + i * (one + 12), box = { x, y: y + 24, w: one, h: h - 24 }, mid = box.y + box.h / 2;
      const hit = (k, hx, hw) => el('rect', { class: 'counters-bt-target counters-bt-live', x: hx, y: box.y, width: hw, height: box.h, tabindex: 0, role: 'button', 'data-pile': k, 'data-day': i });
      const left = { tens: txt('counters-bt-left', x + 62, mid, ''), ones: txt('counters-bt-left', x + 150, mid, '') };
      // A faint rod and cube show where the pile lies while it is empty.
      const ghost = [el('rect', { class: 'counters-bt-outline', x: x + 30 - U / 2, y: mid - ROD / 2, width: U, height: ROD }), el('rect', { class: 'counters-bt-outline', x: x + 112 - U / 2, y: mid - U / 2, width: U, height: U })];
      const g = el('g', { class: 'counters-bt-pile', 'data-ref': labels.length > 1 ? `day-${i + 1}` : 'second' }, [txt('counters-bt-label', x + one / 2, y + 12, label), el('rect', { class: 'counters-bt-tray', x: box.x, y: box.y, width: box.w, height: box.h, rx: 10 }), ...ghost, left.tens, left.ones]);
      nodes.push(g);
      return { g, label, box, at: { rod: { x: x + 30, y: mid, rot: 0 }, cube: { x: x + 112, y: mid, rot: 0 } }, left, hit: { rods: hit('rods', x, 84), cubes: hit('cubes', x + 84, one - 84) } };
    });
    return { nodes, refs: { piles } };
  } }];
}

// outline draws the dashed place a piece taken away leaves in its column, round the piece's middle.
export const outline = (kind, p) => kind === 'rod' ? el('rect', { class: 'counters-bt-outline', x: p.x - U / 2, y: p.y - ROD / 2, width: U, height: ROD })
  : el('rect', { class: 'counters-bt-outline', x: p.x - U / 2, y: p.y - U / 2, width: U, height: U });

// scoreboard is the basketball scoreboard over the chart: the first half, the second half, and the game with a slot
// for each column's count. A box's name that is too wide for it takes two lines. The ones slot is as wide as one
// digit, so 10 ones or more leave it empty and stand under the board, where they cannot be read with the tens.
function scoreboard(x, y, w, h, names, word, num) {
  const bw = (w - 16) / 3, box = (i, label) => {
    const bx = x + i * (bw + 8), parts = label.length * word * 0.56 > bw - 10 && label.includes(' ') ? split(label) : [label];
    const lines = parts.map((line, k) => { const t = txt('counters-bt-board-word', bx + bw / 2, y + 6 + (k + 0.5) * word * 1.05, line); t.style.fontSize = `${word}px`; return t; });
    return { bx, nodes: [el('rect', { class: 'counters-bt-board', x: bx, y, width: bw, height: h, rx: 8 }), ...lines] };
  };
  const a = box(0, names.first), b = box(1, names.second), c = box(2, names.game), sy = y + 2 * word * 1.05 + 10, sh = h - (sy - y) - 6, slot = num * 0.75;
  const big = (cx, cy) => { const t = txt('counters-bt-board-num', cx, cy, ''); t.style.fontSize = `${num}px`; return t; };
  const first = big(a.bx + bw / 2, sy + sh / 2), second = big(b.bx + bw / 2, sy + sh / 2);
  const tensX = c.bx + bw / 2 - slot / 2 - 3, onesX = c.bx + bw / 2 + slot / 2 + 3;
  const onesBox = el('rect', { class: 'counters-bt-slot', x: onesX - slot / 2, y: sy, width: slot, height: sh, rx: 3 });
  const spill = txt('counters-bt-spill', onesX, y + h + word * 0.8, ''); spill.style.fontSize = `${word * 1.2}px`;
  const refs = { first, second, tens: big(tensX, sy + sh / 2), ones: big(onesX, sy + sh / 2), onesBox, spill };
  first.setAttribute('data-ref', 'first'); second.setAttribute('data-ref', 'second');
  const g = el('g', { class: 'counters-bt-scoreboard' }, [...a.nodes, ...b.nodes, ...c.nodes, first, second,
    el('rect', { class: 'counters-bt-slot', x: tensX - slot / 2, y: sy, width: slot, height: sh, rx: 3 }), onesBox, refs.tens, refs.ones, spill]);
  return { g, refs };
}
// split breaks a name at the space nearest its middle.
const split = label => { const at = [...label].map((ch, i) => ch === ' ' ? i : -1).filter(i => i >= 0).sort((p, q) => Math.abs(p - label.length / 2) - Math.abs(q - label.length / 2))[0]; return [label.slice(0, at), label.slice(at + 1)]; };

// A star sticker, and a sheet of ten stars in a row, held where a rod holds its cubes, so a cut sheet's stars glide out
// of it into the stickers column.
const STAR = (r = U * 0.46) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; return `${(q * Math.cos(a)).toFixed(2)},${(q * Math.sin(a)).toFixed(2)}`; }).join(' ');
export const starGlyph = (hit = 44) => [el('rect', { class: 'counters-bt-hit', x: -hit / 2, y: -hit / 2, width: hit, height: hit }), el('polygon', { class: 'counters-bt-star', points: STAR() })];
export function sheetGlyph() {
  const stars = Array.from({ length: 10 }, (_, i) => el('polygon', { class: 'counters-bt-star', points: STAR(), transform: `translate(0 ${-ROD / 2 + (i + 0.5) * U})` }));
  return { nodes: [el('rect', { class: 'counters-bt-hit', x: -PITCH / 2, y: -ROD / 2 - 8, width: PITCH, height: ROD + 16 }), el('rect', { class: 'counters-bt-sheet', x: -U * 0.6, y: -ROD / 2 - 2, width: U * 1.2, height: ROD + 4, rx: 3 }), ...stars] };
}

// under sets the ways of block b under the ways of block a, as one block, so a narrow stage keeps the order.
export function under(a, b, gap = 24) {
  return a.flatMap(wa => b.map(wb => {
    const w = Math.max(wa.w, wb.w);
    return { w, h: wa.h + gap + wb.h, draw(x, y) {
      const da = wa.draw(x + (w - wa.w) / 2, y), db = wb.draw(x + (w - wb.w) / 2, y + wa.h + gap);
      return { nodes: [...da.nodes, ...db.nodes], front: [...(da.front ?? []), ...(db.front ?? [])], refs: { ...da.refs, ...db.refs } };
    } };
  }));
}
