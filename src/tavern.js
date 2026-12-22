// Chora: the small square of the taverns beside Agia Levia, against photographs.
import * as THREE from 'three';
import {V, ground, addSolid, hash} from './world.js';
import {lights} from './parts.js';
import {facade, grow, along, ccw, rect} from './kit.js';
import {Kit as Things, chair, box, rod} from './beach.js';
import {buildTufts} from './plants.js';
import tex from '../assets/tex/index.js';

const toned = (name, c) => c.map((v, i) => v / tex[name].mean[i]), lin = hex => new THREE.Color(hex).toArray();
const LIME = [1, .99, .965], GREY = toned('trachyte', [.3, .27, .225]), SASH = lin(0x9aa3a8), CREAM = 0xd2c2b4, SAGE = 0x7f978a, MINT = 0x8fc7b0, ASH = 0xb4bac2;
// Footprints: the tall cafe and its low wing on the north side, the shops on the south side.
const CAFE = ccw([[-1244.1, -1641.7], [-1244.1, -1650.5], [-1238.1, -1651.6], [-1237.8, -1641.7]]), WING = ccw([[-1237.8, -1641.7], [-1238.1, -1651.6], [-1232.6, -1652.8], [-1232.2, -1647.1], [-1233.7, -1647], [-1233.4, -1641.7]]);
const SHOPS = ccw([[-1242.2, -1665], [-1251, -1661.1], [-1253.1, -1665.5], [-1249.7, -1667.1], [-1250.4, -1671], [-1246.4, -1671.4], [-1246.2, -1669.4], [-1244.5, -1669.7]]);
const SITES = [[-1241, -1646.4], [-1234.6, -1647], [-1247.9, -1667.5]];
export const claims = b => SITES.some(([x, y]) => Math.hypot(b.x - x, b.y - y) < 1.2);
export const clear = [[[-1252, -1659.5], [-1237, -1664.8], [-1232, -1653], [-1246, -1650]]];
// Middle of the square and its long direction.
export const MIDDLE = [-1242, -1657.3], TURN = Math.atan2(-.262, .965);
const spot = (u, v) => [MIDDLE[0] + u * Math.cos(TURN) - v * Math.sin(TURN), MIDDLE[1] + u * Math.sin(TURN) + v * Math.cos(TURN)];
// Tables as [along, across, round]: rows with a way between them and round them.
export const TABLES = [...[-3.6, -1.1, 1.4, 3.9].map(u => [u, 2.1, false]), ...[-4.4, -1.8, 3.3].map(u => [u, -.4, true]), ...[-3.1, -.5, 2.1].map(u => [u, -2.7, true])].map(([u, v, round]) => [...spot(u, v), round]);
const URNS = [spot(.9, -.4), spot(4.4, -2.5)];

// Walls, parapet and roof of a house; `front` tells which wall carries the openings.
function house(kit, near, P, top, front, openings, roof) {
  P.forEach((p, k) => { const q = P[(k + 1) % P.length]; facade(kit, near, p, q, Math.min(ground(...p), ground(...q)) - 1, top, k === front ? openings : [], {wall: 'limewash', col: LIME, stone: 'trachyte', stoneCol: GREY}); });
  const inner = grow(P, -.26); P.forEach((p, i) => { const j = (i + 1) % P.length; kit.poly('limewash', [[...p, top], [...P[j], top], [...inner[j], top], [...inner[i], top]], LIME); kit.poly('limewash', [[...inner[j], top - .4], [...inner[i], top - .4], [...inner[i], top], [...inner[j], top]], LIME); }); kit.flat('concrete', inner, top - .4, roof); addSolid(P, top);
}
// Wall of an outline between two known corners.
const side = (P, a, b) => P.findIndex((p, k) => { const q = P[(k + 1) % P.length]; return Math.hypot(p[0] - a[0], p[1] - a[1]) + Math.hypot(q[0] - b[0], q[1] - b[1]) < .1; });

// Marble top on a pithos, a pot of herbs in its middle.
const urn = () => { const pts = [[.2, .1], [.26, .16], [.4, .5], [.45, .8], [.4, 1.02], [.32, 1.12]].map(([r, y]) => new THREE.Vector2(r, y)); return [['paint', new THREE.LatheGeometry(pts, 20), SAGE], ['paint', box(.8, .06, .6, 0, .07, 0), SAGE], ['paint', rod(.62, .05, 0, 1.14, 0, 0, 0, 26), CREAM], ['clay', rod(.13, .12, 0, 1.22, 0, 0, 0, 12, .15), 0xc07a50]].map(([m, g, c]) => m === 'clay' ? ['paint', g, 0xa8623c] : [m, g, c]); };
// Round iron table or square wooden one, with its chairs pulled about.
function table(seed, round) {
  const parts = round ? [['paint', rod(.36, .025, 0, .73, 0, 0, 0, 22), MINT], ...[0, 1, 2].map(k => ['paint', rod(.012, .76, .17 * Math.cos(k * 2.1), .36, .17 * Math.sin(k * 2.1), .22 * Math.sin(k * 2.1), -.22 * Math.cos(k * 2.1), 5), CREAM])] : [['paint', box(.86, .035, .86, 0, .74, 0), MINT], ...[-1, 1].flatMap(a => [-1, 1].map(b => ['paint', box(.055, .72, .055, a * .37, .36, b * .37), ASH]))];
  const paint = round ? hash(seed, 3) < .65 ? CREAM : SAGE : ASH, N = round ? 3 : 4, O = new THREE.Object3D();
  for (let k = 0; k < N; k++) { const a = k * 2 * Math.PI / N + (round ? seed : 0) + .3 * (hash(seed, k) - .5), r = (round ? .6 : .66) + .14 * hash(seed, k, 1); O.position.set(r * Math.sin(a), 0, r * Math.cos(a)); O.rotation.y = a + .4 * (hash(seed, k, 2) - .5); O.updateMatrix(); for (const [m, g, c] of chair(paint)) parts.push([m, g.applyMatrix4(O.matrix), c]); }
  return parts;
}
// Grey timber canopy before a wall, `deep` metres over the square.
function canopy(kit, a, b, z, deep) {
  const {l, d, n} = along(a, b), at = (t, o) => [a[0] + d[0] * t + n[0] * o, a[1] + d[1] * t + n[1] * o], turn = Math.atan2(d[1], d[0]), up = o => z + 2.95 - .4 * o / deep;
  const Q = [at(.1, 0), at(l - .1, 0), at(l - .1, deep), at(.1, deep)], h = [up(0), up(0), up(deep), up(deep)]; kit.poly('wood_paint', Q.map((p, i) => [...p, h[i] + .1]).reverse(), SASH); kit.poly('wood_paint', Q.map((p, i) => [...p, h[i] + .06]), SASH);
  kit.box('wood_paint', ...at(l / 2, deep), up(deep) - .08, l - .2, .07, .2, turn, SASH); for (let t = .4; t < l; t += .8) kit.poly('wood_paint', [[...at(t, 0), up(0) - .03], [...at(t + .06, 0), up(0) - .03], [...at(t + .06, deep), up(deep) - .03], [...at(t, deep), up(deep) - .03]].reverse(), SASH.map(v => v * .8));
  for (const t of [.2, l / 2, l - .2]) { const p = at(t, deep - .05), g = ground(...p); kit.box('wood_paint', ...p, g - .1, .1, .1, up(deep) - g, turn, SASH); addSolid(rect(...p, .1, .1, turn), g + 2.4); }
}
// Ivy along a wall as [x, y, z, radius, kind], a curtain hanging over the shops.
function ivy(a, b, z, {from = 0, to = 1, out = [.35, 1], step = .55, size = .62} = {}) {
  const {l, d, n} = along(a, b), list = []; for (let t = from * l; t <= to * l; t += step) for (const o of out) { const h = hash(Math.round(t * 9), Math.round(o * 9), 5); list.push([a[0] + d[0] * (t + .3 * h) + n[0] * o, a[1] + d[1] * (t + .3 * h) + n[1] * o, z + .3 * h, size * (.85 + .4 * h), 'ivy']); } return list;
}

export function furnish(kit, near) {
  const f = [CAFE[side(CAFE, [-1244.1, -1650.5], [-1238.1, -1651.6])], [-1238.1, -1651.6]], w = [[-1238.1, -1651.6], [-1232.6, -1652.8]], s = [[-1242.2, -1665], [-1251, -1661.1]], z = Math.max(...[...f, ...w].map(p => ground(...p))), y = Math.max(...s.map(p => ground(...p)));
  const L = along(...f).l, M = along(...w).l, S = along(...s).l, lattice = (t, u) => ({t, z: z + u, w: .85, h: 1.35, kind: 'shutters', col: SASH, frame: .2});
  house(kit, near, CAFE, z + 7.4, side(CAFE, ...f), [{t: L * .3, z: z + .75, w: 1.5, h: 1.75, arch: true, kind: 'window', col: SASH, frame: .22}, {t: L * .76, z: z + .08, w: .95, h: 2.1, kind: 'door', col: SASH, frame: .18}, lattice(L * .28, 4.4), lattice(L * .74, 4.4)], [.62, .58, .5]);
  house(kit, near, WING, z + 4.5, side(WING, ...w), [{t: M * .3, z: z + .08, w: .95, h: 2.05, kind: 'door', col: SASH, frame: .18}, {t: M * .72, z: z + .9, w: .8, h: 1.15, kind: 'window', col: SASH, frame: .16}], [.62, .58, .5]);
  house(kit, near, SHOPS, y + 4, side(SHOPS, ...s), [{t: S * .18, z: y + .5, w: 1.4, h: 1.75, kind: 'window', col: SASH, frame: .2}, {t: S * .47, z: y + .08, w: 1.25, h: 2.2, kind: 'door', col: SASH, frame: .22}, {t: S * .77, z: y + .5, w: 1.4, h: 1.75, kind: 'window', col: SASH, frame: .2}], [1, .97, .9]);
  canopy(kit, f[0], w[1], z, 1.6);
  buildTufts([...ivy(...s, y + 2.85, {out: [.3, .8, 1.3], step: .42}), ...ivy(...s, y + 3.25, {out: [.55, 1.05], step: .5}), ...ivy(...s, y + 2.4, {out: [1.35], step: .5, size: .5}), ...ivy(f[0], w[1], z + 2.75, {from: .02, to: .6, out: [1.2, 1.65], step: .5, size: .55}), ...URNS.map(p => [...p, ground(...p) + 1.36, .24, 'thyme'])]);
  // Trunks of the vine, from the paving up to its frame.
  for (const t of [.33, .62]) { const {n} = along(...s), x = s[0][0] + (s[1][0] - s[0][0]) * t + n[0] * .2, v = s[0][1] + (s[1][1] - s[0][1]) * t + n[1] * .2, g = ground(x, v) - .1, P = [[0, 0, 0], [.08, .9, .05], [-.05, 1.8, -.04], [.04, y + 3 - g, -.4 * n[1]]].map(p => new THREE.Vector3(...p)); kit.geo('bark', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 12, .055, 7), [1.2, 1.1, 1], x, v, g); }
  for (const [a, b, t, h] of [[...f, .5, z + 2.5], [...w, .5, z + 2.5], [...s, .3, y + 2.6]]) { const {l, n} = along(a, b); lights.push([a[0] + (b[0] - a[0]) * t + n[0], a[1] + (b[1] - a[1]) * t + n[1], h]); kit.box('lit', a[0] + (b[0] - a[0]) * t + n[0] * .14, a[1] + (b[1] - a[1]) * t + n[1] * .14, h - .15, .14, .14, .24, 0); }
}
// Tables, chairs and urns, drawn within 80 m.
export function terrace() {
  const k = new Things('tavern'); TABLES.forEach(([x, y, round], i) => { k.put(table(i + 1, round), x, y, ground(x, y) + .02, TURN + (round ? 0 : .06 * (hash(i, 7) - .5))); addSolid(rect(x, y, .7, .7, TURN), ground(x, y) + .75); });
  for (const [x, y] of URNS) { k.put(urn(), x, y, ground(x, y) + .02, TURN + .3); addSolid(rect(x, y, .9, .9, TURN), ground(x, y) + 1.2); } const l = new THREE.LOD(), g = k.group(); l.position.copy(V(...MIDDLE, ground(...MIDDLE))); g.position.sub(l.position); l.addLevel(g, 0); l.addLevel(new THREE.Object3D(), 80); return l;
}
