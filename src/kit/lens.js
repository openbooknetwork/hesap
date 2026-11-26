// The frame of a lens: a window beside a place of a figure that shows the figure around that place at full size, for
// a figure whose marks stand too close to tell apart on the stage. The frame is the window, its clip, its tip and its
// place on the stage. The family draws what shows inside it.
import { svg as el } from './dom.js';

let made = 0;

// lensShift gives where the middle of a window w wide stands for a place at x, kept between lo and hi.
export const lensShift = (x, w, lo, hi) => Math.max(lo + w / 2, Math.min(hi - w / 2, x));

// lensFrame makes a window w long and h deep. On side top it stands above the place, w wide, its tip under it; on
// side right it stands to the right of the place, w tall, its tip at its left, for a figure that runs up the stage.
// Its classes take the family's prefix, as line-lens, line-lens-box and line-lens-tip, so the family styles it.
// inner is the group the family draws into, clipped to the window. With follow, inner keeps 0, 0 on the place itself
// while the window shifts to stay on the stage, so a family draws round the place; without it, 0, 0 is the middle
// of the window's foot.
export function lensFrame({ prefix, w, h, follow = false, side = 'top' }) {
  const id = `${prefix}-lens-${++made}`, right = side === 'right';
  const box = right ? { x: 8, y: -w / 2, width: h, height: w } : { x: -w / 2, y: -h, width: w, height: h };
  const view = el('g'), clip = el('g', { 'clip-path': `url(#${id})` }, [view]);
  const tip = el('path', { class: `${prefix}-lens-tip`, d: right ? 'M 9 -8 L 1 0 L 9 8 Z' : 'M -8 -1 L 0 8 L 8 -1 Z' });
  const g = el('g', { class: `${prefix}-lens`, 'aria-hidden': 'true', display: 'none' }, [
    el('defs', {}, [el('clipPath', { id }, [el('rect', { ...box, rx: 10 })])]),
    el('rect', { class: `${prefix}-lens-box`, ...box, rx: 10 }), tip, clip,
  ]);
  if (right && !follow) view.setAttribute('transform', `translate(${8 + h / 2} 0)`);
  return {
    el: g, inner: view, w, h,
    show(on) { g.setAttribute('display', on ? 'inline' : 'none'); },
    // at moves the lens so that it stays between lo and hi on the stage, across x on side top and up y on side right,
    // with its tip on the place at x, y.
    at(x, y, lo, hi) {
      if (right) {
        const cy = lensShift(y, w, lo, hi);
        g.setAttribute('transform', `translate(${x} ${cy})`); tip.setAttribute('transform', `translate(0 ${y - cy})`);
        if (follow) view.setAttribute('transform', `translate(${8 + h / 2} ${y - cy})`);
        return;
      }
      const cx = lensShift(x, w, lo, hi);
      g.setAttribute('transform', `translate(${cx} ${y})`); tip.setAttribute('transform', `translate(${x - cx} 0)`);
      if (follow) view.setAttribute('transform', `translate(${x - cx} 0)`);
    },
  };
}
