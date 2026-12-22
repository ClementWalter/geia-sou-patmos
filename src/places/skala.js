// Skala: the customs house and its tower, the harbour front, the ferry terminal, the square, the twin-domed church.
import {world, ground, hash, inPoly} from '../world.js';
import {matter} from '../materials.js';
import {Kit, surface, wall, sash, door, railing, balcony, awning, hip, house, rect, pave, box, tube, ball, slabOf, gate, cut, LIME, OCHRE, BROWN, IRON} from '../build.js';
import {lights, bake, glow} from '../parts.js';
import {DECK, quays, buildPort} from '../port.js';
import * as THREE from 'three';

// Footprints of the map modelled here, each known by its first corner.
const FIRST = {pier: '-1765.1_61.7', kiosk: '-1755.6_69.5', terminal: '-1668.3_13', west: '-1827.6_77.4', corner: '-1769.9_-2.4', lane: '-1772.4_-90.6', big: '-1761.8_-12.3', row: '-1725.6_-14.8', gap: '-1740.5_-13.2', church: '-1660.8_-40.8'};
const first = b => b.p[0] + '_' + b.p[1], mine = new Set(Object.values(FIRST));
export const claims = b => mine.has(first(b));
// Paved ground where nothing grows.
export const clear = [[[-1845, 100], [-1838, 40], [-1800, -20], [-1690, -60], [-1600, -60], [-1600, 20], [-1740, 90], [-1785, 60]]];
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
  for (let i = 0; i < n; i++) for (const [x, y] of [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [1 - x, y])]) out.push([(i + x) * b, h + y * 1.25]);
  out.push([L, h], [L, top], [0, top]); k.add('plaster', slabOf(out, .55), LIME, 0, 0, -.55);
}
const cornice = (k, u0, u1, h, d = 0, s = 1) => { k.add('plaster', box(u1 - u0, .16 * s, .5), OCHRE, (u0 + u1) / 2, h + .08 * s, d - .1); k.add('plaster', box(u1 - u0 + .16, .12 * s, .66), OCHRE, (u0 + u1) / 2, h + .22 * s, d - .1); };
// Iron cage of a street lantern on its arm.
const lantern = (k, u, h) => { k.bar('paint', [u, h, 0], [u, h, .8], .025, IRON); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; k.bar('paint', [u + .19 * Math.cos(a), h - .05, .8 + .19 * Math.sin(a)], [u + .24 * Math.cos(a), h + .95, .8 + .24 * Math.sin(a)], .012, IRON, near); } for (const y of [0, .45, .92]) k.add('paint', new THREE.TorusGeometry(.22, .014, 4, 14), IRON, u, h + y, .8, {rx: Math.PI / 2, fine: true}); k.add('glass', tube(.09, .07, .3, 8), 0xf2e2bb, u, h + .35, .8, near); };

// The customs house and post office of 1930: arcades along the port and the square, the tower on their corner.
const HOUSE = {x: -1767.5, y: 19.7, a: -.235, W: 31, D: 18.5, T: 7.8, H: 4.95};
function customs(k) {
  const {W, D, T, H, a} = HOUSE, c = Math.cos(a), s = Math.sin(a), wing = W - T, side = D - T;
  k.at(HOUSE.x + W * c, HOUSE.y + W * s, LEVEL, a + Math.PI, () => {
    arcade(k, wing, 6, H, {first: true}); cornice(k, 0, wing, H);
    // Behind the arcade: rooms, vault, floor.
    k.sub(0, 0, -3.3, 0, () => { const holes = []; for (let i = 0; i < 6; i++) holes.push({u: (i + .5) * wing / 6, h: i % 3 === 1 ? .02 : .9, w: i % 3 === 1 ? 1.5 : 1.2, H: i % 3 === 1 ? 2.75 : 1.8, arch: 'round'}); wall(k, wing + T - .4, -.5, H, holes); for (const o of holes) o.h < .1 ? door(k, o, {paint: BROWN}) : sash(k, o); });
    k.add('plaster', box(W - .3, .25, 3.3), LIME, W / 2 - .1, H - .55, -1.75); k.add('terracotta', box(W - .2, .16, 3.4), 0xffffff, W / 2 - .05, .05, -1.72);
    // Terraces of red tiles, a stair head and the upper rooms beside the tower.
    k.add('terracotta', box(W - .7, .16, D - .7), 0xffffff, W / 2, H - .2, -D / 2); k.sub(wing - 6.2, H - .2, -1.4, 0, () => block(k, 6.2, 7.6, 3.1, [[1.6, 4.4], [2, 5.4], [], []]));
    k.sub(3, H - .2, -10.5, 0, () => block(k, 7, 6.5, 2.7, [[1.8, 5], [2], [], []]));
    k.sub(0, 0, -D, 0, () => { wall(k, .01, 0, H); });
    k.solid(0, W, -D, -3.3, undefined, H); k.solid(0, W, -3.3, 0, 3.9, H); k.solid(wing, W, -T, 0, 3.9, 15);
    // Flag of the port office.
    k.bar('paint', [wing / 2, H, -.4], [wing / 2, H + 5.6, -.4], .045, 0xe9e8e2, {sides: 8}); for (let i = 0; i < 9; i++) k.add('cloth', box(1.7, .125, .02), i % 2 ? 0xf6f6f4 : 0x1658b8, wing / 2 + .9, H + 5.45 - .125 * i, -.4); k.add('cloth', box(.62, .625, .03), 0x1658b8, wing / 2 + .36, H + 5.2, -.4); k.add('cloth', box(.62, .125, .035), 0xf6f6f4, wing / 2 + .36, H + 5.2, -.4); k.add('cloth', box(.125, .62, .035), 0xf6f6f4, wing / 2 + .36, H + 5.2, -.4);
    for (let i = 0; i < 6; i += 2) lights.push(k.spot((i + .5) * wing / 6, 3, -1.6));
    k.sub(wing, 0, 0, 0, () => tower(k)); lantern(k, wing + .6, 5.1);
    // Front on the square: three arches of the post office.
    k.sub(W, 0, 0, Math.PI / 2, () => {
      k.sub(T, 0, 0, 0, () => { arcade(k, side, 3, H, {first: false}); cornice(k, 0, side, H); k.add('terracotta', box(side, .16, 3.4), 0xffffff, side / 2, .05, -1.72); k.add('plaster', box(side, .25, 3.3), LIME, side / 2, H - .55, -1.75);
        k.sub(0, 0, -3.3, 0, () => { const o = [{u: 1.8, h: .95, w: 1.15, H: 1.75, arch: 'round'}, {u: 5.3, h: .3, w: 1.5, H: 2.6, arch: 'round'}, {u: 8.8, h: .3, w: 1.5, H: 2.6, arch: 'round'}]; wall(k, side - .3, -.5, H, o); sash(k, o[0]); door(k, o[1], {paint: 0x5e2417}); door(k, o[2], {paint: 0x5e2417}); k.add('plaster', box(6, .3, .7), LIME, 7, .1, .35); });
        k.add('plaster', slabOf([[0, 0], [1.05, 0], [1.05, 1.15], [0, 1.15]], .05), 0xffffff, 1.4, 4.05 - .35, 0); k.add('gloss', box(.45, .75, .3), 0xe8a81c, 7, 1.35, -.3); lantern(k, side - .7, 2.9); lights.push(k.spot(5, 3, -1.6)); });
    });
    // South and east fronts.
    k.sub(W, 0, -D, Math.PI, () => { const o = []; for (let i = 0; i < 9; i++) o.push({u: 1.9 + i * 3.4, h: i % 4 === 2 ? .02 : 1, w: 1.05, H: i % 4 === 2 ? 2.4 : 1.6, arch: 'round'}); wall(k, W, -.8, H, o); for (const q of o) q.h < .1 ? door(k, q, {paint: BROWN}) : sash(k, q); cornice(k, 0, W, H); });
    k.sub(0, 0, -D, -Math.PI / 2, () => { const o = [3.5, 7, 10.5, 14].map(u => ({u, h: 1, w: 1.05, H: 1.6, arch: 'round'})); wall(k, D - .5, -.8, H, o); o.forEach(q => sash(k, q)); cornice(k, 0, D, H); });
  });
}
// Plain block L by D by H with small windows: abscissae of them on each side.
function block(k, L, D, H, fronts, {par = .35, paint = BROWN} = {}) {
  [[0, 0, 0, L], [L, 0, Math.PI / 2, D], [L, -D, Math.PI, L], [0, -D, -Math.PI / 2, D]].forEach(([u, d, turn, l], i) => k.sub(u, 0, d, turn, () => { const o = (fronts[i] || []).map(x => ({u: x, h: 1, w: .85, H: 1.2})); wall(k, l, 0, H + par, o); o.forEach(q => sash(k, q, {paint})); k.add('plaster', box(l + .2, .13, .46), OCHRE, l / 2, H + par, -.12); }));
  k.add('concrete', box(L - .2, .2, D - .2), 0xe8e4da, L / 2, H - .1, -D / 2);
}
function tower(k) {
  const {T} = HOUSE, top = 14.6, sides = [[0, 0, 0], [T, 0, Math.PI / 2], [T, -T, Math.PI], [0, -T, -Math.PI / 2]];
  sides.forEach(([u, d, turn], i) => k.sub(u, 0, d, turn, () => {
    const open = i < 2, pair = [T / 2 - .72, T / 2 + .72].map(x => ({u: x, h: 9.9, w: 1.02, H: 1.75, arch: 'round'})), cross = {u: T / 2 - .1, h: 5.7, w: 1.5, H: 2.1}, o = [...pair, ...(open ? [cross] : [])];
    if (open) { const s = [[0, 1.5], ...gate(T / 2 + (i ? -.2 : .2), 1.5, T - 2, 2.75, 'pointed'), [T, 1.5], [T, 12.8], [0, 12.8]], sh = new THREE.Shape(s.map(p => new THREE.Vector2(...p))); for (const q of o) sh.holes.push(new THREE.Path(gate(q.u, q.h, q.w, q.H, q.arch).map(p => new THREE.Vector2(...p)))); k.add('plaster', new THREE.ExtrudeGeometry(sh, {depth: .6, bevelEnabled: false}), LIME, 0, 0, -.6); } else wall(k, T, 4, 12.8, o);
    for (const q of pair) sash(k, q, {paint: 0x4a2419, stone: null}); k.add('plaster', box(3, .16, .34), OCHRE, T / 2, 9.82, .06); for (const x of [-1.1, 0, 1.1]) k.add('plaster', box(.16, .22, .2), OCHRE, T / 2 + x, 9.64, .08);
    if (open) { sash(k, cross, {paint: 0x4a2419}); k.add('plaster', box(.16, 2.1, .16), OCHRE, cross.u, 6.75, -.04); k.add('plaster', box(1.5, .16, .16), OCHRE, cross.u, 6.95, -.04); }
    k.sub(-.45, 0, .45, 0, () => { corbels(k, T + .9, 5, 11.4, top); k.add('plaster', box(T + 1.1, .2, .7), OCHRE, T / 2 + .45, top + .1, -.2); k.add('plaster', box(T + 1.4, .16, .8), OCHRE, T / 2 + .45, top + .27, -.12); });
  }));
  // Corner piers in sandstone, as below the arcades.
  for (const [u, d] of [[.55, -.55], [T - .55, -.55], [T - .55, -T + .55]]) { k.add('plaster', box(1.1, 1.36, 1.1), OCHRE, u, .68, d); k.add('plaster', box(1.24, .16, 1.24), OCHRE, u, 1.42, d); k.solid(u - .55, u + .55, d - .55, d + .55, undefined, 4); }
  k.add('concrete', box(T + .4, .2, T + .4), 0xe8e4da, T / 2, top - .3, -T / 2); k.add('plaster', box(T - .3, .25, T - .3), LIME, T / 2, 4.4, -T / 2); for (const x of [1.5, 3.4]) k.bar('paint', [T / 2 + x, top, -T / 2], [T / 2 + x, top + 3.2 + x, -T / 2], .03, 0xd4d6d8);
}

// Fronts of the west shore, looking to the bay: [x, y, front, depth, style].
const EAST = 2.234;
const WEST = [
  [-1785.5, 15.5, 10, 9, {levels: 1, storey: 3.7, shops: true, paint: BLUE, seed: 3}],
  [-1796.8, 24.6, 8.2, 18.5, {levels: 1, storey: 4.3, roof: 'hip', shops: 'arch', paint: BROWN, seed: 4}],
  [-1805, 34.2, 10, 16.5, {levels: 1, storey: 4.5, roof: 'hip', shops: 'arch', paint: GREEN, seed: 5}],
  [-1816.8, 49.5, 14, 14, {levels: 2, shops: 'arch', balconies: 2, paint: BROWN, seed: 6}],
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
export const top = (x, y) => decks.some(d => inPoly(x, y, d)) ? Math.max(DECK, inPoly(x, y, SQUARE) ? ground(x, y) + .13 : 0) : inPoly(x, y, SQUARE) ? ground(x, y) + .13 : null;
// Timber jetties of the northern beaches, modelled with them.
const NORTH = [[-686, 2150.6], [157, 3065.2], [398.5, 3063]];
// Concrete piers of the map: closed outlines, or lines given a width.
function piers(k) {
  for (const p of world.piers) {
    if (NORTH.some(([x, y]) => Math.hypot(p[0] - x, p[1] - y) < 5)) continue;
    const pts = []; for (let i = 0; i < p.length; i += 2) pts.push([p[i], p[i + 1]]); const end = pts.at(-1), closed = pts.length > 3 && Math.hypot(pts[0][0] - end[0], pts[0][1] - end[1]) < .5;
    const deck = poly => { decks.push(poly); k.at(0, 0, 0, 0, () => k.add('concrete', slabOf(poly, 3).rotateX(-Math.PI / 2), 0xffffff, 0, DECK - 3, 0)); };
    if (closed) deck(pts.slice(0, -1)); else for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l * 1.4, (b[0] - a[0]) / l * 1.4]; deck([[a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]]); }
  }
  for (const {poly} of quays) decks.push(poly);
}
export function build(scene) {
  world.planted ||= []; const k = new Kit(); customs(k); terminal(k); twinDomes(k);
  for (const [x, y, L, D, style] of WEST) house(k, rect(x, y, L, D, style.turn ?? EAST), {front: (style.turn ?? EAST) - Math.PI / 2, base: Math.max(LEVEL, ground(x, y)), ...style});
  // Quay kiosks.
  for (const [x, y, L, D] of [[-1760, 61.6, 7, 6.8], [-1750.3, 71, 9.8, 4.3]]) house(k, rect(x, y, L, D, .7), {levels: 1, storey: 3, base: LEVEL, par: .25, paint: BLUE, front: .7 - Math.PI / 2, seed: x | 0});
  // South front, on the street of the port: houses side by side with shops below.
  const north = Math.PI / 2, look = {front: north};
  parcels('corner', -.35, [1], P => house(k, P, {...look, levels: 3, balconies: 1, shops: true, paint: BROWN, seed: 21, front: 2.9}));
  parcels('lane', -1.45, [12, 14, 16, 22], (P, i) => house(k, P, {levels: 1 + (i * 7 % 3 > 0), front: 3.1, shops: i < 2, balconies: 2, paint: [BROWN, BLUE, GREEN, BROWN][i], seed: 30 + i, roof: 'flat'}));
  parcels('big', -1.5, [14, 12, 16], (P, i) => house(k, P, {...look, levels: i === 1 ? 1 : 2, shops: !i, balconies: 1, paint: [BLUE, BROWN, GREEN][i], shutters: [0x3a6ea2, 0, 0][i], seed: 40 + i}));
  const row = [[2, BROWN, 0, 1], [1, GREEN, 0, 0], [2, BLUE, 0x3a6ea2, 2], [2, BROWN, 0x6b4a2e, 1], [1, BLUE, 0, 0], [2, GREEN, 0, 1]];
  parcels('row', -.15, [9, 8, 9.5, 9, 7, 10], (P, i) => parcelsOf(P, [18, 20], (Q, j) => house(k, Q, {...look, levels: j ? 1 + (i % 2) : row[i][0], paint: row[i][1], shutters: row[i][2], balconies: row[i][3], shops: !j, seed: 50 + i * 3 + j, storey: 3.05 + .1 * (i % 3)})));
  parcels('gap', -1.45, [1], P => house(k, P, {...look, levels: 1, seed: 71}));
  for (const [x, y, L, D, a, style] of CHAPEL_BLOCK) house(k, rect(x, y, L, D, a), {front: a - Math.PI / 2, ...style});
  square(k); piers(k); k.build(scene, 'skala');
  buildPort({scene, painted: surface('paint'), bake, glow, lights, slab: matter('concrete', {world: true}), flags: matter('paving', {world: true, tint: 0xf2efe8}), tar: matter('asphalt', {world: true}), house: HOUSE});
}
// Two halves of a parcel, front and back.
function parcelsOf(P, [a, b], draw) { const y = P.map(p => p[1]), hi = Math.max(...y), c = hi - (hi - Math.min(...y)) * a / (a + b); draw(cut(P, [0, -1], -c), 0); draw(cut(P, [0, 1], c), 1); }

// The square: planter round its tamarisk, white pergola, cafe tables, racks of postcards.
// Square cream parasol on its foot, as the cafes have them.
const canopy = (k, u, d, w = 2.6, tint = CREAM) => { k.bar('wood_paint', [u, 0, d], [u, 2.75, d], .035, 0x9a7648); k.add('cloth', new THREE.ConeGeometry(w * .72, .7, 4, 1, true).rotateY(Math.PI / 4), tint, u, 2.7, d); k.add('cloth', new THREE.CylinderGeometry(w * .72, w * .72, .18, 4, 1, true).rotateY(Math.PI / 4), tint, u, 2.27, d); k.add('concrete', box(.5, .1, .5), 0xffffff, u, .05, d); k.solid(u - .1, u + .1, d - .1, d + .1, undefined, 2.2); };
// Turning rack of postcards, rail of hanging clothes, crate of hats: what shops put out.
function rack(k, u, d, seed) {
  if (hash(seed, 1) < .5) { k.bar('paint', [u, 0, d], [u, 1.9, d], .03, 0x2456a8); for (let f = 0; f < 4; f++) for (let r = 0; r < 6; r++) { const a = f * Math.PI / 2 + hash(seed, 2); k.add('gloss', box(.34, .22, .03), [0x2f6fd0, 0xe9e2d2, 0x3f97c9, 0xd9a55b][Math.floor(hash(seed, f, r) * 4)], u + .2 * Math.sin(a), .5 + r * .25, d + .2 * Math.cos(a), {ry: a, fine: true}); } k.solid(u - .25, u + .25, d - .25, d + .25, undefined, 1.8); }
  else { for (const x of [-.7, .7]) k.bar('paint', [u + x, 0, d], [u + x, 1.65, d], .018, 0xb9bec2, near); k.bar('paint', [u - .7, 1.65, d], [u + .7, 1.65, d], .018, 0xb9bec2, near); for (let q = 0; q < 11; q++) k.add('cloth', box(.03, .75 + .3 * hash(seed, q), .42), [0xf2ede0, 0x3f7fb5, 0xc2563f, 0xe3c579, 0x4f8a86, 0x7c4a68][Math.floor(hash(seed, q, 5) * 6)], u - .6 + q * .12, 1.15, d, {ry: .3 * hash(seed, q, 7), fine: true}); k.solid(u - .7, u + .7, d - .25, d + .25, undefined, 1.6); }
}
// Bench of planks on iron feet.
const bench = (k, u, d, turn = 0) => k.sub(u, 0, d, turn, () => { for (const z of [-.16, 0, .16]) k.add('wood_paint', box(1.7, .04, .12), 0x8a5a34, 0, .45, z, near); for (const y of [.65, .82]) k.add('wood_paint', box(1.7, .12, .04), 0x8a5a34, 0, y, -.26, near); for (const x of [-.7, .7]) k.add('paint', box(.05, .9, .4), IRON, x, .42, -.08, near); k.solid(-.85, .85, -.3, .25, undefined, .5); });
const SQUARE = [[-1772, 40], [-1790, 46], [-1801, 24], [-1816, 4], [-1822, -12], [-1808, -30], [-1796, -44], [-1788, -72], [-1783, -72], [-1781, -30], [-1776, -20], [-1768, -4], [-1738, -11], [-1690, -21], [-1688, -12], [-1735, 2], [-1734, 14], [-1765, 24]];
function square(k) {
  pave(k, SQUARE, 'paving', {tint: 0xf2efe8});
  const x = -1784, y = -6, z = ground(x, y);
  k.at(x, y, z, .3, () => { k.add('fieldstone', tube(2.4, 2.5, .6, 22), 0xffffff, 0, .3, 0); k.add('plaster', new THREE.TorusGeometry(2.4, .2, 6, 26).rotateX(Math.PI / 2), OCHRE, 0, .62, 0); k.add('soil', tube(2.25, 2.25, .1, 22), 0xffffff, 0, .58, 0); k.solid(-2.2, 2.2, -2.2, 2.2, undefined, .7); });
  world.planted.push([x, y, 3.6, 62, 74, 40]);
  k.at(-1789.5, -8.5, ground(-1789.5, -8.5), .75, () => { for (const u of [0, 5.4]) for (const d of [0, -3.6]) { k.add('wood_paint', box(.16, 2.6, .16), 0xf6f4ee, u, 1.3, d); k.solid(u - .1, u + .1, d - .1, d + .1, undefined, 2.6); } for (const d of [0, -3.6]) k.add('wood_paint', box(6.4, .2, .12), 0xf6f4ee, 2.7, 2.65, d); for (let u = -.3; u < 6; u += .45) k.add('wood_paint', box(.07, .14, 4.6), 0xf6f4ee, u, 2.82, -1.8); table(k, 1.4, -1.8, {seat: 0xb07a55}); table(k, 3.9, -1.9, {seat: 0xb07a55}); });
  // Round planter with its two steps, between the square and the quay.
  k.at(-1776, 29, ground(-1776, 29), 0, () => { for (const [r, h] of [[3.5, .3], [2.95, .75]]) { k.add('ashlar', tube(r, r, h, 40), 0xfff3dd, 0, h / 2, 0); } k.add('ashlar', new THREE.RingGeometry(2.5, 3.05, 40).rotateX(-Math.PI / 2), 0xfff3dd, 0, .78, 0); k.add('soil', tube(2.5, 2.5, .1, 30), 0xffffff, 0, .75, 0); k.solid(-2.6, 2.6, -2.6, 2.6, undefined, .8); });
  for (let q = 0; q < 7; q++) { const a = q * .9, r = q ? 1.6 : 0; world.planted.push([-1776 + r * Math.cos(a), 29 + r * Math.sin(a), .55 + .3 * hash(q, 90), 58, 70, 36]); }
  // Cafes and stalls, each row along a front: origin, heading of the front, what stands there.
  for (const [X, Y, a, items] of [
    [-1801, 2, -.98, [['c', 1, 1.6], ['c', 4.6, 1.6], ['t', 1, 1.6], ['t', 4.6, 1.6], ['r', 7.6, .7], ['r', 9.6, .7]]],
    [-1779.5, -14, -1.35, [['c', 1.2, -1.7], ['r', 3.6, -.9], ['r', 5.4, -.9], ['c', 8, -1.8], ['r', 10.5, -.9], ['r', 12.2, -.9]]],
    [-1793, 15, 2.2, [['r', 0, 1], ['c', 3, 2], ['t', 3, 2]]],
    [-1803, 45.5, 2.234, [['c', 0, 2], ['t', 0, 2], ['c', 3.4, 2], ['t', 3.4, 2], ['c', 6.8, 2], ['t', 6.8, 2], ['c', 10.2, 2], ['t', 10.2, 2]]],
  ]) k.at(X, Y, ground(X, Y) + .13, a, () => items.forEach(([what, u, d], q) => what === 'c' ? canopy(k, u, d) : what === 't' ? table(k, u + .02, d + .75, {seat: [0x2b64b8, 0x6b4a2e][q % 4 > 1 ? 1 : 0]}) : rack(k, u, d, q * 17 + Math.round(X))));
  for (const [X, Y, a] of [[-1771, 32, 2.6], [-1766, 26, 2.9], [-1790, 1, .5]]) k.at(X, Y, ground(X, Y) + .1, a, () => bench(k, 0, 0));
}
