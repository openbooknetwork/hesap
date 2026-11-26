// A fraction written the school way, the top number over a short line over the bottom number, and the words of the
// fractions a beginner names. The model half gives the words, and the build and the browser both use it, so a text
// and its live value agree. writtenFraction draws one in a family's figure.
import { svg as el } from './dom.js';

// NAMES gives the kit's string of each fraction a beginner says, by its top and bottom number. A top equal to the
// bottom is the whole.
const NAMES = { '1/2': 'fraction-one-half', '1/4': 'fraction-one-quarter', '2/4': 'fraction-two-quarters', '3/4': 'fraction-three-quarters' };
export const nameKey = (n, d) => n > 0 && n === d ? 'fraction-whole' : NAMES[`${n}/${d}`] ?? null;
// fractionName gives the words of n of d equal parts, such as "three quarters" for 3 and 4, and null for a fraction
// without a name here, such as 3 of 8. T reads the kit's strings without their prefix hesap_.
export const fractionName = (n, d, T) => { const key = nameKey(n, d); return key ? T(key) : null; };

// The size of a written fraction's numbers in a figure's units.
const SIZE = 30;

// writtenFraction makes a fraction with its middle at 0, 0: the line through the middle, the top number above it and
// the bottom number below. refs gives the link id of each number, as { n: 'top', d: 'bottom' }.
export function writtenFraction({ refs = { n: 'top', d: 'bottom' }, size = SIZE } = {}) {
  const num = role => el('text', { class: 'hesap-fraction-num', 'data-ref': refs[role], y: (role === 'n' ? -0.62 : 0.66) * size, 'font-size': size });
  const top = num('n'), bottom = num('d'), bar = el('line', { class: 'hesap-fraction-bar', y1: 0, y2: 0, 'stroke-width': Math.max(2, size / 12) });
  const g = el('g', { class: 'hesap-fraction', display: 'none' }, [top, bar, bottom]);
  let said = null, lit = new Set(), half = 0;
  const paint = () => { for (const t of [top, bottom]) t.classList.toggle('hesap-fraction-hot', lit.has(t.dataset.ref)); };
  return {
    el: g,
    // set writes the fraction { n, d } and says whether it changed numbers it showed already, for a flash. A
    // fraction of null takes it off the figure.
    set(f, int) {
      g.setAttribute('display', f ? 'inline' : 'none');
      const now = f ? `${int(f.n)}/${int(f.d)}` : null;
      if (now === said) return false;
      const first = said === null;
      said = now;
      if (f) {
        top.textContent = int(f.n); bottom.textContent = int(f.d);
        half = Math.max(String(int(f.n)).length, String(int(f.d)).length) * size * 0.36 + size * 0.14;
        bar.setAttribute('x1', -half); bar.setAttribute('x2', half);
      }
      return !first && !!f;
    },
    // The width of the fraction, the length of its line.
    get width() { return half * 2; },
    at(x, y) { g.setAttribute('transform', `translate(${x} ${y})`); },
    // light marks the number a link points to, together with the family's part of the figure.
    light(id, on) { if (on) lit.add(id); else lit.delete(id); paint(); },
  };
}
