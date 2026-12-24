// The west side of the small square down the main street: the ice cream café under its striped awning, the house with the
// bougainvillea, the taverna under its white pergola. Stood against houses of the map, which give the walls.
import * as THREE from 'three';
import {ground, hash} from '../world.js';
import {awning, wall, door, sash, railing, box, tube, ball, slabOf, gate, IRON, OCHRE, BROWN} from '../build.js';
import {buildTufts} from '../plants.js';
import {write} from '../shops.js';

// South end of the row of walls and its heading northwards, so that d points into the square.
export const ROW = {x: -1805.9, y: -59.9, a: 1.243};
const WHITE = 0xf1f0ea, SAGE = 0xbcd3bd, COPPER = 0x9a5a2b, STONE = 0xa8957a, BOARD = 0x1f4634, near = {fine: true};

const pot = (k, u, d, r, kind) => { k.add('terracotta', tube(.27, .19, .5, 14), 0xffffff, u, .25, d); k.solid(u - .25, u + .25, d - .25, d + .25, undefined, .6); const [x, y, z] = k.spot(u, .75, d); buildTufts([[x, y, z, r, kind]]); };

// Ice cream and coffee: stripes over the front, light tables, chairs in pale blue-green, the green board.
function gelato(k) {
  awning(k, 15.2, 3.05, 7, {deep: 1.9, tint: 0xe9e8e2, stripe: 0x8b949a});
  k.add('paint', box(.62, 1.5, .06), BOARD, 11.5, 1.5, .12);
  write(k, 'Stelios', '#f4f2ea', 11.5, 2, .17, .2); write(k, 'gelato', '#f4f2ea', 11.5, 1.65, .17, .16);
  pot(k, 19, 1, .55, 'olive'); pot(k, 11.3, 1.1, .5, 'olive');
}
// The climber between the two cafés: stems up the wall under heads of pink.
function climber(k) {
  k.bar('wood_paint', [9.6, 0, .1], [9.3, 3, .14], .05, 0x6b5440);
  for (let i = 0; i < 140; i++) { const h = 1.4 + 2.2 * hash(i, 1), u = 9.4 + (hash(i, 2) - .5) * (1 + h * .55); k.add('cloth', ball(.07 + .07 * hash(i, 3), 6, 4), i % 6 ? 0xc92f7a : 0x3f6b3a, u, h, .14 + .16 * hash(i, 4), near); }
}
// The taverna: a white pergola, its arched sign standing on the front beam, wooden tables under it.
function taverna(k) {
  const u0 = 1, u1 = 8, D = 3.2, H = 2.75;
  for (const u of [u0, (u0 + u1) / 2, u1]) { k.add('wood_paint', box(.14, H, .14), WHITE, u, H / 2, D); k.solid(u - .08, u + .08, D - .08, D + .08, undefined, H); }
  for (const d of [.1, D]) k.add('wood_paint', box(u1 - u0 + .3, .18, .14), WHITE, (u0 + u1) / 2, H + .09, d);
  for (let u = u0; u <= u1; u += .5) k.add('wood_paint', box(.07, .1, D + .3), WHITE, u, H + .22, D / 2);
  k.add('paint', slabOf(gate((u0 + u1) / 2, H + .2, 1.66, 1.68, 'round'), .06), COPPER, 0, 0, D - .05);
  k.add('paint', slabOf(gate((u0 + u1) / 2, H + .29, 1.48, 1.5, 'round'), .08), SAGE, 0, 0, D - .03);
  write(k, 'Agora', '#7a3f16', (u0 + u1) / 2, H + .8, D + .07, .42);
  k.add('paint', new THREE.ConeGeometry(.16, .14, 10), IRON, 4.5, 2.35, D, near);
}
// The wall at the back of the map's gallery, its doors and windows.
function back(k) {
  const doors = [4.5, 15.2].map(u => ({u, h: .02, w: 1.6, H: 2.5})), panes = [2.2, 6.8, 12.6, 17.6].map(u => ({u, h: .9, w: 1.1, H: 1.6}));
  wall(k, 19.2, -.6, 4.2, [...doors, ...panes]); doors.forEach(o => door(k, o, {paint: 0x3f6b5c, glazed: true})); panes.forEach(o => sash(k, o, {paint: 0x3f6b5c}));
  k.solid(0, 19.2, -.3, 0, undefined, 4.2);
}
// Above the gallery, whose upper front stands 2 m before the back wall: the recessed balcony and its brown rail over the ice cream
// café, bare stone with one arch over the taverna.
function upper(k) {
  k.add('paint', box(6.4, 2.35, .04), 0x77736b, 14, 5.45, .02);
  for (const u of [12.4, 15.6]) sash(k, {u, h: 4.3, w: 1.05, H: 2.1}, {stone: null, deep: -.07});
  k.add('plaster', box(6.8, .18, .55), WHITE, 14, 4.2, .26); railing(k, 10.7, 17.3, 4.29, .5, {tint: BROWN, step: .17});
  k.add('plaster', box(6.8, .14, .2), OCHRE, 14, 6.72, .06);
  const arch = gate(6.6, 4.3, 1.8, 2.2, 'round');
  k.add('sandstone', slabOf([[1, 4.3], ...arch, [8, 4.3], [8, 6.8], [6.6, 7.1], [5.2, 6.9], [2.4, 7.15], [1, 6.85]], .14), STONE, 0, 0, 0);
  k.add('paint', slabOf(arch, .03), 0x34302b, 0, 0, 0);
}
export function southSquare(k) {
  const {x, y, a} = ROW;
  k.at(x, y, ground(x + 3, y + 9) + .13, a, () => { back(k); k.sub(0, 0, 2, 0, () => upper(k)); taverna(k); climber(k); gelato(k); });
}
