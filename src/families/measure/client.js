// The browser half of the measure family. It hands each page to the scene the page names.
import lineUp from './line-up.js';
import ruler from './ruler.js';
import sort from './sort.js';
import { hasTray } from './line-up-model.js';
import { scenes } from '../../kit/scenes.js';

const SCENES = { 'line-up': lineUp, ruler, sort };

// leadKey names the line under the story's title for a page: how its figure is moved. The floor, the rooms and a
// bench with a tray are moved in their own ways, and a challenge says how its goal is reached.
export function leadKey(spec) {
  if (!spec) return 'lead';
  if (spec.scene === 'sort') return 'lead-sort';
  if (spec.scene === 'ruler' && !spec.challenge && spec.unit === 'stride') return 'lead-strides';
  if (spec.scene === 'ruler' && !spec.challenge && spec.measure) return spec.estimate ? 'lead-estimate' : 'lead-measure';
  if (spec.scene === 'ruler' && !spec.challenge && typeof spec.marks === 'object') return 'lead-marks';
  if (spec.scene === 'ruler' && !spec.challenge && spec.tool === 'tape') return spec.look === 'floor' ? 'lead-floor-tape' : spec.look === 'pit' ? 'lead-pit' : spec.look === 'stall' ? 'lead-stall' : spec.objects?.length ? 'lead-tape-objects' : 'lead-tape';
  if (spec.scene === 'ruler' && !spec.challenge && (spec.tool ?? 'ruler') !== 'none') return spec.build ? 'lead-build' : spec.draw ? 'lead-draw' : spec.tap ? 'lead-tap' : spec.objects?.some(o => o.place == null) ? 'lead-tray-ruler' : 'lead-ruler';
  if (spec.challenge) return spec.challenge.goal === 'in-order' ? 'lead-challenge' : `lead-challenge-${spec.challenge.goal}`;
  if (spec.look === 'rooms') return spec.string ? 'lead-rooms-string' : 'lead-rooms';
  if (spec.look === 'hall') return 'lead-hall';
  if (spec.unit?.segment?.[0] === 'hand-span-a' || spec.unit === 'hand-span-b') return 'lead-hand-spans';
  if (spec.unit) return spec.lay === 'free' ? 'lead-unit-free' : spec.label ? 'lead-label' : 'lead-unit';
  if (spec.look === 'floor') return 'lead-floor';
  if (spec.string) return 'lead-string';
  if (spec.spaces?.length) return 'lead-space';
  if (spec.objects && hasTray(spec)) return 'lead-tray';
  return spec.objects?.some(o => o.bent) ? 'lead' : 'lead-slide';
}

export default function measure(api) {
  const all = scenes(Object.fromEntries(Object.entries(SCENES).map(([name, make]) => [name, () => make(api)])), api.stage);
  let shown = null;
  return {
    show(spec, page) { shown = spec; all.show(spec.scene, spec, page); },
    // A lead that names the page's object, as "the carrot", takes it from the page.
    lead() { const o = shown?.objects?.[0]; return api.T(leadKey(shown), { thing: o ? api.T(`kind-${o.kind}`) : '' }) ?? api.T('lead'); },
    hide() { shown = null; all.hide(); },
    point(id, on) { all.now()?.point(id, on); },
    lang() { all.now()?.lang(); },
  };
}
