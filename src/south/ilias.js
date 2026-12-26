// Profitis Ilias, the summit: the domed chapel in its limed court, and the stair winding up between two whitewashed walls.
import * as THREE from 'three';
import {V, ground, world, addSolid, inPoly, hash} from '../world.js';
import {relaid} from '../roads.js';
import {buildTufts} from '../plants.js';
import {Heap, house, rect, limedWall, barrier, outcrop, rubble, strew, resample} from './shape.js';

const LIME = 0xfcfaf4;
// The dark weathered rock of the summit, and the tone of the walls beside the path: lime gone grey.
const ROCK = 0x8a8781, GREY_LIME = 0xaaa293, GREY_STONE = [.56, .52, .46];
// Where the view to Chora is photographed from, the way it looks (a unit vector), and the height it looks at 1080 m off.
const EYE = [-2009, -2462], WAY = [.573, .819], AIM = [190, 1080];
/* What stands in the foreground of that view: broken crags, most of them on the left, and the round dome of a dark bush.
   Each mass is [metres ahead, metres to the right, top under the line of sight, half width]. */
function foreground() {
  const eye = ground(...EYE) + 1.7, at = (d, side) => [EYE[0] + WAY[0] * d + WAY[1] * side, EYE[1] + WAY[1] * d - WAY[0] * side];
  const top = (d, drop) => eye - d * (eye - AIM[0]) / AIM[1] - drop;
  // Small weathered blocks heaped on a mass, higher in its middle, so that its outline is jagged.
  const rocks = [[44, -5.3, 2.1, 1.5], [46, -3.6, 2.8, 1.1], [44, 5.3, 1.7, .8]].flatMap(([d, side, drop, half], m) => Array.from({length: 26}, (_, i) => {
    const u = 2 * hash(i, m, 41) - 1, deep = Math.floor(i / 9), r = .42 + .5 * hash(i, m, 42) + .25 * deep, tall = .65 + .7 * hash(i, m, 43), [x, y] = at(d + 1.6 * (hash(i, m, 44) - .5), side + u * half * (1 + .3 * deep));
    return [x, y, r, tall, top(d, drop + .9 * deep + 1.1 * u * u + .3 * hash(i, m, 45)) - r * tall]; }));
  // [metres ahead, metres to the right, top under the line of sight, radius]
  const bushes = [[47, -.3, 1.7, 2.3], [46, -1.9, 2.5, 1.8], [46, 1.4, 2.4, 1.9], [45, -.4, 3, 2.2]].map(([d, side, drop, r]) => { const [x, y] = at(d, side); return [x, y, top(d, drop) - 1.1 * r, r, 'mastic', [.5, .58, .48]]; });
  return {rocks, bushes};
}
// Level of the court, a step above the highest ground under it.
let COURT = 0;
// Feet of the two walls of the stair, from the car park to the door of the court.
const OUTER = [[-2036.9, -2560.5], [-2036.4, -2566.2], [-2034.5, -2572.5], [-2031.4, -2578.2], [-2024.9, -2584], [-2021.4, -2585], [-2013.8, -2588.9], [-2010.8, -2589.9], [-2006.8, -2590.4], [-2002.6, -2588.6], [-2000, -2584.6], [-1999.3, -2580.8]];
const INNER = [[-2033.6, -2561.4], [-2032.6, -2566.6], [-2030, -2572.4], [-2027.2, -2576.4], [-2023, -2579.4], [-2020, -2580.6], [-2013, -2584.4], [-2010, -2585.4], [-2006.6, -2585.6], [-2004.4, -2584.6], [-2003.2, -2582.8], [-2002.9, -2580.6]];
const YARD = [[-1996, -2581], [-1986.8, -2581], [-1982.2, -2578.6], [-1978.3, -2575.1], [-1976, -2567], [-1978, -2563], [-1981, -2559.6]];
// The court, the flight that climbs to it along its west side, and the platform under the rooms.
const FLIGHT = [[-2002.6, -2580.8], [-1999.6, -2580.8], [-1999.6, -2567], [-2002.6, -2567]], TERRACE = [[-1999.6, -2580.6], [-1986.4, -2580.6], [-1982.6, -2560.2], [-2002.6, -2560.2], [-2002.6, -2567], [-1999.6, -2567]];
const NAVE = rect(-1991.3, -2569, 8.4, 5), ROOMS = [[-2002.4, -2564], [-1983.4, -2564], [-1982.7, -2560.3], [-2002.4, -2560.3]];
// The path from Chora up to the foot of the stair, and what lies beside its last bend.
const PATH = [[-2013.2, -2449], [-2014.8, -2458], [-2013.9, -2469], [-2010.3, -2479], [-2015.8, -2498], [-2018.9, -2518], [-2024.4, -2532], [-2033.2, -2557]];
const beside = k => PATH.map(([x, y], i) => { const a = PATH[Math.max(0, i - 1)], b = PATH[Math.min(PATH.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x - (b[1] - a[1]) / l * k, y + (b[0] - a[0]) / l * k]; });
export const claims = b => !!b.church && Math.hypot(b.x + 2000, b.y + 2558) < 12;
export const clear = [[...OUTER, [-1996, -2582], [-1986, -2582], [-1981, -2579], [-1977, -2575.5], [-1975, -2567], [-1980, -2558], [-2004, -2558.5], ...[...INNER].reverse()], [...beside(14), ...beside(-7).reverse()]];
// Mastic by the last bend: [x, y, radius].
const THICKET = [[-2008.4, -2489.6, 1.5], [-2007.6, -2486.4, 1.3], [-2010.2, -2487.6, 1.2], [-2004.4, -2486.2, 1.4], [-2003, -2489.6, 1.1], [-2017.4, -2482.2, 1.2], [-2008.6, -2512, 1.4], [-2014.6, -2528, 1.3], [-2024.5, -2512, 1.2]];
let treads = [];
// Steps of the stair, each level, from edge to edge: [{pts, z}].
function climb() {
  const n = 56, mark = L => { const R = resample(L, .4), s = [0]; for (let i = 1; i < R.length; i++) s.push(s[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1])); return t => { const d = t * s[s.length - 1]; let i = 1; while (i < s.length - 1 && s[i] < d) i++; const k = Math.min(1, (d - s[i - 1]) / (s[i] - s[i - 1])); return [R[i - 1][0] + (R[i][0] - R[i - 1][0]) * k, R[i - 1][1] + (R[i][1] - R[i - 1][1]) * k]; }; };
  const a = mark(OUTER), b = mark(INNER), out = []; let z = -1e9;
  for (let i = 0; i < n; i++) { const pts = [a(i / n), a((i + 1) / n), b((i + 1) / n), b(i / n)]; if (Math.abs(pts[0][0] - pts[2][0]) + Math.abs(pts[0][1] - pts[2][1]) < .1) continue; z = Math.max(z, ...pts.map(p => ground(...p) + .1)); out.push({pts, z}); }
  // Low steps before the first one, down to the ground at the foot.
  const z0 = out[0].z, d = [0, 1].map(k => (OUTER[0][k] - OUTER[1][k] + INNER[0][k] - INNER[1][k]) / 2), l = Math.hypot(...d), front = k => [OUTER[0], INNER[0]].map(p => p.map((v, q) => v + .5 * k * d[q] / l)), feet = Math.min(...front(0).map(p => ground(...p)));
  for (let k = 1; k <= 5 && z0 - .3 * k > feet; k++) { const [p, q] = front(k), [p1, q1] = front(k - 1); out.unshift({pts: [p, p1, q1, q], z: z0 - .3 * k}); }
  const last = out[out.length - 1].z, m = 9; for (let i = 0; i < m; i++) { const y0 = -2580.8 + 13.8 * i / m, y1 = -2580.8 + 13.8 * (i + 1) / m; out.push({pts: [[-1999.6, y0], [-1999.6, y1], [-2002.6, y1], [-2002.6, y0]], z: last + (COURT - last) * (i + 1) / m}); }
  return out;
}
const at = (L, i, h) => L.map(([x, y]) => { let best = 1e9, z = 0; for (const t of treads) for (const p of t.pts) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < best) { best = d; z = t.z; } } return [x, y, z + h]; });
// Height of the paving at a point, or null off it.
export function top(x, y) {
  if (x < -2038 || x > -1982 || y < -2592 || y > -2557) return null;
  if (inPoly(x, y, TERRACE)) return COURT; const t = treads.find(t => inPoly(x, y, t.pts)); return t ? t.z : null;
}
export function build(scene) {
  COURT = Math.max(...Array.from({length: 77}, (_, k) => ground(-1999.6 + 1.5 * (k % 11), -2580.6 + 2.9 * Math.floor(k / 11)))) + .5; treads = climb(); const h = new Heap('ilias');
  // The mapped steps follow the stair as it is modelled, under its paving.
  for (const r of world.roads) if (r.k === 'steps' && Math.hypot(r.p[0] + 2034.8, r.p[1] + 2562.9) < 1) r.p = OUTER.flatMap(([x, y], i) => [(x + INNER[i][0]) / 2, (y + INNER[i][1]) / 2]); relaid();
  // Trodden earth held by a row of rough stones at every step; squared stone on the last flight.
  const stones = [], way = []; treads.forEach(({pts, z}, i) => {
    const earth = i < treads.length - 9; h.block(earth ? 'soil' : 'ashlar', pts, Math.min(...pts.map(p => ground(...p)), z) - .4, z, earth ? 0xb3b9be : 0xf4ead8); if (!earth || i && treads[i - 1].z > z - .05) return;
    const [a,,, b] = pts, n = Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / .2); for (const low of [0, .15]) for (let k = 1; k < n; k++) { const t = (k + .5 * (hash(i, k, low * 100) - .5)) / n; stones.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z - .055 - low, .125 + .045 * hash(i, k, 2 + low * 100), Math.atan2(b[1] - a[1], b[0] - a[0])]); }
  });
  [at(OUTER, 0, .82), at(INNER, 0, .78)].forEach((L, i) => { limedWall(h, L, .62, i + 1, {stones}); for (const b of barrier(L, .6)) addSolid(b.pts, b.z); }); rubble(scene, 'ilias', stones, {tone: [.98, .94, .88]});
  // The same limed walls lead up to it from the last bend of the path; the slope below them lies open to the view of Chora.
  [[1.75, 3], [-1.75, 5]].forEach(([k, from], i) => { const L = beside(k).slice(from).map(([x, y]) => [x, y, ground(x, y) + .72]); limedWall(h, L, .6, 11 + i, {stones: way, faces: [Math.sign(k)], coat: ['plaster_old', GREY_LIME]}); for (const b of barrier(L, .6)) addSolid(b.pts, b.z); }); rubble(scene, 'ilias', way, {tone: GREY_STONE});
  // Thorn cushions crowd the slope inside the bend of the stair: [x, y, radius, , , , kind].
  const bend = [...INNER, [-2005, -2561]]; world.planted ||= [];
  for (let i = 0; i < 34; i++) for (let j = 0; j < 28; j++) { const x = -2034 + .98 * (i + .9 * hash(i, j, 21)), y = -2586 + .98 * (j + .9 * hash(i, j, 22)), q = hash(i, j, 23); if (q < .74 && inPoly(x, y, bend) && !treads.some(t => inPoly(x, y, t.pts))) world.planted.push([x, y, .35 + .5 * q, 0, 0, 0, q < .4 ? 'spurge' : q < .54 ? 'twigs' : 'thyme']); }
  // Dark mastic bushes and cushions between grey boulders, on both sides of the path.
  THICKET.forEach(p => world.planted.push([...p, 0, 0, 0, 'mastic']));
  for (const [k, far] of [[1, 13], [-1, 6]]) for (let d = 2.6; d < far; d += 1.15) beside(k * d).slice(1).forEach(([x, y], i, L) => { const q = L[i + 1]; if (!q) return; const n = Math.round(Math.hypot(q[0] - x, q[1] - y) / 1.15); for (let j = 0; j < n; j++) { const t = (j + .8 * hash(i, j, d * k)) / n, X = x + (q[0] - x) * t, Y = y + (q[1] - y) * t, r = hash(j, i, 7 + d * k); if (r < .6 && THICKET.every(([a, b, c]) => Math.hypot(a - X, b - Y) > c)) world.planted.push([X, Y, .3 + .6 * r, 0, 0, 0, r < .28 ? 'spurge' : r < .42 ? 'twigs' : 'thyme']); } });
  h.cover('paving', TERRACE, COURT, 0xfff4e4);
  // Limed retaining walls and parapets of the court; the flight opens into it at its north end.
  const para = (L, w = .4) => { const P = L.map(([x, y]) => [x, y, COURT + .95]); limedWall(h, P, w, 7, {body: 'limewash', tint: LIME}); for (const b of barrier(P, w)) addSolid(b.pts, b.z); };
  para([[-2002.75, -2580.9], [-2002.75, -2564]].reverse()); para([[-1999.6, -2568], [-1999.6, -2580.8], [-1986.3, -2580.8], [-1983.4, -2564]]);
  limedWall(h, YARD.map(([x, y]) => [x, y, Math.max(ground(x, y), ground(x + .6, y)) + .85]), .5, 9); for (const b of barrier(YARD.map(([x, y]) => [x, y, ground(x, y) + .9]))) addSolid(b.pts, b.z);
  // Rooms of the monks along the north side.
  const foot = Math.min(...ROOMS.map(p => ground(...p))) - 2.5, wood = 0x6b4a33, open = (t, w, hh, z, leaf, tint = 0x3d6f8f) => ({t, w, z: COURT + z, h: hh, leaf, tint, sill: leaf === 'window'});
  house(h, {pts: ROOMS, foot, roof: COURT + 2.9, par: .25, tint: LIME, holes: {0: [open(4.6, .95, 2, .02, 'door'), open(6.6, .7, .8, 1.1, 'window'), open(9.6, .95, 2, .02, 'door'), open(15.6, .95, 2, .02, 'door'), open(17.4, .7, .8, 1.1, 'window')], 2: [open(4, .6, .7, 1.2, 'window'), open(10, .6, .7, 1.2, 'window'), open(15, .6, .7, 1.2, 'window')]}}); addSolid(ROOMS, COURT + 3.1);
  chapel(h, wood); addSolid(NAVE, COURT + 4); h.build(scene);
  const around = [...strew(-1992, -2549, 11, 20, 2.1, 21), ...strew(-1976, -2550, 9, 14, 1.8, 22), ...strew(-2010, -2570, 6, 9, 1.1, 23), ...strew(-2027, -2590, 5, 8, 1.7, 24), ...strew(-2016, -2595, 6, 9, 1.9, 25), ...strew(-1990, -2592, 9, 12, 1.5, 26), ...strew(-1968, -2572, 8, 10, 1.4, 27), ...strew(-2038, -2580, 5, 7, 1.2, 28), ...strew(-1985, -2530, 14, 16, 2.2, 29), [-2006.2, -2491.9, 1.35, 1], [-2004.7, -2490, 1.4, .9], [-2008, -2492.6, .8, .7], [-2005, -2493.6, 1, .7], ...strew(-2001.5, -2496, 3, 5, 1.6, 30), ...strew(-2015.6, -2485.5, 2.4, 6, 1.9, 31), ...strew(-2007, -2520, 6, 10, 1.9, 32), ...strew(-2027, -2515, 4, 7, 1.7, 33)];
  outcrop(scene, 'ilias', around.filter(([x, y, r]) => top(x, y) === null && [...OUTER, ...INNER, ...YARD, ...resample(beside(1.75), 1), ...resample(beside(-1.75), 1), ...resample(PATH, 1)].every(([a, b]) => Math.hypot(a - x, b - y) > r * 1.3 + .3)), 'boulder', ROCK, true);
  const front = foreground(); outcrop(scene, 'ilias view', front.rocks, 'boulder', ROCK, true); buildTufts(front.bushes);
}
// A nave lying east, its apse, a dome on a drum, the bell in its arch over the door.
function chapel(h, wood) {
  const roof = COURT + 3.3, [cx, cy] = [-1991.3, -2569];
  house(h, {pts: NAVE, foot: COURT - .3, roof, par: .16, tint: LIME, holes: {3: [{t: 2.5, w: 1.05, z: COURT + .12, h: 2, leaf: 'double', tint: wood, frame: 0xd9cdb8}], 0: [{t: 2.4, w: .45, z: COURT + 1.6, h: .75, leaf: 'window', tint: wood}, {t: 6, w: .45, z: COURT + 1.6, h: .75, leaf: 'window', tint: wood}], 2: [{t: 3.6, w: .45, z: COURT + 1.6, h: .75, leaf: 'window', tint: wood}]}}); h.block('ashlar', rect(cx - 4.45, cy, .5, 1.5), COURT - .2, COURT + .12, 0xd6cbb8);
  const M = (x, y, z) => new THREE.Matrix4().makeTranslation(V(x, y, z)), turned = (P, n = 32) => new THREE.LatheGeometry(P.map(p => new THREE.Vector2(...p)), n);
  h.geo('limewash', new THREE.CylinderGeometry(1.5, 1.52, 2.6, 24, 1, false, 0, Math.PI), M(cx + 4.15, cy, COURT + 1.3), LIME); h.geo('limewash', turned([[1.6, 0], [1.6, .08], [1.2, .5], [.6, .8], [0, .88]], 24), M(cx + 4.15, cy, COURT + 2.6), LIME);
  h.geo('limewash', turned([[1.72, 0], [1.7, 1.02], [1.84, 1.06], [1.85, 1.18], [1.74, 1.24], [1.68, 1.55], [1.5, 1.98], [1.2, 2.36], [.8, 2.62], [.36, 2.76], [0, 2.8]]), M(cx + .6, cy, roof), LIME);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + .39, p = [cx + .6 + 1.7 * Math.cos(a), cy + 1.7 * Math.sin(a)]; h.block('glass', rect(...p, .05, .26, a), roof + .3, roof + .85); }
  const cross = (x, y, z, s) => { h.block('metal', rect(x, y, .06 * s, .06 * s), z, z + 1.1 * s, 0xdad8d2); h.block('metal', rect(x, y, .06 * s, .62 * s), z + .66 * s, z + .73 * s, 0xdad8d2, true); };
  cross(cx + .6, cy, roof + 2.75, 1);
  // Bell wall: two piers, a round arch and a gabled head.
  const bx = cx - 3.95, z = roof + .1; for (const s of [-1, 1]) h.block('limewash', rect(bx, cy + s * .72, .42, .44), z, z + 1.15, LIME);
  const arch = new THREE.Shape(); arch.moveTo(-.94, 0); arch.lineTo(-.5, 0); arch.absarc(0, 0, .5, Math.PI, 0, true); arch.lineTo(.94, 0); arch.lineTo(.94, .55); arch.lineTo(0, 1.05); arch.lineTo(-.94, .55); arch.closePath();
  h.geo('limewash', new THREE.ExtrudeGeometry(arch, {depth: .42, bevelEnabled: false, curveSegments: 10}).translate(0, 0, -.21).rotateY(Math.PI / 2), M(bx, cy, z + 1.15), LIME); cross(bx, cy, z + 2.15, .7);
  h.geo('metal', turned([[.24, 0], [.2, .08], [.15, .25], [.12, .36], [.03, .4], [0, .4]], 16), M(bx, cy, z + .85), 0xa88448); h.rod('metal', [bx, cy - .5, z + 1.27], [bx, cy + .5, z + 1.27], .025, 0x8a8a86);
}
