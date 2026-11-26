// The drawings of the measure family: the objects that lie on the bench, the things that stand on the floor, the
// sofa and the doorway of the rooms, the pin of a fixed object, the letter of an object and the ruler. Each drawing
// is to scale from the pixels it is given, so every scene of the family draws a length the same way.
import { svg as el } from '../../kit/dom.js';

export const txt = (cls, x, y, s = '') => { const t = el('text', { class: cls, x, y }); t.textContent = s; return t; };
const f = n => Math.round(n * 100) / 100;
const poly = pts => `M ${pts.map(p => `${f(p.x)} ${f(p.y)}`).join(' L ')} Z`;

// The most a bent object turns from straight, in radians. Its other end then reaches about four fifths as far.
export const BEND = 0.9;

// meander gives the middle line of an object of length len that is bent by bend, from 0 for straight to 1 for
// fully bent. The line turns from side to side in waves of about wave pixels, and its length along the bends stays
// len, so a bent object keeps its length. Each point has its x from the start end, its y round 0 and its turn a.
export function meander(len, bend, wave, steps = 72) {
  const waves = Math.max(1, Math.round(len / wave)), turn = s => BEND * bend * Math.sin(2 * Math.PI * waves * s / len);
  const pts = [{ x: 0, y: 0, a: 0 }], ds = len / steps;
  for (let i = 1; i <= steps; i++) {
    const a = turn((i - 0.5) * ds), p = pts[i - 1];
    pts.push({ x: p.x + Math.cos(a) * ds, y: p.y + Math.sin(a) * ds, a: turn(i * ds) });
  }
  const mid = pts.reduce((sum, p) => sum + p.y, 0) / pts.length;
  return pts.map(p => ({ ...p, y: p.y - mid }));
}
// reachOf gives how far the other end of a line lies from its start end along the place.
export const reachOf = pts => pts[pts.length - 1].x;

// band gives the outline of a strip of half width half(t) round a middle line, t from 0 at the start end to 1 at
// the other end. A forked end has a notch of depth fork cut into it, as a ribbon's ends.
function band(pts, half, fork = 0) {
  const n = pts.length - 1, side = (p, i, sgn) => { const h = half(i / n) * sgn; return { x: p.x - Math.sin(p.a) * h, y: p.y + Math.cos(p.a) * h }; };
  const left = pts.map((p, i) => side(p, i, -1)), right = pts.map((p, i) => side(p, i, 1));
  const inward = (p, d) => ({ x: p.x + Math.cos(p.a) * d, y: p.y + Math.sin(p.a) * d });
  const ends = fork ? [[inward(pts[n], -fork)], [inward(pts[0], fork)]] : [[], []];
  return poly([...left, ...ends[0], ...right.reverse(), ...ends[1]]);
}

// The objects of the bench lie with their start end at 0 and their middle line on y = 0, and reach len pixels to
// the right. th is how thick they are drawn. A ribbon and a snake can bend, and the others stay straight.
const STRAIGHT = {
  pencil(len, th) {
    const e = Math.min(th * 0.7, len * 0.12), m = Math.min(th * 0.4, len * 0.06), tip = Math.min(th * 1.2, len * 0.22), h = th / 2;
    return [
      el('rect', { class: 'measure-eraser', x: 0, y: -h, width: e + 2, height: th, rx: th * 0.18 }),
      el('rect', { class: 'measure-metal', x: e, y: -h, width: m, height: th }),
      el('rect', { class: 'measure-body', x: e + m, y: -h, width: len - tip - e - m, height: th }),
      el('path', { class: 'measure-facet', d: `M ${f(e + m)} ${f(-th / 6)} H ${f(len - tip)} M ${f(e + m)} ${f(th / 6)} H ${f(len - tip)}` }),
      el('path', { class: 'measure-bare', d: poly([{ x: len - tip, y: -h }, { x: len, y: 0 }, { x: len - tip, y: h }]) }),
      el('path', { class: 'measure-lead', d: poly([{ x: len - tip * 0.32, y: -h * 0.32 }, { x: len, y: 0 }, { x: len - tip * 0.32, y: h * 0.32 }]) }),
    ];
  },
  crayon(len, th) {
    const tip = Math.min(th * 1.1, len * 0.25), h = th / 2, w0 = len * 0.22, w1 = len - tip - len * 0.12;
    return [
      el('rect', { class: 'measure-body', x: 0, y: -h, width: len - tip + 1, height: th, rx: th * 0.22 }),
      el('rect', { class: 'measure-wrap', x: w0, y: -h, width: Math.max(0, w1 - w0), height: th }),
      el('path', { class: 'measure-body', d: poly([{ x: len - tip, y: -h }, { x: len - tip * 0.25, y: -h * 0.3 }, { x: len, y: -h * 0.2 }, { x: len, y: h * 0.2 }, { x: len - tip * 0.25, y: h * 0.3 }, { x: len - tip, y: h }]) }),
    ];
  },
  stick(len, th) {
    const h = th * 0.42;
    return [
      el('rect', { class: 'measure-body', x: 0, y: -h, width: len, height: 2 * h, rx: h }),
      el('path', { class: 'measure-grain', d: `M ${f(h)} ${f(-h * 0.25)} H ${f(len * 0.55)} M ${f(len * 0.4)} ${f(h * 0.35)} H ${f(len - h)}` }),
      el('ellipse', { class: 'measure-knot', cx: f(len * 0.3), cy: f(-h * 0.1), rx: f(h * 0.5), ry: f(h * 0.3) }),
      el('ellipse', { class: 'measure-knot', cx: f(len * 0.72), cy: f(h * 0.15), rx: f(h * 0.4), ry: f(h * 0.25) }),
    ];
  },
  straw(len, th) {
    const h = th * 0.24, gap = Math.max(4, th * 0.3);
    return [
      el('rect', { class: 'measure-straw', x: 0, y: -h, width: len, height: 2 * h, rx: h * 0.4 }),
      el('line', { class: 'measure-stripes', x1: 0, y1: 0, x2: f(len), y2: 0, 'stroke-width': f(2 * h), 'stroke-dasharray': `${f(gap)} ${f(gap)}` }),
      el('rect', { class: 'measure-edge', x: 0, y: -h, width: len, height: 2 * h, rx: h * 0.4 }),
    ];
  },
  board: (len, th) => board(len, th * 1.3),
  // A hand lies flat with its thumb against the others, so it reaches 10 cm across from side to side.
  hand(len, th) {
    // The palm across the bench, the four fingers side by side above it and the thumb against the first of them.
    // The four fingers end at the hand's right side, so the hand reaches exactly its length.
    const fw = len * 0.86 / (3 * 1.08 + 0.95), palm = th * 0.75;
    return [
      ...[0, 1, 2, 3].map(j => el('rect', { class: 'measure-palm measure-hand-flat', x: f(len * 0.14 + j * fw * 1.08), y: f(-palm / 2 - th * (j === 1 || j === 2 ? 1.05 : 0.85)), width: f(fw * 0.95), height: f(th * 1.1), rx: f(fw * 0.45) })),
      el('rect', { class: 'measure-palm measure-hand-flat', x: 0, y: f(-palm / 2 - th * 0.15), width: f(len * 0.2), height: f(palm * 0.9), rx: f(len * 0.08) }),
      el('rect', { class: 'measure-palm measure-hand-flat', x: f(len * 0.12), y: f(-palm / 2), width: f(len * 0.88), height: f(palm), rx: f(palm * 0.35) }),
    ];
  },
  scarf(len, th) {
    const h = th * 0.42, fringe = Math.min(8, len * 0.06);
    return [
      el('rect', { class: 'measure-body', x: f(fringe), y: f(-h), width: f(len - 2 * fringe), height: f(2 * h), rx: 2 }),
      el('path', { class: 'measure-stripes-scarf', d: Array.from({ length: Math.max(2, Math.floor(len / 30)) }, (_, i) => `M ${f(fringe + (i + 1) * (len - 2 * fringe) / (Math.max(2, Math.floor(len / 30)) + 1))} ${f(-h)} v ${f(2 * h)}`).join(' ') }),
      el('path', { class: 'measure-fringe', d: [-0.6, -0.2, 0.2, 0.6].map(y => `M 0 ${f(y * h)} h ${f(fringe)} M ${f(len)} ${f(y * h)} h ${f(-fringe)}`).join(' ') }),
    ];
  },
  cloth(len, th) {
    const h = th * 0.55;
    return [el('rect', { class: 'measure-body', x: 0, y: f(-h), width: f(len), height: f(2 * h) }), el('path', { class: 'measure-weave', d: `M 0 ${f(-h * 0.4)} H ${f(len)} M 0 ${f(h * 0.4)} H ${f(len)}` })];
  },
  carrot(len, th) {
    const h = th * 0.5, top = Math.min(th * 1.1, len * 0.25);
    return [
      el('path', { class: 'measure-leaf-green', d: `M ${f(top * 0.2)} 0 l ${f(-top)} ${f(-h * 0.9)} M ${f(top * 0.2)} 0 l ${f(-top * 0.9)} ${f(h * 0.2)} M ${f(top * 0.2)} 0 l ${f(-top * 0.8)} ${f(h)}` }),
      el('path', { class: 'measure-body', d: `M ${f(top * 0.2)} ${f(-h)} Q ${f(len * 0.6)} ${f(-h * 0.7)} ${f(len)} 0 Q ${f(len * 0.6)} ${f(h * 0.7)} ${f(top * 0.2)} ${f(h)} Z` }),
      el('path', { class: 'measure-grain', d: `M ${f(len * 0.3)} ${f(-h * 0.6)} l 0 ${f(h * 0.4)} M ${f(len * 0.55)} ${f(h * 0.5)} l 0 ${f(-h * 0.35)}` }),
    ];
  },
  spoon(len, th) {
    const bowl = Math.min(len * 0.32, th * 1.6), h = th * 0.42;
    return [
      el('rect', { class: 'measure-body', x: 0, y: f(-h * 0.35), width: f(len - bowl + 2), height: f(h * 0.7), rx: f(h * 0.35) }),
      el('ellipse', { class: 'measure-body', cx: f(len - bowl / 2), cy: 0, rx: f(bowl / 2), ry: f(h * 1.1) }),
    ];
  },
  feather(len, th) {
    const h = th * 0.55;
    return [
      el('path', { class: 'measure-body', d: `M ${f(len * 0.12)} 0 Q ${f(len * 0.5)} ${f(-h * 1.3)} ${f(len)} 0 Q ${f(len * 0.5)} ${f(h * 1.1)} ${f(len * 0.12)} 0 Z` }),
      el('path', { class: 'measure-quill', d: `M 0 0 L ${f(len)} 0` }),
    ];
  },
  leaf(len, th) {
    const h = th * 0.6;
    return [
      el('path', { class: 'measure-body', d: `M ${f(len * 0.15)} 0 Q ${f(len * 0.55)} ${f(-h * 1.4)} ${f(len)} 0 Q ${f(len * 0.55)} ${f(h * 1.4)} ${f(len * 0.15)} 0 Z` }),
      el('path', { class: 'measure-quill', d: `M 0 0 L ${f(len * 0.95)} 0` }),
    ];
  },
  fingernail: (len, th) => fingertip(len, th),
  // A book and a box stand on the bench and are drawn from the front with their top showing, so their width runs
  // across them from one side to the other.
  book(len, th) {
    const h = th / 2, d = th * 0.35, spine = Math.min(th * 0.35, len * 0.1);
    return [
      el('path', { class: 'measure-pages', d: poly([{ x: 0, y: -h }, { x: d, y: -h - d }, { x: len + d, y: -h - d }, { x: len, y: -h }]) }),
      el('path', { class: 'measure-side', d: poly([{ x: len, y: -h }, { x: len + d, y: -h - d }, { x: len + d, y: h - d }, { x: len, y: h }]) }),
      el('rect', { class: 'measure-body', x: 0, y: -h, width: len, height: th }),
      el('rect', { class: 'measure-spine', x: 0, y: -h, width: spine, height: th }),
      el('path', { class: 'measure-title', d: `M ${f(len * 0.35)} ${f(-h * 0.35)} H ${f(len * 0.8)} M ${f(len * 0.42)} ${f(-h * 0.05)} H ${f(len * 0.73)}` }),
    ];
  },
  box(len, th) {
    const h = th / 2, d = th * 0.4;
    return [
      el('path', { class: 'measure-top', d: poly([{ x: 0, y: -h }, { x: d, y: -h - d }, { x: len + d, y: -h - d }, { x: len, y: -h }]) }),
      el('path', { class: 'measure-side', d: poly([{ x: len, y: -h }, { x: len + d, y: -h - d }, { x: len + d, y: h - d }, { x: len, y: h }]) }),
      el('rect', { class: 'measure-body', x: 0, y: -h, width: len, height: th }),
      el('path', { class: 'measure-flap', d: `M ${f(len / 2 + d / 2)} ${f(-h - d)} L ${f(len / 2)} ${f(-h)}` }),
      el('rect', { class: 'measure-tape', x: f(len * 0.46), y: -h, width: f(len * 0.08), height: f(th * 0.3) }),
    ];
  },
};
// How thick each object is drawn, as a share of the thickness of a ribbon. A book and a box standing on the bench
// fill most of their place, so they read as a book and a box.
export const THICK = { book: 'place', box: 'place' };

// benchThing draws an object of the bench. set bends a ribbon or a snake by bend, from 0 to 1, and gives how far
// its other end then reaches, and middle gives the point halfway along it, where its letter goes.
export function benchThing(kind, len, th) {
  const g = el('g', { class: `measure-shape measure-${kind}` });
  if (STRAIGHT[kind]) {
    g.append(...STRAIGHT[kind](len, th));
    return { g, set: () => len, middle: () => ({ x: len / 2, y: 0 }) };
  }
  const body = el('path', { class: 'measure-body' }), extra = kind === 'snake' ? [el('path', { class: 'measure-scales' }), el('ellipse', { class: 'measure-head' }), el('circle', { class: 'measure-eye' })] : [el('path', { class: 'measure-crease' })];
  g.append(body, ...extra);
  let pts = meander(len, 0, th * 2.8);
  const set = bend => {
    pts = meander(len, bend, th * 2.8);
    const line = `M ${pts.map(p => `${f(p.x)} ${f(p.y)}`).join(' L ')}`, end = pts[pts.length - 1];
    if (kind === 'ribbon') {
      body.setAttribute('d', band(pts, () => th * 0.4, th * 0.28));
      extra[0].setAttribute('d', line);
    } else {
      const rx = th * 0.62, ry = th * 0.42, c = { x: end.x - Math.cos(end.a) * rx, y: end.y - Math.sin(end.a) * rx };
      body.setAttribute('d', band(pts.slice(0, -2), t => th * 0.32 * Math.min(1, 0.25 + t * 4)));
      extra[0].setAttribute('d', line);
      extra[1].setAttribute('transform', `translate(${f(c.x)} ${f(c.y)}) rotate(${f(end.a * 180 / Math.PI)})`);
      extra[1].setAttribute('rx', f(rx)); extra[1].setAttribute('ry', f(ry));
      extra[2].setAttribute('cx', f(c.x + Math.cos(end.a) * rx * 0.35 - Math.sin(end.a) * ry * 0.4)); extra[2].setAttribute('cy', f(c.y + Math.sin(end.a) * rx * 0.35 + Math.cos(end.a) * ry * 0.4)); extra[2].setAttribute('r', f(th * 0.07 + 1));
    }
    return reachOf(pts);
  };
  set(0);
  return { g, set, middle: () => pts[Math.floor(pts.length / 2)] };
}

// The things of the floor stand with their foot at 0, 0 and reach h pixels up. WIDE gives each one's width as a
// share of its height, and its widest in cm times k, the pixels of a centimetre.
export const WIDE = { child: [0.34, 60], plant: [0.5, 45], tower: [0.3, 24], bottle: [0.32, 14] };
export const widthOf = (kind, h, k) => Math.min(h * WIDE[kind][0], WIDE[kind][1] * k);
const STANDING = {
  child(h, w) {
    const r = h * 0.085, leg = h * 0.46, body = h * 0.34, hip = -leg, neck = hip - body, sh = w * 0.27;
    return [
      el('rect', { class: 'measure-legs', x: f(-w * 0.22), y: f(hip - 2), width: f(w * 0.2), height: f(leg + 2), rx: 3 }),
      el('rect', { class: 'measure-legs', x: f(w * 0.02), y: f(hip - 2), width: f(w * 0.2), height: f(leg + 2), rx: 3 }),
      el('path', { class: 'measure-arm', d: `M ${f(-sh)} ${f(neck + body * 0.15)} L ${f(-w * 0.42)} ${f(hip + body * 0.1)} M ${f(sh)} ${f(neck + body * 0.15)} L ${f(w * 0.42)} ${f(hip + body * 0.1)}` }),
      el('rect', { class: 'measure-body', x: f(-w * 0.29), y: f(neck), width: f(w * 0.58), height: f(body), rx: f(w * 0.14) }),
      el('rect', { class: 'measure-skin', x: f(-r * 0.35), y: f(neck - r * 0.5), width: f(r * 0.7), height: f(r * 0.7) }),
      el('circle', { class: 'measure-skin', cx: 0, cy: f(-h + r), r: f(r) }),
      el('path', { class: 'measure-hair', d: `M ${f(-r)} ${f(-h + r * 0.9)} A ${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(-h + r * 0.9)} Q 0 ${f(-h + r * 0.45)} ${f(-r)} ${f(-h + r * 0.9)} Z` }),
    ];
  },
  plant(h, w) {
    const pot = h * 0.3;
    return [
      el('path', { class: 'measure-stem', d: `M 0 ${f(-pot)} V ${f(-h * 0.92)}` }),
      el('ellipse', { class: 'measure-leaf', cx: f(-w * 0.22), cy: f(-h * 0.55), rx: f(w * 0.24), ry: f(h * 0.08), transform: `rotate(-25 ${f(-w * 0.22)} ${f(-h * 0.55)})` }),
      el('ellipse', { class: 'measure-leaf', cx: f(w * 0.22), cy: f(-h * 0.7), rx: f(w * 0.24), ry: f(h * 0.08), transform: `rotate(25 ${f(w * 0.22)} ${f(-h * 0.7)})` }),
      el('ellipse', { class: 'measure-leaf', cx: 0, cy: f(-h * 0.9), rx: f(w * 0.12), ry: f(h * 0.1) }),
      el('path', { class: 'measure-pot', d: poly([{ x: -w * 0.32, y: -pot }, { x: w * 0.32, y: -pot }, { x: w * 0.24, y: 0 }, { x: -w * 0.24, y: 0 }]) }),
    ];
  },
  tower(h, w) {
    const n = Math.max(2, Math.round(h / (w * 0.9))), b = h / n;
    return Array.from({ length: n }, (_, i) => el('rect', { class: `measure-block measure-block-${i % 2}`, x: f(-w / 2), y: f(-(i + 1) * b), width: f(w), height: f(b), rx: 2 }));
  },
  bottle(h, w) {
    const neck = h * 0.28, cap = h * 0.08;
    return [
      el('rect', { class: 'measure-body', x: f(-w / 2), y: f(-h + neck + cap), width: f(w), height: f(h - neck - cap), rx: f(w * 0.25) }),
      el('rect', { class: 'measure-body', x: f(-w * 0.2), y: f(-h + cap), width: f(w * 0.4), height: f(neck + w * 0.2) }),
      el('rect', { class: 'measure-cap', x: f(-w * 0.24), y: f(-h), width: f(w * 0.48), height: f(cap), rx: 2 }),
      el('rect', { class: 'measure-label', x: f(-w / 2), y: f(-h * 0.45), width: f(w), height: f(h * 0.18) }),
    ];
  },
};
export const standing = (kind, h, k) => el('g', { class: `measure-shape measure-${kind}` }, STANDING[kind](h, widthOf(kind, h, k)));

// sofaTop draws a sofa seen from above, w from arm to arm and d from front to back, its back along the top edge, an
// arm at each end and its seat cushions between them.
export function sofaTop(w, d) {
  const arm = Math.min(w * 0.1, d * 0.28), back = d * 0.28, n = w > d * 1.5 ? 3 : 2, cw = (w - 2 * arm) / n;
  return el('g', { class: 'measure-shape measure-sofa' }, [
    el('rect', { class: 'measure-body', x: 0, y: 0, width: f(w), height: f(d), rx: f(Math.min(10, d * 0.12)) }),
    el('rect', { class: 'measure-sofa-back', x: f(arm), y: 0, width: f(w - 2 * arm), height: f(back), rx: 3 }),
    el('rect', { class: 'measure-sofa-arm', x: 0, y: 0, width: f(arm), height: f(d), rx: f(Math.min(8, arm / 2)) }),
    el('rect', { class: 'measure-sofa-arm', x: f(w - arm), y: 0, width: f(arm), height: f(d), rx: f(Math.min(8, arm / 2)) }),
    ...Array.from({ length: n }, (_, c) => el('rect', { class: 'measure-sofa-seat', x: f(arm + c * cw + 2), y: f(back + 2), width: f(cw - 4), height: f(d - back - 4), rx: 3 })),
  ]);
}

// pin draws the pin at the middle of a fixed object.
export const pin = (x, y, r = 7) => el('g', { class: 'measure-pin', transform: `translate(${f(x)} ${f(y)})` }, [
  el('circle', { class: 'measure-pin-head', r }), el('circle', { class: 'measure-pin-shine', cx: -r * 0.3, cy: -r * 0.3, r: r * 0.35 })]);
// tag draws the letter of an object in a disc, so two objects of one kind differ by more than their colour.
export const tag = (letter, r = 10) => el('g', { class: 'measure-tag' }, [el('circle', { r }), txt('measure-tag-text', 0, 0, letter)]);

// rulerMarks gives the marks of a ruler from the number first to the number last, k pixels apart: each mark's
// number, its x from the first mark, whether it is a long mark (every fifth) and whether its number shows. numbers
// is auto for a number at every mark while the marks stand 20px apart or more, else at every fifth, a list of the
// numbers to show, or none.
export function rulerMarks(first, last, k, numbers = 'auto') {
  const shows = n => numbers === 'none' ? false : Array.isArray(numbers) ? numbers.includes(n) : k >= 20 || n % 5 === 0;
  return Array.from({ length: last - first + 1 }, (_, i) => { const n = first + i; return { n, x: i * k, long: n % 5 === 0, shows: shows(n) }; });
}
// ruler draws a ruler whose first mark stands at 0, 0 on its top edge. edges names the edges that carry marks and
// numbers, top, bottom or both, and room is the wood before the first mark and after the last. A ruler whose first
// number is above 0 is drawn broken off at its left edge. write turns a number into its words.
export function ruler({ first = 0, last, k, edges = ['top'], numbers = 'auto', room = 10, write = String, height, at = null, cls = '', numbersOnce = false }) {
  const both = edges.length > 1, h = height ?? (both ? 64 : 44), x0 = -room, x1 = (last - first) * k + room;
  const marks = rulerMarks(first, last, k, numbers).filter(m => !at || at.includes(m.n));
  const edge = first > 0 ? `L ${f(x0)} ${f(h * 0.75)} L ${f(x0 + 6)} ${f(h * 0.5)} L ${f(x0)} ${f(h * 0.25)}` : '';
  const nodes = [el('path', { class: 'measure-ruler', d: `M ${f(x0)} 0 H ${f(x1)} V ${f(h)} H ${f(x0)} ${edge} Z` })];
  for (const side of edges) {
    const y = side === 'top' ? 0 : h, dir = side === 'top' ? 1 : -1;
    for (const m of marks) {
      const len = m.long ? 14 : 8;
      nodes.push(el('line', { class: `measure-mark${m.long ? ' measure-mark-long' : ''}`, x1: f(m.x), y1: y, x2: f(m.x), y2: f(y + dir * len) }));
      // With little wood past the last mark, its number ends at the mark, so the ruler's edge leaves it whole.
      const tight = m.n === last && room < 8;
      if (m.shows && (!numbersOnce || side === edges[0])) nodes.push(txt(`measure-ruler-num${tight ? ' measure-tape-num-end' : ''}`, f(m.x - (tight ? 1 : 0)), f(y + dir * 24), write(m.n)));
    }
  }
  return el('g', { class: `measure-ruler-g ${cls}`.trim() }, nodes);
}

// posts draws a space of the bench seen from above round y = 0: two posts in the ground whose inner faces stand w
// pixels apart, the start post's inner face at 0. A doorway adds a piece of wall beyond each post. p is the height of
// the place.
export function posts(kind, w, p) {
  const s = Math.min(12, p * 0.24), h = kind === 'doorway' ? p * 0.7 : s * 1.4, wall = kind === 'doorway' ? [
    el('rect', { class: 'measure-wall-stub', x: f(-s - 24), y: f(-h / 2 + 4), width: 24, height: f(h - 8) }),
    el('rect', { class: 'measure-wall-stub', x: f(w + s), y: f(-h / 2 + 4), width: 24, height: f(h - 8) })] : [];
  return el('g', { class: `measure-shape measure-${kind}` }, [
    el('line', { class: 'measure-gap', x1: 0, y1: 0, x2: f(w), y2: 0 }), ...wall,
    el('rect', { class: 'measure-post', x: f(-s), y: f(-h / 2), width: f(s), height: f(h), rx: 2 }),
    el('rect', { class: 'measure-post', x: f(w), y: f(-h / 2), width: f(s), height: f(h), rx: 2 }),
  ]);
}
// ball draws a ball of string of radius r round 0, 0.
export const ball = r => el('g', { class: 'measure-yarn' }, [el('circle', { r }),
  el('path', { d: `M ${-r * 0.8} ${-r * 0.3} Q 0 ${-r * 0.9} ${r * 0.8} ${-r * 0.3} M ${-r * 0.9} ${r * 0.15} Q 0 ${-r * 0.4} ${r * 0.9} ${r * 0.15} M ${-r * 0.7} ${r * 0.6} Q 0 ${r * 0.1} ${r * 0.7} ${r * 0.6}` })]);
// ring draws the ring round an object of length len and thickness th that the reader picked.
export const ring = (len, th) => el('rect', { class: 'measure-ring', x: -8, y: f(-th / 2 - 8), width: f(len + 16), height: f(th + 16), rx: 10, display: 'none' });

// rug draws a rug seen from above, len pixels long and th thick, with a fringe at both ends.
export function rug(len, th) {
  const h = th / 2, fringe = Math.min(6, len * 0.04);
  const tassels = Array.from({ length: 5 }, (_, i) => -h + (i + 0.5) * th / 5).map(y => `M 0 ${f(y)} h ${f(fringe)} M ${f(len)} ${f(y)} h ${f(-fringe)}`).join(' ');
  return el('g', { class: 'measure-shape measure-rug' }, [
    el('rect', { class: 'measure-body', x: fringe, y: -h, width: f(len - 2 * fringe), height: th, rx: 3 }),
    el('rect', { class: 'measure-rug-edge', x: f(fringe + 4), y: f(-h + 4), width: f(Math.max(0, len - 2 * fringe - 8)), height: f(th - 8), rx: 2 }),
    el('path', { class: 'measure-fringe', d: tassels }),
  ]);
}

// unitHeight gives how tall a unit is drawn in its row, w pixels long: a cube is square up to 22px and then keeps its
// height, as a clip keeps its own.
export const unitHeight = (unit, w) => ({ cube: Math.min(w, 22), clip: 9, 'large-clip': 12, pencil: 10 })[unit] ?? Math.min(30, w * 0.42);
// unitShape draws a unit laid in a row, w pixels long round y = 0 from x = 0: a paper clip, a large clip or a pencil.
export function unitShape(unit, w) {
  if (unit === 'cube') { const h = unitHeight(unit, w); return el('g', { class: 'measure-cube' }, [el('rect', { x: 0.5, y: f(-h / 2 + 0.5), width: f(w - 1), height: f(h - 1), rx: 1.5 })]); }
  if (unit === 'hand-span-a' || unit === 'hand-span-b') return hand(w, unit === 'hand-span-a' ? 'a' : 'b');
  if (unit === 'pencil') return el('g', { class: 'measure-shape measure-pencil measure-unit measure-kind-pencil' }, STRAIGHT.pencil(w, 10));
  const h = unit === 'large-clip' ? 12 : 9, r = h / 2, i = 2.2;
  // A clip is a wire bent in two loops, the inner one shorter, seen from above.
  const d = `M ${f(w - r)} ${f(-r)} H ${f(r)} A ${f(r)} ${f(r)} 0 0 0 ${f(r)} ${f(r)} H ${f(w - r - i)} A ${f(r - i)} ${f(r - i)} 0 0 0 ${f(w - r - i)} ${f(-r + 2 * i)} H ${f(r + i * 2)}`;
  return el('g', { class: `measure-clip${unit === 'large-clip' ? ' measure-clip-large' : ''}` }, [el('rect', { class: 'measure-clip-hit', x: 0, y: f(-r - 2), width: f(w), height: f(h + 4) }), el('path', { d })]);
}
// pileShape draws the pile a unit is taken from round 0, 0: a box of clips or a cup of pencils.
export function pileShape(unit) {
  if (unit === 'cube') return el('g', { class: 'measure-box-of-cubes' }, [el('rect', { class: 'measure-clip-box', x: -20, y: -14, width: 40, height: 28, rx: 4 }),
    ...[[-12, -6], [-2, -6], [8, -6], [-7, 3], [3, 3]].map(([x, y]) => el('rect', { class: 'measure-cube-top', x, y, width: 8, height: 8, rx: 1 }))]);
  if (unit === 'hand-span-a' || unit === 'hand-span-b') return el('g', { transform: 'translate(-26 4)' }, [hand(52, unit === 'hand-span-a' ? 'a' : 'b')]);
  if (unit === 'pencil') return el('g', { class: 'measure-cup' }, [
    el('rect', { class: 'measure-pencil-top', x: -10, y: -24, width: 5, height: 14 }), el('rect', { class: 'measure-pencil-top', x: -2, y: -27, width: 5, height: 16 }), el('rect', { class: 'measure-pencil-top', x: 6, y: -23, width: 5, height: 13 }),
    el('path', { class: 'measure-cup-body', d: 'M -15 -12 H 15 L 12 18 H -12 Z' })]);
  // A shallow open box seen from above, its rim and its floor, with clips lying in it.
  const clip = (x, y, a) => el('g', { transform: `translate(${x} ${y}) rotate(${a})` }, [unitShape('clip', 16)]);
  return el('g', { class: 'measure-box-of-clips' }, [el('rect', { class: 'measure-clip-box', x: -22, y: -16, width: 44, height: 32, rx: 3 }),
    el('rect', { class: 'measure-clip-box-floor', x: -18, y: -12, width: 36, height: 24, rx: 2 }), clip(-15, -6, -8), clip(-4, 2, 6), clip(-12, 7, 14), clip(0, -6, 18)]);
}

// hand draws a hand spread wide from above, w pixels from the tip of the thumb at x = 0 to the tip of the little
// finger, round y = 0, with its letter on the palm. Hand A is drawn a little thinner than hand B.
export function hand(w, who) {
  const h = Math.min(30, w * 0.42) * (who === 'a' ? 0.88 : 1), palm = { x: w * 0.28, y: -h * 0.2, w: w * 0.44, h: h * 0.7 };
  // The thumb reaches to the left end and the little finger to the right end, the three fingers between them up.
  const finger = (x0, y0, x1, y1, t) => el('path', { class: 'measure-finger', d: `M ${f(x0)} ${f(y0)} L ${f(x1)} ${f(y1)}`, 'stroke-width': f(t) });
  const t = Math.max(4, h * 0.22);
  return el('g', { class: `measure-hand measure-hand-${who}` }, [
    finger(palm.x + t, palm.y + palm.h * 0.75, t / 2, h * 0.35, t),
    finger(palm.x + palm.w - t, palm.y + palm.h * 0.7, w - t / 2, h * 0.2, t * 0.85),
    finger(palm.x + palm.w * 0.3, palm.y + 2, palm.x + palm.w * 0.2, -h * 0.5, t),
    finger(palm.x + palm.w * 0.55, palm.y + 2, palm.x + palm.w * 0.55, -h * 0.55, t),
    finger(palm.x + palm.w * 0.8, palm.y + 2, palm.x + palm.w * 0.9, -h * 0.5, t),
    el('rect', { class: 'measure-palm', x: f(palm.x), y: f(palm.y), width: f(palm.w), height: f(palm.h), rx: f(palm.h * 0.35) }),
    txt('measure-hand-letter', f(palm.x + palm.w / 2), f(palm.y + palm.h / 2), who.toUpperCase()),
  ]);
}

// board draws a shelf board from above, len long and th thick, with the grain of its wood.
export const board = (len, th) => [
  el('rect', { class: 'measure-body', x: 0, y: f(-th / 2), width: f(len), height: f(th), rx: 2 }),
  el('path', { class: 'measure-grain', d: `M ${f(len * 0.05)} ${f(-th * 0.15)} C ${f(len * 0.3)} ${f(-th * 0.3)}, ${f(len * 0.5)} ${f(th * 0.05)}, ${f(len * 0.95)} ${f(-th * 0.1)} M ${f(len * 0.1)} ${f(th * 0.22)} C ${f(len * 0.4)} ${f(th * 0.1)}, ${f(len * 0.7)} ${f(th * 0.32)}, ${f(len * 0.9)} ${f(th * 0.2)}` }),
];
// fingertip draws a fingertip lying across the bench from above, its nail len wide at its end, reaching up the place.
export const fingertip = (len, th) => [
  el('path', { class: 'measure-skin', d: `M 0 ${f(th)} V ${f(-th * 0.2)} Q ${f(len / 2)} ${f(-th * 0.9)} ${f(len)} ${f(-th * 0.2)} V ${f(th)} Z` }),
  el('rect', { class: 'measure-nail', x: f(len * 0.1), y: f(-th * 0.45), width: f(len * 0.8), height: f(th * 0.6), rx: f(len * 0.3) }),
];

// door draws a door standing on the floor from the front, w wide and h high, with its handle hy up from its foot.
export function door(w, h, hy) {
  return el('g', { class: 'measure-shape measure-door' }, [
    el('rect', { class: 'measure-door-frame', x: f(-w / 2 - 6), y: f(-h), width: f(w + 12), height: f(h) }),
    el('rect', { class: 'measure-body', x: f(-w / 2), y: f(-h), width: f(w), height: f(h) }),
    el('rect', { class: 'measure-door-panel', x: f(-w / 2 + 10), y: f(-h + 10), width: f(Math.max(0, w - 20)), height: f(Math.max(0, h - hy - 30)), rx: 3 }),
    el('rect', { class: 'measure-handle', x: f(w / 2 - 18), y: f(-hy - 4), width: 14, height: 8, rx: 3, 'data-ref': 'handle' }),
  ]);
}

// cardThing draws a thing of a sorting card in a box w wide and h high round 0, 0. The cards are drawn at one size,
// since a stamp and a bus cannot share a scale.
export function cardThing(kind, w, h) {
  const g = (...kids) => el('g', { class: `measure-obj measure-kind-${kind}` }, kids), lying = (draw, len, th) => el('g', { transform: `rotate(-18) translate(${f(-len / 2)} 0)` }, draw(len, th));
  const wheel = (x, y, r) => el('circle', { class: 'measure-wheel', cx: f(x), cy: f(y), r: f(r) });
  switch (kind) {
    case 'stamp': return g(el('rect', { class: 'measure-stamp', x: f(-h * 0.32), y: f(-h * 0.4), width: f(h * 0.64), height: f(h * 0.8), rx: 2 }), el('circle', { class: 'measure-stamp-mark', r: f(h * 0.16) }));
    case 'key': return g(el('circle', { class: 'measure-key', cx: f(-w * 0.25), r: f(h * 0.2) }), el('path', { class: 'measure-key-shaft', d: `M ${f(-w * 0.1)} 0 H ${f(w * 0.35)} M ${f(w * 0.2)} 0 v ${f(h * 0.15)} M ${f(w * 0.3)} 0 v ${f(h * 0.12)}` }));
    case 'crayon': case 'pencil': case 'spoon': return g(lying(STRAIGHT[kind], w * 0.9, h * 0.3));
    case 'shoe': return g(el('path', { class: 'measure-body', d: `M ${f(-w * 0.4)} ${f(h * 0.25)} V ${f(-h * 0.2)} Q ${f(-w * 0.35)} ${f(-h * 0.35)} ${f(-w * 0.15)} ${f(-h * 0.3)} L ${f(w * 0.05)} ${f(0)} Q ${f(w * 0.4)} ${f(h * 0.02)} ${f(w * 0.42)} ${f(h * 0.25)} Z` }));
    case 'book': return g(el('g', { transform: `translate(${f(-w * 0.3)} 0)` }, STRAIGHT.book(w * 0.6, h * 0.6)));
    case 'door': return g(el('g', { transform: `translate(0 ${f(h / 2)})` }, [door(w * 0.36, h, h * 0.45)]));
    case 'car': return g(el('path', { class: 'measure-body', d: `M ${f(-w * 0.45)} ${f(h * 0.15)} V ${f(-h * 0.02)} L ${f(-w * 0.25)} ${f(-h * 0.08)} L ${f(-w * 0.12)} ${f(-h * 0.3)} H ${f(w * 0.18)} L ${f(w * 0.3)} ${f(-h * 0.08)} L ${f(w * 0.45)} ${f(-h * 0.02)} V ${f(h * 0.15)} Z` }), wheel(-w * 0.25, h * 0.17, h * 0.12), wheel(w * 0.25, h * 0.17, h * 0.12));
    case 'room': return g(el('path', { class: 'measure-room-plan', d: `M ${f(-w * 0.1)} ${f(h * 0.4)} H ${f(-w * 0.4)} V ${f(-h * 0.4)} H ${f(w * 0.4)} V ${f(h * 0.4)} H ${f(w * 0.12)}` }), el('rect', { class: 'measure-body', x: f(-w * 0.32), y: f(-h * 0.32), width: f(w * 0.3), height: f(h * 0.2), rx: 2 }));
    case 'bus': return g(el('rect', { class: 'measure-body', x: f(-w * 0.47), y: f(-h * 0.28), width: f(w * 0.94), height: f(h * 0.45), rx: 4 }),
      ...[-0.36, -0.18, 0, 0.18].map(x => el('rect', { class: 'measure-window', x: f(w * x), y: f(-h * 0.22), width: f(w * 0.13), height: f(h * 0.14), rx: 1 })), wheel(-w * 0.3, h * 0.18, h * 0.1), wheel(w * 0.3, h * 0.18, h * 0.1));
    case 'pool': return g(el('rect', { class: 'measure-body', x: f(-w * 0.45), y: f(-h * 0.3), width: f(w * 0.9), height: f(h * 0.6), rx: 3 }), el('path', { class: 'measure-lanes', d: [-0.1, 0.1].map(y => `M ${f(-w * 0.42)} ${f(h * y)} H ${f(w * 0.42)}`).join(' ') }));
    default: return g();
  }
}

// sayLine writes a line of words into a text t, on two lines split at a space when one line is wider than w at the
// figure's scale. A line said already is left as it is.
export function sayLine(t, text, w, scale = 1) {
  if (t.dataset.said === text) return;
  t.dataset.said = text;
  const x = t.getAttribute('x');
  if (text.length * 8.6 / scale <= w) { t.textContent = text; return; }
  const cut = text.lastIndexOf(' ', Math.ceil(text.length / 2) + 4), lines = cut > 0 ? [text.slice(0, cut), text.slice(cut + 1)] : [text];
  t.replaceChildren(...lines.map((line, j) => { const span = el('tspan', { x, dy: j ? '1.25em' : '-0.62em' }); span.textContent = line; return span; }));
}
