// The south of the island: Psili Ammos, Diakofti, Profitis Ilias.
import * as psili from '../south/psili.js';
import * as diakofti from '../south/diakofti.js';
import * as ilias from '../south/ilias.js';
import {staged} from '../stage.js';

const PLACES = [psili, diakofti, ilias];
export const claims = b => PLACES.some(p => p.claims(b)), clear = PLACES.flatMap(p => p.clear);
export const top = (x, y) => ilias.top(x, y) ?? psili.top(x, y);
// The summit stands on the skyline of the whole island.
export const early = scene => ilias.build(scene);
export const jobs = scene => [{x: -1450, y: -4850, reach: 150, work: late => staged(scene, psili.build, late)}, {x: -290, y: -3850, reach: 200, work: late => staged(scene, diakofti.build, late)}];
