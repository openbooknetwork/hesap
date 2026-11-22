// The browser half of the line family. It hands each page to the scene the page names, the number line or the
// hundred square, and the kit's switcher shows one of them at a time.
import line from './line.js';
import square from './square.js';
import { scenes } from '../../kit/scenes.js';

const SCENES = { line, square };

export default function family(api) {
  const all = scenes(Object.fromEntries(Object.entries(SCENES).map(([name, make]) => [name, () => make(api)])), api.stage);
  return {
    show(spec, page) { all.show(spec.scene ?? 'line', spec, page); },
    hide() { all.hide(); },
    point(id, on) { all.now()?.point(id, on); },
    lang() { all.now()?.lang(); },
    lead() { return all.now()?.lead(); },
  };
}
