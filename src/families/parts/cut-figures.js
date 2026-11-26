// The drawings of the cut scene: a plain shape on the paper, or the slice of bread of the sandwich look, and the cut
// lines across them: an ink line, a knife's cut or a low fence.
import { sizeOf, grassOf } from './cut-model.js';
import { svg as el } from '../../kit/dom.js';

// The id of the pattern of thin slanted lines that hatches a shaded part and what sticks out past a turned part.
export const HATCH = 'parts-hatch';

// drawWhole draws a whole with its middle at mid, k pixels to a unit. pts are its corners in pixels. back lies under
// the parts and front over them, so a shaded part keeps its edge.
export function drawWhole(look, w, k, mid, pts) {
  const { w: wide, h: high } = sizeOf(w);
  if (look === 'sandwich') {
    // A slice of bread seen from above: the crust round the edge, the soft crumb inside it and a few air holes.
    const x = mid.x - wide * k / 2, y = mid.y - high * k / 2, W = wide * k, H = high * k, crust = Math.max(5, k * 0.24);
    const holes = [[0.28, 0.3, 0.05], [0.66, 0.24, 0.035], [0.42, 0.62, 0.04], [0.74, 0.7, 0.05], [0.2, 0.78, 0.03], [0.55, 0.45, 0.025]];
    return {
      back: el('g', { class: 'parts-bread' }, [
        el('rect', { class: 'parts-crust', x, y, width: W, height: H, rx: crust * 1.6 }),
        el('rect', { class: 'parts-crumb', x: x + crust, y: y + crust, width: W - 2 * crust, height: H - 2 * crust, rx: crust }),
        ...holes.map(([a, b, r]) => el('ellipse', { class: 'parts-hole', cx: x + a * W, cy: y + b * H, rx: r * W, ry: r * W * 0.7 })),
      ]),
      front: null,
    };
  }
  if (look === 'garden') {
    // A bed of soil seen from above, on grass that reaches past it far enough for a fence to wait there, with rows of
    // furrows across the soil.
    const x = mid.x - wide * k / 2, y = mid.y - high * k / 2, W = wide * k, H = high * k, g = grassOf(w);
    const rows = Math.max(3, Math.round(high * 2));
    return {
      back: el('g', { class: 'parts-garden' }, [
        el('rect', { class: 'parts-grass', x: mid.x + g.x0 * k, y: mid.y + g.y0 * k, width: (g.x1 - g.x0) * k, height: (g.y1 - g.y0) * k, rx: k * 0.4 }),
        el('rect', { class: 'parts-soil', x, y, width: W, height: H, rx: 4 }),
        ...Array.from({ length: rows }, (_, r) => el('line', { class: 'parts-furrow', x1: x + 6, x2: x + W - 6, y1: y + (r + 0.5) * H / rows, y2: y + (r + 0.5) * H / rows })),
      ]),
      front: el('rect', { class: 'parts-bed-edge', x, y, width: W, height: H, rx: 4 }),
    };
  }
  const shape = w.shape === 'circle'
    ? cls => el('circle', { class: cls, cx: mid.x, cy: mid.y, r: wide * k / 2 })
    : cls => el('polygon', { class: cls, points: pts });
  return { back: shape('parts-shape'), front: shape('parts-edge') };
}

// drawCutLook gives the lines a cut is drawn with: an ink line on a plain shape, and on the sandwich a knife's cut, a
// dark slit with a pale edge either side, and in the garden a low wooden fence with its posts.
export function drawCutLook(look) {
  if (look === 'sandwich') return { lines: [el('line', { class: 'parts-knife-edge' }), el('line', { class: 'parts-knife' })] };
  if (look === 'garden') return { lines: [el('line', { class: 'parts-fence' }), el('line', { class: 'parts-fence-posts' })] };
  return { lines: [el('line', { class: 'parts-line' })] };
}
