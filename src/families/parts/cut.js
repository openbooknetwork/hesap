// The cut scene: one or two wholes, each a square, a rectangle, a circle or a triangle drawn to scale, with straight
// cut lines across them. The reader drags a line to slide it and a knob at its end to turn it, and a cut settles on
// the nearest whole eighth and the nearest step of 15° when the reader lets go. Only then are its parts counted and
// compared. A button can turn one part round onto the other, to show whether it covers it exactly.
import { opening, partsOf, chordOf, lineOf, normal, eighth, longest, outlineOf, boxOf, grassOf, reachOf, farOf, settle, turnStep, turnTo, fitOf, halve, unhalve, valueOf, wordsOf, writtenOf, measuresOf, inside } from './cut-model.js';
import { drawWhole, drawCutLook, HATCH } from './cut-figures.js';
import driver from './driver.js';
import { svg as el, svgPoint } from '../../kit/dom.js';
import { chip, button, segment, row, check } from '../../kit/panel.js';
import { goalRow, checkState, lock, frozen, restCheck } from '../../kit/goal.js';
import { dice, fresh, another } from '../../kit/random.js';
import { GOALS } from './cut-goals.js';
import { drag } from '../../kit/drag.js';
import { live } from '../../kit/text.js';
import { writtenFraction } from '../../kit/fraction.js';
import { numbers } from '../../kit/format.js';
import { DASH } from '../../kit/written.js';

const KNOB = 22; // The radius of a knob's touch target, in pixels.
const REACH = 34; // How far a knob stands past the edge of its whole.
const GRIP = 44; // The width of a line's touch target.
const MOST = 72, LEAST = 14; // The largest and the smallest unit, in pixels.
const GLIDE = 280, TURN = 620; // How long a cut glides into place and a part turns over.
const BESIDE = 96, BELOW = 112; // The room beside or under a whole for its written fraction.
const LETTERS = ['A', 'B']; // The names of two wholes, written by each, the same on every screen.
let made = 0;

export default function cut({ host, stage, panel, T, lang, moving, motion }) {
  const glides = motion.group(), turns = motion.group(), sweeps = motion.group(), fx = driver(sweeps);
  const hatch = `${HATCH}-${++made}`;
  const svg = el('svg', { class: 'parts-svg parts-cut-svg' });
  stage.appendChild(svg);
  // spec is the page and s its state: the wholes, each with its cuts. geo is the layout in pixels and views the
  // drawn parts of each whole. hot holds the links the reader points at.
  const hot = new Set();
  let spec = null, s = null, geo = null, views = [], chips = [], fitBtn = null, halveBtn = null, shapeSeg = null, paint = null, pending = null, area = { w: 0, h: 0 };
  const int = n => numbers(lang()).int(n);
  new ResizeObserver(() => { const r = svg.getBoundingClientRect(); if (spec && (Math.round(r.width) !== area.w || Math.round(r.height) !== area.h)) build(); }).observe(svg);

  const knobbed = c => c.move === 'turn' || c.move === 'free';
  // layout fits the wholes to the stage at one scale, side by side or one above the other, whichever draws them
  // larger, and leaves room round them for the knobs.
  function layout(W, H) {
    // The knobs stand REACH past a whole's edge. Room the whole keeps for its cuts past its edge holds part of that, so
    // the stage keeps only the rest. The grass round a garden bed holds the knobs, and the stage keeps less again.
    const full = spec.look === 'garden' ? KNOB : s.wholes.some(w => w.cuts.some(knobbed)) ? REACH + KNOB + 4 : 18;
    const kept = Math.min(...s.wholes.map(w => { const b = boxOf(w), r = reachOf(w); return Math.min(b.x0 - r.x0, b.y0 - r.y0); }));
    const first = arrange(W, H, full);
    if (spec.look === 'garden' || full === 18 || !kept) return first;
    const less = Math.max(18, full - first.k * kept), second = arrange(W, H, less);
    return less + second.k * kept >= full ? second : first;
  }
  // arrange lays the wholes out with room pixels kept round them.
  function arrange(W, H, room) {
    const boxes = s.wholes.map(w => spec.look === 'garden' ? grassOf(w) : reachOf(w)), n = boxes.length;
    if (n === 1) {
      // One whole stands in the middle of the stage. Its written fraction goes beside it, and below it on a narrow stage,
      // where the room either side would draw the whole much smaller.
      const b0 = boxes[0], bw = b0.x1 - b0.x0, bh = b0.y1 - b0.y0, w = spec.written;
      const plain = Math.min((W - 2 * room) / bw, (H - 2 * room) / bh);
      const side = w ? Math.min((W - 2 * room - 2 * BESIDE) / bw, (H - 2 * room) / bh) : plain, low = w ? Math.min((W - 2 * room) / bw, (H - 2 * room - BELOW) / bh) : plain;
      const below = !!w && Math.min(MOST, side) < 0.8 * Math.min(MOST, low), k = Math.max(LEAST, Math.min(MOST, below ? low : side)), foot = below ? BELOW : 0;
      const top = (H - foot - bh * k) / 2;
      return { k, mids: [{ x: W / 2 - (b0.x0 + b0.x1) / 2 * k, y: top - b0.y0 * k }], side: true, below };
    }
    // A whole with a written fraction keeps room on its right, and two wholes room above each for its letter.
    const beside = spec.written ? BESIDE : 0, above = n > 1 ? 34 : 0, gap = room * 1.5 + beside;
    const ws = boxes.map(b => b.x1 - b.x0), hs = boxes.map(b => b.y1 - b.y0), sum = a => a.reduce((x, y) => x + y, 0);
    const across = Math.min((W - 2 * room - beside - gap * (n - 1)) / sum(ws), (H - 2 * room - above) / Math.max(...hs));
    const down = Math.min((W - 2 * room - beside) / Math.max(...ws), (H - 2 * room - n * above - room * 1.5 * (n - 1)) / sum(hs));
    // A wide stage keeps two wholes side by side unless that draws them much smaller.
    const side = n === 1 || across >= down || (W >= H && across >= 0.75 * down), k = Math.max(LEAST, Math.min(MOST, side ? across : down));
    const total = side ? { w: sum(ws) * k + gap * (n - 1) + beside, h: Math.max(...hs) * k + above } : { w: Math.max(...ws) * k + beside, h: sum(hs) * k + n * above + room * 1.5 * (n - 1) };
    let x = (W - total.w) / 2, y = (H - total.h) / 2;
    const mids = boxes.map((b, i) => {
      const bw = ws[i] * k, bh = hs[i] * k, left = side ? x : (W - beside - bw) / 2, top = side ? y + above + (total.h - above - bh) / 2 : y + above;
      if (side) x += bw + gap; else y += bh + above + room * 1.5;
      return { x: left - b.x0 * k, y: top - b.y0 * k };
    });
    return { k, mids, side };
  }
  const px = (i, p) => ({ x: geo.mids[i].x + geo.k * p.x, y: geo.mids[i].y + geo.k * p.y });
  const units = (i, p) => ({ x: (p.x - geo.mids[i].x) / geo.k, y: (p.y - geo.mids[i].y) / geo.k });
  const points = (i, poly) => poly.map(p => { const q = px(i, p); return `${q.x.toFixed(2)},${q.y.toFixed(2)}`; }).join(' ');

  // The line a cut lies on now: while the reader drags it or it glides, its live angle and offset, and else its own.
  const lineNow = (w, c) => c.live ? { n: normal(c.live.angle), c: c.live.c } : lineOf(w, c);

  function build() {
    const r = svg.getBoundingClientRect(); area = { w: Math.round(r.width), h: Math.round(r.height) };
    glides.stop(); turns.stop();
    if (!area.w || !area.h) { geo = null; views = []; svg.replaceChildren(); refresh(); return; } // A phone is showing the text.
    svg.setAttribute('viewBox', `0 0 ${area.w} ${area.h}`);
    geo = layout(area.w, area.h);
    const defs = el('defs', {}, [el('pattern', { id: hatch, class: 'parts-hatch', patternUnits: 'userSpaceOnUse', width: 9, height: 9, patternTransform: 'rotate(45)' }, [el('line', { x1: 0, y1: 0, x2: 0, y2: 9 })])]);
    views = s.wholes.map((w, i) => {
      const g = el('g', { class: 'parts-whole', 'data-whole': w.id });
      const shape = drawWhole(spec.look, w, geo.k, px(i, { x: 0, y: 0 }), points(i, outlineOf(w)));
      const partsG = el('g', { class: 'parts-parts' }), fitG = el('g', { class: 'parts-fit' }), cutsG = el('g', { class: 'parts-cuts' });
      g.append(shape.back, partsG, shape.front ?? '', fitG, cutsG);
      const view = { g, shape, partsG, fitG, cutsG, cuts: [], fit: null, written: null, words: null };
      const box = boxOf(w), mid = px(i, { x: 0, y: 0 }), right = px(i, { x: box.x1, y: 0 });
      if (spec.middle) g.append(el('circle', { class: 'parts-middle', cx: mid.x, cy: mid.y, r: 6 }));
      if (s.wholes.length > 1) { const tl = px(i, { x: box.x0, y: box.y0 }); g.append(el('text', { class: 'parts-letter', x: tl.x, y: tl.y - 12 }, [LETTERS[i]])); }
      if (spec.written) {
        view.written = writtenFraction({ refs: { n: two() ? `top-${w.id}` : 'top', d: two() ? `bottom-${w.id}` : 'bottom' } });
        // On a narrow stage the fraction stands under the whole, and beside it elsewhere.
        const foot = px(i, { x: (box.x0 + box.x1) / 2, y: box.y1 });
        if (geo.below) view.written.at(foot.x, foot.y + BELOW / 2 + 12); else view.written.at(right.x + BESIDE / 2 + 4, right.y);
        view.words = geo.below ? el('text', { class: 'parts-words parts-words-under', x: foot.x, y: foot.y + BELOW / 2 }) : el('text', { class: 'parts-words', x: right.x + 12, y: right.y });
        g.append(view.written.el, view.words);
      }
      w.cuts.forEach((c, j) => view.cuts.push(makeCut(i, j)));
      for (const v of view.cuts) cutsG.append(v.g);
      return view;
    });
    svg.replaceChildren(defs, ...views.map(v => v.g));
    for (let i = 0; i < s.wholes.length; i++) { drawParts(i); drawCuts(i); drawFit(i, s.wholes[i].turned ? 1 : 0, s.wholes[i].turned); drawWritten(i); }
    lightFigure();
    refresh();
  }

  const two = () => s.wholes.length > 1;
  // ---------- the parts ----------
  // drawParts draws each part of a whole, filled and hatched where it is shaded. On a page with tap each part is a
  // button the keyboard reaches.
  function drawParts(i) {
    const w = s.wholes[i], view = views[i];
    if (!view) return;
    const parts = partsOf(w);
    view.partsG.replaceChildren(...parts.flatMap((p, j) => {
      const on = w.shaded.includes(j), pts = points(i, p);
      const fill = el('polygon', { class: `parts-part${on ? ' parts-on' : ''}${spec.tap ? ' parts-tap' : ''}`, points: pts, 'data-part': j,
        tabindex: spec.tap ? 0 : null, role: spec.tap ? 'button' : null, 'aria-pressed': spec.tap ? String(on) : null, 'aria-label': spec.tap ? T('part', { n: int(j + 1) }) : null });
      if (spec.tap) fill.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation(); if (still()) return; shade(i, j, null); fill.isConnected || views[i]?.partsG.querySelector(`[data-part="${j}"]`)?.focus(); });
      return on ? [fill, el('polygon', { class: 'parts-part-hatch', points: pts, fill: `url(#${hatch})` })] : [fill];
    }));
  }
  // shade shades part j of whole i or clears it, or sets it to mode, and gives what it set. A part that is shaded
  // pops.
  function shade(i, j, mode) {
    const w = s.wholes[i], was = w.shaded.includes(j), to = mode ?? !was;
    if (to === was) return to;
    w.shaded = to ? [...w.shaded, j].sort((a, b) => a - b) : w.shaded.filter(k => k !== j);
    drawParts(i); drawWritten(i); refresh();
    const node = views[i]?.partsG.querySelector(`[data-part="${j}"]`);
    if (to && node && moving()) fx.pop(node);
    return to;
  }
  // hitOf gives the whole and the part under a place in pixels, or null.
  function hitOf(p) {
    for (let i = 0; i < s.wholes.length; i++) {
      const q = units(i, p), j = partsOf(s.wholes[i]).findIndex(poly => inside(poly, q));
      if (j >= 0) return { i, j };
    }
    return null;
  }
  // A tap on a part shades it or clears it, and a finger that moves on shades or clears each part it crosses the same
  // way.
  svg.addEventListener('pointerdown', e => {
    if (!spec?.tap || !geo || e.button || still()) return;
    const hit = hitOf(svgPoint(svg, e));
    if (!hit) return;
    e.preventDefault();
    try { svg.setPointerCapture(e.pointerId); } catch {} // A pointer that a script made has nothing to capture.
    paint = { id: e.pointerId, mode: shade(hit.i, hit.j, null) };
  });
  svg.addEventListener('pointermove', e => { if (paint?.id !== e.pointerId) return; const hit = hitOf(svgPoint(svg, e)); if (hit) shade(hit.i, hit.j, paint.mode); });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) svg.addEventListener(end, () => { paint = null; });

  // drawWritten writes the shaded parts beside a whole: 1/2, 1/4 or 3/4 as a fraction, two quarters and the whole in
  // words, and nothing while nothing is shaded or the parts are unequal.
  function drawWritten(i) {
    const view = views[i];
    if (!view?.written) return;
    const wr = writtenOf(s.wholes[i]);
    if (view.written.set(wr?.frac ?? null, int) && moving()) fx.flash(view.written.el);
    view.words.textContent = wr?.kit ? T(wr.kit) : '';
  }

  // ---------- the cuts ----------
  // makeCut draws cut j of whole i: the line, a wide grip along it, and a knob at each end of a cut that turns.
  function makeCut(i, j) {
    const c = s.wholes[i].cuts[j], look = drawCutLook(spec.look), slides = c.move === 'slide' || c.move === 'free';
    const grip = el('line', { class: 'parts-grip', 'stroke-width': GRIP, tabindex: slides ? 0 : null, role: slides ? 'slider' : null, 'aria-label': slides ? T('cut-line') : null });
    const knobs = knobbed(c) ? [0, 1].map(() => el('g', { class: 'parts-knob', tabindex: 0, role: 'slider', 'aria-label': T('knob') }, [el('circle', { class: 'parts-knob-pad', r: KNOB }), el('circle', { class: 'parts-knob-dot', r: 10 })])) : [];
    const g = el('g', { class: `parts-cut parts-cut-${c.move}` }, [...look.lines, grip, ...knobs]);
    const v = { g, lines: look.lines, grip, knobs };
    if (slides) slideBy(i, j, grip); else grip.style.pointerEvents = 'none';
    for (const k of knobs) turnBy(i, j, k);
    return v;
  }
  // ends gives the ends of a cut's drawn line in pixels and the middle of its length inside the whole, in units. A
  // line that misses the whole lies beside it, as long as the whole's longest side.
  function ends(i, line, over) {
    const w = s.wholes[i], d = { x: -line.n.y, y: line.n.x }, ch = chordOf(w, line);
    let a, b, mid;
    if (ch) { a = px(i, ch[0]); b = px(i, ch[1]); mid = { x: (ch[0].x + ch[1].x) / 2, y: (ch[0].y + ch[1].y) / 2 }; }
    else { mid = { x: line.n.x * line.c, y: line.n.y * line.c }; const half = longest(w) / 2; a = px(i, { x: mid.x - d.x * half, y: mid.y - d.y * half }); b = px(i, { x: mid.x + d.x * half, y: mid.y + d.y * half }); }
    return { a: { x: a.x - d.x * over, y: a.y - d.y * over }, b: { x: b.x + d.x * over, y: b.y + d.y * over }, mid };
  }
  const overOf = c => knobbed(c) ? REACH : spec.look === 'sandwich' ? 2 : c.move === 'fixed' ? 6 : 12;
  function drawCuts(i) {
    const w = s.wholes[i];
    views[i]?.cuts.forEach((v, j) => {
      const c = w.cuts[j], e = ends(i, lineNow(w, c), overOf(c));
      // A new cut sweeps in from the middle of its length, and a cut taken away pulls back to it.
      if (c.len !== undefined) {
        const m = { x: (e.a.x + e.b.x) / 2, y: (e.a.y + e.b.y) / 2 };
        for (const p of [e.a, e.b]) { p.x = m.x + (p.x - m.x) * c.len; p.y = m.y + (p.y - m.y) * c.len; }
        v.g.style.opacity = c.opacity;
      }
      for (const l of [...v.lines, v.grip]) { l.setAttribute('x1', e.a.x); l.setAttribute('y1', e.a.y); l.setAttribute('x2', e.b.x); l.setAttribute('y2', e.b.y); }
      v.knobs.forEach((k, n) => { const p = n ? e.b : e.a; k.setAttribute('transform', `translate(${p.x} ${p.y})`); });
      const at = c.live ? Math.round(c.live.c / eighth(w)) : c.at;
      v.grip.setAttribute('aria-valuetext', int(at));
      for (const k of v.knobs) k.setAttribute('aria-valuetext', `${int(Math.round(c.live?.angle ?? c.angle))}°`);
    });
  }
  // A cut goes no further than just past its whole's edge.
  const clampC = (w, c, angle) => { const far = farOf(w, angle) * eighth(w); return Math.max(-far, Math.min(far, c)); };
  // Two lines or two knobs can stand closer than their touch targets are wide. A press then takes the cut whose line
  // or knob lies nearest the finger, whichever target it landed on.
  function nearestLine(i, p, j) {
    const w = s.wholes[i];
    let best = j, far = Infinity;
    w.cuts.forEach((c, k) => {
      if (c.move !== 'slide' && c.move !== 'free') return;
      const l = lineOf(w, c), d = Math.abs(p.x * l.n.x + p.y * l.n.y - l.c);
      if (d < far) { far = d; best = k; }
    });
    return best;
  }
  function nearestKnob(i, p, j) {
    const w = s.wholes[i], q = px(i, p);
    let best = j, far = Infinity;
    w.cuts.forEach((c, k) => {
      if (!knobbed(c)) return;
      const e = ends(i, lineOf(w, c), overOf(c));
      for (const end of [e.a, e.b]) { const d = Math.hypot(end.x - q.x, end.y - q.y); if (d < far) { far = d; best = k; } }
    });
    return best;
  }
  // grab readies a cut for the reader's hand: a turned part goes back first, and a cut still gliding stops in place.
  function grab(i, j) {
    glides.stop();
    if (s.wholes[i].turned) turnOver(i);
    const w = s.wholes[i], c = w.cuts[j], l = lineOf(w, c);
    c.live = { angle: c.angle, c: l.c };
  }
  const KEYS = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
  // A drag along the line slides it across the whole and keeps its angle.
  function slideBy(i, j, node) {
    let from = null, cur = j;
    drag(node, {
      point: e => units(i, svgPoint(svg, e)),
      start(p) { if (!geo || still()) return false; glides.stop(); cur = nearestLine(i, p, j); grab(i, cur); from = { p, c: s.wholes[i].cuts[cur].live.c }; },
      move(p) {
        const w = s.wholes[i], c = w.cuts[cur], n = normal(c.live.angle);
        c.live.c = clampC(w, from.c + (p.x - from.p.x) * n.x + (p.y - from.p.y) * n.y, c.live.angle);
        drawCuts(i);
      },
      drop() { place(i, cur); },
    });
    node.addEventListener('keydown', e => {
      const by = KEYS[e.key];
      if (!by) return;
      e.preventDefault(); e.stopPropagation();
      if (still()) return;
      grab(i, j);
      const w = s.wholes[i], c = w.cuts[j];
      c.live.c = clampC(w, (c.at + by) * eighth(w), c.angle);
      place(i, j);
    });
  }
  // A drag of a knob turns the line round the middle of its length inside the whole, or round the middle of the whole
  // for a cut that turns there.
  function turnBy(i, j, node) {
    let pivot = null, cur = j;
    const pivotOf = k => { const w = s.wholes[i], c = w.cuts[k]; return c.move === 'turn' ? { x: 0, y: 0 } : ends(i, lineNow(w, c), 0).mid; };
    drag(node, {
      point: e => units(i, svgPoint(svg, e)),
      start(p) { if (!geo || still()) return false; glides.stop(); cur = nearestKnob(i, p, j); grab(i, cur); pivot = pivotOf(cur); },
      move(p) {
        const w = s.wholes[i], c = w.cuts[cur];
        if (Math.hypot(p.x - pivot.x, p.y - pivot.y) * geo.k < 8) return;
        const to = turnTo(pivot, p);
        c.live = { angle: to.angle, c: clampC(w, to.c, to.angle) };
        drawCuts(i);
      },
      drop() { place(i, cur); },
    });
    node.addEventListener('keydown', e => {
      const by = KEYS[e.key];
      if (!by) return;
      e.preventDefault(); e.stopPropagation();
      if (still()) return;
      grab(i, j);
      const w = s.wholes[i], c = w.cuts[j], to = turnStep(w, c.angle, pivotOf(j), by);
      c.live = { angle: to.angle, c: clampC(w, to.c, to.angle) };
      place(i, j);
    });
  }
  // place settles a cut the reader let go: it glides to the nearest place the scene allows, and then its parts are
  // counted and the readouts follow.
  function place(i, j) {
    const w = s.wholes[i], c = w.cuts[j];
    if (!c.live) return;
    const to = settle(w, c.live, c.move), done = () => { c.angle = to.angle; c.at = to.at; c.live = null; drawCuts(i); drawParts(i); drawFit(i, 0, false); refresh(); };
    // A cut that settles past 180° glides on to it, the cut at 0° the other way round.
    const flip = Math.abs(c.live.angle - to.angle) > 90, goal = { angle: to.angle + (flip ? 180 : 0), c: to.at * eighth(w) * (flip ? -1 : 1) };
    if (!moving() || !geo) return done();
    glides.run(c.live, { ...goal, duration: GLIDE, ease: 'outCubic', onUpdate: () => drawCuts(i) }, done, done);
  }

  // ---------- turning a part round ----------
  // drawFit draws the part right of the cut turned t of the way round the middle, and once it lies on the other part,
  // what sticks out past it or what it leaves bare, outlined and hatched.
  function drawFit(i, t, landed) {
    const view = views[i], w = s.wholes[i];
    if (!view || !spec.fit) return;
    if (!t) { view.fitG.replaceChildren(); view.fit = null; return; }
    const f = fitOf(w), mid = px(i, { x: 0, y: 0 });
    if (!view.fit) {
      view.fit = { place: el('polygon', { class: 'parts-fit-place', points: points(i, f.right) }), part: el('polygon', { class: 'parts-fit-part', points: points(i, f.right) }), mark: el('g', { class: 'parts-fit-mark' }) };
      view.fitG.replaceChildren(view.fit.place, view.fit.part, view.fit.mark);
    }
    view.fit.part.setAttribute('transform', `rotate(${180 * t} ${mid.x} ${mid.y})`);
    const piece = f.out ?? f.bare;
    view.fit.mark.replaceChildren(...(landed && piece ? [el('polygon', { class: `parts-fit-${f.out ? 'out' : 'bare'}`, points: points(i, piece), fill: `url(#${hatch})` })] : []));
  }
  // turnOver turns the part round, or puts it back when it is turned. The button's words follow.
  function turnOver(i) {
    const w = s.wholes[i];
    turns.stop();
    w.turned = !w.turned;
    fitBtn?.querySelector('span') && (fitBtn.querySelector('span').textContent = T(w.turned ? 'put-back' : 'turn-over'));
    if (!geo) return;
    const to = w.turned ? 1 : 0, o = { t: w.turned ? 0 : 1 }, end = () => drawFit(i, to, w.turned);
    if (!moving()) return end();
    drawFit(i, o.t, false);
    turns.run(o, { t: to, duration: TURN, ease: 'inOutCubic', onUpdate: () => drawFit(i, o.t, false) }, end, end);
  }

  // ---------- cutting each part in half ----------
  // halveOver cuts each part in half, and the new cuts sweep in, or takes the new cuts away, and they pull back first.
  function halveOver(i) {
    // A sweep cut short leaves its cut whole, and a pull back cut short takes its cuts away.
    sweeps.stop();
    if (pending) { const end = pending; pending = null; end(); }
    const w = s.wholes[i];
    for (const c of w.cuts) { delete c.len; delete c.opacity; }
    halveBtn.querySelector('span').textContent = T(w.halved ? 'halve' : 'unhalve');
    if (!w.halved) {
      s.wholes[i] = halve(w, spec.halve);
      const added = s.wholes[i].cuts.filter(c => c.added);
      if (moving()) for (const c of added) { c.len = 0; c.opacity = 0; }
      build();
      added.forEach((c, n) => { if (moving() && geo) fx.sweep(c, () => drawCuts(i), n * 120); else { delete c.len; delete c.opacity; } });
      return;
    }
    const end = () => { pending = null; s.wholes[i] = unhalve(s.wholes[i]); build(); };
    const added = w.cuts.filter(c => c.added);
    if (!moving() || !geo) return end();
    for (const c of added) { c.len = 1; c.opacity = 1; }
    pending = end;
    added.forEach((c, n) => fx.retract(c, () => drawCuts(i), n === added.length - 1 ? end : null));
  }

  // ---------- the readouts and the text ----------
  const words = v => wordsOf(v, int, T, T) ?? DASH;
  // A fraction in the text is set as a formula, and every other value as words.
  const tex = v => v?.frac ? `\\tfrac{${int(v.frac.n)}}{${int(v.frac.d)}}` : null;
  function refresh() {
    if (!spec) return;
    const ids = measuresOf(spec);
    for (const k of chips) {
      // The compare readout says what it compares, "bigger than B's", where a text links the bare word.
      const v = valueOf(spec, s, k.id), said = k.id === 'compare' && v ? T(v.key.replace('value-', 'readout-value-')) : words(v);
      const changed = tex(v) ? k.value.dataset.tex !== tex(v) : k.set(said);
      if (tex(v)) { k.tex(tex(v)); k.value.dataset.tex = tex(v); } else delete k.value.dataset.tex;
      if (changed && k.el.dataset.shown && moving()) fx.flash(k.el);
      k.el.dataset.shown = '';
    }
    // A whole in one part has nothing to turn round onto the other part, so the button rests.
    if (fitBtn) fitBtn.disabled = !s.wholes[0].turned && partsOf(s.wholes[0]).length < 2;
    live(host, { value: id => ids.includes(id) ? words(valueOf(spec, s, id)) : null, tex: id => ids.includes(id) ? tex(valueOf(spec, s, id)) : null });
    judge();
  }

  // ---------- a challenge ----------
  // base is the page as it is written, target the draw, and cs the state of Check: checked once pressed, and locked
  // with the result of the one Check a draw allows. Check rests and the figure stays as it was until Another one.
  let base = null, target = null, cs = null, goal = null, checkBtn = null;
  // still says whether the figure is frozen: the one Check of a draw has ended it, so its result matches the figure
  // until Another one.
  const still = () => frozen(cs);
  const rule = () => base?.challenge ? GOALS[base.challenge.goal] : null;
  function deal() {
    const c = base.challenge, g = GOALS[c.goal];
    target = another(g, c, base, dice(fresh()), target);
    spec = { ...base, ...g.page(target) };
    s = opening(spec);
    cs = checkState();
    svg.classList.remove('parts-frozen');
  }
  // vars writes the numbers and the words of the draw in the page's language.
  const vars = extra => ({ shape: T(`thing-${target.shape}`), fraction: target.fraction ? T(`fraction-${target.fraction}`) : '', ...Object.fromEntries(Object.entries(extra ?? {}).map(([k, n]) => [k, int(n)])) });
  function judge() {
    const g = rule();
    if (!g || !goal) return;
    const name = base.challenge.goal;
    lock(g, cs, cs.locked ?? g.holds({ ...s, checked: cs.checked }, spec, base.challenge, target));
    restCheck(checkBtn, cs); svg.classList.toggle('parts-frozen', still());
    goal.say(T(`goal-${name}`, vars()));
    const r = cs.locked ?? { done: false }, note = r.note ? T(`note-${name}-${r.note}`, vars(r.vars)) : undefined;
    if (goal.show(r.done, note) && moving()) fx.cheer(views.map(v => v.g));
  }
  function drawGoal() {
    const name = base.challenge.goal;
    // Check stands with Another one and Hint, above the hint's words, so it stays in view on a phone.
    checkBtn = check({ T, press: () => { if (cs.checked) return; cs.checked = true; judge(); } });
    restCheck(checkBtn, cs);
    goal = goalRow({ T, motion: moving() ? motion : null, hint: on => on ? T(`hint-${GOALS[name].hintKey(target)}`, vars()) : null, actions: [checkBtn],
      another: () => { glides.stop(); turns.stop(); deal(); goal.reset(); restCheck(checkBtn, cs); build(); } });
    chips = []; fitBtn = halveBtn = shapeSeg = null;
    panel.replaceChildren(goal.el);
  }
  // A readout of a page with two wholes names the whole by its letter.
  const labelOf = id => {
    const m = id === 'compare' ? id : id.split('-')[0], i = s.wholes.findIndex(w => id.endsWith(`-${w.id}`));
    return T(`readout-${m}${spec.look === 'garden' && (m === 'parts' || m === 'equal') ? '-garden' : ''}`) + (two() && i >= 0 ? ` (${LETTERS[i]})` : '');
  };
  function drawPanel() {
    if (rule()) return drawGoal();
    goal = null;
    fitBtn = spec.fit ? button({ label: T(s.wholes[0].turned ? 'put-back' : 'turn-over'), act: 'turn-over', press: () => turnOver(0) }) : null;
    const w0 = s.wholes[0];
    shapeSeg = w0.segment ? segment({ id: 'shape', label: T('shape'), items: w0.segment.map(x => [x, T(`shape-${x}`)]), value: w0.shape, pick: reshape }) : null;
    chips = spec.readout.map(id => chip({ id, label: labelOf(id) }));
    for (const k of chips) k.width(7);
    halveBtn = spec.halve ? button({ label: T(w0.halved ? 'unhalve' : 'halve'), act: 'halve', press: () => halveOver(0) }) : null;
    const ctls = [shapeSeg, fitBtn, halveBtn].filter(Boolean);
    panel.replaceChildren(...[ctls.length ? row('acts', ctls) : null, chips.length ? row('out', chips) : null].filter(Boolean));
  }
  // reshape switches the whole of a page with the shape segment and keeps its cuts where they are.
  function reshape(shape) {
    const w = s.wholes[0];
    glides.stop(); turns.stop();
    if (w.turned) { w.turned = false; fitBtn.querySelector('span').textContent = T('turn-over'); }
    w.shape = shape;
    build();
  }

  // point lights what a link names: the parts of the whole it reads.
  // A link to the parts or to the bottom number outlines every part of its whole, and a link to the shaded parts or
  // to the top number the shaded ones. The written number it names is underlined.
  function lightFigure() {
    s.wholes.forEach((w, i) => {
      const view = views[i];
      if (!view) return;
      const mine = [...hot].map(id => id === 'compare' ? 'shaded' : two() ? (id.endsWith(`-${w.id}`) ? id.slice(0, -w.id.length - 1) : null) : id).filter(Boolean);
      const all = mine.some(m => ['parts', 'equal', 'bottom'].includes(m)), on = mine.some(m => ['shaded', 'name', 'fraction', 'top'].includes(m));
      view.g.classList.toggle('parts-hot', all);
      view.g.classList.toggle('parts-hot-on', on);
      if (view.written) for (const id of ['top', 'bottom', `top-${w.id}`, `bottom-${w.id}`]) view.written.light(id, hot.has(id));
    });
  }
  function point(id, on) {
    if (!spec) return;
    if (on) hot.add(id); else hot.delete(id);
    lightFigure();
    for (const part of panel.querySelectorAll('[data-ref]')) part.classList.toggle('hot', on && part.dataset.ref === id);
  }

  // leadOf says how the cuts of a page move: they only slide, only turn, or both.
  function leadOf(wholes) {
    const ways = new Set(wholes.flatMap(w => w.cuts.map(c => c.move)).filter(m => m !== 'fixed'));
    if (!ways.size) return 'lead-fixed';
    return ways.has('free') || ways.size > 1 ? 'lead' : ways.has('slide') ? 'lead-slide' : 'lead-turn';
  }

  return {
    show(page) {
      glides.stop(); turns.stop(); sweeps.stop(); pending = null; hot.clear();
      base = page; target = null;
      if (page.challenge) deal(); else { spec = page; s = opening(spec); }
      drawPanel(); build();
    },
    hide() { glides.stop(); turns.stop(); sweeps.stop(); pending = null; spec = null; geo = null; views = []; svg.replaceChildren(); },
    point,
    lead: () => T(base?.challenge ? `lead-challenge-${base.challenge.goal}` : spec?.tap ? 'lead-tap' : spec?.look === 'garden' ? 'lead-garden' : spec?.halve ? 'lead-halve' : spec ? leadOf(s.wholes) : 'lead'),
    lang() { if (!spec) return; const was = goal; drawPanel(); goal?.keep(was); build(); },
  };
}
