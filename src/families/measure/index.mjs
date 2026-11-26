// The Node half of the measure family. The line-up scene lines up things with a length at a start line and compares
// them, the ruler scene measures them, with units or on a tool, and the sort scene sorts things by their better unit. It checks a page's fields against its scene and says what each link shows when the page opens.
import { schema } from '@openbooknetwork/kitap';
import lineUp from './line-up.mjs';
import ruler from './ruler.mjs';
import sort from './sort.mjs';
import { things } from './line-up-model.js';

const { z } = schema;
// Each scene checks its own fields, so the family's schema lets every field through to the scene.
const Fields = z.object({}).passthrough();
const SCENES = { 'line-up': lineUp, ruler, sort };
const read = ({ scene, ...fields }, info, ctx) => SCENES[scene].read(fields, info, ctx);
const start = (spec, lang, id) => SCENES[spec.scene].start(spec, lang, id);

// The overview shows two ribbons lined up at the start line. The bench and the sticks take a wood colour, with a
// step for the dark themes.
const overview = { scene: 'line-up', look: 'bench', reading: false, readout: [], spaces: [],
  objects: things([{ kind: 'ribbon', length: 30, place: 1 }, { kind: 'ribbon', length: 42, place: 2 }]) };
const bundle = () => ({ data: { overview }, families: { 'measure-wood': { color: '#b5814b', color_dark: '#d7a878' } } });

export default { id: 'measure', scenes: Object.keys(SCENES), schema: Fields, read, start, bundle };
