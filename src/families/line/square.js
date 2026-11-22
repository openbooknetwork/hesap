// The square scene: the hundred square, 100 cells in ten rows of ten with the numbers 1 to 100, and a dashed tile
// for 0 left of the cell 1 on a page of jumps. The point jumps from the start's ring, row after row, and a tap on a
// cell or the "Start" stepper moves the start. A count lights the cells it lands on and lists their numbers under
// the square. A page of fill lights a whole count from 0 at a press, each count with its own mark.
import { opening, pointOf, countOf, jump, resize, moveStart, fillOf, toggle, sharedOf, cellOf, counts, measuresOf, readoutsOf, TOP, ROW, MARKS } from './square-model.js';
import { svg as el, h, svgPoint } from '../../kit/dom.js';
import { chip, segment, stepper, row } from '../../kit/panel.js';
import { live } from '../../kit/text.js';
import { numbers } from '../../kit/format.js';
import { DASH } from '../../kit/written.js';

const MOST = 48, LEAST = 16; // The widest and the narrowest cell, in pixels.
const TILE_GAP = 3; // The room between the tile for 0 and the cell 1.
const FOOT = 34; // The room the count line takes under the square.
const WAVE = 500; // A fill lights its cells one after another over this many milliseconds.

export default function square({ host, stage, panel, T, lang, moving, motion }) {
  const fx = motion.group();
  const svg = el('svg', { class: 'line-svg line-sq-svg' });
  stage.appendChild(svg);
  // spec is the page and s its state. geo is the layout in pixels and parts the elements draw changes. glide is a
  // jump of the point on its way, and wave a fill lighting its cells, with the count it lights and how far it is.
  // hot holds the links the reader points at.
  const hot = new Set();
  let spec = null, s = null, geo = null, parts = null, chips = [], fills = [], jumps = null, glide = null, wave = null, area = { w: 0, h: 0 }, startCtl = null;
  const int = n => numbers(lang()).int(n);
  new ResizeObserver(() => { const r = svg.getBoundingClientRect(); if (spec && (Math.round(r.width) !== area.w || Math.round(r.height) !== area.h)) build(); }).observe(svg);

  // layout fits the square to the stage: as wide as the stage allows with the tile's column, and as tall as it
  // allows with the count line, between LEAST and MOST pixels a cell.
  function layout(W, H) {
    const tile = !!spec.jump, foot = spec.count ? FOOT : 0, cols = ROW + (tile ? 1 : 0), room = tile ? TILE_GAP : 0;
    const cell = Math.max(LEAST, Math.min(MOST, (W - 2 - room) / cols, (H - foot - 4) / ROW));
    const x0 = (W - cols * cell - room) / 2 + (tile ? cell + room : 0), y0 = Math.max(2, (H - ROW * cell - foot) / 2);
    const at = n => { const c = cellOf(n); return { x: x0 + (c.col < 0 ? -cell - room : c.col * cell) + cell / 2, y: y0 + c.row * cell + cell / 2 }; };
    return { cell, x0, y0, tile, room, at, font: Math.max(10, Math.min(17, cell * 0.4)) };
  }

  function build() {
    const r = svg.getBoundingClientRect(); area = { w: Math.round(r.width), h: Math.round(r.height) };
    fx.stop(); glide = null; wave = null;
    if (!area.w || !area.h) { geo = null; parts = null; svg.replaceChildren(); refresh(); return; } // A phone is showing the text.
    svg.setAttribute('viewBox', `0 0 ${area.w} ${area.h}`);
    const g = geo = layout(area.w, area.h), c = g.cell, nodes = [];
    parts = { cells: new Map() };
    const cells = el('g', { class: 'line-sq-cells', role: 'img', 'aria-label': T('square') });
    for (let n = 1; n <= TOP; n++) {
      const { x, y } = g.at(n), part = {
        lit: el('rect', { class: 'line-sq-lit', x: x - c / 2, y: y - c / 2, width: c, height: c, display: 'none' }),
        tint: el('rect', { class: 'line-sq-tint', x: x - c / 2, y: y - c / 2, width: c, height: c, display: 'none' }),
        border: el('rect', { class: 'line-sq-border', x: x - c / 2 + 2.5, y: y - c / 2 + 2.5, width: c - 5, height: c - 5, display: 'none' }),
        ring: el('circle', { class: 'line-sq-ring', cx: x, cy: y, r: c * 0.36, display: 'none' }),
      };
      part.g = el('g', { class: 'line-sq-cell' }, [el('rect', { class: 'line-sq-box', x: x - c / 2, y: y - c / 2, width: c, height: c }), part.lit, part.tint, part.border, part.ring, el('text', { x, y, 'font-size': g.font }, [int(n)])]);
      parts.cells.set(n, part); cells.append(part.g);
    }
    nodes.push(cells);
    if (g.tile) {
      const { x, y } = g.at(0);
      parts.tile = el('g', { class: 'line-sq-tile' }, [el('rect', { x: x - c / 2 + 1, y: y - c / 2 + 1, width: c - 2, height: c - 2, rx: 3 }), el('text', { x, y, 'font-size': g.font }, [int(0)])]);
      nodes.push(parts.tile);
    }
    if (spec.jump) {
      parts.ring = el('circle', { class: 'line-sq-start line-c-point', 'data-ref': 'start', r: c * 0.5 + 1 });
      parts.dot = el('circle', { class: 'line-dot', r: c * 0.44 });
      // The number on the disc is 12px at least, and 100 fits the disc.
      parts.num = el('text', { class: 'line-sq-num', 'font-size': Math.max(12, Math.min(g.font, c * 0.34)) });
      parts.point = el('g', { class: 'line-fixed line-c-point', 'data-ref': 'point' }, [parts.dot, parts.num]);
      nodes.push(parts.ring, parts.point);
      // A tap on a cell or on the tile moves the start there.
      svg.classList.add('line-sq-taps');
      svg.onclick = e => { const n = hit(svgPoint(svg, e)); if (n === null) return; settle(); s = moveStart(s, n); startCtl?.set(s.start); paint(); };
    } else { svg.classList.remove('line-sq-taps'); svg.onclick = null; }
    if (spec.count) {
      parts.count = el('text', { class: 'line-count', 'data-ref': 'count', x: area.w / 2, y: g.y0 + ROW * c + FOOT / 2 + 2 });
      // A screen reader hears the number at the point after each press, on the way down and on the way back.
      parts.say = el('text', { class: 'line-sq-say', x: 0, y: 0, 'aria-live': 'polite' });
      nodes.push(parts.count, parts.say);
    }
    svg.replaceChildren(...nodes);
    paint();
  }
  // hit gives the number of the cell, or the tile, under a place, or null.
  function hit(p) {
    const g = geo, c = g.cell, col = Math.floor((p.x - g.x0) / c), row = Math.floor((p.y - g.y0) / c);
    if (row < 0 || row >= ROW) return null;
    if (col >= 0 && col < ROW) return row * ROW + col + 1;
    return g.tile && row === 0 && p.x >= g.x0 - c - g.room && p.x < g.x0 - g.room ? 0 : null;
  }

  // press jumps the point, and the point glides from its cell to the next.
  function press(dir) {
    settle();
    const next = jump(s, dir);
    if (!next) return;
    const from = pointOf(s);
    s = next;
    if (parts?.say) parts.say.textContent = int(pointOf(s));
    if (!geo || !moving()) return paint();
    glide = { from, to: pointOf(s), o: { t: 0 } };
    const end = () => { glide = null; paint(); };
    fx.run(glide.o, { t: 1, duration: 320, ease: 'inOutSine', onUpdate: paint }, end, end);
    paint();
  }
  function settle() { if (glide || wave) fx.stop(); }

  // light lights a count of fill, or takes it away. A count that comes on lights its cells in the order of the count.
  function light(n) {
    settle();
    s = toggle(s, n);
    if (s.lit.includes(n) && moving() && geo) {
      wave = { n, o: { t: 0 } };
      const end = () => { wave = null; paint(); };
      fx.run(wave.o, { t: 1, duration: WAVE, ease: 'linear', onUpdate: paint }, end, end);
    }
    paint();
  }

  function paint() { if (!spec) return; if (geo && parts) draw(); refresh(); }
  function draw() {
    const g = geo, landed = spec.count ? new Set(countOf(s)) : new Set();
    for (const [n, part] of parts.cells) {
      part.lit.setAttribute('display', landed.has(n) ? 'inline' : 'none');
      // Each lit count draws its own mark: the first a tint, the second a ring and the third a border.
      (spec.fill ?? []).forEach((m, i) => {
        const shows = s.lit.includes(m) && n % m === 0 && (wave?.n !== m || n / m <= Math.ceil(wave.o.t * TOP / m));
        part[MARKS[i]].setAttribute('display', shows ? 'inline' : 'none');
      });
    }
    if (parts.tile) parts.tile.classList.toggle('line-sq-landed', landed.has(0));
    lightCells();
    if (parts.ring) {
      const a = g.at(s.start), p = glide ? (() => { const f = g.at(glide.from), t = g.at(glide.to); return { x: f.x + (t.x - f.x) * glide.o.t, y: f.y + (t.y - f.y) * glide.o.t }; })() : g.at(pointOf(s));
      parts.ring.setAttribute('cx', a.x); parts.ring.setAttribute('cy', a.y);
      parts.point.setAttribute('transform', `translate(${p.x} ${p.y})`);
      parts.num.textContent = int(glide ? glide.to : pointOf(s));
    }
    if (parts.count) {
      const nums = countOf(s), t = parts.count;
      t.replaceChildren(...nums.flatMap((n, i) => [...(i ? [', '] : []), el('tspan', { class: i === nums.length - 1 ? 'line-count-new' : null }, [int(n)])]));
      t.style.fontSize = '';
      const long = nums.length ? t.getComputedTextLength() : 0, room = area.w - 24;
      if (long > room) t.style.fontSize = `${Math.max(11, 18 * room / long)}px`;
    }
  }

  // refresh writes the readouts, the fill buttons, the jump buttons and the links in the text.
  function refresh() {
    const c = counts(spec, s), ids = measuresOf(spec);
    const value = id => id === 'count' ? (countOf(s).length ? countOf(s).map(int).join(', ') : DASH) : c[id] === null || c[id] === undefined ? DASH : int(c[id]);
    for (const k of chips) if (k.set(value(k.id)) && moving()) motion.flash(k.el);
    for (const f of fills) { const on = s.lit.includes(f.n); f.chip.el.setAttribute('aria-pressed', on); f.chip.set(on ? int(fillOf(f.n).length) : DASH); }
    const shared = chips.find(k => k.id === 'shared');
    shared?.name(T(s.lit.length > 2 ? 'shared-all' : 'shared'));
    if (jumps) { jumps.back.disabled = !jump(s, -1); jumps.on.disabled = !jump(s, 1); }
    live(host, { value: id => ids.includes(id) ? value(id) : null });
  }

  // The panel holds the size of a jump, the start, the jump buttons, the fill buttons and the readouts.
  function drawPanel() {
    const ctls = [];
    const size = v => { settle(); s = resize(s, Number(v), spec.mixed); paint(); };
    if (spec.sizeCtl?.kind === 'segment') ctls.push(segment({ id: 'size', label: T('size'), items: spec.sizeCtl.items.map(v => [v, int(v)]), value: s.size, pick: size }));
    else if (spec.sizeCtl) ctls.push(stepper({ id: 'size', label: T('size'), min: spec.sizeCtl.lo, max: spec.sizeCtl.hi, value: s.size, write: int, change: size }));
    // The "Start" stepper stands on a page whose start is a stepper. A tap on a cell moves the start on any page of jumps.
    startCtl = spec.startCtl ? stepper({ id: 'start', label: T('start'), min: spec.startCtl.lo, max: spec.startCtl.hi, value: s.start, write: int, change: v => { settle(); s = moveStart(s, v); paint(); } }) : null;
    if (startCtl) ctls.push(startCtl);
    const jumper = (dir, key, sign) => {
      const b = h('button', { type: 'button', class: 'hesap-btn line-jump', 'data-act': key }, dir < 0 ? [h('b', { 'aria-hidden': 'true' }, sign), h('span', {}, T(key))] : [h('span', {}, T(key)), h('b', { 'aria-hidden': 'true' }, sign)]);
      b.addEventListener('click', () => press(dir));
      return b;
    };
    jumps = spec.jump ? { back: jumper(-1, 'square-jump-back', '−'), on: jumper(1, 'square-jump', '+') } : null;
    if (jumps) ctls.push(h('div', { class: 'line-jumps' }, [jumps.back, jumps.on]));
    // Each fill button is a chip with a swatch of its mark, pressed while its count is lit.
    fills = (spec.fill ?? []).map((n, i) => ({ n, chip: chip({ id: `fill-${n}`, label: T(`fill-${n}`), swatch: `line-sq-sw-${MARKS[i]}`, press: () => light(n) }) }));
    for (const f of fills) f.chip.width(3);
    chips = spec.readout.filter(id => readoutsOf(spec).includes(id)).map(id => chip({ id, label: T(id === 'shared' ? 'shared' : id) }));
    for (const k of chips) k.width(3);
    panel.replaceChildren(...[ctls.length ? row('ctls', ctls) : null, fills.length ? row('ctls', fills.map(f => f.chip)) : null, chips.length ? row('out', chips) : null].filter(Boolean));
  }

  // point lights what a link in the text names: the point's cell, the start's ring, the cells of the count, of a
  // fill or of every lit count.
  // cellsOf gives the numbers whose cells a link lights, as the square stands: 0 is the tile.
  function cellsOf(id) {
    const near = id === 'ten-more' ? pointOf(s) + 10 : id === 'ten-less' ? pointOf(s) - 10 : null;
    return near !== null ? [near].filter(n => n >= 0 && n <= TOP) : id === 'count' ? countOf(s) : id.startsWith('fill-') ? fillOf(Number(id.slice(5))) : id === 'shared' ? sharedOf(s) ?? [] : [];
  }
  // lightCells lights the cells of every link the reader points at, and only those, so they follow the point.
  function lightCells() {
    if (!parts) return;
    const lit = new Set([...hot].flatMap(cellsOf));
    for (const [n, part] of parts.cells) part.g.classList.toggle('line-sq-hot', lit.has(n));
    parts.tile?.classList.toggle('line-sq-hot', lit.has(0));
  }
  function point(id, on) {
    if (!spec || !parts) return;
    if (on) hot.add(id); else hot.delete(id);
    lightCells();
    for (const part of svg.querySelectorAll(`[data-ref="${id}"]`)) part.classList.toggle('line-hot', on);
    for (const part of panel.querySelectorAll('[data-ref]')) part.classList.toggle('hot', on && part.dataset.ref === id);
  }

  return {
    show(page) { fx.stop(); hot.clear(); spec = page; glide = null; wave = null; s = opening(spec); drawPanel(); build(); },
    hide() { fx.stop(); spec = null; geo = null; parts = null; glide = null; wave = null; svg.onclick = null; svg.replaceChildren(); },
    point,
    // A tap on a cell is taught where the page has the "Start" stepper as well.
    lead: () => T(spec?.fill ? 'lead-fill' : spec?.startCtl ? 'lead-square' : spec?.jump ? 'lead-square-fixed' : 'lead-cells'),
    lang() { if (!spec) return; drawPanel(); build(); },
  };
}
