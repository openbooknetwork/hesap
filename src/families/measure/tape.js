// The tape measure of the ruler scene: a strip whose numbers run from 0 at its end towards its case, the case, the
// metal tab at the end that the reader drags, the brackets over its metres and the lens that shows its marks at full
// size. The tape lies along an axis u, in cm from the start line, and across it v, in pixels, so one drawing serves a
// tape lying on the bench and one standing up from the floor.
import { svg as el } from '../../kit/dom.js';
import { lensFrame } from '../../kit/lens.js';
import { tapeMarks } from './ruler-model.js';
import { txt } from './figures.js';

export const TAPE_W = 26; // How wide the tape is drawn, in pixels.
export const CASE = 44; // How long the case is drawn past the mouth, in pixels.
export const LENS = { gap: 21, span: 16, h: 52 }; // The lens's pixels a centimetre, its length in cm and its depth.
export const LENS_H = LENS.h + 10; // The room the lens and its tip take beside the tape.

// tape draws a tape. pt turns u, v into the figure's x, y, and k is the pixels of a centimetre. up is true for a tape
// standing up from the floor. word writes a mark's number or its metres. The case sits at to, past the tape's last
// mark, unless the tape is stuck down. fade runs when the marks switch between centimetres and metres.
export function tape({ pt, k, to, up = false, stuck = false, word, fade }) {
  const strip = el('path', { class: 'measure-tape-strip' }), ticks = el('path', { class: 'measure-tape-ticks' }), nums = el('g', { class: 'measure-tape-nums' });
  const tab = el('path', { class: 'measure-tape-tab' }), box = stuck ? null : el('path', { class: 'measure-tape-case' });
  const brackets = el('g', { class: 'measure-brackets' });
  const along = (u0, u1, v0, v1) => { const a = pt(u0, v0), b = pt(u1, v0), c = pt(u1, v1), d = pt(u0, v1); return `M ${a.x} ${a.y} L ${b.x} ${b.y} L ${c.x} ${c.y} L ${d.x} ${d.y} Z`; };
  if (box) box.setAttribute('d', along(to, to + CASE / k, -8, TAPE_W + 8));
  let was = null;
  return {
    back: [strip, ticks, ...(box ? [box] : []), nums, tab], brackets,
    // paint draws the tape with its end at end, its marks shown in cm or m. The number at the mouth of the case, or
    // at the far end of a tape stuck down, stands inside the tape, so the case leaves it whole.
    paint(end, shown) {
      strip.setAttribute('d', along(end, to, 0, TAPE_W));
      const marks = tapeMarks(to - end, k, shown);
      ticks.setAttribute('d', marks.map(m => { const a = pt(end + m.c, 0), b = pt(end + m.c, m.long ? 13 : m.mid ? 9 : 5); return `M ${a.x} ${a.y} L ${b.x} ${b.y}`; }).join(' '));
      // A number that stands too close to the number at the mouth makes room for it.
      const mouth = to - end, numbered = marks.some(m => m.c === mouth && m.num);
      nums.replaceChildren(...marks.filter(m => m.num && (m.c > 0 || shown === 'cm') && !(numbered && m.c > 0 && mouth - m.c > 0 && (mouth - m.c) * k < 26)).map(m => {
        // The numbers stand inside the tape, beside the ticks, on a tape lying down and one standing up.
        const last = end + m.c >= to - 0.01, p = pt(end + m.c, 19);
        return txt(`measure-tape-num${last ? (up ? ' measure-tape-num-top' : ' measure-tape-num-end') : ''}`, p.x + (last && !up ? -2 : 0), p.y + (last && up ? 7 : 0), word(m.num));
      }));
      tab.setAttribute('d', along(end - 4 / k, end, -4, TAPE_W + 4));
      if (was !== null && was !== shown) fade?.(nums);
      was = shown;
    },
    // bracket draws the brackets of metre over the tape: one over each whole metre from its end, and one over the
    // centimetres more up to right.
    bracket(end, right, words) {
      const parts = [], whole = Math.floor((right - end) / 100), rest = right - end - whole * 100;
      const one = (u0, u1, label) => {
        const a = pt(u0, -8), b = pt(u1, -8), m = pt((u0 + u1) / 2, -20), a2 = pt(u0, -2), b2 = pt(u1, -2);
        parts.push(el('path', { class: 'measure-bracket', d: `M ${a2.x} ${a2.y} L ${a.x} ${a.y} L ${b.x} ${b.y} L ${b2.x} ${b2.y}` }), txt('measure-bracket-text', m.x, m.y, label));
      };
      for (let j = 0; j < whole; j++) one(end + j * 100, end + (j + 1) * 100, words.metre);
      if (whole && rest) one(end + whole * 100, right, words.more(rest));
      brackets.replaceChildren(...parts);
    },
  };
}

// tapeLens makes the lens of a tape: a window that shows about 16 cm of it at 21px a centimetre, with a mark at every
// centimetre and a number at every mark below 100 and at every fifth from 100, above a tape lying down or to the
// right of a tape standing up. A drag inside it moves the tape at that scale, so a reader sets it to the centimetre:
// slide calls back with how many centimetres the tape moved along its numbers.
export function tapeLens({ word, up = false, slide }) {
  const w = LENS.gap * LENS.span, frame = lensFrame({ prefix: 'measure', w, h: LENS.h, follow: true, side: up ? 'right' : 'top' }), { inner } = frame;
  // P places a point a pixels along the tape from the place the lens shows, and v across it, into the window.
  const P = (a, v) => (up ? { x: v - LENS.h / 2 + 6, y: -a } : { x: a, y: v - LENS.h + 8 });
  const hit = el('rect', { class: 'measure-lens-hit', ...(up ? { x: 8, y: -w / 2, width: LENS.h, height: w } : { x: -w / 2, y: -LENS.h, width: w, height: LENS.h }) });
  frame.el.append(hit);
  frame.el.removeAttribute('aria-hidden');
  return {
    el: frame.el, hit, show: frame.show, at: frame.at, w,
    // draw shows the tape around u, with its end at end and its last mark, at the mouth of the case, at to.
    draw(u, end, to) {
      const a = c => (end + c - u) * LENS.gap, lo = Math.max(0, Math.floor(u - end - LENS.span / 2 - 1)), hi = Math.min(to - end, Math.ceil(u - end + LENS.span / 2 + 1)), kids = [];
      const a0 = Math.max(-w, a(0)), a1 = Math.min(w, a(to - end)), rect = (from, len, v0, v1, cls) => { const p = P(from, v0), q = P(from + len, v1); return el('rect', { class: cls, x: Math.min(p.x, q.x), y: Math.min(p.y, q.y), width: Math.abs(q.x - p.x), height: Math.abs(q.y - p.y) }); };
      if (a1 > a0) kids.push(rect(a0, a1 - a0, 0, TAPE_W + 6, 'measure-tape-strip'));
      for (let c = lo; c <= hi; c++) {
        const long = c % 10 === 0, mid = c % 5 === 0, p = P(a(c), 0), q = P(a(c), long ? 14 : mid ? 10 : 6);
        kids.push(el('line', { class: 'measure-tape-tick', x1: p.x, x2: q.x, y1: p.y, y2: q.y }));
        // The number at the mouth stands in the tape a little smaller, ending at its mark, so the window's edge leaves
        // it whole. A number before it that would touch it moves left when it is a ten and gives way when it is not.
        const mouthC = to - end, mouth = c === mouthC && !up;
        if (!(c < 100 || mid || mouth)) continue;
        let shift = mouth ? -2 : 0;
        if (!up && !mouth && c < mouthC) {
          const right = a(c) + String(c).length * 3.4, left = a(mouthC) - 2 - String(mouthC).length * 6.2;
          if (right > left - 1) { if (c % 10) continue; shift = left - 1 - right; }
        }
        const t = P(a(c) + shift, 23);
        kids.push(txt(`measure-lens-num${mouth ? ' measure-lens-num-mouth measure-tape-num-end' : ''}`, t.x, t.y, word({ n: c })));
      }
      // The point the lens shows, marked across the ticks and stopping short of the numbers.
      const p = P(0, -4), q = P(0, up ? 10 : 15);
      kids.push(el('line', { class: 'measure-lens-point', x1: p.x, x2: q.x, y1: p.y, y2: q.y }));
      inner.replaceChildren(...kids);
    },
    // grab makes the lens a fine control: a drag inside it slides the tape at 21px a centimetre.
    grab({ point, carry }) {
      let from = null;
      carry(hit, {
        point,
        start(q) { from = q; },
        move(q) { const d = up ? from.y - q.y : q.x - from.x, cm = Math.trunc(d / LENS.gap); if (cm) { slide(cm); from = up ? { ...from, y: from.y - cm * LENS.gap } : { ...from, x: from.x + cm * LENS.gap }; } },
        drop() {},
      });
    },
  };
}
