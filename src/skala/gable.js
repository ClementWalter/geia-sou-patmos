// The gabled house at the north end of the square of Skala: two white storeys, a brown wooden balcony round its harbour end.
import {wall, sash, door, box, slabOf, rect, LIME} from '../build.js';
import {addSolid} from '../world.js';
import {lights} from '../parts.js';
import {write} from '../shops.js';

const GREY = 0x8f8778, PALE = 0x9db2a4, WOOD = 0x6e4428, BROWN = 0x4a2a1c, near = {fine: true};
// Width, depth, height of the eaves and rise of the gable.
export const GABLE = {L: 8.2, D: 9, H: 6.4, rise: 1.9};

// Boards of a wooden balcony from u0 to u1, its rail of turned posts and its brackets.
function balcony(k, u0, u1, h, deep) {
  const w = u1 - u0, u = (u0 + u1) / 2;
  k.add('wood_paint', box(w, .14, deep), WOOD, u, h - .07, deep / 2);
  k.add('wood_paint', box(w, .09, .09), WOOD, u, h + 1, deep - .06);
  for (let x = u0 + .08; x < u1; x += .16) k.add('wood_paint', box(.05, .96, .05), WOOD, x, h + .5, deep - .06, near);
  for (let x = u0 + .3; x < u1; x += 1.5) k.add('wood_paint', box(.12, .12, deep * .85), WOOD, x, h - .2, deep * .42);
}

// Its front from p0 along the heading a, as `rect` lays it about (x, y).
export function gableHouse(k, x, y, a, base) {
  const {L, D, H, rise} = GABLE, P = rect(x, y, L, D, a), [p0] = P;
  k.at(p0[0], p0[1], base, a, () => {
    const lower = [{u: 1.4, h: 1, w: 1.15, H: 1.45}, {u: 3.9, h: .02, w: 1.5, H: 2.6}, {u: 6.5, h: .02, w: 1.1, H: 2.5}];
    const upper = [{u: 1.4, h: 3.55, w: .95, H: 2.2}, {u: 4.1, h: 3.55, w: .95, H: 2.2}, {u: 6.8, h: 3.55, w: .95, H: 2.2}];
    const attic = {u: L / 2, h: H + .45, w: .6, H: .7};
    wall(k, L, -.6, H, [...lower, ...upper]);
    k.sub(0, 0, 0, 0, () => k.add('plaster', slabOf([[0, H], [L, H], [L / 2, H + rise]], .28), LIME, 0, 0, -.28));
    sash(k, lower[0], {paint: BROWN, stone: GREY}); door(k, lower[1], {paint: PALE, stone: GREY}); door(k, lower[2], {paint: PALE, stone: GREY});
    upper.forEach(o => sash(k, o, {paint: BROWN, stone: GREY}));
    k.add('glass', box(attic.w, attic.H, .03), 0x141a1e, attic.u, attic.h + attic.H / 2, .02); k.add('paint', box(.05, attic.H, .05), BROWN, attic.u, attic.h + attic.H / 2, .04, near);
    // Mouldings along the eaves and the two slopes of the gable.
    k.add('plaster', box(L + .3, .14, .3), LIME, L / 2, H, .1);
    const run = Math.hypot(L / 2, rise), tilt = Math.atan2(rise, L / 2);
    for (const s of [-1, 1]) k.add('plaster', box(run + .2, .13, .26), LIME, L / 2 + s * L / 4, H + rise / 2 + .06, .06, {rz: -s * tilt});
    balcony(k, 0, L + 1, 3.45, 1);
    // The harbour end of the balcony, round the corner.
    k.sub(L, 0, 0, Math.PI / 2, () => {
      const side = [{u: 2, h: 3.55, w: .95, H: 2.2}, {u: 5, h: 3.55, w: .95, H: 2.2}, {u: 2.2, h: .02, w: 1.5, H: 2.6}];
      wall(k, D, -.6, H, side); side.forEach(o => o.h < .1 ? door(k, o, {paint: PALE, stone: GREY}) : sash(k, o, {paint: BROWN, stone: GREY}));
      balcony(k, 0, 6.5, 3.45, 1);
    });
    k.sub(L, 0, -D, Math.PI, () => wall(k, L, -.6, H));
    k.sub(0, 0, -D, -Math.PI / 2, () => wall(k, D, -.6, H));
    // Roof behind the gable, its board over the door.
    k.add('plaster', slabOf([[0, H], [L, H], [L / 2, H + rise - .15]], D - .56), 0xeceeef, 0, 0, -D + .28);
    k.add('wood_paint', box(1.5, .46, .05), BROWN, 3.9, 2.98, .05); k.add('paint', box(1.36, .34, .02), 0xf0e6cf, 3.9, 2.98, .09);
    write(k, 'Σκάλα', '#3a2418', 3.9, 2.98, .11, .26);
    lights.push(k.spot(3.9, 2.8, .6));
  });
  addSolid(P, base + H);
}
