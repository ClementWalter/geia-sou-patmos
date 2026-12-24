// The yard of Camel at Grikos: pale pavers, rough white walls, a slatted pergola, a clay jar, a pale gate, quads and the name by the lane. The office was not seen: it is a plain white room with a shut door.
import * as THREE from 'three';
import {box, tube, slabOf, LIME} from '../build.js';
import {write, buildSigns} from '../shops.js';
import {YARD, at} from './plan.js';

const PALE = 0xe9e5da, WOOD = 0xcdbfa4, CLAY = 0xb06a3c, BLACK = 0x17181a, near = {fine: true};
// Ground where nothing grows.
export const CLEAR = [at(-.6, -.6), at(YARD.W + .6, -.6), at(YARD.W + .6, YARD.D + 1), at(-.6, YARD.D + 1)];
// The paved yard, underfoot from the start: the vehicles for hire are set on it.
// Whether a tree [x, y] stands where its crown would hang over the yard.
export const overhung = ([x, y]) => { const c = Math.cos(YARD.a), s = Math.sin(YARD.a), u = (x - YARD.x) * c + (y - YARD.y) * s, d = (x - YARD.x) * s - (y - YARD.y) * c; return u > -2.5 && u < YARD.W + 2.5 && d > -1.5 && d < YARD.D + 1.5; };
export const FLOOR = {pts: [at(0, 0), at(YARD.W, 0), at(YARD.W, YARD.D), at(0, YARD.D)], z: YARD.z};
// The jar's profile from its foot to its lip: radius, height.
const JAR = [[0, 0], [.2, 0], [.36, .2], [.43, .5], [.38, .78], [.2, .98], [.17, 1.08], [.23, 1.14], [.16, 1.15]];

// A wall from u0 to u1 and d0 to d1, its foot under the paving, `high` above it.
function wall(k, u0, u1, d0, d1, high, low = -1.6) { k.add('limewash', box(u1 - u0, high - low, d1 - d0), LIME, (u0 + u1) / 2, (high + low) / 2, (d0 + d1) / 2); k.solid(u0, u1, d0, d1, low, high); }
function office(k) {
  wall(k, .3, 3.3, 5.7, 8.7, 2.7, 0); k.add('limewash', box(3.16, .14, 3.16), LIME, 1.8, 2.77, 7.2);
  k.add('wood_paint', box(1.02, 2.2, .06), 0x8fb9a4, 2.3, 1.1, 5.68); for (const s of [-1, 1]) k.add('limewash', box(.12, 2.32, .12), LIME, 2.3 + s * .57, 1.16, 5.66);
  k.add('wood_paint', box(.05, .05, .05), BLACK, 2.65, 1.05, 5.63, near);
}
function pergola(k) {
  for (const u of [3.7, 8.1]) for (const d of [3.6, 8.3]) { k.add('wood_paint', box(.11, 2.5, .11), PALE, u, 1.25, d); k.solid(u - .07, u + .07, d - .07, d + .07, 0, 2.5); }
  for (const d of [3.6, 8.3]) k.add('wood_paint', box(4.8, .13, .09), PALE, 5.9, 2.53, d);
  for (let u = 3.7; u <= 8.15; u += .34) k.add('wood_paint', box(.09, .05, 5.1), PALE, u, 2.62, 5.95);
}
// The gate of pale slats that shuts the east side.
function gate(k) {
  for (let d = 5.6; d < 7.5; d += .16) k.add('wood_paint', box(.05, 1.55 + .16 * Math.sin((d - 5.5) / 2 * Math.PI), .11), WOOD, YARD.W - .15, .86, d, near);
  for (const h of [.35, 1.35]) k.add('wood_paint', box(.07, .1, 2), WOOD, YARD.W - .2, h, 6.5); k.solid(YARD.W - .3, YARD.W, 5.5, 7.5, 0, 1.6);
}
// The small gate of pale slats in the back wall.
function wickets(k) {
  for (let u = 3.56; u < 4.5; u += .14) k.add('wood_paint', box(.09, 1.3 + .14 * Math.sin((u - 3.5) * Math.PI), .045), WOOD, u, .72, YARD.D - .12);
  for (const h of [.3, 1.1]) k.add('wood_paint', box(1, .09, .06), WOOD, 4, h, YARD.D - .09); k.solid(3.5, 4.5, YARD.D - .25, YARD.D, 0, 1.4);
}
// A four-wheeled bike left for hire, its nose to the lane.
function quad(k, u, d, paint) {
  const tyre = () => tube(.27, .27, .24, 14).rotateZ(Math.PI / 2);
  for (const s of [-1, 1]) for (const v of [-.55, .55]) { k.add('paint', tyre(), BLACK, u + s * .46, .27, d + v); k.add('chrome', tube(.12, .12, .25, 8).rotateZ(Math.PI / 2), 0xc4c8cc, u + s * .46, .27, d + v, near); k.add('gloss', box(.34, .07, .6), BLACK, u + s * .43, .6, d + v); }
  k.add('paint', box(.5, .2, 1.1), BLACK, u, .42, d); k.add('gloss', box(.56, .28, .5), paint, u, .68, d - .46); k.add('gloss', box(.46, .2, .62), paint, u, .65, d + .42); k.add('paint', box(.34, .13, .7), BLACK, u, .84, d + .16);
  k.add('chrome', box(.05, .34, .05), 0xc4c8cc, u, .94, d - .34, near); k.add('paint', box(.8, .05, .05), BLACK, u, 1.11, d - .34); k.add('glass', box(.22, .12, .03), 0xdfe5e8, u, .72, d - .72, near);
  for (const v of [-.86, .83]) k.add('chrome', box(.66, .05, .05), 0x9da2a5, u, .55, d + v, near);
  k.solid(u - .6, u + .6, d - .85, d + .85, 0, 1);
}
// The name on a board over two posts, read from the lane.
function sign(k) {
  for (const u of [9.2, 12.2]) { k.add('paint', tube(.035, .035, 3.1, 8), 0xc9ccd0, u, 1.55, .2); k.solid(u - .06, u + .06, .14, .26, 0, 3.1); }
  k.add('paint', box(3.4, 1, .06), 0xf4eedc, 10.7, 2.7, .2);
  k.sub(10.7, 0, .16, Math.PI, () => { write(k, 'CAMEL', '#c96a08', 0, 2.86, .01, .56); write(k, 'ΕΝΟΙΚΙΑΣΕΙΣ · RENTALS', '#1d2430', 0, 2.4, .01, .25); });
}

// The yard, its lettering into `scene`.
export function camel(k, scene) {
  k.at(0, 0, YARD.z, 0, () => k.add('paving', slabOf(FLOOR.pts, 2.4).rotateX(-Math.PI / 2), 0xf6e6cc, 0, -2.4));
  k.at(YARD.x, YARD.y, YARD.z, YARD.a, () => {
    wall(k, 0, .3, .2, YARD.D, 2.3); wall(k, YARD.W - .3, YARD.W, .2, 5.5, 2.3); wall(k, YARD.W - .3, YARD.W, 7.5, YARD.D, 2.3);
    // The tall wall behind the open car, with its small slatted gate; low beyond the office.
    wall(k, .3, 3.5, YARD.D - .25, YARD.D, .7); wall(k, 4.5, YARD.W - .3, YARD.D - .25, YARD.D, 2.7); wickets(k);
    office(k); pergola(k); gate(k); sign(k);
    k.add('terracotta', new THREE.LatheGeometry(JAR.map(p => new THREE.Vector2(...p)), 20), CLAY, 7.55, 0, 7.9); k.solid(7.15, 7.95, 7.5, 8.3, 0, 1.1);
    // A table before the office door, the clerk's keys on a board beside it.
    k.add('wood_paint', box(1.1, .06, .6), WOOD, 1.2, .76, 4.2); for (const u of [.72, 1.68]) for (const d of [3.96, 4.44]) k.add('wood_paint', box(.06, .74, .06), WOOD, u, .37, d, near); k.solid(.65, 1.75, 3.9, 4.5, 0, .8);
    quad(k, 11.4, 6.6, 0xc4461c);
  });
  buildSigns(scene);
}
