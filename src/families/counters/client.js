// The browser half of the counters family. It hands each page to the scene the page names. The scenes share the
// family's counters, ten frames, places and motion.
import bonds from './bonds.js';
import count from './count.js';
import match from './match.js';
import order from './order.js';
import add from './add.js';
import bar from './bar.js';
import baseTen from './base-ten.js';
import share from './share.js';
import { scenes } from '../../kit/scenes.js';

const SCENES = { bonds, count, match, order, add, bar, 'base-ten': baseTen, share };

// leadKey names the line under the story's title for a page: how its figure is moved. The base ten blocks and their
// world looks are moved in their own ways, the bar model by its ends, the counters of a share onto plates, and every
// other scene by its counters. A challenge says how its goal is reached.
const BT_GOALS = { 'build-number': 'build', 'add-to-target': 'build', 'build-sum': 'build', 'show-with-ones': 'break', 'take-to-target': 'take', 'fill-order': 'shop' };
export function leadKey(spec) {
  if (!spec) return 'lead';
  if (spec.scene === 'base-ten') {
    if (spec.challenge) return `lead-bt-challenge-${BT_GOALS[spec.challenge.goal] ?? 'build'}`;
    if (['jar', 'bakery', 'florist', 'shop', 'scoreboard', 'album'].includes(spec.look)) return `lead-${spec.look}`;
    if (spec.take) return 'lead-bt-take';
    return spec.chart === false ? 'lead-bt-loose' : 'lead-bt-chart';
  }
  if (spec.scene === 'share') return spec.challenge ? 'lead-share-challenge' : spec.look === 'chocolate' ? 'lead-share-chocolate' : 'lead-share';
  if (spec.scene === 'bar') return spec.challenge ? 'lead-bar-challenge' : 'lead-bar';
  return spec.challenge ? 'lead-challenge' : 'lead';
}

export default function counters(api) {
  const all = scenes(Object.fromEntries(Object.entries(SCENES).map(([name, make]) => [name, () => make(api)])), api.stage);
  let shown = null;
  return {
    show(spec, page) { shown = spec; all.show(spec.scene, spec, page); },
    lead() { return api.T(leadKey(shown)) ?? api.T('lead'); },
    hide() { shown = null; all.hide(); },
    point(id, on) { all.now()?.point(id, on); },
    lang() { all.now()?.lang(); },
  };
}
