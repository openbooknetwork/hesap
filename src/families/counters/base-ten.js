// The base ten scene: rods of ten cubes and single cubes, on the place value chart or set out without it, or the
// pencils of a jar, the florist's roses and the stationery shop's packs. The reader ties ten ones into a ten, breaks a
// ten into ten ones, sets the rods and cubes with steppers or takes them from a supply, taps the pieces to count them,
// mixes the blocks up, swaps the digits and slides the value cards together.
import { U, ROD, COLUMN, LOOSE, columnKey, cardsLabel, measuresOf, counts, textOf, lineOf, waysOf, rowsOf, logWay, bundleFirst, fromShelf, toShelf, cubesOf, hasSecond, firstOf, canBundle, canBreak, canSwap, canAdd, said as next, reachOf, cellsOf, still, scatter, mixed } from './base-ten-model.js';
import { starGlyph, sheetGlyph, rodGlyph, cubeGlyph, pencilGlyph, bundleGlyph, bundlePencil, roseGlyph, bunchGlyph, smallPencilGlyph, shelfPencilGlyph, packGlyph, packetGlyph, biscuitGlyph, card, CARD_GAP,
  SPOT_MIN, under, dot, dots, blocks, chart, supply, shelf, pile, outline, waiting as waitBlock, list as wayList, jar, bundles, table, NUM, PL } from './base-ten-figures.js';
import { arrange } from './places.js';
import { carry, press } from '../../kit/move.js';
import { driver } from './driver.js';
import { svg as el, svgPoint } from '../../kit/dom.js';
import { stepper, chip, button, row, check } from '../../kit/panel.js';
import { goalRow } from '../../kit/goal.js';
import { BASE_TEN_GOALS, goalKey, noteKey, doneKey } from './base-ten-goals.js';
import { live } from '../../kit/text.js';
import { numbers, named, fill } from '../../kit/format.js';
import { writtenLine } from '../../kit/written.js';
import { generator, fresh, dice, another } from '../../kit/random.js';

const MAX = 1.6; // A figure grows to at most this scale on a wide stage.
const PAD = 14; // The figure keeps this far from the stage's edges, in pixels.
const inside = (b, p) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
const show = n => n.g.setAttribute('transform', `translate(${n.at.x} ${n.at.y})${n.at.rot ? ` rotate(${n.at.rot})` : ''}`);
const put = (n, p) => { n.at.x = p.x; n.at.y = p.y; n.at.rot = p.rot ?? 0; show(n); };
const KIND = { r: 'rod', c: 'cube' };
const MIN_TEXT = [['.counters-bt-count, .counters-bt-label, .counters-bt-head, .counters-bt-slip-word, .counters-bt-row-way, .counters-bt-row-line, .counters-bt-value, .hesap-written, .counters-tag-text', 13], ['.counters-bt-name', 18], ['.counters-bt-slip-num, .counters-bt-left', 16]];
// The piece each look draws for a rod and for a cube. A piece of the second number, b, carries a dot or a chocolate
// chip, and a rod bundled from the cubes of both numbers draws each cube in its own colour, as groups lists them.
const GLYPHS = {
  blocks: { rod: (hit, b, groups) => ({ nodes: groups ? rodGlyph(groups) : [...rodGlyph(), ...(b ? dots() : [])] }), cube: (hit, b) => ({ nodes: [...cubeGlyph(hit), ...(b ? [dot()] : [])] }) },
  album: { rod: () => sheetGlyph(), cube: hit => ({ nodes: starGlyph(hit) }) },
  bakery: { rod: (hit, b, groups) => packetGlyph(groups ?? (b ? Array(10).fill('b') : null)), cube: (hit, b) => ({ nodes: [el('rect', { class: 'counters-bt-hit', x: -hit / 2, y: -hit / 2, width: hit, height: hit }), ...biscuitGlyph(b)] }) },
  jar: { rod: bundleGlyph, cube: () => ({ nodes: pencilGlyph() }) },
  florist: { rod: bunchGlyph, cube: () => ({ nodes: roseGlyph() }) },
  shop: { rod: packGlyph, cube: () => ({ nodes: smallPencilGlyph() }) },
};

export default function baseTen({ host, stage, panel, T, lang, moving, motion: fx }) {
  const go = driver(fx);
  const back = el('g'), layer = el('g', { class: 'counters-layer' }), front = el('g', { class: 'counters-bt-front' });
  const svg = el('svg', { class: 'counters-svg' }, [back, layer, front]);
  stage.appendChild(svg);
  // spec is the page. s holds its pieces: the ids of the rods and of the cubes in order, the cell each cube lies in
  // without the chart, the number each tapped piece carries, the last number said, the order of the columns once
  // mixed, the ways found, what is left on the shop's shelf and whether the ones card lies on the tens card. geo holds
  // the places of the figure as drawn, nodes the drawn piece of each id, and busy a bundle being tied.
  let spec = null, page = null, s = null, geo = null, area = { w: 0, h: 0 }, nodes = new Map(), seq = 0, hold = null, busy = null;
  let textScale = 1, spot = SPOT_MIN, chips = [], ctl = {}, spare = {}, line = null, line2 = null, steps = [], numHits = null, cards = null, lit = {}, outlines = null;
  // base is the page as written. On a challenge page spec is the page the goal sets up for its target, cs holds the
  // reader's Check, and goal is the goal line.
  let base = null, target = null, cs = null, goal = null;

  const int = n => numbers(lang()).int(n);
  const words = (id, st) => textOf(id, st, { int, name: n => named(lang()).name(n), S: T, K: T });
  // label reads the look's own word for an id, such as "Bunches" on the florist's counter, or the word of the blocks.
  // A name of the second number takes the words of counters/add, and Makes ten and The rest are the kit's.
  const label = id => id === 'written' ? T('written') : id === 'reading' ? T('written-reading')
    : T(`${spec.look}-${id}`) || T(`bt-${id}`) || (spec.take && (T(`bt-take-${id}`) || T(`add-take-${id}`))) || T(`add-${id}`) || T(id);
  // left gives the value of the second number's blocks still waiting.
  const left = () => s.waitRods.length * 10 + s.waitCubes.length;
  // taken gives the value of the pieces taken away to the pile.
  const taken = () => s.takenRods.length * 10 + s.takenCubes.length;
  // The value of the pieces of each number on the chart. A rod bundled from both numbers' cubes counts each cube
  // with its own number.
  const valueOf = b => s.rods.reduce((t, id) => t + (s.mix.get(id)?.filter(g => (g === 'b') === b).length ?? (blue(id) === b ? 10 : 0)), 0) + s.cubes.filter(id => blue(id) === b).length;
  const sides = () => ({ tens: s.rods.filter(blue).length, ones: s.cubes.filter(blue).length });
  const state = () => ({ tens: s.rods.length, ones: s.cubes.length, said: s.said, ways: s.ways, shelf: s.shelf, blue: sides(), day: s.day,
    taken: { tens: s.takenRods.length, ones: s.takenCubes.length },
    first: hasSecond(spec) && !spec.take ? valueOf(false) : undefined, newTens: s.mix.size,
    second: spec.take ? taken() : spec.waiting ? spec.waiting - left() : spec.supply && hasSecond(spec) ? valueOf(true) : s.second, waiting: left() });
  // The lines under the line of the calculation: the two steps of making ten, or the line of each place.
  const stepIds = () => spec.written === 'places' ? ['written-tens', 'written-ones'] : ['written-to-ten', 'written-rest'];
  // On a page with a second number the supply gives its pieces.
  const supplyBlue = () => hasSecond(spec) && spec.supply;
  const blue = id => s.group.get(id) === 'b';
  // show-with-ones lets the column hold one ten more than its draw needs, so breaking until the rods shake overshoots.
  const room = () => !spec.chart ? LOOSE : spec.challenge?.goal === 'show-with-ones' ? target.ones + 10 : COLUMN;
  const glyph = (kind, hit, b = false, groups = null) => (GLYPHS[spec.look] ?? GLYPHS.blocks)[kind](hit, b, groups);
  new ResizeObserver(() => { const r = svg.getBoundingClientRect(); if (spec && (Math.round(r.width) !== area.w || Math.round(r.height) !== area.h)) build(); }).observe(svg);

  // begin sets the pieces as the page opens. The page's id seeds where the cubes lie, so a page looks the same each
  // time it opens.
  function begin() {
    seq = 0; hold = null; busy = null;
    const c = base.challenge;
    if (c) {
      const G = BASE_TEN_GOALS[c.goal];
      target = another(G, c, base, dice(fresh()), target);
      spec = { ...base, chart: true, supply: false, shelf: null, tap: undefined, bundle: false, order: undefined, secondN: null, written: undefined, readout: [], ...G.setup(target) };
      cs = { checked: false };
    } else spec = base;
    const reach = reachOf(spec), cells = cellsOf(reach.ones, still(spec)), seed = `${page?.id ?? 'base-ten'}`;
    s = { rods: [], cubes: [], cell: new Map(), tags: new Map(), said: 0, order: null, reach, cells, seed, sc: scatter(seed, cells), from: new Map(), hidden: new Set(),
      ways: new Set([spec.tens]), shelf: spec.shelf ? { ...spec.shelf } : null, slid: false, solved: false,
      group: new Map(), mix: new Map(), waitRods: [], waitCubes: [], second: spec.secondN ?? 0, takenRods: [], takenCubes: [], day: 0, closedRods: [], closedCubes: [] };
    for (let i = 0; i < spec.tens; i++) s.rods.push(`r${seq++}`);
    for (let i = 0; i < spec.ones; i++) addCube(`c${seq++}`);
    // The second number's blocks join the first's after them, or wait beside the chart.
    if (spec.secondN != null) setSecond(spec.secondN, false);
    // A take page may open with a number taken away already: its last rods and cubes lie on the pile.
    if (spec.take) { for (let i = 0; i < Math.floor(spec.taken / 10); i++) s.takenRods.push(s.rods.pop()); for (let i = 0; i < spec.taken % 10; i++) { const id = s.cubes.at(-1); dropCube(id); s.takenCubes.push(id); } }
    if (spec.waiting) {
      for (let i = 0; i < Math.floor(spec.waiting / 10); i++) { const id = `r${seq++}`; s.group.set(id, 'b'); s.waitRods.push(id); }
      for (let i = 0; i < spec.waiting % 10; i++) { const id = `c${seq++}`; s.group.set(id, 'b'); s.waitCubes.push(id); }
    }
  }
  // A new cube takes the first free cell, so the cubes already there stay where they lie.
  function addCube(id) {
    const used = new Set(s.cell.values());
    let k = 0;
    while (used.has(k)) k++;
    s.cell.set(id, k); s.cubes.push(id);
  }
  const dropCube = id => { s.cubes.splice(s.cubes.indexOf(id), 1); s.cell.delete(id); };

  // blocksOf lists the blocks of the figure: the jar and the room for its bundles, the chart with the supply, the
  // shelf or the list beside it, or the blocks without the chart with the supply beside them.
  function blocksOf() {
    if (spec.look === 'jar') return [jar(s.reach.ones, s.seed, spec.number ? NUM : 0), bundles(s.reach.tens)];
    const side = spec.take ? [spec.days ? pile([label('written-day-1'), label('written-day-2')], spec.days.map((n, i) => T('album-note', { day: label(`written-day-${i + 1}`), n: int(n) }))) : pile([label('second')])] : spec.waiting ? [waitBlock(Math.floor(spec.waiting / 10), spec.waiting % 10, label('wait'))] : spec.shelf ? [shelf(T('shop-shelf'), spot)] : spec.supply ? [supply(T('bt-supply'), spot)] : spec.list ? [wayList(T('bt-found'), waysOf(spec.tens * 10 + spec.ones).length)] : [];
    if (!spec.chart) return [blocks(s.reach, s.cells, spec), ...side];
    const main = chartOf();
    // On a phone the tray of waiting blocks and the list stand under the chart. The supply, the shelf and the pile
    // stand beside it or under it, wherever the chart is drawn larger.
    return side.length && (spec.waiting || spec.list) && host.phone?.matches ? [under(main, side[0])] : [main, ...side];
  }
  function chartOf() {
    const heads = { tens: label('head-tens'), ones: label('head-ones') };
    const board = spec.look === 'scoreboard' ? { first: label('first'), second: label('second'), game: label('game') } : null;
    return chart({ number: spec.number || shows('number'), name: spec.name, digits: spec.digits || shows('digits'), values: spec.values, written: spec.days && spec.written ? 'days' : spec.written, slip: spec.order != null ? { order: T('shop-order'), tray: T('shop-tray') } : null, heads, look: spec.look, board, unit: px => px / textScale, tall: spec.challenge?.goal === 'show-with-ones' });
  }

  // build draws the figure to fit the stage and puts every piece in its place.
  function build() {
    busy?.end();
    const r = svg.getBoundingClientRect(); area = { w: Math.round(r.width), h: Math.round(r.height) };
    if (!area.w || !area.h) { geo = null; return; } // A phone is showing the text, so the figure is drawn when the stage shows.
    const fit = { w: Math.max(1, area.w - 2 * PAD), h: Math.max(1, area.h - 2 * PAD) }, edge = spec.look === 'jar' ? 28 : 0; // The table reaches past the jar and the bundles.
    const lay = () => { const b = arrange(blocksOf(), fit.w, fit.h); return { best: b, scale: Math.min(MAX, fit.w / (b.w + edge), fit.h / (b.h + edge)) }; };
    // The supply's pieces get the room of a finger on the screen, which a small figure gives in more of its units.
    spot = SPOT_MIN; textScale = 1;
    let { best, scale } = lay();
    // Text that keeps its pixels on the screen takes more of the figure's units on a figure drawn small.
    if (scale < 1) { textScale = scale; ({ best, scale } = lay()); textScale = scale; ({ best, scale } = lay()); }
    for (let i = 0; i < 3 && 48 / scale > spot; i++) { spot = 48 / scale + 4; ({ best, scale } = lay()); }
    const cx = best.w / 2, cy = best.h / 2;
    svg.setAttribute('viewBox', `${cx - area.w / 2 / scale} ${cy - area.h / 2 / scale} ${area.w / scale} ${area.h / scale}`);
    geo = { finger: 44 / scale }; // A finger's width on the screen, in the figure's units.
    const drawn = spec.look === 'jar' ? [table(best.w, best.h)] : [], fronts = [];
    for (const it of best.items) { const d = it.v.draw(it.x, it.y); drawn.push(...d.nodes); fronts.push(...(d.front ?? [])); Object.assign(geo, d.refs); }
    spare = geo.shelf ? { rod: supplied('rod', geo.rod), cube: supplied('cube', geo.cube) } : {};
    line = null; cards = null;
    if (geo.lineAt) {
      line = writtenLine({ refs: lineOf({ tens: 0, ones: 0 }).refs, cls: hasSecond(spec) ? { a: 'counters-a', b: 'counters-b' } : {} }); line.at(geo.lineAt.x, geo.lineAt.y); drawn.push(line.el);
    }
    numHits = el('g', { class: 'counters-bt-numhits' });
    line2 = null;
    if (geo.line2At) { line2 = writtenLine({}); line2.at(geo.line2At.x, geo.line2At.y); drawn.push(line2.el); }
    // The two steps of making ten stand under the line, smaller.
    steps = (geo.stepsAt ?? []).map(at => { const l = writtenLine({ step: true }); l.at(at.x, at.y); drawn.push(l.el); return l; });
    if (geo.cards) cards = makeCards();
    if (geo.wait) for (const k of ['rods', 'cubes']) if (geo.wait[k]) { waitTarget(k); drawn.push(geo.wait[k].hit); }
    // A tap on the open envelope, or on the pile, puts a piece back.
    for (const [i, p] of (geo.piles ?? []).entries()) for (const k of ['rods', 'cubes']) { press(p.hit[k], () => { if (i === s.day) putBack(k); }); drawn.push(p.hit[k]); }
    outlines = el('g'); drawn.push(outlines);
    if (geo.cols) for (const k of ['tens', 'ones']) columnTarget(k);
    back.replaceChildren(...drawn, ...(numHits ? [numHits] : []), ...(cards ? [cards.g] : []), ...Object.values(spare).map(n => n.g), ...(geo.cols ? [geo.cols.tens.hit, geo.cols.ones.hit] : []));
    front.replaceChildren(...fronts);
    // Names, heads and counts keep 13px on the screen however small the figure is drawn, the number name 18px, and the
    // order and the counts left on the shop's shelf 16px.
    for (const [sel, px] of MIN_TEXT) for (const t of svg.querySelectorAll(sel)) t.style.fontSize = `${Math.max(parseFloat(getComputedStyle(t).fontSize) || 0, px / scale)}px`;
    for (const n of nodes.values()) n.tween?.pause();
    busy = null; s.hidden.clear(); hold = null;
    layer.replaceChildren(); nodes = new Map();
    render('jump');
  }

  // where gives the place of every piece on show: on the jar page the pencils in the jar and the bundles on the
  // table, on the chart the rods and cubes in their columns, and without the chart where their columns lie.
  function where(all = false) {
    const out = new Map();
    if (spec.look === 'jar') {
      s.cubes.forEach(id => out.set(id, geo.pencils[s.cell.get(id)]));
      s.rods.forEach((id, i) => out.set(id, geo.spot(i)));
    } else if (spec.chart) {
      s.rods.forEach((id, i) => out.set(id, geo.cols.tens.spot(i))); s.cubes.forEach((id, i) => out.set(id, geo.cols.ones.spot(i)));
      if (geo.wait) { s.waitRods.forEach((id, i) => out.set(id, geo.wait.rodAt(i))); s.waitCubes.forEach((id, i) => out.set(id, geo.wait.cubeAt(i))); }
      // The pieces taken away lie on one another on the pile.
      if (geo.piles) { const p = geo.piles[s.day]; s.takenRods.forEach(id => out.set(id, p.at.rod)); s.takenCubes.forEach(id => out.set(id, p.at.cube)); }
    } else {
      const p = geo.place(s.sc, s.cells, { tens: s.rods.length, order: s.order, cell: s.cubes.map(id => s.cell.get(id)) });
      s.rods.forEach((id, i) => out.set(id, p.rods[i])); s.cubes.forEach((id, i) => out.set(id, p.cubes[i]));
    }
    if (!all) for (const id of s.hidden) out.delete(id);
    return out;
  }

  // render moves every piece to its place. After a change the reader made, pieces glide, arrive and leave.
  function render(how) {
    if (!geo) return;
    const to = where(), anim = how === 'move' && moving();
    for (const [id, n] of nodes) if (!to.has(id)) {
      nodes.delete(id); n.tween?.pause();
      if (anim) go.vanish(n.pop, () => n.g.remove()); else n.g.remove();
    }
    for (const [id, p] of to) {
      let n = nodes.get(id);
      const from = s.from.get(id);
      s.from.delete(id);
      if (!n) {
        n = make(id); nodes.set(id, n); layer.append(n.g); put(n, anim && from ? from : p);
        if (anim && !from) go.pop(n.pop);
        if (!anim || !from) continue;
      }
      if (n === hold || (n.at.x === p.x && n.at.y === p.y && n.at.rot === (p.rot ?? 0))) continue;
      n.tween?.pause();
      if (anim) n.tween = go.tween(n.at, { x: p.x, y: p.y, rot: p.rot ?? 0 }, () => show(n)); else put(n, p);
    }
    paint(anim); refresh();
  }

  // make draws a piece. On the chart its column takes its touches. Without the chart, on a tag page a tap gives it the
  // next number, and with a supply the reader drags it off the mat to put it back.
  function make(id) {
    const kind = KIND[id[0]], rod = kind === 'rod', b = blue(id), gl = glyph(kind, s.cells.g, b, s.mix.get(id));
    const pop = el('g', { class: 'counters-pop a' }, gl.nodes);
    const g = el('g', { class: `counters-counter counters-${b ? 'b' : 'a'} counters-bt-${kind}${spec.chart ? ' counters-bt-held' : ''}` }, [pop]);
    const n = { g, pop, band: gl.band, at: { x: 0, y: 0, rot: 0 }, kind };
    // A new ten is named with the cubes of each number it was made of.
    const groups = s.mix.get(id);
    if (groups) {
      const a = groups.filter(x => x === 'a').length, b = 10 - a;
      g.setAttribute('role', 'img');
      g.setAttribute('aria-label', label('new-ten-name').replace(/\{(\w+)\}/g, (m, v) => ({ first: pieces('cubes', a), second: pieces('cubes', b), a: int(a), b: int(b) })[v] ?? m));
    }
    if (spec.chart) return n;
    if (spec.tap === 'tag') {
      const box = el('rect', { class: 'counters-tag-box', x: -9, y: -10, width: 18, height: 20, rx: 9 }), text = el('text', { class: 'counters-tag-text' });
      n.tagPop = el('g', { class: 'counters-tag-pop' }, [box, text]);
      n.tag = el('g', { class: 'counters-tag', transform: `translate(0 ${-(rod ? ROD : U) / 2 - 15})`, display: 'none' }, [n.tagPop]);
      g.append(n.tag);
      g.setAttribute('tabindex', 0); g.setAttribute('role', 'button');
      press(g, () => tap(id));
    } else if (spec.supply) {
      g.setAttribute('tabindex', 0); g.setAttribute('role', 'button'); g.classList.add('counters-moves');
      let dx = 0, dy = 0;
      carry(g, {
        point: e => svgPoint(svg, e), raise: () => layer.append(g),
        start(q) { busy?.end(); n.tween?.pause(); hold = n; dx = n.at.x - q.x; dy = n.at.y - q.y; },
        move(q) { put(n, { x: q.x + dx, y: q.y + dy }); },
        drop(q) { hold = null; const p = q && { x: q.x + dx, y: q.y + dy }; if (p && !inside(geo.box, p)) remove(id); else render('move'); },
        tap() { hold = null; },
      });
      g.addEventListener('keydown', e => { if (e.key !== 'Delete' && e.key !== 'Backspace') return; e.preventDefault(); e.stopPropagation(); remove(id); });
    }
    return n;
  }

  // columnTarget makes a column of the chart the target of its pieces. A tap on the tens column breaks its last rod on
  // a break page. With a supply, a drag takes the column's last piece, and a piece let go off the chart goes back.
  // Enter or Space taps a focused column, and Delete or Backspace sends its last piece back.
  function columnTarget(k) {
    const hit = geo.cols[k].hit, list = () => k === 'tens' ? s.rods : s.cubes;
    let n = null, id = null, dx = 0, dy = 0;
    // On a page with blocks waiting, a drag takes the column's last piece of the second number back to wait.
    const lastOf = () => spec.waiting || supplyBlue() ? list().findLast(blue) : list().at(-1);
    const send = id => spec.waiting ? unjoin(id) : spec.take ? takeAway(id) : remove(id);
    const drags = spec.supply || spec.waiting || spec.take;
    if ((spec.tap === 'break' && k === 'tens') || drags) hit.classList.add('counters-bt-live');
    carry(hit, {
      point: e => svgPoint(svg, e),
      start(q) {
        busy?.end(); n = null; id = null;
        if (!drags) return;
        id = lastOf(); n = id ? nodes.get(id) : null;
        if (!id && supplyBlue() && moving()) shake(hit); // The column holds no piece of the second number to take.
        if (n) { n.tween?.pause(); dx = n.at.x - q.x; dy = n.at.y - q.y; }
      },
      move(q) { if (!n) return; hold = n; layer.append(n.g); put(n, { x: q.x + dx, y: q.y + dy }); },
      drop(q) {
        if (!n) return;
        hold = null;
        const p = q && { x: q.x + dx, y: q.y + dy };
        if (p && !inside(geo.box, p)) send(id); else render('move');
        n = null;
      },
      // On a take page a tap takes the column's last piece as a drag does, apart from a tap on the tens column of a
      // break page, which breaks its last rod.
      tap() { hold = null; n = null; if (spec.tap === 'break' && k === 'tens') breakTen(); else if (spec.take) { const last = lastOf(); if (last) takeAway(last); } },
    });
    hit.addEventListener('keydown', e => {
      if (!drags || (e.key !== 'Delete' && e.key !== 'Backspace')) return;
      e.preventDefault(); e.stopPropagation();
      const last = lastOf();
      if (last) send(last);
    });
  }

  // waitTarget makes the waiting rods or cubes one touch target. A tap moves one onto the chart, and a drag carries the
  // last one there. Enter or Space taps a focused target.
  function waitTarget(k) {
    const hit = geo.wait[k].hit, list = () => k === 'rods' ? s.waitRods : s.waitCubes;
    let n = null, id = null, dx = 0, dy = 0;
    carry(hit, {
      point: e => svgPoint(svg, e),
      start(q) { busy?.end(); id = list().at(-1); n = id ? nodes.get(id) : null; if (n) { n.tween?.pause(); dx = n.at.x - q.x; dy = n.at.y - q.y; } },
      move(q) { if (!n) return; hold = n; layer.append(n.g); put(n, { x: q.x + dx, y: q.y + dy }); },
      drop(q) {
        if (!n) return;
        hold = null;
        const p = q && { x: q.x + dx, y: q.y + dy };
        if (p && inside(geo.box, p)) join(id); else render('move');
        n = null;
      },
      tap() { hold = null; n = null; const last = list().at(-1); if (last) join(last); },
    });
  }
  // join moves a waiting piece onto the chart, after the pieces in its column, and unjoin sends it back to wait.
  function join(id) {
    busy?.end();
    if (id[0] === 'r') { s.waitRods.splice(s.waitRods.indexOf(id), 1); s.rods.push(id); } else { s.waitCubes.splice(s.waitCubes.indexOf(id), 1); addCube(id); }
    changed();
  }
  function unjoin(id) {
    busy?.end();
    if (id[0] === 'r') { s.rods.splice(s.rods.indexOf(id), 1); s.waitRods.push(id); } else { dropCube(id); s.waitCubes.push(id); }
    changed();
  }
  // takeAway sends a piece to the pile, and putBack puts the last piece of a kind taken back into its outline.
  function takeAway(id) {
    busy?.end();
    // On the album a piece that would pass the day's stickers stays, and the column shakes.
    const day = spec.days?.[s.day], worth = id[0] === 'r' ? 10 : 1;
    if (day != null && taken() + worth > day) { if (moving()) shake(geo.cols[id[0] === 'r' ? 'tens' : 'ones'].hit); render('move'); return; }
    if (id[0] === 'r') { s.rods.splice(s.rods.indexOf(id), 1); s.takenRods.push(id); } else { dropCube(id); s.takenCubes.push(id); }
    // Once the first day's stickers are all taken, its envelope closes and the second day starts from what is left.
    if (day != null && taken() === day && s.day === 0) { s.closedRods = s.takenRods; s.closedCubes = s.takenCubes; s.takenRods = []; s.takenCubes = []; s.day = 1; }
    changed();
  }
  function putBack(k) {
    busy?.end();
    // A cube put back stays on the pile, which shakes, while the ones column is full.
    const list = k === 'rods' ? s.takenRods : s.takenCubes, full = k === 'cubes' && s.cubes.length >= room();
    const id = full ? null : list.pop();
    if (!id) { if (moving()) shake(geo.piles?.[s.day].hit[k]); return; }
    if (k === 'rods') s.rods.push(id); else addCube(id);
    changed();
  }
  // setSecond sets the second number's blocks to v: its rods after the first number's rods and its cubes after the
  // first number's cubes, so the stepper and the blocks agree.
  function setSecond(v, moved = true) {
    s.second = v;
    const fit = (list, want, kind) => {
      const mine = list.filter(blue);
      for (let i = mine.length; i < want; i++) { const id = `${kind}${seq++}`; s.group.set(id, 'b'); if (kind === 'r') s.rods.push(id); else addCube(id); }
      for (let i = mine.length; i > want; i--) { const id = mine[i - 1]; if (kind === 'r') s.rods.splice(s.rods.indexOf(id), 1); else dropCube(id); }
    };
    fit(s.rods, Math.floor(v / 10), 'r'); fit(s.cubes, v % 10, 'c');
    if (moved) changed();
  }

  // supplied draws the supply's rod or cube, or the shop's pack or pencil. A tap puts one on the mat or the chart, and
  // a drag carries a new one there.
  function supplied(kind, at) {
    // Every look's piece in the supply has a touch area wider than a finger.
    const f = Math.min(spot, Math.max(56, geo.finger + 4)), hit = kind === 'rod' ? { x: -f / 2, y: -ROD / 2 - 10, width: f, height: ROD + 20 } : { x: -f / 2, y: -f / 2, width: f, height: f };
    // The shop's pencil is drawn across its touch area, since a pencil of the ones column would be too small to see.
    const b = supplyBlue(), drawn = spec.look === 'shop' && kind === 'cube' ? shelfPencilGlyph(f - 4, geo.finger * 0.3) : glyph(kind, 56, b).nodes;
    const pop = el('g', { class: 'counters-pop a' }, [el('rect', { class: 'counters-bt-hit', ...hit }), ...drawn]);
    const g = el('g', { class: `counters-counter counters-${b ? 'b' : 'a'} counters-moves counters-bt-spare`, tabindex: 0, role: 'button', 'aria-label': label(kind) }, [pop]);
    const n = { g, pop, at: { x: 0, y: 0, rot: 0 } };
    put(n, at);
    let ghost = null, dx = 0, dy = 0;
    const lose = () => { if (ghost) { ghost.g.remove(); ghost = null; } };
    carry(g, {
      point: e => svgPoint(svg, e),
      start(q) { busy?.end(); lose(); dx = at.x - q.x; dy = at.y - q.y; },
      move(q) {
        if (!ghost) { const gp = el('g', { class: 'counters-pop a' }, glyph(kind, s.cells.g, b).nodes); ghost = { g: el('g', { class: `counters-counter counters-${b ? 'b' : 'a'} counters-bt-ghost` }, [gp]), at: { x: 0, y: 0, rot: 0 } }; layer.append(ghost.g); }
        put(ghost, { x: q.x + dx, y: q.y + dy });
      },
      drop(q) {
        const p = ghost && q && { x: q.x + dx, y: q.y + dy };
        if (p && !inside(geo.shelf, p)) add(kind, { x: p.x, y: p.y, rot: 0 }); // A piece lands anywhere on the stage off the supply.
        lose();
      },
      tap() { lose(); add(kind, at); },
    });
    return n;
  }
  // add puts a piece on the mat or in its column, gliding from where it came from. A piece that would pass 9 rods, the
  // cubes a column holds or 99 in all, or that the shelf has run out of, stays where it is and shakes.
  function add(kind, from) {
    const key = kind === 'rod' ? 'tens' : 'ones';
    // A chart without bundle stops each column at 9, the most one digit under it can count.
    const shelf = s.shelf && fromShelf(s.shelf, kind);
    if (!canAdd(state(), kind, cubesOf(spec)) || (s.shelf && !shelf)) { if (moving()) shake(spare[kind]?.pop); return; }
    if (shelf) s.shelf = shelf;
    const id = `${kind === 'rod' ? 'r' : 'c'}${seq++}`;
    if (supplyBlue()) s.group.set(id, 'b');
    if (kind === 'rod') s.rods.push(id); else addCube(id);
    s.from.set(id, from);
    changed();
  }
  // remove sends a piece back to the supply, or on the shop back to the shelf.
  function remove(id) {
    busy?.end();
    const rod = id[0] === 'r';
    if (rod) s.rods.splice(s.rods.indexOf(id), 1); else dropCube(id);
    if (s.shelf) s.shelf = toShelf(s.shelf, rod ? 'rod' : 'cube');
    changed();
  }
  const shake = node => node && fx.run(fx.centre(node), { translateX: [0, -6, 6, -4, 4, 0], duration: 320, ease: 'linear' });

  // A tap gives a piece the next number of the count, ten more for a rod and one more for a cube. A piece that holds
  // its number already shakes its number once.
  function tap(id) {
    if (s.tags.has(id)) { if (moving()) go.flash(nodes.get(id)?.tagPop); return; }
    s.said = next(s.said, id[0] === 'r' ? 'rod' : 'cube'); s.tags.set(id, s.said);
    changed();
  }

  // breakTen breaks the last rod of the tens column into ten cubes, which come apart where the rod stood and glide
  // into the ones column. A rod whose cubes the ones column has no room for stays, and the column shakes.
  function breakTen() {
    busy?.end();
    // A refused break shakes the rods, so the reader sees the column has no room.
    if (!canBreak(state(), room())) { if (moving()) s.rods.forEach(id => shake(nodes.get(id)?.pop)); return; }
    const id = s.rods.pop(), n = nodes.get(id), at = n ? { ...n.at } : null;
    if (n) { nodes.delete(id); n.tween?.pause(); n.g.remove(); }
    for (let j = 0; j < 10; j++) {
      const c = `c${seq++}`;
      addCube(c);
      if (at) s.from.set(c, { x: at.x, y: at.y - ROD / 2 + (j + 0.5) * U, rot: 0 });
    }
    s.ways = logWay(s.ways, s.rods.length);
    changed();
  }

  // bundle takes the last ten cubes and makes a rod of them. The cubes glide together into the rod's place, or the
  // pencils rise out of the jar and glide together onto the table, and the rod, the band or the ribbon shows once
  // they arrive.
  function bundle() {
    busy?.end();
    if (cs) cs.checked = false; // A bundle with or without motion takes back a challenge's Check.
    if (!canBundle(state())) return;
    // On the chart the first ten cubes of the column make the rod, the first number's first, and the rod keeps the
    // colour of each. Elsewhere the last ten pencils or cubes are tied.
    const ten = spec.chart ? s.cubes.slice(0, 10) : s.cubes.slice(-10), id = `r${seq++}`, made = bundleFirst(ten.map(c => blue(c) ? 'b' : 'a'));
    if (made.isNew) s.mix.set(id, made.rod); else if (made.rod[0] === 'b') s.group.set(id, 'b');
    ten.forEach(dropCube); s.rods.push(id); s.ways = logWay(s.ways, s.rods.length);
    if (!geo || !moving()) { changed(); return; }
    const parts = ten.map(c => nodes.get(c)).filter(Boolean), runs = [];
    ten.forEach(c => nodes.delete(c));
    s.hidden.add(id);
    // A press while a bundle is still being tied, or a page change, ends the motion where the bundle lies.
    const end = () => {
      if (busy?.id !== id) return;
      runs.forEach(a => a.pause()); parts.forEach(n => n.g.remove()); s.hidden.delete(id); busy = null;
      render('jump');
    };
    busy = { id, end };
    render('move');
    const at = where(true).get(id);
    let left = parts.length;
    const arrive = () => { if (--left > 0 || busy?.id !== id) return; end(); const made = nodes.get(id); if (made) go.flash(made.band ?? made.pop); };
    parts.forEach((n, j) => {
      n.tween?.pause(); layer.append(n.g);
      const step = (to, ms, delay, done) => runs.push(fx.run(n.at, { ...to, duration: ms, delay, ease: 'inOutQuad', onUpdate: () => show(n) }, done));
      if (spec.look === 'jar') {
        const bp = bundlePencil(j), up = geo.box.y - PL / 2 - 8;
        step({ y: up, rot: 0 }, 260, j * 25, () => step({ x: at.x + bp.x, y: at.y + bp.y, rot: bp.rot }, 400, 0, arrive));
      } else step({ x: at.x, y: at.y - ROD / 2 + (j + 0.5) * U, rot: 0 }, 400, j * 25, arrive);
    });
  }

  // mix sets the rods among the cubes in new places and takes every number off.
  function mix() {
    busy?.end();
    const rnd = generator(fresh());
    s.order = mixed(s.rods.length, s.cells.cols, s.order, rnd);
    s.sc = scatter(String(fresh()), s.cells);
    s.cubes.forEach((id, i) => s.cell.set(id, i));
    s.tags.clear(); s.said = 0;
    changed();
  }
  // swap trades the number of rods and the number of cubes. The pieces that change arrive or leave.
  function swap() {
    if (!canSwap(state())) return;
    const t = s.rods.length, o = s.cubes.length;
    setCount('rod', o); setCount('cube', t);
    changed();
  }
  // setCount adds or takes away rods or cubes at the end, so a stepper and the blocks agree.
  // With a second number on the chart, the first number's pieces come and go before the second number's.
  function setCount(kind, v) {
    const list = kind === 'rod' ? s.rods : s.cubes, mine = () => list.filter(id => !blue(id));
    while (mine().length < v) {
      const id = `${kind === 'rod' ? 'r' : 'c'}${seq++}`, at = mine().length;
      if (kind === 'cube') { addCube(id); s.cubes.splice(s.cubes.indexOf(id), 1); }
      list.splice(at, 0, id);
    }
    while (mine().length > v) { const id = mine().at(-1); if (kind === 'rod') s.rods.splice(s.rods.indexOf(id), 1); else dropCube(id); }
  }
  // A change takes back a challenge's Check, so the reader checks again.
  function changed() { if (cs) cs.checked = false; render('move'); }
  // shows says whether the goal shows a part once it holds, such as the counts under the columns.
  const shows = part => !!spec.reveal?.includes(part);

  // makeCards draws the two value cards under the chart. A tap on either card slides the ones card over the 0 of the
  // tens card, and a tap slides it back.
  function makeCards() {
    const t = card('tens'), o = card('ones'), at = geo.cards;
    const tens = { g: el('g', { class: 'counters-bt-card-g', transform: `translate(${at.tens.x} ${at.tens.y})` }, t.nodes), digits: t.digits };
    const ones = { g: el('g', { class: 'counters-bt-card-g' }, o.nodes), digits: o.digits, at: { x: 0, y: 0, rot: 0 } };
    const slidTo = () => ({ x: at.tens.x + CARD_GAP, y: at.tens.y });
    put(ones, s.slid ? slidTo() : at.ones);
    // The ones card takes a touch area a finger wide however small the figure is drawn.
    const f = Math.max(46, geo.finger + 4);
    ones.g.prepend(el('rect', { class: 'counters-bt-hit', x: -f / 2, y: -f / 2, width: f, height: f }));
    tens.g.prepend(el('rect', { class: 'counters-bt-hit', x: -Math.max(f, 2 * CARD_GAP + 52) / 2, y: -f / 2, width: Math.max(f, 2 * CARD_GAP + 52), height: f }));
    const g = el('g', { class: 'counters-bt-cards', tabindex: 0, role: 'button' }, [tens.g, ones.g]);
    press(g, () => {
      if (!s.rods.length) return; // With no tens there is no card to slide onto.
      s.slid = !s.slid;
      const to = s.slid ? slidTo() : at.ones;
      ones.tween?.pause();
      if (moving()) ones.tween = go.tween(ones.at, { x: to.x, y: to.y }, () => show(ones), 420); else put(ones, to);
      paint(false);
    });
    return { g, tens, ones };
  }

  // paint writes the number each tapped piece carries, the names a screen reader gives the pieces and the columns,
  // and the numbers round the blocks: the number and its name, the counts and values under the columns, the cards,
  // the written line, the list of ways and what is left on the shelf.
  function paint(anim) {
    for (const [id, n] of nodes) {
      const k = s.tags.get(id);
      if (n.g.hasAttribute('role') && !s.mix.has(id)) { const name = label(n.kind); n.g.setAttribute('aria-label', k == null ? name : `${name}, ${int(k)}`); }
      if (!n.tag) continue;
      const w = k == null ? '' : int(k), text = n.tagPop.lastChild;
      if (text.textContent === w) continue;
      text.textContent = w;
      n.tag.setAttribute('display', w ? 'inline' : 'none');
      const width = Math.max(20, 10 + 7.6 * w.length);
      n.tagPop.firstChild.setAttribute('width', width); n.tagPop.firstChild.setAttribute('x', -width / 2);
      if (w && anim) go.pop(n.tagPop);
    }
    const st = counts(spec, state()), number = st.number;
    const write = (node, t) => { if (!node || node.textContent === t) return; const first = !node.textContent; node.textContent = t; if (anim && !first) go.flash(node); };
    if (geo.num?.tens) { write(geo.num.tens, number >= 10 ? int(st['tens-digit']) : ''); write(geo.num.ones, int(st['ones-digit'])); }
    else write(geo.num, words('number', st));
    write(geo.said, words('name', st));
    write(geo.slip, int(spec.order ?? 0));
    for (const k of ['tens', 'ones']) {
      write(geo.counts?.[k], int(st[k]));
      write(geo.values?.[k], int(st[`${k}-value`]));
      // A column with a second number's pieces names both numbers' pieces, as "Tens column, 3 rods and 2 rods of the
      // second number".
      // A new ten of both numbers' cubes is named apart, as "Tens column, 3 rods, 2 rods of the second number and a new ten".
      const list = k === 'tens' ? s.rods : s.cubes, theirs = list.filter(blue).length, fresh = k === 'tens' ? s.mix.size : 0, what = k === 'tens' ? 'rods' : 'cubes';
      const vars = { first: pieces(what, list.length - theirs - fresh), second: pieces(what, theirs), a: int(list.length - theirs - fresh), b: int(theirs) };
      // A part that is 0 is left out of the name, as "Ones column, 3 cubes of the second number".
      const mine = list.length - theirs - fresh;
      const key = theirs && fresh ? `column-${k}-second-new` : fresh ? `column-${k}-new` : mine ? `column-${k}-second` : `column-${k}-second-only`;
      geo.cols?.[k].hit.setAttribute('aria-label', hasSecond(spec) && (theirs || fresh) ? label(key).replace(/\{(\w+)\}/g, (m, v) => vars[v] ?? m) : fill(label(columnKey(k, st[k])), { n: int(st[k]) }));
    }
    if (geo.left) { write(geo.left.tens, int(s.shelf.tens)); write(geo.left.ones, int(s.shelf.ones)); for (const k of ['rod', 'cube']) spare[k]?.g.classList.toggle('counters-bt-empty', !s.shelf[k === 'rod' ? 'tens' : 'ones']); }
    if (cards) {
      if (!st.tens && s.slid) { s.slid = false; put(cards.ones, geo.cards.ones); }
      cards.tens.g.setAttribute('display', st.tens ? 'inline' : 'none');
      cards.tens.digits[0].textContent = int(st.tens);
      cards.ones.digits[0].textContent = int(st.ones);
      cards.g.setAttribute('aria-label', cardsLabel(st, s.slid, int));
    }
    // On the album the line of each day stands in the place of the line of the calculation.
    if (line && line.set(st.lines[spec.days ? 'written-day-1' : 'written'] ?? null, int) && anim) go.flash(line.el);
    if (line2 && line2.set(st.lines['written-day-2'] ?? null, int) && anim) go.flash(line2.el);
    // Each piece taken leaves its dashed outline after the pieces still on, so the column shows the first number.
    // The first day's outlines stand after the second day's, faded.
    const faded = node => { node.classList.add('counters-bt-faded'); return node; };
    if (outlines && geo.cols) outlines.replaceChildren(...s.takenRods.map((id, i) => outline('rod', geo.cols.tens.spot(s.rods.length + i))), ...s.takenCubes.map((id, i) => outline('cube', geo.cols.ones.spot(s.cubes.length + i))),
      ...s.closedRods.map((id, i) => faded(outline('rod', geo.cols.tens.spot(s.rods.length + s.takenRods.length + i)))), ...s.closedCubes.map((id, i) => faded(outline('cube', geo.cols.ones.spot(s.cubes.length + s.takenCubes.length + i)))));
    // The tray of waiting blocks and the pile of blocks taken away are named with what they hold.
    // A tray that holds one kind of piece names that kind alone, as "Baking tray, 8 biscuits".
    const holds = (name, rods, cubes) => !rods && !cubes ? T('bt-wait-name-empty', { label: name }) : rods && cubes ? T('bt-wait-name', { label: name, rods: pieces('rods', rods), cubes: pieces('cubes', cubes) })
      : T('bt-wait-name-one', { label: name, what: rods ? pieces('rods', rods) : pieces('cubes', cubes) });
    if (geo.wait) for (const k of ['rods', 'cubes']) geo.wait[k]?.hit.setAttribute('aria-label', holds(label('wait'), s.waitRods.length, s.waitCubes.length));
    const held = i => i === s.day ? [s.takenRods.length, s.takenCubes.length] : i < s.day ? [s.closedRods.length, s.closedCubes.length] : [0, 0];
    for (const [i, p] of (geo.piles ?? []).entries()) for (const k of ['rods', 'cubes']) p.hit[k].setAttribute('aria-label', holds(p.label, ...held(i)));
    // The scoreboard writes the two halves and each column's count in its slot of the game.
    if (geo.board) {
      write(geo.board.first, int(firstOf(spec))); write(geo.board.second, int(spec.waiting ?? st.second));
      write(geo.board.tens, int(st.tens)); write(geo.board.ones, st.ones > 9 ? '' : int(st.ones)); write(geo.board.spill, st.ones > 9 ? int(st.ones) : '');
      geo.board.onesBox.classList.toggle('counters-bt-slot-over', st.ones > 9);
    }
    for (const [i, p] of (geo.piles ?? []).entries()) {
      const now = i === s.day, closed = i < s.day;
      write(p.left.tens, now || closed ? int(closed ? s.closedRods.length : s.takenRods.length) : ''); write(p.left.ones, now || closed ? int(closed ? s.closedCubes.length : s.takenCubes.length) : '');
      p.g.classList.toggle('counters-bt-closed', closed); p.g.classList.toggle('counters-bt-later', i > s.day);
    }
    steps.forEach((l, i) => { if (l.set(st.lines[stepIds()[i]] ?? null, int) && anim) go.flash(l.el); });
    numbersToTap();
    if (geo.rows) {
      const rows = rowsOf(number, s.ways, st.tens);
      geo.rows.forEach((r, i) => {
        const way = rows[i];
        r.g.setAttribute('display', way ? 'inline' : 'none');
        if (!way) return;
        r.a.textContent = words('tens-and-ones', way); r.b.textContent = words('written', way);
        r.g.classList.toggle('counters-bt-now', way.now);
      });
      geo.listEl.setAttribute('aria-label', T(`bt-list-name-${rows.length === 1 ? 'one' : 'many'}`, { n: int(rows.length) }));
    }
  }

  // pieces writes a count of rods or cubes, such as "2 rods" or "1 cube".
  // A look names its own pieces, packets and biscuits on the bakery.
  const pieces = (what, n) => fill(label(`${what}-${n === 1 ? 'one' : 'many'}`), { n: int(n) });
  // numbersToTap gives each number of the written lines a touch area a finger wide that a reader focuses with the keys.
  // Holding it lights the blocks it counts, the value of the tens its rods and so on, and they stay lit 1.6s after.
  function numbersToTap() {
    if (!numHits) return;
    const spans = [line, line2, ...steps].filter(l => l && l.el.getAttribute('display') !== 'none' && l.el.getAttribute('visibility') !== 'hidden').flatMap(l => [...l.el.querySelectorAll('[data-ref]')]);
    const key = spans.map(t => `${t.dataset.ref}:${t.textContent}`).join(' ');
    if (numHits.dataset.key === key) return;
    numHits.dataset.key = key;
    numHits.replaceChildren(...spans.map(t => {
      let b;
      try { b = t.getBBox(); } catch { return null; }
      if (!b.width) return null;
      const w = Math.max(b.width + 8, geo.finger), h = Math.max(b.height, geo.finger), id = t.dataset.ref;
      const r = el('rect', { class: 'counters-bt-numhit', x: b.x + b.width / 2 - w / 2, y: b.y + b.height / 2 - h / 2, width: w, height: h, tabindex: 0, role: 'button', 'aria-label': `${label(id) ?? ''} ${t.textContent}`.trim() });
      r.addEventListener('pointerdown', () => lightOn(id));
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) r.addEventListener(ev, () => lightOff(1600));
      r.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation(); lightOn(id); lightOff(1600); });
      return r;
    }).filter(Boolean));
  }
  function lightOn(id) {
    clearTimeout(lit.timer);
    if (lit.id && lit.id !== id) point(lit.id, false);
    lit = { id }; point(id, true);
    if (moving()) go.cheer([...layer.querySelectorAll('.counters-hot .counters-pop')]);
  }
  function lightOff(ms) { const id = lit.id; if (!id) return; clearTimeout(lit.timer); lit.timer = setTimeout(() => { point(id, false); lit = {}; }, ms); }

  // refresh writes every value that follows the pieces, in the readouts and the text, and rests the buttons that have
  // nothing to do.
  function refresh() {
    const st = counts(spec, state()), ids = measuresOf(spec);
    for (const k of chips) if (k.set(words(k.id, st)) && moving()) go.flash(k.el);
    live(host, { value: id => ids.includes(id) ? words(id, st) : null });
    if (ctl.bundle) ctl.bundle.disabled = !canBundle(state());
    if (ctl.swap) ctl.swap.disabled = !canSwap(state());
    // The steppers of tens and ones count the first number's pieces, before the second number's.
    ctl.tens?.set(s.rods.filter(id => !blue(id)).length); ctl.ones?.set(s.cubes.filter(id => !blue(id)).length);
    judge();
  }

  // judge writes the goal line and judges the reader's blocks. Once the goal holds, its done line takes the place of
  // the goal line, and the parts the goal kept back show.
  function judge() {
    const c = spec.challenge;
    if (!c || !goal) return;
    const G = BASE_TEN_GOALS[c.goal], st = state(), w = G.words(c, target, { int, S: T }, st);
    const r = G.holds({ ...cs, tens: st.tens, ones: st.ones, taken: st.taken }, spec, c, target);
    const done = r.done && T(doneKey(c.goal, target, st), w);
    goal.say(done || T(goalKey(c.goal, target), w));
    const first = goal.show(r.done, r.note ? T(noteKey(c.goal, r.note, st), w) : undefined);
    s.solved = r.done; reveal();
    if (first && moving()) go.cheer([...nodes.values()].map(n => n.pop));
  }
  // reveal shows the number and the counts that a goal keeps back until it holds.
  function reveal() {
    if (!geo) return;
    const on = part => shows(part) ? s.solved : !!spec[part];
    for (const t of [geo.num?.tens, geo.num?.ones]) t?.setAttribute('display', on('number') ? 'inline' : 'none');
    for (const t of [geo.counts?.tens, geo.counts?.ones]) t?.setAttribute('display', on('digits') ? 'inline' : 'none');
    line?.el.setAttribute('visibility', on('written') ? 'visible' : 'hidden');
  }

  // The panel holds the steppers, the buttons and the readouts.
  function drawPanel() {
    const ctls = [], c = spec.challenge;
    ctl = {}; goal = null;
    if (c) {
      const G = BASE_TEN_GOALS[c.goal];
      goal = goalRow({ T, motion: moving() ? fx : null, hint: on => on ? T(G.hint(target), G.words(c, target, { int, S: T }, state())) : null,
        another: () => { stop(); begin(); goal.reset(); build(); if (!geo) refresh(); } });
    }
    const step = (id, kind, c, v) => stepper({ id, label: label(id), min: c.lo, max: c.hi, value: v, write: int, change: x => { busy?.end(); setCount(kind, x); changed(); } });
    if (spec.tensCtl) ctls.push(ctl.tens = step('tens', 'rod', spec.tensCtl, s.rods.filter(id => !blue(id)).length));
    if (spec.onesCtl) ctls.push(ctl.ones = step('ones', 'cube', spec.onesCtl, s.cubes.filter(id => !blue(id)).length));
    const part = (key, c, v, other) => stepper({ id: 'second', label: label(key), min: c.lo, max: c.hi, value: v, write: int, change: x => { busy?.end(); setSecond(key === 'second-tens' ? x * 10 + other() : Math.floor(s.second / 10) * 10 + x); } });
    if (spec.secondTensCtl) ctls.push(ctl.secondTens = part('second-tens', spec.secondTensCtl, Math.floor(s.second / 10), () => s.second % 10));
    if (spec.secondOnesCtl) ctls.push(ctl.secondOnes = part('second-ones', spec.secondOnesCtl, s.second % 10, () => 0));
    if (spec.secondCtl) ctls.push(ctl.second = stepper({ id: 'second', label: label('second'), min: spec.secondCtl.lo, max: spec.secondCtl.hi, value: s.second, write: int, change: x => { busy?.end(); setSecond(x); } }));
    if (spec.bundle) ctls.push(ctl.bundle = button({ label: label('bundle'), act: 'bundle', press: bundle }));
    if (spec.swap) ctls.push(ctl.swap = button({ label: T('bt-swap'), act: 'swap', press: swap }));
    if (spec.mix) ctls.push(button({ label: T('bt-mix'), act: 'mix', press: mix }));
    chips = spec.readout.map(id => chip({ id, label: label(id) }));
    for (const k of chips) k.width(3);
    if (c) ctls.push(check({ T, press: () => { if (!cs.checked) { cs.checked = true; judge(); } } }));
    panel.replaceChildren(...[goal?.el, ctls.length ? row('ctls', ctls) : null, chips.length ? row('out', chips) : null].filter(Boolean));
  }

  // point lights what a link names: the rods, the cubes, every piece with the number, the piece that took the last
  // number said, and the numbers round the blocks that show it.
  function point(id, on) {
    if (!spec || !geo) return;
    const both = ['number', 'tens-and-ones', 'written', 'reading'];
    const on_ = [...s.rods, ...s.cubes], firstTen = s.cubes.slice(0, 10), st = counts(spec, state()), mixed = s.mix.size > 0;
    // Makes ten lights the second number's cubes that fill the ten after, and The rest the cubes after them. Once they
    // are bundled, Makes ten lights the second number's cubes inside the new ten, and a link with a dash lights nothing.
    const dash = ['to-ten', 'rest'].includes(id) && st[id] == null;
    const glow = ['tens', 'tens-value'].includes(id) ? s.rods : ['ones', 'ones-value'].includes(id) ? s.cubes : both.includes(id) || id === 'sum' ? on_
      : id === 'first' ? on_.filter(i => !blue(i)) : id === 'second' ? (spec.take ? [...s.takenRods, ...s.takenCubes] : on_.filter(blue)) : id === 'left' ? on_ : id === 'waiting' ? [...s.waitRods, ...s.waitCubes]
      : ['written-tens', 'reading-tens'].includes(id) ? s.rods : ['written-ones', 'reading-ones'].includes(id) ? s.cubes
      : id === 'new-ten' ? [...s.mix.keys()] : dash ? [] : id === 'to-ten' ? (mixed ? [] : firstTen.filter(blue)) : id === 'rest' ? (mixed ? s.cubes : s.cubes.slice(10)).filter(blue)
      : id === 'count' ? [...s.tags].filter(([, k]) => k === s.said).map(([i]) => i) : [];
    for (const [i, n] of nodes) n.g.classList.toggle('counters-hot', on && glow.includes(i));
    // The second number's cubes inside a new ten light with second, and with Makes ten once the ten is bundled.
    const inner = id === 'second' || (id === 'to-ten' && mixed && !dash);
    for (const rid of s.mix.keys()) for (const c of nodes.get(rid)?.g.querySelectorAll('.counters-bt-inner.counters-b') ?? []) c.classList.toggle('counters-hot', on && inner);
    const marks = [[geo.num?.tens ?? geo.num, ['number', 'tens-digit']], [geo.num?.ones, ['number', 'ones-digit']], [geo.said, ['name']], [geo.slip?.parentNode, ['order']],
      [geo.counts?.tens, ['tens']], [geo.counts?.ones, ['ones']], [geo.values?.tens, ['tens-value']], [geo.values?.ones, ['ones-value']], [geo.listEl, ['found']],
      [geo.left?.tens, ['supply-tens']], [geo.left?.ones, ['supply-ones']], [geo.cols?.tens.hit, ['ten-more', 'ten-less']], [geo.board?.first, ['first']], [geo.board?.second, ['second']], ...(geo.piles ?? []).map((p, i) => [p.g, geo.piles.length > 1 ? [`day-${i + 1}`] : ['second']]), [cards?.tens.g, ['tens-value']], [cards?.ones.g, ['ones-value']]];
    for (const [node, ids] of marks) node?.classList.toggle('counters-hot', on && ids.includes(id));
    line?.light(id, on, spec.days ? ['written-day-1', 'reading-day-1'] : ['written', 'reading']);
    line2?.light(id, on, ['written-day-2', 'reading-day-2']);
    steps.forEach((l, i) => l.light(id, on, [stepIds()[i], stepIds()[i].replace('written', 'reading')]));
    for (const part of panel.querySelectorAll('[data-ref]')) part.classList.toggle('hot', on && part.dataset.ref === id);
  }
  function stop() { busy?.end(); for (const n of nodes.values()) n.tween?.pause(); hold = null; busy = null; }

  return {
    show(spec_, page_) {
      clearTimeout(lit.timer); lit = {};
      stop(); base = spec_; page = page_; target = null; cs = null;
      begin(); drawPanel(); build();
      if (!geo) refresh();
    },
    hide() { clearTimeout(lit.timer); lit = {}; stop(); spec = null; base = null; geo = null; back.replaceChildren(); layer.replaceChildren(); front.replaceChildren(); nodes = new Map(); },
    point,
    lang() { if (!spec) return; const was = goal; drawPanel(); goal?.keep(was); build(); if (!geo) refresh(); },
  };
}
