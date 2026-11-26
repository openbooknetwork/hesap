// The line-up scene: things with a length lined up at a start line and compared. On the bench the reader drags each
// object along its place, out of the tray or into another place, and taps a bent one to lay it straight. On the
// floor the reader moves things between places, and in the rooms the sofa stays where it is.
import { LETTERS, UNITS, UNIT_LINK, capital, nameOf, measures, rowsOf, maxAt, placesOf, hasTray, spanOf, spaceAt, opening, atOf, drop, bend, pick, lay, stretch, cut, carry as carryString, readingWords, orderWords, measuresOf, lightsOf, counted, segmentOf, unitOf, rowUnits, endOf, layNext, dropUnit, lift, clear, touch, switchUnit, pull, lenOf } from './line-up-model.js';
import { GOALS } from './goals.js';
import { tape as tapeShape, tapeLens, TAPE_W, CASE, LENS_H } from './tape.js';

// unitsOn says whether a page lays units in rows on its bench, whose numbers stand above the top row.
const unitsOn = spec => !!spec.unit && spec.unit !== 'stride';
import { txt, benchThing, THICK, standing, door, widthOf, sofaTop, posts, pin, tag, ball, ring, rug, ruler, unitShape, unitHeight, pileShape, sayLine } from './figures.js';
import { numbers, pluralOf } from '../../kit/format.js';
import { toolOf, firstOf, lastOf, endsOf, rulerLink, ruledWords, RULER_LINKS, tapNext, untap, drawTo, marked, rulerMeasures, endTo, showMarks, metresWords, measureNow, estimateTo, strideNext, canStride, STRIDE, cmWords, anotherLength } from './ruler-model.js';
import { RULER_GOALS } from './ruler-goals.js';
import { svg as el, svgPoint } from '../../kit/dom.js';
import { carry } from '../../kit/move.js';
import { nudge } from '../../kit/drag.js';
import { row as line, check, chip, button, segment, stepper, slider } from '../../kit/panel.js';
import { goalRow, checkState, lock, frozen as ended, restCheck } from '../../kit/goal.js';
import { live } from '../../kit/text.js';
import { DASH, writtenLine } from '../../kit/written.js';
import { dice, fresh, another } from '../../kit/random.js';

// The goals of both scenes, by name.
const ALL_GOALS = { ...GOALS, ...RULER_GOALS };
const PAD = 12, PAD_Y = 6; // The figure keeps this far from the stage's sides and from its top and foot, in pixels.
const WIDEST = 880; // The widest a figure grows on a large screen.
const READ = 44; // The room under a figure for the line of words.
const GLIDE = 320, STRAIGHTEN = 500; // How long an object glides into place and a bent one lays straight, in ms.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export default function lineUp({ host, stage, panel, T, lang, moving, motion: fx }) {
  const svg = el('svg', { class: 'measure-svg' });
  stage.appendChild(svg);
  // base is the page as written. On a challenge page spec is base with the objects the goal drew, target is the
  // draw and cs says whether the reader has pressed Check. s is the state of the objects, and fig the figure drawn.
  let base = null, spec = null, s = null, fig = null, area = { w: 0, h: 0 }, target = null, cs = null, goal = null;
  let moved = null, checkBtn = null, strideBtn = null, estCtl = null; // The object the reader moved last, or the end of the tape, where the lens points.
  new ResizeObserver(() => { const r = svg.getBoundingClientRect(); if (spec && (Math.round(r.width) !== area.w || Math.round(r.height) !== area.h)) build(); }).observe(svg);

  const words = () => readingWords(spec, s, T, lang()) ?? DASH;
  // deal sets the objects as the page opens. A challenge draws them, another set each time.
  function deal() {
    const c = base.challenge;
    if (c) { const g = ALL_GOALS[c.goal]; target = another(g, c, base, dice(fresh()), target); spec = { ...base, ...g.page(target) }; cs = checkState(); }
    else { spec = base; target = null; cs = null; }
    s = opening(spec);
  }

  function build() {
    const r = svg.getBoundingClientRect(); area = { w: Math.round(r.width), h: Math.round(r.height) };
    fig?.stop();
    if (!area.w || !area.h) { fig = null; return; } // A phone is showing the text, so the figure is drawn when the stage shows.
    fig = spec.look === 'floor' ? (spec.scene === 'ruler' ? floorTapeFig() : floorFig()) : spec.look === 'rooms' ? roomsFig() : benchFig();
    // A figure taller than the stage is drawn smaller, and one that fits stands in the middle at its own size.
    const scale = Math.min(1, (area.w - 2 * PAD) / fig.w, (area.h - 2 * PAD_Y) / fig.h);
    svg.setAttribute('viewBox', `${fig.w / 2 - area.w / 2 / scale} ${fig.h / 2 - area.h / 2 / scale} ${area.w / scale} ${area.h / scale}`);
    svg.style.setProperty('--measure-k', scale);
    fig.scale = scale;
    svg.replaceChildren(...fig.nodes);
    fig.paint(false); refresh();
  }

  // The parts every look shares: the line of words, the shake of a fixed thing and the glide of a thing.
  function readingLine(x, y, w = x * 2) {
    const t = txt('measure-reading', x, y, ''); t.setAttribute('data-ref', 'reading'); t.dataset.w = w;
    return t;
  }
  // say writes the reading, on two lines when one is wider than the figure.
  const say = (t, text) => sayLine(t, text, +t.dataset.w, fig?.scale ?? 1);
  const refused = new WeakMap();
  function shake(node) {
    node.classList.add('measure-refused'); clearTimeout(refused.get(node)); refused.set(node, setTimeout(() => node.classList.remove('measure-refused'), 600));
    if (moving()) fx.run(node, { translateX: [0, -7, 7, -4, 4, 0], duration: 380, ease: 'inOutSine' }, null, () => { node.style.transform = ''; });
  }
  const put = c => c.g.setAttribute('transform', `translate(${c.at.x} ${c.at.y}) rotate(${c.at.a})`);
  function glide(c, to, anim) {
    c.tween?.pause(); c.tween = null;
    if (c.at.x === to.x && c.at.y === to.y && c.at.a === to.a) return;
    if (!anim || !moving()) { c.at = { ...to }; put(c); return; }
    c.tween = fx.run(c.at, { ...to, duration: GLIDE, ease: 'outCubic', onUpdate: () => put(c) }, () => { c.tween = null; });
  }
  // change takes a new state of the objects and takes a check back.
  // frozen says whether a Check has ended the draw, so the figure keeps the state the verdict speaks of.
  const frozen = () => ended(cs);
  function change(next, anim = true) {
    if (next === s || frozen()) { fig.paint(anim); return; }
    // The cubes leave their marks on a blank strip, and a move of the thing takes the numbers of the taps off.
    if (spec.build) next = marked(spec, next);
    if (spec.tap && next.taps && JSON.stringify(endsOf(spec, next)) !== JSON.stringify(endsOf(spec, s))) next = untap(next);
    s = next; if (cs && !cs.locked) cs.checked = false;
    fig.paint(anim); refresh();
  }

  // The bench seen from above: places stacked from the top, the start line across their left ends, and the tray
  // under them. Each object lies to scale, k pixels to the centimetre. A page with a unit has a pile at the foot and
  // a row of units along each object, and a ruler may lie under place 1. The hall is the same figure on a floor of
  // tiles, its left wall the start line.
  function benchFig() {
    const tool = toolOf(spec) !== 'none', hall = spec.look === 'hall', n = tool ? Math.min(2, Math.max(1, placesOf(spec))) : placesOf(spec), tray = hasTray(spec), span = spanOf(spec), order = spec.order ?? target?.order;
    const unit = !!spec.unit && spec.unit !== 'stride', seg = !!rowsOf(spec), numbered = !spec.challenge, picks = base.challenge?.goal === 'fill';
    // A page with a tool has no place numbers, since its places lie above and under the tool, so its marks stand wider.
    const W = Math.min(area.w - 2 * (tool ? PAD_Y : PAD), WIDEST), gutter = tool && spec.look !== 'stall' ? 10 : 26, x0 = gutter + 8, tape = toolOf(spec) === 'tape', k = (W - x0 - (tool ? 4 : 10) - (tape && spec.look !== 'stall' ? CASE + 4 : 0)) / span, end = x0 + span * k;
    // The head over the bench holds the start line's name, and a lens over a tape too fine to read, clear of the
    // places; a row of units lifts the names above its numbers.
    const lensed0 = toolOf(spec) === 'tape' && spec.look !== 'floor', head = lensed0 ? LENS_H + 34 : unitsOn(spec) ? 40 : 26, nameY = unitsOn(spec) ? 28 : 14, below = order ? 22 : rowsOf(spec) ? 30 : 10, read = spec.reading ? READ : 0, movable = spec.objects.filter(o => !o.fixed).length;
    // The tool lies under place 1, with marks along both its edges when place 2 holds an object. The ruler of
    // line-up lies under place 1 too. A number sentence stands under the bench.
    const two = tool && n > 1, TH = two ? 64 : 44, foot = spec.string || unit ? 64 : 0, RULER = tool ? TH + 4 : spec.ruler ? 52 : 0, WRITE = spec.written ? 50 : 0;
    // A place is 48px tall at least, 64px with a row of units and 80px with two, and a row of the tray 44px, all
    // touch targets. On a short stage the places keep their height and the rows give way first, to 36px, before the
    // whole figure is drawn smaller.
    const least = seg ? 80 : unit ? 64 : 48, room = area.h - 2 * PAD_Y - head - below - read - foot - RULER - WRITE - (tray ? 12 : 0), ROW = 44;
    const P = Math.max(0, clamp(Math.floor((room - (tray ? movable * ROW : 0)) / n), least, least + 18)), th = clamp(Math.round(48 * 0.44), 20, 22) + (P - least > 8 ? 4 : 0);
    const pitch = tray ? clamp(Math.floor((room - n * P) / movable), 36, ROW) : ROW;
    const placeTop = p => head + p * P + (p > 0 ? RULER : 0), mid = p => placeTop(p) + P / 2;
    const top = head, bottom = head + n * P + RULER, trayTop = bottom + below, trayH = tray ? 12 + movable * pitch : 0, H = trayTop + trayH + foot + WRITE + read;
    // rise moves the object down under its row of units, and leaves it between the two rows of the segment.
    const rise = seg ? 0 : unit ? 8 : 0, rowY = (p, row) => row === 'bottom' ? placeTop(p) + P - 12 : placeTop(p) + 12;
    const placeAt = y => { if (y < top - P * 0.6 || y > bottom + P * 0.4) return null; if (tool) return two && y > placeTop(0) + P + 2 + TH / 2 ? 1 : 0; let best = 0; for (let p = 1; p < n; p++) if (Math.abs(y - mid(p)) < Math.abs(y - mid(best))) best = p; return best; };
    // In the tray each object lies at a slant in a row of its own, shifted along so that no two ends line up.
    let slot = 0;
    const trayAt = spec.objects.map(o => {
      if (o.fixed) return null;
      const len = o.length * k, a = (slot % 2 ? 1 : -1) * Math.min(3, Math.asin(Math.min(1, pitch * 0.7 / len)) * 180 / Math.PI);
      const at = { x: x0 + ((slot * 37 + 11) % 100) / 100 * Math.max(0, end - x0 - len - 8), y: trayTop + 6 + pitch / 2 + slot * pitch, a };
      slot++;
      return at;
    });
    // On a tool, the object in place 1 lies along its top edge and the one in place 2 along its lower edge.
    const toolTop = placeTop(0) + P + 2, objY = p => !tool ? mid(p) + rise : p === 0 ? toolTop - th / 2 - 3 : toolTop + TH + th / 2 + 3;
    const posOf = i => s.place[i] == null ? trayAt[i] : { x: x0 + s.at[i] * k, y: objY(s.place[i]), a: 0 };

    const nodes = [];
    if (hall) {
      // The hall's floor of square tiles, its left wall the start line and its right wall at the hall's length.
      const t = UNITS.tile * k, hgt = bottom - top + 12, cols = Math.round(span / UNITS.tile), rows = Math.floor(hgt / t);
      nodes.push(el('rect', { class: 'measure-tiles', x: x0, y: top - 6, width: end - x0, height: hgt }));
      // The school hall of the ruler scene has a floor of long boards, since its tiles would count as units.
      const grid = spec.scene === 'ruler' ? [Array.from({ length: Math.floor(hgt / 14) }, (_, r) => `M ${x0} ${top - 6 + (r + 1) * 14} H ${end}`).join(' ')] : [...Array.from({ length: cols - 1 }, (_, c) => `M ${x0 + (c + 1) * t} ${top - 6} V ${top - 6 + hgt}`), ...Array.from({ length: rows }, (_, r) => `M ${x0} ${top - 6 + (r + 1) * t} H ${end}`)].join(' ');
      const far = x0 + (spec.spaces.find(sp => sp.kind === 'hall')?.length ?? span) * k;
      nodes.push(el('path', { class: 'measure-grid', d: grid }), el('rect', { class: 'measure-wall', x: far, y: top - 10, width: 8, height: hgt + 8 }));
    } else if (spec.look === 'pit') {
      // The take-off board at the left, its edge on the start line, and the sand pit with the jumper's heel mark.
      const sp = spec.spaces[0], heel = x0 + sp.length * k;
      nodes.push(el('rect', { class: 'measure-sand', x: x0, y: top - 6, width: W - x0, height: bottom - top + 12, rx: 6 }), el('rect', { class: 'measure-board', x: 2, y: top - 6, width: x0 + 2, height: bottom - top + 12 }),
        el('g', { class: 'measure-heel', transform: `translate(${heel} ${placeTop(0) + P - 16})`, 'data-ref': sp.id }, [el('path', { d: 'M 22 -13 Q 3 -18 0 0 Q 3 18 22 13 Q 30 0 22 -13 Z' }), txt('measure-pit-name measure-pit-name-start', 4, -26, T('heel-mark'))]),
        txt('measure-pit-name measure-pit-name-start', x0 + 6, top + 4, T('board')));
    } else if (spec.look === 'stall') nodes.push(el('rect', { class: 'measure-counter', x: 2, y: top - 6, width: W - 2, height: bottom - top + 12, rx: 4 }));
    else nodes.push(el('rect', { class: 'measure-bench', x: tool ? 2 : 4, y: top - 6, width: end + 6 - (tool ? 2 : 4) + (tape ? CASE : 0), height: bottom - top + 12, rx: 8 }));
    for (let p = 0; p < n; p++) {
      if (!hall && spec.look === 'bench') nodes.push(el('rect', { class: 'measure-place', x: x0, y: placeTop(p) + 4, width: end - x0, height: P - 8, rx: 6 }));
      if (!tool) nodes.push(txt('measure-place-num', 10, placeTop(p) + 12, String(p + 1)));
    }
    if (spec.look !== 'pit') nodes.push(el('line', { class: `measure-start${hall ? ' measure-start-wall' : ''}`, x1: x0, y1: top - 6, x2: x0, y2: bottom + 6, 'data-ref': 'start-line' }));
    // The start line's name stands on the bench of line-up and of a ruler page with no tool, and a tool's 0 takes
    // its place elsewhere.
    if (spec.look === 'bench' && !tool) nodes.push(txt('measure-start-name', x0 - 2, top - nameY, T('start-line')));
    if (order) {
      const [first, last] = orderWords(spec, order);
      nodes.push(txt('measure-order', end, top - nameY, T(first)), txt('measure-order', end, bottom + 13, T(last)));
    }
    // With the unit segment each row carries its unit's name: the first row's above the bench, the second's under it.
    // The second row's name stands at the left under its row's numbers, clear of the units that reach past the
    // object at the right.
    if (seg) { const [a, b] = rowsOf(spec); nodes.push(txt('measure-order', end, top - nameY, T(`out-${a}`)), txt('measure-order measure-order-start', x0, bottom + 26, T(`out-${b}`))); }
    if (tray) nodes.push(el('rect', { class: 'measure-tray', x: 4, y: trayTop, width: end + 6 - 4, height: trayH, rx: 10 }));
    // A space stands in its own place: two posts, a door frame, or the hall's strip from wall to wall.
    for (const sp of spec.spaces.filter(x => x.kind !== 'jump')) {
      const g = sp.kind === 'hall' ? el('rect', { class: 'measure-strip', x: 0, y: -P / 2 + 5, width: sp.length * k, height: P - 10, rx: 4 }) : posts(sp.kind, sp.length * k, P);
      const w = el('g', { transform: `translate(${x0 + sp.at * k} ${mid(sp.place - 1)})`, 'data-ref': sp.id }, [g]); nodes.push(w);
    }
    // The ruler lies under the object in place 1, its 0 on the start line, and stays still.
    if (spec.ruler) { const r = ruler({ first: 0, last: Math.floor(span), k, room: 4, write: n => numbers(lang()).int(n) }); r.setAttribute('transform', `translate(${x0} ${placeTop(0) + P + 2})`); nodes.push(r); }
    // The tool under the things, its taps, the pencil and its line, the marks of the cubes and the number sentence.
    // The lens stands in the head, its foot above the names of the bench.
    const kit = tape ? tapeTool({ x0, k, top: toolTop, TH, lensAt: top - 22, figW: W }) : tool ? toolPart({ x0, k, top: toolTop, TH, two, below: bottom + below + trayH + foot + WRITE / 2 + 4, mid: (4 + end + 6) / 2 }) : null;
    // The lights of the hall's counting links: the tiles under a thing.
    const lights = el('g', { class: 'measure-lights' });
    const said = readingLine((4 + end + 6) / 2, H - READ / 2 + 4);
    const layer = el('g'), unitsLayer = el('g', { class: 'measure-units' }), rowsLayer = el('g');
    let held = null;

    const objs = spec.objects.map((o, i) => {
      const thick = hall ? P - 16 : THICK[o.kind] === 'place' ? P * 0.6 : th * (THICK[o.kind] ?? 1), still = o.stretch;
      let len = lenOf(spec, s, i) * k, shape = hall ? { g: rug(len, thick), set: () => len, middle: () => ({ x: len / 2, y: 0 }) } : benchThing(o.kind, len, thick);
      // In a place the touch target fills the place. In the tray the objects lie in a pile, and each one's target is
      // its own row, so a press takes the object drawn there.
      const hit = el('rect', { class: 'measure-hit', x: -6, width: len + 12 });
      const reach = inTray => { const h = inTray ? pitch : Math.max(44, P - 4 - (unit ? 2 * rise : 0)); hit.setAttribute('y', -h / 2); hit.setAttribute('height', h); };
      const inner = el('g', { class: `measure-obj measure-kind-${o.kind}${o.letter ? ` measure-hue-${LETTERS.indexOf(o.letter)}` : ''}` }, [shape.g]);
      const label = o.letter ? tag(o.letter) : null, stuck = o.fixed ? pin(len / 2, 0) : null, ringed = picks ? ring(len, thick) : null;
      const wave = hall ? el('g', { class: 'measure-wave' }) : null;
      if (ringed) inner.prepend(ringed);
      if (label) inner.append(label);
      if (stuck) inner.append(stuck);
      if (wave) inner.append(wave);
      // A ribbon that stretches sits in a roll at its start end and has a handle at its other end.
      const roll = still ? el('circle', { class: 'measure-roll', cx: -thick * 0.42, cy: 0, r: thick * 0.45 }) : null;
      const handle = still ? el('g', { class: 'measure-tip measure-moves', tabindex: 0, role: 'button', 'aria-label': T('ribbon-end') }, [el('circle', { class: 'measure-hit', r: 22 }), el('circle', { class: 'measure-knob', r: 7 })]) : null;
      const g = el('g', { class: `measure-thing${o.fixed ? ' measure-fixed' : ' measure-moves'}`, tabindex: 0, role: 'button', 'aria-label': nameFor(i), 'data-n': i, 'data-ref': o.id }, [hit, inner, ...(roll ? [roll] : []), ...(handle ? [handle] : [])]);
      const c = { g, inner, shape, label, reach, ringed, wave, at: { ...posOf(i) }, tween: null, bendTween: null, b: s.bent[i] ? 1 : 0, len };
      // The letter stands at the middle, and beside the pin of a fixed object, so both show.
      // On the hall's floor the letter stands before the rug's start end, off the tiles a tap numbers.
      const mark = () => { if (label) { const m = c.shape.middle(); label.setAttribute('transform', hall ? 'translate(-14 0)' : `translate(${m.x - (o.fixed ? 20 : 0)} ${m.y})`); } };
      // resize draws a ribbon that stretches at its new length.
      c.resize = () => {
        const now = lenOf(spec, s, i) * k;
        if (now === c.len) return;
        c.len = len = now; const next = benchThing(o.kind, len, thick);
        c.shape.g.replaceWith(next.g); c.shape = next; hit.setAttribute('width', len + 12); handle?.setAttribute('transform', `translate(${len} 0)`); mark();
      };
      handle?.setAttribute('transform', `translate(${len} 0)`);
      c.shape.set(c.b); mark(); put(c);
      let dx = 0, dy = 0;
      carry(g, {
        point: e => svgPoint(svg, e), raise: () => layer.append(g),
        // A fixed object refuses a drag with a shake. In a challenge that picks, a press on it may still be a tap. A
        // ribbon in its roll stays at the start line.
        start(q) { if (still || frozen()) return false; if (o.fixed) { if (picks) return; shake(inner); return false; } c.tween?.pause(); held = c; reach(false); dx = c.at.x - q.x; dy = c.at.y - q.y; },
        move(q) { if (!o.fixed) { c.at = { x: q.x + dx, y: q.y + dy, a: 0 }; put(c); } },
        drop(q) {
          if (o.fixed) return shake(inner);
          held = null; moved = i;
          const p = q ? placeAt(c.at.y - rise) : null;
          if (p !== null) {
            const next = drop(spec, s, i, p, atOf(spec, i, (c.at.x - x0) / k, k * fig.scale));
            if (next === s) shake(inner); // The place holds a fixed object, and the dragged one goes back.
            change(next);
          } else change(q && tray && c.at.y >= bottom ? drop(spec, s, i, null) : s);
        },
        // A tap lays a bent object straight or bends it again, sends an object in the tray to the first empty place,
        // numbers the tiles under a rug, and makes an object the one a tap on the pile lays units along. In a
        // challenge that picks an object, a tap picks it.
        tap() {
          if (picks) return frozen() ? null : change(pick(s, i));
          if (o.fixed) return shake(inner);
          if (o.bent) return change(bend(s, i));
          if (hall) return number(c, o);
          if (s.place[i] == null) { const free = Array.from({ length: n }, (_, p) => p).find(p => !s.place.includes(p)); if (free !== undefined) change(drop(spec, s, i, free, 0)); return; }
          if (unit) change(touch(s, i));
        },
      });
      if (handle) {
        let from = 0;
        carry(handle, {
          point: e => svgPoint(svg, e),
          start(q) { if (frozen()) return false; from = q.x - (c.at.x + c.len); },
          move(q) { const next = pull(spec, s, i, (q.x - from - c.at.x) / k); if (next.len[i] !== s.len[i]) change(next, false); },
          drop() {},
        });
        nudge(handle, { step(ax) { if (ax) change(pull(spec, s, i, lenOf(spec, s, i) + ax * (UNITS[unitOf(spec)] ?? 1)), false); } });
      }
      // The arrow keys slide a focused object a centimetre along its place, or move it to the place above or below.
      nudge(g, { step(ax, ay) {
        if (still) return;
        if (o.fixed) return picks ? null : shake(inner);
        if (s.place[i] == null) { if (ay) { const free = Array.from({ length: n }, (_, p) => p).find(p => !s.place.includes(p)); if (free !== undefined) change(drop(spec, s, i, free, 0)); } return; }
        const step = hall ? UNITS.tile : 1;
        if (ax) return change(drop(spec, s, i, s.place[i], clamp(s.at[i] + ax * step, toolOf(spec) === 'ruler' ? firstOf(spec) : 0, maxAt(spec, i))));
        const p = s.place[i] + ay;
        if (p >= 0 && p < n) change(drop(spec, s, i, p, s.at[i]));
        else if (p >= n && tray) change(drop(spec, s, i, null));
      } });
      c.bendTo = (b, anim, done) => {
        c.bendTween?.pause(); c.bendTween = null;
        if (!anim || !moving()) { c.b = b; c.shape.set(b); mark(); return done?.(); }
        c.bendTween = fx.run(c, { b, duration: STRAIGHTEN, ease: 'inOutQuad', onUpdate: () => { c.shape.set(c.b); mark(); } }, () => { c.bendTween = null; done?.(); });
      };
      layer.append(g);
      return c;
    });

    // number writes 1, 2, 3 on the tiles under a rug from its start end, in a wave the reduced motion preference
    // shows at once. A move of the rug takes the numbers off.
    function number(c, o) {
      const t = UNITS.tile * k, count = Math.round(o.length / UNITS.tile);
      c.wave.replaceChildren(...Array.from({ length: count }, (_, j) => txt('measure-tile-num', (j + 0.5) * t, 0, numbers(lang()).int(j + 1))));
      c.numbered = { place: s.place[spec.objects.indexOf(o)], at: s.at[spec.objects.indexOf(o)] };
      if (moving()) fx.run([...c.wave.children], { opacity: [0, 1], scale: [0.4, 1], duration: 260, delay: fx.stagger(110), ease: 'outBack' });
    }

    // The string lies along the top of the thing in a place, and its ball waits at the foot of the bench.
    const string = spec.string ? stringPart({
      k, ball: { x: x0 + 22, y: trayTop + trayH + foot / 2 },
      thingAt(q) {
        const p = placeAt(q.y);
        if (p === null) return null;
        const o = s.place.indexOf(p), sp = spaceAt(spec, p);
        return o >= 0 ? { o } : sp >= 0 ? { sp } : null;
      },
      startOf: on => on.o !== undefined ? { x: x0 + s.at[on.o] * k, y: mid(s.place[on.o]) - P * 0.24 } : { x: x0 + spec.spaces[on.sp].at * k, y: mid(spec.spaces[on.sp].place - 1) - P * 0.24 },
      most: on => span - (on ? (on.o !== undefined ? s.at[on.o] : spec.spaces[on.sp].at) : 0),
      origin: { x: x0, y: top },
      tap: on => { if (on.o !== undefined && picks && !frozen()) change(pick(s, on.o)); },
      order() { const out = []; for (let p = 0; p < n; p++) { const on = this.thingAt({ x: x0, y: mid(p) }); if (on) out.push(on); } return out; },
      first() { return this.order()[0] ?? null; },
    }) : null;

    // The units: a pile at the foot of the bench, the units laid in the rows, and a strip over each row that takes
    // the laid unit whose middle is nearest the pointer.
    const units = unit ? unitsPart({ k, x0, span, placeAt, rowY, pile: { x: x0 + 30, y: trayTop + trayH + foot / 2 }, numbered, layer: unitsLayer, rows: rowsLayer, bottom }) : null;

    // The length a row of cubes measures, written on the object, "9 cm", and in words on a tap, "9 centimetres".
    const label = spec.label ? writtenLength() : null;

    return {
      w: W, h: H, objs,
      nodes: [...nodes, ...(kit ? kit.back : []), layer, lights, ...(kit ? kit.front : []), unitsLayer, rowsLayer, ...(label ? [label.el] : []), ...(units ? units.nodes : []), ...(string ? string.nodes : []), said],
      paint(anim) {
        string?.paint(); units?.paint(); kit?.paint(anim); label?.paint(posOf(0), lenOf(spec, s, 0) * k, anim);
        objs.forEach((c, i) => {
          c.resize();
          if (c !== held) glide(c, posOf(i), anim);
          c.ringed?.setAttribute('display', s.pick === i ? 'inline' : 'none');
          c.reach(s.place[i] == null);
          if (c.numbered && (c.numbered.place !== s.place[i] || c.numbered.at !== s.at[i])) { c.numbered = null; c.wave.replaceChildren(); }
          const b = s.bent[i] ? 1 : 0;
          if (c.b !== b && !c.bendTween) c.bendTo(b, anim, () => say(said, words()));
        });
        said.setAttribute('display', spec.reading ? 'inline' : 'none');
        if (!objs.some(c => c.bendTween)) say(said, words());
      },
      // light marks the tiles a counting link of the hall points to.
      light(id, on) {
        lights.replaceChildren();
        if (!on) return;
        const t = [...spec.objects.map((o, i) => ({ id: o.id, p: s.place[i], x: s.at[i], len: o.length })), ...spec.spaces.map(sp => ({ id: sp.id, p: sp.place - 1, x: sp.at, len: sp.length }))].find(x => `count-${x.id}` === id);
        if (t?.p != null) lights.append(el('rect', { class: 'measure-light', x: x0 + t.x * k, y: placeTop(t.p) + 2, width: t.len * k, height: P - 4, rx: 4 }));
      },
      stop() { for (const c of objs) { c.tween?.pause(); c.bendTween?.pause(); } },
    };
  }

  // tapeTool draws the tape lying along the bench, the pit or the stall: its end, which the reader drags out of the
  // case, its marks in centimetres or metres, the brackets of metre and the lens.
  function tapeTool({ x0, k, top, TH, lensAt, figW }) {
    const to = lastOf(spec), stuck = spec.look === 'stall', int = n => numbers(lang()).int(n);
    const pt = (u, v) => ({ x: x0 + u * k, y: top + (TH - TAPE_W) / 2 + v });
    const word = n => n.m !== undefined ? T('m', { m: int(n.m) }) : int(n.n);
    const t = tapeShape({ pt, k, to, stuck, word, fade: n => moving() && fx.run(n, { opacity: [0, 1], duration: 320, ease: 'outQuad' }) });
    // The lens is a fine control: a drag inside it moves the end of the tape, or of the cloth, a centimetre for every
    // 21 pixels, where the tape itself moves a centimetre for a pixel or two.
    const lens = k < 12 ? tapeLens({ word, slide: cm => { if (stuck) change(pull(spec, s, 0, lenOf(spec, s, 0) + cm), false); else if (!spec.measure) { moved = 'end'; change(endTo(spec, s, s.end + cm, 0), false); } } }) : null;
    lens?.grab({ point: e => svgPoint(svg, e), carry });
    // The strides across the hall: a footprint a metre on from the last, a dotted arc from the last and its number.
    const strides = el('g', { class: 'measure-strides' }), stepY = top - 22;
    let laid = 0;
    const paintStrides = anim => {
      const list = s.units.filter(u => u.unit === 'stride');
      if (list.length === laid) return;
      strides.replaceChildren(...list.map((u, j) => {
        const a = x0 + u.x * k, b = x0 + (u.x + STRIDE) * k;
        return el('g', { class: 'measure-stride' }, [el('path', { class: 'measure-stride-arc', d: `M ${a} ${stepY} Q ${(a + b) / 2} ${stepY - 26} ${b} ${stepY}` }),
          el('g', { transform: `translate(${b} ${stepY})` }, [el('g', { class: 'measure-foot-pop' }, [el('ellipse', { class: 'measure-foot', cx: -6, cy: 0, rx: 7, ry: 4 }), txt('measure-unit-num', -6, -12, int(j + 1))])])]);
      }));
      // Once the next stride would pass the far wall, the floor left between the last footprint and the wall shows.
      if (list.length && !canStride(spec, s)) { const a = x0 + list.length * STRIDE * k, b = x0 + spec.spaces[0].length * k; strides.append(el('rect', { class: 'measure-left-over', x: a, y: stepY - 12, width: Math.max(0, b - a), height: 24, rx: 3 })); }
      if (anim && moving() && list.length > laid) fx.pop(strides.querySelectorAll('.measure-foot-pop')[list.length - 1]);
      laid = list.length;
    };
    // On a page with Measure the reader pulls no tape: Measure pulls it out.
    const handle = stuck || spec.measure ? null : el('g', { class: 'measure-tip measure-moves', tabindex: 0, role: 'button', 'aria-label': T('tape-end') }, [el('circle', { class: 'measure-hit', r: 22 }), el('circle', { class: 'measure-knob', r: 7 })]);
    if (handle) {
      let from = 0;
      carry(handle, { point: e => svgPoint(svg, e), start(q) { if (frozen()) return false; from = q.x - pt(s.end, 0).x; }, move(q) { moved = 'end'; change(endTo(spec, s, (q.x - from - x0) / k, k * fig.scale), false); }, drop() {} });
      nudge(handle, { step(ax) { if (ax) { moved = 'end'; change(endTo(spec, s, s.end + ax, 0), false); } } });
    }
    return {
      back: t.back, front: [t.brackets, strides, ...(handle ? [handle] : []), ...(lens ? [lens.el] : [])],
      paint(anim) {
        paintStrides(anim);
        t.paint(s.end, s.shown);
        handle?.setAttribute('transform', `translate(${pt(s.end, TAPE_W / 2).x} ${pt(s.end, TAPE_W / 2).y})`);
        if (spec.metre) { const e = endsOf(spec, s); t.bracket(s.end, e ? e.right : s.end, { metre: T('m', { m: int(1) }), more: n => T('cm', { n: int(n) }) }); }
        if (lens) {
          const on = s.shown === 'cm', u = lensTarget();
          lens.show(on);
          if (on) { lens.at(pt(u, 0).x, lensAt, 2, figW - 2); lens.draw(u, s.end, to); }
        }
      },
    };
  }
  // lensTarget gives where the lens points: the right end of the object moved last, the page's space or door, or
  // the mouth of the case on a page with the tape alone.
  function lensTarget() {
    // While the page's thing is off the tape, the lens shows the tape's end, which the reader moves towards it.
    if (toolOf(spec) === 'tape' && spec.look !== 'stall' && (spec.objects.length || spec.spaces.length) && !endsOf(spec, s)) return s.end;
    const placed = spec.objects.map((o, i) => i).filter(i => s.place[i] != null), i = typeof moved === 'number' && s.place[moved] != null ? moved : placed[0];
    if (i !== undefined) return s.at[i] + lenOf(spec, s, i);
    if (spec.spaces.length) return spec.spaces[0].length;
    return lastOf(spec);
  }

  // toolPart draws the tool under the things: a ruler, a strip with its 0 and 10 marks, or a blank strip with the
  // marks a row of cubes leaves. A tap on the tool numbers the next space or mark of the thing, a pencil draws a line
  // along the tool's top edge, and a number sentence stands under the bench.
  function toolPart({ x0, k, top, TH, two, below, mid }) {
    const first = firstOf(spec), last = lastOf(spec), kind = toolOf(spec), x = n => x0 + n * k, int = n => numbers(lang()).int(n);
    const edges = two ? ['top', 'bottom'] : ['top'];
    const shape = ruler({ first, last, k, edges, numbersOnce: kind === 'strip', room: kind === 'ruler' && first > 0 ? 16 : kind === 'ruler' ? 10 : kind === 'blank' ? 12 : 6, write: int, height: TH,
      numbers: kind === 'strip' ? [0, 10] : kind === 'blank' ? 'none' : 'auto', at: kind === 'strip' ? [0, 10] : kind === 'blank' ? [] : null, cls: `measure-tool-${kind}` });
    shape.setAttribute('transform', `translate(${x(first)} ${top})`);
    // Measure slides a ruler in under the strip, with its 0 at the strip's 0 and its marks along both edges.
    const slidRuler = spec.measure && kind === 'strip' ? ruler({ first: 0, last, k, edges, numbersOnce: true, room: 6, write: int, height: TH, cls: 'measure-tool-ruler' }) : null;
    // The slide moves the inner ruler, so the outer group keeps the ruler's 0 on the strip's 0.
    const measured = slidRuler ? el('g', { class: 'measure-slid', transform: `translate(${x(0)} ${top})` }, [slidRuler]) : null;
    const built = el('g', { class: 'measure-built' }), taps = el('g', { class: 'measure-taps' });
    // The tool takes taps that count, and on a page that draws, the first press puts the pencil on the nearest mark.
    const hit = el('rect', { class: 'measure-hit measure-tool-hit', x: x(first), y: top, width: (last - first) * k, height: TH, tabindex: spec.tap ? 0 : null, role: spec.tap ? 'button' : null, 'aria-label': spec.tap ? T(`tap-${spec.tap}`) : null });
    const back = [shape, ...(measured ? [measured] : []), built, hit], front = [taps];
    let slid = null;
    // A tap between the thing's ends numbers the next space or mark. Enter on the focused ruler does the same.
    let pressX = null;
    hit.addEventListener('pointerdown', e => { pressX = (svgPoint(svg, e).x - x0) / k; });
    hit.addEventListener('keydown', () => { pressX = null; });
    const between = () => { const e = endsOf(spec, s); return pressX === null || (e && pressX >= e.left && pressX <= e.right); };
    if (spec.tap) carry(hit, { point: e => svgPoint(svg, e), start() {}, tap: () => { if (between()) change(tapNext(spec, s)); } });
    // The pencil lies on the tool with its tip on the line's end, and its line runs along the top edge.
    let drawn = null, pencil = null;
    if (spec.draw) {
      drawn = el('line', { class: 'measure-drawn', y1: top - 2, y2: top - 2 });
      const body = el('g', { transform: 'rotate(150) translate(-110 0)' }, [benchThing('pencil', 110, 12).g]);
      pencil = el('g', { class: 'measure-pencil measure-moves measure-kind-pencil', tabindex: 0, role: 'button', 'aria-label': T('pencil') }, [el('circle', { class: 'measure-hit', r: 22 }), el('g', { class: 'measure-obj measure-kind-pencil' }, [body])]);
      front.push(drawn, pencil);
      let from = 0;
      // A line checked once stays as drawn until Another one.
      carry(pencil, { point: e => svgPoint(svg, e), start(q) { if (frozen()) return false; from = q.x - x(s.line?.to ?? first); }, move(q) { const n = drawTo(spec, s, (q.x - from - x0) / k); if (n.line.to !== s.line?.to) change(n, false); }, drop() {} });
      nudge(pencil, { step(ax) { if (ax && s.line && !frozen()) change(drawTo(spec, s, s.line.to + ax), false); } });
      hit.addEventListener('pointerdown', e => { if (!s.line && spec.draw.at == null) change(drawTo(spec, s, (svgPoint(svg, e).x - x0) / k)); });
    }
    const sentence = spec.written ? writtenLine({}) : null;
    if (sentence) { sentence.at(mid, below); front.push(sentence.el); }
    let shown = 0, marked = 0;
    return {
      back, front,
      paint(anim) {
        if (measured) {
          measured.setAttribute('display', s.measured ? 'inline' : 'none');
          shape.setAttribute('display', s.measured ? 'none' : 'inline');
          if (s.measured && slid === false && anim && moving()) { const clean = () => { slidRuler.style.transform = ''; slidRuler.style.opacity = ''; }; fx.run(slidRuler, { translateY: [TH, 0], opacity: [0, 1], duration: 360, ease: 'outCubic' }, clean, clean); }
          slid = s.measured;
        }
        // The marks the cubes left, each with its number, popping in as it comes.
        if (s.marks.length !== marked) {
          // The pop scales the inner group, so the outer group keeps its place on the strip.
          built.replaceChildren(...s.marks.map(m => el('g', { transform: `translate(${x(m.x)} ${top})` }, [el('g', { class: 'measure-built-mark' }, [el('line', { class: 'measure-mark measure-mark-long', x1: 0, y1: 0, x2: 0, y2: 14 }), txt('measure-ruler-num', 0, 24, int(m.n))])])));
          if (anim && moving()) for (const g of [...built.children].slice(marked)) fx.pop(g.firstChild);
          marked = s.marks.length;
        }
        // The numbers of the taps, in the middle of each space or under each mark, from the thing's left end.
        const e = endsOf(spec, s);
        if (s.taps !== shown) {
          taps.replaceChildren(...(e ? Array.from({ length: s.taps }, (_, j) => txt('measure-tap-num', spec.tap === 'marks' ? x(e.left + j) : x(e.left + j + 0.5), top + TH - 10, int(j + 1))) : []));
          if (anim && moving() && s.taps > shown) fx.pop(taps.lastChild);
          shown = s.taps;
        }
        if (drawn) {
          const on = !!s.line;
          for (const n of [drawn, pencil]) n.setAttribute('display', on ? 'inline' : 'none');
          if (on) { drawn.setAttribute('x1', x(s.line.from)); drawn.setAttribute('x2', x(s.line.to)); pencil.setAttribute('transform', `translate(${x(s.line.to)} ${top - 2})`); }
        }
        if (sentence) { const v = rulerLink(spec, s, 'written'); if (sentence.set(v?.line ?? null, int) && moving()) fx.flash(sentence.el); }
      },
    };
  }

  // writtenLength writes the length of object 0 on it while its row of cubes measures it. A tap, or Enter with focus
  // on it, switches between the short way, "9 cm", and words, "9 centimetres".
  function writtenLength() {
    const text = txt('hesap-written measure-written', 0, 0, ''), hit = el('rect', { class: 'measure-hit', height: 44, y: -22 });
    const g = el('g', { class: 'measure-written-length measure-moves', tabindex: 0, role: 'button', 'data-ref': 'length' }, [hit, text]);
    let long = false, shown = false;
    const words = () => { const n = lenOf(spec, s, 0), int = numbers(lang()).int(n); return long ? T(`cm-long-${pluralOf(lang(), n)}`, { n: int }) : T('cm', { n: int }); };
    const flip = () => { long = !long; fig.paint(false); if (moving()) fx.pop(text); };
    carry(g, { point: e => svgPoint(svg, e), start() {}, tap: flip });
    return {
      el: g,
      paint(at, len) {
        const on = measures(spec, s, 0);
        g.setAttribute('display', on ? 'inline' : 'none');
        if (on && !shown && moving()) fx.pop(text);
        shown = on;
        text.textContent = words();
        // The words fit on the object: a long one, "9 centimetres", is written smaller.
        const size = Math.max(11, Math.min(20, (len * 0.9) / (text.textContent.length * 0.6)));
        text.style.fontSize = `${size}px`;
        const w = Math.max(60, text.textContent.length * size * 0.6);
        hit.setAttribute('x', -w / 2); hit.setAttribute('width', w);
        g.setAttribute('transform', `translate(${at.x + len / 2} ${at.y})`);
        g.setAttribute('aria-label', text.textContent);
      },
    };
  }

  // unitsPart draws the pile of units and the units laid in the rows. A tap on the pile lays the next unit, a drag
  // from it lays one where it is dropped, and a drag on a row takes a laid unit to another spot, or back to its pile
  // when it leaves the bench.
  function unitsPart(geo) {
    const { k, x0, placeAt, rowY, numbered } = geo;
    const box = el('g', { class: 'measure-pile' }), reel = el('g', { class: 'measure-ball measure-moves', tabindex: 0, role: 'button' }, [el('circle', { class: 'measure-hit', r: 26 }), box]);
    let ghost = null; // ghost is a unit being dragged: its unit, where its start end is and the state without it.
    const ghostG = el('g', { class: 'measure-ghost' });
    const strip = new Map(); // A strip for each row with units, keyed by place and row.
    function drawUnit(u, k2, y, n) {
      const w = UNITS[u.unit] * k2, g = el('g', { transform: `translate(${geo.x0 + u.x * k2} ${y})` }, [unitShape(u.unit, w)]);
      // A cube carries its number inside it, and the other units above their row, or under the row under the object.
      const h = unitHeight(u.unit, w), y0 = u.unit === 'cube' ? 0 : u.row === 'bottom' ? h / 2 + 7 : -h / 2 - 7;
      if (n != null) g.append(txt(`measure-unit-num${u.unit === 'cube' ? ' measure-cube-num' : ''}`, w / 2, y0, numbers(lang()).int(n)));
      return g;
    }
    function paint() {
      box.replaceChildren(pileShape(s.unit));
      reel.setAttribute('aria-label', T(`pile-${s.unit}`));
      reel.setAttribute('transform', `translate(${geo.pile.x} ${geo.pile.y})`);
      const drawn = [];
      const keys = new Set(s.units.map(u => `${u.p}:${u.row}`));
      for (const key of keys) {
        const [p, row] = [Number(key.split(':')[0]), key.split(':')[1]], list = rowUnits(s, p, row);
        let far = -Infinity;
        list.forEach((u, j) => { const over = u.x < far; far = Math.max(far, endOf(u)); drawn.push(drawUnit(u, k, rowY(p, row) + (over ? 5 : 0), numbered ? j + 1 : null)); });
      }
      geo.layer.replaceChildren(...drawn);
      // The strips that take a laid unit, each over the units of its row.
      if (!ghost) geo.rows.replaceChildren(...[...keys].map(key => {
        const [p, row] = [Number(key.split(':')[0]), key.split(':')[1]], list = rowUnits(s, p, row);
        const a = Math.min(...list.map(u => u.x)), b = Math.max(...list.map(endOf));
        const r = el('rect', { class: 'measure-row-hit measure-moves', x: x0 + a * k, y: rowY(p, row) - 22, width: (b - a) * k, height: 44 });
        rowDrag(r, p, row);
        return r;
      }));
      ghostG.replaceChildren(...(ghost ? [drawUnit({ ...ghost, x: 0, row: 'top' }, k, ghost.y, null)] : []));
      if (ghost) ghostG.firstChild.setAttribute('transform', `translate(${ghost.px} ${ghost.y})`);
    }
    // place drops a ghost unit and goes back to its pile when it lands on no object.
    function place(from, unit, q, px) {
      const p = placeAt(q.y), next = p === null ? null : dropUnit(spec, from, unit, p, (px - x0) / k);
      ghost = null;
      if (next) change(next); else change(from === s ? s : { ...from });
    }
    carry(reel, {
      point: e => svgPoint(svg, e),
      start(q) { if (frozen()) return false; ghost = { unit: s.unit, px: q.x - UNITS[s.unit] * k / 2, y: q.y, dx: -UNITS[s.unit] * k / 2 }; paint(); },
      move(q) { ghost.px = q.x + ghost.dx; ghost.y = q.y; paint(); },
      drop(q) { const gh = ghost; if (!q || !gh) { ghost = null; return paint(); } place(s, gh.unit, q, gh.px); },
      tap() { ghost = null; change(layNext(spec, s)); },
    });
    function rowDrag(r, p, row) {
      let from = null;
      carry(r, {
        point: e => svgPoint(svg, e),
        start(q) {
          const list = s.units.map((u, j) => ({ u, j })).filter(x => x.u.p === p && x.u.row === row);
          if (!list.length || frozen()) return false;
          const near = list.sort((a, b) => Math.abs(a.u.x + UNITS[a.u.unit] / 2 - (q.x - x0) / k) - Math.abs(b.u.x + UNITS[b.u.unit] / 2 - (q.x - x0) / k))[0];
          from = lift(s, near.j);
          const px = x0 + near.u.x * k;
          ghost = { unit: near.u.unit, px, y: rowY(p, row), dx: px - q.x, keep: near.u };
          s = from; paint();
        },
        move(q) { ghost.px = q.x + ghost.dx; ghost.y = q.y; paint(); },
        drop(q) {
          const gh = ghost;
          if (!gh) return;
          // A tap puts the unit back where it lay. A unit dropped off the bench goes back to its pile.
          if (!q) { ghost = null; return change({ ...from, units: [...from.units, gh.keep] }); }
          if (q.y > geo.bottom + 30 || q.y < 0) { ghost = null; return change({ ...from }); }
          place(from, gh.unit, q, gh.px);
        },
        tap() { const gh = ghost; ghost = null; if (gh) { s = { ...from, units: [...from.units, gh.keep] }; fig.paint(false); refresh(); } },
      });
    }
    return { nodes: [reel, ghostG], paint };
  }

  // The floor: things standing in places from left to right, each on the box of its place or on the floor itself,
  // drawn to scale, k pixels to the centimetre.
  function floorFig() {
    const n = placesOf(spec), boxes = spec.boxes ?? Array(n).fill(0), order = spec.order;
    const W = Math.min(area.w - 2 * PAD, Math.max(360, n * 150)), pw = W / n, read = spec.reading ? READ : 0, below = 26 + (order ? 22 : 0);
    const tallest = Math.max(...spec.objects.map(o => o.length)) + Math.max(...boxes), widest = Math.max(...spec.objects.map(o => widthOf(o.kind, o.length, 1)));
    const k = Math.min((area.h - 2 * PAD - 12 - below - read) / (tallest * 1.06), pw * 0.8 / widest), floor = 12 + tallest * 1.06 * k, H = floor + below + read;
    const cx = p => (p + 0.5) * pw, posOf = i => ({ x: cx(s.place[i]), y: floor - boxes[s.place[i]] * k, a: 0 });
    const nodes = [el('rect', { class: 'measure-ground', x: 0, y: floor, width: W, height: 10 }), el('line', { class: 'measure-start', x1: 0, y1: floor, x2: W, y2: floor, 'data-ref': 'start-line' })];
    for (let p = 0; p < n; p++) {
      const bw = Math.min(pw * 0.8, 50 * k), bh = boxes[p] * k;
      if (bh) nodes.push(el('rect', { class: 'measure-box', x: cx(p) - bw / 2, y: floor - bh, width: bw, height: bh, rx: 2 }), el('path', { class: 'measure-flap', d: `M ${cx(p) - bw / 2} ${floor - bh * 0.7} H ${cx(p) + bw / 2}` }));
      nodes.push(txt('measure-place-num', cx(p), floor + 22, String(p + 1)));
    }
    if (order) { const [first, last] = orderWords(spec, order); nodes.push(txt('measure-order', cx(0), floor + 44, T(first)), txt('measure-order', cx(n - 1), floor + 44, T(last))); }
    const said = readingLine(W / 2, H - READ / 2 + 4), layer = el('g');
    let held = null;
    const objs = spec.objects.map((o, i) => {
      const h = o.length * k, w = widthOf(o.kind, h, k), hw = Math.max(22, w / 2 + 4);
      const inner = el('g', { class: `measure-obj measure-kind-${o.kind}${o.letter ? ` measure-hue-${LETTERS.indexOf(o.letter)}` : ''}` }, [standing(o.kind, h, k)]);
      if (o.letter) { const t = tag(o.letter); t.setAttribute('transform', `translate(0 ${-h * 0.62})`); inner.append(t); }
      const g = el('g', { class: 'measure-thing measure-moves', tabindex: 0, role: 'button', 'aria-label': nameFor(i), 'data-n': i }, [el('rect', { class: 'measure-hit', x: -hw, y: -h - 4, width: 2 * hw, height: h + 8 }), inner]);
      const c = { g, inner, at: { ...posOf(i) }, tween: null };
      put(c);
      let dx = 0, dy = 0;
      carry(g, {
        point: e => svgPoint(svg, e), raise: () => layer.append(g),
        start(q) { c.tween?.pause(); held = c; dx = c.at.x - q.x; dy = c.at.y - q.y; },
        move(q) { c.at = { x: q.x + dx, y: q.y + dy, a: 0 }; put(c); },
        drop(q) { held = null; change(q ? drop(spec, s, i, clamp(Math.floor(c.at.x / pw), 0, n - 1)) : s); },
      });
      nudge(g, { step(ax) { const p = s.place[i] + ax; if (ax && p >= 0 && p < n) change(drop(spec, s, i, p)); } });
      layer.append(g);
      return c;
    });
    return {
      w: W, h: H, objs, nodes: [...nodes, layer, said],
      paint(anim) {
        objs.forEach((c, i) => { if (c !== held) glide(c, posOf(i), anim); });
        said.setAttribute('display', spec.reading ? 'inline' : 'none'); say(said, words());
      },
      stop() { for (const c of objs) c.tween?.pause(); },
    };
  }

  // The floor with the tape standing up from it between place 1 at its left and place 2 at its right, its case at
  // the top and its end hanging, for heights. A door stands in place 1 with its handle 100 cm up, cut at the top.
  function floorTapeFig() {
    const to = lastOf(spec), int = n => numbers(lang()).int(n), W = Math.min(area.w - 2 * PAD, 420);
    const k = (area.h - 2 * PAD_Y - 40 - CASE) / to, floor = CASE + 20 + to * k, H = floor + 34, tapeX = W / 2 - TAPE_W / 2;
    const pt = (u, v) => ({ x: tapeX + v, y: floor - u * k });
    const word = n => n.m !== undefined ? T('m', { m: int(n.m) }) : int(n.n);
    const t = tapeShape({ pt, k, to, up: true, word });
    // The lens stands to the right of the tape and shows its numbers running up, as the tape does; a drag up or down
    // inside it moves the end of the tape a centimetre for every 21 pixels.
    const lens = k < 12 ? tapeLens({ word, up: true, slide: cm => change(endTo(spec, s, s.end + cm, 0), false) }) : null;
    lens?.grab({ point: e => svgPoint(svg, e), carry });
    const nodes = [el('rect', { class: 'measure-wall-paper', x: 0, y: 0, width: W, height: floor }), el('rect', { class: 'measure-ground', x: 0, y: floor, width: W, height: 12 }), el('line', { class: 'measure-start', x1: 0, y1: floor, x2: W, y2: floor, 'data-ref': 'start-line' })];
    const things = spec.objects.map((o, i) => {
      const cx = o.place === 2 ? W * 0.78 : W * 0.22, h = o.kind === 'door' ? floor + 10 : o.length * k;
      const g = o.kind === 'door' ? door(Math.min(W * 0.36, 90 * k + 30), h, 100 * k) : standing(o.kind, h, k);
      return el('g', { class: `measure-obj measure-kind-${o.kind}`, transform: `translate(${cx} ${floor})`, 'data-ref': o.id }, [g]);
    });
    const handle = el('g', { class: 'measure-tip measure-moves', tabindex: 0, role: 'button', 'aria-label': T('tape-end') }, [el('circle', { class: 'measure-hit', r: 22 }), el('circle', { class: 'measure-knob', r: 7 })]);
    let from = 0;
    carry(handle, { point: e => svgPoint(svg, e), start(q) { from = q.y - pt(s.end, 0).y; }, move(q) { change(endTo(spec, s, (floor - (q.y - from)) / k, k * fig.scale), false); }, drop() {} });
    nudge(handle, { step(ax, ay) { if (ay) change(endTo(spec, s, s.end - ay, 0), false); } });
    return {
      w: W, h: H, objs: [], nodes: [...nodes, ...things, ...t.back, t.brackets, handle, ...(lens ? [lens.el] : [])],
      paint() {
        t.paint(s.end, s.shown);
        const p = pt(s.end, TAPE_W / 2); handle.setAttribute('transform', `translate(${p.x} ${p.y})`);
        if (lens) {
          const u = spec.objects.length ? spec.objects[0].length : to, on = s.shown === 'cm';
          lens.show(on);
          if (on) { const q = pt(u, TAPE_W + 4); lens.at(q.x, q.y, 4, H - 4); lens.draw(u, s.end, to); }
        }
      },
      stop() {},
    };
  }

  // Two rooms side by side seen from above, the living room and the bedroom, with a wall between them and the
  // doorway a gap in that wall between two posts, so its width runs up the figure. The sofa shows both its lengths:
  // arm to arm across the figure and front to back up it, its back at the top. Every object of the rooms is fixed,
  // and a drag gives it a shake. The string is the one thing that goes from one room to the other, laid along either
  // length of the sofa or up the doorway from its lower post.
  function roomsFig() {
    const wall = 16, post = 8, gap = 30, o = spec.objects[0], sp = spec.spaces[0], across = o.across ?? o.length;
    const first = across + 2 * gap, second = 140, wide = first + wall + second;
    // The rooms are deep enough for a string as long as the sofa from arm to arm to lie up the doorway.
    const deep = Math.max(o.length + 2 * gap + 30, sp.length + 2 * post + 2 * gap, across + gap + 10);
    const foot = spec.string ? 56 : 0, read = spec.reading ? READ : 0;
    const W = Math.min(area.w - 2 * PAD, WIDEST), k = Math.min(W / wide, (area.h - 2 * PAD - 20 - foot - read) / deep), H = deep * k + 8 + foot + read;
    const w = wide * k, wallX = first * k, x2 = (first + wall) * k, top = 4, bottom = top + deep * k;
    // The doorway: a gap low in the wall between the rooms, with a post at each end.
    const gapBottom = bottom - gap * k, gapTop = gapBottom - sp.length * k;
    const nodes = [
      el('rect', { class: 'measure-room', x: 0, y: top, width: first * k, height: deep * k }),
      el('rect', { class: 'measure-room', x: x2, y: top, width: second * k, height: deep * k }),
      el('rect', { class: 'measure-wall', x: wallX, y: top, width: wall * k, height: gapTop - post * k - top }),
      el('rect', { class: 'measure-wall', x: wallX, y: gapBottom + post * k, width: wall * k, height: bottom - gapBottom - post * k }),
      el('g', { class: 'measure-shape measure-doorway', 'data-ref': sp.id }, [
        el('rect', { class: 'measure-post', x: wallX - 2, y: gapTop - post * k, width: wall * k + 4, height: post * k }),
        el('rect', { class: 'measure-post', x: wallX - 2, y: gapBottom, width: wall * k + 4, height: post * k }),
      ]),
    ];
    // The sofa from above: its back along the top, its arms at the two ends and its front at the bottom.
    const sw = across * k, sd = o.length * k, sx = gap * k, sy = top + gap * k + 10;
    const inner = el('g', { class: `measure-obj measure-kind-${o.kind}` }, [sofaTop(sw, sd), pin(sw / 2, sd / 2)]);
    const g = el('g', { class: 'measure-thing measure-fixed', tabindex: 0, role: 'button', 'aria-label': nameFor(0), 'data-n': 0, transform: `translate(${sx} ${sy})` }, [el('rect', { class: 'measure-hit', x: -4, y: -4, width: sw + 8, height: sd + 8 }), inner]);
    carry(g, { point: e => svgPoint(svg, e), start() { shake(inner); return false; }, tap: () => shake(inner) });
    // Faint guides show where a string lies along each length of the sofa.
    const guides = spec.string ? [el('line', { class: 'measure-guide', x1: sx, y1: sy + sd + 8, x2: sx + sw, y2: sy + sd + 8 }), el('line', { class: 'measure-guide', x1: sx - 8, y1: sy + sd, x2: sx - 8, y2: sy })] : [];
    const objs = [{ g, inner }];
    const said = readingLine(w / 2, H - READ / 2 + 4, w);
    const within = (q, x1, x3, y1, y3) => q.x >= x1 - 12 && q.x <= x3 + 12 && q.y >= y1 - 12 && q.y <= y3 + 12;
    const doorX = wallX + wall * k / 2;
    const string = spec.string ? stringPart({
      k, ball: { x: first * k / 2, y: bottom + 4 + foot / 2 }, origin: { x: 0, y: 0 },
      // A drop over the sofa's arm lays the string front to back, and anywhere else on it arm to arm.
      thingAt(q) {
        if (within(q, sx, sx + sw, sy, sy + sd)) return { o: 0, side: q.x < sx + Math.min(sw * 0.25, 40) ? 'deep' : 'wide' };
        if (within(q, wallX - 20, wallX + wall * k + 20, gapTop - post * k, gapBottom + post * k)) return { sp: 0 };
        return null;
      },
      startOf: on => on.sp !== undefined ? { x: doorX, y: gapBottom, dir: 'up' } : on.side === 'deep' ? { x: sx - 8, y: sy + sd, dir: 'up' } : { x: sx, y: sy + sd + 8 },
      // The string stays inside the rooms: up to the top wall, or across to the living room's wall.
      most: on => !on ? across : on.sp !== undefined ? Math.floor((gapBottom - top) / k) : on.side === 'deep' ? Math.floor((sy + sd - top) / k) : Math.floor((wallX - sx) / k),
      order: () => [{ o: 0, side: 'deep' }, { o: 0, side: 'wide' }, { sp: 0 }],
      first: () => ({ o: 0, side: 'deep' }),
    }) : null;
    return {
      w, h: H, objs, nodes: [...nodes, ...guides, g, ...(string ? string.nodes : []), said],
      paint() { string?.paint(); said.setAttribute('display', spec.reading ? 'inline' : 'none'); say(said, words()); },
      stop() {},
    };
  }

  // stringPart draws the string and its ball for a look. geo gives the pixels of a centimetre, where the ball waits,
  // the thing under a point, the start of the string on a thing, the longest the string may grow on a thing and the
  // origin a string on nothing is measured from. The ball dropped on a thing lays the string there, the tip stretches
  // it and is cut when let go, and a drag along the string carries it with its length.
  function stringPart(geo) {
    const k = geo.k, home = geo.ball;
    const thread = el('line', { class: 'measure-thread' }), cord = el('line', { class: 'measure-string', 'data-ref': 'string' }), frayed = el('path', { class: 'measure-frayed' });
    const body = el('line', { class: 'measure-string-hit' }), knob = el('circle', { class: 'measure-knob', r: 6 });
    const tip = el('g', { class: 'measure-tip measure-moves', tabindex: 0, role: 'button', 'aria-label': T('string-tip') }, [el('circle', { class: 'measure-hit', r: 22 }), knob]);
    const reel = el('g', { class: 'measure-ball measure-moves', tabindex: 0, role: 'button', 'aria-label': T('ball') }, [el('circle', { class: 'measure-hit', r: 24 }), ball(15)]);
    const carried = el('g', { class: 'measure-moves measure-carried', tabindex: 0, role: 'button', 'aria-label': T('string') }, [body]);
    let held = null, ghost = null; // held is the string as it is carried, ghost the ball as it is dragged.
    const startNow = () => { const st = s.string; if (held) return held; if (!st) return null; if (st.on) return geo.startOf(st.on); return st.free ? { x: geo.origin.x + st.free.x * k, y: geo.origin.y + st.free.y * k } : null; };
    function paint() {
      const st = s.string, a = startNow(), b = ghost ?? home;
      reel.setAttribute('transform', `translate(${b.x} ${b.y})`);
      const on = !!(st && a);
      for (const n of [cord, frayed, carried, tip]) n.setAttribute('display', on ? 'inline' : 'none');
      thread.setAttribute('display', on && !st.cut ? 'inline' : 'none');
      if (!on) return;
      // A string runs to the right, or up along a thing that runs up the figure, as the sofa from front to back.
      const up = a.dir === 'up', t = up ? { x: a.x, y: a.y - st.len * k } : { x: a.x + st.len * k, y: a.y };
      for (const n of [cord, body]) { n.setAttribute('x1', a.x); n.setAttribute('y1', a.y); n.setAttribute('x2', t.x); n.setAttribute('y2', t.y); }
      thread.setAttribute('x1', t.x); thread.setAttribute('y1', t.y); thread.setAttribute('x2', home.x); thread.setAttribute('y2', home.y);
      // A cut string ends in loose threads, and an uncut one in the knob that leads back to the ball.
      frayed.setAttribute('d', !st.cut || !st.len ? '' : up ? `M ${t.x} ${t.y} l -5 -5 M ${t.x} ${t.y} l 0 -7 M ${t.x} ${t.y} l 5 -5` : `M ${t.x} ${t.y} l 5 -5 M ${t.x} ${t.y} l 7 0 M ${t.x} ${t.y} l 5 5`);
      knob.setAttribute('display', st.cut ? 'none' : 'inline');
      tip.setAttribute('transform', `translate(${t.x} ${t.y})`);
    }
    const screen = () => k * fig.scale;
    // along gives how far a point lies from the string's start along the way it runs, in pixels.
    const along = (q, a) => (a.dir === 'up' ? a.y - q.y : q.x - a.x);
    carry(reel, {
      point: e => svgPoint(svg, e),
      start() { if (frozen()) return false; ghost = { ...home }; },
      move(q) { ghost = q; paint(); },
      drop(q) { ghost = null; const on = q && geo.thingAt(q); if (on) change(lay(s, on)); else paint(); },
      // A tap or a key lays the string on the first thing, so a reader can lay it without a drag.
      tap() { ghost = null; const on = geo.first(); if (on) change(lay(s, on)); else paint(); },
    });
    let from = 0;
    carry(tip, {
      point: e => svgPoint(svg, e),
      start(q) { if (frozen()) return false; from = along(q, startNow()) - s.string.len * k; },
      move(q) { s = stretch(spec, s, (along(q, startNow()) - from) / k, screen(), geo.most(s.string.on)); if (cs) cs.checked = false; fig.paint(false); refresh(); },
      drop() { change(cut(s)); },
      // The tip lies on top of a thing too, so a tap on it is a tap on that thing.
      tap() { if (s.string?.on) geo.tap?.(s.string.on); },
    });
    nudge(tip, { step(ax) { if (ax && !frozen()) { s = stretch(spec, s, s.string.len + ax, 0, geo.most(s.string.on)); fig.paint(false); refresh(); } }, rest: () => change(cut(s)) });
    let grip = null;
    carry(carried, {
      point: e => svgPoint(svg, e),
      start(q) { if (frozen()) return false; const a = startNow(); grip = { x: a.x - q.x, y: a.y - q.y, dir: a.dir }; },
      move(q) { held = { x: q.x + grip.x, y: q.y + grip.y, dir: grip.dir }; paint(); },
      drop(q) {
        const at = held; held = null;
        if (!q || !at) return paint();
        const on = geo.thingAt(q);
        change(carryString(s, on, on ? null : { x: (at.x - geo.origin.x) / k, y: (at.y - geo.origin.y) / k }));
      },
      // The string lies on top of a thing, so a tap on it is a tap on that thing.
      tap() { held = null; if (s.string?.on) geo.tap?.(s.string.on); paint(); },
    });
    // Up and Down carry the string to the thing above or below, for a reader with keys.
    nudge(carried, { step(ax, ay) {
      if (!ay || !s.string) return;
      const list = geo.order(), at = list.findIndex(on => JSON.stringify(on) === JSON.stringify(s.string.on)), next = list[at < 0 ? 0 : at + ay];
      if (next) change(carryString(s, next));
    } });
    return { nodes: [thread, cord, frayed, carried, tip, reel], paint };
  }

  function nameFor(i) { const o = spec.objects[i], thing = T(`kind-${o.kind}`); return o.letter ? T('lettered', { thing, letter: o.letter }) : thing; }

  // refresh writes the reading into the text and judges a challenge.
  // value gives the words of a link as the figure stands: the reading, a count, or a dash.
  function value(id) {
    if (id === 'reading') return words();
    if (toolOf(spec) !== 'none' && ([...RULER_LINKS, 'written', 'metres', 'estimate', 'check'].includes(id) || /^(length|metres|left|right)-/.test(id) || (id === 'count' && spec.unit === 'stride'))) return ruledWords(spec, s, id, n => numbers(lang()).int(n), T, lang());
    const n = counted(spec, s, id);
    if (n === null) return DASH;
    return id === 'length' ? cmWords(spec, n, m => numbers(lang()).int(m), T, lang()) : numbers(lang()).int(n);
  }
  // refresh writes the reading and the counts into the readouts and the text, and judges a challenge.
  function refresh() {
    const ids = spec.scene === 'ruler' ? rulerMeasures(spec) : measuresOf(spec);
    for (const c of chips) if (c.set(value(c.id)) && moving()) fx.flash(c.el);
    // The stride button rests when the next stride would end past the far wall.
    if (strideBtn) strideBtn.disabled = !canStride(spec, s);
    // The estimate is set before Measure and stays as it was once the ruler shows.
    if (estCtl) { if (s.measured) estCtl.el.querySelectorAll('button, input').forEach(b => { b.disabled = true; }); else estCtl.set(s.estimate); }
    live(host, { value: id => ids.includes(id) ? value(id) : null });
    judge();
  }
  // judge writes a challenge's line and whether its goal holds. The objects swell the first time it does.
  function judge() {
    if (!goal || !target) return;
    // A goal checked once a draw keeps the result of its Check until Another one.
    const name = base.challenge.goal, g = ALL_GOALS[name], r = lock(g, cs, cs.locked ?? g.holds({ ...s, checked: cs.checked }, spec, base.challenge, target));
    restCheck(checkBtn, cs);
    // A line that counts clips takes the plural form of its count, "1 clip", "3 clips".
    const many = n => `-${pluralOf(lang(), n)}`;
    goal.say(T(`goal-${name}${target.order ? `-${target.order}` : ''}${name === 'longer-by' ? many(target.by) : ''}`, vars()));
    if (goal.show(r.done, r.note ? T(`note-${name}-${r.note}${name === 'longer-by' ? many(r.vars.len) : ''}`, { ...vars(), ...noteVars(r.vars) }) : undefined) && moving() && fig) fx.cheer(fig.objs.map(c => c.inner));
  }
  // noteVars writes the numbers of a note in the page's language, and the name of a picked stick, "Stick C".
  function noteVars(v = {}) {
    const int = n => numbers(lang()).int(n), out = {};
    for (const [key, n] of Object.entries(v)) out[key] = key === 'pick' ? capital(nameOf(spec, n, T), lang()) : key === 'got' ? metresWords(n, int, T) : int(n);
    if (v.pick !== undefined) out.name = out.pick;
    return out;
  }
  function vars() {
    const int = n => numbers(lang()).int(n), L = target.length ?? 0;
    const v = { thing: T(`kind-${target.kind ?? 'stick'}`), things: T(`kinds-${target.kind ?? 'stick'}`), n: int(target.by ?? 0), length: int(L), at: int(target.at ?? 0) };
    // The tape's goal says its length in metres and centimetres, and its hint counts past 100.
    if (base.challenge.goal === 'estimate-line') v.d = int(Math.abs(L - 10));
    if (base.challenge.goal === 'pull-tape') Object.assign(v, { m: metresWords(L, int, T), c: int(L - 100), n: int(L), tens: int(Math.floor(L / 10) * 10), ones: int(L % 10) });
    return v;
  }
  // A hint that counts fingernails takes the plural form of its count, "1 fingernail", "4 fingernails".
  const hintKey = name => { const h = ALL_GOALS[name].hintKey; if (!h) return `hint-${name}${target.order ? `-${target.order}` : ''}${name === 'longer-by' ? `-${pluralOf(lang(), target.by)}` : ''}`; return `hint-${name}-${h(target)}${name === 'estimate-line' ? `-${pluralOf(lang(), h(target) === 'zero' ? target.length : Math.abs(target.length - 10))}` : ''}`; };

  // The panel holds a challenge's line and Check, or the unit segment, the button that takes the units back and
  // the readouts.
  let chips = [];
  function chipName(id) {
    if (id === 'count') return T(`out-${unitOf(spec)}`);
    const u = Object.keys(UNIT_LINK).find(x => UNIT_LINK[x] === id);
    if (u) return T(`out-${u}`);
    if (['gaps', 'overlaps', 'difference', 'length', 'left', 'right', 'spaces', 'marks', 'metres', 'check'].includes(id)) return T(`out-${id}`);
    const o = spec.objects.find(x => [`count-${x.id}`, `length-${x.id}`, `metres-${x.id}`, `left-${x.id}`, `right-${x.id}`].includes(id));
    // A ruler's two objects name their ends and length: "Crayon, left end", "Leaf, length".
    const part = /^(left|right)-/.exec(id)?.[1] ?? (toolOf(spec) === 'ruler' && /^length-/.test(id) ? 'length' : null);
    return part ? T('of-thing', { thing: capital(nameFor(spec.objects.indexOf(o)), lang()), part: T(`out-${part}`).toLocaleLowerCase(lang()) }) : capital(nameFor(spec.objects.indexOf(o)), lang());
  }
  function drawPanel() {
    goal = null; chips = []; strideBtn = null; checkBtn = null; estCtl = null;
    if (!base.challenge) {
      const ctls = [];
      const seg = segmentOf(spec);
      if (seg) ctls.push(segment({ id: 'unit', label: T('unit'), items: seg.map(u => [u, T(`out-${u}`)]), value: s.unit, pick: u => change(switchUnit(s, u)) }));
      // A tape whose marks switch has a segment "Marks" with Centimetres and Metres.
      if (typeof spec.marks === 'object') ctls.push(segment({ id: 'marks', label: T('marks'), items: spec.marks.segment.map(m => [m, T(`marks-${m}`)]), value: s.shown, pick: m => change(showMarks(s, m)) }));
      // The estimate's control, the button that takes a stride and the button Measure.
      if (spec.estimate) {
        const c = spec.estimate, kind = c.stepper ? 'stepper' : 'slider', [lo, hi] = c[kind], opts = { id: 'estimate', label: T('out-estimate'), min: lo, max: hi, value: s.estimate, write: n => T('about', { n: numbers(lang()).int(n) }) };
        estCtl = kind === 'stepper' ? stepper({ ...opts, change: v => change(estimateTo(spec, s, v)) }) : slider({ ...opts, input: v => change(estimateTo(spec, s, v), false) });
        ctls.push(estCtl);
        // Another one of the object draws a new length, 5 to 19 cm and not the last, so the reader estimates again.
        const o = spec.objects[0];
        ctls.push(button({ label: T('another-thing', { thing: T(`kind-${o.kind}`) }), act: 'another-thing', press: () => {
          let n; do n = 5 + Math.floor(Math.random() * 15); while (n === lenOf(spec, s, 0));
          s = anotherLength(spec, s, n); if (estCtl) estCtl.set(s.estimate); fig?.paint(true); refresh();
        } }));
      }
      if (spec.unit === 'stride') { strideBtn = button({ label: T('stride'), act: 'stride', press: () => change(strideNext(spec, s)) }); ctls.push(strideBtn); }
      if (spec.measure) ctls.push(button({ label: T('measure'), act: 'measure', primary: true, press: () => change(measureNow(spec, s)) }));
      if (spec.clear) ctls.push(button({ label: T(`clear-${unitOf(spec)}`) ?? T('clear'), act: 'clear', press: () => change(clear(s)) }));
      chips = spec.readout.map(id => chip({ id, label: chipName(id) }));
      for (const c of chips) c.width(2);
      panel.replaceChildren(...[ctls.length ? line('ctls', ctls) : null, chips.length ? line('out', chips) : null].filter(Boolean));
      return;
    }
    const name = base.challenge.goal;
    goal = goalRow({ T, motion: moving() ? fx : null, hint: on => on ? T(hintKey(name), vars()) : null,
      another: () => { deal(); goal.reset(); restCheck(checkBtn, cs); build(); } });
    // Check on an estimate slides the ruler in under the strip, so the reader sees how long the line is.
    const press = () => {
      if (cs.checked || frozen()) return;
      cs.checked = true; refresh();
      // A Check that ends an estimate's draw slides the ruler in, and a Check with no line leaves Check to press again.
      if (ALL_GOALS[name].final && frozen()) { s = measureNow(spec, s); fig?.paint(true); }
      if (!frozen()) cs.checked = false;
    };
    checkBtn = check({ T, press });
    restCheck(checkBtn, cs);
    panel.replaceChildren(goal.el, line('ctls', [checkBtn]));
  }

  function point(id, on) {
    if (!spec) return;
    if (lightsOf(spec).includes(id)) return fig?.light?.(id, on);
    for (const part of svg.querySelectorAll(`[data-ref="${id}"]`)) part.classList.toggle('measure-hot', on);
    for (const part of panel.querySelectorAll('[data-ref]')) part.classList.toggle('hot', on && part.dataset.ref === id);
  }

  return {
    show(page) { base = page; deal(); drawPanel(); build(); if (!fig) refresh(); },
    hide() { fig?.stop(); fig = null; spec = null; base = null; goal = null; svg.replaceChildren(); },
    point,
    lang() { if (!spec) return; const was = goal; drawPanel(); goal?.keep(was); build(); if (!fig) refresh(); },
  };
}

