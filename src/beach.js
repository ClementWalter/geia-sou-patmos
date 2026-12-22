// Things of the beaches in real matter: furniture, pergolas, tavernas, jetties, low walls, loose stones.
import * as THREE from 'three';
import {V, ground, shore, addSolid, hash} from './world.js';
import {matter} from './materials.js';

const TWO = THREE.DoubleSide;
const MATTER = {
  paint: () => matter('wood_paint', {world: true, vertexColors: true}), wood: () => matter('wood', {world: true, vertexColors: true}), lime: () => matter('limewash', {world: true, vertexColors: true}),
  cloth: () => matter('plaster', {world: true, vertexColors: true, side: TWO, relief: .3}), straw: () => matter('dry_grass', {world: true, vertexColors: true, side: TWO, scale: .9}), stone: () => matter('fieldstone', {world: true, vertexColors: true}),
  concrete: () => matter('concrete', {world: true, vertexColors: true}), paving: () => matter('paving', {world: true, vertexColors: true}), metal: () => matter('metal', {world: true, vertexColors: true}), rock: () => matter('coast_rock', {world: true, vertexColors: true}), buff: () => matter('ashlar', {world: true, vertexColors: true}), cobble: () => matter('setts', {world: true, vertexColors: true, scale: .8}),
};
let glass; const pane = () => glass ||= new THREE.MeshStandardMaterial({color: 0x10181c, roughness: .08, metalness: 0});

// Beach timber bleached by salt and sun is paler than the photographed board.
const PALE = new THREE.Color(3.31, 4.40, 5.67);
const O = new THREE.Object3D(); O.rotation.order = 'YXZ';
const placed = (g, x, y, z, rx, ry, rz) => { O.position.set(x, y, z); O.rotation.set(rx, ry, rz); O.scale.set(1, 1, 1); O.updateMatrix(); return g.applyMatrix4(O.matrix); };
export const box = (w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => placed(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
export const rod = (r, h, x = 0, y = 0, z = 0, rx = 0, rz = 0, n = 6, r2 = r) => placed(new THREE.CylinderGeometry(r2, r, h, n), x, y, z, rx, 0, rz);

/* Parts of one place, merged by matter. A part is [matter, geometry, colour]; a list of parts stands at x, y, z
   turned by `a`: its x axis runs along `a`, its z axis (the front) to the right of it, its y axis up. */
export class Kit {
  constructor(name) { this.name = name; this.by = new Map(); }
  // Furniture and chips of stone, a kit of its own since they show only from nearer.
  get small() { return this.little ||= new Kit(this.name + '-small'); }
  put(parts, x = 0, y = 0, z = 0, a = 0, s = 1) {
    const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), new THREE.Vector3(s, s, s)), c = new THREE.Color(), p = new THREE.Vector3(), n = new THREE.Vector3();
    for (const [kind, g, color = 0xffffff] of parts) {
      if (!this.by.has(kind)) this.by.set(kind, {p: [], n: [], c: [], i: []});
      const b = this.by.get(kind), P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, at = b.p.length / 3; c.set(color); if (kind === 'wood') c.multiply(PALE);
      for (let k = 0; k < P.count; k++) { p.fromBufferAttribute(P, k).applyMatrix4(m); n.fromBufferAttribute(N, k).transformDirection(m); b.p.push(p.x, p.y, p.z); b.n.push(n.x, n.y, n.z); const t = C ? C.getX(k) : 1; b.c.push(c.r * t, c.g * t, c.b * t); }
      if (g.index) for (const k of g.index.array) b.i.push(at + k); else for (let k = 0; k < P.count; k++) b.i.push(at + k);
    }
  }
  // The merged meshes, one for each matter.
  group() {
    const out = new THREE.Group(); out.name = this.name;
    for (const [kind, b] of this.by) {
      const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', b.p], ['normal', b.n], ['color', b.c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); g.setIndex(b.i);
      const m = new THREE.Mesh(g, kind === 'glass' ? pane() : MATTER[kind]()); m.castShadow = m.receiveShadow = true; m.name = `${this.name}-${kind}`; out.add(m);
    }
    return out;
  }
}
// Shows `things` only within `far` metres of a point.
export function within(things, x, y, far) {
  const l = new THREE.LOD(), at = V(x, y, 0); l.position.copy(at); things.position.sub(at); l.addLevel(things, 0); l.addLevel(new THREE.Object3D(), far); return l;
}

// --- By the shore -------------------------------------------------------------
// Bearing of the sea at a point.
export const seaward = (x, y, e = 6) => Math.atan2(shore(x, y - e) - shore(x, y + e), shore(x - e, y) - shore(x + e, y));
// The point nearest to x, y that lies `d` metres inland of the water line.
export function snap(x, y, d) { for (let k = 0; k < 14; k++) { const a = seaward(x, y), o = (shore(x, y) - d) * .8; x += o * Math.cos(a); y += o * Math.sin(a); } return [x, y]; }
// Points every `step` metres along a drawn line, brought to `d` metres from the water when d is given: [x, y, bearing of the way].
export function walk(line, step, d) {
  const out = []; let left = 0;
  for (let k = 1; k < line.length; k++) { const [p, q] = [line[k - 1], line[k]], l = Math.hypot(q[0] - p[0], q[1] - p[1]); for (; left <= l; left += step) { const t = left / l, w = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; out.push(d === undefined ? w : snap(...w, d)); } left -= l; }
  return out.map((p, i) => { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)]; return [...p, Math.atan2(b[1] - a[1], b[0] - a[0])]; });
}
// Corners of a rectangle standing at x, y turned by a: u along, v to the right.
export const rect = (x, y, a, u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => [x + u * Math.cos(a) + v * Math.sin(a), y + u * Math.sin(a) - v * Math.cos(a)]);
const span = pts => { const z = pts.map(p => ground(...p)); return [Math.min(...z), Math.max(...z)]; };

// --- Furniture ------------------------------------------------------------------
// The straight-backed chair of the kafeneia: turned legs, three slats, a seat of rushes.
export const chair = paint => [
  ...[-1, 1].flatMap(s => [['paint', rod(.019, .46, s * .19, .23, -.18), paint], ['paint', rod(.019, .94, s * .19, .465, .2, .07), paint], ['paint', rod(.011, .36, s * .19, .17, .01, Math.PI / 2, 0, 5), paint], ['paint', box(.03, .035, .38, s * .19, .44, 0), paint]]),
  ...[.15, .27].map(y => ['paint', rod(.011, .38, 0, y, -.18, 0, Math.PI / 2, 5), paint]), ['paint', rod(.011, .38, 0, .22, .185, 0, Math.PI / 2, 5), paint],
  ...[.6, .73, .87].map((y, k) => ['paint', box(.37, k === 2 ? .075 : .05, .014, 0, y, .193 + (y - .46) * .07, .07), paint]), ['straw', box(.37, .035, .37, 0, .455, 0), 0xf6e6c0]];
// White cloth over a table of half sizes u, v: folds along the sides, points hanging at the corners.
function cloth(u, v, y) {
  const pos = [0, y, 0], idx = [], ring = [], n = 10;
  for (const [a, b] of [[[-u, -v], [u, -v]], [[u, -v], [u, v]], [[u, v], [-u, v]], [[-u, v], [-u, -v]]]) for (let k = 0; k < n; k++) ring.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, Math.abs(k / n - .5) * 2]);
  const m = ring.length; for (const [x, z] of ring) pos.push(x, y, z);
  ring.forEach(([x, z, c], k) => { const f = 1 + (.035 + .03 * Math.sin(k * 2.4)) / Math.hypot(x, z) + .05 * c ** 4; pos.push(x * f, y - .17 - .17 * c ** 3 - .02 * Math.sin(k * 1.7), z * f); });
  for (let k = 0; k < m; k++) { const q = (k + 1) % m; idx.push(0, 1 + q, 1 + k, 1 + k, 1 + q, 1 + m + k, 1 + q, 1 + m + q, 1 + m + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const flat = g.toNonIndexed(); flat.computeVertexNormals(); return flat;
}
// A laid table with its chairs: `long` seats six.
export function table(paint, legs, white, seed = 0, long = false) {
  const u = long ? .75 : .42, v = .42, parts = [...[-1, 1].flatMap(a => [-1, 1].map(b => ['paint', box(.055, .73, .055, a * (u - .06), .365, b * (v - .06)), legs]))];
  parts.push(['wood', box(2 * u - .02, .03, 2 * v - .02, 0, .735, 0), 0xffffff], ['cloth', cloth(u, v, .757), white]);
  const seats = long ? [[-.36, 1, 0], [.36, 1, 0], [-.36, -1, Math.PI], [.36, -1, Math.PI]] : [[0, 1, 0], [0, -1, Math.PI]]; seats.push([1, 0, Math.PI / 2, 1], [-1, 0, -Math.PI / 2, 1]);
  seats.forEach(([a, b, turn, end], k) => { const j = hash(seed, k, 5) - .5, out = .3 + .22 * hash(seed, k, 6); for (const [m, g, c] of chair(paint)) parts.push([m, placed(g, end ? a * (u + out) : a + .1 * j, 0, end ? .12 * j : b * (v + out), 0, turn + .5 * j, 0), c]); });
  if (!long) parts.push(['glass', rod(.035, .16, .1, .84, .05, 0, 0, 8, .02)]);
  return parts;
}
// Straw bleached by the sun: paler and greyer than standing grass.
const STRAW = [.85, .98, 1.1].map(v => new THREE.Color(v * 1.05, v * 1.13, v * 1.32));
// Shaggy ring of straw between two radii.
function thatch(r0, y0, r1, y1, seed) {
  const n = 34, pos = [], idx = [], col = []; for (let j = 0; j <= 2; j++) for (let k = 0; k <= n; k++) { const a = k % n / n * 2 * Math.PI, t = j / 2, q = hash(k % n, seed, j), r = r0 + (r1 - r0) * t + (j ? .07 * (q - .5) * j : 0); pos.push(r * Math.cos(a), y0 + (y1 - y0) * t - (j === 2 ? .13 * hash(k % n, seed, 9) : 0) + .02 * (q - .5), r * Math.sin(a)); const b = .75 + .5 * hash(k % n, seed, 4 + j); col.push(b, b, b); }
  for (let j = 0; j < 2; j++) for (let k = 0; k < n; k++) { const a = j * (n + 1) + k, d = a + n + 1; idx.push(a, a + 1, d, a + 1, d + 1, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}
export const parasol = (seed = 0, r = 1.45) => [['wood', rod(.05, 2.5, 0, 1.2, 0, 0, 0, 7, .04), 0xb89a78], ...[0, 1, 2, 3, 4, 5].map(k => ['wood', placed(new THREE.CylinderGeometry(.014, .014, r * 1.02, 4).rotateZ(1.22).translate(r * .48, 0, 0), 0, 2.2, 0, 0, k * Math.PI / 3, 0), 0x9c7f5e]),
  ['straw', thatch(r * .62, 2.27, r, 2.0, seed), STRAW[0]], ['straw', thatch(r * .3, 2.43, r * .74, 2.19, seed + 1), STRAW[1]], ['straw', thatch(.02, 2.66, r * .42, 2.36, seed + 2), STRAW[2]]];
// Square canvas parasol: four sagging panels and a valance.
export function canvas(color, r = 1.25) {
  const pos = [], tri = (...p) => pos.push(...p.flat()), C = [[-r, -r], [r, -r], [r, r], [-r, r]], N = 4;
  C.forEach((a, k) => { const b = C[(k + 1) % 4], at = (s, t) => { const x = a[0] + (b[0] - a[0]) * s, z = a[1] + (b[1] - a[1]) * s; return [x * t, 2.55 - .5 * t - .05 * Math.sin(Math.PI * s) * t - .05 * Math.sin(Math.PI * t), z * t]; };
    for (let i = 0; i < N; i++) { const s = i / N, q = (i + 1) / N; tri(at(0, 0), at(q, .5), at(s, .5)); tri(at(s, .5), at(q, .5), at(s, 1)); tri(at(q, .5), at(q, 1), at(s, 1)); const e = at(s, 1), f = at(q, 1), lo = p => [p[0], p[1] - .16, p[2]]; tri(e, f, lo(e)); tri(f, lo(f), lo(e)); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return [['cloth', g, color], ['wood', rod(.025, 2.6, 0, 1.3, 0), 0xc9a878], ['concrete', rod(.24, .09, 0, .045, 0, 0, 0, 12), 0xffffff]];
}
// Slatted sun bed, head end at -z, with its mattress.
export const lounger = (frame, pad) => [...[-1, 1].map(s => ['paint', box(.045, .06, 1.9, s * .3, .29, 0), frame]), ...[-.75, .72].flatMap(z => [-1, 1].map(s => ['paint', box(.045, .29, .05, s * .3, .145, z), frame])), ...Array.from({length: 9}, (_, k) => ['paint', box(.58, .018, .08, 0, .325, -.12 + k * .13), frame]),
  ['cloth', box(.56, .06, 1.2, 0, .365, .34), pad], ['cloth', box(.56, .06, .74, 0, .53, -.55, .5), pad], ['paint', box(.58, .02, .76, 0, .49, -.56, .5), frame], ['cloth', box(.36, .08, .18, 0, .73, -.77, .5), pad]];

// --- Buildings ------------------------------------------------------------------
// Wall of length L and height H in the plane z = 0, its face towards +z, pierced by openings {u, w, h, y}.
function pierced(L, H, foot, holes, t = .42) {
  const s = new THREE.Shape([[0, -foot], [L, -foot], [L, H], [0, H]].map(p => new THREE.Vector2(...p)));
  for (const {u, w, h, y = 0} of holes) s.holes.push(new THREE.Path([[u, y], [u, y + h], [u + w, y + h], [u + w, y]].map(p => new THREE.Vector2(...p))));
  return new THREE.ExtrudeGeometry(s, {depth: t, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelOffset: -.03, bevelSegments: 2}).translate(0, 0, -t);
}
// Joinery of one opening: frame, bars, glass, and shutters folded on the wall for a window.
function joinery({u, w, h, y = 0, door, open}, paint) {
  const z = -.22, m = u + w / 2, out = [['paint', box(.07, h, .08, u + .035, y + h / 2, z), paint], ['paint', box(.07, h, .08, u + w - .035, y + h / 2, z), paint], ['paint', box(w, .08, .08, m, y + h - .04, z), paint], ['paint', box(.05, h, .06, m, y + h / 2, z), paint]];
  if (!open) out.push(['glass', box(w - .1, h - .1, .02, m, y + h / 2, z - .02)]);
  if (door) for (const s of [-1, 1]) out.push(['paint', box(w / 2 - .1, .8, .05, m + s * w / 4, y + .42, z + .01), paint]);
  else { out.push(['lime', box(w + .16, .07, .3, m, y - .035, .03), 0xffffff], ['paint', box(w, .05, .06, m, y + h * .62, z), paint]); for (const s of [-1, 1]) { const x = m + s * (w * .75 + .03); out.push(['paint', box(w / 2, h, .035, x, y + h / 2, .035), paint]); for (let k = 0; k < 9; k++) out.push(['paint', box(w / 2 - .1, .035, .05, x, y + h * (k + .8) / 9.8, .05, .5), paint]); } }
  return out;
}
// Limewashed house w by d, its front on z = 0 and its body behind; flat roof within a parapet.
export function lodge({w, d, h, front, sides = [], paint, lime = 0xffffff, foot = 1.6}) {
  const parts = [], turned = (list, x, z, a) => list.map(([m, g, c]) => [m, placed(g, x, 0, z, 0, a, 0), c]), T = h + .5;
  const face = (L, holes) => [['lime', pierced(L, T, foot, holes), lime], ...holes.flatMap(o => joinery(o, paint))];
  parts.push(...face(w, front).map(p => p), ...turned(face(w, []), w, -d, Math.PI), ...turned(face(d, sides), w, 0, Math.PI / 2), ...turned(face(d, sides), 0, -d, -Math.PI / 2));
  parts.push(['concrete', box(w - .5, .2, d - .5, w / 2, h, -d / 2), 0xf2eee4], ['concrete', box(w - .5, .1, d - .5, w / 2, .03, -d / 2), 0xcfc8ba], ['lime', box(.7, 1.3, .7, w - 1.4, h + .65, -d + 1.3), lime], ['concrete', box(.9, .08, .9, w - 1.4, h + 1.36, -d + 1.3), 0xffffff]);
  // Sun-heated water tank, as on every roof.
  parts.push(['metal', placed(new THREE.CylinderGeometry(.27, .27, 1.3, 14), 2, h + 1.25, -d + 1.4, 0, 0, Math.PI / 2), 0xf4f4f2], ['glass', box(1.1, .06, 1.9, 2, h + .75, -d + 2.4, .75)], ...[-.5, .5].map(s => ['metal', box(.04, 1.15, .04, 2 + s, h + .6, -d + 1.4), 0xbfc2c4]));
  return parts;
}
// Pergola w by d in front of z = 0: limed posts, timbers, a mat of reeds that lets the light through.
export function pergola(w, d, h, posts = 0xffffff, foot = 1.2) {
  const out = [], n = Math.max(1, Math.round(w / 3.6)), wood = 0xe0c8a4;
  for (let k = 0; k <= n; k++) { const x = .15 + (w - .3) * k / n; out.push(['lime', box(.26, h + foot, .26, x, (h - foot) / 2, d - .2), posts], ['wood', box(.1, .16, d + .3, x, h + .22, d / 2), wood]); }
  out.push(['wood', box(w + .4, .16, .12, w / 2, h + .08, d - .2), wood], ['wood', box(w + .2, .14, .08, w / 2, h + .08, .06), wood]);
  for (let z = .35; z < d; z += .75) out.push(['wood', rod(.035, w + .3, w / 2, h + .33, z, 0, Math.PI / 2, 5), wood]);
  for (let x = 0, k = 0; x < w; x += .075, k++) { if (hash(k, Math.round(w * 10), 3) < .07) continue; const o = .16 * (hash(k, 1, 8) - .5), c = .75 + .4 * hash(k, 2, 8); out.push(['straw', box(.045, .02, d + .25 + o, x, h + .38 + .015 * hash(k, 3, 8), d / 2 + o / 2, 0, .012 * (hash(k, 4, 8) - .5)), STRAW[2].clone().multiplyScalar(c)]); }
  return out;
}
/* A taverna at x, y (left end of its front) along a: house, paved terrace under a pergola, tables.
   Its floors go to `floors`, its lamps to `lights`. */
export function taverna(kit, floors, lights, {x, y, a, w, d, h = 3.3, deep = 5, paint = 0x1f5fb0, legs = 0x3a9fc0, seats = paint, white = 0xf4f3ee, holes, seed = 1}) {
  const plan = rect(x, y, a, 0, w, -d, 0), stage = rect(x, y, a, 0, w, 0, deep), [low, high] = span([...stage, ...rect(x, y, a, w / 2, w, 0, deep / 2)]), z = high + .06, n = Math.max(2, Math.floor((w - 1) / 2.6)), gap = w / n;
  holes ||= Array.from({length: n}, (_, k) => { const door = k % 3 === 1; return {u: gap * (k + .5) - (door ? .8 : .55), w: door ? 1.6 : 1.1, h: door ? 2.25 : 1.25, y: door ? 0 : .95, door}; });
  kit.put(lodge({w, d, h, front: holes, sides: [{u: d * .3, w: 1, h: 1.2, y: 1}], paint, foot: z - Math.min(low, ...plan.map(p => ground(...p))) + .6}), x, y, z, a); addSolid(plan, z + h + .5);
  const depth = z - low + .6; kit.put([['paving', box(w, .1, deep, w / 2, -.05, deep / 2)], ['stone', box(w - .04, depth, deep - .04, w / 2, -.1 - depth / 2, deep / 2)], ...pergola(w, deep, 2.55, 0xffffff, .1)], x, y, z, a); floors.push({pts: stage, z});
  for (let k = 0, m = Math.max(1, Math.round(w / 3.6)); k <= m; k++) addSolid(rect(x, y, a, .02 + (w - .3) * k / m, .28 + (w - .3) * k / m, deep - .33, deep - .07), z + 2.5, z - 1);
  for (let v = 1.35, r = 0; v < deep - .6; v += 2, r++) for (let u = 1.2 + .4 * (r % 2); u < w - .9; u += 2.25) { const [[X, Y]] = rect(x, y, a, u, u, v, v), door = holes.some(o => o.door && v < 2 && u > o.u - .8 && u < o.u + o.w + .8); if (door) continue; kit.small.put(table(seats, legs, white, seed + Math.round(u * 7 + v * 31)), X, Y, z, a + .1 * (hash(r, Math.round(u), seed) - .5)); addSolid(rect(X, Y, a, -.45, .45, -.45, .45), z + .75, z - .5); }
  for (let u = 2; u < w; u += 4) lights.push([...rect(x, y, a, u, u, deep / 2, deep / 2)[0], z + 2.4]);
}

// --- Works by the water ------------------------------------------------------
// Timber jetty of planks on piles, from the shore end to its head.
export function jetty(kit, floors, [x0, y0], [x1, y1], w = 1.8, z = .85, tone = 0xc2ab8c) {
  const L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), parts = [];
  for (let u = .08, k = 0; u < L; u += .165, k++) parts.push(['wood', box(.145, .045, w + .08 * (hash(k, 1, 77) - .5), u, -.022 + .012 * hash(k, 2, 77), 0, 0, .02 * (hash(k, 3, 77) - .5)), new THREE.Color(tone).multiplyScalar(.75 + .4 * hash(k, 4, 77))]);
  for (const s of [-1, 1]) { parts.push(['wood', box(L, .14, .07, L / 2, -.12, s * (w / 2 - .16)), 0x9d8464]); for (let u = .5; u <= L; u += 2.4) parts.push(['wood', rod(.085, 4, u, -1.8 + (u > L - 2.5 ? .55 : .02), s * (w / 2 + .05), 0, .03 * s, 8), 0x8a755a]); }
  kit.put(parts, x0, y0, z, a); floors.push({pts: rect(x0, y0, a, 0, L, -w / 2, w / 2), z});
}
// Dry-stone wall with a limed cap following the ground along a line, open where `gap(x, y)` says so.
export function lowWall(kit, line, h = .7, t = .5, gap = () => false, d) {
  const P = walk(line, 2, d); let run = [];
  const flush = () => {
    if (run.length > 1) for (const [kind, w, z0, z1, color] of [['stone', t, -.7, h - .09, 0xffffff], ['lime', t + .1, h - .09, h, 0xffffff]]) {
      const pos = [], idx = [], quad = (p, q, r, s) => { const at = pos.length / 3; pos.push(...p, ...q, ...r, ...s); idx.push(at, at + 1, at + 2, at, at + 2, at + 3); }, at = ([x, y, a, z], v, k) => [x + v * Math.sin(a), z + k, y * -1 + v * Math.cos(a)];
      for (let k = 1; k < run.length; k++) { const [p, q] = [run[k - 1], run[k]]; for (const s of [-1, 1]) { const f = [at(p, s * w / 2, z0), at(q, s * w / 2, z0), at(q, s * w / 2, z1), at(p, s * w / 2, z1)]; quad(...(s > 0 ? f : f.reverse())); } quad(at(p, w / 2, z1), at(q, w / 2, z1), at(q, -w / 2, z1), at(p, -w / 2, z1)); }
      for (const [e, s] of [[run[0], -1], [run.at(-1), 1]]) { const f = [at(e, w / 2, z0), at(e, -w / 2, z0), at(e, -w / 2, z1), at(e, w / 2, z1)]; quad(...(s > 0 ? f : f.reverse())); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); kit.put([[kind, g, color]]);
    }
    for (let k = 1; k < run.length; k++) { const [p, q] = [run[k - 1], run[k]], a = Math.atan2(q[1] - p[1], q[0] - p[0]); addSolid(rect(p[0], p[1], a, 0, Math.hypot(q[0] - p[0], q[1] - p[1]), -t / 2, t / 2), Math.max(p[3], q[3]) + h); }
    run = [];
  };
  for (const [x, y, a] of P) if (gap(x, y)) flush(); else run.push([x, y, a, ground(x, y)]); flush();
}
// Broken boulder of unit size: a block split along flat joints, its edges chipped.
// `fine` sets its triangles: 20 (fine + 1) squared.
const boulders = {};
export function boulder(k, fine = 3) {
  return boulders[k + '_' + fine] ||= (() => {
    const g = new THREE.IcosahedronGeometry(1.3, fine), P = g.attributes.position, p = new THREE.Vector3(), turn = 6.28 * hash(k, 0, 9), cuts = [];
    for (let i = 0; i < 9; i++) { const a = turn + i * 2.399, tilt = i < 6 ? .5 * (hash(k, i, 1) - .4) : i === 6 ? 1.3 : -.9; cuts.push([new THREE.Vector3(Math.cos(a) * Math.cos(tilt), Math.sin(tilt), Math.sin(a) * Math.cos(tilt)), .55 + .4 * hash(k, i, 4)]); }
    // Value noise through space, the same for every triangle sharing a point.
    const mix = (a, b, t) => a + (b - a) * t, rough = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), h = (i, j, l) => hash(X + i, Y + j, Z + l + 31 * k), f = x - X, q = y - Y, r = z - Z; return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), f), mix(h(0, 1, 0), h(1, 1, 0), f), q), mix(mix(h(0, 0, 1), h(1, 0, 1), f), mix(h(0, 1, 1), h(1, 1, 1), f), q), r) - .5; };
    for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); for (const [n, d] of cuts) { const o = p.dot(n) - d; if (o > 0) p.addScaledVector(n, -o); } p.multiplyScalar(1 + .2 * rough(p.x * 2.2 + 9, p.y * 2.2 + 9, p.z * 2.2 + 9) + .11 * rough(p.x * 6 + 9, p.y * 9 + 9, p.z * 6 + 9)); P.setXYZ(i, p.x, p.y * .8, p.z); }
    g.computeVertexNormals(); return g;
  })();
}
// Rocks fallen along the water between two drawn points, half sunk.
export function rocks(kit, line, every, big = 1.5, seed = 1) {
  walk(line, every).forEach(([x, y], k) => { const [X, Y] = snap(x, y, 3.2 - 6 * hash(k, seed, 21)), r = .3 + big * hash(k, seed, 22) ** 2.2, z = ground(X, Y), v = .85 + .3 * hash(k, seed, 24); if (z < -r * 1.4) return;
    for (let i = 0, n = Math.floor(5 * hash(k, seed, 26)); i < n; i++) { const a = 6.28 * hash(k, i, seed + 40), q = r + .5 * hash(k, i, seed + 41), t = .1 + .22 * hash(k, i, seed + 42), U = X + q * Math.cos(a), W = Y + q * Math.sin(a); kit.small.put([['rock', boulder(5 + i % 3, 1), new THREE.Color(.86, .9, 1).multiplyScalar(v)]], U, W, ground(U, W) + .03, a, t); }
    kit.put([['rock', boulder(k % 5, r > .9 ? 3 : 2), new THREE.Color(.86, .9, 1).multiplyScalar(v)]], X, Y, z + r * .12, 6.28 * hash(k, seed, 23), r); if (r > .7) addSolid(Array.from({length: 7}, (_, i) => [X + .75 * r * Math.cos(i * .9), Y + .75 * r * Math.sin(i * .9)]), z + r * .75); });
}
// Loose pebbles along a strand, in cells drawn only near the walker. `tones`: colours to draw from.
export function shingle(name, line, wide, tones, {each = 1500, size = [.025, .085], far = 46, seed = 1} = {}) {
  const out = new THREE.Group(), c = new THREE.Color(), mat = matter('plaster', {world: true, relief: .3}); out.name = name;
  // Small stones have few faces and show only close by; one in five is large, rounder and seen from farther.
  const [small, large] = [0, 1].map(fine => { const g = new THREE.IcosahedronGeometry(1, fine); g.setAttribute('normal', g.attributes.position.clone()); return g.scale(1, .55, .8); }), LARGE = .8;
  walk(line, 22).forEach(([x, y], cell) => {
    const at = snap(x, y, wide / 2), a = seaward(...at), s = Math.sin(a), k = Math.cos(a), kinds = [[small, Math.min(far, 30)], [large, far]].map(([g, reach]) => ({m: new THREE.InstancedMesh(g, mat, each), reach, n: 0}));
    for (let i = 0; i < each; i++) { const u = 24 * (hash(i, cell, seed) - .5), v = wide * (hash(i, cell, seed + 1) - .5), X = at[0] + u * -s + v * k, Y = at[1] + u * k + v * s, d = shore(X, Y); if (d < -2.5 || d > wide) continue; const big = hash(i, cell, seed + 2), kind = kinds[big > LARGE ? 1 : 0], r = size[0] + (size[1] - size[0]) * big ** 3; O.position.copy(V(X, Y, ground(X, Y) + .12 * r)); O.rotation.set(.5 * (hash(i, cell, 5) - .5), 6.28 * hash(i, cell, 6), .5 * (hash(i, cell, 7) - .5)); O.scale.setScalar(r); O.updateMatrix(); kind.m.setMatrixAt(kind.n, O.matrix); kind.m.setColorAt(kind.n++, c.set(tones[Math.floor(hash(i, cell, 8) * tones.length)]).multiplyScalar(.8 + .45 * hash(i, cell, 9))); }
    for (const {m, reach, n} of kinds) { if (!n) continue; m.count = n; m.receiveShadow = true; m.name = name; const l = new THREE.LOD(); l.position.copy(V(...at, 0)); m.position.copy(V(...at, 0)).negate(); m.computeBoundingSphere(); l.addLevel(m, 0); l.addLevel(new THREE.Object3D(), reach); out.add(l); }
  });
  return out;
}
