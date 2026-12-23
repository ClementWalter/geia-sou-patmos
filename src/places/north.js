// Northern beaches: Meloi, Agriolivado, Kampos, Lambi, Vagia; and the church of Kampos. Metres, x east, y north.
import * as THREE from 'three';
import {ground, shore, addSolid, blocked, onRoad, inPoly, hash} from '../world.js';
import {lights} from '../parts.js';
import {plantHedges, WALLS} from '../hedges.js';
import {Kit, box, rod, rect, walk, snap, seaward, within, table, parasol, canvas, lounger, taverna, jetty, lowWall, rocks, boulder} from '../beach.js';
import {annunciation, plot} from '../annunciation.js';
import {staged} from '../stage.js';

const BLUE = 0x1b46c8, SEA = 0x2f9fc4, WHITE = 0xf4f3ee, CREAM = 0xe9dfc8;
// Public houses: left end of the front, bearing along it, width, depth; the generated buildings each replaces.
export const TAVERNAS = {
  meloi: {x: -812, y: 734, a: 2.27, w: 15, d: 8, deep: 5, paint: 0x2b6cae, seats: 0x2b6cae, legs: 0x2b6cae, seed: 3, over: [[-828, 733]]},
  agriolivado: {x: -752, y: 2176, a: .72, w: 21, d: 9, deep: 7, paint: 0x3f7f9c, seats: 0xf0ede4, legs: 0xf0ede4, seed: 5, over: [[-735, 2176], [-697, 2202], [-709, 2194]]},
  kampos: {x: 84, y: 3063, a: .52, w: 13, d: 7, deep: 4.2, paint: 0x2f6fb4, seats: BLUE, legs: SEA, seed: 7, over: [[89, 3069]]},
  kamposEast: {x: 277, y: 3152, a: .24, w: 19, d: 10, deep: 6, paint: 0x4a8a6a, seats: 0x8a5a34, legs: 0x8a5a34, seed: 9, over: [[286, 3167], [298, 3173]]},
  lambi: {x: 982, y: 4846, a: 2.62, w: 16, d: 9, deep: 5, paint: BLUE, seats: BLUE, legs: SEA, seed: 11, over: [[967, 4845]]},
  lambiWest: {x: 954, y: 4862, a: 2.6, w: 20, d: 13, deep: 6, paint: 0x2d5f8f, seats: 0x7a4f30, legs: 0x7a4f30, seed: 13, over: [[939, 4860]]},
};
// Drawn shore lines, west to east or south to north; every use brings them to its own distance from the water.
export const STRANDS = {
  meloi: [[-806, 790], [-800, 860], [-778, 915], [-752, 962], [-722, 1002], [-690, 1032], [-655, 1044]],
  agriolivado: [[-772, 2015], [-760, 2060], [-748, 2095], [-722, 2140], [-692, 2170], [-655, 2205], [-612, 2217]],
  kampos: [[22, 2965], [48, 3000], [100, 3042], [155, 3072], [205, 3102], [260, 3122], [325, 3122], [375, 3100]],
  lambi: [[842, 5045], [852, 5000], [880, 4958], [915, 4918], [950, 4893], [985, 4868], [1030, 4846], [1062, 4840]],
  vagia: [[712, 3014], [745, 3026], [790, 3032], [835, 3032], [862, 3022]],
};
const over = [[-698, 3255], ...Object.values(TAVERNAS).flatMap(t => t.over || [])];
export const claims = b => over.some(([x, y]) => Math.hypot(b.x - x, b.y - y) < 4);
export const clear = Object.values(TAVERNAS).map(({x, y, a, w, d, deep}) => rect(x, y, a, -1, w + 1, -d - 1, deep + 8));
clear.push(rect(-776, 2083, .9, -1, 6, -4, 10), plot);
// Nothing grows on the strands: a band along each drawn shore, up to the trees at Agriolivado.
for (const S of Object.values(STRANDS)) for (let k = 1; k < S.length; k++) { const [p, q] = [S[k - 1], S[k]], l = Math.hypot(q[0] - p[0], q[1] - p[1]); clear.push(rect(...p, Math.atan2(q[1] - p[1], q[0] - p[0]), -2, l + 2, ...(S === STRANDS.agriolivado ? [-24, 24] : [-9, 9]))); }

const floors = [];
// Height of a terrace or jetty over a point, or null.
export const top = (x, y) => floors.reduce((m, f) => x > f.x0 && x < f.x1 && y > f.y0 && y < f.y1 && inPoly(x, y, f.pts) ? Math.max(m ?? -99, f.z) : m, null);
const free = (x, y, r = 1) => !onRoad(x, y, r) && !blocked(x, y, ground(x, y), r) && top(x, y) === null;

// Sun beds in pairs under parasols, a row at each distance from the water.
function shaded(kit, x, y, shade, bed, seed, turn = 0) {
  const a = seaward(x, y) + Math.PI / 2 + turn, z = ground(x, y); kit.put(shade, x, y, z, a); addSolid(rect(x, y, a, -.1, .1, -.1, .1), z + 2.1); for (const s of [-1, 1]) { const [[X, Y]] = rect(x, y, a, s * .8, s * .8, .25, .25); kit.small.put(bed, X, Y, ground(X, Y), a + .06 * (hash(seed, 3, s) - .5)); }
}
function beds(kit, line, rows, step, shade, bed) {
  rows.forEach((d, r) => walk(line, step, d).forEach(([x, y], k) => { if (free(x, y, .9)) shaded(kit, x, y, shade(k + 40 * r), bed, k + 40 * r); }));
}
// Umbrellas of Agriolivado: two rows close together along the curve at its left end, open where paths cross to the water. [x, y, number]
const PATHS = [[24, 28.5], [55, 59]];
export function shades() {
  const line = [[-757, 2076], [-752, 2090], [-740, 2115], [-712, 2150]], out = [];
  [11, 6.9].forEach((d, r) => { let next = r; walk(line, .5, d).forEach(([x, y], i) => { const u = i * .5; if (u < next || PATHS.some(([a, b]) => u > a && u < b)) return; next = u + 3.1 + .7 * hash(i, r, 51); out.push([...snap(x, y, d + .7 * (hash(i, r, 52) - .5)), out.length]); }); });
  return out;
}
// Laid tables on the beach itself.
function tables(kit, line, rows, step, paint, legs, seed) {
  rows.forEach((d, r) => walk(line, step, d).forEach(([x, y], k) => { if (!free(x, y, 1.1)) return; const a = seaward(x, y) + Math.PI / 2 + .2 * (hash(k, r, seed) - .5), long = hash(k, r, seed + 1) < .45, z = ground(x, y); kit.small.put(table(paint, legs, WHITE, seed + 10 * k + r, long), x, y, z, a); const u = long ? .75 : .42; addSolid(rect(x, y, a, -u, u, -.42, .42), z + .75); }));
}

function* meloi(kit) {
  taverna(kit, floors, lights, TAVERNAS.meloi);
  // The limed wall behind the sand, open at the paths.
  const S = STRANDS.meloi, gap = (x, y) => onRoad(x, y, .5) || [[-815, 840], [-790, 925], [-703, 1040]].some(p => Math.hypot(p[0] - x, p[1] - y) < 5) || top(x, y) !== null;
  lowWall(kit, S.slice(0, 4), .6, .5, gap, 13); lowWall(kit, [[-724, 1011], [-705, 1027], [-686, 1038], [-664, 1043], [-637, 1036]], .6, .5, gap);
  yield; beds(kit, S.slice(0, 2), [5.5], 6, k => parasol(k), lounger(0xf2f0ea, 0x3f6fa8));
  yield; for (const [x, y, l] of [[-803, 776, 13], [-797, 757, 15]]) { const root = snap(x, y, 1.5), f = seaward(...root); jetty(kit, floors, root, [root[0] + l * Math.cos(f), root[1] + l * Math.sin(f)]); }
  yield; rocks(kit, [[-640, 1042], [-600, 1015], [-565, 1003]], 1.6, 1.4, 3);
}
function* agriolivado(kit) {
  taverna(kit, floors, lights, TAVERNAS.agriolivado);
  yield; for (const [x, y, k] of shades()) if (free(x, y, .9)) shaded(kit, x, y, canvas(0xf6f3ea), lounger(WHITE, k % 3 ? CREAM : WHITE), k, .2 * (hash(k, 7, 53) - .5));
  yield; for (const l of WALLS) lowWall(kit, l, .75, .45, (x, y) => onRoad(x, y, .6) || !free(x, y, .3));
  // Timber bar at the end of the road.
  const x = -776, y = 2083, a = .9, z = ground(x, y) + .05; kit.put([['wood', box(5, 2.5, 3, 2.5, 1.25, -1.5), 0xd9c2a0], ['wood', box(5.4, .12, 5.6, 2.5, 2.62, -.6), 0xb89572], ['wood', box(4.2, 1.05, .5, 2.5, .52, .3), 0xc9a878], ['paint', box(4.6, .06, .7, 2.5, 1.08, .3), WHITE], ...[.1, 4.9].map(u => ['wood', rod(.06, 2.6, u, 1.3, 2), 0xa58762])], x, y, z, a); addSolid(rect(x, y, a, 0, 5, -3, .6), z + 2.6);
  const root = snap(-697, 2161, 2), f = Math.atan2(2150.6 - 2157.5, -686 + 693.5); jetty(kit, floors, root, [root[0] + 14 * Math.cos(f), root[1] + 14 * Math.sin(f)], 1.9);
  yield; rocks(kit, [[-600, 2213], [-560, 2205], [-535, 2195]], 1.7, 1.5, 5);
}
function* kampos(kit) {
  taverna(kit, floors, lights, TAVERNAS.kampos); yield; taverna(kit, floors, lights, TAVERNAS.kamposEast);
  yield; tables(kit, [[88, 3035], [122, 3055]], [12, 15], 3.4, BLUE, SEA, 21);
  yield; beds(kit, [[52, 3003], [88, 3035]], [6, 10.5], 5, k => parasol(k), lounger(WHITE, 0x2f6fb4)); yield; beds(kit, [[268, 3123], [318, 3123]], [7, 12, 17], 5.2, k => parasol(k), lounger(0xc9a878, CREAM));
  const root = snap(156, 3067, 2), f = Math.atan2(3048.8 - 3065.2, 167.6 - 157); jetty(kit, floors, root, [root[0] + 20 * Math.cos(f), root[1] + 20 * Math.sin(f)], 2);
  yield; rocks(kit, [[30, 2950], [58, 2905], [66, 2870]], 1.6, 1.8, 7); yield; rocks(kit, [[398, 3050], [396, 3010], [388, 2965]], 1.6, 1.8, 8);
}
// Wind turbine: tapered mast, nacelle, three twisted blades.
function turbine(kit, x, y, turn) {
  const H = 55, R = 17, blade = new THREE.CylinderGeometry(.12, .75, R, 10, 6), P = blade.attributes.position; blade.scale(1, 1, .28); for (let i = 0; i < P.count; i++) { const t = P.getY(i) / R + .5, q = .5 * (1 - t), u = P.getX(i), v = P.getZ(i); P.setXYZ(i, u * Math.cos(q) - v * Math.sin(q), P.getY(i) + R / 2 + .8, u * Math.sin(q) + v * Math.cos(q)); } blade.computeVertexNormals();
  kit.put([['paint', rod(1.5, H + 2, 0, H / 2 - 1, 0, 0, 0, 20, .85), 0xf3f4f4], ['paint', box(1.9, 2, 5, 0, H + .9, -.6), 0xf3f4f4], ['paint', new THREE.SphereGeometry(1, 14, 10).translate(0, H + .9, 2.2), 0xf3f4f4], ...[0, 1, 2].map(k => ['paint', blade.clone().rotateZ(turn + k * 2 * Math.PI / 3).translate(0, H + .9, 2.4), 0xf3f4f4])], x, y, ground(x, y), Math.PI); addSolid(rect(x, y, 0, -1.4, 1.4, -1.4, 1.4), ground(x, y) + H);
}
function* lambi(kit, scene) {
  taverna(kit, floors, lights, TAVERNAS.lambi); yield; taverna(kit, floors, lights, TAVERNAS.lambiWest);
  yield; tables(kit, [[942, 4900], [976, 4874]], [7.5, 11], 3.3, BLUE, SEA, 31); yield; beds(kit, [[905, 4925], [930, 4905]], [8], 6, k => parasol(k), lounger(WHITE, 0x2f6fb4));
  // Old landing slab, cracked across and sunk at its head.
  const [x, y] = snap(984, 4872, 4), f = seaward(x, y), z = ground(x, y) + .1; [[0, 6.5, .03, 0], [6.6, 6, .1, -.2]].forEach(([u, l, dip, low]) => { const X = x + u * Math.cos(f), Y = y + u * Math.sin(f); kit.put([['concrete', box(l, .55, 3.4, l / 2, -.28 + low, 0, .02, 0, -dip), 0xe4e0d6]], X, Y, z, f); floors.push({pts: rect(X, Y, f, 0, l, -1.7, 1.7), z: z + low - dip * l / 2}); });
  yield; for (const [u, v, r] of [[4, 2, .5], [6.6, -1.9, .7], [9, 2.1, .6], [12.9, .9, .8], [12.6, -1, .6]]) { const [[X, Y]] = rect(x, y, f, u, u, v, v); kit.put([['rock', boulder(Math.round(u) % 5), 0xe9dfd0]], X, Y, Math.max(ground(X, Y), -.7) + r * .3, u, r); }
  yield; rocks(kit, [[1068, 4838], [1100, 4840], [1140, 4848], [1180, 4842]], 1.2, 2, 11); yield; rocks(kit, [[836, 5075], [850, 5108], [868, 5140]], 1.6, 1.6, 12);
  const far = new Kit('north-turbines'); turbine(far, 606.5, 5818.5, .35); turbine(far, 728.4, 5894.7, 1.1); scene.add(far.group());
}
function* vagia(kit) {
  rocks(kit, [[712, 3008], [692, 2996], [668, 2975], [655, 2940]], 1.3, 1.7, 13); yield; rocks(kit, [[862, 3018], [884, 2996], [902, 2970], [906, 2935]], 1.1, 1.8, 14);
}

// The church parks a car, the hedges run over the whole island, the walls of the fields stop at Agriolivado.
export function early(scene) { plantHedges(); for (const _ of beach(scene, 'agriolivado', agriolivado, -730, 2110)); for (const _ of beach(scene, 'church', (kit, scene) => annunciation(kit, floors, lights, scene), -698, 3256)); }
export const jobs = scene => [['meloi', meloi, -760, 930], ['kampos', kampos, 190, 3080], ['lambi', lambi, 960, 4880], ['vagia', vagia, 790, 3010]].map(([name, f, x, y]) => ({x, y, reach: 250, work: late => staged(scene, scene => beach(scene, name, f, x, y), late)}));
function* beach(scene, name, f, x, y) {
  const kit = new Kit('north-' + name), add = Array.prototype.push;
  floors.push = (...list) => { for (const q of list) { const xs = q.pts.map(p => p[0]), ys = q.pts.map(p => p[1]); add.call(floors, Object.assign(q, {x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys)})); } return floors.length; };
  yield* f(kit, scene) ?? []; yield; scene.add(within(kit.group(), x, y, 1400)); yield; scene.add(within(kit.small.group(), x, y, 600));
}
