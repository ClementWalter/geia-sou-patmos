// Diakofti: the boatyard on the isthmus, its metal sheds and the boats ashore on their stands.
import * as THREE from 'three';
import {V, ground, world, addSolid, hash, inPoly} from '../world.js';
import {Heap, rect, wall, house, gloss, inset, resample, soften, byDistance} from './shape.js';

const WEST = rect(-330, -3793.4, 36, 27, .718), INLAND = rect(-309.3, -3771.5, 24, 18, .718), MID = rect(-282.4, -3779.6, 23, 17.4, .72), EAST = rect(-257, -3783, 9, 19, .1), SOUTH = [[-235.8, -3880], [-227.3, -3902.7], [-209.8, -3896.4], [-218, -3874]], LOW = [[-299, -3897.5], [-290.4, -3908.7], [-271.9, -3900], [-275.6, -3887.9]], OFFICE = rect(-363.3, -3810.6, 6.6, 14, .06);
const SHEDS = [WEST, INLAND, MID, EAST, SOUTH, LOW];
const YARD = [[-352, -3822], [-300, -3812], [-318, -3819], [-290, -3862], [-296, -3893], [-270, -3921], [-240, -3916], [-196, -3912], [-206, -3885], [-219, -3850], [-226, -3800], [-226, -3752], [-250, -3748], [-262, -3762], [-292, -3752], [-372, -3796]];
export const claims = b => b.x > -372 && b.x < -248 && b.y > -3824 && b.y < -3756;
// The salt lagoon behind the west beach: a pale crust round a grey-green pan.
const LAGOON = [[-452, -3908], [-436, -3909], [-424, -3917], [-415, -3930], [-413, -3944], [-420, -3958], [-433, -3970], [-446, -3984], [-462, -3994], [-482, -3996], [-494, -3990], [-486, -3976], [-478, -3960], [-472, -3944], [-466, -3926]];
export const clear = [YARD, LAGOON];
// Hedges round the yard and trees of the west beach: [from, to, kind, radius, gap].
const HEDGES = [[[-314, -3826], [-298, -3858], 'oleander', 1.5, 2.2], [[-298, -3862], [-296, -3890], 'mastic', 1.4, 2.2], [[-215, -3843], [-200, -3880], 'oleander', 1.4, 2.4], [[-200, -3884], [-192, -3912], 'mastic', 1.5, 2.2], [[-262, -3902], [-212, -3899], 'mastic', 1.1, 2.6], [[-372, -3792], [-318, -3766], 'oleander', 1.3, 2.2],
  [[-500, -4014], [-440, -3998], 'tamarisk', 2.4, 3.4], [[-440, -3996], [-392, -3966], 'tamarisk', 2.6, 3.6], [[-496, -4024], [-438, -4030], 'tamarisk', 2.2, 3.6]];
const BEACH = [[-496, -3836, 3.6], [-500, -3856, 3.4], [-500, -3864, 3], [-501, -3880, 3.8], [-503, -3900, 3], [-506, -3912, 3.2], [-522, -3970, 3.2], [-535, -4030, 3], [-552, -4044, 3.2], [-560, -4050, 2.6]];

// Boats ashore, by rows of the yard: [from, to, how many, heading, kinds]. Heading in radians, 0 to the east.
const ROWS = [
  [[-307, -3823], [-286, -3856], 11, .45, 'oosms'], [[-291, -3818], [-283, -3853], 9, 1.95, 'ssymk'], [[-274, -3819], [-270, -3851], 5, 1.75, 'yss'], [[-258, -3818], [-254, -3848], 8, .05, 'msymo'], [[-234, -3780], [-233, -3821], 11, -.05, 'msysk'], [[-229, -3832], [-218, -3870], 8, .22, 'ymyky'],
  [[-281, -3863], [-263, -3882], 7, .28, 'ysmsy'], [[-262, -3895], [-240, -3891], 6, 1.35, 'ksyks'], [[-254, -3911], [-232, -3904], 9, 1.35, 'ooso'], [[-256, -3919], [-200, -3907], 9, .15, 'oskos'], [[-212, -3880], [-202, -3896], 4, 1.95, 'mys'], [[-238, -3761], [-240, -3769], 2, -.1, 'my'], [[-352, -3820], [-330, -3818], 3, .2, 'oso'],
  [[-277, -3838], [-265, -3838], 5, 1.6, 'soss'], [[-277, -3852], [-265, -3853], 5, 1.6, 'sso'], [[-289, -3864], [-284, -3889], 8, .25, 'syssm'], [[-268, -3862], [-256, -3864], 3, .3, 'my'], [[-250, -3872], [-266, -3899], 9, 1.15, 'soks'], [[-243, -3872], [-243, -3898], 4, 1.5, 'sko'],
  [[-222, -3778], [-222, -3822], 11, .02, 'osso'], [[-204, -3907], [-196, -3911], 4, .1, 'o'], [[-306, -3820], [-294, -3818], 3, .3, 'os'], [[-248, -3772], [-247, -3812], 8, .1, 'so']];
const SIZE = {y: [12, 3.7], s: [9.2, 3], m: [11.5, 3.7], k: [9.6, 3.3], o: [6, 2.2]}, KEEL = {y: 1.95, s: 1.5, m: .85, k: 1.05, o: .5};
export function fleet() {
  const out = []; let id = 0;
  for (const [a, b, n, turn, kinds] of ROWS) for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0, kind = kinds[i % kinds.length], x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, q = id++; out.push({kind, x: x + 1.2 * (hash(q, 1) - .5), y: y + .3 * (hash(q, 2) - .5), a: turn + (hash(q, 3) < .5 ? Math.PI : 0) + .14 * (hash(q, 4) - .5), k: .88 + .2 * hash(q, 5), q});
  }
  // A boat too near another, or in a shed, is left out.
  const kept = []; for (const b of out) { const [L, B] = SIZE[b.kind], P = rect(b.x, b.y, L * b.k + .25, B * b.k + .35, b.a); if (SHEDS.some(S => P.some(p => inPoly(...p, S)) || S.some(p => inPoly(...p, P))) || kept.some(o => overlap(P, o.P))) continue; kept.push({...b, P}); }
  return kept;
}
// Do two rectangles meet? No side of either separates them.
export function overlap(P, Q) { return ![P, Q].some(R => R.some((p, i) => { const q = R[(i + 1) % 4], n = [q[1] - p[1], p[0] - q[0]], s = S => S.map(v => n[0] * v[0] + n[1] * v[1]), a = s(P), b = s(Q); return Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a); })); }

const HULLS = {
  y: [{hull: 0xf4f3ee, stripe: 0x1f3c66, under: 0x274b86}, {hull: 0xeeece4, stripe: 0x7d2a26, under: 0x8c2f28}, {hull: 0x1d2f4d, stripe: 0xe9e6dc, under: 0x1c1f24}],
  s: [{hull: 0xf5f3ec, stripe: 0x2a5d8f, under: 0x2b5a94}, {hull: 0xf0eee6, stripe: 0x30332f, under: 0x7a2c27}], m: [{hull: 0xf6f5f0, stripe: 0x27466b, under: 0x23303f}, {hull: 0xf2f0ea, stripe: 0xb7b4aa, under: 0x2c5b9a}],
  k: [{hull: 0xf3efe2, stripe: 0x2a6ca8, under: 0x9a3a2c}, {hull: 0x2f6ea6, stripe: 0xe7c65a, under: 0x8e3328}], o: [{hull: 0xf4f1e6, stripe: 0x2f78b8, under: 0x9b3b30}, {hull: 0x3a7fb5, stripe: 0xf1eee2, under: 0x24466e}]};
// A boat with its waterline at zero, bow along +x, standing on timbers; the yard floor lies at -KEEL - .3.
export function boat(kind, {hull, stripe, under}) {
  const h = new Heap('boat'), [L, B] = SIZE[kind], G = 'gloss', keel = KEEL[kind], floor = -keel - .3, sail = kind === 'y' || kind === 's', wooden = kind === 'k' || kind === 'o';
  const D = {y: .62, s: .5, m: .75, k: .85, o: .4}[kind], F = {y: 1.15, s: .95, m: 1.35, k: .85, o: .55}[kind], stern = {y: .72, s: .7, m: .92, k: .3, o: .62}[kind], bow = {y: .35, s: .3, m: .8, k: .75, o: .45}[kind];
  const beam = s => B / 2 * (s < .42 ? stern + (1 - stern) * Math.sin(s / .42 * Math.PI / 2) : Math.pow(Math.max(0, 1 - Math.pow((s - .42) / .58, 2.3)), .8)), rail = s => F + bow * Math.pow(Math.max(0, (s - .3) / .7), 2) + (wooden ? .35 : .08) * Math.pow(Math.max(0, (.3 - s) / .3), 2), deep = s => D * (1 - .85 * Math.pow(Math.abs(s - .45) / .55, sail ? 2 : 4));
  const N = 18, rows = [0, .25, .55, .8, 1, 1.12, 1.5, 1.8, 2], place = (s, r) => { const d = deep(s), f = rail(s), z = r <= 1 ? -d * (1 - r) : r <= 1.12 ? (r - 1) * .7 : r <= 1.8 ? .084 + (f - .24 - .084) * (r - 1.12) / .68 : f - .24 + .24 * (r - 1.8) / .2, t = Math.max(0, (z + d) / (f + d)), y = beam(s) * Math.pow(1 - Math.pow(1 - t, kind === 'm' ? 2.4 : 2.8), .85); return [L * (s - .5) + (s > .8 ? (s - .8) / .2 * z * (sail ? .55 : .4) : s < .1 && sail ? (z > 0 ? -.25 * z : 0) : 0), y, z]; };
  const pt = (i, k, side) => { const [x, y, z] = place(i / N, rows[k]); return [x, side * y, z]; }, tone = k => k < 4 ? under : k === 4 ? stripe : k === 7 ? stripe : hull;
  for (const side of [1, -1]) {
    const nor = (i, k) => { const a = pt(Math.max(0, i - 1), k, side), b = pt(Math.min(N, i + 1), k, side), c = pt(i, Math.max(0, k - 1), side), d = pt(i, Math.min(rows.length - 1, k + 1), side), u = b.map((v, q) => v - a[q]), w = d.map((v, q) => v - c[q]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; return n.map(v => -side * v / l); };
    for (let i = 0; i < N; i++) for (let k = 0; k < rows.length - 1; k++) { const q = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]]; if (side > 0) q.reverse(); h.face(G, q.map(([a, b]) => pt(a, b, side)), tone(k), q.map(([a, b]) => nor(a, b))); }
  }
  // Transom, deck and its low bulwark.
  for (let k = 0; k < rows.length - 1; k++) h.face(G, [pt(0, k, 1), pt(0, k, -1), pt(0, k + 1, -1), pt(0, k + 1, 1)], tone(k));
  const drop = kind === 'o' ? .32 : wooden ? .22 : .07, inner = (i, z = 0) => { const [x, y, f] = pt(i, 8, 1); return [x - (i === N ? .08 : 0), Math.max(0, y - .06), f - z]; }, teak = wooden ? 0xb98d5a : 0xe6e3d9;
  for (let i = 0; i < N; i++) {
    const a = inner(i, drop), b = inner(i + 1, drop), A = inner(i), Q = inner(i + 1), m = p => [p[0], -p[1], p[2]], o = pt(i, 8, 1), O = pt(i + 1, 8, 1), cap = wooden ? 0x8a5a32 : 0xdedbd2;
    h.face(G, [m(a), m(b), b, a], teak); h.face(G, [o, A, Q, O], cap, Array(4).fill([0, 0, 1])); h.face(G, [m(o), m(O), m(Q), m(A)], cap, Array(4).fill([0, 0, 1])); h.face(G, [A, a, b, Q], hull); h.face(G, [m(A), m(Q), m(b), m(a)], hull);
  }
  const deck = s => rail(s) - drop, slab = (x0, x1, w0, w1, z0, z1, tint, m = G, lean = 0) => { const P = [[x0, -w0 / 2], [x1, -w1 / 2], [x1, w1 / 2], [x0, w0 / 2]], T = [[x0 + lean * .5, -w0 / 2 * .86], [x1 - lean, -w1 / 2 * .8], [x1 - lean, w1 / 2 * .8], [x0 + lean * .5, w0 / 2 * .86]]; P.forEach((p, i) => h.face(m, [[...p, z0], [...P[(i + 1) % 4], z0], [...T[(i + 1) % 4], z1], [...T[i], z1]], tint)); h.face(m, T.map(p => [...p, z1]), tint); };
  if (sail) {
    const z = deck(.55), k = L / 12; slab(-.8 * k, 3.1 * k, 2 * k, 1.1 * k, z - .1, z + .42 * k, 0xf3f1ea, G, .5 * k); for (const s of [-1, 1]) h.block('glass', rect(1 * k, s * .78 * k, 2.2 * k, .1, -s * .115), z + .12 * k, z + .29 * k); slab(-4.6 * k, -.9 * k, 2 * k, 2.1 * k, z - .06, z + .26 * k, 0xe9e6dd); h.block(G, rect(-2.9 * k, 0, 2.9 * k, 1.2 * k), z + .2 * k, z + .27 * k, 0x9d7850);
    // Fin keel, rudder, propeller shaft.
    const fin = (x, l, t, z0, z1, rake) => { const q = (z, c) => [[x - l / 2 + rake * z, 0], [x - l * .1 + rake * z, -t * c], [x + l / 2 + rake * z, 0], [x - l * .1 + rake * z, t * c]], A = q(z0, 1.3), T = q(z1, 1); A.forEach((p, i) => h.face(G, [[...p, z0], [...A[(i + 1) % 4], z0], [...T[(i + 1) % 4], z1], [...T[i], z1]], under)); h.cover(G, A, z0, under, false); };
    fin(.1 * L / 12, 2.1 * k, .16 * k, -keel, -D * .8, .12); fin(-4.6 * k, .75 * k, .06 * k, -keel * .82, -.05, .05);
    const H = L * 1.18, tall = [.9 * k, 0, z + .3 * k]; h.rod('metal', tall, [.8 * k, 0, z + H], .085 * k, 0xe2e2de, 8, .06 * k); h.rod('metal', [.85 * k, 0, z + 1.35 * k], [-4 * k, 0, z + 1.4 * k], .06 * k, 0xe2e2de, 6); h.rod(G, [.6 * k, 0, z + 1.52 * k], [-3.9 * k, 0, z + 1.5 * k], .13 * k, stripe === 0xe9e6dc ? 0x24426e : stripe, 7, .09 * k);
    for (const y of [-1, 1]) { h.rod('metal', [.75 * k, y * 1.55 * k, deck(.55)], [.82 * k, y * .9 * k, z + H * .55], .008, 0x9a9c9e, 3); h.rod('metal', [.82 * k, y * .9 * k, z + H * .55], [.8 * k, 0, z + H], .008, 0x9a9c9e, 3); h.rod('metal', [.83 * k, 0, z + H * .55], [.82 * k, y * .9 * k, z + H * .55], .02, 0xd8d8d4, 4); }
    h.rod('metal', [L * .49, 0, rail(1) - .05], [.8 * k, 0, z + H * .97], .035 * k, 0xe8e6de, 5); h.rod('metal', [-L * .49, 0, rail(0) - .05], [.8 * k, 0, z + H], .008, 0x9a9c9e, 3);
    railing(h, i => inner(i), [1, 3, 5, 7, 9, 11, 13, 15, 16], .58 * k);
  }
  if (kind === 'm') {
    const z = deck(.5); slab(-3.4, 2.6, 2.7, 2, z - .1, z + 1.2, 0xf6f4ee, G, .9); for (const s of [-1, 1]) h.block('glass', rect(-.6, s * 1.17, 3.9, .1, -s * .04), z + .5, z + .98); h.face('glass', [[2.32, -.82, z + .45], [2.32, .82, z + .45], [1.86, .8, z + 1.12], [1.86, -.8, z + 1.12]]); slab(-3.2, 1.2, 2.5, 2.2, z + 1.2, z + 1.32, 0xf0eee6); slab(-2.4, .6, 1.9, 1.7, z + 1.32, z + 1.85, 0xf4f2ea, G, .25); h.face('glass', [[.42, -.72, z + 1.8], [.42, .72, z + 1.8], [.1, .7, z + 2.2], [.1, -.7, z + 2.2]]); slab(-5.3, -3.5, 2.5, 2.6, z - .05, z + .4, 0xe4e0d6);
    for (const s of [-1, 1]) { h.rod('metal', [-2.4, s * .85, z + 1.4], [-2.9, s * .6, z + 2.9], .035, 0xe5e5e2); } h.rod('metal', [-2.9, -.6, z + 2.9], [-2.9, .6, z + 2.9], .035, 0xe5e5e2); h.rod(G, [-2.9, 0, z + 2.9], [-2.9, 0, z + 3.1], .22, 0xf6f5f0, 10); railing(h, i => inner(i), [9, 11, 13, 15, 16, 17], .6);
    h.block(G, rect(-.6, 0, 7.4, .1), -keel, -.3, under, true); h.block('metal', rect(-4.6, 0, .5, .06), -keel * .95, -.2, 0x8c8f90, true);
  }
  if (kind === 'k') {
    const z = deck(.4); slab(-3, -.7, 1.7, 1.75, z - .05, z + 1.5, 0xf3efe4, G, .12); for (const s of [-1, 1]) h.block('glass', rect(-1.8, s * .83, 1.3, .1), z + .8, z + 1.25); h.block('glass', rect(-.78, 0, .1, 1.1), z + .8, z + 1.25); slab(-3.3, -.4, 1.9, 2, z + 1.5, z + 1.58, stripe); slab(.8, 2.4, 1.3, 1.1, z - .05, z + .32, 0xb0834f);
    h.rod('wood', [.3, 0, z - .1], [.1, 0, z + 4.2], .075, 0xd9b98a, 8, .045); h.rod('wood', [.25, 0, z + .9], [-2.8, 0, z + 1.9], .045, 0xd9b98a, 6); h.block('wood', rect(L * .49, 0, .16, .14), -.3, rail(1) + .45, 0xa87848, true); h.block('wood', rect(-L * .49, 0, .14, .14), -.4, rail(0) + .2, 0xa87848, true); h.block(G, rect(-.1, 0, L * .84, .13), -keel, -.55, under, true);
  }
  if (kind === 'o') { for (const s of [.25, .5, .72]) h.block('wood_paint', rect(L * (s - .5), 0, .26, 2 * beam(s) - .14), rail(s) - .2, rail(s) - .15, stripe, true); h.block(G, rect(-L * .52, 0, .35, .32), rail(0) - .25, rail(0) + .42, 0x2a2d30, true); h.block(G, rect(0, 0, L * .8, .08), -keel, -.25, under, true); }
  // Baulks under the keel; props with their pads along the bilge.
  for (const s of sail ? [-.06, .06] : [-.28, 0, .28]) h.block('wood', rect(L * s, 0, .26, kind === 'o' ? 1 : 1.5), floor - .35, -keel, 0xb29a78);
  if (kind !== 'o') for (const s of [.27, .46, .66]) for (const y of [-1, 1]) { const [px, py, pz] = place(s, .92), foot = [px, y * (py + .55), floor - .1], head = [px, y * (py + .02), pz]; h.rod('metal', foot, head, .04, 0x9c5a3a, 6); h.rod('metal', [px - .32, y * (py + .8), floor - .05], [px, y * (py + .3), (floor + pz) / 2 - .2], .025, 0x9c5a3a, 4); h.rod('metal', [px + .32, y * (py + .8), floor - .05], [px, y * (py + .3), (floor + pz) / 2 - .2], .025, 0x9c5a3a, 4); h.block('wood', rect(px, y * (py - .02), .3, .1), pz - .12, pz + .12, 0xa58a63, true); }
  return h;
}
// Stanchions and two wires along the edge of a deck.
function railing(h, edge, at, z) { for (const y of [1, -1]) { let last; for (const i of at) { const [x, w, f] = edge(i), a = [x, y * w, f - .02], b = [x, y * w, f + z]; h.rod('metal', a, b, .013, 0xd2d3d1, 4); if (last) for (const k of [1, .5]) h.rod('metal', [last[0], last[1], last[2] - z * (1 - k)], [b[0], b[1], b[2] - z * (1 - k)], .007, 0xb9bbba, 3); last = b; } } }

const SHEET = 'plaster';
// A metal shed: posts, ribbed sheets, a low roof of two slopes on a four-sided outline, tall doors.
function shed(h, P, tall, doors, sheet = 0xe9e8e3, roofs = [0xe7e5df]) {
  const zs = P.map(p => ground(...p)), z0 = Math.min(...zs) - 2, z = Math.max(...zs) + tall, len = i => Math.hypot(P[(i + 1) % 4][0] - P[i][0], P[(i + 1) % 4][1] - P[i][1]), k = len(0) < len(1) ? 0 : 1, Q = [0, 1, 2, 3].map(i => P[(i + k) % 4]), mid = (a, b, t = .5) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], rise = Math.min(len(0), len(1)) * .1;
  P.forEach((p, i) => { const q = P[(i + 1) % 4], L = len(i), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], D = (doors[i] || []).map(([t, w, hh]) => ({t: t * L, w, z: Math.max(...zs) + .02, h: hh, leaf: 'dark'})); wall(h, SHEET, p, q, z0, z, sheet, D);
    // Ribs of the sheets, clear of the doors.
    for (let s = .25; s < L - .2; s += .5) if (!D.some(o => Math.abs(o.t - s) < o.w / 2 + .1)) { const x = p[0] + d[0] * s + d[1] * .02, y = p[1] + d[1] * s - d[0] * .02; h.block(SHEET, rect(x, y, .09, .05, Math.atan2(d[1], d[0])), z0, z, sheet); } });
  // Gables close the short sides; the slopes go over by a hand.
  const E = inset(Q, -.35), r0 = mid(E[0], E[1]), r1 = mid(E[3], E[2]), n = Math.max(roofs.length, 1); h.face(SHEET, [[...Q[0], z], [...Q[1], z], [...mid(Q[0], Q[1]), z + rise]], sheet); h.face(SHEET, [[...Q[2], z], [...Q[3], z], [...mid(Q[2], Q[3]), z + rise]], sheet);
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, tint = roofs[i]; h.face(SHEET, [[...mid(E[1], E[2], a), z - .04], [...mid(E[1], E[2], b), z - .04], [...mid(r0, r1, b), z + rise], [...mid(r0, r1, a), z + rise]], tint); h.face(SHEET, [[...mid(E[0], E[3], b), z - .04], [...mid(E[0], E[3], a), z - .04], [...mid(r0, r1, a), z + rise], [...mid(r0, r1, b), z + rise]], tint); }
  for (let t = .02; t < 1; t += .9 / Math.max(len(0), len(1))) for (const [u, v] of [[E[1], E[2]], [E[0], E[3]]]) h.rod(SHEET, [...mid(u, v, t), z - .02], [...mid(r0, r1, t), z + rise + .02], .03, roofs[Math.min(n - 1, Math.floor(t * n))], 4);
  addSolid(P, z + rise);
}
// Colours of the lagoon from its middle to its rim: damp pan, drying mud, salt, the earth around.
const PAN = [[0, 0x5f7078], [.42, 0x74827f], [.64, 0xa3a59c], [.8, 0xe6e4e0], [.92, 0xc9c1b4], [1, 0x8e8478]].map(([t, c]) => [t, new THREE.Color(c)]);
function lagoon(h) {
  const c = LAGOON.reduce(([a, b], [x, y]) => [a + x / LAGOON.length, b + y / LAGOON.length], [0, 0]), loop = soften([...LAGOON].reverse(), 4), rim = resample([...loop, loop[0]], 2.5).slice(0, -1), R = 22, n = rim.length;
  const wave = (x, y) => .5 * Math.sin(x * .19 + 1.4 * Math.sin(y * .13)) + .3 * Math.sin(y * .31 + 2 * Math.sin(x * .17)) + .2 * Math.sin(x * .61 + y * .53);
  const rows = Array.from({length: R + 1}, (_, k) => rim.map((p, i) => { const t = k / R, w = 1 + .05 * wave(p[0], p[1]) * 1.5, x = c[0] + (p[0] - c[0]) * t * w, y = c[1] + (p[1] - c[1]) * t * w, u = k === R ? 1 : Math.max(0, Math.min(.97, t + .13 * wave(x, y))), q = Math.max(1, PAN.findIndex(([s]) => s >= u)), [s0, a] = PAN[q - 1], [s1, b] = PAN[q]; return {p: [x, y, ground(x, y) + (k === R ? .01 : .08)], tint: a.clone().lerp(b, (u - s0) / (s1 - s0)).getHex()}; }));
  const up = [0, 0, 1]; for (let k = 0; k < R; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, Q = [rows[k][i], rows[k + 1][i], rows[k + 1][j], rows[k][j]]; h.face('sand', Q.map(v => v.p), Q.map(v => v.tint), [up, up, up, up]); }
}
export function* build(scene) {
  const h = new Heap('diakofti'), TAN = 0xc9ad8c, PLAIN = 0xeceae4;
  yield; shed(h, WEST, 6.2, {0: [[.3, 6, 5], [.7, 6, 5]], 3: [[.5, 7, 5]]}, PLAIN, [PLAIN, TAN, PLAIN]); shed(h, INLAND, 5.4, {}, PLAIN, [PLAIN]);
  yield; shed(h, MID, 6.6, {0: [[.3, 6, 5.2], [.7, 6, 5.2]]}, PLAIN, [TAN, PLAIN, TAN, TAN, PLAIN]); shed(h, EAST, 4.4, {1: [[.5, 5, 3.8]]}); shed(h, SOUTH, 6.4, {0: [[.3, 6, 5.2], [.7, 6, 5.2]], 3: [[.5, 7, 5.4]]}); shed(h, LOW, 4, {2: [[.5, 5, 3.2]]}, PLAIN, [PLAIN, TAN]);
  const f = Math.max(...OFFICE.map(p => ground(...p))) + .1, open = (t, leaf, w = 1.1, z = 1, hh = 1.1) => ({t, w, z: f + z, h: hh, leaf, tint: 0x2f78b8, sill: leaf === 'window'}); house(h, {pts: OFFICE, foot: f - 3, roof: f + 3, holes: {1: [open(3, 'window'), open(6, 'door', .95, 0, 2.1), open(9, 'window'), open(11.5, 'window')], 0: [open(3, 'window')], 2: [open(3, 'window')]}}); addSolid(OFFICE, f + 3.3);
  yield; lagoon(h);
  world.planted ||= []; world.planted.push(...BEACH);
  yield; for (const [a, b, kind, r, gap] of HEDGES) { const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / gap); for (let i = 0; i <= n; i++) world.planted.push([a[0] + (b[0] - a[0]) * i / n + 1.4 * (hash(i, r, 1) - .5), a[1] + (b[1] - a[1]) * i / n + 1.4 * (hash(i, r, 2) - .5), r * (.75 + .5 * hash(i, r, 3)), 0, 0, 0, kind]); }
  // Drums, baulks and ladders between the boats.
  const boats = fleet(), free = (x, y, r) => inPoly(x, y, YARD) && !boats.some(b => overlap(rect(x, y, r, r), b.P)) && ![...SHEDS, OFFICE].some(S => overlap(rect(x, y, r, r), S));
  yield; for (let i = 0; i < 150; i++) { const x = -370 + 175 * hash(i, 1), y = -3920 + 170 * hash(i, 2), z = ground(x, y), a = 6 * hash(i, 3), k = hash(i, 4); if (!free(x, y, 2.6)) continue; if (k < .35) h.rod('metal', [x, y, z], [x, y, z + .88], .29, [0x2d5f94, 0xa5432f, 0x55584f][i % 3], 14); else if (k < .75) for (let q = 0; q < 6; q++) h.block('wood', rect(x + .04 * q, y + .28 * (q % 3), 2.2, .24, a), z + .22 * Math.floor(q / 3) - .1, z + .22 * Math.floor(q / 3) + .2, 0xb09874, true); else for (const s of [0, 1, 2]) h.rod('metal', [x + s * .5, y, z], [x + s * .5 + .1, y + .2, z + 1.3], .04, 0x9c5a3a, 6); }
  yield; for (const k in SIZE) for (const [v, paint] of HULLS[k].entries()) {
    const mine = boats.filter(b => b.kind === k && b.q % HULLS[k].length === v); if (!mine.length) continue; yield; const model = boat(k, paint), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    // Paint, fittings and glass share the varnish material: one draw for each model.
    const one = new Heap('boat'); for (const m of model.parts.keys()) one.geo('gloss', model.geometry(m), null, m === 'glass' ? 0x141b20 : 0xffffff);
    const mesh = new THREE.InstancedMesh(one.geometry('gloss'), gloss, mine.length);
    mine.forEach((b, i) => { const z = ground(b.x, b.y) + (KEEL[k] + .3) * b.k; mesh.setMatrixAt(i, M.compose(V(b.x, b.y, z), Q.setFromAxisAngle(up, b.a), new THREE.Vector3(b.k, b.k, b.k))); const [L, B] = SIZE[k]; addSolid(rect(b.x, b.y, L * b.k * .92, B * b.k * .8, b.a), z + 1.4); });
    mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); mesh.name = 'diakofti boats';
    // From afar a hull is a box in its paint, a yacht keeps its mast.
    const g = mesh.geometry, [L, B] = SIZE[k], far = new Heap('far boat'); g.computeBoundingBox(); const {min, max} = g.boundingBox; far.block('gloss', rect(0, 0, .86 * L, .8 * B), Math.max(min.y, -.7), 1.1, 0xe9ebea); if (max.y > 6) far.block('gloss', rect(.05 * L, 0, .16, .16), 1.1, max.y, 0xd5d8da);
    const light = new THREE.InstancedMesh(far.geometry('gloss'), gloss, mine.length); light.instanceMatrix.copy(mesh.instanceMatrix); light.computeBoundingSphere(); light.name = 'diakofti far boats'; byDistance(scene, 'diakofti yard', [-285, -3835, 3], [[mesh, 0], [light, 380]], 2400);
  }
  yield; h.build(scene);
}
