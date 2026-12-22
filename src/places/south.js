// The south of the island: Psili Ammos, Diakofti, Profitis Ilias.
import * as psili from '../south/psili.js';
import * as diakofti from '../south/diakofti.js';
import * as ilias from '../south/ilias.js';

const PLACES = [psili, diakofti, ilias];
export const claims = b => PLACES.some(p => p.claims(b)), clear = PLACES.flatMap(p => p.clear);
export const top = (x, y) => ilias.top(x, y) ?? psili.top(x, y);
export const build = scene => PLACES.forEach(p => p.build(scene));
