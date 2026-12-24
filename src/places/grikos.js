// Grikos and the shore of Petra: the white hotel with blue windows, the two tavernas on the sand, quays, stone garden wall, tamarisks.
import {diogenis} from '../grikos/diogenis.js';
import {buildSigns} from '../shops.js';
import * as THREE from 'three';
import {world, ground, addSolid, blocked, onRoad, inPoly, hash, shore, ramp, segDist, WATER} from '../world.js';
import {Kit, cut, area, wall, sash, door, railing, balcony, house, roofTop, rect, box, tube, slabOf, LIME, IRON} from '../build.js';
import {Kit as Shore, walk, snap, seaward, within, table, parasol, lounger, rect as spread} from '../beach.js';
import {lights} from '../parts.js';
import {buildTufts, buildFlowers} from '../plants.js';
import {moor, berth} from '../boats.js';
import {crust} from '../litter.js';
import {fading, band} from '../fade.js';
import {staged} from '../stage.js';
import {PETRA_CLEAR, dressPetra} from '../grikos/petra.js';
import {camel, overhung, CLEAR as CAMEL, FLOOR} from '../grikos/camel.js';

const BLUE = 0x1f6fc4, LILAC = 0x7f86c8, WOOD = 0x4a2f1e, PINK = 0xd2476a, NAVY = 0x2450a8, VIOLET = 0x6d4a9c, STONE = 0xf0dcb8, near = {fine: true};
// Footprints of the map modelled here, each known by its first corner.
const FIRST = new Set(['-28.7_-2144.2', '-37.4_-2144.9', '-23.7_-2139.4', '-1.3_-2149.2', '29.6_-2162.3', '11.6_-2168.6', '-67.6_-2176.4', '-88.3_-2160', '-69.5_-2154.7', '-171.6_-2165.6']);
const first = b => FIRST.has(b.p[0] + '_' + b.p[1]);
// Houses around the bay, from the foot of the hill to the far quay.
const around = b => !b.church && b.x > -130 && b.x < 330 && b.y > -2330 && b.y < -1950;
export const claims = b => first(b) || around(b);

// Outlines, counter-clockwise, the front that looks to the sea first.
export const PLANS = {
  taverna: [[-83, -2181], [-72, -2178], [-76, -2164], [-70, -2156], [-84.5, -2159.5]],
  hotel: [[-66.4, -2180.2], [-56.8, -2177.2], [-60.3, -2165.8], [-70.8, -2168.8]],
  wing: [[-58.9, -2173.3], [-43.1, -2169.7], [-46.9, -2154.9], [-62.4, -2158.9]],
  corner: [[-34.7, -2174.8], [-24.9, -2175.8], [-28.5, -2147.4], [-38.3, -2148.4]],
  aktis: [[-143.9, -2207.4], [-89.4, -2173.4], [-101.9, -2157.4], [-93.9, -2150.4], [-95.9, -2136.4], [-117.9, -2146.4], [-142.9, -2163.4], [-169.5, -2169]],
};
export const QUAYS = [[[-43, -2178.5], [-40, -2186], [-35, -2191], [-27, -2192.5], [-21, -2192], [-21, -2178]], /* With the spur the Laertis lies stern to, over deep water. */ [[-15, -2181], [-11, -2197.5], [3, -2198], [3, -2202.5], [13, -2202.5], [13, -2198.3], [19, -2198.5], [22, -2182]]];
const DECK = 1.12;
// Two steps from the sand up to the western end of the quay: [outline, height], the lower one first.
export const TREADS = [[.9, .58], [.45, .85]].map(([d, z]) => [[[-42.8 - .93 * d, -2179.1 - .37 * d], [-41.8 - .93 * d, -2181.6 - .37 * d], [-41.7, -2181.6], [-42.7, -2179.1]], z]);
// Low mole before the tavernas: the walk out from the sand, and its head.
const strip = ([x, y], [X, Y], w) => spread(x, y, Math.atan2(Y - y, X - x), 0, Math.hypot(X - x, Y - y), -w / 2, w / 2);
export const MOLE = [strip([-83.3, -2194.2], [-74.5, -2211.2], 2.2), strip([-79.6, -2216.4], [-69.5, -2210.8], 2.8)], LOW_DECK = .75;
// Beach line from the first houses to the end of the tamarisks, west of the jetty.
const STRAND = [[-92, -2192], [-110, -2199], [-130, -2210], [-150, -2222], [-170, -2240], [-190, -2262], [-205, -2288], [-216, -2315]];
const terrace = spread(-83, -2181, .265, 0, 11.4, 0, 4.2), pergolaAt = spread(-35.3, -2175.2, -.1, 0, 10.6, 0, 3.4);
export const clear = [...Object.values(PLANS), ...QUAYS, terrace, pergolaAt, CAMEL, [[-92, -2197], [-40, -2186], [-40, -2170], [-90, -2178]], ...PETRA_CLEAR];
const floors = [FLOOR], WET = 0x8a826c;
// Height of a quay or terrace over a point, or null.
export function top(x, y) { let m = null; for (let k = 0; k < floors.length; k++) { const f = floors[k]; if ((m === null || f.z > m) && inPoly(x, y, f.pts)) m = f.z; } return m; }

const heading = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]), length = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
// Row of n openings along a front, `more` over the shared sizes.
const row = (L, n, h, more, from = 0) => Array.from({length: n}, (_, i) => ({u: from + (i + .5) * (L - from) / n, h, w: 1.25, H: 2.2, french: true, ...more}));
/* White block with a flat roof on an outline; `fronts` lists, side by side, its openings {u, h, w, H}:
   french for a glazed door, balcony for its width, shutters for the colour of folded leaves. */
function block(k, P, base, H, fronts, {paint = BLUE, seed = 1, cap = LIME} = {}) {
  const low = Math.min(...P.map(p => ground(...p))) - base - .7;
  P.forEach((p, i) => { const q = P[(i + 1) % P.length], L = length(p, q), holes = fronts[i] || []; k.at(...p, base, heading(p, q), () => {
    wall(k, L, low, H + .5, holes); k.add('limewash', box(L + .03, .1, .42), cap, L / 2, H + .53, -.195);
    for (const o of holes) {
      if (!o.french) { sash(k, o, {paint, stone: null, shutters: o.shutters || 0}); k.add('limewash', box(o.w + .24, .07, .3), LIME, o.u, o.h - .03, .03); continue; }
      // Glazed door in its painted frame, the leaves folded on the wall.
      door(k, o, {paint, stone: null, glazed: true}); if (o.arch) continue; k.add('wood_paint', box(o.w + .26, .13, .07), paint, o.u, o.h + o.H + .06, .03); for (const s of [-1, 1]) { k.add('wood_paint', box(.13, o.H, .07), paint, o.u + s * (o.w / 2 + .06), o.h + o.H / 2, .03); if (o.leaves) k.add('wood_paint', box(.5, o.H - .1, .05), paint, o.u + s * (o.w / 2 + .4), o.h + o.H / 2, .05); }
      if (o.balcony) { k.add('limewash', box(o.balcony, .14, 1.05), LIME, o.u, o.h - .09, .52); railing(k, o.u - o.balcony / 2, o.u + o.balcony / 2, o.h, 1, {tint: IRON}); for (const s of [-1, 1]) k.sub(o.u + s * o.balcony / 2, o.h, 0, -Math.PI / 2, r => railing(r, 0, 1, 0, 0, {tint: IRON})); }
    }
  }); });
  // The slab ends inside the walls, clear of their outer face.
  const mx = P.reduce((t, p) => t + p[0], 0) / P.length, my = P.reduce((t, p) => t + p[1], 0) / P.length, inner = P.map(([x, y]) => { const d = Math.hypot(x - mx, y - my), f = 1 - .2 / d; return [mx + (x - mx) * f, my + (y - my) * f]; });
  k.at(0, 0, base, 0, () => k.add('concrete', slabOf(inner, .2).rotateX(-Math.PI / 2), 0xe6e2d8, 0, H - .15)); addSolid(P, base + H + .5);
  const L = length(P[0], P[1]); k.at(...P[0], base, heading(P[0], P[1]), () => roofTop(k, L, 8, H + .05, seed));
}
// Level floor with its skirt, standing on the sand.
/* A deck over `P` at height z, its walls sunk below the lowest ground along the outline, dark and wet where they meet the sea. */
function stage(k, P, z, name, tint) {
  const C = area(P) < 0 ? [...P].reverse() : P; let low = z;
  C.forEach((p, i) => { const q = C[(i + 1) % C.length], n = Math.ceil(length(p, q) / .5); for (let j = 0; j < n; j++) low = Math.min(low, ground(p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n)); });
  const base = low - .5;
  k.at(0, 0, z, 0, () => k.add(name, slabOf(P, z - base).rotateX(-Math.PI / 2), tint, 0, base - z));
  if (low < WATER) C.forEach((p, i) => { const q = C[(i + 1) % C.length], L = length(p, q); k.at(...p, WATER, heading(p, q), () => k.add(name, new THREE.PlaneGeometry(L, .34), WET, L / 2, .02, .012)); });
  floors.push({pts: P, z, base});
}
// Foot of the walls under the deck whose outline holds the point `p`.
export const footing = p => floors.find(f => f.pts.includes(p))?.base;

function hotel(k) {
  const z = ground(-60, -2174) + .6;
  // Sea fronts: French windows on two floors, black balconies above.
  const rooms = (L, n) => [...row(L, n, .02, {}), ...row(L, n, 3.95, {balcony: 2.3})], side = (L, n) => [...row(L, n, 1.1, {french: false, w: .85, H: 1.2}), ...row(L, n, 4.95, {french: false, w: .85, H: 1.2})];
  block(k, PLANS.hotel, z, 7.7, [rooms(10, 3), side(11, 2), [], side(12, 3).map(o => ({...o, shutters: BLUE}))], {seed: 3}); block(k, PLANS.wing, z, 7.2, [rooms(16.2, 4), side(15, 3), side(15, 4), side(14, 3)], {seed: 5});
  // Light white frame before the ground floor.
  for (const [P, n] of [[PLANS.hotel, 3], [PLANS.wing, 5]]) { const L = length(P[0], P[1]); k.at(...P[0], z, heading(P[0], P[1]), () => { for (let i = 0; i <= n; i++) k.add('paint', box(.09, 2.75, .09), 0xf4f4f0, .1 + i * (L - .2) / n, 1.37, 2.1); k.add('paint', box(L, .1, .08), 0xf4f4f0, L / 2, 2.78, 2.1); for (let u = .1; u < L; u += .8) k.add('paint', box(.05, .07, 2.1), 0xf4f4f0, u, 2.86, 1.05, near); k.add('paving', box(L, 1.8, 2.6), 0xffffff, L / 2, -.89, 1.3); }); }
  // Garden wall of ochre stone with its gate and pale coping.
  const line = [[-69.6, -2184], [-60.8, -2182.2], [-52.8, -2180], [-45.8, -2177.2], [-43.2, -2175.2]];
  line.slice(1).forEach((q, i) => { const p = line[i], L = length(p, q), low = Math.min(ground(...p), ground(...q)); k.at(...p, low, heading(p, q), () => { k.add('sandstone', box(L + .1, 2, .36), STONE, L / 2, .15, 0); k.add('limewash', box(L + .16, .08, .46), 0xe9dcc2, L / 2, 1.19, 0); k.solid(0, L, -.2, .2, -1, 1.2); if (i === 3) return; railing(k, .1, L - .1, 1.22, 0, {H: .55, tint: IRON, step: .16}); }); });
}
function tavern(k, s) {
  const z = ground(-78, -2180) + .3, [p, q] = PLANS.taverna, L = length(p, q), a = heading(p, q);
  const folded = {w: 1.05, H: 1.25, h: 1, french: false, shutters: LILAC};
  block(k, PLANS.taverna, z, 4.2, [[{...folded, u: 1.6}, {u: 4.3, h: .02, w: 1.3, H: 2.25, french: true}, {...folded, u: 7}, {u: 9.6, h: .02, w: 1.3, H: 2.25, french: true}], [{...folded, u: 4, w: .9}, {...folded, u: 9, w: .9}], [], [], [2.6, 6.4, 13.2, 17].map(u => ({...folded, u, w: .95})).concat([{u: 9.8, h: .02, w: 1.2, H: 2.25, french: true, leaves: true}])], {paint: 0x3f68b8, seed: 7});
  // Bougainvilleas on the long side towards the beach.
  buildFlowers([[-83.7, -2178.6, z + 3.9, 1.7, .2], [-84.3, -2170.2, z + 3.6, 1.5, .6]]);
  stage(k, terrace, z, 'paving', 0xfff4e4);
  // White veranda: square posts, a flat roof and the blind rolled under its edge.
  k.at(...p, z, a, () => {
    for (let i = 0; i <= 4; i++) { const u = .2 + i * (L - .4) / 4; k.add('limewash', box(.3, 2.9, .3), LIME, u, 1.4, 3.9); k.solid(u - .16, u + .16, 3.7, 4.1, -1, 2.9); }
    k.add('limewash', box(L + .5, .32, 4.5), LIME, L / 2, 3.02, 2.1); k.add('cloth', box(L + .1, .03, 1.5), 0xf3f0e6, L / 2, 2.66, 4.95, {rx: .34}); k.add('cloth', box(L + .1, .26, .02), 0xf3f0e6, L / 2, 2.28, 5.66); for (const u of [.2, L / 2, L - .2]) k.bar('paint', [u, 2.1, 4.1], [u, 2.42, 5.6], .02, 0xd8d8d4, near);
    k.add('gloss', box(1.1, .75, .5), 0xe9b628, 6.2, 1.3, 5.6, near); k.add('paint', tube(.04, .04, 1.3), 0x6b6a66, 6.2, .3, 5.6, near);
    for (const u of [2, 6, 10]) lights.push(k.spot(u, 2.5, 2));
  });
  const seats = [PINK, NAVY, VIOLET, PINK, NAVY], lay = (u, v, i) => { const [[x, y]] = spread(p[0], p[1], a, u, u, v, v), up = top(x, y), h = up ?? ground(x, y); if (h < .3 || up === null && blocked(x, y, h, .7)) return; s.put(table(seats[i % 5], seats[i % 5], 0xf4f3ee, i, i % 3 === 0), x, y, h, a + .3 * (hash(i, 3) - .5)); addSolid(spread(x, y, a, -.5, .5, -.45, .45), h + .75, h - .5); };
  for (let i = 0; i < 4; i++) lay(1.7 + i * 2.7, 2.2, i);
  // Awning on the sand, its tables down to the water.
  awning(k, spread(...p, a, 1.2, 1.2, 5.3, 5.3)[0], a, 9.6, 3.9, 0xf1e9d8, z); for (let j = 0; j < 8; j++) lay(2.4 + 2.4 * (j % 4), 6.2 + 2 * (j >> 2), 40 + j);
  // More tables to the west, by twos under square straw roofs; the sand to the east stays open to walkers.
  let i = 10; for (let v = 2.8; v < 7; v += 3.2) for (let u = -11.2; u < -.6; u += 3.1) { const [[x, y]] = spread(p[0], p[1], a, u, u, v, v); if (ground(x, y) < .32 || Math.hypot(x + 80, y + 2196) < 4.5) continue; lay(u, v, i); if (i % 2) { const [[X, Y]] = spread(p[0], p[1], a, u + 1.55, u + 1.55, v, v); straw(s, X, Y, a, i); } i++; }
}
/* Canvas on slim white posts, `L` wide, `D` deep towards the sea from the corner `o`, its back edge 2.75 m above `z`;
   cloth sags between the rafters, a scalloped hem hangs in front. */
function awning(k, o, a, L, D, tint, z) {
  const bays = Math.round(L / 2.4), w = L / bays, deep = z - Math.min(...spread(...o, a, 0, L, 0, D).map(c => ground(...c))) + .6;
  k.at(...o, z, a, () => {
    for (let i = 0; i <= bays; i++) { const u = i * w; for (const [v, H] of [[0, 2.75], [D, 2.35]]) { k.add('paint', box(.08, H + deep, .08), 0xf4f4f0, u, (H - deep) / 2, v); k.solid(u - .06, u + .06, v - .06, v + .06, -deep, H); } k.bar('paint', [u, 2.75, 0], [u, 2.35, D], .03, 0xf4f4f0); }
    for (const [v, h] of [[0, 2.75], [D, 2.35]]) k.bar('paint', [0, h, v], [L, h, v], .03, 0xf4f4f0);
    const n = 6, g = new THREE.PlaneGeometry(L, D, bays * n, 8).rotateX(-Math.PI / 2).translate(L / 2, 0, D / 2), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const u = P.getX(i) / w, v = P.getZ(i) / D; P.setY(i, 2.8 - .4 * v - .13 * Math.sin(Math.PI * (u - Math.floor(u))) * Math.sin(Math.PI * v)); }
    g.computeVertexNormals(); k.add('cloth', g, tint, 0, 0, 0);
    for (let u = .15; u < L; u += .3) k.add('cloth', box(.28, .24 + .05 * hash(Math.round(u * 10), 8), .015), tint, u, 2.24, D + .03, near);
  });
}
// Low red-brown roof of boards on dark posts, `L` wide, `D` deep towards the sea from the corner `o`; flower boxes between the front posts, the way in left open in the middle.
function lean(k, o, a, L, D, z) {
  const bays = Math.round(L / 2.9), w = L / bays, mid = bays >> 1;
  k.at(...o, z, a, () => {
    for (let i = 0; i <= bays; i++) for (const [v, H] of [[.1, 2.85], [D - .1, 2.35]]) { k.add('wood', box(.14, H, .14), 0x5a2c22, i * w, H / 2, v); k.solid(i * w - .08, i * w + .08, v - .08, v + .08, 0, H); }
    const tilt = Math.atan2(.5, D); for (let u = .15; u < L; u += .3) k.add('wood', box(.28, .05, D + .7), [0x8e4a36, 0x7c3f2f, 0x9a5641][Math.floor(hash(Math.round(u * 10), 4) * 3)], u, 2.72, D / 2 + .1, {rx: tilt});
    k.add('wood', box(L + .1, .04, D + .5), 0x2a211b, L / 2, 2.62, D / 2 + .1, {rx: tilt}); k.add('wood', box(L + .2, .2, .06), 0x6a3428, L / 2, 2.36, D + .4);
    for (let i = 0; i < bays; i++) if (i !== mid) { k.add('limewash', box(w - .9, .42, .42), LIME, (i + .5) * w, .21, D - .1); k.solid(i * w + .45, (i + 1) * w - .45, D - .31, D + .11, 0, .5); }
  });
  for (let i = 0; i < bays; i++) if (i !== mid) for (const d of [-.5, 0, .5]) { const u = (i + .5) * w + d, [[x, y]] = spread(...o, a, u, u, D - .1, D - .1); buildTufts([[x, y, z + .36, .36, d ? 'mastic' : 'oleander']]); }
}
// Square roof of straw on a post.
function straw(s, x, y, a, seed) {
  const h = ground(x, y), r = 1.55, parts = [['wood', tube(.05, .06, 2.7, 7).translate(0, 1.3, 0), 0x9d7b56]];
  for (let q = 0; q < 4; q++) for (let j = 0; j < 3; j++) for (let n = 0; n < 7; n++) { const w = r * (1 - j * .3), t = hash(seed * 31 + n, q, j), g = box(2 * w / 7 + .05, .05, .72); g.rotateX(.5).rotateZ(.05 * (t - .5)).translate((n - 3) * 2 * w / 7, 2.12 + j * .21 + .04 * t, w - .22 + .07 * t).rotateY(q * Math.PI / 2); parts.push(['straw', g, new THREE.Color(0xcdbfb4).multiplyScalar(.7 + .5 * t)]); }
  s.put(parts, x, y, h, a); addSolid(rect(x, y, .14, .14, a), h + 2.1);
}
// White house at the corner of the quay: a blue balcony, and a dark taverna front under a low red-brown roof, white flower boxes along its edge.
function corner(k, s) {
  const P = PLANS.corner, z = ground(-30, -2172) + .3, a = heading(P[0], P[1]), L = length(P[0], P[1]);
  const upper = (l, n) => [...row(l, n, .02, {h: 1, french: false, H: 1.3, w: 1}), ...row(l, n, 3.95, {leaves: true})];
  block(k, P, z, 7.4, [[...row(L, 3, .02, {}), ...row(L, 3, 3.95, {leaves: true})], upper(27.5, 6), [], upper(26.5, 6)], {seed: 9, paint: 0x3b78b4});
  k.at(...P[0], z, a, () => { k.add('limewash', box(L + .2, .16, 1.7), LIME, L / 2, 3.84, .85); railing(k, -.1, L + .1, 3.92, 1.62, {tint: 0xe9ecee}); for (const u of [-.1, L + .1]) k.sub(u, 3.92, 0, -Math.PI / 2, r => railing(r, 0, 1.6, 0, 0, {tint: 0xe9ecee}));
    for (let i = 0; i < 5; i++) { const u = -.4 + i * (L + .8) / 4; k.add('wood', box(.16, 2.7, .16), WOOD, u, 1.3, 3.2); k.solid(u - .1, u + .1, 3.1, 3.3, -1, 2.6); lights.length < 4000 && i % 2 && lights.push(k.spot(u, 2.3, 2)); }
    k.add('wood', box(L + 1.4, .2, .12), WOOD, L / 2, 2.62, 3.2);
    for (let u = -.6; u < L + .7; u += .3) k.add('wood', box(.27, .05, 4), [0x8e4a36, 0x7c3f2f, 0x9a5641][Math.floor(hash(Math.round(u * 10), 4) * 3)], u, 2.86, 1.85, {rx: .1});
    k.add('wood', box(L + 1.5, .22, .06), 0x6a3428, L / 2, 2.62, 3.84); k.add('wood', box(L + 1.3, .05, 3.6), 0x2a211b, L / 2, 2.74, 1.8, {rx: .1});
    for (let i = 0; i < 4; i++) { const u = [.02, L / 3 - .98, 2 * L / 3 - .98, L - .98][i], w = i % 3 ? 1.96 : .98; k.add('wood_paint', box(w, 2.72, .05), 0x1f2b24, u + w / 2, 1.36, .04); }
    for (const u of [L * .33, L * .67]) k.add('paint', new THREE.TorusGeometry(.3, .07, 8, 20), 0xe9ecec, u, 1.75, .1, near);
    for (let i = 0; i < 4; i++) { const u = .7 + i * (L - 1.4) / 3; if (i === 2) continue; k.add('limewash', box(1.7, .42, .42), LIME, u, .21, 3.55); k.solid(u - .85, u + .85, 3.34, 3.76, -1, .5); } });
  for (const i of [0, 1, 3]) for (const d of [-.5, 0, .5]) { const [[x, y]] = spread(...P[0], a, .7 + i * (L - 1.4) / 3 + d, .7 + i * (L - 1.4) / 3 + d, 3.55, 3.55); buildTufts([[x, y, z + .36, .34, d ? 'mastic' : 'oleander']]); }
  stage(k, pergolaAt, z, 'paving', 0xf4e8d6);
  for (let i = 0; i < 4; i++) { const [[x, y]] = spread(...P[0], a, 1.3 + i * 2.5, 1.3 + i * 2.5, 1.9, 1.9); s.put(table(NAVY, NAVY, 0xf4f3ee, 60 + i), x, y, z, a); addSolid(spread(x, y, a, -.45, .45, -.45, .45), z + .75, z - .5); }
}
// The long hotel of the west: white, one storey, tiles over the western end of its terrace, a low timber pergola over the eastern end, the tables between them in the open behind trees.
function aktis(k, s) {
  const P = PLANS.aktis, z = Math.max(1.5, ground(-120, -2184)) + .3, L = length(P[0], P[1]), a = heading(P[0], P[1]), T = 12.8, E = 40;
  block(k, P, z, 4.2, [row(L, 12, .02, {w: 1.8, H: 2.3}), row(20, 4, .02, {w: 1.6, H: 2.3}), [], [], row(25, 4, 1, {french: false}), row(30, 5, 1, {french: false}), [], row(46, 9, 1, {french: false, H: 1.3})], {paint: BLUE, seed: 11});
  k.at(...P[0], z, a, () => {
    k.add('roof_tile', box(13, .12, Math.hypot(5.4, 1.1)), 0xb59a8c, 6.3, 3.15, 2.6, {rx: Math.atan2(1.1, 5.4)});
    for (const u of [.3, 4.4, 8.5, T - .2]) { k.add('limewash', box(.36, 2.7, .36), LIME, u, 1.3, 4.9); k.solid(u - .2, u + .2, 4.7, 5.1, -1, 2.7); }
    k.add('wood', box(T, .2, .16), WOOD, T / 2, 2.7, 4.9);
    for (let u = E + .2; u < L; u += 4.1) { k.add('wood', box(.13, 2.3, .13), WOOD, u, 1.15, 4.9); k.solid(u - .1, u + .1, 4.8, 5, -1, 2.3); }
    k.add('wood', box(L - E, .15, .1), WOOD, (L + E) / 2, 2.36, 4.9); for (let u = E + .3; u < L; u += .7) k.add('wood', box(.06, .1, 5.1), WOOD, u, 2.48, 2.5);
    k.add('dry_grass', box(L - E - .6, .05, 4.9), 0x9a7a55, (L + E) / 2, 2.56, 2.5);
  });
  for (let i = 0; i < 13; i++) { const [[x, y]] = spread(...P[0], a, T + 3 + 3.6 * i, T + 3 + 3.6 * i, 3.1, 3.1); if (T + 3 + 3.6 * i > L - 1) break; s.put(table(NAVY, i % 3 ? NAVY : 0xf4f3ee, 0xf4f3ee, 100 + i), x, y, z, a); addSolid(spread(x, y, a, -.45, .45, -.45, .45), z + .75, z - .5); }
  // Trees and tall shrubs along the terrace wall hide most of it from the sand; the crowns stay on its side of the beach.
  for (const [u, r, kind] of [[2, 1.8, 'tamarisk'], [6, 1.5, 'mastic'], [20.5, 1.4, 'mastic'], [24, 2.2, 'palm'], [27.5, 1.6, 'mastic'], [31, 2.1, 'tamarisk'], [35.5, 1.2, 'oleander'], [39.5, 2.2, 'tamarisk'], [44, 2.4, 'palm'], [48, 1.3, 'mastic'], [L - 6, 1.8, 'tamarisk']]) { const [[x, y]] = spread(...P[0], a, u, u, 7, 7); world.planted.push([x, y, r, 62, 80, 40, kind]); }
  // Low shrubs at the foot of its wall.
  for (let u = 10; u < 42; u += 2.6) { const [[x, y]] = spread(...P[0], a, u, u, 6.1, 6.1), t = hash(Math.round(u * 5), 14); if (t > .25) world.planted.push([x, y, .55 + .5 * t, 70, 84, 46, 'mastic']); }
  stage(k, spread(...P[0], a, -.2, L + .2, 0, 5.3), z, 'paving', 0xfff2e0);
}
// Houses east of the corner, each on its plan.
function neighbours(k) {
  const by = new Map(world.houses.map(b => [b.p[0] + '_' + b.p[1], b]));
  for (const [id, style] of Object.entries({'-23.7_-2139.4': {levels: 2, balconies: 2}, '-1.3_-2149.2': {levels: 2, balconies: 2}, '29.6_-2162.3': {levels: 1}, '11.6_-2168.6': {levels: 2, balconies: 1}})) { const b = by.get(id); if (b) house(k, b.pts, {stone: null, paint: BLUE, shutters: BLUE, front: -Math.PI / 2, seed: Math.round(b.x * b.x), cornice: false, mat: 'limewash', ...style}); }
}
// Canvas of the corner taverna on the round quay, its tables at the edge of the water.
function quayside(k, s) {
  const o = [-38.6, -2181.2]; lean(k, o, 0, 14.4, 4.4, DECK);
  for (let i = 0; i < 10; i++) { const x = o[0] + 1.6 + 2.8 * (i % 5), y = o[1] - 1.2 - 2.1 * Math.floor(i / 5); s.put(table(NAVY, i % 3 ? NAVY : 0xf4f3ee, 0xf4f3ee, 80 + i), x, y, DECK, .2 * (hash(i, 9) - .5)); addSolid(rect(x, y, 1, .9, 0), DECK + .75, DECK - .5); }
}
// Green behind the front: [x, y, radius, kind].
const BEHIND = [[-91, -2150, 3.4, 'eucalyptus'], [-66, -2151, 3.2, 'eucalyptus'], [-43, -2141, 3.4, 'eucalyptus'], [-42, -2158, 2.6, 'tamarisk'], [-20, -2163, 3.2, 'tamarisk'], [-15, -2168, 3, 'carob'], [-12, -2158, 3.4, 'eucalyptus'], [2, -2176, 2.8, 'tamariskRound'], [-18, -2179, 3.4, 'tamariskRound'], [-19.5, -2173, 3.6, 'tamarisk'], [27, -2181, 3, 'tamariskRound'], [25, -2174, 3.2, 'tamarisk'], [41, -2177, 3.2, 'tamariskRound'], [50, -2184, 3, 'tamariskRound'], [-86.6, -2176.2, 2.3, 'tamariskRound'], [-87.6, -2167.5, 2.9, 'tamarisk'], [-108, -2128, 3.6, 'eucalyptus'], [-30, -2146, 3.4, 'tamarisk'], [12, -2160, 3.2, 'tamarisk'], [52, -2168, 3.2, 'tamarisk'], [60, -2158, 3.4, 'eucalyptus']];
/* Volumes of a house of the bay, some twelve metres wide, in rows from the water up: [outline, row, column].
   Rows run along the side that looks most towards the water. */
export function volumes(P, front) {
  if (area(P) < 0) P = [...P].reverse(); let best = -9, a = 0;
  P.forEach((p, i) => { const q = P[(i + 1) % P.length], h = heading(p, q), s = length(p, q) * Math.max(0, Math.cos(h - Math.PI / 2 - front)); if (s > best) { best = s; a = h; } });
  const e = [Math.cos(a), Math.sin(a)], f = [-e[1], e[0]], span = d => { const v = P.map(p => p[0] * d[0] + p[1] * d[1]); return [Math.min(...v), Math.max(...v)]; };
  const [u0, u1] = span(e), [v0, v1] = span(f), nu = Math.max(1, Math.round((u1 - u0) / 12)), nv = Math.max(1, Math.round((v1 - v0) / 9.5)), out = [], back = d => [-d[0], -d[1]];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const du = (u1 - u0) / nu, dv = (v1 - v0) / nv, Q = cut(cut(cut(cut(P, back(e), -(u0 + du * i)), e, u0 + du * (i + 1)), back(f), -(v0 + dv * j)), f, v0 + dv * (j + 1)).filter((p, n, all) => length(p, all[(n + 1) % all.length]) > .05); if (Q.length > 2 && area(Q) > 9) out.push([Q, j, i]); }
  return out;
}
// Houses of the bay: white volumes stepping up from the water, few openings, terraces on the lower roofs, trees at their sides.
const BAY = [10, -2290], WOODWORK = [BLUE, 0x7a5236, 0x3b78b4, 0xe8e6de, 0x6b4a34, 0x2f7f9c];
function* village(k) {
  for (const b of world.houses) {
    if (first(b) || !around(b) || b.arch || Math.abs(area(b.pts)) < 30) continue; yield;
    const n = hash(Math.round(b.x), Math.round(b.y)), front = Math.atan2(BAY[1] - b.y, BAY[0] - b.x), paint = WOODWORK[Math.floor(n * 6)], cells = volumes(b.pts, front), rows = Math.max(...cells.map(c => c[1])) + 1;
    for (const [P, j, i] of cells) {
      const zs = P.map(p => ground(...p)), high = Math.max(...zs), z = high - Math.min(2.2, .6 * (high - Math.min(...zs))) + .2, t = hash(i, j, Math.round(b.x * 3)), levels = b.h > 5 ? rows === 1 ? 1 + (t < .8) : 1 + (j > 0 || t < .3) + (j > 1 && t < .5) : 1, tall = levels > 1, H = 3.05 * levels + .1;
      block(k, P, z, H, P.map((p, e) => {
        const q = P[(e + 1) % P.length], L = length(p, q), c = Math.cos(heading(p, q) - Math.PI / 2 - front), holes = []; if (L < 2.6 || c < -.4) return holes;
        const m = Math.max(1, Math.round(L / (c > .6 ? 4.2 : 6.5)));
        for (let f = 0; f < levels; f++) for (let g = 0; g < m; g++) { const r = hash(g + 9 * e, f + 7 * i, j + Math.round(b.y)), u = (g + .5) * L / m, h = 3.05 * f; if (r < .14) continue; if (c > .6 && !f && n < .6) { holes.push({u, h: .04, w: Math.min(2, L / m - .9), H: 2.5, french: true, arch: 'round'}); continue; } holes.push(c > .6 && r < .55 ? {u, h: h + .04, w: 1.2, H: 2.15, french: true, balcony: f && r < .48 ? 2.6 : 0, leaves: r > .45} : {u, h: h + 1.05, w: .9, H: 1.15, french: false, shutters: r > .5 ? paint : 0}); }
        return holes;
      }), {paint, seed: Math.round(n * 999) + 7 * i + j});
      // Low wall of the terrace is the parapet; a slatted shade stands on some.
      if (!tall && rows > 1 && t > .4) { const [p, q] = P, L = length(p, q); k.at(...p, z + H + .1, heading(p, q), () => { for (const u of [.4, L - .4]) for (const d of [-.4, -3]) k.add('wood', box(.12, 2.3, .12), 0x8a6a4a, u, 1.15, d); for (let u = .3; u < L; u += .5) k.add('wood', box(.07, .1, 3.2), 0x8a6a4a, u, 2.36, -1.7, near); for (const d of [-.4, -3]) k.add('wood', box(L, .14, .1), 0x8a6a4a, L / 2, 2.26, d); }); }
    }
    const R = Math.sqrt(Math.abs(area(b.pts))) * .5 + 3; [-1.7, -1.15, -.6, -.15, .3, .75, 1.2, 1.7].forEach((d, i) => { const r = hash(i, Math.round(b.x), 5), x = b.x + R * 1.15 * Math.cos(front + d), y = b.y + R * 1.15 * Math.sin(front + d); if (r > .08 && ground(x, y) > .8) world.planted.push([x, y, 2.8 + 2.2 * r, 60, 80, 40, ['tamarisk', 'pine', 'carob', 'tamarisk', 'olive'][Math.floor(r * 50) % 5]]); });
  }
}
// Late summer tint of the tamarisks of the quay, as factors of their own.
const GOLDEN = [1.3, 1.12, .7];
// Trees behind the front, joined into one band by the quay and thinner up the slope: [x, y, radius, kind].
export function grove() {
  const out = [];
  for (let i = 0; i < 76; i++) for (let j = 0; j < 36; j++) {
    const x = -62 + 4.2 * (i + .8 * hash(i, j, 61)), y = -2222 + 4.2 * (j + .8 * hash(i, j, 62)), t = hash(i, j, 63), n = hash(i, j, 64), r = 2.3 + 1.9 * hash(i, j, 65);
    if (t > ramp(80, 40, shore(x, y)) * .6 + (x < 60 ? .08 : 0) || x < -48 && y > -2128 || shore(x, y) < 8 || onRoad(x, y, 1) || cleared(x, y) || blocked(x, y, ground(x, y), 1.3)) continue;
    out.push([x, y, r, n < .4 ? 'tamariskRound' : n < .65 ? 'tamarisk' : n < .8 ? 'pine' : n < .92 ? 'olive' : 'carob']);
  }
  return out;
}
const cleared = (x, y) => clear.some(P => inPoly(x, y, P));
function quays(k) {
  for (const P of MOLE) stage(k, P, LOW_DECK, 'concrete', 0xf4e9d6);
  for (const [P, z] of TREADS) stage(k, P, z, 'ashlar', 0xf4e9d6);
  QUAYS.forEach((P, n) => {
    const C = THREE.ShapeUtils.area(P.map(p => new THREE.Vector2(...p))) < 0 ? [...P].reverse() : P; stage(k, C, DECK, 'concrete', 0xf2e8d8);
    // Pale kerb and iron bollards along the water.
    C.forEach((p, i) => { const q = C[(i + 1) % C.length], L = length(p, q); if ((p[1] + q[1]) / 2 > -2182.5) return; k.at(...p, DECK, heading(p, q), () => { k.add('ashlar', box(L, .34, .5), 0xffffff, L / 2, -.13, -.22); for (let u = 2; u < L; u += 5) { k.add('metal', tube(.1, .13, .38), 0x2c2e30, u, .2, -.45); k.add('metal', tube(.17, .15, .08), 0x2c2e30, u, .42, -.45, near); } }); });
    // None in the sight of the terraces on the Laertis.
    if (n === 1) for (let x = -9; x < 20; x += 5.4) if (x < 0 || x > 13) { buildTufts([[x, -2189.5, DECK + .35, x % 2 ? 2.1 : 1.8, ['tamarisk', 'olive', 'mastic'][Math.round((x + 9) / 5.4) % 3]]]); k.at(x, -2189.5, DECK, 0, () => k.add('limewash', box(1.3, .35, 1.3), LIME, 0, .1, 0)); }
  });
  // Street lamps with globes.
  for (const [x, y] of [[-41, -2181], [-23, -2189], [-13, -2184], [4, -2196], [19, -2187]]) { const z = top(x, y) ?? ground(x, y); k.at(x, y, z, 0, () => { k.add('paint', tube(.05, .08, 3.6, 8), 0x2b3a36, 0, 1.8, 0); k.add('gloss', new THREE.SphereGeometry(.2, 14, 10), 0xf6f2e6, 0, 3.75, 0); }); lights.push([x, y, z + 3.7]); addSolid(rect(x, y, .2, .2, 0), z + 3.6); }
  // Date palms at both ends of the garden wall.
  world.planted.push([-41.2, -2170.6, 2.1, 60, 80, 40, 'palm']);
  world.planted.push([-70.2, -2185.4, 2.6, 60, 80, 40, 'palm']);
  // Pole and wires at the end of the road.
  const z = ground(-43.4, -2170.5); k.at(-43.4, -2170.5, z, 0, () => { k.add('wood', tube(.11, .16, 8.4, 8), 0x6e5a48, 0, 4.1, 0); k.add('wood', box(1.5, .1, .1), 0x6e5a48, 0, 7.8, 0); k.bar('paint', [.6, 7.9, 0], [32, 7.2, -14], .013, 0x1c1c1c, near); k.bar('paint', [-.6, 7.9, 0], [-24, 7, -6], .013, 0x1c1c1c, near); }); addSolid(rect(-43.4, -2170.5, .3, .3, 0), z + 8);
}
// Sun beds under straw, tamarisks behind them; the southern end of the sand stays bare.
function strand(s) {
  walk(STRAND.slice(2), 5.4, 7).forEach(([x, y], k) => { const z = ground(x, y); if (y < -2272 || z < .4 || onRoad(x, y, 1.2) || blocked(x, y, z, 1) || world.planted.some(t => Math.hypot(t[0] - x, t[1] - y) < t[2] + 1.6)) return; const a = seaward(x, y) + Math.PI / 2; s.put(parasol(k), x, y, z, a); addSolid(rect(x, y, .14, .14, a), z + 2.1); for (const q of [-1, 1]) { const [[X, Y]] = spread(x, y, a, q * .85, q * .85, .3, .3); s.put(lounger(0xf2f0ea, q > 0 ? 0xdcd3bf : 0x4f7fae), X, Y, ground(X, Y), a); } });
  walk(STRAND.slice(3), 5.2, 14).forEach(([x, y], k) => { if (!onRoad(x, y, .4)) world.planted.push([x + hash(k, 5) - .5, y + hash(k, 6) - .5, 3.1 + 1.2 * hash(k, 7), 62, 80, 40, 'tamarisk']); });
}
// The flat behind Petra: a dry lagoon and a track, both bare; salt scrub along the back of the beaches and at the foot of the rock, dry grass between, thinner towards the middle.
const POOL = [-140, -2975, 46, 54], TRACK = [[-242, -2912], [-222, -2925], [-205, -2950], [-190, -2985], [-178, -3012], [-165, -3030], [-140, -3035], [-112, -3034]];
const HEDGES = [[[-108, -3024], [-84, -3004], [-62, -2982], [-46, -2966]], [[-124, -2944], [-92, -2950], [-62, -2946], [-44, -2932]], [[-54, -2912], [-40, -2904], [-34, -2893], [-37, -2882]]];
const away = (x, y, line) => Math.min(...line.slice(1).map((q, i) => segDist(x, y, line[i], q)));
// Plants of the flat as [x, y, radius, kind].
export function plain() {
  const out = [];
  for (let i = 0; i < 143; i++) for (let j = 0; j < 177; j++) {
    const h = c => hash(i, j, 40 + c), x = -232 + 1.4 * (i + h(0)), y = -3108 + 1.4 * (j + h(1)), s = shore(x, y); if (s < 13 || ground(x, y) < .5 || away(x, y, TRACK) < 2) continue;
    const l = Math.hypot((x - POOL[0]) / POOL[2], (y - POOL[1]) / POOL[3]); if (l < 1) continue;
    // Scrub gathers loosely about three wandering lines, in clumps of some metres with bare ground between.
    const wx = x + 7 * Math.sin(.13 * y + 2 * Math.sin(.07 * x)), wy = y + 7 * Math.sin(.11 * x + 1.7 * Math.sin(.09 * y)), hedge = ramp(13, 2, Math.min(...HEDGES.map(q => away(wx, wy, q)))) * ramp(.3, .85, hash(Math.floor(wx / 5), Math.floor(wy / 5), 77)), rim = ramp(1.22, 1.04, l) * .45, clump = .5 + .3 * Math.sin(x * .17 + 1.9 * Math.sin(y * .11)) + .2 * Math.sin(y * .29 + x * .13), t = h(2);
    // A spurge stays a small cushion: swollen, it shows its flat sides.
    if (t < hedge * .8) { const kind = h(4) < .2 ? 'mastic' : h(4) < .55 ? 'twigs' : h(4) < .75 ? 'spurge' : 'oats'; out.push([x, y, kind === 'spurge' ? .4 + .3 * h(3) : .5 + .6 * h(3), kind]); }
    else if (t < Math.max(hedge, rim, .42 * ramp(.45, .95, clump))) out.push([x, y, .25 + .35 * h(3), h(4) < .55 ? 'grass' : h(4) < .8 ? 'oats' : 'twigs']);
  }
  return [...out, [-180, -3078, 3.4, 'tamarisk'], [-203, -3100, 3.6, 'tamarisk'], [-184, -3030, 3, 'tamarisk'], [-172, -3062, 2.4, 'tamarisk'], [-66, -2992, 2.2, 'tamarisk'], [-94, -3018, 2.4, 'tamarisk']];
}
// Clods of dried mud and weed on the dry lagoon, along the lines its water left: [x, y, half length, turn, shade].
export function clods() {
  const out = [];
  for (let i = 0; i < 329; i++) for (let j = 0; j < 386; j++) {
    const h = c => hash(i, j, 70 + c), x = POOL[0] - 46 + .28 * (i + h(0)), y = POOL[1] - 54 + .28 * (j + h(1)); if (h(2) > .85 * crust(x, y) || shore(x, y) < 9) continue;
    out.push([x, y, .025 + .085 * h(3) ** 2, Math.atan2(y - POOL[1], x - POOL[0]) + Math.PI / 2 + 1.4 * (h(4) - .5), .7 + .6 * h(5)]);
  }
  return out;
}
// Tones of the stones of the flat, dust on all of them.
const CLODS = [0xb3a288, 0x9c8b73, 0xc4b49a, 0x8a7760, 0xa89c8a, 0x9a7f62];
// A rounded stone of unit half length, its rim under the ground.
function pebble() {
  const pos = [0, 1, 0], idx = [], rings = [.7, -.35], N = 5;
  rings.forEach((a, r) => { for (let k = 0; k < N; k++) { const t = 2 * Math.PI * (k + .5 * r) / N, w = Math.cos(a) * (1 + .12 * Math.sin(3 * t + r)); pos.push(w * Math.cos(t), Math.sin(a), w * Math.sin(t)); } });
  for (let k = 0; k < N; k++) { const q = (k + 1) % N, a = 1 + k, b = 1 + q; idx.push(0, b, a, a, b, a + N, b, b + N, a + N); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function crusts() {
  const list = clods(), stones = list.filter((_, n) => hash(n, 89) < .4), group = new THREE.Group(), o = new THREE.Object3D(), c = new THREE.Color(), lump = pebble();
  const m = new THREE.InstancedMesh(lump, new THREE.MeshStandardMaterial({roughness: 1}), stones.length);
  // Stones of every size bedded in the flat: most small, a few large, the lower part out of sight.
  stones.forEach(([x, y, q, turn, shade], n) => { const r = q * (.7 + 1.55 * hash(n, 85) ** 3), flat = .3 + .3 * hash(n, 86); o.position.set(x, ground(x, y) - .1 * r * flat, -y); o.rotation.set(.3 * (hash(n, 81) - .5), turn, .3 * (hash(n, 82) - .5)); o.scale.set(r, r * flat, r * (.6 + .35 * hash(n, 87))); o.updateMatrix(); m.setMatrixAt(n, o.matrix); m.setColorAt(n, c.set(CLODS[Math.floor(hash(n, 88) * CLODS.length)]).multiplyScalar(shade)); });
  // Damp stain under them: soft discs that join along the line.
  const N = 32, px = new Uint8Array(4 * N * N); for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) { const d = Math.hypot(u - 15.5, v - 15.5) / 15.5; px.set([255, 255, 255, 255 * Math.min(1, ramp(1, .2, d) * (.6 + .8 * hash(u, v, 9)))], 4 * (v * N + u)); }
  const soft = new THREE.DataTexture(px, N, N); soft.magFilter = soft.minFilter = THREE.LinearFilter; soft.needsUpdate = true;
  const under = list.filter((_, n) => n % 7 === 0), t = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({map: soft, transparent: true, opacity: .55, depthWrite: false, roughness: 1, color: 0x4e3622, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}), under.length);
  under.forEach(([x, y, , turn], n) => { o.position.set(x, ground(x, y) + .05, -y); o.rotation.set(0, turn, 0); o.scale.set(.6 + .7 * hash(n, 83), 1, .22 + .2 * hash(n, 84)); o.updateMatrix(); t.setMatrixAt(n, o.matrix); }); t.renderOrder = 2;
  for (const q of [m, t]) { q.name = 'grikos-crusts'; q.receiveShadow = true; q.computeBoundingSphere(); fading(q.material); band(q, [0, 0], [160, 200]); group.add(q); } return group;
}
// Lumps of ochre rock on the shingle south of Petra: [x, y, radius], thinly strewn above the water's edge.
export function lumps() {
  return walk([[-262, -3368], [-242, -3335], [-225, -3300], [-212, -3265], [-196, -3230], [-176, -3195]], 5.5).map(([x, y], k) => [...snap(x, y, 2.5 + 5.5 * hash(k, 91)), .1 + .2 * hash(k, 92) ** 1.5]).filter(([x, y], k) => hash(k, 93) < .8 && ground(x, y) > .15);
}
// Rounded lump of unit size, pitted by the salt, flattened, one of three.
const pitted = [0, 1, 2].map(k => () => {
  const g = new THREE.IcosahedronGeometry(1, 4), P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3(), swell = (x, y, z) => 1 + .2 * Math.sin(2.1 * x + 1.7 * z + 2 * k) + .13 * Math.sin(3.7 * y - 2.9 * x + k) - .16 * ramp(.35, .8, Math.sin(6.3 * x + k) * Math.sin(7.1 * y + 2 * k) * Math.sin(5.9 * z + 1));
  const at = d => d.clone().multiplyScalar(swell(d.x, d.y, d.z)).multiply(new THREE.Vector3(1.15, .68, .85));
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).normalize(); const a = new THREE.Vector3(-v.z, .01, v.x).normalize(), b = v.clone().cross(a), o = at(v), n = at(v.clone().addScaledVector(a, .04).normalize()).sub(o).cross(at(v.clone().addScaledVector(b, .04).normalize()).sub(o)).normalize(); if (n.dot(v) < 0) n.negate();
    P.setXYZ(i, o.x, o.y, o.z); N.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
});
function strew(s) { const forms = pitted.map(f => f()); lumps().forEach(([x, y, r], k) => s.put([['rock', forms[k % 3], new THREE.Color(1.05, .7, .45).multiplyScalar(.85 + .3 * hash(k, 94))]], x, y, ground(x, y) + .3 * r, 6.28 * hash(k, 95), r)); }

// The blue fishing boat before the tavernas, others along the quays.
function fleet() {
  moor('blue', -66.5, -2202.5, .15);
  berth([[-40, -2186], [-35, -2191], [-27, -2192.5]], ['white', 'blue', 'aqua'], {seed: 21}); // The berth of the Laertis, x 5 to 11, stays free; a white kaiki lies beside it.
  moor('white', 1, -2202.3, -Math.PI / 2, true); berth([[-11, -2197.5], [19, -2198.5]], ['trawler', 'sloop', 'navy'], {seed: 22, gap: 1, skip: 0, to: 9});
}

// Boats join the fleet of the island before it is drawn.
export const early = fleet;
export const jobs = scene => [{x: -60, y: -2230, reach: 260, work: late => staged(scene, settlement, late)}, {x: -150, y: -3080, reach: 260, work: late => staged(scene, beaches, late)}];
function* settlement(scene) {
  world.planted ||= []; const k = new Kit(), front = new Shore('grikos');
  quays(k); yield; diogenis(k, scene); yield; quayside(k, front); yield; for (const [x, y, r, kind] of BEHIND) world.planted.push([x, y, r, 60, 80, 40, kind, /tamarisk/.test(kind) ? GOLDEN : undefined]); hotel(k); yield; tavern(k, front); yield; corner(k, front); yield; aktis(k, front); yield; neighbours(k); yield; camel(k, scene); yield; yield* village(k); yield;
  for (const [x, y, r, kind] of grove()) world.planted.push([x, y, r, 60, 80, 40, kind, /tamarisk/.test(kind) ? GOLDEN : undefined]); world.planted = world.planted.filter(p => !overhung(p)); strand(front); yield; yield* k.pieces(scene, 'grikos'); buildSigns(scene); scene.add(within(front.group(), -110, -2210, 420));
}
function* beaches(scene) {
  world.planted ||= []; const south = new Shore('petra-south'); strew(south); yield; yield* dressPetra(scene); for (const [x, y, q, kind] of plain()) world.planted.push([x, y, q, 90, 80, 50, kind]); yield;
  // The switch of a group lies past the band of its farthest piece.
  const strewn = south.group(); strewn.traverse(o => { if (o.isMesh) { fading(o.material); band(o, [0, 0], [200, 250]); } });
  scene.add(within(strewn, -220, -3285, 360)); yield; scene.add(within(crusts(), POOL[0], POOL[1], 280));
}
