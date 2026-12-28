// Every place modelled one by one. A place exports `claims(house)`: a generated house it replaces; `clear`: outlines [[x, y], ...] where nothing grows; `build(scene)`; and, if one walks above the ground there, `top(x, y)`: height of the surface underfoot, or null. A place far from the start has `jobs(scene)` for src/later.js instead of `build`, and `early()` for what the whole island counts on: boats, hedges.
import {inPoly} from '../world.js';
import * as boats from '../boats.js';
import * as rooms from '../rooms.js';
import * as monastery from './monastery.js';
import * as mills from './mills.js';
import * as kalikatsou from './kalikatsou.js';
import * as skala from './skala.js';
import * as square from './square.js';
import * as chora from './chora.js';
import * as cave from './cave.js';
import * as patmias from './patmias.js';
import * as grikos from './grikos.js';
import * as north from './north.js';
import * as south from './south.js';
import * as fields from './fields.js';

const PLACES = [monastery, mills, kalikatsou, skala, square, chora, cave, patmias, grikos, north, south, fields, boats, rooms];
export const claimed = house => PLACES.some(p => p.claims(house));
let boxes;
// Does a place keep plants away from this point?
export function cleared(x, y) {
  boxes ||= PLACES.flatMap(p => p.clear).map(q => ({q, x0: Math.min(...q.map(a => a[0])), x1: Math.max(...q.map(a => a[0])), y0: Math.min(...q.map(a => a[1])), y1: Math.max(...q.map(a => a[1]))}));
  return boxes.some(b => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && inPoly(x, y, b.q));
}
// Builds what stands before the start button; the work left for later.
export function buildPlaces(scene) { return PLACES.flatMap(p => { p.early?.(scene); p.build?.(scene); return p.jobs?.(scene) ?? []; }); }
// Highest walkable surface built over a point, or null.
export function placeTop(x, y) { let m = null; for (let k = 0; k < PLACES.length; k++) { const z = PLACES[k].top?.(x, y) ?? null; if (z !== null) m = m === null ? z : Math.max(m, z); } return m; }
