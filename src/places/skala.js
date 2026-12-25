// Skala: the customs house and its tower, the harbour front, the ferry terminal, the square, the twin-domed church.
import {world, ground, hash, inPoly, inAny, onRoad, blocked, shore, WATER} from '../world.js';
import {buildTufts} from '../plants.js';
import {matter} from '../materials.js';
import {Kit, surface, wall, sash, door, railing, balcony, awning, hip, house, streak, rect, pave, box, tube, ball, slabOf, gate, cut, LIME, OCHRE, BROWN, IRON} from '../build.js';
import {lights, bake, glow} from '../parts.js';
import {careen} from '../boats.js';
import {SQUARE, flags} from './square.js';
import {divide, houston} from '../skala/houston.js';
import {gableHouse} from '../skala/gable.js';
import {waterfront, arion, ARION} from '../skala/waterfront.js';
import {motoLeo} from '../skala/motoleo.js';
import {DECK, ROWS, PLACE, quays, buildPort} from '../port.js';
import * as THREE from 'three';

// Footprints of the map modelled here, each known by its first corner.
const FIRST = {pier: '-1765.1_61.7', kiosk: '-1755.6_69.5', terminal: '-1668.3_13', west: '-1827.6_77.4', corner: '-1769.9_-2.4', lane: '-1772.4_-90.6', big: '-1761.8_-12.3', row: '-1725.6_-14.8', gap: '-1740.5_-13.2', church: '-1660.8_-40.8', cafe: '-1803.4_6.1', shade: '-1797.9_-17', shed: '-1604.4_-32.9', store: '-1622.6_-37.5'};
const first = b => b.p[0] + '_' + b.p[1], mine = new Set(Object.values(FIRST));
export const claims = b => mine.has(first(b));
// Middle of the shore road from the square northwards, and strips beside it: quads between two distances to its left, seen going north.
const WAY = [[-1784, 43], [-1790, 47], [-1799, 55], [-1837, 101], [-1856, 127], [-1860, 134], [-1862, 142], [-1863, 149], [-1863, 163], [-1862, 177], [-1858, 196], [-1850, 224]];
const beside = (o, p, way = WAY) => { const n = way.map((_, i) => { const a = way[Math.max(0, i - 1)], b = way[Math.min(way.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(a[1] - b[1]) / l, (b[0] - a[0]) / l]; }), at = (i, d) => [way[i][0] + d * n[i][0], way[i][1] + d * n[i][1]]; return way.slice(1).map((_, i) => [at(i, o), at(i + 1, o), at(i + 1, p), at(i, p)]); };
// Pavement before the houses of the front, and the verge joining the road to the quay a hair below its deck.
export const FRONT = beside(3, 11.5), VERGE = beside(-7, 3), HAIR = 1.27;
// Roadway beyond the quay, drawn a little above the ground.
const COAST = [[-1850, 224], [-1845, 237], [-1837, 254], [-1826, 272], [-1797, 315], [-1779, 336]], TAIL = beside(-4, 3.3, COAST), GUTTER = beside(-4, -2.9, COAST);
// Shingle strand below the wall of the road, north of the quay, down into the water.
const SHINGLE = beside(-24, -4, [[-1858, 196], [-1850, 224], [-1845, 237], [-1837, 254], [-1826, 272], [-1797, 315], [-1779, 336]]).concat([[[-1612, -70], [-1604, -98], [-1570, -98], [-1586, -70]]]);
// Concrete between the street of the port, the apron and the fishing beach.
const LOT = [[[-1702, -22], [-1700, -40], [-1664, -40], [-1690, -26]], [[-1692, -12], [-1690, -27], [-1664, -40], [-1662, -26]], [[-1664, -26], [-1664, -42], [-1640, -48], [-1636, -26]], [[-1640, -26], [-1644, -48], [-1606, -70], [-1598, -58]]];
// Paved ground where nothing grows.
export const clear = [...FRONT, ...VERGE, ...beside(-24, -7), ...SHINGLE, ...LOT, [[-1845, 100], [-1838, 40], [-1800, -20], [-1690, -60], [-1600, -60], [-1600, 20], [-1740, 90], [-1785, 60]], [[-1612, -58], [-1586, -58], [-1572, -112], [-1602, -112]]];
export const LEVEL = 1.32;
const BLUE = 0x2f5f92, GREEN = 0x3f6b5c, CREAM = 0xf0e6cf, near = {fine: true};

// Row of pointed arches on squat columns of sandstone: n bays along L, springing at 1.5 m.
function arcade(k, L, n, top, {first = true, t = .5} = {}) {
  const bay = L / n, foot = 1.5, out = [[0, foot]];
  for (let i = 0; i < n; i++) out.push(...gate((i + .5) * bay, foot, bay - .62, 2.35, 'pointed')); out.push([L, foot], [L, top], [0, top]);
  k.add('plaster', slabOf(out, t), LIME, 0, 0, -t);
  for (let i = first ? 0 : 1; i <= n; i++) { const u = Math.min(L - .28, Math.max(.28, i * bay)); k.add('plaster', tube(.36, .42, 1.2, 18), OCHRE, u, .6, -t / 2); k.add('plaster', tube(.5, .37, .2, 18), OCHRE, u, 1.26, -t / 2); k.add('plaster', box(.98, .15, t + .34), OCHRE, u, 1.43, -t / 2); k.solid(u - .4, u + .4, -t, .05, undefined, 4); }
}
// Scalloped corbel table under the top of the tower: trefoil hollows between pendants.
function corbels(k, L, n, h, top) {
  const b = L / n, out = [[0, h]], half = [[.1, 0], [.14, .28], [.24, .46], [.34, .5], [.35, .72], [.4, .9], [.5, 1]];
  for (let i = 0; i < n; i++) for (const [x, y] of [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [1 - x, y])]) out.push([(i + x) * b, h + y * 1.7]);
  out.push([L, h], [L, top], [0, top]); k.add('plaster', slabOf(out, .55), LIME, 0, 0, -.55); k.add('plaster', box(L - 1, 1.75, .04), SHADE, L / 2, h + .88, -.42);
}
// Limewash in the shade of the arcades, and deeper inside the porch of the tower.
const SHADE = 0x8d8983, DEEP = 0x45423e;
const cornice = (k, u0, u1, h, d = 0, s = 1) => { k.add('plaster', box(u1 - u0, .16 * s, .5), OCHRE, (u0 + u1) / 2, h + .08 * s, d - .1); k.add('plaster', box(u1 - u0 + .16, .12 * s, .66), OCHRE, (u0 + u1) / 2, h + .22 * s, d - .1); };
// Iron cage of a street lantern on its arm.
const lantern = (k, u, h) => { k.bar('paint', [u, h, 0], [u, h, .8], .025, IRON); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; k.bar('paint', [u + .19 * Math.cos(a), h - .05, .8 + .19 * Math.sin(a)], [u + .24 * Math.cos(a), h + .95, .8 + .24 * Math.sin(a)], .012, IRON, near); } for (const y of [0, .45, .92]) k.add('paint', new THREE.TorusGeometry(.22, .014, 4, 14), IRON, u, h + y, .8, {rx: Math.PI / 2, fine: true}); k.add('glass', tube(.09, .07, .3, 8), 0xf2e2bb, u, h + .35, .8, near); };

// The customs house and post office of 1930: arcades along the port and the square, the tower on their corner.
const HOUSE = {x: -1767.5, y: 19.7, a: -.235, W: 31, D: 18.5, T: 7.8, H: 4.95};
function customs(k) {
  const {W, D, T, H, a} = HOUSE, c = Math.cos(a), s = Math.sin(a), wing = W - T, side = D - T;
  k.at(HOUSE.x + W * c, HOUSE.y + W * s, LEVEL, a + Math.PI, () => {
    // North front: five tall narrow pointed openings, a small balcony by the tower.
    { const n = 5, bay = wing / n, o = Array.from({length: n}, (_, i) => ({u: (i + .5) * bay, h: .02, w: 1.7, H: 3.75, arch: 'pointed'})); wall(k, wing, -.5, H, o); for (let i = 0; i <= n; i++) k.solid(Math.max(0, i * bay - bay / 2 + .85), Math.min(wing, i * bay + bay / 2 - .85), -.35, .05, undefined, 4); for (const q of o) k.add('plaster', box(2, .1, .5), OCHRE, q.u, .06, .05); balcony(k, wing - 2.4, 4.02, 2.3); cornice(k, 0, wing, H); }
    // Behind the arcade: rooms, vault, floor.
    k.sub(0, 0, -3.3, 0, () => { const holes = []; for (let i = 0; i < 6; i++) holes.push({u: (i + .5) * wing / 6, h: i % 3 === 1 ? .02 : .9, w: i % 3 === 1 ? 1.5 : 1.2, H: i % 3 === 1 ? 2.75 : 1.8, arch: 'round'}); wall(k, wing, -.5, H, holes, {tint: SHADE}); for (const o of holes) o.h < .1 ? door(k, o, {paint: BROWN}) : sash(k, o); });
    k.add('plaster', box(W - .3, .25, 3.3), SHADE, W / 2 - .1, H - .55, -1.75); k.add('terracotta', box(W - .2, .16, 3.4), 0xffffff, W / 2 - .05, .05, -1.72);
    // Terraces of red tiles, a stair head and the upper rooms beside the tower.
    k.add('plaster', box(W - .7, .16, D - .7), 0xd8a78f, W / 2, H - .2, -D / 2); k.sub(wing - 6.2, H - .2, -1.4, 0, () => block(k, 6.2, 7.6, 3.1, [[1.6, 4.4], [2, 5.4], [], []]));
    k.sub(3, H - .2, -10.5, 0, () => block(k, 7, 6.5, 2.7, [[1.8, 5], [2], [], []]));
    k.sub(0, 0, -D, 0, () => { wall(k, .01, 0, H); });
    k.solid(0, W - 3.3, -D, -3.3, undefined, H); k.solid(0, W, -3.3, 0, 3.9, H); k.solid(wing, W, -T, 0, 3.9, 15);
    // Flag of the port office.
    k.bar('paint', [wing / 2, H, -.4], [wing / 2, H + 5.6, -.4], .045, 0xe9e8e2, {sides: 8}); for (let i = 0; i < 9; i++) k.add('cloth', box(1.7, .125, .02), i % 2 ? 0xf6f6f4 : 0x1658b8, wing / 2 + .9, H + 5.45 - .125 * i, -.4); k.add('cloth', box(.62, .625, .03), 0x1658b8, wing / 2 + .36, H + 5.2, -.4); k.add('cloth', box(.62, .125, .035), 0xf6f6f4, wing / 2 + .36, H + 5.2, -.4); k.add('cloth', box(.125, .62, .035), 0xf6f6f4, wing / 2 + .36, H + 5.2, -.4);
    for (let i = 0; i < 6; i += 2) lights.push(k.spot((i + .5) * wing / 6, 3, -1.6));
    k.sub(wing, 0, 0, 0, () => tower(k)); lantern(k, wing + .6, 5.1);
    // Front on the square: three arches of the post office.
    k.sub(W, 0, 0, Math.PI / 2, () => {
      k.sub(T, 0, 0, 0, () => { arcade(k, side, 3, H, {first: false}); cornice(k, 0, side, H); k.add('terracotta', box(side, .16, 3.4), 0xffffff, side / 2, .05, -1.72); k.add('plaster', box(side, .25, 3.3), SHADE, side / 2, H - .55, -1.75);
        k.sub(0, 0, -3.3, 0, () => { const o = [{u: 1.8, h: .95, w: 1.15, H: 1.75, arch: 'round'}, {u: 5.3, h: .3, w: 1.5, H: 2.6, arch: 'round'}, {u: 8.8, h: .3, w: 1.5, H: 2.6, arch: 'round'}]; wall(k, side - .3, -.5, H, o, {tint: SHADE}); sash(k, o[0]); door(k, o[1], {paint: 0x5e2417}); door(k, o[2], {paint: 0x5e2417}); k.add('plaster', box(6, .3, .7), LIME, 7, .1, .35); });
        k.add('plaster', slabOf([[0, 0], [1.05, 0], [1.05, 1.15], [0, 1.15]], .05), 0xffffff, 1.4, 4.05 - .35, 0); k.add('gloss', box(.45, .75, .3), 0xe8a81c, 7, 1.35, -.3); lantern(k, side - .7, 2.9); lights.push(k.spot(5, 3, -1.6)); });
    });
    // South and east fronts.
    k.sub(W, 0, -D, Math.PI, () => { const o = [{u: 1.75, h: .02, w: 2.3, H: 3.3, arch: 'pointed'}]; for (let i = 1; i < 9; i++) o.push({u: 1.9 + i * 3.4, h: i % 4 === 2 ? .02 : 1, w: 1.05, H: i % 4 === 2 ? 2.4 : 1.6, arch: 'round'}); wall(k, W, -.8, H, o); k.solid(0, .6, -.35, .05, undefined, H); k.solid(2.9, 3.4, -.35, .05, undefined, H); for (const q of o) if (q.arch !== 'pointed') q.h < .1 ? door(k, q, {paint: BROWN}) : sash(k, q); cornice(k, 0, W, H); });
    k.sub(0, 0, -D, -Math.PI / 2, () => { const o = [3.5, 7, 10.5, 14].map(u => ({u, h: 1, w: 1.05, H: 1.6, arch: 'round'})); wall(k, D - .5, -.8, H, o); o.forEach(q => sash(k, q)); cornice(k, 0, D, H); });
  });
}
// Plain block L by D by H with small windows: abscissae of them on each side.
function block(k, L, D, H, fronts, {par = .35, paint = BROWN} = {}) {
  [[0, 0, 0, L], [L, 0, Math.PI / 2, D], [L, -D, Math.PI, L], [0, -D, -Math.PI / 2, D]].forEach(([u, d, turn, l], i) => k.sub(u, 0, d, turn, () => { const o = (fronts[i] || []).map(x => ({u: x, h: 1, w: .85, H: 1.2})); wall(k, l, 0, H + par, o); o.forEach(q => sash(k, q, {paint})); k.add('plaster', box(l + .2, .13, .46), OCHRE, l / 2, H + par, -.12); }));
  k.add('concrete', box(L - .2, .2, D - .2), 0xe8e4da, L / 2, H - .1, -D / 2);
}
// Arched window of the porch: dark behind its brown bars.
const grille = (k, {u, h, w, H}) => { k.add('paint', slabOf(gate(u, h, w, H, 'round'), .04), 0x17110d, 0, 0, 0); for (const x of [-.28, 0, .28]) k.add('paint', box(.035, H - .2, .03), BROWN, u + x, h + (H - .2) / 2, .06); for (const y of [.45, 1, H - w / 2]) k.add('paint', box(w, .035, .03), BROWN, u, h + y, .06); };
// Inside the two open arches of the tower: the far walls in deep shade with their arched openings, floor and iron benches.
function porch(k) {
  const {T} = HOUSE, panes = [2.3, 5.5].map(u => ({u, h: .9, w: 1.1, H: 1.9, arch: 'round'})), inner = {u: 2.2, h: .02, w: 1.2, H: 2.6, arch: 'round'};
  k.sub(0, 0, -T + .35, 0, () => { wall(k, T, -.5, 4.4, [], {tint: DEEP}); panes.forEach(o => grille(k, o)); });
  k.sub(0, 0, -3.3, Math.PI / 2, () => { wall(k, T - 3.65, -.5, 4.4, [inner], {tint: DEEP}); door(k, inner, {paint: BROWN, stone: null}); });
  k.add('terracotta', box(T - .2, .16, T - 3.4), 0xffffff, T / 2, .05, -(T + 3.4) / 2);
  bench(k, 4.2, -T + .8);
}
function tower(k) {
  const {T} = HOUSE, top = 14.6, sides = [[0, 0, 0], [T, 0, Math.PI / 2], [T, -T, Math.PI], [0, -T, -Math.PI / 2]];
  sides.forEach(([u, d, turn], i) => k.sub(u, 0, d, turn, () => {
    const open = i < 2, pair = [T / 2 - .72, T / 2 + .72].map(x => ({u: x, h: 9.15, w: 1.02, H: 1.75, arch: 'round'})), cross = {u: T / 2 - .1, h: 5.4, w: 1.5, H: 2.1}, o = [...pair, ...(open ? [cross] : [])];
    if (open) { const s = [[0, 1.5], ...gate(T / 2 + (i ? -.2 : .2), 1.5, T - 2, 2.75, 'pointed'), [T, 1.5], [T, 12.8], [0, 12.8]], sh = new THREE.Shape(s.map(p => new THREE.Vector2(...p))); for (const q of o) sh.holes.push(new THREE.Path(gate(q.u, q.h, q.w, q.H, q.arch).map(p => new THREE.Vector2(...p)))); k.add('plaster', new THREE.ExtrudeGeometry(sh, {depth: .6, bevelEnabled: false}), LIME, 0, 0, -.6); } else wall(k, T, 4, 12.8, o);
    for (const [x, h, w, H] of [[1.1, 11.1, .8, 2.6], [T - 1.3, 11.1, .7, 3.4], [T / 2 - 1.2, 8.8, .5, 1.6], [T / 2 + 1.3, 8.8, .5, 2], [T / 2 - .9, 5.3, .5, 1.2], [T / 2 + .7, 5.3, .5, 1.5], [2.2, 14, .9, 1.3], [T - 2.4, 14, .8, 1.6]]) streak(k, x, h, w, H, h > 13 ? .475 : .025);
    for (const q of pair) sash(k, q, {paint: 0x4a2419, stone: null}); k.add('plaster', box(3, .16, .34), OCHRE, T / 2, 9.07, .06); for (const x of [-1.1, 0, 1.1]) k.add('plaster', box(.16, .22, .2), OCHRE, T / 2 + x, 8.89, .08);
    if (open) { sash(k, cross, {paint: 0x4a2419}); k.add('plaster', box(.16, 2.1, .16), OCHRE, cross.u, 6.45, -.04); k.add('plaster', box(1.5, .16, .16), OCHRE, cross.u, 6.65, -.04); }
    k.sub(-.45, 0, .45, 0, () => { corbels(k, T + .9, 5, 11.2, top); k.add('plaster', box(T + 1.1, .2, .7), OCHRE, T / 2 + .45, top + .1, -.2); k.add('plaster', box(T + 1.4, .16, .8), OCHRE, T / 2 + .45, top + .27, -.12); });
  }));
  porch(k);
  // Corner piers in sandstone, as below the arcades.
  for (const [u, d] of [[.55, -.55], [T - .55, -.55], [T - .55, -T + .55]]) { k.add('plaster', box(1.1, 1.36, 1.1), OCHRE, u, .68, d); k.add('plaster', box(1.24, .16, 1.24), OCHRE, u, 1.42, d); k.solid(u - .55, u + .55, d - .55, d + .55, undefined, 4); }
  k.add('concrete', box(T + .4, .2, T + .4), 0xe8e4da, T / 2, top - .3, -T / 2); k.add('plaster', box(T - .3, .25, T - .3), SHADE, T / 2, 4.4, -T / 2); for (const x of [1.5, 3.4]) k.bar('paint', [T / 2 + x, top, -T / 2], [T / 2 + x, top + 3.2 + x, -T / 2], .03, 0xd4d6d8);
}

// Fronts of the west shore, looking to the bay: [x, y, front, depth, style].
const EAST = 2.234;
const WEST = [
  // The corner of the square: a single storey under its terrace, then the white house of three, whose balconies look to the quay.
  [-1792.65, 8.35, 10, 10, {levels: 1, storey: 3.6, par: .2, shops: true, paint: 0x4a2f22, stone: 0x8f8778, seed: 2, turn: Math.PI / 4}],
  [-1786.46, 14.54, 7.5, 10, {levels: 3, shops: 'arch', balconies: (i, f, n) => i >= Math.floor(n / 2), paint: 0x4a2f22, shutters: 0x6b3a22, stone: 0x8f8778, seed: 3, turn: Math.PI / 4, front: Math.PI / 4}],
  // The quay north of the square: Arion, pale ochre cream and one high storey; the bakery's white house; the travel agency of four arches.
  [...ARION.slice(0, 4), {levels: 1, storey: ARION[4], par: ARION[5], shops: true, tint: 0xe9ddbc, stone: 0xf4f1e8, paint: 0x3a2418, seed: 5}],
  [-1808.2, 42.7, 7.4, 10, {levels: 2, shops: true, balconies: 1, corbels: false, paint: 0x6b8798, shutters: 0x5a7a90, stone: null, seed: 11}],
  [-1816.8, 49.5, 14, 14, {levels: 3, shops: 'arch', balconies: 1, corbels: false, paint: BROWN, stone: 0x8f8778, seed: 6}],
  // The low travel agency between Arion and the gabled house.
  [-1796.9, 32, 3.8, 8, {levels: 1, storey: 3.3, par: .25, shops: true, paint: 0x4a2a1c, seed: 12}],
  [-1889, 192, 24, 12, {levels: 2, shops: 'arch', balconies: 1, paint: BLUE, seed: 9, turn: 1.62}], [-1888, 158, 26, 12, {levels: 2, shops: 'arch', balconies: 2, paint: BROWN, seed: 10, turn: 1.6}],
  [-1830.5, 70, 18, 9.5, {levels: 2, shops: true, balconies: 1, paint: BLUE, shutters: 0x3a6ea2, seed: 7}],
];
// Houses about the twin-domed church, on both its streets.
const CHAPEL_BLOCK = [
  [-1658.5, -48, 7.5, 14, 3.1, {levels: 1, shops: true, paint: BROWN, seed: 81}], [-1631.5, -53.5, 8, 13.5, 2.32, {levels: 2, shops: true, balconies: 1, paint: BLUE, seed: 82}], [-1624.8, -59.5, 7, 12, 2.32, {levels: 1, shops: true, paint: GREEN, seed: 83}],
  [-1657, -66, 11, 18, 3.05, {levels: 2, paint: BROWN, balconies: 1, seed: 84}], [-1636.5, -73, 10, 9.5, 2.32, {levels: 2, roof: 'hip', paint: BROWN, seed: 85}],
];
// Parcels of a block of the map cut along its front of heading `u`, widths in metres.
export function parcels(id, a, widths, draw) {
  const {p} = world.houses.find(b => first(b) === FIRST[id]), P = []; for (let i = 0; i < p.length; i += 2) P.push([p[i], p[i + 1]]);
  const u = [Math.cos(a), Math.sin(a)], t = P.map(q => q[0] * u[0] + q[1] * u[1]), lo = Math.min(...t), span = Math.max(...t) - lo, sum = widths.reduce((s, w) => s + w, 0); let x = 0;
  widths.forEach((w, i) => { const c0 = lo + x / sum * span, c1 = lo + (x + w) / sum * span; x += w; const Q = cut(cut(P, u, c1), u.map(v => -v), -c0).filter((q, j, all) => { const r = all[(j + 1) % all.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > .4; }); if (Q.length > 2) draw(Q, i); });
}

// Ferry terminal: low white rooms with arched bays under skirts of red tiles.
function terminal(k) {
  const L = 28.6, D = 17.8;
  k.at(-1640.1, 7.9, LEVEL, Math.PI - .177, () => {
    const o = [], n = 7; for (let i = 0; i < n; i++) o.push({u: (i + .5) * L / n, h: .02, w: 2.5, H: 3.1, arch: 'round'}); wall(k, L, -.4, 4.4, o); o.forEach((q, i) => door(k, q, {paint: 0x35506b, stone: null, glazed: i % 3 !== 1}));
    const side = turn => { const p = []; for (let i = 0; i < 4; i++) p.push({u: 2.4 + i * 4.3, h: i === 1 ? .02 : .9, w: 1.9, H: i === 1 ? 2.9 : 2, arch: 'round'}); wall(k, D, -.4, 4.4, p); p.forEach(q => sash(k, q, {paint: 0x35506b, stone: null})); };
    k.sub(L, 0, 0, Math.PI / 2, side); k.sub(0, 0, -D, -Math.PI / 2, side); k.sub(L, 0, -D, Math.PI, () => { const p = []; for (let i = 0; i < n; i++) p.push({u: (i + .5) * L / n, h: .02, w: 2.5, H: 3.1, arch: 'round'}); wall(k, L, -.4, 4.4, p); p.forEach(q => door(k, q, {paint: 0x35506b, stone: null, glazed: true})); });
    k.add('concrete', box(L - .4, .2, D - .4), 0xf0ece2, L / 2, 4.1, -D / 2); k.sub(6, 4.2, -5, 0, () => block(k, 14, 9, 1.4, [], {par: .2}));
    for (const [u, w, d, turn] of [[0, L * .55, 0, 0], [L, D * .5, -D * .5, Math.PI / 2]]) k.sub(u, 4.35, d, turn, () => { const g = box(w, .1, 3.2); k.add('roof_tile', g, 0xffffff, w / 2, -.25, 1.05, {rx: .3}); for (let x = .4; x < w; x += 3.3) { k.add('plaster', box(.34, 3.7, .34), LIME, x, -2.45, 2.3); } });
    k.solid(0, L, -D, 0, undefined, 4.4);
  });
}
// Church by the road: two domes and a drum on a white storey.
function twinDomes(k) {
  const base = ground(-1645, -42), a = 2.95; k.at(-1636.5, -43.5, base, a, () => {
    const o = [2, 5.5, 9, 12.4].map(u => ({u, h: u === 5.5 ? .02 : 1.1, w: 1.1, H: u === 5.5 ? 2.5 : 1.7, arch: 'round'})); block(k, 14.5, 13, 5.2, [[], [2, 6, 10], [3, 7], [2, 6, 10]]); o.forEach(q => q.h < .1 ? door(k, {...q, h: .05}, {paint: BLUE, deep: -.06}) : sash(k, q, {deep: -.06}));
    for (const [u, d, r] of [[4.2, -4.4, 2.7], [9.6, -8, 2.7]]) { k.add('plaster', tube(r, r, 1.5, 32), LIME, u, 5.9, d); k.add('plaster', new THREE.SphereGeometry(r * 1.02, 32, 14, 0, 7, 0, Math.PI / 2), LIME, u, 6.6, d); k.add('paint', box(.09, 1.1, .09), 0xf4f2ea, u, 6.6 + r + .5, d); k.add('paint', box(.6, .09, .09), 0xf4f2ea, u, 6.6 + r + .7, d); for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4; k.add('glass', box(.4, .8, .06), 0x141a1e, u + r * Math.sin(t), 5.95, d + r * Math.cos(t), {ry: t}); } }
    k.add('plaster', tube(1.5, 1.5, 3, 24), LIME, 12.4, 6.6, -2.6); k.solid(0, 14.5, -13, 0, undefined, 9);
  });
}
// Table for four and its chairs, in painted wood.
export function table(k, u, d, {seat = 0x2b64b8, cloth = 0xf4f2ea, h = 0, turn = 0} = {}) {
  k.sub(u, h, d, turn, () => {
    k.add('cloth', box(.86, .03, .86), cloth, 0, .75, 0, near); for (const s of [-1, 1]) { k.add('cloth', box(.86, .24, .015), cloth, 0, .63, s * .43, near); k.add('cloth', box(.015, .24, .86), cloth, s * .43, .63, 0, near); }
    for (const x of [-.36, .36]) for (const z of [-.36, .36]) k.add('wood_paint', box(.05, .72, .05), seat, x, .36, z, near);
    for (let q = 0; q < 4; q++) k.sub(0, 0, 0, q * Math.PI / 2 + .06, () => k.sub(0, 0, .78 + .1 * hash(u * 7, q), 0, () => { k.add('wood_paint', box(.42, .035, .4), 0xd9bd84, 0, .45, 0, near); for (const x of [-.19, .19]) { k.add('wood_paint', box(.035, .92, .035), seat, x, .46, .19, near); k.add('wood_paint', box(.035, .45, .035), seat, x, .22, -.18, near); } for (const y of [.62, .74, .87]) k.add('wood_paint', box(.38, .05, .02), seat, 0, y, .19, near); }));
  });
  k.solid(u - .5, u + .5, d - .5, d + .5, undefined, h + .8);
}
export const parasol = (k, u, d, tint = 0xf3efe3) => { k.bar('paint', [u, 0, d], [u, 2.5, d], .025, 0xdedede); k.add('cloth', new THREE.ConeGeometry(1.55, .55, 8, 1, true), tint, u, 2.45, d); k.add('cloth', new THREE.CylinderGeometry(1.55, 1.55, .16, 8, 1, true), tint, u, 2.1, d, near); k.solid(u - .08, u + .08, d - .08, d + .08, undefined, 2.2); };

const decks = [];
// Deck of a pier or quay, or paving of the square, under a point; null elsewhere.
export const top = (x, y) => inAny(x, y, decks) ? Math.max(DECK, inAny(x, y, [SQUARE]) ? ground(x, y) + .13 : 0) : inAny(x, y, [SQUARE]) ? ground(x, y) + .13 : inAny(x, y, FRONT) ? ground(x, y) + .11 : inAny(x, y, VERGE) ? Math.max(onRoad(x, y, 0) ? HAIR + .05 : HAIR, ground(x, y) + .12) : inAny(x, y, LOT) ? ground(x, y) + .13 : inAny(x, y, TAIL) ? ground(x, y) + .14 : null;
// Jetties of the northern beaches and of Grikos, modelled with them.
const ELSEWHERE = [[-686, 2150.6], [157, 3065.2], [398.5, 3063], [-79.6, -2216.4], [-83.3, -2194.2]];
// Wear of a small landing stage: rounded edges, a dark band at the waterline, stains on the deck, a bollard and a ring at its deeper end.
function wear(k, poly) {
  const c = [0, 1].map(i => poly.reduce((t, p) => t + p[i], 0) / poly.length), sides = poly.map((a, i) => { const b = poly[(i + 1) % poly.length]; return {a, b, l: Math.hypot(b[0] - a[0], b[1] - a[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]}; }).filter(e => e.l > .3);
  k.at(0, 0, 0, 0, () => {
    for (const {a, b, l, m} of sides) { const ry = Math.atan2(b[1] - a[1], b[0] - a[0]);
      k.bar('concrete', [a[0], DECK - .07, -a[1]], [b[0], DECK - .07, -b[1]], .085, 0xc9cbc8);
      k.add('concrete', box(l + .06, .75, .06), 0x5d5a48, m[0], WATER - .5, -m[1], {ry}); k.add('concrete', box(l + .05, .22, .05), 0x8f8c7c, m[0], WATER + .25, -m[1], {ry}); }
    for (let i = 0; i < 4; i++) { const e = sides[Math.floor(hash(c[0], i) * sides.length)], t = .25 + .4 * hash(i, c[1]); k.add('stain', new THREE.PlaneGeometry(1.1 + hash(i, c[0]), .8 + hash(c[1], i)).rotateX(-Math.PI / 2), 0x4d4a42, c[0] + (e.m[0] - c[0]) * t, DECK + .02, -(c[1] + (e.m[1] - c[1]) * t), {ry: i * 1.3, fine: true}); }
    const far = sides.reduce((s, e) => shore(...e.m) < shore(...s.m) ? e : s), d = Math.hypot(far.m[0] - c[0], far.m[1] - c[1]) || 1, o = r => [far.m[0] + (c[0] - far.m[0]) / d * r, far.m[1] + (c[1] - far.m[1]) / d * r], [x, y] = o(.5), [u, v] = o(-.06);
    k.add('paint', new THREE.CylinderGeometry(.11, .14, .4, 10), 0x2b2e30, x, DECK + .2, -y); k.add('paint', new THREE.CylinderGeometry(.18, .18, .09, 10), 0x2b2e30, x, DECK + .43, -y);
    k.add('paint', new THREE.TorusGeometry(.12, .018, 6, 14), 0x6b4a35, u, DECK - .35, -v, {ry: Math.atan2(far.b[1] - far.a[1], far.b[0] - far.a[0]), fine: true});
  });
}
// Concrete piers of the map: closed outlines, or lines given a width.
function piers(k) {
  for (const p of world.piers) {
    if (ELSEWHERE.some(([x, y]) => Math.hypot(p[0] - x, p[1] - y) < 5)) continue;
    const pts = []; for (let i = 0; i < p.length; i += 2) pts.push([p[i], p[i + 1]]); const end = pts.at(-1), closed = pts.length > 3 && Math.hypot(pts[0][0] - end[0], pts[0][1] - end[1]) < .5;
    const deck = poly => { decks.push(poly); k.at(0, 0, 0, 0, () => k.add('concrete', slabOf(poly, 3).rotateX(-Math.PI / 2), 0xbccbe6, 0, DECK - 3, 0)); if (poly.length < 12) wear(k, poly); };
    if (closed) deck(pts.slice(0, -1)); else for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l * 1.4, (b[0] - a[0]) / l * 1.4]; deck([[a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]]); }
  }
  for (const {poly} of quays) decks.push(poly);
}
export function build(scene) {
  world.planted ||= []; const k = new Kit(); customs(k); terminal(k); twinDomes(k);
  for (const [x, y, L, D, style] of WEST) house(k, rect(x, y, L, D, style.turn ?? EAST), {front: (style.turn ?? EAST) - Math.PI / 2, base: Math.max(LEVEL, ground(x, y)), ...style});
  gableHouse(k, -1793.1, 27.5, EAST, Math.max(LEVEL, ground(-1793.1, 27.5)));
  // The rooms behind the gabled house.
  house(k, rect(-1800.3, 21.8, 8.2, 9.5, EAST), {levels: 1, storey: 4.3, front: EAST - Math.PI / 2, base: Math.max(LEVEL, ground(-1800.3, 21.8)), seed: 4});
  // The low shop between the white house and the gabled one, a wooden rail round its terrace.
  house(k, rect(-1790.2, 23.85, 6.2, 6, Math.PI / 2), {levels: 1, storey: 3.2, par: .2, shops: true, paint: 0x6e4428, seed: 8, front: 0, base: Math.max(LEVEL, ground(-1790.2, 23.85))});
  k.at(-1787.2, 20.75, Math.max(LEVEL, ground(-1790.2, 23.85)), Math.PI / 2, () => railing(k, .1, 6.1, 3.65, -.1, {H: .85, tint: 0x6e4428, step: .18}));
  // Rail of the terrace on the single storey.
  k.at(-1792.65, 1.28, Math.max(LEVEL, ground(-1792.65, 8.35)), Math.PI / 4, () => railing(k, .1, 9.9, 4.05, -.15, {H: .75, tint: 0x8b9094, step: .9}));
  // Quay kiosks.
  for (const [x, y, L, D, turn = .7] of [[-1760, 61.6, 7, 6.8], [-1750.3, 71, 9.8, 4.3], [-1756, 45.5, 7.5, 5.5, -.55], [-1682, 11, 8, 5, .95]]) house(k, rect(x, y, L, D, turn), {levels: 1, storey: 3, base: LEVEL, par: .25, paint: BLUE, front: turn - Math.PI / 2, seed: x | 0});
  // South front, on the street of the port: houses side by side with shops below.
  const north = Math.PI / 2, look = {front: north};
  // South of the customs house: shops under awnings, round-headed windows on the storey set back.
  parcels('corner', -.35, [1], P => { const {north, back} = divide(P), {base, H} = house(k, north, {...look, levels: 1, storey: 3.6, shops: true, paint: BROWN, seed: 21, front: 2.9}); houston(k, back, base); house(k, rect(-1765.6, -9.6, 7, 9, Math.PI - .36), {levels: 1, storey: 3.1, base: base + H - .1, arched: true, stone: null, paint: BROWN, seed: 22, front: north});
    k.at(-1770.5, -17, base + H, -.36, () => { for (const u of [0, 3]) k.add('plaster', new THREE.SphereGeometry(1.35, 22, 10, 0, 7, 0, Math.PI / 2).scale(1, .75, 1), LIME, u, 0, 0); }); });
  parcels('cafe', 1.107, [1], P => house(k, P, {levels: 2, shops: true, paint: BROWN, stone: 0x8f8778, seed: 24, front: -.46}));
  // South-west of the square, from the lane to the main street: red tiles over ochre frames, the bank in grey stone, the clothes shop in dark ones.
  parcels('shade', -.67, [3.4, 4.4, 5], (P, i) => house(k, P, [{levels: 2, roof: 'hip', paint: BROWN, seed: 26}, {levels: 2, stone: 0x55585c, paint: BROWN, balconies: (n, f, of) => n === of >> 1, seed: 27}, {levels: 3, shops: true, stone: 0x2c2119, paint: 0x2c2119, seed: 28}].map(style => ({...style, front: .9}))[i]));
  // Cash machine of the bank, two black sign boxes on the corner of the clothes shop.
  k.at(-1787.8, -24.6, Math.max(...[[-1787.8, -24.6], [-1797.9, -17]].map(p => ground(...p))), 2.497, () => { k.add('gloss', box(.8, 1.5, .08), 0x1d7a84, 5.7, 1.15, .04); k.add('glass', box(.4, .28, .03), 0x141a1e, 5.7, 1.45, .09); for (const u of [.3, 4.7]) k.add('paint', box(.3, 1.7, .14), IRON, u, 4.1, .1); });
  // Terracotta jars before the café on the corner of the main street.
  for (const [x, y] of [[-1781.2, -30.5], [-1781.9, -33.5], [-1782.6, -36.5]]) k.at(x, y, ground(x, y) + .13, 0, () => { k.add('terracotta', ball(.34, 16, 12).scale(1, 1.3, 1), 0xffffff, 0, .42, 0); k.add('terracotta', tube(.2, .15, .14, 14), 0xffffff, 0, .9, 0); k.solid(-.3, .3, -.3, .3, undefined, .9); buildTufts([[x, y, ground(x, y) + 1.15, .5, 'mastic']]); });
  parcels('lane', -1.45, [12, 14, 16, 22], (P, i) => house(k, P, {levels: 1 + (i * 7 % 3 > 0), front: 3.1, shops: i === 1, balconies: 2, paint: [BROWN, BLUE, GREEN, BROWN][i], seed: 30 + i, roof: i ? 'flat' : 'hip', ...(i ? {} : {storey: 4.4})}));
  parcels('big', -1.5, [14, 12, 16], (P, i) => house(k, P, {...look, levels: i === 1 ? 1 : 2, shops: !i, balconies: 1, paint: [BLUE, BROWN, GREEN][i], shutters: [0x3a6ea2, 0, 0][i], seed: 40 + i}));
  const row = [[2, BROWN, 0, 1], [1, GREEN, 0, 0], [2, BLUE, 0x3a6ea2, 2], [2, BROWN, 0x6b4a2e, 1], [1, BLUE, 0, 0], [2, GREEN, 0, 1]];
  parcels('row', -.15, [9, 8, 9.5, 9, 7, 10], (P, i) => parcelsOf(P, [18, 20], (Q, j) => house(k, Q, {...look, levels: j ? 1 + (i % 2) : row[i][0], paint: row[i][1], shutters: row[i][2], balconies: row[i][3], shops: !j, seed: 50 + i * 3 + j, storey: 3.05 + .1 * (i % 3)})));
  parcels('gap', -1.45, [1], P => house(k, P, {...look, levels: 1, seed: 71}));
  for (const [x, y, L, D, a, style] of CHAPEL_BLOCK) house(k, rect(x, y, L, D, a), {front: a - Math.PI / 2, ...style});
  square(k); fishing(k); apron(k); shoreRoad(k); piers(k); waterfront(k); arion(k, Math.max(LEVEL, ground(ARION[0], ARION[1]))); motoLeo(k); k.build(scene, 'skala'); scene.getObjectByName('skala-paving').material = flags();
  buildPort({scene, painted: surface('paint'), bake, glow, lights, slab: matter('concrete', {world: true, relief: .18, tint: 0xbccbe6}), flags: flags(), tar: matter('asphalt', {world: true}), house: HOUSE});
  // After every house of Skala: the port's fronts have signs too.
 
}
// Two halves of a parcel, front and back.
function parcelsOf(P, [a, b], draw) { const y = P.map(p => p[1]), hi = Math.max(...y), c = hi - (hi - Math.min(...y)) * a / (a + b); draw(cut(P, [0, -1], -c), 0); draw(cut(P, [0, 1], c), 1); }

// The ferry apron: cast slabs and their joints, kerb, painted bays and lanes, stains, bollards, a waiting shelter, a long bed of tamarisks.
function apron(k) {
  const HEAD = -.577, px = world.piers.find(p => p.length > 36 && Math.hypot(p[0] + 1740, p[1] - 87) < 5);
  const poly = []; for (let i = 0; i < px.length - 2; i += 2) poly.push([px[i], px[i + 1]]);
  const flat = (name, w, l, tint, u, d, lift, ry = 0) => k.add(name, box(w, .02, l), tint, u, lift - .01, d, {ry}), on = (u, d) => { const [x, y] = k.spot(u, 0, d); return inPoly(x, y, poly) && !inPoly(x, y, SQUARE); }, blotch = (u, d, w, l, ry, tint = 0x2a2622) => k.add('stain', new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), tint, u, .065, d, {ry});
  k.at(-1740, 87, DECK, HEAD, () => {
    // Slabs of six metres, each poured in its own grey.
    const S = 6; for (let i = 0; i < 33; i++) for (let j = 0; j < 11; j++) {
      const u = (i + .5) * S, d = 1 + (j + .5) * S; if (![[-2.9, -2.9], [2.9, -2.9], [2.9, 2.9], [-2.9, 2.9]].every(([a, b]) => on(u + a, d + b))) continue; const g = Math.round(180 + 24 * hash(i, j, 101));
      flat('concrete', S - .02, S - .02, g << 16 | g + 18 << 8 | g + 50, u, d, .022); flat('cloth', .05, S, 0x5d5953, u - S / 2, d, .03); flat('cloth', S, .05, 0x5d5953, u, d - S / 2, .03);
      if (hash(i, j, 102) < .5) blotch(u + 4 * (hash(i, j, 103) - .5), d + 4 * (hash(i, j, 104) - .5), .5 + 1.6 * hash(i, j, 105), .5 + 1.4 * hash(i, j, 106), 6 * hash(i, j, 107));
    }
    // Coping of the quay, yellow line behind it, iron bollards of the ferries, tyres hung as fenders.
    for (let u = 1; u < 194; u += 3) { k.add('concrete', box(2.94, .2, .55), 0xd9d5cc, u + .5, .07, .3); flat('gloss', 2.7, .16, 0xd9a91f, u + .5, 1.35, .045); if (u % 12 === 1) { k.add('metal', tube(.17, .24, .5, 16), 0x2a2c2e, u, .27, 1.9); k.add('metal', tube(.3, .26, .13, 16), 0x2a2c2e, u, .57, 1.9); k.solid(u - .25, u + .25, 1.65, 2.15, undefined, .6); } if (u % 9 === 1) k.add('cloth', new THREE.TorusGeometry(.42, .15, 8, 18), 0x191a1b, u, -.55, -.12); }
    // Four queueing lanes with their stop line, and the black of tyres before the ramp.
    for (let j = 0; j < 5; j++) for (let u = 78; u < 112; u += 3) flat('gloss', 1.9, .12, 0xeceae2, u, 6.5 + 3.3 * j, .045); flat('gloss', .4, 13.2, 0xeceae2, 113.5, 13.1, .045);
    for (let i = 0; i < 26; i++) blotch(116 + 26 * hash(i, 111), 4 + 16 * hash(i, 112), .3, 6 + 7 * hash(i, 113), .35 * (hash(i, 114) - .5) + (i % 2 ? 1.2 : .2), 0x161514);
    // Shelter: white roof on slim posts, a glazed back, benches, cases waiting for the boat.
    k.sub(54, 0, 10, 0, () => { for (const u of [0, 4.6, 9.2, 13.8]) for (const d of [0, -3.4]) { k.add('paint', tube(.06, .06, 2.7, 12), 0xe8e8e4, u, 1.35, d); k.solid(u - .08, u + .08, d - .08, d + .08, undefined, 2.7); } k.add('paint', box(15, .14, 4.6), 0xf3f2ee, 6.9, 2.78, -1.7); k.add('paint', box(15.06, .24, .06), 0x2456a8, 6.9, 2.74, .62);
      for (const u of [2.3, 6.9, 11.5]) { k.add('glass', box(4.2, 1.7, .03), 0x31414a, u, 1.35, -3.4); bench(k, u, -2.6); } k.solid(0, 13.8, -3.5, -3.3, undefined, 2.4); [[4.4, -1.1, 0xb5352c], [4.95, -1, 0x2b4f78], [9.1, -1.5, 0x33363a], [9.6, -1.2, 0x4f8a86]].forEach(([u, d, c], i) => { k.add('gloss', box(.42, .62 + .1 * (i % 2), .26), c, u, .38, d, {ry: i * .7}); }); lights.push(k.spot(6.9, 2.5, -1.7)); });
    // Bed of tamarisks between the lanes and the cars.
    k.sub(36, 0, 14.5, 0, () => { for (const [w, l, u, d] of [[16, .3, 8, 0], [16, .3, 8, -2.6], [.3, 2.9, 0, -1.3], [.3, 2.9, 16, -1.3]]) k.add('concrete', box(w, .42, l), 0xdedad0, u, .2, d); k.add('soil', box(15.7, .3, 2.3), 0xffffff, 8, .18, -1.3); k.solid(0, 16, -2.6, 0, undefined, .42); for (let q = 0; q < 5; q++) { const [x, y] = k.spot(1.8 + q * 3.1, 0, -1.3); buildTufts([[x, y, DECK + .62, 1.7 + .6 * hash(q, 121), 'tamarisk']]); } });
  });
  // White bays of the car park, and the crossing from the west quay to the square.
  for (const [x0, y0, x1, y1] of ROWS) k.at(x0, y0, Math.max(DECK, ground(x0, y0) + .13), Math.atan2(y1 - y0, x1 - x0), () => { for (let u = -PLACE / 2; u < Math.hypot(x1 - x0, y1 - y0) + PLACE; u += PLACE) flat('gloss', .1, 4.8, 0xe9e7df, u, 0, .05); });
  // Paint on the tar: each stripe lies flat, a hair above the road where it is.
  k.at(0, 0, 0, 0, () => { for (let u = 0; u < 15; u += 1) { const x = -1782.2 + u * Math.cos(-1.8), y = 52 + u * Math.sin(-1.8); k.add('gloss', new THREE.PlaneGeometry(.5, 3).rotateX(-Math.PI / 2), 0xe9e7df, x, Math.max(ground(x, y) + .15, DECK + .03) + .004, -y, {ry: -1.8}); } });
}
// The shore road: thick white posts banded with yellow on the side of the sea, lanterns, round trees before the houses.
function shoreRoad(k) {
  const pts = world.roads.filter(r => r.w > 6 && r.p.some((x, i) => !(i % 2) && Math.hypot(x + 1858, r.p[i + 1] - 196) < 3)).flatMap(r => r.p.reduce((a, x, i) => i % 2 ? a : [...a, [x, r.p[i + 1]]], []).slice(1).map((q, i) => [[r.p[2 * i], r.p[2 * i + 1]], q]));
  for (const [a, b] of pts) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = [-t[1], t[0]], sea = shore(m[0] + 9 * n[0], m[1] + 9 * n[1]) < shore(m[0] - 9 * n[0], m[1] - 9 * n[1]) ? 1 : -1;
    const along = (step, off, f) => { for (let d = step / 2; d < l; d += step) { const x = a[0] + t[0] * d + n[0] * off, y = a[1] + t[1] * d + n[1] * off; if (!onRoad(x, y, .05) && !blocked(x, y, ground(x, y), .3)) f(x, y, Math.round(x * 3 + y)); } };
    // Sea wall: its coping level with the road, posts and lanterns in line on top.
    const rim = (x, y) => ground(x - n[0] * sea * 4, y - n[1] * sea * 4) + .2;
    if (m[1] > 212 && m[1] < 350) for (let d = 0; d < l; d += 2) { const w = Math.min(2, l - d), at = e => { const x = a[0] + t[0] * e + n[0] * sea * 4, y = a[1] + t[1] * e + n[1] * sea * 4; return [x, y, rim(x, y)]; }, p = at(d), q = at(d + w), slope = Math.atan2(q[2] - p[2], w); k.at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, Math.atan2(t[1], t[0]), () => { k.add('concrete', box(w / Math.cos(slope) + .04, 1.9, .5), 0xc9d2e2, 0, -.95, 0, {rz: slope}); }); }
    if (m[1] > 205 && m[1] < 350) along(4.2, sea * 4, (x, y) => k.at(x, y, rim(x, y), 0, () => { k.add('paint', tube(.2, .21, 1, 28), 0xf4f3ee, 0, .45, 0); k.add('paint', ball(.2, 24, 8).scale(1, .3, 1), 0xf4f3ee, 0, .95, 0); for (const h of [.62, .78]) k.add('gloss', tube(.206, .206, .07, 28), 0xe0a21a, 0, h, 0, near); k.solid(-.2, .2, -.2, .2, undefined, 1); }));
    if (m[1] > 95 && m[1] < 350) along(27, sea * 4.05, (x, y) => k.at(x, y, m[1] > 205 ? rim(x, y) : Math.max(ground(x, y), top(x, y) ?? -9), 0, () => { k.add('paint', tube(.05, .09, 3.6, 12), IRON, 0, 1.8, 0); k.add('paint', tube(.14, .17, .5, 12), IRON, 0, .25, 0); k.add('glass', tube(.2, .12, .42, 6), 0xf2e2bb, 0, 3.85, 0); k.add('paint', new THREE.ConeGeometry(.28, .22, 6), IRON, 0, 4.17, 0); k.solid(-.1, .1, -.1, .1, undefined, 4); lights.push(k.spot(0, 3.8, 0)); }));
    if (m[1] > 68 && m[1] < 185) along(6.5, -sea * 5.4, (x, y, h) => { if (hash(h, 131) > .18 && !blocked(x, y, ground(x, y), 1)) buildTufts([[x, y, ground(x, y) + .05, 2.2 + .7 * hash(h, 132), 'ficus']]); });
  }
}
// The fishing quay and the front of the terminal: slatted pergola, crates and nets, upturned boats on the scrap of beach, a low white wall, palms.
function fishing(k) {
  const HEAD = 1.02;
  k.at(-1598.5, -47.5, DECK, HEAD, () => {
    for (let u = 0; u <= 15; u += 3) for (const d of [0, -4.6]) { k.add('paint', box(.14, 2.6, .14), 0xf6f4ee, u, 1.3, d); k.solid(u - .1, u + .1, d - .1, d + .1, undefined, 2.6); }
    for (const d of [0, -4.6]) k.add('paint', box(15.8, .18, .12), 0xf6f4ee, 7.5, 2.66, d); for (let u = -.3; u < 15.5; u += .4) k.add('paint', box(.1, .1, 5.6), 0xf6f4ee, u, 2.8, -2.3);
    for (const u of [1.8, 5, 8.2, 11.4]) table(k, u, -2.3, {seat: 0x2b64b8}); lights.push(k.spot(7, 2.4, -2.3));
    for (let i = 0; i < 22; i++) { const u = -10 + 34 * hash(i, 95), d = 2.6 + 1.4 * hash(i, 96), t = 3 * hash(i, 97); if (i % 3 === 2) { k.add('cloth', ball(.55, 10, 7).scale(1, .5, .85), [0xd9a03a, 0xb5532a, 0xcdbf9c, 0x3f8f8a][i % 4], u, .18, d, {ry: t}); continue; } for (let j = 0; j <= i % 3; j++) k.add('gloss', box(.6, .24, .4), [0x3f7fb5, 0xe9e8e2, 0xd97a2c][(i + j) % 3], u, .12 + j * .25, d, {ry: t + .1 * j}); }
  });
  [[-1600, -72, .6, 0x1c4fc4], [-1596.5, -76, .9, 0xf6f3ea], [-1597, -82, .4, 0xb5352c], [-1592.5, -86, .8, 0x2a8fb8]].forEach(([x, y, a, tint]) => careen(x, y, Math.max(.3, ground(x, y)), a, tint));
  for (const [x, y, a] of [[-1607, -84, .5], [-1605.4, -87.4, .5], [-1603.8, -90.8, .5]]) k.at(x, y, ground(x, y), a + Math.PI / 2, () => bench(k, 0, 0));
  // Tavern terrace above the scrap of beach: cream parasols over blue chairs.
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = -1607 - 3.9 * i + 1.6 * j, y = -72 - 1.5 * i - 4.2 * j; if (shore(x, y) > 4 && !onRoad(x, y, 1.4) && !blocked(x, y, ground(x, y), 1.4)) k.at(x, y, ground(x, y) + (LOT.some(q => inPoly(x, y, q)) ? .13 : 0), .4, () => { canopy(k, 0, 0, 3); table(k, 1.15, 0, {seat: 0x2b64b8}); }); }
  k.at(-1674, -9.5, LEVEL, -.5, () => { k.add('plaster', box(29, .75, .3), LIME, 14.5, .3, 0); k.solid(0, 29, -.15, .15, undefined, .8); });
  for (const [x, y, r, kind = 'palm'] of [[-1675, -5, 3.5], [-1676.5, 2, 3.2], [-1668, -9.5, 3.7], [-1660, -14, 3.4], [-1652, -18.5, 3.7], [-1628, -24, 3.4], [-1617, -31, 3.6], [-1610.5, -36, 3.3], [-1602, -27, 3.6], [-1733, -2, 3.6, 'ficus'], [-1724, -2.5, 2.8, 'carob'], [-1716, -5, 2.9, 'carob'], [-1708, -6.5, 2.4, 'carob'], [-1685, -26, 3.6, 'ficus'], [-1613, -64, 3.4, 'ficus'], [-1757, 50, 2.1], [-1725, 47, 2.1]]) world.planted.push([x, y, r, 0, 0, 0, kind]);
}
// The square: planter round its tamarisk, white pergola, cafe tables, racks of postcards.
// Square cream parasol on its foot, as the cafes have them.
// Cloth of it: four panels hanging in a curve between the ribs, a short scalloped valance round the edge.
// How far the canvas hangs between two ribs (m); ribs run to the corners and to the middle of each side.
const sails = {}, SAG = .17;
const sail = w => sails[w] ||= (() => {
  const N = 6, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], hang = a => SAG * Math.abs(Math.sin(2 * Math.PI * a));
  return [0, 1, 2, 3].map(q => { const pos = [], idx = [], [A, B] = [C[q], C[(q + 1) % 4]]; for (let r = 0; r <= N + 1; r++) for (let c = 0; c <= N * 2; c++) { const a = c / (N * 2), t = Math.min(1, r / N), out = t * w / 2; pos.push((A[0] + (B[0] - A[0]) * a) * out, .62 * Math.pow(1 - t, 1.35) - hang(a) * t - (r > N ? .13 + .035 * Math.abs(Math.sin(a * Math.PI * 6)) : 0), (A[1] + (B[1] - A[1]) * a) * out); }
    for (let r = 0; r <= N; r++) for (let c = 0; c < N * 2; c++) { const o = r * (N * 2 + 1) + c, n = o + N * 2 + 1; idx.push(o, n, o + 1, o + 1, n, n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx.reverse()); g.computeVertexNormals(); return g; });
})();
const canopy = (k, u, d, w = 2.6, tint = CREAM) => { k.bar('wood_paint', [u, 0, d], [u, 2.95, d], .028, 0x9a7648); // Each side of the canvas takes the light its own way.
  sail(w).forEach((side, q) => k.add('cloth', side.clone(), new THREE.Color(tint).multiplyScalar([.52, .34, .64, .42][q]).getHex(), u, 2.25, d)); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, 0]]) { const at = t => [u + x * w / 2 * t, 2.232 + .62 * Math.pow(1 - t, 1.35), d + y * w / 2 * t]; k.bar('wood_paint', at(0), at(.5), .022, 0x6a563a, near); k.bar('wood_paint', at(.5), at(1), .022, 0x6a563a, near); } k.add('concrete', box(.5, .08, .5), 0xffffff, u, .04, d); k.solid(u - .1, u + .1, d - .1, d + .1, undefined, 2.2); };
// The same folded round its pole, so that the names behind stay in sight.
const furled = (k, u, d) => { k.bar('wood_paint', [u, 0, d], [u, 2.55, d], .028, 0x9a7648); k.add('cloth', tube(.04, .17, 1.35, 8), CREAM, u, 1.75, d); k.add('concrete', box(.5, .08, .5), 0xffffff, u, .04, d); k.solid(u - .1, u + .1, d - .1, d + .1, undefined, 2.2); };
// Turning rack of postcards, rail of hanging clothes, crate of hats: what shops put out.
function rack(k, u, d, seed) {
  if (hash(seed, 1) < .5) { k.bar('paint', [u, 0, d], [u, 1.9, d], .03, 0x2456a8); for (let f = 0; f < 4; f++) for (let r = 0; r < 6; r++) { const a = f * Math.PI / 2 + hash(seed, 2); k.add('gloss', box(.34, .22, .03), [0x2f6fd0, 0xe9e2d2, 0x3f97c9, 0xd9a55b][Math.floor(hash(seed, f, r) * 4)], u + .2 * Math.sin(a), .5 + r * .25, d + .2 * Math.cos(a), {ry: a, fine: true}); } k.solid(u - .25, u + .25, d - .25, d + .25, undefined, 1.8); }
  else { for (const x of [-.7, .7]) k.bar('paint', [u + x, 0, d], [u + x, 1.65, d], .018, 0xb9bec2, near); k.bar('paint', [u - .7, 1.65, d], [u + .7, 1.65, d], .018, 0xb9bec2, near); for (let q = 0; q < 11; q++) k.add('cloth', box(.03, .75 + .3 * hash(seed, q), .42), [0xf2ede0, 0x3f7fb5, 0xc2563f, 0xe3c579, 0x4f8a86, 0x7c4a68][Math.floor(hash(seed, q, 5) * 6)], u - .6 + q * .12, 1.15, d, {ry: .3 * hash(seed, q, 7), fine: true}); k.solid(u - .7, u + .7, d - .25, d + .25, undefined, 1.6); }
}
// Bench of planks on iron feet.
const bench = (k, u, d, turn = 0) => k.sub(u, 0, d, turn, () => { for (const z of [-.16, 0, .16]) k.add('wood_paint', box(1.7, .04, .12), 0x8a5a34, 0, .45, z, near); for (const y of [.65, .82]) k.add('wood_paint', box(1.7, .12, .04), 0x8a5a34, 0, y, -.26, near); for (const x of [-.7, .7]) { for (const [h, d, H] of [[.22, .16, .44], [.45, -.24, .9]]) k.add('paint', box(.04, H, .04), IRON, x, h, d, near); k.add('paint', box(.04, .04, .42), IRON, x, .42, -.03, near); } k.solid(-.85, .85, -.3, .25, undefined, .5); });
function square(k) {
  for (const q of FRONT) pave(k, q, 'paving', {lift: .11}); for (const q of VERGE) pave(k, q, 'concrete', {tint: 0xbccbe6, lift: .1, floor: HAIR}); for (const q of LOT) pave(k, q, 'concrete', {tint: 0xbccbe6, lift: .13}); for (const q of GUTTER) pave(k, q, 'concrete', {tint: 0xbccbe6, lift: .13}); for (const q of SHINGLE) pave(k, q, 'pebbles', {tint: 0xf1f0ec, lift: .06});
  // Cafes and stalls, each row along a front: origin, heading of the front, what stands there.
  for (const [X, Y, a, items] of [
    // Before the corner house, before the bank, along the shops south of the customs house.
    [-1796, -1.5, Math.PI / 4, [['r', 3.4, .8], ['r', 5, .8], ['c', 7.4, 2], ['r', 9.6, .8], ['r', 11.2, .8], ['c', 13.6, 2], ['r', 15.6, .8], ['r', 17, .8]]],
    [-1788, -25, 2.47, [['c', 4.9, 2], ['c', 8.3, 2], ['c', 11.7, 2]]],
    [-1770.4, -3.2, -1.88, [['r', .8, 1.1], ['c', 3.2, 2.3], ['r', 5.2, 1], ['r', 6.9, 1], ['c', 14, 2.6]]],
    [-1803, 45.5, 2.234, [['f', 0, 2], ['t', 0, 2], ['f', 3.4, 2], ['t', 3.4, 2], ['f', 6.8, 2], ['t', 6.8, 2], ['f', 10.2, 2], ['t', 10.2, 2]]],
  ]) k.at(X, Y, ground(X, Y) + .13, a, () => items.forEach(([what, u, d], q) => what === 'c' ? canopy(k, u, d) : what === 'f' ? furled(k, u, d) : what === 't' ? table(k, u + .02, d + .75, {seat: [0x2b64b8, 0x6b4a2e][q % 4 > 1 ? 1 : 0]}) : rack(k, u, d, q * 17 + Math.round(X))));
  // Iron posts along the street.
  for (let q = 0; q < 9; q++) { const X = -1781.5 + q * 1.5, Y = 24.6 - q * .35; if (Math.hypot(X + 1776, Y - 29) > 4 && X < -1770) k.at(X, Y, ground(X, Y) + .13, 0, () => { k.add('paint', tube(.05, .06, .85, 10), IRON, 0, .42, 0); k.add('paint', ball(.075, 10, 7), IRON, 0, .88, 0); }); }
}
