// Chora: the square of the town hall, with the houses that frame it, and that of the taverns, against photographs.
import * as THREE from 'three';
import {ground, addSolid} from '../world.js';
import {lights} from '../parts.js';
import {Kit, facade, nearby, grow, along, rect} from '../kit.js';
import * as tavern from '../tavern.js';
import tex from '../../assets/tex/index.js';

// Footprints, counter-clockwise from above.
const HALL = [[-1547.9, -1496.1], [-1548.8, -1501.1], [-1534.6, -1504.5], [-1532.1, -1504.5], [-1530.6, -1496.1], [-1536.5, -1495], [-1536.8, -1497.1]];
const RUBBLE = [[-1549.6, -1505.2], [-1545.6, -1506.6], [-1536.1, -1509.3], [-1534.6, -1504.5], [-1548.8, -1501.1]];
const MANSION = [[-1516.9, -1501.9], [-1509.1, -1503.3], [-1505.7, -1491.8], [-1514.6, -1491.5]];
const QUOINS = [[-1531.7, -1506.9], [-1533, -1513.6], [-1522.4, -1514.2], [-1521.5, -1508.9]];
const SITES = [[-1538.2, -1499.2], [-1543.4, -1505.5], [-1511.5, -1496.7], [-1512.9, -1502.2], [-1527.2, -1510.9]];
export const claims = b => SITES.some(([x, y]) => Math.hypot(b.x - x, b.y - y) < 1.5) || tavern.claims(b);
export const clear = [[[-1534, -1509], [-1514, -1509], [-1513, -1479], [-1537, -1479]], ...tavern.clear];

// A wanted colour as the factor on a matter's mean.
const toned = (name, c) => c.map((v, i) => v / tex[name].mean[i]), lin = hex => new THREE.Color(hex).toArray();
const LIME = [1, .99, .965], SAND = toned('ashlar', [.4, .305, .215]), GREY = toned('trachyte', [.24, .215, .185]), BLUE = lin(0x9cc9d6), PALE = lin(0xb4c0c0), IRON = [.05, .052, .058];

// Walls on an outline with openings by wall, a parapet and a flat roof behind it.
function body(kit, near, P, top, {fronts = {}, wall = 'limewash', col = LIME, stone = 'ashlar', stoneCol = SAND, roof = [1, .96, .88], rise = .45} = {}) {
  P.forEach((p, k) => { const q = P[(k + 1) % P.length], g = Math.min(ground(...p), ground(...q)) - 1; facade(kit, near, p, q, g, top, fronts[k] ?? [], {wall, col, stone, stoneCol}); });
  const inner = grow(P, -.28); P.forEach((p, i) => { const j = (i + 1) % P.length; kit.poly(wall, [[...p, top], [...P[j], top], [...inner[j], top], [...inner[i], top]], col); kit.poly(wall, [[...inner[j], top - rise], [...inner[i], top - rise], [...inner[i], top], [...inner[j], top]], col); }); kit.flat('concrete', inner, top - rise, roof); addSolid(P, top);
}
// Block on a wall between two spots of it, standing out from o0 to o1.
const slab = (kit, name, a, b, t0, t1, z0, z1, o0, o1, col) => { const {d, n} = along(a, b), at = (t, o) => [a[0] + d[0] * t + n[0] * o, a[1] + d[1] * t + n[1] * o]; kit.prism(name, [at(t0, o1), at(t1, o1), at(t1, o0), at(t0, o0)], z0, z1, col, {bottom: true}); };
// Low pediment: a tympanum under two raking mouldings.
function pediment(kit, a, b, t0, t1, z, h, out, stone, col, fill) {
  const {d, n} = along(a, b), at = (t, u, o) => [a[0] + d[0] * t + n[0] * o, a[1] + d[1] * t + n[1] * o, u], m = (t0 + t1) / 2, k = Math.min(.22, h * .4);
  if (fill) kit.poly(...fill, [at(t0, z, 0), at(t1, z, 0), at(m, z + h, 0)]); for (const [p, q] of [[[t0, z], [m, z + h]], [[m, z + h], [t1, z]]]) { const F = [at(...p, out), at(...q, out), at(q[0], q[1] + k, out), at(p[0], p[1] + k, out)]; kit.poly(stone, F, col); kit.poly(stone, [at(p[0], p[1] + k, out), at(q[0], q[1] + k, out), at(q[0], q[1] + k, -.3), at(p[0], p[1] + k, -.3)], col); kit.poly(stone, [at(...q, out), at(...p, out), at(...p, 0), at(...q, 0)], col); }
}
// Cage of iron hoops on a bracket, as on every wall of the square.
function cage(kit, a, b, t, z) {
  const {d, n} = along(a, b), at = o => [a[0] + d[0] * t + n[0] * o, a[1] + d[1] * t + n[1] * o], c = at(.42), turn = Math.atan2(n[1], n[0]); arm(kit, at(.21), z - .1, .42, turn); for (const u of [0, .26, .52, .78]) kit.geo('metal', new THREE.TorusGeometry(.15 + .02 * (u > .7), .012, 5, 14).rotateX(Math.PI / 2), IRON, ...c, z + u);
  for (let k = 0; k < 6; k++) { const q = k * Math.PI / 3; kit.box('metal', c[0] + .15 * Math.cos(q), c[1] + .15 * Math.sin(q), z, .014, .014, .8, q, IRON); } kit.drum('lit', ...c, z + .12, .06, .06, .2, [1, 1, 1], 8, false); lights.push([...at(.6), z + .3]);
}
const arm = (kit, [x, y], z, w, a) => kit.box('metal', x, y, z, w, .03, .03, a, IRON);

// Flag drooping from a white pole that leans out of a wall: nine stripes and the cross, or plain yellow.
export const FOLDS = 8;
export function flag(kit, a, b, t, z, greek) {
  const {d, n} = along(a, b), P = (x, o, u) => [a[0] + d[0] * x + n[0] * o, a[1] + d[1] * x + n[1] * o, u], pole = s => [t, .06 + .3 * s, z + .93 * s], L = 2.5, H = .95;
  for (const [x, o] of [[-.02, 0], [0, .02], [.02, 0], [0, -.02]]) { const y = [[-.02, 0], [0, .02], [.02, 0], [0, -.02]], [x1, o1] = y[(y.findIndex(q => q[0] === x && q[1] === o) + 1) % 4], [t0, p0, u0] = pole(0), [t1, p1, u1] = pole(L), Q = [P(t0 + x, p0 + o, u0), P(t0 + x1, p0 + o1, u0), P(t1 + x1, p1 + o1, u1), P(t1 + x, p1 + o, u1)]; kit.poly('plaster', Q, [.9, .9, .88]); kit.poly('plaster', [...Q].reverse(), [.9, .9, .88]); }
  // Point of the cloth, r down the pole and f along the stripes: it falls more than it flies, in soft folds.
  const at = (r, f) => { const [x, o, u] = pole(L - .06 - H * r); return P(x + .55 * f + .07 * Math.sin(7 * f + 2 * r) * f, o + .05 + .1 * Math.sin(9 * f + 3 * r) * f, u - 1.15 * f + .16 * r * f); }, blue = lin(0x1a4fa3), white = [.92, .92, .92], gold = lin(0xe0b013);
  for (let r = 0; r < 9; r++) for (let c = 0; c < FOLDS; c++) {
    const canton = r < 5 && c < 3, cross = canton && (r === 2 || c === 1), col = !greek ? gold : canton ? cross ? white : blue : r % 2 ? white : blue, Q = [at(r / 9, c / FOLDS), at((r + 1) / 9, c / FOLDS), at((r + 1) / 9, (c + 1) / FOLDS), at(r / 9, (c + 1) / FOLDS)];
    kit.poly('plaster', Q, col); kit.poly('plaster', Q.reverse(), col);
  }
}
// Town hall: three bays between sandstone pilasters, a low pediment, a glazed door under its own.
function townHall(kit, near) {
  const [a, b] = [HALL[3], HALL[4]], {l} = along(a, b), z = Math.max(ground(...a), ground(...b)) + .12, top = z + 8.1, bay = l / 3, W = (m, u, h, w = 1.15) => ({t: (m + .5) * bay, z: z + u, w, h, kind: 'window', col: BLUE, frame: .16, cornice: true, lit: true});
  const north = [1.6, 4.2].map(t => ({t, z: z + 4.7, w: .9, h: 1.5, kind: 'window', col: BLUE, frame: .15}));
  body(kit, near, HALL, top, {fronts: {3: [W(0, .95, 2.05), {t: bay * 1.5, z: z + .04, w: 1.5, h: 2.65, kind: 'window', col: BLUE, frame: .2, lit: true}, W(2, .95, 2.05), W(0, 4.75, 2.1), W(1, 4.75, 2.1), W(2, 4.75, 2.1)], 4: north}});
  for (const t of [.24, bay, 2 * bay, l - .24]) { slab(kit, 'ashlar', a, b, t - .24, t + .24, z - 1, top - .28, 0, .1, SAND); slab(near, 'ashlar', a, b, t - .3, t + .3, z - .8, z + .35, 0, .14, SAND); slab(near, 'ashlar', a, b, t - .3, t + .3, top - .5, top - .28, 0, .15, SAND); }
  slab(kit, 'ashlar', a, b, -.12, l + .12, top - .28, top, -.3, .2, SAND); slab(near, 'ashlar', a, b, 0, l, z + 4.02, z + 4.12, 0, .05, SAND);
  // Tympanum, seen from the square and from behind.
  const {d, n} = along(a, b), at = (t, u, o = 0) => [a[0] + d[0] * t + n[0] * o, a[1] + d[1] * t + n[1] * o, u], rise = 1.05; kit.poly('limewash', [at(0, top), at(l, top), at(l / 2, top + rise)], LIME); kit.poly('limewash', [at(l, top, -.3), at(0, top, -.3), at(l / 2, top + rise, -.3)], LIME); pediment(kit, a, b, -.15, l + .15, top, rise, .2, 'ashlar', SAND);
  [true, false, true].forEach((greek, m) => flag(near, a, b, (m + .5) * bay, z + 4.05, greek));
  // Door case.
  for (const s of [-1, 1]) slab(kit, 'ashlar', a, b, bay * 1.5 + s * 1.08 - .14, bay * 1.5 + s * 1.08 + .14, z - .5, z + 3.1, 0, .16, SAND); slab(kit, 'ashlar', a, b, bay * 1.5 - 1.35, bay * 1.5 + 1.35, z + 3.1, z + 3.32, 0, .24, SAND); pediment(kit, a, b, bay * 1.5 - 1.35, bay * 1.5 + 1.35, z + 3.32, .5, .2, 'ashlar', SAND);
  // Broad worn steps.
  slab(kit, 'ashlar', a, b, bay * .9, bay * 2.1, z - .8, z + .02, 0, 1.3, SAND); slab(kit, 'ashlar', a, b, bay * .75, bay * 2.25, z - .8, z - .13, 0, 1.75, SAND);
  // Its name in iron letters.
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1024; c.height = 128; g.font = '600 104px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#26262a'; g.fillText('ΔΗΜΑΡΧΕΙΟΝ', 512, 68, 1000);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const name = new THREE.Mesh(new THREE.PlaneGeometry(2.7, .34), new THREE.MeshStandardMaterial({map, transparent: true, alphaTest: .3, roughness: .6})), p = at(l / 2, z + 4.38, .03); name.position.set(p[0], p[2], -p[1]); name.rotation.y = Math.atan2(n[0], -n[1]); name.name = 'sign';
  cage(near, a, b, bay * .16 + .42, z + 3.2); cage(near, a, b, l - bay * .16 - .42, z + 3.2); return name;
}
// Old house of bare field stone, its twin window under a carved hood.
function rubbleHouse(kit, near) {
  const [a, b] = [RUBBLE[2], RUBBLE[3]], {l} = along(a, b), z = Math.max(ground(...a), ground(...b)) + .1, top = z + 6.2, m = l * .5, twin = [-.42, .42].map(o => ({t: m + o, z: z + 3.35, w: .62, h: 1.45, arch: true, kind: 'window', col: BLUE, frame: .1}));
  body(kit, near, RUBBLE, top, {wall: 'rubble', col: toned('rubble', [.29, .255, .215]), stone: 'trachyte', stoneCol: GREY, fronts: {2: [...twin, {t: m, z, w: 1.3, h: 2.05, kind: 'window', col: lin(0xe9e9e4), frame: .16}]}});
  slab(kit, 'trachyte', a, b, m - 1.15, m + 1.15, z + 5.1, z + 5.24, 0, .24, GREY); slab(kit, 'trachyte', a, b, m - 1.05, m + 1.05, z + 3, z + 3.16, 0, .2, GREY); for (const s of [-1, 1]) slab(near, 'trachyte', a, b, m + s * .98 - .07, m + s * .98 + .07, z + 3.16, z + 5.1, 0, .13, GREY);
}
// Mansion of the east side: four rows of openings, dark string courses, blind arches over the top windows.
function mansion(kit, near) {
  const [a, b] = [MANSION[3], MANSION[0]], {l} = along(a, b), z = Math.max(ground(...a), ground(...b)) + .1, top = z + 10.9, T = [.14, .32, .5, .7, .87].map(f => f * l), W = (t, u, h, more) => ({t, z: z + u, w: .82, h, kind: 'window', col: PALE, frame: .2, ...more});
  const row = [...T.map((t, i) => W(t, 6.5, 1.45, {lit: i % 2 === 0, kind: i === 3 ? 'shutters' : 'window'})), ...T.map((t, i) => W(t, 4.05, 1.1, {lit: i % 3 === 0})), {t: T[0] + .2, z: z + .05, w: 1.15, h: 2.3, kind: 'door', arch: true, col: BLUE, frame: .22}, {t: T[1] + .3, z: z + .05, w: 1.15, h: 2.3, kind: 'door', arch: true, col: PALE, frame: .22}, {t: T[3], z: z + .05, w: 1, h: 2.15, kind: 'door', col: BLUE, frame: .18}, {t: T[4], z: z + .05, w: .95, h: 2.05, kind: 'window', col: PALE, frame: .18}], side = [.3, .62].flatMap(f => [4.2, 6.7].map(u => W(f * 8.4, u, 1.1, {w: .6, frame: .1})));
  body(kit, near, MANSION, top, {stone: 'trachyte', stoneCol: GREY, fronts: {3: row, 2: side}, rise: .8, roof: [1.5, .8, .55]});
  for (const u of [3.62, 5.75, 8.42]) slab(kit, 'trachyte', a, b, 0, l, z + u, z + u + .1, 0, .06, GREY);
  // Fan of rough voussoirs over each upper window, round a shallow shaded niche.
  const {d, n} = along(a, b), at = (t, u, o) => [a[0] + d[0] * t + n[0] * o, a[1] + d[1] * t + n[1] * o, u], N = 7;
  for (const t of T) {
    const c = z + 8.86, r = .34, ring = (R, q) => [t + R * Math.cos(q), c + R * Math.sin(q)];
    kit.poly('limewash', [at(t - r, z + 8.52, .012), at(t + r, z + 8.52, .012), ...Array.from({length: N + 1}, (_, k) => at(...ring(r, Math.PI * k / N), .012))], LIME.map(v => v * .8));
    for (const s of [-1, 1]) slab(kit, 'trachyte', a, b, t + s * .5 - .17, t + s * .5 + .17, z + 8.52, c, 0, .07, GREY);
    for (let k = 0; k < N; k++) { const p = Math.PI * k / N + .025, q = Math.PI * (k + 1) / N - .025, R = .7 + .07 * (k % 2), F = [ring(R, p), ring(R, q), ring(r, q), ring(r, p)], col = GREY.map(v => v * (.8 + .35 * ((k * 7 % 5) / 5))); kit.poly('trachyte', F.map(([x, u]) => at(x, u, .07)), col); F.forEach((f, i) => { const g = F[(i + 1) % 4]; kit.poly('trachyte', [at(...g, .07), at(...f, .07), at(...f, 0), at(...g, 0)], col); }); }
  }
  for (const t of [.5, l - .5]) cage(near, a, b, t, z + 3.1);
}
// South side: three windows over three between corner stones.
function quoinHouse(kit, near) {
  const [a, b] = [QUOINS[3], QUOINS[0]], {l, d, n} = along(a, b), z = Math.max(ground(...a), ground(...b)) + .1, top = z + 6.9, T = [.22, .5, .78].map(f => f * l), W = (t, u, h, bars) => ({t, z: z + u, w: .92, h, kind: 'window', col: bars ? lin(0x5b4a3c) : PALE, frame: .19, bars, lit: !bars});
  body(kit, near, QUOINS, top, {fronts: {3: [...T.map(t => W(t, 4.1, 1.5)), ...T.map(t => W(t, .95, 1.35, true))]}}); const at = (t, u) => [a[0] + d[0] * t + n[0] * .03, a[1] + d[1] * t + n[1] * .03, u];
  for (const s of [0, 1]) for (let k = 0, u = z; u < top - .6; k++) { const h = .34 + .06 * (k * 5 % 3), w = k % 2 ? .34 : .62, [t0, t1] = s ? [l - w, l + .02] : [-.02, w]; kit.poly('ashlar', [at(t0, u), at(t1, u), at(t1, u + h), at(t0, u + h)], SAND.map(v => v * (.85 + .1 * (k * 7 % 4)))); u += h + .02; } slab(near, 'ashlar', a, b, 0, l, z + 3.3, z + 3.38, 0, .05, SAND);
  for (const t of [l * .36, l * .64]) cage(near, a, b, t, z + 2.9);
}
// Bust on its pillar, by the parapet of the square.
function bust(kit) { const [x, y] = [-1519.5, -1483.5], z = ground(x, y); kit.box('ashlar', x, y, z - .3, 1.3, 1.3, .55, .2, SAND); kit.box('ashlar', x, y, z + .25, .66, .66, 1.75, .2, SAND); kit.box('metal', x, y, z + 2, .5, .3, .28, .2, [.16, .15, .13]); kit.geo('metal', new THREE.SphereGeometry(.17, 16, 12), [.16, .15, .13], x, y, z + 2.52, {s: [1, 1.25, 1.05]}); addSolid(rect(x, y, 1.3, 1.3, .2), z + 2.6); }

export function build(scene) {
  const kit = new Kit(), near = new Kit(); const sign = townHall(kit, near); rubbleHouse(kit, near); mansion(kit, near); quoinHouse(kit, near); bust(near); const inn = new Kit(); tavern.furnish(inn, inn);
  const far = kit.meshes(); far.name = 'chora'; scene.add(far, sign, inn.meshes(), tavern.terrace(), nearby(near, -1528, -1499, ground(-1528, -1499) + 4, 110));
}
