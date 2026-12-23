// Psili Ammos: the low limed taverna behind the tamarisks, its awning, the store at the end of the path, the well.
import {onRoad} from '../roads.js';
import {ground, world, inPoly, addSolid, hash, shore} from '../world.js';
import {CELL, clump} from '../shrubs.js';
import {Heap, cushions, house, rect, outcrop, rubble, skirt, strew} from './shape.js';

const BLUE = 0x1f6fbe, PALE = 0x6fa6cf, WHITE = 0xfaf8f1;
const A = -.75, HALL = rect(-1450.4, -4855, 11, 9.4, A), ROOMS = rect(-1453, -4840.6, 12.8, 5.2, A), LINK = rect(-1452.6, -4847.4, 5, 5.4, A), HUT = rect(-1407, -4825, 4.2, 3.2, -.35);
export const claims = b => Math.hypot(b.x + 1450, b.y + 4859) < 14;
// Bare sand from the shore up to the store, where the path comes in.
const SAND = [[-1500, -4838], [-1478, -4826], [-1450, -4812], [-1430, -4802], [-1402, -4801], [-1376, -4800], [-1377, -4812], [-1395, -4822], [-1410, -4834], [-1416, -4850], [-1426, -4864], [-1440, -4880], [-1452, -4900], [-1462, -4925], [-1500, -4925]];
export const clear = [SAND, rect(-1451, -4851, 32, 30, A), rect(-1407, -4825, 7, 6, -.35), rect(-1421, -4819.5, 6, 6)];
// Level porches along the two fronts, their floors at the foot of the doors.
const PORCHES = [[-1443.6, -4848.2, 11.6], [-1449.4, -4836.8, 13]].map(([x, y, w]) => rect(x, y, w, 2.6, A));
const feet = P => P.map(p => ground(...p));
const level = P => (feet(P)[0] + feet(P)[1] + feet(P)[2] + feet(P)[3]) / 4 + .12;
export function top(x, y) { if (Math.hypot(x + 1447, y + 4842) > 22) return null; const P = PORCHES.find(P => inPoly(x, y, P)); return P ? level(P) : null; }
// Broken pale rock over both slopes, in ledges that run along the hill: [x, y, z, size].
export function scree() {
  const out = [];
  for (let i = 0; i < 46; i++) for (let j = 0; j < 58; j++) {
    const x = -1590 + 6 * (i + hash(i, j, 41)), y = -5060 + 6 * (j + hash(i, j, 42)), z = ground(x, y), gx = (ground(x + 4, y) - ground(x - 4, y)) / 8, gy = (ground(x, y + 4) - ground(x, y - 4)) / 8, g = Math.hypot(gx, gy);
    const band = .5 + .5 * Math.sin(z * .55 + 1.6 * Math.sin(x * .045) + 1.3 * Math.sin(y * .06)); if (z < 2.5 || g < .13 || shore(x, y) < 5 || inPoly(x, y, SAND) || hash(i, j, 43) > .2 + .75 * band) continue;
    const n = 3 + Math.floor(5 * hash(i, j, 44)), along = [-gy / g, gx / g], big = .32 + 1.15 * hash(i, j, 45) ** 3;
    for (let k = 0; k < n; k++) { const t = (k - n / 2) * big * 1.1 + .6 * hash(i, j, k, 46), u = 1.6 * (hash(i + 50 * k, j, 47) - .5), p = [x + along[0] * t + gx / g * u, y + along[1] * t + gy / g * u], r = big * (.4 + .6 * hash(i, j + 60 * k, 48)); if (!inPoly(...p, SAND) && Math.hypot(p[0] + 1407, p[1] + 4825) > 4) out.push([...p, ground(...p) - .1 * r, r]); }
  }
  return out;
}
/* Cushions of the low plants on both slopes, where the plants near the eye stand: [x, y, z, size, tone, direction along the slope].
   Neighbours share their tone and their growth, so that they join in patches; thorn is golden, dried to straw or still green. */
export function thorn() {
  const out = [];
  for (let i = Math.floor(-1590 / CELL); i < -1315 / CELL; i++) for (let j = Math.floor(-5060 / CELL); j < -4710 / CELL; j++) for (const [kind, x, y, r] of clump(i, j)) {
    if (r < .3 || !DRIED[kind] || inPoly(x, y, SAND) || shore(x, y) < 12 || Math.hypot(x + 1407, y + 4825) < 4 || onRoad(x, y, .8)) continue; const z = ground(x, y); if (z < 4) continue;
    const patch = .5 + .5 * Math.sin(x * .21 + 2 * Math.sin(y * .13)) * Math.sin(y * .24 + 1.7 * Math.sin(x * .11)), t = .6 * patch + .4 * hash(i, j, r), size = r * (.75 + 1.05 * hash(i, j, 88) * patch + .3 * hash(j, i, r));
    out.push([x, y, z, Math.min(1.5, size), DRIED[kind](t), Math.atan2(ground(x + 2, y) - ground(x - 2, y), ground(x, y - 2) - ground(x, y + 2))]);
  }
  return out;
}
const TONES = {gold: [1.27, .83, .17], straw: [.92, .79, .54], olive: [.62, .58, .28]};
const DRIED = {thorn: t => t > .5 ? 'gold' : t > .3 ? 'straw' : 'olive', burnet: () => 'straw', thyme: t => t > .7 ? 'straw' : 'olive'};
// Floor of the tables under the awning.
const slab = at => Math.max(...feet(rect(...at([-1450.4, -4855], .3, -8.3), 11, 7, A))) + .06;
// The drawn relief can pass under its nominal height on a slope: walls go down this much further.
const DEEP = 2.5;
export function build(scene) {
  const h = new Heap('psili'), low = P => Math.min(...feet(P)) - DEEP;
  const f = level(PORCHES[0]) + .04, g = level(PORCHES[1]) + .04, u = [Math.cos(A), Math.sin(A)], v = [-u[1], u[0]], at = ([x, y], i, j) => [x + u[0] * i + v[0] * j, y + u[1] * i + v[1] * j];
  const win = (t, z, w = .9, hh = 1, more) => ({t, w, z: z + 1.05, h: hh, leaf: 'window', tint: BLUE, sill: true, ...more}), door = (t, z, w = .92, tint = BLUE) => ({t, w, z, h: 2.05, leaf: 'door', tint});
  // Side 2 looks inland, side 0 to the sea.
  house(h, {pts: HALL, foot: low(HALL), roof: f + 2.95, holes: {2: [door(1.6, f), win(4.2, f, 1, .95), win(6.4, f, .7, .7), win(9, f, 1, .95)], 1: [win(2.5, f), win(6.5, f)], 0: [{t: 3, w: 1.6, z: f, h: 2.1, leaf: 'dark'}, win(6.4, f, 1.5, 1), win(9.2, f, 1, 1)], 3: [win(4.6, f, .7, .7)]}});
  house(h, {pts: ROOMS, foot: low(ROOMS), roof: g + 2.6, holes: {2: [door(2, g), door(4.6, g), win(6.7, g, .6, .6), door(8.8, g), win(11, g, .7, .7)], 3: [win(2.6, g, .8, .8)], 0: [door(3, g), win(7, g), door(10, g)]}});
  house(h, {pts: LINK, foot: low(LINK), roof: Math.max(f, g) + 2.35, par: .18, holes: {}});
  for (const P of [HALL, ROOMS, LINK]) addSolid(P, f + 3.2);
  for (const P of PORCHES) h.block('concrete', P, low(P), level(P), 0xe3dccc);
  for (const P of PORCHES) skirt(h, P, level(P) - .02); skirt(h, rect(...at([-1450.4, -4855], .3, -8.3), 11, 7, A), slab(at) - .02);
  // Awning on blue posts over the tables, on the side of the trees.
  const shade = rect(...at([-1450.4, -4855], .3, -8.3), 11, 7, A), t = slab(at); h.block('concrete', shade, t - DEEP, t, 0xcfc3ac);
  const P = (i, j) => [shade[0][0] + (shade[1][0] - shade[0][0]) * i + (shade[3][0] - shade[0][0]) * j, shade[0][1] + (shade[1][1] - shade[0][1]) * i + (shade[3][1] - shade[0][1]) * j];
  for (const j of [.03, .5]) for (let i = 0; i < 5; i++) { const [x, y] = P(.03 + .235 * i, j); h.block('wood_paint', rect(x, y, .1, .1, A), t, t + 2.45, 0x2c6ea6); addSolid(rect(x, y, .14, .14, A), t + 2.4); }
  for (const j of [.03, .5, .97]) { const [x, y] = P(.5, j); h.block('wood_paint', rect(x, y, 11, .09, A), t + 2.45, t + 2.57, 0x2c6ea6, true); }
  for (let i = 0; i <= 14; i++) { const [x, y] = P(i / 14, .5); h.block('wood', rect(x, y, .07, 7.3, A), t + 2.57, t + 2.65, 0xb9a68a, true); }
  h.block('dry_grass', rect(...P(.5, .5), 11.4, 7.4, A), t + 2.65, t + 2.73, 0xc9b182, true);
  // A lean-to of blue sheet at the end by the trees, and the blue edge of the roof of the rooms.
  const lean = (i, j) => at([-1450.4, -4855], i, j), e = f + 2.62, [q0, q1, q2, q3] = [lean(5.3, -8), lean(8.9, -8), lean(8.9, 3.4), lean(5.3, 3.4)];
  h.face('metal', [[...q0, e], [...q1, e - .3], [...q2, e - .3], [...q3, e]], 0x9fb9c9); h.face('metal', [[...q3, e - .03], [...q2, e - .33], [...q1, e - .33], [...q0, e - .03]], 0x7f98a8);
  h.block('wood_paint', rect(...lean(8.9, -2.3), .07, 11.4, A), e - .4, e - .26, 0x3b8fd0, true); h.block('wood_paint', rect(...lean(7.1, 3.4), 3.6, .07, A), e - .34, e - .1, 0x3b8fd0, true);
  for (const j of [-7.8, -4.1, -.4, 3.3]) { const c = lean(8.8, j); h.block('wood_paint', rect(...c, .1, .1, A), ground(...c) - 1, e - .3, 0xc98a4a); addSolid(rect(...c, .16, .16, A), e - .3); }
  h.block('wood_paint', rect(...at([-1453, -4840.6], 0, 2.68), 12.8, .06, A), g + 2.62, g + 2.72, 0x3f9fc4, true);
  // Tables and rush chairs under it.
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const [x, y] = P(.14 + .24 * i, .27 + .45 * j), a = A + .2 * (hash(i, j, 4) - .5); table(h, x, y, t, a);
  }
  // The store where the path comes down.
  const k = Math.max(...feet(HUT)) + .05; house(h, {pts: HUT, foot: low(HUT), roof: k + 2.25, par: .22, cover: 0xd9c6a4, holes: {1: [{t: 1.6, w: 1.5, z: k, h: 1.95, leaf: 'double', tint: PALE}], 2: [win(2.4, k, .55, .5, {tint: PALE})]}}); h.block('ashlar', rect(-1406.3, -4824.4, .34, .34, -.35), k + 2.2, k + 2.75, 0xb79a80); addSolid(HUT, k + 2.4);
  // The well: a limed trough round a bush, its tap and a blue basin.
  const [wx, wy] = [-1421, -4819.5], w = ground(wx, wy); h.block('concrete', rect(wx, wy, 3.6, 2.6, .5), w - .5, w + .16, 0xd6cbb8); house(h, {pts: rect(wx - .2, wy + .1, 1.7, 1.5, .5), foot: w, roof: w + .75, par: .12, cover: 0x6b5438}); h.block('wood_paint', rect(wx + 1.1, wy - .5, .7, 1, .5), w + .16, w + .55, 0x2a78c2); h.rod('metal', [wx + .62, wy - .3, w + .1], [wx + .62, wy - .3, w + 1.25], .025, 0xbfc4c6); addSolid(rect(wx, wy, 2.4, 1.8, .5), w + .9);
  (world.planted ||= []).push([wx - .2, wy + .1, 1.3, 0, 0, 0, 'oleander']);
  // Heap of old bricks beside the trees.
  for (let i = 0; i < 26; i++) { const x = -1438 + 1.6 * (hash(i, 1) - .5), y = -4863 + 1.6 * (hash(i, 2) - .5); h.block('terracotta', rect(x, y, .28, .14, 6 * hash(i, 3)), ground(x, y) - .1, ground(x, y) + .1 + .25 * hash(i, 4), 0xc98f7c); }
  h.build(scene); cushions(scene, 'psili thorn', thorn(), TONES);
  rubble(scene, 'psili', scree(), {split: 60, mid: 45, gone: 900, cast: true, tone: [.72, .67, .6]});
  outcrop(scene, 'psili', [...strew(-1398, -4838, 9, 12, 2.6, 1), ...strew(-1412, -4866, 10, 16, 3, 2), ...strew(-1376, -4853, 14, 14, 2.8, 3), ...strew(-1424, -4893, 12, 14, 2.6, 4), ...strew(-1432, -4786, 12, 12, 1.9, 5), ...strew(-1462, -4792, 15, 18, 2.4, 6), ...strew(-1486, -4822, 11, 16, 2.4, 7), ...strew(-1410, -4768, 12, 12, 2, 8), ...strew(-1450, -4752, 14, 12, 2.6, 9), ...strew(-1360, -4800, 6, 8, 1, 10), ...strew(-1352, -4776, 8, 10, 1.2, 11)]);
}
// A square table and four chairs.
export function table(h, x, y, z, a, tint = 0x2f78b8) {
  h.block('wood_paint', rect(x, y, .85, .85, a), z + .71, z + .75, 0xf2efe6, true); for (const p of rect(x, y, .7, .7, a)) h.block('wood_paint', rect(...p, .05, .05, a), z, z + .71, tint);
  for (let k = 0; k < 4; k++) { const b = a + k * Math.PI / 2, d = .78, c = [x + d * Math.cos(b), y + d * Math.sin(b)], back = [c[0] + .19 * Math.cos(b), c[1] + .19 * Math.sin(b)]; h.block('dry_grass', rect(...c, .4, .4, b), z + .43, z + .47, 0xe0c48a, true); for (const p of rect(...c, .36, .36, b)) h.block('wood_paint', rect(...p, .035, .035, b), z, z + .43, tint); for (const q of [.55, .72, .88]) h.block('wood_paint', rect(...back, .025, .38, b), z + q, z + q + .06, tint, true); for (const s of [-.18, .18]) h.block('wood_paint', rect(back[0] - s * Math.sin(b), back[1] + s * Math.cos(b), .035, .035, b), z + .43, z + .96, tint); }
}
