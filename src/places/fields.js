// Fields behind Agriolivado and Meloi, drawn on the aerial photo: dry-stone and limed walls, terraces, ploughed earth, stubble, olives and vines in rows.
import * as THREE from 'three';
import {ground, world, addSolid, inPoly, onRoad, blocked, hash, segDist, shore} from '../world.js';
import {Heap, limedWall, barrier, resample, byDistance} from '../south/shape.js';

// Walls of loose stone.
export const DRY = [
  [[-931.6, 2272], [-911.6, 2235], [-894.1, 2201.3], [-878.9, 2174.2], [-869.8, 2148.1]],
  [[-910.8, 2234.2], [-880.8, 2241.1], [-844.4, 2253.9], [-807.9, 2265.5], [-775.3, 2273.7]],
  [[-771.7, 2266.5], [-783.4, 2234.6], [-791.4, 2218.6], [-793.2, 2160.8], [-795.6, 2108.2], [-801.9, 2097.5]],
  [[-801.9, 2097.5], [-844, 2100.3], [-850.8, 2106.7]],
  [[-849, 2324.7], [-811.5, 2300.8], [-775.5, 2280.8]],
  [[-756.7, 2266.9], [-737.9, 2296.3], [-714, 2333.8]],
  [[-854, 2033], [-838.3, 2037.4], [-820, 2040.5]],
  [[-860.9, 1906.7], [-821.9, 1919.6], [-812.8, 1923.8], [-791.1, 1945.5], [-771.2, 1985.4]],
  [[-893.2, 1887.4], [-881.7, 1898.3], [-870, 1901.2]],
  [[-968.1, 2264.9], [-939.8, 2284.1], [-905.5, 2325.8]],
  [[-843.9, 1089.2], [-850.2, 1069.5], [-850.9, 1061.6], [-852.1, 1034.2]],
  [[-771.5, 1085.4], [-752.8, 1046.8], [-738.4, 1021.8]],
  [[-798.4, 1069], [-768.3, 1040.5], [-744.2, 1017.7]],
  [[-492.7, 548.7], [-514.7, 528.9], [-546.0, 499.2], [-556.7, 476.5], [-564.2, 457.0], [-571.6, 434.4], [-579.1, 411.7]],
];
// Walls under a coat of lime, most of them holding the terraces of Meloi.
export const LIMED = [
  [[-738.2, 1933.8], [-727.2, 1915.7], [-716.3, 1902.9]],
  [[-793.4, 1134.6], [-782.9, 1144.7], [-771.4, 1153.8], [-760, 1163.9], [-740.7, 1172.2], [-729.1, 1177.5], [-719.3, 1178.1], [-706.4, 1171.2]],
  [[-747.8, 1146.2], [-738.1, 1150.8], [-728.8, 1153.8]],
  [[-725.2, 1144.9], [-706.5, 1137], [-682.7, 1125], [-667.7, 1114.3]],
  [[-796.1, 1128.3], [-770.7, 1128.4], [-742.5, 1131.1]],
  [[-779.9, 1108.6], [-760.5, 1110.7], [-736.2, 1115.7], [-711.5, 1106.6], [-691.6, 1096.4], [-675.7, 1086.1], [-651.8, 1070.7]],
  [[-773.6, 1090.6], [-750.2, 1092.8], [-729.8, 1097.3]],
  [[-675.1, 1063.6], [-659.4, 1063.5], [-641.6, 1054.8]],
  [[-810.4, 1078.4], [-794.6, 1074], [-775.2, 1077.5], [-775.5, 1089.2]],
  [[-830.3, 1056.4], [-828.9, 1040.8], [-825.1, 1031.1], [-824.3, 1003.8], [-826.6, 994.9]],
  [[-903.8, 994.7], [-886.5, 1004], [-871.2, 1016.1], [-851.8, 1021.6]],
];
// Ground of the fields: [matter, tint, outline].
export const FIELDS = [
  ['soil', 0xc8a490, [[-915.5, 2307.1], [-889.4, 2313.1], [-886.6, 2279], [-878.2, 2242.5], [-910.9, 2237.6], [-926, 2262.1]]],
  ['soil', 0xc4a692, [[-856.7, 2317.9], [-846.3, 2320.9], [-787.3, 2277.9], [-821.1, 2267.7], [-849.9, 2264.3]]],
  ['dry_grass', 0xdcd4c2, [[-841.5, 2246.1], [-773.9, 2270.3], [-783.3, 2232], [-793.3, 2213.3], [-794.3, 2108.2], [-816.6, 2106.3], [-845.5, 2106.8], [-848.9, 2133], [-822.9, 2144.2], [-822.5, 2175.7], [-839.8, 2185.8]]],
  ['soil', 0xd4bca8, [[-905.5, 2233.8], [-871.5, 2238.7], [-870.2, 2191.5], [-882, 2191.1]]],
  ['soil', 0xd2c0aa, [[-867.6, 2240.1], [-842.8, 2245.6], [-841.8, 2208], [-866.8, 2208.6]]],
  ['dry_grass', 0xc4c49c, [[-769.6, 1087.4], [-729.7, 1093.4], [-709, 1087.1], [-675.1, 1062.7], [-665, 1052.2], [-690.2, 1043.7], [-722.7, 1019.3], [-734.5, 1020], [-752.9, 1048.8]]],
  ['dry_grass', 0xc6bea8, [[-824.9, 1073.1], [-810.3, 1075.5], [-796.4, 1067.1], [-768.2, 1038.6], [-745.1, 1014.8], [-778.7, 993.3], [-807.9, 991.5], [-821.9, 999.9], [-823.7, 1031.1]]],
  ['dry_grass', 0xdad4ca, [[-910.3, 1228.1], [-761.9, 1232.2], [-759.2, 1170.7], [-794.5, 1139.5], [-810.4, 1148.8], [-824, 1147.4], [-843, 1128.3], [-857.8, 1096.6], [-874.1, 1121.6], [-907.8, 1136.3]]],
  // Aspri: strips behind the bay and on the headland.
  ['soil', 0x9ea2a2, [[-809.7, 593.1], [-795.5, 599.9], [-776.2, 600.4], [-753.4, 585.0], [-732.0, 561.5], [-723.6, 548.9], [-739.6, 545.3], [-765.6, 560.6], [-791.7, 577.6]]],
  ['dry_grass', 0xd6cbb0, [[-776.4, 608.4], [-754.0, 607.4], [-737.7, 599.9], [-709.6, 565.3], [-720.7, 559.3], [-740.4, 577.3], [-763.3, 597.6]]],
  ['soil', 0xaeb0ae, [[-586.4, 576.7], [-571.9, 573.9], [-553.9, 559.9], [-556.8, 547.0], [-589.1, 557.4]]],
  ['soil', 0xb4b6b2, [[-599.8, 536.2], [-579.0, 535.2], [-561.1, 524.4], [-562.3, 510.0], [-599.0, 501.0], [-604.2, 516.9]]],
];
// Rows of a crop: [field, kind, radius, between rows, between plants, bearing].
// Aspri: trees of the beach and beside the road down to it, the pine wood on the south side.
const STRAND = [[-731.0, 396.4], [-716.9, 408.0], [-708.0, 412.1], [-700.4, 416.4], [-685.2, 423.3], [-674.1, 428.4], [-645.2, 426.0], [-625.8, 418.5]], LANE = [[-767.8, 494.8], [-768.4, 480.4], [-770.3, 465.9], [-772.5, 449.8]];
const PINES = [[-882.0, 341.0], [-805.3, 351.1], [-801.0, 306.3], [-805.9, 248.4], [-831.2, 231.7], [-917.5, 219.8], [-930.8, 238.6], [-912.7, 287.2], [-897.4, 316.5]];
const CROPS = [[3, 'olive', 1.3, 6, 5, 1.45], [4, 'mastic', .5, 3, 1.6, 1.5]];
export const claims = () => false;
export const clear = FIELDS.map(f => f[2]);

// The part of an outline inside a square, side by side.
function cut(P, x0, y0, s) {
  for (const [i, sign, d] of [[0, 1, x0], [0, -1, -x0 - s], [1, 1, y0], [1, -1, -y0 - s]]) {
    const far = p => sign * p[i] - d; P = P.flatMap((p, k) => { const q = P[(k + 1) % P.length], a = far(p), b = far(q), t = a / (a - b), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; return a >= 0 ? b >= 0 ? [p] : [p, m] : b >= 0 ? [m] : []; });
  }
  return P;
}
// Stretches of a line that leave roads and houses free, with a gap to walk through every GATE metres: [[x, y, top], ...].
const GATE = 40, HIGH = .95;
export function stretches(line) {
  const out = []; let run = [], since = 0; const end = () => { if (run.length > 2) out.push(run); run = []; };
  for (const [x, y] of resample(line, 1)) {
    const z = ground(x, y); since += 1; if (since > GATE) { end(); if (since > GATE + 2) since = 0; continue; }
    if (onRoad(x, y, 1) || blocked(x, y, z, .6)) { end(); continue; } run.push([x, y, z + HIGH]);
  }
  end(); return out;
}
// The terraced hillside north of the bay of Agriolivado.
const HILL = [[-690, 2252], [-640, 2240], [-560, 2216], [-470, 2196], [-430, 2230], [-430, 2330], [-500, 2400], [-600, 2390], [-690, 2330]];
// Lines of equal height inside an outline, every `rise` metres: [[x, y], ...].
export function contours(P, rise, S = 5) {
  const out = [], xs = P.map(p => p[0]), ys = P.map(p => p[1]), segs = new Map(), put = (k, to) => { if (!segs.has(k)) segs.set(k, []); segs.get(k).push(to); }, at = new Map();
  for (let x = Math.min(...xs); x < Math.max(...xs); x += S) for (let y = Math.min(...ys); y < Math.max(...ys); y += S) {
    if (!inPoly(x + S / 2, y + S / 2, P) || shore(x, y) < 18) continue; const T = [[x, y], [x + S, y], [x + S, y + S], [x, y + S]].map(p => [...p, ground(...p)]), zs = T.map(t => t[2]);
    for (let l = Math.ceil(Math.min(...zs) / rise); l * rise < Math.max(...zs); l++) { const z = l * rise, cross = []; T.forEach((a, i) => { const b = T[(i + 1) % 4]; if (a[2] < z !== b[2] < z) { const t = (z - a[2]) / (b[2] - a[2]), p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], k = l + '_' + p.map(v => v.toFixed(2)); at.set(k, p); cross.push(k); } }); if (cross.length === 2) { put(cross[0], cross[1]); put(cross[1], cross[0]); } }
  }
  const seen = new Set(), follow = k => { const line = []; while (k && !seen.has(k)) { seen.add(k); line.push(at.get(k)); k = segs.get(k).find(q => !seen.has(q)); } return line; };
  for (const ends of [1, 2]) for (const [k, to] of segs) if (to.length === ends && !seen.has(k)) { const line = follow(k); if (line.length > 4) out.push(line); }
  return out;
}
export function build(scene) {
  const h = new Heap('fields'), S = 2.5, K = [0, 0, 1], c = new THREE.Color(), rim = new THREE.Color(0xb8a894);
  for (const [m, tint, P] of FIELDS) {
    const area = P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0), O = area < 0 ? [...P].reverse() : P, xs = P.map(p => p[0]), ys = P.map(p => p[1]);
    // Dry and damp patches run into each other; the margin wears the colour of the land around.
    const shade = (x, y) => { const v = .93 + .07 * Math.sin(x * .11 + 1.7 * Math.sin(y * .07)) + .05 * Math.sin(y * .23 + 2 * Math.sin(x * .13)) + .05 * (hash(Math.round(x), Math.round(y), 3) - .5), d = Math.min(...O.map((p, i) => segDist(x, y, p, O[(i + 1) % O.length]))); return c.setHex(tint).multiplyScalar(v).lerp(rim, Math.max(0, 1 - d / (2.5 + 2 * hash(Math.round(x / 3), Math.round(y / 3), 8)))).getHex(); };
    for (let x = Math.floor(Math.min(...xs) / S) * S; x < Math.max(...xs); x += S) for (let y = Math.floor(Math.min(...ys) / S) * S; y < Math.max(...ys); y += S) { const C = cut(O, x, y, S); if (C.length > 2) h.face(m, C.map(([a, b]) => [a, b, ground(a, b) + .07]), C.map(p => shade(...p)), C.map(() => K)); }
  }
  const steps = contours(HILL, 3), all = [...DRY.map(l => [l, false]), ...LIMED.map(l => [l, true]), ...steps.map(l => [l, false])].flatMap(([l, lime]) => stretches(l).map(s => [s, lime]));
  // Walls in cells of land: every stone near the eye, plain blocks farther off.
  const cells = new Map(), cell = ([x, y, z]) => { const k = Math.floor(x / 160) + '_' + Math.floor(y / 160); if (!cells.has(k)) cells.set(k, {near: new Heap('fields walls'), far: new Heap('fields far walls'), mid: [160 * (Math.floor(x / 160) + .5), 160 * (Math.floor(y / 160) + .5), z]}); return cells.get(k); };
  all.forEach(([s, lime], i) => { const {near, far} = cell(s[0]); limedWall(near, s, lime ? .5 : .6, i + 1, lime ? {} : {coat: ['fieldstone', 0xe6ded0]}); for (const b of barrier(resample(s, 6).filter((p, k, L) => k % 6 === 0 || k === L.length - 1), .55)) far.block(lime ? 'limewash' : 'fieldstone', b.pts, Math.min(...b.pts.map(p => ground(...p))) - .3, b.z, lime ? 0xffffff : 0xe6ded0); for (const b of barrier(s, .55)) addSolid(b.pts, b.z); });
  world.planted ||= [];
  // Dark bushes crowd at the foot of the terraces.
  steps.forEach((l, i) => { for (const [k, [x, y]] of resample(l, 4).entries()) if (hash(i, k, 11) < .55) { const e = 4, gx = ground(x + e, y) - ground(x - e, y), gy = ground(x, y + e) - ground(x, y - e), g = Math.hypot(gx, gy) || 1, d = 1.6 + 2 * hash(i, k, 12); world.planted.push([x - gx / g * d, y - gy / g * d, .8 + 1.3 * hash(i, k, 13), 0, 0, 0, hash(i, k, 14) < .12 ? 'carob' : 'mastic']); } });
  for (const [f, kind, r, wide, gap, a] of CROPS) { const P = FIELDS[f][2], [cx, cy] = P[0], u = [Math.cos(a), Math.sin(a)]; for (let i = -40; i < 40; i++) for (let j = -60; j < 60; j++) { const x = cx - u[1] * i * wide + u[0] * j * gap, y = cy + u[0] * i * wide + u[1] * j * gap; if (inPoly(x, y, P)) world.planted.push([x, y, r * (.85 + .3 * hash(i, j, 7)), 0, 0, 0, kind]); } }
  STRAND.forEach(([x, y], i) => world.planted.push([x, y, 2.6 + 1.2 * hash(i, 71), 0, 0, 0, 'tamarisk'])); LANE.forEach(([x, y], i) => world.planted.push([x, y, 2 + .8 * hash(i, 72), 0, 0, 0, i % 2 ? 'carob' : 'olive']));
  const [w, e, o, n] = [0, 1].flatMap(k => [Math.min(...PINES.map(p => p[k])), Math.max(...PINES.map(p => p[k]))]);
  for (let i = 0; w + 8 * i < e; i++) for (let j = 0; o + 8 * j < n; j++) { const x = w + 8 * (i + .8 * hash(i, j, 73)), y = o + 8 * (j + .8 * hash(i, j, 74)); if (hash(i, j, 75) < .8 && inPoly(x, y, PINES) && shore(x, y) > 8) world.planted.push([x, y, 2.3 + 1.5 * hash(i, j, 76), 0, 0, 0, 'pine']); }
  for (const {near, far, mid} of cells.values()) byDistance(scene, 'fields', mid, [[near.build(scene), 0], [far.build(scene, false), 400]], 1500);
  h.build(scene);
}
