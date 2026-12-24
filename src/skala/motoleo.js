// Moto Leo, the open yard on the road to Chora: a steel frame half covered with reed mats, a slanted row of scooters, a white quad,
// a low wall with flowers behind its rail, the narrow sign on its pole.
import * as THREE from 'three';
import {ground, hash} from '../world.js';
import {buildTufts} from '../plants.js';
import {box, tube, ball} from '../build.js';
import {park} from '../cars.js';
import {write} from '../shops.js';

// A quad, its front towards the road: fat tyres, rounded body and mudguards, a long seat, the handlebar.
function quad(k) {
  const round = (name, color, rx, ry, rz, u, h, d) => k.add(name, ball(1, 18, 12).scale(rx, ry, rz), color, u, h, d);
  for (const s of [-1, 1]) for (const t of [-.52, .52]) {
    k.add('cloth', new THREE.TorusGeometry(.19, .1, 10, 20), BLACK, s * .46, .29, t, {ry: Math.PI / 2});
    k.add('metal', tube(.11, .11, .14, 14), STEEL, s * .46, .29, t, {rz: Math.PI / 2});
    round('gloss', WHITE, .2, .06, .36, s * .44, .59, t);
  }
  k.add('metal', box(.5, .16, 1), BLACK, 0, .36, 0);
  round('gloss', WHITE, .3, .2, .62, 0, .56, .02); round('gloss', WHITE, .24, .17, .28, 0, .72, .28);
  round('cloth', BLACK, .17, .1, .42, 0, .77, -.24); for (const s of [-.11, .11]) round('glass', 0xf2e2bb, .055, .045, .035, s, .7, .62);
  // Racks at both ends and the bumper.
  for (const t of [-.72, .72]) { for (const h of [.5, .72]) k.bar('metal', [-.34, h, t], [.34, h, t], .018, BLACK); for (const s of [-.3, 0, .3]) k.bar('metal', [s, .5, t], [s, .72, t], .014, BLACK); k.bar('metal', [0, .5, t], [0, .42, t * .6], .02, BLACK); }
  k.bar('metal', [0, .8, .34], [0, 1.02, .28], .03, BLACK); k.bar('metal', [-.38, 1.04, .26], [.38, 1.04, .26], .022, BLACK);
  for (const s of [-1, 1]) k.bar('cloth', [s * .28, 1.04, .26], [s * .42, 1.04, .26], .035, BLACK);
  k.solid(-.6, .6, -.8, .8, 0, 1);
}

// Middle of the front, on the road; the yard looks east and runs back to the west.
export const YARD = {x: -1683.4, y: -171.6, wide: 10, deep: 2.8};
const STEEL = 0xd5d7d4, REEDS = [0xc4a862, 0xa98d4c, 0x8d7440], CONCRETE = 0xd9d6cc, WHITE = 0xf0eee6, NAVY = 0x2c3390, YELLOW = 0xf0b02a, BLACK = 0x17191b;
const SCOOTERS = [0x2f4f8f, 0x2f4f8f, 0xf2f0ea, 0xc9ccce, 0x7a6a58], EAST = Math.PI / 2, near = {fine: true};

// A mat of reed seen against the sky: canes of uneven shade and length, a few missing, light between them.
function mat(k, from, to, deep) {
  for (let i = 0, u = from; u < to; i++, u += .052) {
    const shade = hash(i, 3, 61); if (shade < .06) continue;
    k.add('wood_paint', box(.028 + .012 * hash(i, 5, 61), .022, deep - .25 - .35 * hash(i, 7, 61)), REEDS[Math.floor(shade * 9973) % 3], u, 2.885 + .02 * hash(i, 9, 61), -deep / 2 + .12 * (hash(i, 11, 61) - .5));
  }
}

// The sign, a narrow blade across the pavement read from both ways along the road: the disc, the name, then one letter under another.
function blade(k, u, d) {
  k.add('metal', tube(.055, .07, 4.5, 10), 0x8f9496, u, 2.25, d - .42); k.solid(u - .08, u + .08, d - .5, d - .34, 0, 4.5);
  for (const h of [1.9, 4]) k.bar('metal', [u, h, d - .42], [u, h, d], .02, STEEL);
  for (const turn of [Math.PI / 2, -Math.PI / 2]) k.sub(u, 0, d, turn, () => {
    k.add('gloss', box(.56, 2.84, .04), NAVY, 0, 2.72, .022);
    k.add('gloss', tube(.32, .32, .02, 24), YELLOW, 0, 4.44, .032, {rx: Math.PI / 2}); for (const s of [-.11, .11]) k.add('gloss', ball(.075, 8, 6), NAVY, s, 4.38, .04); k.add('gloss', box(.28, .1, .02), NAVY, 0, 4.5, .045); k.add('gloss', box(.07, .2, .02), NAVY, .11, 4.56, .045);
    // Each word twice, a hair apart: heavier strokes.
    const put = (text, ink, h, high) => { for (const s of [-.006, .006]) write(k, text, ink, s, h, .056, high); };
    put('Moto', '#f4f3ee', 3.95, .34); put('Leo', '#f4f3ee', 3.69, .38);
    [...'RENT A MOTO'].forEach((letter, i) => letter !== ' ' && put(letter, '#ffc21c', 3.4 - .183 * i, .34));
  });
}

export function motoLeo(k) {
  const {x, y, wide, deep} = YARD, z = ground(x, y), W = wide / 2;
  // The slab covers the highest ground of the yard.
  const top = Math.max(...[-W, -W / 2, 0, W / 2, W].flatMap(u => [0, -deep / 2, -deep].map(d => ground(x + d, y + u)))) - z + .04;
  // u runs north along the front, d out towards the road.
  k.at(x, y, z, EAST, () => {
    k.add('plaster', box(wide, .5, deep), CONCRETE, 0, top - .25, -deep / 2);
    for (const u of [-W + .1, 0, W - 1.4]) for (const d of [-.2, -deep + .2]) { k.add('metal', tube(.05, .05, 2.8, 8), STEEL, u, 1.4, d); k.solid(u - .07, u + .07, d - .07, d + .07, 0, 2.8); }
    for (const d of [-.2, -deep + .2]) k.add('metal', box(wide - 1.4, .07, .07), STEEL, -.7, 2.8, d);
    for (let u = -W + .1; u <= W - 1.4; u += 1.2) k.add('metal', box(.05, .05, deep - .4), STEEL, u, 2.84, -deep / 2);
    // Mats over one half.
    mat(k, -W + .15, 0, deep);
    k.add('plaster', box(wide, .7, .25), CONCRETE, 0, .35, -deep); k.solid(-W, W, -deep - .13, -deep + .13, 0, 1.4);
    for (let u = -W + .1; u < W; u += .25) k.add('paint', box(.03, .55, .03), WHITE, u, .98, -deep, near); k.add('paint', box(wide, .05, .05), WHITE, 0, 1.27, -deep);
    // The white quad beside the pole.
    k.sub(W - 2, top, -1.3, 0, () => quad(k));
    blade(k, W - .3, -.1);
  });
  // Shrubs and a climber in flower behind the rail.
  buildTufts(Array.from({length: 13}, (_, i) => [x - deep - .3, y - W + .5 + .74 * i, z + .5 + .2 * hash(i, 1, 62), .42 + .2 * hash(i, 2, 62), ['bougainvillea', 'oleander', 'mastic'][i % 3]]));
  // Backs to the wall, noses to the road, each at the same slant.
  SCOOTERS.forEach((paint, i) => park('moped', x - 1.5, y - 4 + 1.15 * i, z + top, -.5, paint));
}
