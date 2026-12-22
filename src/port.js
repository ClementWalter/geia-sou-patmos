// Waterfront of Skala and the beaches: quays, moored fleet, customs house, cafes, parasols.
import * as THREE from 'three';
import {world, V, ground, shore, addSolid, blocked, onRoad, hash, inPoly, segDist, ramp, WATER} from './world.js';

// Height of the quays, and of the ground levelled beneath them.
export const DECK = 1.3; const BED = 1.15;
const B3 = (w, h, d) => new THREE.BoxGeometry(w, h, d), CY = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, a = 8, b = 6) => new THREE.SphereGeometry(r, a, b);
const lerp = (a, b, t) => a + (b - a) * t, along = (pts, y) => { let k = 1; while (k < pts.length - 1 && (pts[k][1] - y) * (pts[0][1] - y) > 0) k++; const [a, b] = [pts[k - 1], pts[k]]; return lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1] || 1)); };

// Paved platforms standing in the sea: outline, and the edges boats moor to.
export const quays = [];
// First point east of x where the sea begins.
const coast = (y, x) => { while (shore(x, y) > 0 && x < -1650) x += .5; return x + 1.2; };
const MARINA_ROAD = [[-1760, 385], [-1784, 456], [-1797, 496], [-1799, 508], [-1798, 548], [-1794, 577], [-1794, 586], [-1797, 632], [-1795, 655]];
const ferryQuay = () => world.piers.find(p => p.length > 36 && Math.hypot(p[0] + 1740, p[1] - 87) < 5);
export function levelQuays() {
  const west = [], marina = [];
  for (let y = 58; y <= 232; y += 6) west.push([coast(y, -1880), y]);
  for (let y = 402; y <= 654; y += 9) marina.push([coast(y, -1790), y]);
  const smooth = e => e.map(([x, y], i) => [(x + (e[i - 1] || [x])[0] + (e[i + 1] || [x])[0]) / 3 + .4, y]), W = smooth(west), M = smooth(marina), back = (e, f) => [...e].reverse().map(([x, y]) => [f(x, y), y]);
  quays.push(
    {id: 'west', poly: [[-1781, 50], ...W, ...back(W, x => x - 13), [-1800, 46]], front: W},
    {id: 'marina', poly: [...M, ...back(M, (x, y) => Math.min(x - 6, along(MARINA_ROAD, y)))], front: M},
    {id: 'square', poly: [[-1797, 43], [-1783, 51], [-1760, 47], [-1707, 14], [-1680, -2], [-1640, -28], [-1646, -36], [-1664, -28], [-1690, -14], [-1736, -9], [-1736, 1], [-1766, 4], [-1770, 20], [-1784, 28]], front: []},
    {id: 'cruise', poly: [[-1762, 384], [-1725, 389], [-1700, 398], [-1658, 413], [-1655, 425], [-1700, 409], [-1728, 401], [-1762, 402]], front: []},
    {id: 'yard', poly: [[-1570, 529], [-1543, 591], [-1496, 569], [-1516, 525]], front: [[-1570, 529], [-1543, 591], [-1496, 569]]},
    {id: 'basin', poly: [[-1584, 711], [-1506, 678], [-1517, 655], [-1481, 637], [-1486, 603], [-1498, 570], [-1484, 562], [-1471, 603], [-1467, 647], [-1498, 664], [-1493, 684], [-1577, 723]], front: [[-1580, 711], [-1506, 678], [-1517, 655], [-1481, 637], [-1486, 603]]},
    {id: 'mole', poly: [[-1583, 714], [-1599, 651], [-1607, 631], [-1602, 605], [-1594, 606], [-1597, 631], [-1590, 648], [-1575, 712]], front: []});
  // Fishing jetties at the head of the bay.
  for (let k = 0; k < 9; k++) { const x = -1712 + k * 11; let y = 745; while (y > 690 && shore(x, y) > 0) y -= .5; const a = [x, y + 4], b = [x + 3 + k * .3, y - 15 - 3 * hash(k, 91)]; quays.push({id: 'jetty', thin: true, poly: [[a[0] - .8, a[1]], [b[0] - .8, b[1]], [b[0] + .8, b[1]], [a[0] + .8, a[1]]], front: [], jetty: [a, b]}); }
  // Level the ground under the quays; cut it, and deepen the water, at their foot.
  const {nx, ny, step, bounds, h} = world, main = ferryQuay(), all = quays.filter(q => !q.thin).map(q => q.poly);
  if (main) { const poly = []; for (let k = 0; k < main.length - 2; k += 2) poly.push([main[k], main[k + 1]]); all.push(poly); }
  const q = world.quay = new Float32Array(nx * ny), depth = (x, y, p) => p.reduce((m, a, n) => Math.min(m, segDist(x, y, a, p[(n + 1) % p.length])), 99) * (inPoly(x, y, p) ? 1 : -1), marinaPoly = quays.find(a => a.id === 'marina').poly, inside = new Map();
  for (const p of all) {
    const xs = p.map(v => v[0]), ys = p.map(v => v[1]), at = (v, o) => Math.round((v - o) / step);
    for (let j = at(Math.min(...ys) - 30, bounds[2]); j <= at(Math.max(...ys) + 30, bounds[2]); j++) for (let i = at(Math.min(...xs) - 30, bounds[0]); i <= at(Math.max(...xs) + 30, bounds[0]); i++) { const k = j * nx + i; inside.set(k, Math.max(inside.get(k) ?? -99, depth(bounds[0] + i * step, bounds[2] + j * step, p))); }
  }
  for (const [k, d] of inside) {
    const s = world.shore[k], m = depth(bounds[0] + k % nx * step, bounds[2] + Math.floor(k / nx) * step, marinaPoly);
    if (d > 5 || d > 0 && s > 8) h[k] = BED * 10; else if (s > 8 && d > -14) h[k] = Math.max(h[k], BED * 10); else if (d > -5) h[k] = Math.min(h[k], -15);
    // The street of the marina runs level at the foot of the hill.
    if (s > 8 && m > -30) h[k] = Math.min(h[k], 10 * (BED + Math.max(0, -m - 8) * .5));
    if (s < 9) q[k] = ramp(-18, -6, d);
  }
}

// --- Boats, bows towards +x --------------------------------------------------
const girth = (u, stern) => Math.max(Math.pow(Math.sin(Math.PI * (.03 + .94 * u)), .6), u < .5 ? stern * (1 - .3 * Math.pow(1 - 2 * u, 2)) + (1 - stern) * ramp(0, .5, u) : 0), sheer = (u, stern) => .35 * Math.pow(2 * Math.abs(u - .5), 3) * (u < .5 && stern ? .15 : 1);
// Hull of length L, beam B, depth D: pointed at both ends, or square-sterned when `stern` > 0.
export function hull(L, B, D, stern = 0) {
  const pos = [], idx = [], N = 22, R = 7;
  for (const s of [1, -1]) { const at = pos.length / 3; for (let i = 0; i <= N; i++) for (let r = 0; r <= R; r++) { const u = i / N, w = B / 2 * girth(u, stern), v = r / R; pos.push((u - .5) * L + (u > .8 ? (v - .6) * D * .35 * (u - .8) * 5 : 0), -.45 * D + v * D * 1.35 + sheer(u, stern) * D * v, s * w * Math.pow(v, .5)); } for (let i = 0; i < N; i++) for (let r = 0; r < R; r++) { const a = at + i * (R + 1) + r, b = a + R + 1; s > 0 ? idx.push(a, b, a + 1, b, b + 1, a + 1) : idx.push(a, a + 1, b, b, a + 1, b + 1); } }
  if (stern) { const at = pos.length / 3, off = (N + 1) * (R + 1); for (let r = 0; r <= R; r++) for (const o of [0, off]) pos.push(...pos.slice(3 * (o + r), 3 * (o + r) + 3)); for (let r = 0; r < R; r++) { const a = at + 2 * r; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const stripe = (L, B, D, stern, h, y) => hull(L * 1.006, B * 1.02, D, stern).scale(1, h, 1).translate(0, y, 0);
// Flat deck filling a hull at height y.
const planks = (L, B, stern, y) => { const s = new THREE.Shape(), n = 14, pt = (i, k) => [(i / n - .5) * L * .985, k * B / 2 * .95 * girth(i / n, stern)]; for (let i = 0; i <= n; i++) s[i ? 'lineTo' : 'moveTo'](...pt(i, 1)); for (let i = n; i >= 0; i--) s.lineTo(...pt(i, -1)); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, y, 0); };
// Block of width w with a drawn side: [[x, y], ...].
const block = (pts, w) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), {depth: w, bevelEnabled: false}).translate(0, 0, -w / 2);
// Bar between two points.
const bar = (a, b, r, color, n = 5) => { const u = new THREE.Vector3(...a), v = new THREE.Vector3(...b), g = CY(r, r, u.distanceTo(v), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().sub(u).normalize())); const m = u.add(v).multiplyScalar(.5); return [g, color, m.x, m.y, m.z]; };
const net = (x, y, z, r, c) => [ball(r, 9, 6).scale(1, .45, .8), c, x, y, z];

const skiff = (paint, band, inside) => [[hull(5.6, 2.1, .8), paint], [stripe(5.6, 2.1, .8, 0, .13, .47), band], [stripe(5.6, 2.1, .8, 0, .05, .64), 0xf4f1e6], [planks(5.6, 2.1, 0, .3), inside], [B3(.3, .06, 1.75), 0xb08a58, .9, .56, 0], [B3(.3, .06, 1.75), 0xb08a58, -.8, .56, 0], net(.1, .42, .1, .55, 0xcdbf9c), net(-1.55, .5, -.1, .4, 0xd9a03a), [CY(.2, .16, .34), 0xd8702a, 1.55, .55, .15],
  bar([-1.6, .72, .75], [1.5, .74, .85], .03, 0xd8c08a), bar([-1.4, .72, -.75], [1.7, .74, -.8], .03, 0xd8c08a), [CY(.26, .26, .16, 14), paint, 2.15, 1.05, 0, Math.PI / 2], [B3(.08, .5, .3), 0xd9dadb, 2.15, .85, 0], [B3(.34, .55, .3), 0x26282a, -2.5, .95, 0], [B3(.12, .7, .12), 0x3a3c3e, -2.72, .35, 0], [ball(.17), 0xf2f0ea, -1.2, .75, .85], [ball(.17), 0xe07a28, .4, .72, -.9]];
const caique = (paint, band) => [[hull(10, 3.4, 1.35), paint], [stripe(10, 3.4, 1.35, 0, .12, .78), band], [stripe(10, 3.4, 1.35, 0, .05, 1.02), 0x8a5a30], [stripe(9.9, 3.36, 1.35, 0, .2, .02), 0x9c3527], [planks(10, 3.4, 0, .72), 0xc9a878],
  [B3(2.1, 1.7, 1.8), 0xf6f3ea, -1.9, 1.55, 0], [B3(2.14, .5, 1.5), 0x26323a, -1.9, 1.95, 0], [B3(1.7, .5, 1.84), 0x26323a, -1.9, 1.95, 0], [B3(2.6, .1, 2.1), band, -1.8, 2.45, 0], bar([1.2, .7, 0], [1.1, 6.2, 0], .07, 0x8a6a44, 6), bar([1.2, 2, 0], [-1.6, 4.6, 0], .05, 0x8a6a44), bar([1.1, 6, 0], [4.8, 1.7, 0], .012, 0x55504a, 3), bar([1.1, 6, 0], [-4.8, 1.6, 0], .012, 0x55504a, 3),
  net(3, .85, .2, .7, 0xd9a03a), net(2.2, .85, -.4, .6, 0xb5532a), net(-3.9, .85, 0, .55, 0xcdbf9c), [CY(.45, .45, .5, 14), 0x3f7fb5, 3.9, 1.2, 0, Math.PI / 2], ...[-3, -1.4, .2, 1.8].map(x => [ball(.2), 0xe07a28, x, .75, 1.72])];
const yacht = (paint, band, cover, L = 12.5) => { const k = L / 12.5, m = 1.25 * L; return [[hull(L, 3.9 * k, 1.5, .8), paint], [stripe(L, 3.9 * k, 1.5, .8, .06, .98), band], [stripe(L, 3.9 * k, 1.5, .8, .1, .06), 0x1d3550], [planks(L, 3.9 * k, .8, 1.02), 0xcdb48c],
  [block([[-1.6 * k, 0], [3.2 * k, 0], [2.4 * k, .5], [-1.4 * k, .62]], 2 * k), 0xf7f5ef, 0, 1.02, 0], [block([[-1.2 * k, 0], [2.5 * k, 0], [2.2 * k, .2], [-1.2 * k, .24]], 2.04 * k), 0x1f2b33, 0, 1.18, 0], [B3(2.6 * k, .3, .5), 0xf7f5ef, -3.1 * k, 1.15, .95 * k], [B3(2.6 * k, .3, .5), 0xf7f5ef, -3.1 * k, 1.15, -.95 * k], [B3(1.9 * k, .07, 2.5 * k), cover, -2.6 * k, 2.95, 0], ...[-1, 1].flatMap(s => [bar([-3.4 * k, 1, s * 1.1 * k], [-3.4 * k, 2.95, s * 1.1 * k], .025, 0xc9ced2, 4), bar([-1.8 * k, 1, s * 1.1 * k], [-1.8 * k, 2.95, s * 1.1 * k], .025, 0xc9ced2, 4)]),
  bar([.9 * k, 1, 0], [.8 * k, m, 0], .085, 0xe6e7e8, 7), bar([.7 * k, 2.35, 0], [-3.9 * k, 2.45, 0], .06, 0xd9dadb), bar([.6 * k, 2.55, 0], [-3.7 * k, 2.62, 0], .19, cover, 7), bar([6 * k, 1.5, 0], [.85 * k, m * .97, 0], .07, 0xf2f1ec), bar([-6.1 * k, 1.1, 0], [.8 * k, m, 0], .012, 0x8f9498, 3),
  ...[-1, 1].flatMap(s => [bar([.7 * k, 1.1, s * 1.8 * k], [.84 * k, m * .55, s * .9], .012, 0x8f9498, 3), bar([.84 * k, m * .55, s * .9], [.8 * k, m, 0], .012, 0x8f9498, 3), bar([.85 * k, m * .55, 0], [.85 * k, m * .55, s * .9], .03, 0xd9dadb, 4), bar([-6 * k, 1.75, s * 1.4 * k], [5.6 * k, 2, s * .5 * k], .012, 0xb9bec2, 3), ...[-5, -2, 1, 4].map(x => bar([x * k, 1, s * 1.75 * k * (x > 3 ? .75 : 1)], [x * k, 1.8, s * 1.65 * k * (x > 3 ? .75 : 1)], .018, 0xc9ced2, 3)), ...[-3, 0, 3].map(x => [CY(.13, .13, .6, 7), 0xf2f0ea, x * k, .75, s * 1.98 * k * (x > 2 ? .88 : 1)])]), bar([-6 * k, 1.05, .5], [-8.4 * k, 1.35, .5], .09, 0xb08a58, 4)]; };
// Motor yacht: raked decks behind dark glass.
const launch = (paint, L) => { const k = L / 24, tier = (x0, x1, y, h, w, rake) => [[block([[x0 * k, y], [(x1 + rake) * k, y], [x1 * k, y + h], [x0 * k, y + h]], w * k), 0xf8f7f3], [block([[(x0 + .8) * k, y + h * .32], [(x1 + rake * .62) * k, y + h * .32], [(x1 + rake * .2) * k, y + h * .8], [(x0 + .8) * k, y + h * .8]], (w + .06) * k), 0x18222a]]; return [[hull(L, 6 * k, 2.7 * k, .88), paint], [stripe(L, 6 * k, 2.7 * k, .88, .06, 2 * k), 0xf4f2ea], [planks(L, 6 * k, .88, 2.2 * k), 0xcdb48c], ...tier(-9, 4, 2.2 * k, 1.9 * k, 4.8, 3), ...tier(-7, 1.5, 4.1 * k, 1.7 * k, 4.2, 2.6), [B3(9.5 * k, .12, 4.6 * k), 0xf8f7f3, -3.4 * k, 5.85 * k, 0], bar([-3 * k, 5.9 * k, 0], [-3.6 * k, 8.6 * k, 0], .1, 0xf2f1ec), [B3(.3, .14, 1.8 * k), 0xf2f1ec, -3.3 * k, 7.6 * k, 0], ...[-1, 1].map(s => bar([2 * k, 3 * k, s * 2.7 * k], [11 * k, 3.7 * k, s * .8 * k], .025, 0xc9ced2, 3)), bar([-12 * k, 1.6 * k, 0], [-12 * k - 2.6, 1.45, 0], .2, 0xb08a58, 4)]; };
// Two-masted wooden gulet.
const gulet = [[hull(25, 6.6, 3, .55), 0x6e3f1f], [stripe(25, 6.6, 3, .55, .05, 2.05), 0xf2ead6], [stripe(25, 6.6, 3, .55, .1, .1), 0x25374a], [planks(25, 6.6, .55, 2.25), 0xb98a55], [B3(7.5, 1.5, 3.4), 0x8a552c, -1.5, 3, 0], [B3(6.9, .55, 3.46), 0x1f2b33, -1.5, 3.2, 0], [B3(6.5, .1, 5), 0xf2ead6, -7.6, 4.9, 0], bar([4.5, 2.2, 0], [4.2, 23, 0], .16, 0xb07a42, 7), bar([-4.6, 2.2, 0], [-5, 19, 0], .14, 0xb07a42, 7), bar([4.3, 4.3, 0], [-3, 4.6, 0], .26, 0xf0eadb, 7), bar([-4.8, 5.4, 0], [-10.5, 5.7, 0], .24, 0xf0eadb, 7), bar([12, 3.6, 0], [17, 4.8, 0], .13, 0xb07a42), bar([17, 4.8, 0], [4.2, 22.5, 0], .05, 0xf0eadb), bar([13, 4, 0], [4.2, 17, 0], .05, 0xf0eadb), bar([4.2, 23, 0], [-5, 19, 0], .02, 0x55504a, 3),
  ...[-1, 1].flatMap(s => [bar([4, 2.4, s * 3.2], [4.2, 20, 0], .02, 0x55504a, 3), bar([-5.5, 2.4, s * 3.1], [-5, 17, 0], .02, 0x55504a, 3), bar([-12, 3.4, s * 2], [10.5, 3.7, s * 1.9], .03, 0xd9c08a, 3), bar([-10.3, 2.3, s * 2.3], [-10.3, 4.9, s * 2.3], .05, 0xb07a42, 4), bar([-5, 2.3, s * 2.3], [-5, 4.9, s * 2.3], .05, 0xb07a42, 4)]), bar([-12.4, 2, 0], [-15, 1.5, 0], .2, 0xb08a58, 4)];
const rib = [[hull(5.4, 2.1, .7, .8), 0x5b636a], [stripe(5.4, 2.2, .7, .8, .3, .32), 0xe9e8e2], [planks(5.4, 2, .8, .42), 0xb9bcb8], [B3(.5, .7, .7), 0xf4f2ea, -.4, .75, 0], [B3(.05, .4, .7), 0x26323a, -.15, 1.25, 0], [B3(.4, .8, .4), 0x1f2224, -2.7, .8, 0]];
const speed = [[hull(6.4, 2.3, 1, .85), 0xf8f7f3], [stripe(6.4, 2.3, 1, .85, .1, .5), 0x1d2c3a], [planks(6.4, 2.3, .85, .72), 0xe4dfd2], [block([[-.2, .7], [1.4, .7], [.3, 1.35], [-.1, 1.35]], 1.8), 0x26323a], [B3(1.8, .06, 1.7), 0x2b4f78, -.9, 2.1, 0], [B3(1.4, .4, 1.7), 0xf4f2ea, -1.7, .9, 0], [B3(.5, .8, .5), 0x1f2224, -3.3, .8, 0]];

const FLEET = {
  blue: [skiff(0x1c4fc4, 0xf2c32e, 0xdfe4e6), 2.9, 1], white: [skiff(0xf6f3ea, 0x2f76a8, 0xb9cdd6), 2.9, 1], aqua: [skiff(0x2a8fb8, 0xf6f3ea, 0xe6e2d4), 2.9, 1], yellow: [skiff(0xefbf2c, 0x1c4fc4, 0xdfe4e6), 2.9, 1],
  trawler: [caique(0xf6f3ea, 0x1f55b0), 5.1, 1.7], navy: [caique(0x1f4f9c, 0xf0c63a), 5.1, 1.7], red: [caique(0xf6f3ea, 0xb5352c), 5.1, 1.7],
  sloop: [yacht(0xfafaf7, 0x1d3f66, 0x24487a), 6.4, 1.9], ketch: [yacht(0x1b2f4c, 0xf4f2ea, 0xefe9da, 15), 7.6, 2.3], cutter: [yacht(0xfafaf7, 0x7d2430, 0xe9e2d0, 14), 7, 2.1],
  launch: [launch(0xf8f7f3, 19), 9.6, 2.4], superyacht: [launch(0x14233c, 34), 17, 4.2], gulet: [gulet, 13, 3.2], rib: [rib, 2.9, 1.1], speed: [speed, 3.4, 1.2]};
const crews = {}, boats = [];
// A boat of the fleet at x, y with its bow at angle a.
function moor(kind, x, y, a) {
  const [, l, w] = FLEET[kind], c = Math.cos(a), s = Math.sin(a); if (boats.some(b => Math.hypot(b.x - x, b.y - y) < (b.w + w) * .95)) return false;
  boats.push({x, y, a, w, kind, k: hash(boats.length, 7) * 6, slow: 5 / (l + 4)}); addSolid([[-l, -w], [l, -w], [l, w], [-l, w]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]), 1); return true;
}
// Along an edge, water on its right: sterns to the quay, `gap` metres between hulls.
function berth(front, kinds, {gap = 1.2, from = 0, to = 1e9, seed = 1, skip = .12} = {}) {
  const L = [0]; front.forEach((p, i) => { if (i) L.push(L[i - 1] + Math.hypot(p[0] - front[i - 1][0], p[1] - front[i - 1][1])); });
  let s = from; const end = Math.min(to, L.at(-1)); for (let n = 0; s < end; n++) {
    const kind = kinds[Math.floor(hash(n, seed) * kinds.length)], [, l, w] = FLEET[kind], c = s + w + gap / 2; if (c + w > end) break; s += 2 * w + gap; if (hash(n, seed, 2) < skip) continue;
    let k = 1; while (k < L.length - 1 && L[k] < c) k++; const t = (c - L[k - 1]) / (L[k] - L[k - 1]), p = front[k - 1], q = front[k], d = [(q[0] - p[0]) / (L[k] - L[k - 1]), (q[1] - p[1]) / (L[k] - L[k - 1])], out = [d[1], -d[0]], o = l + 1.6, x = p[0] + (q[0] - p[0]) * t + out[0] * o, y = p[1] + (q[1] - p[1]) * t + out[1] * o;
    moor(kind, x, y, Math.atan2(out[1], out[0]) + (hash(n, seed, 3) - .5) * .06);
  }
}
const O = new THREE.Object3D(); O.rotation.order = 'YXZ';
// Boats within sight of x, y ride the swell; those a stone's throw away cast shadows.
export function rockBoats(t, x, y) {
  for (const k in crews) { crews[k].count = 0; crews[k].castShadow = false; }
  for (const b of boats) {
    const d = Math.hypot(b.x - x, b.y - y), m = crews[b.kind]; if (d > 2600) continue; if (d < 130) m.castShadow = true;
    O.position.set(b.x, WATER + .06 * Math.sin(t * 1.1 * b.slow + b.k), -b.y); O.rotation.set(.045 * b.slow * Math.sin(t * 1.3 * b.slow + b.k), b.a, .02 * b.slow * Math.sin(t * .9 * b.slow + b.k * 2)); O.updateMatrix(); m.setMatrixAt(m.count++, O.matrix);
  }
  for (const k in crews) { crews[k].visible = crews[k].count > 0; crews[k].instanceMatrix.needsUpdate = true; }
}

// --- Furniture ---------------------------------------------------------------
const spin = (parts, a, x, y, z) => { const c = Math.cos(a), s = Math.sin(a); return parts.map(([g, color, u = 0, v = 0, w = 0, rx = 0, ry = 0, rz = 0]) => [rx || rz ? g.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz, 'YXZ'))) : g, color, x + u * c + w * s, z + v, -y - u * s + w * c, 0, ry + a, 0]); };
const chair = (c, a, x, z) => spin([[B3(.42, .05, .42), 0xd8bd84, 0, .45, 0], [B3(.05, .46, .42), c, -.2, .7, 0], ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [B3(.045, .46, .045), c, i * .19, .22, j * .19])], a, x, z, 0);
const table = (c, cloth) => [[B3(.85, .05, .85), cloth, 0, .74, 0], [B3(.9, .22, .9), cloth, 0, .64, 0], ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [B3(.05, .6, .05), c, i * .36, .3, j * .36]), ...chair(c, 0, -.85, 0), ...chair(c, Math.PI, .85, 0), ...chair(c, Math.PI / 2, 0, -.85), ...chair(c, -Math.PI / 2, 0, .85)];
const straw = (r = 1.7) => [[CY(.045, .05, 2.3, 6), 0x9a7a50, 0, 1.15, 0], [new THREE.ConeGeometry(r, .6, 12, 1, true), 0xcfae6e, 0, 2.4, 0], [new THREE.ConeGeometry(r * .97, .5, 12, 1, true), 0x8a6d40, 0, 2.33, 0], [new THREE.ConeGeometry(r * .45, .35, 9), 0xb8934f, 0, 2.62, 0]];
const lounger = [[B3(1.35, .08, .6), 0xf3f0e6, .2, .34, 0], [B3(.62, .08, .6), 0xf3f0e6, -.72, .5, 0, 0, 0, -.55], ...[-.8, .75].flatMap(x => [[B3(.05, .32, .05), 0xd9d5c8, x, .16, .25], [B3(.05, .32, .05), 0xd9d5c8, x, .16, -.25]])];
const car = paint => [[block([[-2, .3], [2, .3], [2.02, .72], [1.15, .9], [-1.9, .95], [-2.05, .6]], 1.7), paint], [block([[-1.75, .9], [1.1, .9], [.35, 1.46], [-1.25, 1.48]], 1.5), 0x1d2830], [block([[-1.3, 1.44], [.4, 1.44], [.3, 1.53], [-1.15, 1.54]], 1.46), paint], ...[-1.3, 1.25].flatMap(x => [-1, 1].map(s => [CY(.32, .32, .2, 12), 0x1a1b1c, x, .32, s * .78, Math.PI / 2])), [B3(.05, .14, 1.4), 0xf4f1e2, 2, .66, 0], [B3(.05, .12, 1.4), 0xa31f1c, -2.02, .72, 0]];
const lorry = (cab, load) => [[B3(5.6, 2.5, 2.35), load, -.9, 2.05, 0], [B3(7.6, .3, 2.1), 0x33373a, 0, .7, 0], [block([[2.1, .6], [3.9, .6], [3.9, 1.6], [3.5, 2.7], [2.1, 2.7]], 2.2), cab], [block([[2.9, 1.65], [3.93, 1.65], [3.58, 2.5], [2.9, 2.5]], 2.24), 0x1d2830], ...[-2.6, -1.6, 2.9].flatMap(x => [-1, 1].map(s => [CY(.48, .48, .3, 12), 0x1a1b1c, x, .48, s * .98, Math.PI / 2]))];
const taxi = [...car(0xc9cdd0), [B3(.22, .16, .7), 0xf2c32e, -.3, 1.62, 0]];
const moped = c => [...[-.62, .58].map(x => [new THREE.TorusGeometry(.19, .07, 6, 14), 0x1c1d1f, x, .26, 0]), [B3(.75, .1, .3), c, 0, .32, 0], [B3(.7, .34, .3), c, -.42, .58, 0], [B3(.68, .12, .26), 0x2a2420, -.36, .8, 0], [B3(.08, .7, .34), c, .42, .62, 0, 0, 0, .25], [B3(.05, .05, .6), 0xb9bec2, .32, 1.02, 0]];
const lamp = [[CY(.06, .11, 5, 8), 0x2c3a3c, 0, 2.5, 0], [CY(.17, .2, .5, 8), 0x2c3a3c, 0, .25, 0], [B3(1.3, .06, .06), 0x2c3a3c, 0, 4.9, 0], [CY(.2, .05, .12, 8), 0x2c3a3c, .62, 4.98, 0], [CY(.2, .05, .12, 8), 0x2c3a3c, -.62, 4.98, 0]];
const bollard = [[CY(.13, .16, .42, 9), 0x24282a, 0, .21, 0], [CY(.22, .22, .1, 9), 0x24282a, 0, .45, 0]];
const crates = [[B3(.7, .22, .45), 0x3f7fb5, 0, .11, 0], [B3(.7, .22, .45), 0xe9e8e2, .05, .33, .04], [B3(.7, .22, .45), 0x3f7fb5, -.75, .11, .1, 0, .3]];
const nets = c => [net(0, .2, 0, .95, c), net(.8, .15, .4, .6, 0xcdbf9c), ...[0, 1, 2, 3, 4].map(k => [ball(.1), 0xf0e6d0, -.6 + .35 * k, .45 - .07 * Math.abs(k - 2), .35 - .12 * k])];
const flag = [[CY(.05, .07, 7, 7), 0xe9e8e2, 0, 3.5, 0], ...Array.from({length: 9}, (_, k) => [B3(1.8, .134, .03), k % 2 ? 0xf6f6f4 : 0x1658b8, .95, 6.8 - .134 * k, 0]), [B3(.67, .67, .04), 0x1658b8, .4, 6.53, 0], [B3(.67, .134, .05), 0xf6f6f4, .4, 6.53, 0], [B3(.134, .67, .05), 0xf6f6f4, .4, 6.53, 0]];

// Customs house: white storeys over an arcade of ochre stone, a square tower on the corner. `u` runs along the front, `v` to the back.
function customs() {
  const W = 31, D = 16.5, H = 8.2, lime = 0xfaf8f1, ochre = 0xd0a565, parts = [], n = 8, bay = W / n, front = Math.PI / 2;
  const arch = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(w, 0); s.lineTo(w, h); s.lineTo(0, h); s.lineTo(0, 0); const o = new THREE.Path(); o.moveTo(w / 2 - r, 0); o.lineTo(w / 2 - r, h - 1.1 - r); o.absarc(w / 2, h - 1.1 - r, r, Math.PI, 0, true); o.lineTo(w / 2 + r, 0); o.lineTo(w / 2 - r, 0); s.holes.push(o); return new THREE.ExtrudeGeometry(s, {depth: .5, bevelEnabled: false, curveSegments: 8}); };
  const rim = r => new THREE.TorusGeometry(r + .13, .16, 5, 14, Math.PI);
  parts.push([B3(W, H - 4.3, D), lime, W / 2, 4.3 + (H - 4.3) / 2, -D / 2], [B3(W, 4.3, D - 3.2), lime, W / 2, 2.15, -3.2 - (D - 3.2) / 2], [B3(W + .3, .28, D + .3), ochre, W / 2, 4.35, -D / 2], [B3(W + .5, .35, D + .5), ochre, W / 2, H, -D / 2], [B3(W - .6, .5, D - .6), 0xb9ab92, W / 2, H, -D / 2], [B3(W, .12, 3.4), 0xb3a58f, W / 2, .06, -1.7]);
  for (let k = 0; k < n; k++) {
    const u = k * bay, c = u + bay / 2; parts.push([arch(bay, 4.3, 1.4), lime, u, 0, -.5], [rim(1.4), ochre, c, 1.8, .02], [B3(.5, 1.8, .56), ochre, u, .9, -.25], [B3(1.1, 2.5, .1), k % 3 ? 0x2f6f9c : 0x7a4a2a, c, 1.3, -3.17], [B3(1.2, 1.7, .12), 0x2f6f9c, c, 6.2, .02], [B3(1.6, .16, .2), ochre, c, 5.25, .05], [B3(1.6, .2, .2), ochre, c, 7.15, .05], [B3(1.2, 1.7, .12), 0x2f6f9c, c, 6.2, -D - .02], [B3(1.1, 1.6, .1), 0x2f6f9c, c, 1.7, -D - .02]);
  }
  parts.push([B3(.5, 1.8, .56), ochre, W - .02, .9, -.25]); for (const u of [0, W]) for (let k = 0; k < 4; k++) parts.push([B3(.12, 1.7, 1.2), 0x2f6f9c, u, 6.2, -2 - k * 4], [B3(.12, 1.6, 1.1), 0x2f6f9c, u, 1.7, -5 - k * 3.4]);
  parts.push([B3(5, 6.2, 5), lime, 2.6, H + 3.1, -2.6], [B3(5.5, .35, 5.5), ochre, 2.6, H + 6.2, -2.6], [new THREE.ConeGeometry(3.9, 1.7, 4), 0xb5552f, 2.6, H + 7.2, -2.6, 0, Math.PI / 4], ...[0, 1, 2, 3].map(k => { const a = k * front; return [B3(1.1, 2.2, .12), 0x26323a, 2.6 + 2.5 * Math.sin(a), H + 4, -2.6 + 2.5 * Math.cos(a), 0, a]; }));
  return parts;
}
const HOUSE = {x: -1767.5, y: 18.6, a: -.235, W: 31, D: 16.5};

// `kit`: the scene, its painted material, `bake`, `glow`, `lights`, the paving and the tar.
export function buildPort({scene, painted, bake, glow, lights, slab, tar}) {
  const areas = {}, bulbs = [], put = (area, parts, x, y, z = Math.max(ground(x, y), top(x, y)), a = 0) => (areas[area] ||= []).push(...spin(parts, a, x, y, z)), top = (x, y) => quays.some(q => inPoly(x, y, q.poly)) || platform && inPoly(x, y, platform) ? DECK : -1e9;
  const main = ferryQuay(), platform = main && Array.from({length: main.length / 2 - 1}, (_, k) => [main[2 * k], main[2 * k + 1]]);
  const solid = (x, y, r, h, z = top(x, y)) => addSolid([[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], Math.max(z, ground(x, y)) + h), rect = (x, y, a, l, w, h) => { const c = Math.cos(a), s = Math.sin(a); addSolid([[-l, -w], [l, -w], [l, w], [-l, w]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]), Math.max(ground(x, y), top(x, y)) + h); };
  // Kerb and weed-darkened foot of the walls.
  const P = {p: [], c: [], i: []}, face = (a, b, z0, z1, c0, c1) => { const at = P.p.length / 3; P.p.push(a[0], z0, -a[1], b[0], z0, -b[1], b[0], z1, -b[1], a[0], z1, -a[1]); for (const c of [c0, c0, c1, c1]) P.c.push(...c); P.i.push(at, at + 1, at + 2, at, at + 2, at + 3); };
  for (const q of [...quays.map(q => q.poly), ...(platform ? [platform] : [])]) { const s = Math.sign(THREE.ShapeUtils.area(q.map(p => new THREE.Vector2(...p)))); q.forEach((a, i) => { const b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [s * (b[1] - a[1]) / l, -s * (b[0] - a[0]) / l], o = (p, d) => [p[0] + n[0] * d, p[1] + n[1] * d]; face(o(a, .03), o(b, .03), -2, WATER + .35, [.03, .04, .03], [.16, .17, .12]); const u = o(a, -.45), v = o(b, -.45), z = DECK + .012, at = P.p.length / 3; P.p.push(a[0], z, -a[1], b[0], z, -b[1], v[0], z, -v[1], u[0], z, -u[1]); for (let k = 0; k < 4; k++) P.c.push(.72, .68, .6); P.i.push(at, at + 1, at + 2, at, at + 2, at + 3); }); }
  // Streets crossing the quays.
  const R = {p: [], uv: [], i: []}; for (const r of world.roads) if (r.w > 4) for (let k = 2; k < r.p.length; k += 2) { const [x0, y0, x1, y1] = r.p.slice(k - 2, k + 2), L = Math.hypot(x1 - x0, y1 - y0) || 1, n = [-(y1 - y0) / L * r.w / 2, (x1 - x0) / L * r.w / 2], m = Math.ceil(L / 3); if (x0 < -1900 || x0 > -1440 || y0 < -110 || y0 > 760) continue;
    for (let q = 0; q < m; q++) { const a = [lerp(x0, x1, q / m), lerp(y0, y1, q / m)], b = [lerp(x0, x1, (q + 1.15) / m), lerp(y0, y1, (q + 1.15) / m)]; if (top(...a) < 0 && top(...b) < 0) continue; const at = R.p.length / 3; for (const [e, s] of [[a, -1], [b, -1], [b, 1], [a, 1]]) { const x = e[0] + s * n[0], y = e[1] + s * n[1]; R.p.push(x, Math.max(ground(x, y) + .13, DECK + .05), -y); R.uv.push(x / 3, y / 3); } R.i.push(at, at + 1, at + 2, at, at + 2, at + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(P.c, 3)); g.setIndex(P.i); g.computeVertexNormals(); const kerb = new THREE.Mesh(g, painted); kerb.receiveShadow = true; kerb.name = 'kerb'; scene.add(kerb);
  const tarred = new THREE.BufferGeometry(); tarred.setAttribute('position', new THREE.Float32BufferAttribute(R.p, 3)); tarred.setAttribute('uv', new THREE.Float32BufferAttribute(R.uv, 2)); tarred.setAttribute('normal', new THREE.Float32BufferAttribute(R.p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); tarred.setIndex(R.i); const street = new THREE.Mesh(tarred, tar); street.receiveShadow = true; street.name = 'street'; scene.add(street);

  const by = Object.fromEntries(quays.filter(q => !q.thin).map(q => [q.id, q])), flip = e => [...e].reverse();
  // Water lies on the right of an edge walked southwards along the west shore; boats look out to sea.
  const yachts = ['sloop', 'ketch', 'cutter', 'speed', 'launch', 'sloop', 'trawler', 'cutter', 'ketch'];
  moor('superyacht', by.marina.front[13][0] + 19, by.marina.front[13][1], 0); moor('gulet', by.marina.front[14][0] + 15, by.marina.front[14][1] + 3, .02); moor('gulet', by.marina.front[7][0] + 15, by.marina.front[7][1], -.02);
  berth(by.marina.front, yachts, {seed: 3, from: 6, to: 236, gap: 2, skip: .16});
  berth(by.west.front, ['white', 'blue', 'speed', 'aqua', 'trawler', 'yellow', 'rib', 'navy'], {seed: 5, from: 34, to: 158, gap: 1, skip: .2}); moor('launch', -1803, 78, .85); moor('launch', -1797, 71, .85);
  berth(by.basin.front, ['trawler', 'blue', 'navy', 'speed', 'red', 'white', 'sloop'], {seed: 7, from: 6, gap: 1.4, skip: .2}); berth(by.yard.front, ['trawler', 'red', 'navy', 'speed'], {seed: 9, from: 4, gap: 2.2, skip: .25});
  berth([[-1599, 651], [-1583, 706]], ['blue', 'speed', 'white', 'rib'], {seed: 11, gap: 2}); berth(flip([[-1599, 651], [-1583, 706]]), ['sloop', 'speed', 'trawler'], {seed: 12, gap: 1.6});
  for (const {jetty} of quays.filter(q => q.jetty)) { const [a, b] = jetty; for (const [s, t, n] of [[1, .62, 1], [-1, .95, 2]]) { const x = lerp(a[0], b[0], t) + s * 2.1, y = lerp(a[1], b[1], t); if (hash(Math.round(x), n) < .8) moor(['blue', 'white', 'aqua', 'yellow', 'white', 'rib'][Math.floor(hash(Math.round(x), n, 5) * 6)], x, y, -1.35); } }
  moor('launch', -1690, 413.5, .33);
  // At anchor in the bays, 22 to 95 m off the shore, all heading to the wind.
  const ferry = [-1617, 31]; let n = 0;
  for (const [bx, cy, count, rad] of [[-1640, 330, 20, 330], [-120, -2310, 16, 210], [-640, 960, 10, 170], [-620, 2100, 8, 150], [-1390, -4960, 3, 130], [200, 3010, 9, 200], [-60, -3130, 4, 130], [130, -2330, 6, 120]]) for (let k = 0, got = 0; k < 400 && got < count; k++) {
    const x = bx + (hash(k, bx) - .5) * 2 * rad, y = cy + (hash(k, cy, 2) - .5) * 2 * rad, d = -shore(x, y), t = hash(k, 3); if (d < (t < .5 ? 34 : 18) || d > 110 || Math.hypot(x - ferry[0], y - ferry[1]) < 80 || quays.some(q => q.poly.some(p => Math.hypot(p[0] - x, p[1] - y) < 22)) || boats.some(b => Math.hypot(b.x - x, b.y - y) < 18)) continue;
    got++; n++; moor(t < .34 ? ['sloop', 'cutter', 'ketch'][n % 3] : t < .5 ? ['trawler', 'navy', 'red'][n % 3] : ['blue', 'white', 'speed', 'aqua', 'yellow', 'blue'][n % 6], x, y, 1.2 + (hash(k, 6) - .5) * .5);
  }
  moor('blue', -110, -2219, 2.2); moor('white', -93, -2214, -1.1); moor('speed', -66, -2211, -1.2);

  // Lamps, bollards, nets and crates along the edges.
  const walk = (front, every, f) => { let s = every / 2; front.forEach((p, i) => { const q = front[i + 1]; if (!q) return; const l = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; for (; s < l; s += every) f(p[0] + d[0] * s, p[1] + d[1] * s, d, Math.round(p[0] + d[0] * s)); s -= l; }); };
  const light = (area, x, y, a = 0) => { put(area, lamp, x, y, undefined, a); const z = Math.max(ground(x, y), top(x, y)) + 5.15; for (const s of [-.62, .62]) bulbs.push([x + s * Math.cos(a), y + s * Math.sin(a), z]); lights.push([x, y, z - .4]); solid(x, y, .15, 5); };
  for (const [id, inner] of [['west', 1], ['marina', 1], ['basin', -1], ['yard', -1]]) {
    const side = inner; walk(by[id].front, 7, (x, y, d) => put(id, bollard, x - side * d[1] * .7, y + side * d[0] * .7, DECK)); if (id !== 'yard') walk(by[id].front, 24, (x, y, d) => light(id, x - side * d[1] * 2.2, y + side * d[0] * 2.2, Math.atan2(d[0], -d[1])));
    walk(by[id].front, id === 'marina' ? 38 : 13, (x, y, d, k) => { const X = x - side * d[1] * 1.9, Y = y + side * d[0] * 1.9; put(id, hash(k, 41) < .7 ? nets([0xd9a03a, 0xb5532a, 0xe0b84a, 0x3f8f7a][Math.floor(hash(k, 42) * 4)]) : crates, X, Y, DECK, hash(k, 43) * 6); });
  }
  // Esplanade of the marina: a planted strip between street and quay, parked cars, benches.
  world.planted = []; for (let y = 418; y < 648; y += 5.6) { const x = along(MARINA_ROAD, y) + 6.5; if (x > along(by.marina.front, y) - 7 || blocked(x, y, DECK, 1.2)) continue; world.planted.push([x, y, 1.5 + .7 * hash(Math.round(y), 51), 52, 58, 32]); if (hash(Math.round(y), 52) < .6) world.planted.push([x + 1.8, y + 2.7, .8 + .4 * hash(Math.round(y), 53), 48, 58, 28]); }
  for (let y = 420; y < 650; y += 3.4) { const x = along(MARINA_ROAD, y) + 11, f = along(by.marina.front, y); if (x > f - 9 || hash(Math.round(y * 5), 54) < .35 || blocked(x, y, DECK, 1.6)) continue; put('marina', hash(Math.round(y), 55) < .12 ? taxi : car(PAINT[Math.floor(hash(Math.round(y * 3), 56) * PAINT.length)]), x, y, DECK, .06); rect(x, y, .06, 2.1, .9, 1.5); }
  // The tamarisks of the west shore.
  for (let y = 244; y < 330; y += 8) { const x = coast(y, -1880) - 7; if (!onRoad(x, y, .8) && !blocked(x, y, ground(x, y), 1)) world.planted.push([x, y, 1.9 + .6 * hash(Math.round(y), 57), 50, 58, 31]); }

  // The square: customs house, taxis, parked cars, mopeds.
  const co = Math.cos(HOUSE.a), si = Math.sin(HOUSE.a), spot = (u, v) => [HOUSE.x + u * co + v * si, HOUSE.y + u * si - v * co], hz = 1.32;
  put('square', customs(), ...spot(HOUSE.W, 0), hz, HOUSE.a + Math.PI); addSolid([spot(0, 3.2), spot(HOUSE.W, 3.2), spot(HOUSE.W, HOUSE.D), spot(0, HOUSE.D)], hz + 8.4); addSolid([spot(0, 0), spot(HOUSE.W, 0), spot(HOUSE.W, 3.2), spot(0, 3.2)], hz + 8.4, hz + 3.6); for (let k = 0; k <= 8; k++) { const [x, y] = spot(Math.min(HOUSE.W - .3, Math.max(.3, k * HOUSE.W / 8)), .25); addSolid([[x - .3, y - .3], [x + .3, y - .3], [x + .3, y + .3], [x - .3, y + .3]], hz + 4); }
  for (const [u, v] of [[3, 1.7], [11, 1.7], [19, 1.7], [27, 1.7]]) lights.push([...spot(u, v), hz + 3.2]); put('square', flag, ...spot(HOUSE.W / 2, 1.2), hz + 8.3, .4);
  for (let k = 0; k < 16; k++) for (const row of [0, 1]) { const x = -1742 + k * 2.75 + row * 5, y = 62 - k * 1.62 + row * 9; if (Math.hypot(x + 1690, y - 20) < 14 || hash(k, 61 + row) < .22 || blocked(x, y, DECK, 1.8) || !inPoly(x, y, platform)) continue; put('square', car(PAINT[Math.floor(hash(k, 63 + row) * PAINT.length)]), x, y, DECK, 1.05); rect(x, y, 1.05, 2.1, .9, 1.5); }
  for (const [x, y, a] of [[-1757, 38.6, -.48], [-1751.5, 35.8, -.48], [-1746, 33, -.48]]) { put('square', taxi, x, y, DECK, a); rect(x, y, a, 2.1, .9, 1.5); }
  // Cars and lorries waiting for the boat, hatched yellow along its berth.
  for (let k = 0; k < 9; k++) { const x = -1672 + k * 3, y = 31 - k * 1.8; if (hash(k, 67) < .2 || blocked(x, y, DECK, 1.9) || !inPoly(x, y, platform)) continue; put('square', car(PAINT[Math.floor(hash(k, 68) * PAINT.length)]), x, y, DECK, .98); rect(x, y, .98, 2.1, .9, 1.5); }
  for (const [x, y, cab, load] of [[-1626, 1, 0xf4f3ef, 0x2f5f9c], [-1621.5, -2, 0xb8342c, 0xf4f3ef], [-1617, -5, 0x2f5f9c, 0xe9e2d0]]) if (!blocked(x, y, DECK, 2.6)) { put('square', lorry(cab, load), x, y, DECK, .98); rect(x, y, .98, 3.9, 1.2, 3.3); }
  for (let k = 0; k < 26; k++) { const x = -1668 + k * 3, y = 38.2 - k * 2.02; put('square', [[B3(2.2, .012, .35), 0xe3b52a, 0, .008, 0]], x, y, DECK, .2); }
  for (let k = 0; k < 8; k++) { const [x, y] = spot(33 + k * .95, 3.2); if (!onRoad(x, y, .5) && !blocked(x, y, ground(x, y), .4)) put('square', moped([0xb8342c, 0x7fb3b8, 0xf2f0ea, 0x2b4f78, 0x33363a][k % 5]), x, y, undefined, 1.3); }
  for (const [x, y] of [[-1734, 76], [-1712, 62], [-1690, 47], [-1700, 24], [-1722, 37], [-1745, 58]]) light('square', x, y, .5); if (platform) walk([[-1740, 87], [-1676, 45], [-1615, 5]], 8, (x, y, d) => put('square', bollard, x + d[1] * .8, y - d[0] * .8, DECK));

  // Terrace under an awning against a wall, from p to q, open on the right of the walk.
  const terrace = (area, p, q, deep, stripes, seats, cloth) => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]), at = (u, v) => [p[0] + u * Math.cos(a) + v * Math.sin(a), p[1] + u * Math.sin(a) - v * Math.cos(a)], z = Math.max(...[[0, 0], [L, 0], [0, deep], [L, deep]].map(([u, v]) => { const w = at(u, v); return Math.max(ground(...w), top(...w)); })), parts = [], m = Math.round(L / .6);
    for (let k = 0; k < m; k++) parts.push([B3(L / m, .05, Math.hypot(deep, .6)), stripes[k % stripes.length], (k + .5) * L / m, 2.75, deep / 2, Math.atan2(.6, deep)], [B3(L / m, .25, .04), stripes[k % stripes.length], (k + .5) * L / m, 2.35, deep]);
    for (let u = .1; u < L + .2; u += (L - .2) / Math.max(1, Math.round(L / 4))) { parts.push([CY(.045, .045, 2.45, 6), 0xe9e8e2, u, 1.22, deep - .05]); solid(...at(u, deep - .05), .06, 2.4); } put(area, parts, ...p, z, a);
    for (let u = 1.5; u < L - 1; u += 2.5) { const w = at(u, deep / 2); put(area, table(seats[Math.floor(u) % seats.length], cloth), ...w, undefined, a); solid(...w, .5, .8); lights.length < 4000 && hash(Math.round(u * 3), 71) < .3 && lights.push([...w, z + 2.2]); }
  };
  const BLUE = [0x1f5fc0, 0xf6f4ec], CREAM = [0xf1e8d2, 0xe6d9ba], SEA = [0x1c4fc4];
  terrace('west', [-1812, 59.4], [-1825.5, 75], 3.1, BLUE, SEA, 0xf4f2ea); terrace('west', [-1797.5, 42.6], [-1809, 56], 3.1, CREAM, [0x6b4630, 0x2a6f9c], 0xe8eef0);
  // Beaches: rows of straw parasols and loungers, taverna tables under straw, [centre, radius, parasols, taverna, chairs].
  const beach = (area, bx, cy, rad, near, far, step, f) => { const taken = []; for (let y = cy - rad; y <= cy + rad; y += 1.5) for (let x = bx - rad; x <= bx + rad; x += 1.5) { const s = shore(x, y); if (s < near || s > far || Math.hypot(x - bx, y - cy) > rad || taken.some(p => Math.hypot(p[0] - x, p[1] - y) < step)) continue; const z = ground(x, y); if (z > 4 || onRoad(x, y, 1.6) || blocked(x, y, z, 1.5)) continue; taken.push([x, y]); const e = 3, a = Math.atan2(shore(x, y - e) - shore(x, y + e), shore(x - e, y) - shore(x + e, y)); f(x, y, z, a, taken.length); } };
  const shade = (area, bx, cy, rad, near = 6, far = 9) => beach(area, bx, cy, rad, near, far, 5, (x, y, z, a) => { put(area, straw(), x, y, z, a); solid(x, y, .08, 2.2); for (const s of [-1, 1]) put(area, lounger, x - .4 * Math.cos(a) - s * .95 * Math.sin(a), y - .4 * Math.sin(a) + s * .95 * Math.cos(a), z, a); });
  const taverna = (area, bx, cy, rad, near, far, seats, cloth) => beach(area, bx, cy, rad, near, far, 3.3, (x, y, z, a, k) => { put(area, table(seats[k % seats.length], cloth), x, y, z, a); solid(x, y, .5, .8); if (k % 2) put(area, straw(1.9), x + 1.6 * Math.sin(a), y - 1.6 * Math.cos(a), z, a); if (k % 4 === 0) lights.push([x, y, z + 2.2]); });
  taverna('grikos', -92, -2184, 17, 4, 14, [0x1f5fc0, 0xb23a5c, 0x7a4a8c], 0xeef0ee); shade('grikos', -165, -2228, 42); shade('grikos', -207, -2292, 26, 5, 9);
  for (const [area, bx, cy, r] of [['kampos', 120, 3085, 70], ['meloi', -690, 1050, 110], ['agriolivado', -735, 2130, 70], ['psili', -1485, -4900, 38]]) shade(area, bx, cy, r);
  taverna('meloi', -722, 1046, 20, 12, 19, SEA, 0xf4f2ea); taverna('kampos', 95, 3100, 45, 12, 18, SEA, 0xf4f2ea); taverna('agriolivado', -745, 2185, 28, 11, 20, [0x2a8fb8], 0xf4f2ea); taverna('lambi', 945, 4880, 26, 9, 16, SEA, 0xf7f6f0); taverna('psili', -1455, -4850, 24, 20, 34, SEA, 0xf4f2ea);

  for (const k in areas) { const m = new THREE.Mesh(bake(areas[k]), painted); m.castShadow = m.receiveShadow = true; m.name = 'port-' + k; scene.add(m); }
  const globe = new THREE.InstancedMesh(ball(.19, 10, 8), glow, bulbs.length); bulbs.forEach((p, i) => globe.setMatrixAt(i, O.matrix.makeTranslation(p[0], p[2], -p[1]))); globe.computeBoundingSphere(); scene.add(globe);
  for (const kind in FLEET) { const list = boats.filter(b => b.kind === kind); if (!list.length) continue; const m = crews[kind] = new THREE.InstancedMesh(bake(FLEET[kind][0]), painted, list.length); m.frustumCulled = false; m.receiveShadow = true; m.name = 'fleet-' + kind; scene.add(m); }
  const decks = quays.map(({poly, thin}) => new THREE.ExtrudeGeometry(new THREE.Shape(poly.map(p => new THREE.Vector2(...p))), {depth: thin ? .35 : 4.5, bevelEnabled: false}).rotateX(-Math.PI / 2).translate(0, DECK - (thin ? .35 : 4.5), 0));
  decks.forEach((d, k) => { const m = new THREE.Mesh(d, slab); m.castShadow = m.receiveShadow = true; m.name = 'quay-' + quays[k].id; scene.add(m); });
}
const PAINT = [0xf4f3ef, 0xf4f3ef, 0xb9bdc0, 0x2b3036, 0x8f1f1c, 0x2f5f9c, 0xd6d2c4, 0x6f7a80];
