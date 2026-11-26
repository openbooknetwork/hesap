// The browser half of the parts family. It hands each page to the scene the page names.
import cut from './cut.js';
import { scenes } from '../../kit/scenes.js';

const SCENES = { cut };

export default function parts(api) {
  const all = scenes(Object.fromEntries(Object.entries(SCENES).map(([name, make]) => [name, () => make(api)])), api.stage);
  return {
    show(spec, page) { all.show(spec.scene, spec, page); },
    hide() { all.hide(); },
    point(id, on) { all.now()?.point(id, on); },
    lang() { all.now()?.lang(); },
    lead() { return all.now()?.lead(); },
  };
}
