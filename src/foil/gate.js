// The wing foil of Petra, fetched only by who comes near its beach. The instructor is there from the start, with the others of src/people.js, and gives the wing meanwhile.
import {deeds, pocket} from '../actions.js';

const BEACH = [-88, -3040], REACH = 500;
let ride = null, asked = false;
deeds.takeWing = () => { if (!pocket.has('wing')) pocket.add('wing'); }; deeds.returnWing = () => pocket.take('wing');
/* To be called now and then: once `me` is near, builds the stand and its play with `tools` {scene, floor, say, settle}. */
export function visitFoil(me, tools) {
  if (asked || Math.hypot(me.x - BEACH[0], me.y - BEACH[1]) > REACH) return; asked = true;
  import('./ride.js').then(m => m.buildRide(me, tools)).then(r => { ride = r; }).catch(e => { console.warn('no wing foil', e.message); asked = false; });
}
// Each frame, whatever the way of moving.
export const foilFrame = dt => ride?.(dt);
export const foilHere = () => !!ride;
