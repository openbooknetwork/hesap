// The share scene: counters in a tray shared onto plates. A tap on the tray puts a counter on the plate whose turn
// the arrow shows, a tap on a plate sends a counter back or down to a small plate, and a drag carries a counter to any
// place. A challenge draws a set and a fraction, and the reader shares the set onto as many plates as it needs.
import { PLATES, SMALL, opening, counts, measuresOf, lineOf, pairsOf, turnOf, stuck, move, tap, halve, unhalve, placeOf, plateIds, sameKey } from './share-model.js';
import { SHARE_GOALS, ANSWER, verdict } from './share-goals.js';
import { tray, bar, plates, room } from './share-figures.js';
import { counter, show, put } from './counter.js';
import { arrange, nearest } from './places.js';
import { writtenLine, words, reading, DASH } from '../../kit/written.js';
import { writtenFraction } from '../../kit/fraction.js';
import { carry } from '../../kit/move.js';
import { driver } from './driver.js';
import { svg as el, svgPoint } from '../../kit/dom.js';
import { stepper, segment, chip, button, row, check } from '../../kit/panel.js';
import { goalRow, checkState, lock, frozen, restCheck } from '../../kit/goal.js';
import { live } from '../../kit/text.js';
import { numbers } from '../../kit/format.js';
import { dice, fresh, another } from '../../kit/random.js';

const MAX = 1.7; // A figure grows to at most this scale on a wide stage.
const PAD = 14; // The figure keeps this far from the stage's edges, in pixels.
const idOf = i => `o${i}`;

export default function share({ host, stage, panel, T, lang, moving, motion: fx }) {
  const go = driver(fx);
  const back = el('g'), wires = el('g'), layer = el('g', { class: 'counters-layer' }), hits = el('g');
  const arrow = el('g', { class: 'counters-turn', display: 'none' }, [el('path', { class: 'counters-turn-head', d: 'M 0 -9 L 10 7 L -10 7 Z' })]);
  // The line under the plates writes its fraction stacked, and its number of counters and its answer link the whole
  // set and plate 1.
  const written = writtenLine({ T, refs: { a: 'whole', c: 'plate-1' }, fraction: writtenFraction({ refs: {} }) });
  const svg = el('svg', { class: 'counters-svg' }, [back, wires, layer, arrow, hits, written.el]);
  stage.appendChild(svg);
  // spec is the page and s its counters, by number, in each place. geo holds the places of the figure as drawn, nodes
  // the drawn counter of each number, hold the counter the reader carries, and at the place of the arrow. On a
  // challenge page target is the draw, answer the number on the answer stepper, cs the reader's Check, goal the
  // challenge's line and checkBtn its Check button.
  let spec = null, s = null, geo = null, area = { w: 0, h: 0 }, nodes = new Map(), hold = null, chips = [], at = null;
  let target = null, answer = null, cs = null, goal = null, checkBtn = null, halveBtn = null, platesSeg = null, answerStep = null;

  const int = n => numbers(lang()).int(n);
  const label = id => {
    if (SMALL.includes(id)) return T(`share-plate-${id.at(-1) === 'a' ? 'left' : 'right'}`, { k: int(Number(id.slice(6, -1))) });
    if (id.startsWith('plate-')) return T('share-plate', { k: int(Number(id.slice(6))) });
    if (id === 'tray' && spec.look === 'chocolate') return T('share-wrapper');
    return T(`share-${id}`) ?? T(id);
  };
  new ResizeObserver(() => { const r = svg.getBoundingClientRect(); if (spec && (Math.round(r.width) !== area.w || Math.round(r.height) !== area.h)) build(); }).observe(svg);

  // begin sets the counters as the page opens. A challenge draws its set and fraction, and the segment's start.
  function begin() {
    const c = spec.challenge;
    if (!c) { s = opening(spec); return; }
    const roll = dice(fresh()), g = SHARE_GOALS[c.goal];
    target = another(g, c, spec, roll, target);
    const k = g.plates(roll);
    answer = g.answerStart(roll, target);
    s = opening({ plates: k }, target.n, k);
    cs = checkState();
  }

  // build draws the figure to fit the stage and puts every counter in its place.
  function build() {
    const r = svg.getBoundingClientRect(); area = { w: Math.round(r.width), h: Math.round(r.height) };
    if (!area.w || !area.h) { geo = null; return; } // A phone is showing the text, so the figure is drawn when the stage shows.
    const pair = spec.pair === 'auto', cap = pair ? s.n : room(s.n, s.k);
    const blocks = [spec.look === 'chocolate' ? bar(s.n) : tray(s.n), plates(s.k, cap, { pair, line: spec.written, halve: spec.halve ? room(s.n, 4) : 0 })];
    const best = arrange(blocks, Math.max(1, area.w - 2 * PAD), Math.max(1, area.h - 2 * PAD)), scale = Math.min(MAX, best.scale);
    const cx = best.w / 2, cy = best.h / 2;
    svg.setAttribute('viewBox', `${cx - area.w / 2 / scale} ${cy - area.h / 2 / scale} ${area.w / scale} ${area.h / scale}`);
    svg.style.setProperty('--counters-k', scale);
    geo = { places: {}, refs: {}, k: scale };
    const drawn = [];
    for (const it of best.items) { const d = it.v.draw(it.x, it.y); drawn.push(...d.nodes); Object.assign(geo.places, d.places); Object.assign(geo.refs, d.refs ?? {}); }
    back.replaceChildren(...drawn);
    if (geo.refs.line) written.at(geo.refs.line.x, geo.refs.line.y); else written.set(null);
    for (const n of nodes.values()) n.tween?.pause();
    layer.replaceChildren(); nodes = new Map(); park(); delete hits.dataset.places;
    render('jump');
  }
  const placeIds = () => Object.keys(s.lists);

  // A place takes a press anywhere on it, so a finger needs no aim at one counter. A tap moves the counter nearest
  // the finger, and a drag carries it. Enter or Space on a focused place moves its last counter.
  function press(place) {
    const P = geo.places[place], b = P.box;
    const zone = place === 'tray' || spec.pair === 'auto' ? el('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 14 }) : el('circle', { cx: P.c.x, cy: P.c.y, r: P.r });
    for (const [k, v] of Object.entries({ class: 'counters-press counters-share-hit', tabindex: 0, role: 'button', 'aria-label': label(place), 'data-place': place })) zone.setAttribute(k, v);
    let id = null, dx = 0, dy = 0;
    carry(zone, {
      point: e => svgPoint(svg, e),
      start(q) {
        if (frozen(cs)) return false; // A Check ends the draw, and the figure rests until Another one.
        const k = nearest(s.lists[place], i => nodes.get(idOf(i)).at, q);
        if (k === null) return false;
        const n = nodes.get(idOf(k)); id = k; dx = n.at.x - q.x; dy = n.at.y - q.y;
      },
      move(q) {
        const n = nodes.get(idOf(id));
        if (hold !== n) { hold = n; n.tween?.pause(); layer.append(n.g); n.g.classList.add('counters-held'); }
        put(n, { x: q.x + dx, y: q.y + dy });
      },
      drop(q) {
        const n = hold; hold = null; n?.g.classList.remove('counters-held');
        const p = q && { x: q.x + dx, y: q.y + dy }, to = p && placeIds().find(k => k !== place && geo.places[k].hit(p));
        if (to) changed(move(s, id, to)); else render('move');
      },
      tap() {
        if (frozen(cs)) return;
        if (id === null) id = s.lists[place].at(-1);
        if (id === undefined) return;
        const next = tap(s, id);
        if (next) changed(next); else if (moving()) go.shake(nodes.get(idOf(id)).pop);
      },
    });
    // A key press has no point, so it takes the last counter of the place.
    zone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') id = null; }, true);
    return zone;
  }

  // where gives the place of every counter.
  function where() {
    const out = new Map();
    for (const [place, list] of Object.entries(s.lists)) {
      const P = geo.places[place];
      list.forEach((i, j) => out.set(idOf(i), place === 'tray' ? P.pos(i) : P.pos(j, list.length)));
    }
    return out;
  }

  // render moves every counter to its place. After a change the reader made, a counter glides there, and pops when
  // it lands on a plate from another place.
  function render(how) {
    if (!geo) return;
    const to = where(), anim = how === 'move' && moving(), kind = spec.look === 'chocolate' ? 'chocolate' : 'disc';
    for (const [id, p] of to) {
      let n = nodes.get(id);
      if (!n) { n = counter(kind, 'b'); nodes.set(id, n); layer.append(n.g); put(n, p); n.home = placeOf(s, Number(id.slice(1))); continue; }
      const home = placeOf(s, Number(id.slice(1))), land = anim && home !== 'tray' && n.home !== home;
      n.home = home;
      if (n === hold || (n.at.x === p.x && n.at.y === p.y)) continue;
      n.tween?.pause();
      if (anim) n.tween = go.tween(n.at, { x: p.x, y: p.y }, () => show(n), 380, 'outCubic', land ? () => fx.pop(n.pop) : null); else put(n, p);
    }
    for (const g of geo.refs.small ?? []) g.setAttribute('display', s.halved ? 'inline' : 'none');
    // The press areas follow the places on show, and a focused one keeps the focus when they are made again.
    if (hits.dataset.places !== placeIds().join()) {
      const focused = hits.querySelector(':focus')?.dataset.place;
      hits.replaceChildren(...placeIds().map(press)); hits.dataset.places = placeIds().join();
      if (focused) hits.querySelector(`[data-place="${focused}"]`)?.focus();
    }
    paint(to, anim); refresh();
  }

  // paint draws the pair lines and moves the arrow to the plate whose turn it is. The arrow shows while the tray holds
  // a counter that a tap can give out.
  function paint(to, anim) {
    wires.replaceChildren(...pairsOf(spec, s).map(j => {
      const p = to.get(idOf(s.lists['plate-1'][j])), q = to.get(idOf(s.lists['plate-2'][j]));
      return el('line', { class: 'counters-wire counters-pair', x1: p.x, y1: p.y, x2: q.x, y2: q.y });
    }));
    // A Check that ends the draw takes the arrow away with the rest of the figure's moves.
    const on = s.lists.tray.length > 0 && !stuck(s) && !frozen(cs), p = geo.refs.arrows[plateIds(s.k).indexOf(turnOf(s, plateIds(s.k)))];
    arrow.setAttribute('display', on ? 'inline' : 'none');
    if (!on) { park(); return; }
    if (!at) at = { x: p.x, y: p.y };
    // The tween moves this place of the arrow, so a place parked meanwhile leaves it nothing to read.
    const a = at, draw = () => arrow.setAttribute('transform', `translate(${a.x} ${a.y})`);
    arrow.tween?.pause();
    if (anim && (a.x !== p.x || a.y !== p.y)) arrow.tween = go.tween(a, { x: p.x, y: p.y }, draw, 260); else { a.x = p.x; a.y = p.y; draw(); }
  }
  // park stops the arrow's glide and forgets its place, for an arrow that hides or a figure drawn again.
  function park() { arrow.tween?.pause(); arrow.tween = null; at = null; }

  // refresh writes every value that follows the counters, in the readouts, the written line and the text, and judges
  // a challenge.
  function refresh() {
    if (halveBtn) halveBtn.querySelector('span').textContent = T(s.halved ? 'share-unhalve' : 'share-halve');
    if (spec.challenge) return judge();
    const st = counts(spec, s), line = lineOf(spec, s), ids = measuresOf(spec);
    const value = id => {
      if (id === 'written') return words(line, int, T);
      if (id === 'reading') return reading(line, int, T);
      const v = st[id];
      return v == null ? DASH : id === 'same' ? T(sameKey(v)) : int(v);
    };
    for (const k of chips) if (k.set(value(k.id)) && moving()) go.flash(k.el);
    if (spec.written && geo && written.set(line, int) && moving()) go.flash(written.el);
    live(host, { value: id => ids.includes(id) ? value(id) : null });
  }

  // judge writes the goal and, once the reader has pressed Check, whether it holds or what is off. The answer stands
  // with the figure, which rests with Check until Another one.
  function judge() {
    const v = verdict(spec.challenge, target, cs, answer, T, int);
    goal.say(v.goal);
    if (goal.show(v.done, v.note) && moving()) go.cheer([...nodes.values()].map(n => n.pop));
  }

  function changed(next) { s = next; render('move'); }
  // replate sets out k plates and puts every counter back in the tray.
  function replate(k) { s = spec.challenge ? opening({ plates: k }, s.n, k) : opening({ ...spec, on: null }, s.n, k); build(); if (!geo) refresh(); }
  // rest sets the controls of a challenge still once its Check ends the draw, and free again for another one.
  function rest() { const on = frozen(cs); restCheck(checkBtn, cs); for (const ctl of [platesSeg, answerStep]) for (const b of ctl?.el.querySelectorAll('button') ?? []) b.disabled = on; if (!on) answerStep?.set(answer); }

  // The panel holds a challenge's line and Check, the stepper "Counters", the segment "Plates", the button that halves
  // each plate, and the readouts.
  function drawPanel() {
    const ctls = [], c = spec.challenge;
    goal = null; checkBtn = null; halveBtn = null; platesSeg = null; answerStep = null;
    if (c) goal = goalRow({ T, motion: moving() ? fx : null, another: () => { begin(); goal.reset(); drawPanel(); build(); if (!geo) refresh(); },
      hint: on => on ? T(`hint-${c.goal}-${target.fraction === 'one-half' ? 'half' : 'quarter'}`) : null });
    if (spec.nCtl) ctls.push(stepper({ id: 'whole', label: T('share-ctl-n'), min: spec.nCtl.lo, max: spec.nCtl.hi, value: s.n, write: int,
      change: v => { s = opening(spec, v); build(); if (!geo) refresh(); } }));
    if (spec.platesCtl || c) ctls.push(platesSeg = segment({ id: 'plates', label: T('share-ctl-plates'), items: PLATES.map(k => [k, int(k)]), value: s.k, pick: v => replate(Number(v)) }));
    if (spec.halve) ctls.push(halveBtn = button({ label: T('share-halve'), act: 'halve', press: () => changed(s.halved ? unhalve(s) : halve(s)) }));
    // The answer stepper, such as "One half of 14 is", which the goal judges. The plates are the tool to find it.
    if (c) ctls.push(answerStep = stepper({ id: 'answer', label: verdict(c, target, cs, answer, T, int).label, min: ANSWER[0], max: ANSWER[1], value: answer, write: int, change: v => { answer = v; } }));
    if (c) ctls.push(checkBtn = check({ T, press: () => { if (frozen(cs)) return; cs.checked = true; lock(SHARE_GOALS[c.goal], cs, SHARE_GOALS[c.goal].holds({ checked: true, answer }, null, c, target)); rest(); render('move'); if (!geo) refresh(); } }));
    chips = spec.readout.map(id => chip({ id, label: label(id) }));
    // The words of same take the room of the longer of its two readings, so the panel keeps its width as they change.
    for (const k of chips) k.width(k.id === 'same' ? Math.max(...['same', 'different'].map(v => T(sameKey(v)).length)) : 2);
    panel.replaceChildren(...[goal?.el, ctls.length ? row('ctls', ctls) : null, chips.length ? row('out', chips) : null].filter(Boolean));
    rest();
  }

  function point(id, on) {
    if (!spec) return;
    written.light(id, on, ['written', 'reading']);
    for (const part of svg.querySelectorAll(`[data-ref="${id}"]`)) part.classList.toggle('counters-hot', on);
    for (const part of panel.querySelectorAll('[data-ref]')) part.classList.toggle('hot', on && part.dataset.ref === id);
  }
  function stop() { for (const n of nodes.values()) n.tween?.pause(); arrow.tween?.pause(); hold = null; }

  return {
    show(page) { stop(); spec = page; target = null; cs = null; begin(); drawPanel(); build(); if (!geo) refresh(); },
    hide() { stop(); spec = null; geo = null; cs = null; nodes = new Map(); park(); for (const g of [back, wires, layer, hits]) g.replaceChildren(); arrow.setAttribute('display', 'none'); written.set(null); },
    point,
    // A change of language keeps the reader's Check and its answer.
    lang() { if (!spec) return; const was = goal; drawPanel(); goal?.keep(was); build(); if (!geo) refresh(); },
  };
}
