// The Node half of the parts family: wholes cut into parts. It checks a page's fields against the scene it names and
// says what each link in the text shows when the page opens.
import { schema } from '@openbooknetwork/kitap';
import * as cut from './cut.mjs';

const { z } = schema;
// Each scene checks its own fields, so the family's schema lets every field through to the scene.
const Fields = z.object({}).passthrough();
const SCENES = { cut };
const read = ({ scene, ...fields }, info, ctx) => SCENES[scene].read(fields, info, ctx);
const start = (spec, lang, id) => SCENES[spec.scene].start(spec, lang, id);

// The overview shows a square cut in a cross with one quarter shaded.
const overview = { scene: 'cut', look: 'shapes', readout: [], wholes: [{ shape: 'square', cuts: [{ angle: 0 }, { angle: 90 }], shaded: [0] }] };
const bundle = () => ({ data: { overview } });

export default { id: 'parts', scenes: Object.keys(SCENES), schema: Fields, read, start, bundle };
