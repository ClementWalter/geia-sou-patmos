// Scooters for hire: which there are, where they wait, how fast each goes, and the one the walker has taken.
import {cast} from './solids.js';
import {scooterParts} from './scooter.js';
import {scooter} from './figure.js';
import {stands} from './cars.js';
import {deeds, pocket, guide, guided} from './actions.js';
import {SCOOTERS} from './grikos/plan.js';

// Those of Skala stand to the left of the door, before the open lane to the port: nothing straight ahead of them.
// Speeds in m/s: `ride`, and `rush` with the throttle wide open. cc of the engine; paint; place before the rental: [x, y, angle of the front, 0 east]; `away`: of another rental than Skala's, asked by its name.
export const FOR_HIRE = {
  cream: {cc: 50, paint: 0xe4dcc4, ride: 10, rush: 12.5, at: [-1683.6, -35.4, 1.6]},
  blue: {cc: 125, paint: 0x2f5876, ride: 19, rush: 25, at: [-1685.0, -35.4, 1.6]},
  red: {cc: 125, paint: 0x7c211c, ride: 19, rush: 25, at: [-1686.4, -35.4, 1.6]},
  sand: {cc: 50, paint: 0xd9c49a, ride: 10, rush: 12.5, at: SCOOTERS[0], away: true},
  olive: {cc: 125, paint: 0x6d7648, ride: 19, rush: 25, at: SCOOTERS[1], away: true},
};
// The scooter of whoever never asked for one.
const OWN = {paint: 0x7fa9a4, ride: 25, rush: 36}, AWAY = 1e7, rows = {};
// The mark on the hired scooter, until it is mounted: nearness does not end it.
const MARK = {n: {fr: 'Votre scooter', en: 'Your scooter', el: 'Το σκούτερ σας'}, r: -1, done: walker => walker.scooter};
let me = null, floorAt = () => 0, mine = null, worn = OWN.paint;

const home = id => { const [x, y, a] = FOR_HIRE[id].at; Object.assign(rows[id], [x, y, floorAt(x, y) + .02, a]); };
function paint(color) { if (color === worn) return; worn = color; const m = scooter.children[0]; m.geometry.dispose(); m.geometry = cast(scooterParts(color)); }
// Sets the scooters out before the rental; `walker` holds the scooter left somewhere in `parked`.
export function buildRent(walker, floor) { me = walker; floorAt = floor; if (!stands.has('moped')) stands.set('moped', []); for (const id in FOR_HIRE) { rows[id] = [0, 0, 0, 0, FOR_HIRE[id].paint]; stands.get('moped').push(rows[id]); home(id); } }
// The scooter hired, or null.
export const hired = () => mine;
export const engine = () => FOR_HIRE[mine] ?? OWN;
// The walker's scooter becomes the one of that name; its copy leaves the row.
function wear(id) { if (mine) home(mine); mine = id; if (id) rows[id][0] = AWAY; paint(engine().paint); }
// Hires a scooter by its name, or the first other one of an engine ('50', '125'): it waits in its place, the former one goes back to the row.
export function rent(what) {
  const id = FOR_HIRE[what] ? what : Object.keys(FOR_HIRE).find(k => k !== mine && !FOR_HIRE[k].away && FOR_HIRE[k].cc === +what) ?? mine; if (!id) return;
  wear(id); const [x, y, a] = FOR_HIRE[id].at; me.parked = {x, y, z: floorAt(x, y), face: a - Math.PI / 2}; if (!pocket.has('keys')) pocket.add('keys'); guide(Object.assign(MARK, {x, y}));
}
export function giveBack() { if (!mine) return; if (guided() === MARK) guide(null); wear(null); me.parked = null; if (me.scooter) me.scooter = false; pocket.take('keys'); }
// Brings back the scooter of a saved game, wherever it was left.
export function restore(id) { if (FOR_HIRE[id]) wear(id); }
Object.assign(deeds, {rent, giveBack});
