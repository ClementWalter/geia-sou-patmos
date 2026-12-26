// Waterfront of Skala and the beaches: quays, moored fleet, cafes, parasols.
import * as THREE from 'three';
import {world, V, ground, shore, addSolid, blocked, onRoad, hash, inPoly, segDist, ramp, WATER} from './world.js';
import {B3, CY} from './parts.js';
import {ball, net} from './solids.js';
import {moor, berth, anchorFleet} from './boats.js';
import {FLEET} from './hulls.js';
import {park, PAINT} from './cars.js';

// Height of the quays, and of the ground levelled beneath them.
export const DECK = 1.3; const BED = 1.15;
const lerp = (a, b, t) => a + (b - a) * t, along = (pts, y) => { let k = 1; while (k < pts.length - 1 && (pts[k][1] - y) * (pts[0][1] - y) > 0) k++; const [a, b] = [pts[k - 1], pts[k]]; return lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1] || 1)); };

// Paved platforms standing in the sea: outline, and the edges boats moor to.
export const quays = [];
// First point east of x where the sea begins.
const coast = (y, x) => { while (shore(x, y) > 0 && x < -1650) x += .5; return x + 1.2; };
const MARINA_ROAD = [[-1760, 385], [-1784, 456], [-1797, 496], [-1799, 508], [-1798, 548], [-1794, 577], [-1794, 586], [-1797, 632], [-1795, 655]];
const ferryQuay = () => world.piers.find(p => p.length > 36 && Math.hypot(p[0] + 1740, p[1] - 87) < 5);
// Level of the low town (m): the relief counts its roofs as ground, its streets rise gently from the quays.
const streets = (x, y) => BED + .01 * Math.max(0, 10 - y) + .1 * (Math.max(0, -1815 - x) + Math.max(0, -90 - y) + Math.max(0, x + 1615));
// North of the square the shore road is flat to the feet of its houses, then the ground climbs inland.
const strand = (x, y) => { const d = shore(x, y); return BED + .14 * Math.max(0, d - 28) + .2 * Math.max(0, y - 190) * Math.min(1, Math.max(0, (d - 20) / 8)) + .035 * Math.max(0, y - 226); };
export const lowTown = (x, y) => { const t = Math.min(1, Math.max(0, (y - 40) / 20)), s = streets(x, y); return t ? Math.min(s, lerp(s, strand(x, y), t)) : s; };
function levelTown() {
  const {nx, step, bounds, h, shore: s} = world; for (let y = -140; y <= 265; y += step) for (let x = -1880; x <= -1590; x += step) { const k = Math.round((y - bounds[2]) / step) * nx + Math.round((x - bounds[0]) / step); if (s[k] > 30) h[k] = Math.max(Math.min(80, s[k]), Math.min(h[k], 10 * Math.round(10 * lowTown(x, y)))); }
}
export function levelQuays() {
  levelTown();
  const west = [], marina = [];
  for (let y = 58; y <= 232; y += 6) west.push([coast(y, -1880), y]);
  for (let y = 402; y <= 654; y += 9) marina.push([coast(y, -1790), y]);
  const smooth = e => e.map(([x, y], i) => [(x + (e[i - 1] || [x])[0] + (e[i + 1] || [x])[0]) / 3 + .4, y]), WHOLE = smooth(west), W = WHOLE.map(([x, y]) => [x - 10.5 * ramp(196, 232, y), y]), M = smooth(marina), back = (e, f) => [...e].reverse().map(([x, y]) => [f(x, y), y]);
  quays.push(
    {id: 'west', poly: [[-1781, 50], ...W, ...back(WHOLE, x => x - 13), [-1800, 46]], front: W},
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
  const depth = (x, y, p) => p.reduce((m, a, n) => Math.min(m, segDist(x, y, a, p[(n + 1) % p.length])), 99) * (inPoly(x, y, p) ? 1 : -1), marinaPoly = quays.find(a => a.id === 'marina').poly, inside = new Map();
  for (const p of all) {
    const xs = p.map(v => v[0]), ys = p.map(v => v[1]), at = (v, o) => Math.round((v - o) / step);
    for (let j = at(Math.min(...ys) - 30, bounds[2]); j <= at(Math.max(...ys) + 30, bounds[2]); j++) for (let i = at(Math.min(...xs) - 30, bounds[0]); i <= at(Math.max(...xs) + 30, bounds[0]); i++) { const k = j * nx + i; inside.set(k, Math.max(inside.get(k) ?? -99, depth(bounds[0] + i * step, bounds[2] + j * step, p))); }
  }
  for (const [k, d] of inside) {
    const s = world.shore[k] / 10, m = depth(bounds[0] + k % nx * step, bounds[2] + Math.floor(k / nx) * step, marinaPoly);
    if (d > 3.2 || d > 0 && s > 8) h[k] = BED * 100; else if (s > 8 && d > -14) h[k] = Math.max(h[k], BED * 100); else if (d > -5) h[k] = Math.min(h[k], -150);
    // The street of the marina runs level at the foot of the hill.
    if (s > 8 && m > -30) h[k] = Math.min(h[k], 100 * (BED + Math.max(0, -m - 8) * .5));
    // The shore road and the back of the west quay rest on solid ground up to the waterfront.
    { const x = bounds[0] + k % nx * step, y = bounds[2] + Math.floor(k / nx) * step, back = y >= 58 && y <= 250 ? along(W, y) - x : -1; if (back < 30 && (back > 3.2 || y >= 58 && y <= 250 && along(WHOLE, y) - x > 4.5 && along(WHOLE, y) - x < 30)) h[k] = Math.max(h[k], BED * 100); }
  }
}

// What lies alongside the west quay: kind of boat and northing of its middle.
export const EXCURSIONS = [['tender', 64], ['tender', 76], ['excursion', 100], ['navy', 123]];

// Rows of parked cars on the quay, from and to, after the aerial view.
export const ROWS = [[-1743, 56, -1718.5, 42], [-1749, 51, -1720, 31], [-1744, 43.5, -1720, 27], [-1737, 34, -1722, 23], [-1714, 24, -1705, 34], [-1763, 23.6, -1723, 13], [-1652, -33, -1628, -46]], PLACE = 2.6;

// --- Furniture ---------------------------------------------------------------
const spin = (parts, a, x, y, z) => { const c = Math.cos(a), s = Math.sin(a); return parts.map(([g, color, u = 0, v = 0, w = 0, rx = 0, ry = 0, rz = 0]) => [rx || rz ? g.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz, 'YXZ'))) : g, color, x + u * c + w * s, z + v, -y - u * s + w * c, 0, ry + a, 0]); };
const chair = (c, a, x, z) => spin([[B3(.42, .05, .42), 0xd8bd84, 0, .45, 0], [B3(.05, .46, .42), c, -.2, .7, 0], ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [B3(.045, .46, .045), c, i * .19, .22, j * .19])], a, x, z, 0);
const table = (c, cloth) => [[B3(.85, .05, .85), cloth, 0, .74, 0], [B3(.9, .22, .9), cloth, 0, .64, 0], ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [B3(.05, .6, .05), c, i * .36, .3, j * .36]), ...chair(c, 0, -.85, 0), ...chair(c, Math.PI, .85, 0), ...chair(c, Math.PI / 2, 0, -.85), ...chair(c, -Math.PI / 2, 0, .85)];
const straw = (r = 1.7) => [[CY(.045, .05, 2.3, 6), 0x9a7a50, 0, 1.15, 0], [new THREE.ConeGeometry(r, .6, 12, 1, true), 0xcfae6e, 0, 2.4, 0], [new THREE.ConeGeometry(r * .97, .5, 12, 1, true), 0x8a6d40, 0, 2.33, 0], [new THREE.ConeGeometry(r * .45, .35, 9), 0xb8934f, 0, 2.62, 0]];
const lounger = [[B3(1.35, .08, .6), 0xf3f0e6, .2, .34, 0], [B3(.62, .08, .6), 0xf3f0e6, -.72, .5, 0, 0, 0, -.55], ...[-.8, .75].flatMap(x => [[B3(.05, .32, .05), 0xd9d5c8, x, .16, .25], [B3(.05, .32, .05), 0xd9d5c8, x, .16, -.25]])];
const lamp = [[CY(.06, .11, 5, 8), 0x2c3a3c, 0, 2.5, 0], [CY(.17, .2, .5, 8), 0x2c3a3c, 0, .25, 0], [B3(1.3, .06, .06), 0x2c3a3c, 0, 4.9, 0], [CY(.2, .05, .12, 8), 0x2c3a3c, .62, 4.98, 0], [CY(.2, .05, .12, 8), 0x2c3a3c, -.62, 4.98, 0]];
const bollard = [[CY(.13, .16, .42, 9), 0x24282a, 0, .21, 0], [CY(.22, .22, .1, 9), 0x24282a, 0, .45, 0]];
const crates = [[B3(.7, .22, .45), 0x3f7fb5, 0, .11, 0], [B3(.7, .22, .45), 0xe9e8e2, .05, .33, .04], [B3(.7, .22, .45), 0x3f7fb5, -.75, .11, .1, 0, .3]];
const nets = c => [net(0, .2, 0, .95, c), net(.8, .15, .4, .6, 0xcdbf9c), ...[0, 1, 2, 3, 4].map(k => [ball(.1), 0xf0e6d0, -.6 + .35 * k, .45 - .07 * Math.abs(k - 2), .35 - .12 * k])];
const flag = [[CY(.05, .07, 7, 7), 0xe9e8e2, 0, 3.5, 0], ...Array.from({length: 9}, (_, k) => [B3(1.8, .134, .03), k % 2 ? 0xf6f6f4 : 0x1658b8, .95, 6.8 - .134 * k, 0]), [B3(.67, .67, .04), 0x1658b8, .4, 6.53, 0], [B3(.67, .134, .05), 0xf6f6f4, .4, 6.53, 0], [B3(.134, .67, .05), 0xf6f6f4, .4, 6.53, 0]];

// `kit`: the scene, its painted material, `bake`, `glow`, `lights`, concrete, flagstones, tar, and the frame of the customs house.
export function buildPort({scene, painted, bake, glow, lights, slab, flags, tar, house}) {
  const areas = {}, bulbs = [], put = (area, parts, x, y, z = Math.max(ground(x, y), top(x, y)), a = 0) => (areas[area] ||= []).push(...spin(parts, a, x, y, z)), top = (x, y) => quays.some(q => inPoly(x, y, q.poly)) || platform && inPoly(x, y, platform) ? DECK : -1e9;
  const main = ferryQuay(), platform = main && Array.from({length: main.length / 2 - 1}, (_, k) => [main[2 * k], main[2 * k + 1]]);
  const solid = (x, y, r, h, z = top(x, y)) => addSolid([[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], Math.max(z, ground(x, y)) + h);
  // Kerb and weed-darkened foot of the walls.
  const P = {p: [], c: [], i: []}, face = (a, b, z0, z1, c0, c1) => { const at = P.p.length / 3; P.p.push(a[0], z0, -a[1], b[0], z0, -b[1], b[0], z1, -b[1], a[0], z1, -a[1]); for (const c of [c0, c0, c1, c1]) P.c.push(...c); P.i.push(at, at + 1, at + 2, at, at + 2, at + 3); };
  for (const q of [...quays.map(q => q.poly), ...(platform ? [platform] : [])]) { const s = Math.sign(THREE.ShapeUtils.area(q.map(p => new THREE.Vector2(...p)))); q.forEach((a, i) => { const b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [s * (b[1] - a[1]) / l, -s * (b[0] - a[0]) / l], o = (p, d) => [p[0] + n[0] * d, p[1] + n[1] * d]; face(o(a, .03), o(b, .03), -2, WATER + .35, [.03, .04, .03], [.16, .17, .12]); const m = Math.max(1, Math.round(l / 1.5)), on = (t, d) => { const c = [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; return d ? o(c, d) : c; }, z = DECK + .012; for (let e = 0; e < m; e++) { const mid = on((e + .5) / m, .3); if (onRoad(...mid, .4) || ground(...on((e + .5) / m, 4)) > .9 || quays.some(w => w.poly !== q && !w.thin && inPoly(...mid, w.poly))) continue; const [A, B, V, U] = [on(e / m, 0), on((e + 1) / m, 0), on((e + 1) / m, -.45), on(e / m, -.45)], at = P.p.length / 3; for (const c of [A, B, V, U]) P.p.push(c[0], z, -c[1]); for (let k = 0; k < 4; k++) P.c.push(.72, .68, .6); P.i.push(at, at + 1, at + 2, at, at + 2, at + 3); } }); }
  // Streets crossing the quays, and without a break along the front and by the terminal.
  const tarry = (x, y) => x < -1780 && y > 40 && y < 340 && x > -1875 && shore(x, y) < 24 || x > -1700 && x < -1600 && y > -62 && y < 0;
  const R = {p: [], uv: [], i: []}; for (const r of world.roads) if (r.w > 4) for (let k = 2; k < r.p.length; k += 2) { const [x0, y0, x1, y1] = r.p.slice(k - 2, k + 2), L = Math.hypot(x1 - x0, y1 - y0) || 1, n = [-(y1 - y0) / L * r.w / 2, (x1 - x0) / L * r.w / 2], m = Math.ceil(L / 3); if (x0 < -1900 || x0 > -1440 || y0 < -110 || y0 > 760) continue;
    for (let q = 0; q < m; q++) { const a = [lerp(x0, x1, q / m), lerp(y0, y1, q / m)], b = [lerp(x0, x1, (q + 1.15) / m), lerp(y0, y1, (q + 1.15) / m)]; if (top(...a) < 0 && top(...b) < 0 && !tarry(...a)) continue; const at = R.p.length / 3; for (const [e, s] of [[a, -1], [b, -1], [b, 1], [a, 1]]) { const x = e[0] + s * n[0], y = e[1] + s * n[1]; R.p.push(x, Math.max(ground(x, y) + .15, DECK + .03), -y); R.uv.push(x / 3, y / 3); } R.i.push(at, at + 1, at + 2, at, at + 2, at + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(P.c, 3)); g.setIndex(P.i); g.computeVertexNormals(); const kerb = new THREE.Mesh(g, painted); kerb.receiveShadow = true; kerb.name = 'kerb'; scene.add(kerb);
  const tarred = new THREE.BufferGeometry(); tarred.setAttribute('position', new THREE.Float32BufferAttribute(R.p, 3)); tarred.setAttribute('uv', new THREE.Float32BufferAttribute(R.uv, 2)); tarred.setAttribute('normal', new THREE.Float32BufferAttribute(R.p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); tarred.setIndex(R.i); const street = new THREE.Mesh(tarred, tar); street.receiveShadow = true; street.name = 'street'; scene.add(street);

  const by = Object.fromEntries(quays.filter(q => !q.thin).map(q => [q.id, q])), flip = e => [...e].reverse();
  // Water lies on the right of an edge walked southwards along the west shore; boats look out to sea.
  const yachts = ['sloop', 'ketch', 'cutter', 'speed', 'launch', 'sloop', 'trawler', 'cutter', 'ketch'];
  moor('superyacht', by.marina.front[13][0] + 19, by.marina.front[13][1], 0); moor('gulet', by.marina.front[14][0] + 15, by.marina.front[14][1] + 3, .02); moor('gulet', by.marina.front[7][0] + 15, by.marina.front[7][1], -.02);
  berth(by.marina.front, yachts, {seed: 3, from: 6, to: 236, gap: 2, skip: .16});
  // The excursion boats lie alongside north of the square: two small cabin boats at the corner, the white ship, a blue caique.
  for (const [kind, y] of EXCURSIONS) { const f = by.west.front, x = along(f, y), dx = along(f, y + 3) - along(f, y - 3), a = Math.atan2(6, dx), w = FLEET[kind][2]; moor(kind, x + (w + .7) * Math.sin(a), y - (w + .7) * Math.cos(a), a); }
  berth(by.west.front, ['white', 'blue', 'speed', 'aqua', 'trawler', 'yellow', 'rib', 'navy'], {seed: 5, from: 80, to: 158, gap: 1, skip: .2}); moor('launch', -1803, 78, .85); moor('launch', -1797, 71, .85);
  berth(by.basin.front, ['trawler', 'blue', 'navy', 'speed', 'red', 'white', 'sloop'], {seed: 7, from: 6, gap: 1.4, skip: .2}); berth(by.yard.front, ['trawler', 'red', 'navy', 'speed'], {seed: 9, from: 4, gap: 2.2, skip: .25});
  berth([[-1599, 651], [-1583, 706]], ['blue', 'speed', 'white', 'rib'], {seed: 11, gap: 2}); berth(flip([[-1599, 651], [-1583, 706]]), ['sloop', 'speed', 'trawler'], {seed: 12, gap: 1.6});
  for (const {jetty} of quays.filter(q => q.jetty)) { const [a, b] = jetty; for (const [s, t, n] of [[1, .62, 1], [-1, .95, 2]]) { const x = lerp(a[0], b[0], t) + s * 2.1, y = lerp(a[1], b[1], t); if (hash(Math.round(x), n) < .8) moor(['blue', 'white', 'aqua', 'yellow', 'white', 'rib'][Math.floor(hash(Math.round(x), n, 5) * 6)], x, y, -1.35); } }
  moor('launch', -1690, 413.5, .33);
  // Caiques stern to the fishing quay.
  berth([[-1604, -67], [-1575, -20]], ['trawler', 'navy', 'blue', 'red', 'white', 'trawler'], {seed: 21, from: 3, to: 34, gap: 1.6, skip: 0});
  anchorFleet(quays);

  // Lamps, bollards, nets and crates along the edges.
  const walk = (front, every, f) => { let s = every / 2; front.forEach((p, i) => { const q = front[i + 1]; if (!q) return; const l = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; for (; s < l; s += every) f(p[0] + d[0] * s, p[1] + d[1] * s, d, Math.round(p[0] + d[0] * s)); s -= l; }); };
  const light = (area, x, y, a = 0) => { put(area, lamp, x, y, undefined, a); const z = Math.max(ground(x, y), top(x, y)) + 5.15; for (const s of [-.62, .62]) bulbs.push([x + s * Math.cos(a), y + s * Math.sin(a), z]); lights.push([x, y, z - .4]); solid(x, y, .15, 5); };
  for (const [id, inner] of [['west', 1], ['marina', 1], ['basin', -1], ['yard', -1]]) {
    const side = inner; walk(by[id].front, 7, (x, y, d) => { const X = x - side * d[1] * .7, Y = y + side * d[0] * .7; if (!onRoad(X, Y, 1.2)) put(id, bollard, X, Y, DECK); }); if (id !== 'yard') walk(by[id].front, 24, (x, y, d) => light(id, x - side * d[1] * 2.2, y + side * d[0] * 2.2, Math.atan2(d[0], -d[1])));
    walk(by[id].front, id === 'marina' ? 38 : 13, (x, y, d, k) => { const X = x - side * d[1] * 1.9, Y = y + side * d[0] * 1.9; if (!onRoad(X, Y, 2)) put(id, hash(k, 41) < .7 ? nets([0xd9a03a, 0xb5532a, 0xe0b84a, 0x3f8f7a][Math.floor(hash(k, 42) * 4)]) : crates, X, Y, DECK, hash(k, 43) * 6); });
  }
  // Esplanade of the marina: a planted strip between street and quay, parked cars, benches.
  for (let y = 418; y < 648; y += 5.6) { const x = along(MARINA_ROAD, y) + 6.5; if (x > along(by.marina.front, y) - 7 || blocked(x, y, DECK, 1.2)) continue; world.planted.push([x, y, 1.5 + .7 * hash(Math.round(y), 51), 52, 58, 32]); if (hash(Math.round(y), 52) < .6) world.planted.push([x + 1.8, y + 2.7, .8 + .4 * hash(Math.round(y), 53), 48, 58, 28]); }
  for (let y = 420; y < 650; y += 3.4) { const x = along(MARINA_ROAD, y) + 11, f = along(by.marina.front, y); if (x > f - 9 || hash(Math.round(y * 5), 54) < .35 || blocked(x, y, DECK, 1.6)) continue; park(hash(Math.round(y), 55) < .12 ? 'taxi' : 'car', x, y, DECK, .06, PAINT[Math.floor(hash(Math.round(y * 3), 56) * PAINT.length)]); }

  // The square: customs house, taxis, parked cars, mopeds.
  const co = Math.cos(house.a), si = Math.sin(house.a);
  // Parked cars in the rows of the aerial view: from, to, nose turned from the row.
  // The row before the customs house stands empty.
  for (const [x0, y0, x1, y1] of ROWS.filter(r => r[0] !== -1763)) { const l = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0); for (let d = 0; d < l; d += PLACE) { const h = Math.round((x0 + (x1 - x0) * d / l) * 7), out = .9 * (hash(h, 66) - .5), x = x0 + (x1 - x0) * d / l - out * Math.sin(a), y = y0 + (y1 - y0) * d / l + out * Math.cos(a); if (hash(h, 61) < .12 || blocked(x, y, DECK, 1.4)) continue; park('car', x, y, Math.max(DECK, ground(x, y) + .13), a + Math.PI / 2 + .17 * (hash(h, 62) - .5) + (hash(h, 64) < .3 ? Math.PI : 0), PAINT[Math.floor(hash(h, 63) * PAINT.length)]); } }
  // Scooters left along the north wall of the customs house.
  for (let u = .9; u < 30; u += u < 7 ? 1 : 2.15) { const x = house.x + u * co - 1.05 * si, y = house.y + u * si + 1.05 * co; if (hash(Math.round(u * 9), 73) > .25 && !blocked(x, y, ground(x, y) + .1, .45)) park('moped', x, y, ground(x, y) + .13, house.a + .3 * (hash(Math.round(u * 9), 74) - .5), [0x33363a, 0xf2f0ea, 0x2b4f78, 0x7a1f1c][Math.floor(4 * hash(Math.round(u * 9), 75))]); }
  for (const [x, y, a] of [[-1746, 33, -.48], [-1740.5, 30.2, -.48], [-1735, 27.4, -.48]]) { park('taxi', x, y, DECK, a); }
  // Cars and lorries waiting for the boat, hatched yellow along its berth.
  for (let k = 0; k < 9; k++) { const x = -1672 + k * 3, y = 31 - k * 1.8; if (hash(k, 67) < .2 || blocked(x, y, DECK, 1.9) || !inPoly(x, y, platform)) continue; park('car', x, y, DECK, .98, PAINT[Math.floor(hash(k, 68) * PAINT.length)]); }
  for (const [kind, x, y, a, paint] of [['lorry', -1693, 37, -.58, 0x2f5f9c], ['lorry', -1682, 30, -.58, 0xf4f3ef], ['van', -1701, 42, -.58, 0xf2f0ea], ['van', -1671, 23, -.58, 0xf2f0ea], ['pickup', -1727, 66, .9, 0xb8342c], ['van', -1690, 27, 2.56, 0x2b4f78]]) if (!blocked(x, y, DECK, 1.6)) park(kind, x, y, DECK, a, paint);
  for (const [x, y, cab] of [[-1626, 1, 0xf4f3ef], [-1621.5, -2, 0xb8342c], [-1617, -5, 0x2f5f9c]]) if (!blocked(x, y, DECK, 2.6)) park('lorry', x, y, DECK, .98, cab);
  for (let k = 0; k < 26; k++) { const x = -1668 + k * 3, y = 38.2 - k * 2.02; put('square', [[B3(2.2, .012, .35), 0xe3b52a, 0, .05, 0]], x, y, DECK, .2); }
  // Mopeds nose to the arcade of the post office.
  for (let k = 0; k < 19; k++) { const v = .8 + k * .95, x = house.x - 1.5 * co + v * si, y = house.y - 1.5 * si - v * co; if (hash(k, 69) > .15 && !blocked(x, y, ground(x, y), .3)) park('moped', x, y, ground(x, y) + .13, house.a + .12 * (hash(k, 70) - .5), [0x33363a, 0x7fb3b8, 0xf2f0ea, 0x2b4f78, 0xb8342c][Math.floor(5 * hash(k, 72))]); }
  for (const [x, y] of [[-1734, 76], [-1712, 62], [-1690, 47], [-1700, 24], [-1722, 37], [-1745, 58]]) light('square', x, y, .5); if (platform) walk([[-1740, 87], [-1676, 45], [-1615, 5]], 8, (x, y, d) => put('square', bollard, x + d[1] * .8, y - d[0] * .8, DECK));

  // Terrace under an awning against a wall, from p to q, open on the right of the walk.
  const terrace = (area, p, q, deep, stripes, seats, cloth) => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]), at = (u, v) => [p[0] + u * Math.cos(a) + v * Math.sin(a), p[1] + u * Math.sin(a) - v * Math.cos(a)], z = Math.max(...[[0, 0], [L, 0], [0, deep], [L, deep]].map(([u, v]) => { const w = at(u, v); return Math.max(ground(...w), top(...w)); })), parts = [], m = Math.round(L / .6);
    for (let k = 0; k < m; k++) parts.push([B3(L / m, .05, Math.hypot(deep, .6)), stripes[k % stripes.length], (k + .5) * L / m, 2.75, deep / 2, Math.atan2(.6, deep)], [B3(L / m, .25, .04), stripes[k % stripes.length], (k + .5) * L / m, 2.35, deep]);
    for (let u = .1; u < L + .2; u += (L - .2) / Math.max(1, Math.round(L / 4))) { parts.push([CY(.045, .045, 2.45, 6), 0xe9e8e2, u, 1.22, deep - .05]); solid(...at(u, deep - .05), .06, 2.4); } put(area, parts, ...p, z, a);
    for (let u = 1.5; u < L - 1; u += 2.5) { const w = at(u, deep / 2); put(area, table(seats[Math.floor(u) % seats.length], cloth), ...w, undefined, a); solid(...w, .5, .8); lights.length < 4000 && hash(Math.round(u * 3), 71) < .3 && lights.push([...w, z + 2.2]); }
  };
  const BLUE = [0x1f5fc0, 0xf6f4ec], CREAM = [0xf1e8d2, 0xe6d9ba], SEA = [0x1c4fc4];
  terrace('west', [-1812, 59.4], [-1825.5, 75], 3.1, BLUE, SEA, 0xf4f2ea); 
  // Beaches: rows of straw parasols and loungers, taverna tables under straw, [centre, radius, parasols, taverna, chairs].
  const beach = (area, bx, cy, rad, near, far, step, f) => { const taken = []; for (let y = cy - rad; y <= cy + rad; y += 1.5) for (let x = bx - rad; x <= bx + rad; x += 1.5) { const s = shore(x, y); if (s < near || s > far || Math.hypot(x - bx, y - cy) > rad || taken.some(p => Math.hypot(p[0] - x, p[1] - y) < step)) continue; const z = ground(x, y); if (z > 4 || onRoad(x, y, 1.6) || blocked(x, y, z, 1.5)) continue; taken.push([x, y]); const e = 3, a = Math.atan2(shore(x, y - e) - shore(x, y + e), shore(x - e, y) - shore(x + e, y)); f(x, y, z, a, taken.length); } };
  const shade = (area, bx, cy, rad, near = 6, far = 9) => beach(area, bx, cy, rad, near, far, 5, (x, y, z, a) => { put(area, straw(), x, y, z, a); solid(x, y, .08, 2.2); for (const s of [-1, 1]) put(area, lounger, x - .4 * Math.cos(a) - s * .95 * Math.sin(a), y - .4 * Math.sin(a) + s * .95 * Math.cos(a), z, a); });
  const taverna = (area, bx, cy, rad, near, far, seats, cloth) => beach(area, bx, cy, rad, near, far, 3.3, (x, y, z, a, k) => { put(area, table(seats[k % seats.length], cloth), x, y, z, a); solid(x, y, .5, .8); if (k % 2) put(area, straw(1.9), x + 1.6 * Math.sin(a), y - 1.6 * Math.cos(a), z, a); if (k % 4 === 0) lights.push([x, y, z + 2.2]); });

  for (const k in areas) { const m = new THREE.Mesh(bake(areas[k]), painted); m.castShadow = m.receiveShadow = true; m.name = 'port-' + k; scene.add(m); }
  const globe = new THREE.InstancedMesh(ball(.19, 10, 8), glow, bulbs.length); bulbs.forEach((p, i) => globe.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p[0], p[2], -p[1]))); globe.computeBoundingSphere(); scene.add(globe);
  const decks = quays.map(({poly, thin}) => new THREE.ExtrudeGeometry(new THREE.Shape(poly.map(p => new THREE.Vector2(...p))), {depth: thin ? .35 : 4.5, bevelEnabled: false}).rotateX(-Math.PI / 2).translate(0, DECK - (thin ? .35 : 4.5), 0));
  decks.forEach((d, k) => { const m = new THREE.Mesh(d, quays[k].id === 'square' ? flags : slab); if (m.material === flags) d.setAttribute('color', new THREE.BufferAttribute(new Float32Array(3 * d.attributes.position.count).fill(1), 3)); m.castShadow = m.receiveShadow = true; m.name = 'quay-' + quays[k].id; scene.add(m); });
}
