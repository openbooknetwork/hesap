// The sort scene: cards of things of very different lengths in a row at the top, and two bins under them,
// Centimetres and Metres. The reader drags a card into a bin, or taps a card and then a bin. A card in the bin of its
// better unit turns over to show its length said with "about" and stays, and a card in the other bin glides back to
// its row with a short shake.
import { BINS, betterOf, opening, sortInto, sortedOf, aboutWords, sortReading, measuresOf } from './sort-model.js';
import { capital } from './line-up-model.js';
import { txt, cardThing, sayLine } from './figures.js';
import { svg as el, svgPoint } from '../../kit/dom.js';
import { carry, press } from '../../kit/move.js';
import { chip, row as line } from '../../kit/panel.js';
import { live } from '../../kit/text.js';
import { DASH } from '../../kit/written.js';
import { numbers } from '../../kit/format.js';

const PAD = 12, CARD = { w: 96, h: 104 }, GAP = 10, READ = 44;
// aboutText writes the length on a turned card, small enough to fit across it.
function aboutText(words) { const t = txt('measure-card-about', 0, 8, words); t.style.fontSize = `${Math.min(17, (CARD.w - 12) / (words.length * 0.58))}px`; return t; }

export default function sort({ host, stage, panel, T, lang, moving, motion: fx }) {
  const svg = el('svg', { class: 'measure-svg' });
  stage.appendChild(svg);
  let spec = null, s = null, fig = null, area = { w: 0, h: 0 }, chips = [], picked = null;
  new ResizeObserver(() => { const r = svg.getBoundingClientRect(); if (spec && (Math.round(r.width) !== area.w || Math.round(r.height) !== area.h)) build(); }).observe(svg);
  const int = n => numbers(lang()).int(n);
  const words = () => sortReading(spec, s, int, T, lang()) ?? DASH;

  function build() {
    const r = svg.getBoundingClientRect(); area = { w: Math.round(r.width), h: Math.round(r.height) };
    fig?.stop();
    if (!area.w || !area.h) { fig = null; return; }
    fig = sortFig();
    const scale = Math.min(1, (area.w - 2 * PAD) / fig.w, (area.h - 2 * PAD) / fig.h);
    svg.setAttribute('viewBox', `${fig.w / 2 - area.w / 2 / scale} ${fig.h / 2 - area.h / 2 / scale} ${area.w / scale} ${area.h / scale}`);
    svg.style.setProperty('--measure-k', scale);
    svg.replaceChildren(...fig.nodes);
    fig.paint(false); refresh();
  }

  // The cards stand in rows at the top, as many to a row as the stage holds, and the bins side by side under them.
  function sortFig() {
    const n = spec.things.length, W = Math.min(area.w - 2 * PAD, 760), per = Math.max(3, Math.min(n, Math.floor((W + GAP) / (CARD.w + GAP)))), rows = Math.ceil(n / per);
    // A bin holds its cards small, in rows as wide as the bin, so it is as tall as the rows of its unit's cards.
    const rowW = per * CARD.w + (per - 1) * GAP, x0 = (W - rowW) / 2, binY = rows * (CARD.h + GAP) + 24, binW = (W - GAP) / 2, small = 0.62, cw = CARD.w * small, ch = CARD.h * small;
    const perBin = Math.max(1, Math.floor((binW - 12) / (cw + 6))), most = Math.max(...BINS.map(b => spec.things.filter(t => betterOf(t) === b).length));
    const binH = 36 + Math.ceil(most / perBin) * (ch + 6) + 6, H = binY + binH + (spec.reading ? READ + 10 : 8);
    const home = i => ({ x: x0 + (i % per) * (CARD.w + GAP) + CARD.w / 2, y: Math.floor(i / per) * (CARD.h + GAP) + CARD.h / 2 });
    const bins = BINS.map((b, k) => ({ b, x: k * (binW + GAP), y: binY, w: binW, h: binH }));
    // A sorted card sits small in its bin, beside the cards sorted there before it.
    const inBin = i => { const b = bins.find(x => x.b === s.bin[i]), j = spec.things.filter((t, m) => s.bin[m] === b.b && m < i).length; return { x: b.x + 6 + cw / 2 + (j % perBin) * (cw + 6), y: b.y + 32 + ch / 2 + Math.floor(j / perBin) * (ch + 6), scale: small }; };
    const binNodes = bins.map(b => {
      const g = el('g', { class: 'measure-bin', tabindex: 0, role: 'button', 'aria-label': T(`marks-${b.b}`), 'data-bin': b.b }, [
        el('rect', { class: 'measure-bin-box', x: b.x, y: b.y, width: b.w, height: b.h, rx: 10 }), txt('measure-bin-name', b.x + b.w / 2, b.y + 16, T(`marks-${b.b}`))]);
      press(g, () => { if (picked !== null) place(picked, b.b); });
      return g;
    });
    const layer = el('g'), said = txt('measure-reading', W / 2, H - READ / 2 + 4, '');
    said.setAttribute('data-ref', 'reading');
    const cards = spec.things.map((kind, i) => {
      const face = el('g', { class: 'measure-card-face' }, [el('rect', { class: 'measure-card-box', x: -CARD.w / 2, y: -CARD.h / 2, width: CARD.w, height: CARD.h, rx: 9 }),
        el('g', { transform: `translate(0 ${-10})` }, [cardThing(kind, CARD.w - 22, CARD.h - 46)]), txt('measure-card-name', 0, CARD.h / 2 - 14, capital(T(`kind-${kind}`), lang()))]);
      const back = el('g', { class: 'measure-card-back', display: 'none' }, [el('rect', { class: 'measure-card-box measure-card-turned', x: -CARD.w / 2, y: -CARD.h / 2, width: CARD.w, height: CARD.h, rx: 9 }),
        txt('measure-card-name', 0, -CARD.h / 2 + 16, capital(T(`kind-${kind}`), lang())), aboutText(aboutWords(kind, int, T))]);
      const ring = el('rect', { class: 'measure-ring', x: -CARD.w / 2 - 5, y: -CARD.h / 2 - 5, width: CARD.w + 10, height: CARD.h + 10, rx: 12, display: 'none' });
      const turn = el('g', {}, [ring, face, back]);
      const g = el('g', { class: 'measure-card measure-moves', tabindex: 0, role: 'button', 'aria-label': capital(T(`kind-${kind}`), lang()) }, [turn]);
      const c = { g, turn, face, back, ring, at: { ...home(i), scale: 1 }, tween: null };
      let dx = 0, dy = 0;
      carry(g, {
        point: e => svgPoint(svg, e), raise: () => layer.append(g),
        start(q) { if (s.bin[i]) return false; c.tween?.pause(); dx = c.at.x - q.x; dy = c.at.y - q.y; },
        move(q) { c.at = { x: q.x + dx, y: q.y + dy, scale: 1 }; put(c); },
        drop(q) { const b = q && bins.find(x => q.x >= x.x && q.x <= x.x + x.w && q.y >= x.y - 20 && q.y <= x.y + x.h); if (b) place(i, b.b); else glide(c, home(i), true); },
        // A tap picks the card, and a tap on a bin then puts it there. Enter does the same by key.
        tap() { if (s.bin[i]) return; picked = picked === i ? null : i; paint(true); },
      });
      put(c); layer.append(g);
      return c;
    });
    function place(i, bin) {
      const next = sortInto(spec, s, i, bin), c = cards[i];
      picked = null;
      if (next === s) { glide(c, home(i), true); if (moving()) fx.run(c.turn, { translateX: [0, -7, 7, -4, 4, 0], duration: 380, ease: 'inOutSine' }, null, () => { c.turn.style.transform = ''; }); paint(true); return; }
      s = next; paint(true); refresh();
      if (moving()) fx.pop(c.turn);
    }
    function paint(anim) {
      cards.forEach((c, i) => {
        const sorted = !!s.bin[i];
        c.face.setAttribute('display', sorted ? 'none' : 'inline'); c.back.setAttribute('display', sorted ? 'inline' : 'none');
        c.ring.setAttribute('display', picked === i ? 'inline' : 'none');
        c.g.classList.toggle('measure-sorted', sorted);
        glide(c, sorted ? inBin(i) : home(i), anim);
      });
      said.setAttribute('display', spec.reading ? 'inline' : 'none'); say(said, words(), W);
    }
    return { w: W, h: H, nodes: [...binNodes, layer, said], paint, stop() { for (const c of cards) c.tween?.pause(); } };
  }
  // say writes the reading, on two lines when one is wider than the figure.
  const say = (t, text, w) => sayLine(t, text, w, +(svg.style.getPropertyValue('--measure-k') || 1));
  const put = c => c.g.setAttribute('transform', `translate(${c.at.x} ${c.at.y}) scale(${c.at.scale})`);
  function glide(c, to, anim) {
    c.tween?.pause(); c.tween = null;
    const target = { scale: 1, ...to };
    if (c.at.x === target.x && c.at.y === target.y && c.at.scale === target.scale) return;
    if (!anim || !moving()) { c.at = target; put(c); return; }
    c.tween = fx.run(c.at, { ...target, duration: 320, ease: 'outCubic', onUpdate: () => put(c) }, () => { c.tween = null; });
  }

  function refresh() {
    const value = id => (id === 'sorted' ? int(sortedOf(s)) : words()), ids = measuresOf(spec);
    for (const c of chips) if (c.set(value(c.id)) && moving()) fx.flash(c.el);
    live(host, { value: id => ids.includes(id) ? value(id) : null });
  }
  function drawPanel() {
    chips = spec.readout.map(id => chip({ id, label: T(`out-${id}`) }));
    for (const c of chips) c.width(2);
    panel.replaceChildren(...(chips.length ? [line('out', chips)] : []));
  }
  return {
    show(page) { spec = page; s = opening(spec); picked = null; drawPanel(); build(); if (!fig) refresh(); },
    hide() { fig?.stop(); fig = null; spec = null; svg.replaceChildren(); },
    point(id, on) { for (const part of svg.querySelectorAll(`[data-ref="${id}"]`)) part.classList.toggle('measure-hot', on); },
    lang() { if (!spec) return; drawPanel(); build(); if (!fig) refresh(); },
  };
}
