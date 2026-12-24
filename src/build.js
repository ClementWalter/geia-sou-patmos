// Modelling kit: walls with real openings, joinery, arcades, roofs, balconies; merged per matter and per cell of land.
import * as THREE from 'three';
import {lights} from './parts.js';
import {brick as box} from './brick.js';
import {world, addSolid, hash, ground, eye} from './world.js';
import {matter} from './materials.js';
import {light} from './sky.js';

export {box};
export const tube = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
export const ball = (r, a = 12, b = 8) => new THREE.SphereGeometry(r, a, b);
const shape = pts => new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
export const slabOf = (pts, depth) => new THREE.ExtrudeGeometry(shape(pts), {depth, bevelEnabled: false});
// Part of a polygon on the side a x + b y <= c.
export const cut = (P, [a, b], c) => P.flatMap((p, i) => { const q = P[(i + 1) % P.length], u = a * p[0] + b * p[1] - c, v = a * q[0] + b * q[1] - c, x = u / (u - v); return [...(u <= 0 ? [p] : []), ...(u < 0 && v > 0 || u > 0 && v < 0 ? [[p[0] + (q[0] - p[0]) * x, p[1] + (q[1] - p[1]) * x]] : [])]; });
export const area = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

export const LIME = 0xffffff, OCHRE = 0xbfa683, BROWN = 0x5a3823, IRON = 0x17191b;
// Surfaces without a grain of their own.
const plain = {
  room: {roughness: .9, emissive: 0xff9f4a, emissiveIntensity: 0},
  lit: {roughness: .9, emissive: 0xffa640, emissiveIntensity: .32},
  drip: {roughness: .95, transparent: true, opacity: .5, alphaMap: null, depthWrite: false},
  stain: {roughness: .7, transparent: true, opacity: .42, alphaMap: null, depthWrite: false},
  paint: {roughness: .55}, gloss: {roughness: .24}, cloth: {roughness: .95, side: THREE.DoubleSide}, chrome: {roughness: .3, metalness: .9},
  glass: {roughness: .06, metalness: .1, emissive: 0xffb566, emissiveIntensity: 0},
};
// Blot fading towards its rim: oil and tyre marks on the ground.
function blot(n = 64) {
  const px = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = 2 * i / (n - 1) - 1, y = 2 * j / (n - 1) - 1, r = Math.hypot(x, y) + .16 * Math.sin(5 * Math.atan2(y, x) + 2) + .3 * (hash(i >> 2, j >> 2, 7) - .5); px.fill(Math.round(255 * Math.max(0, Math.min(1, 1.25 - 1.5 * r))), 4 * (j * n + i), 4 * (j * n + i) + 4); }
  const t = new THREE.DataTexture(px, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
const RELIEF = {concrete: .18, paving: .45}, SCALE = {paving: 1.6}, made = {};
plain.stain.alphaMap = blot();
// Printed cloth of the scarves, eight strips side by side: leaves, checks, dots and wave lines, each on its ground.
plain.scarf = {roughness: .95, side: THREE.DoubleSide, map: (() => {
  const S = 32, H = 256, px = new Uint8Array(8 * S * H * 4), leaf = (x, y) => { const row = Math.floor(y / 16), u = (x + 8 * (row & 1)) % 16 - 8, v = y % 16 - 8, t = row & 1 ? 1 : -1; return ((u + t * v) / 9) ** 2 + ((u - t * v) / 4) ** 2 < 1; };
  const check = (x, y) => (x % 8 < 3) !== (y % 8 < 3), dot = (x, y) => { const row = Math.floor(y / 10); return Math.hypot((x + 5 * (row & 1)) % 10 - 5, y % 10 - 5) < 2.7; }, wave = (x, y) => (y + 3 * Math.sin(x * Math.PI / 8) + 120) % 12 < 4;
  const strips = [[leaf, 0x22489a, 0xeef0ee], [check, 0x1f3566, 0x8ea6d0], [dot, 0x1b9fb0, 0xf2f1ea], [wave, 0xf4f4ef, 0x3d86c2], [dot, 0x243a70, 0xeceee9], [leaf, 0xe8f4f2, 0x2aa7b4], [leaf, 0xb8352c, 0xf0e8d8], [check, 0xa52f2a, 0xd9886c]];
  strips.forEach(([mark, ink, ground], s) => { for (let y = 0; y < H; y++) for (let x = 0; x < S; x++) { const c = mark(x, y) ? ink : ground; px.set([c >> 16, c >> 8 & 255, c & 255, 255], 4 * (y * 8 * S + s * S + x)); } });
  const t = new THREE.DataTexture(px, 8 * S, H); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})()};
// Runs of dirty water: columns of uneven length, dense at the top, thinning out downwards.
plain.drip.alphaMap = (() => { const W = 64, H = 64, a = new Uint8Array(W * H * 4); for (let x = 0; x < W; x++) { const u = x / (W - 1), fine = hash(x, 211), wide = hash(x >> 3, 212) * (1 - (x % 8) / 8) + hash((x >> 3) + 1, 212) * (x % 8) / 8, long = .25 + .75 * (.65 * wide + .35 * fine), edge = Math.sin(Math.PI * u) ** .8; for (let y = 0; y < H; y++) { const down = 1 - y / (H - 1), v = 255 * edge * (.45 + .55 * wide) * Math.max(0, 1 - down / long) ** 1.3 * Math.min(1, down * 12 + .2), i = 4 * (y * W + x); a[i] = a[i + 1] = a[i + 2] = v; a[i + 3] = 255; } } const t = new THREE.DataTexture(a, W, H); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
export const surface = name => made[name] ||= plain[name] ? new THREE.MeshStandardMaterial({color: 0xffffff, vertexColors: true, ...plain[name]}) : matter(name, {world: true, vertexColors: true, scale: SCALE[name] || 0, relief: RELIEF[name] ?? 1});
// Outline of an opening from its lower left corner over its head to the lower right one.
export function gate(u, h, w, H, arch) {
  const l = u - w / 2, r = u + w / 2; if (!arch) return [[l, h], [l, h + H], [r, h + H], [r, h]];
  const rise = arch === 'pointed' ? w * .56 : arch === 'flat' ? w * .2 : w / 2, out = [[l, h]], n = 12;
  for (let k = 0; k <= n; k++) { const t = Math.PI * (1 - k / n), c = Math.cos(t), s = Math.sin(t), y = arch === 'pointed' ? Math.pow(s, .86) : s; out.push([u + c * w / 2, h + H - rise + rise * y]); }
  return [...out, [r, h]];
}

const PART = new THREE.Matrix4(), TURN = new THREE.Euler();
export class Kit {
  constructor() { this.bins = new Map(); this.frame = new THREE.Matrix4(); }
  // Local frame: u along the front, h up, d out of the wall. `a` is the heading of u on the map.
  at(x, y, z, a, draw) { const old = this.frame; this.frame = new THREE.Matrix4().makeRotationY(a).setPosition(x, z, -y); draw(this); this.frame = old; return this; }
  sub(u, h, d, turn, draw) { const old = this.frame; this.frame = old.clone().multiply(new THREE.Matrix4().makeRotationY(turn).setPosition(u, h, d)); draw(this); this.frame = old; return this; }
  // One part, `fine` when it is worth drawing nearby only.
  add(name, geo, tint, u = 0, h = 0, d = 0, {rx = 0, ry = 0, rz = 0, fine = false} = {}) {
    const m = new THREE.Matrix4().multiplyMatrices(this.frame, (rx || ry || rz ? PART.makeRotationFromEuler(TURN.set(rx, ry, rz, 'YXZ')) : PART.identity()).setPosition(u, h, d)), side = fine ? 80 : 250, i = Math.floor(m.elements[12] / side), j = Math.floor(m.elements[14] / side), key = `${name}|${i}|${j}|${fine ? 1 : 0}`;
    if (!this.bins.has(key)) this.bins.set(key, {name, fine, x: (i + .5) * side, y: -(j + .5) * side, parts: []}); this.bins.get(key).parts.push([geo, m, tint ?? 0xffffff]); return this;
  }
  bar(name, a, b, r, tint, opt) { const u = new THREE.Vector3(...a), v = new THREE.Vector3(...b), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().sub(u).normalize()), g = tube(r, r, u.distanceTo(v), opt?.sides ?? 5).applyQuaternion(q), m = u.add(v).multiplyScalar(.5); return this.add(name, g, tint, m.x, m.y, m.z, opt); }
  // Point of the local frame on the map: [x, y, z].
  spot(u, h, d) { const v = new THREE.Vector3(u, h, d).applyMatrix4(this.frame); return [v.x, -v.z, v.y]; }
  solid(u0, u1, d0, d1, h0, h1) { const p = [[u0, d1], [u1, d1], [u1, d0], [u0, d0]].map(([u, d]) => this.spot(u, 0, d).slice(0, 2)), z = this.spot(0, 0, 0)[2]; addSolid(p, z + h1, h0 === undefined ? undefined : z + h0); }
  // Meshes of everything added so far.
  build(scene, tag) { for (const _ of this.pieces(scene, tag)); }
  // The same, a mesh at a time.
  *pieces(scene, tag) {
    for (const {name, fine, x, y, parts} of this.bins.values()) { const m = new THREE.Mesh(merge(parts), surface(name)); m.castShadow = m.receiveShadow = true; m.name = `${tag}-${name}`; scene.add(m); if (fine) details.push({m, x, y}); yield; }
    this.bins.clear();
  }
}
const details = [];
// Joinery and trinkets show within a couple of hundred metres; rooms light up behind the glass once the night falls.
export function refresh(reach = 260) { for (const d of details) d.m.visible = Math.hypot(d.x - eye.value.x, d.y + eye.value.z) < reach; const dusk = Math.max(0, Math.min(1, (light.night - .25) / .5)); surface('glass').emissiveIntensity = .55 * dusk; surface('room').emissiveIntensity = .34 * dusk; }

// One geometry from [geometry, matrix, tint].
export function merge(parts) {
  let n = 0, t = 0; for (const [g] of parts) { n += g.attributes.position.count; t += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(3 * n), nor = new Float32Array(3 * n), col = new Float32Array(3 * n), uv = new Float32Array(2 * n), idx = new Uint32Array(t), c = new THREE.Color(), N = new THREE.Matrix3(); let at = 0, i = 0;
  for (const [g, m, tint] of parts) {
    const P = g.attributes.position, Q = g.attributes.normal, U = g.attributes.uv; N.getNormalMatrix(m); c.set(tint);
    // In plain numbers, tens of thousands of points at a time: position, then the normal made one long again.
    const p = P.array, q = Q.array, e = m.elements, f = N.elements;
    for (let k = 0; k < P.count; k++) {
      const a = 3 * k, b = 3 * (at + k), x = p[a], y = p[a + 1], z = p[a + 2], X = q[a], Y = q[a + 1], Z = q[a + 2], w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
      pos[b] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w; pos[b + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w; pos[b + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
      const nx = f[0] * X + f[3] * Y + f[6] * Z, ny = f[1] * X + f[4] * Y + f[7] * Z, nz = f[2] * X + f[5] * Y + f[8] * Z, l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      nor[b] = nx * l; nor[b + 1] = ny * l; nor[b + 2] = nz * l; col[b] = c.r; col[b + 1] = c.g; col[b + 2] = c.b;
    }
    if (U) uv.set(U.array, 2 * at);
    if (g.index) for (let k = 0; k < g.index.count; k++) idx[i++] = at + g.index.getX(k); else for (let k = 0; k < P.count; k++) idx[i++] = at + k; at += P.count;
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.BufferAttribute(a, s)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}

// Wall of length L from h0 to h1, pierced by openings {u, h, w, H, arch}; its face lies in the plane d = 0.
export function wall(k, L, h0, h1, holes = [], {mat = 'plaster', tint = LIME, t = .32} = {}) {
  const low = holes.filter(o => o.h <= .3 && !o.blind).sort((a, b) => a.u - b.u), foot = Math.min(0, h0), outline = [[0, foot]];
  for (const o of low) outline.push(...gate(o.u, foot, o.w, o.H + o.h - foot, o.arch)); outline.push([L, foot], [L, h1], [0, h1]);
  const s = shape(outline); for (const o of holes) if (o.h > .3 && !o.blind) s.holes.push(new THREE.Path(gate(o.u, o.h, o.w, o.H, o.arch).map(p => new THREE.Vector2(...p))));
  k.add(mat, new THREE.ExtrudeGeometry(s, {depth: t, bevelEnabled: false}), tint, 0, 0, -t); return k;
}
// Border of width b around an opening, open at the foot.
export const rim = (w, H, arch, b, depth) => { const a = gate(0, 0, w + 2 * b, H + b, arch), i = gate(0, 0, w, H, arch).reverse(); return slabOf([...a, ...i], depth); };
// Joinery of a window: pane, sash, glazing bars, stone surround, sill, shutters.
export function sash(k, o, {paint = BROWN, stone = OCHRE, shutters = 0, deep = .2} = {}) {
  const {u, h, w, H, arch} = o, head = H - (arch ? w / 2 : 0), near = {fine: true};
  k.add('glass', new THREE.ShapeGeometry(shape(gate(0, 0, w, H, arch))), hash(u * 9, h * 7) < .5 ? 0x141a1e : 0x1b2226, u, h, -deep);
  k.add('paint', rim(w - .16, H - .08, arch, .08, .06), paint, u, h, -deep, near); k.add('paint', box(.07, H, .06), paint, u, h + H / 2, -deep + .03, near);
  for (const y of head > 1.2 ? [.34, .68] : [.5]) k.add('paint', box(w, .045, .05), paint, u, h + y * head, -deep + .03, near);
  if (stone !== null) { k.add('plaster', rim(w, H, arch, .16, .12), stone, u, h, -.06); k.add('plaster', box(w + .5, .12, .3), stone, u, h - .06, .02); }
  if (shutters) for (const s of [-1, 1]) { k.add('wood_paint', box(w / 2, H, .05), shutters, u + s * (w * .75 + .06 + (stone !== null ? .12 : 0)), h + H / 2, .09); for (let y = .12; y < H - .08; y += .13) k.add('wood_paint', box(w / 2 - .14, .03, .03), shutters, u + s * (w * .75 + .06 + (stone !== null ? .12 : 0)), h + y, .125, near); }
}
// Panelled door, a fanlight above when there is room.
export function door(k, o, {paint = BROWN, stone = OCHRE, deep = .22, glazed = false} = {}) {
  const {u, h, w, H, arch} = o, near = {fine: true}, leaf = Math.min(H, 2.25);
  k.add('glass', new THREE.ShapeGeometry(shape(gate(0, 0, w, H, arch))), 0x12171a, u, h, -deep - .02); k.add('wood_paint', rim(w - .2, H - .1, arch, .1, .08), paint, u, h, -deep, near);
  if (!glazed) k.add('wood_paint', box(w - .1, leaf, .07), paint, u, h + leaf / 2, -deep + .02);
  for (const s of [-1, 1]) for (const [y, v] of [[.32, .4], [.78, .32]]) k.add('wood_paint', box(w * .32, leaf * v, .04), paint, u + s * w * .23, h + leaf * (y - (y > .5 ? .03 : 0)), -deep + .07, near);
  k.add('wood_paint', box(w, .09, .12), paint, u, h + leaf, -deep + .03, near); if (stone !== null) k.add('plaster', rim(w, H, arch, .2, .14), stone, u, h, -.06);
}
// Hanging cloth about x: rows [height, half width] from the top down, cut in `n` pleats, the folds that turn in darker, the hem uneven.
export function pleats(k, x, tint, d, rows, n, seed, shade = 1, {other = tint, fine = false, slope = 0} = {}) {
  for (let c = 0; c < n; c++) {
    const points = [], idx = [];
    for (const [r, [y, half]] of rows.entries()) for (const e of [c, c + 1]) points.push((2 * e / n - 1) * half, y + (r === rows.length - 1 ? .05 * (hash(seed, e, 61) - .5) : r ? 0 : -slope * Math.abs(2 * e / n - 1)), r ? (e % 2 ? .009 : -.009) : 0);
    for (let r = 0; r < rows.length - 1; r++) { const q = 2 * r; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); g.setIndex(idx); g.computeVertexNormals(); k.add('cloth', g, new THREE.Color(c % 2 ? other : tint).multiplyScalar(shade * (c % 2 ? .86 : 1)).getHex(), x, 0, d, {fine});
  }
}
// Lit display case: folded clothes on shelves close behind the glass, or clothes on a rail, before a warm backing.
function display(k, {w, H}, {paint, stock, seed, pick}) {
  k.add('lit', box(w + .4, H + .1, .04), 0xd9a860, w / 2, H / 2, -.66); k.add('lit', box(w, .03, .03), 0xffe2ae, w / 2, H - .06, -.2);
  if (stock === 'display') for (const y of [.06, .52, .98, 1.44]) {
    k.add('wood_paint', box(w, .03, .34), paint, w / 2, y, -.44); k.add('lit', box(w, .025, .02), 0xffe2ae, w / 2, y - .03, -.27);
    for (let q = 0, x = .24; x < w - .18; q++, x += .37) for (let i = 0; i < 2 + Math.floor(3 * hash(seed, y * 20, q)); i++) k.add('cloth', box(.27, .055, .26), pick(y * 20, q), x, y + .045 + .062 * i, -.42);
  } else {
    k.add('chrome', box(w, .025, .025), 0xc9a45a, w / 2, H - .3, -.36);
    for (let q = 0, x = .24; x < w - .18; q++, x += .36) { const tint = pick(q, 32), low = pick(q, 34);
      pleats(k, x, tint, -.37, [[H - .39, .11], [H - .55, .125], [H - .72, .09], [H - .99, .11]], 6, seed + q, 1, {slope: .07});
      for (const e of [-1, 1]) k.add('paint', box(.125, .014, .014), IRON, x + e * .056, H - .415, -.365, {rz: -e * .5, fine: true}); k.add('paint', box(.01, .09, .01), IRON, x, H - .345, -.365, {fine: true});
      for (const e of [-1, 1]) { pleats(k, x + e * .135, tint, -.385, [[H - .45, .02], [H - .9, .03]], 1, seed + q, .84); pleats(k, x + e * .052, low, -.4, [[H - 1.0, .048], [H - 1.2, .044], [H - 1.45, .04], [H - 1.66, .044]], 2, seed + q + e); } }
    k.add('wood_paint', box(w, .05, .34), paint, w / 2, .2, -.44); for (let x = .2; x < w - .14; x += .34) k.add('cloth', box(.28, .14, .24), pick(x * 9, 1), x, .3, -.4);
  }
  if (w > 1.5) for (const x of [w / 3, 2 * w / 3]) k.add('wood_paint', box(.04, H, .04), paint, x, H / 2, -.13);
  k.add('wood_paint', box(w, .045, .04), paint, w / 2, H - .24, -.13);
}
// Open shop behind a bay: limed recess, shelves of goods, a counter, hangings on the jambs.
const GOODS = [0xe9e2d2, 0x3f7fb5, 0xc2563f, 0xe3c579, 0x4f8a86, 0xf4f2ea, 0x8a5a34, 0x2b4f78, 0xb98a55];
export function shop(k, o, {paint = BROWN, stone = OCHRE, seed = 1, goods = GOODS, stock = 'boxes'} = {}) {
  const {u, h, w, H, arch} = o, near = {fine: true}, D = 2.1, pick = (...n) => goods[Math.floor(hash(seed, ...n) * goods.length)];
  lights.push(k.spot(u, h + H - .4, .5));
  if (stock === 'display' || stock === 'hung') k.sub(u - w / 2, h, 0, 0, () => display(k, o, {paint, stock, seed, pick}));
  else k.sub(u - w / 2, h, 0, 0, () => {
    k.add('room', box(w + .5, H + .1, .06), 0xe6dcc8, w / 2, H / 2, -D); for (const x of [-.22, w + .22]) k.add('room', box(.06, H + .1, D - .3), 0xe6dcc8, x, H / 2, -D / 2 - .15); k.add('room', box(w + .5, .06, D - .3), 0xe6dcc8, w / 2, H + .03, -D / 2 - .15); k.add('terracotta', box(w + .5, .06, D), 0xffffff, w / 2, -.02, -D / 2);
    for (const y of [.55, 1.05, 1.55, 2.05]) { k.add('wood_paint', box(w, .04, .36), 0x9a7648, w / 2, y, -D + .24); if (stock !== 'bare') for (let x = .1, q = 0; x < w - .12; q++) { const r = hash(seed, y * 20, q), s = hash(seed, y * 20, q + 50), tint = pick(y * 20, q + 7), has = hash(seed, y * 20, q + 90) > .14, put = (geo, h, mat = 'gloss', t = tint) => has && k.add(mat, geo, t, x + wide / 2, y + .02 + h, -D + .26, near); let wide = .1 + .16 * r;
      // What stands on a shelf says what the shop sells.
      if (stock === 'bottles') { wide = .05 + .04 * r; const H = .1 + .12 * s; put(tube(wide / 2, wide / 2, H, 6), H / 2); put(tube(wide / 6, wide / 6, .05, 5), H + .025, 'gloss', 0xd8c48a); }
      else if (stock === 'food') { if (q % 3 === 0) { wide = .24; for (let i = 0; i < 4; i++) put(tube(.12, .1, .012, 10), .006 + .016 * i, 'gloss', 0xf1efe8); } else if (q % 3 === 1) { wide = .08; put(tube(.035, .04, .22, 6), .11); put(tube(.012, .012, .08, 5), .26); } else { wide = .1; put(new THREE.ConeGeometry(.055, .2, 7).rotateX(Math.PI), .1, 'paint', 0xe8e4da); } }
      else if (stock === 'woven' && y > 1.5) { wide = .3; const straw = [0xc9a766, 0xb98a4e, 0xe4d6ae][Math.floor(r * 3)]; if (q % 2) { put(tube(.14, .14, .012, 14), .01, 'cloth', straw); put(tube(.065, .085, .09, 12), .06, 'cloth', straw); } else { put(box(.24, .19, .11), .095, 'cloth', straw); put(new THREE.TorusGeometry(.07, .009, 5, 10, Math.PI), .19, 'cloth', 0x6b4a2e); } }
      else if (stock === 'folded' || stock === 'woven') { wide = .3; for (let i = 0; i < 2 + Math.floor(3 * s); i++) put(box(.28, .045, .24), .025 + .05 * i, 'cloth', pick(y * 20, q + i)); }
      else if (stock === 'bread') { wide = .2; put(ball(.1, 8, 5).scale(1, .6, .8), .06, 'paint'); }
      else put(box(wide, .14 + .24 * s, .22), .07 + .12 * s);
      x += wide + .03; } }
    k.add('wood_paint', box(w * .5, .85, .5), paint, w * (hash(seed, 3) < .5 ? .28 : .72), .42, -1); k.add('glass', ball(.09, 10, 7), 0xffe6b8, w / 2, H - .3, -1.1);
    for (const x of [.14, w - .14]) for (let q = 0; q < 4; q++) k.add('cloth', box(.2, .3 + .2 * hash(seed, x * 9, q), .03), pick(x * 9, q), x, H - .55 - q * .42, -.3 + .02 * q, near);
  });
  k.add('wood_paint', rim(w - .16, H - .08, arch, .08, .08), paint, u, h, -.2, near); if (stone !== null) k.add('plaster', rim(w, H, arch, .2, .14), stone, u, h, -.06);
}
// Iron railing from u0 to u1 at a distance d, its foot at height h.
export function railing(k, u0, u1, h, d, {H = .95, tint = IRON, step = .13} = {}) {
  const L = u1 - u0; for (const y of [H, .1]) k.add('paint', box(L, .04, .04), tint, (u0 + u1) / 2, h + y, d); const n = Math.max(2, Math.round(L / step)); for (let i = 0; i <= n; i++) k.add('paint', box(.018, H, .018), tint, u0 + i * L / n, h + H / 2, d, {fine: true});
}
// Balcony on brackets; without them the wall under its slab is free for a sign.
export function balcony(k, u, h, w, {deep = 1.05, tint = IRON, corbels = true} = {}) {
  k.add('plaster', box(w, .16, deep), LIME, u, h - .08, deep / 2); for (const s of corbels ? [-1, 1] : []) k.add('plaster', box(.16, .34, deep * .6), OCHRE, u + s * (w / 2 - .25), h - .32, deep * .3);
  railing(k, u - w / 2, u + w / 2, h, deep - .05, {tint}); for (const s of [-1, 1]) k.sub(u + s * w / 2, h, 0, -Math.PI / 2, q => railing(q, 0, deep - .05, 0, 0, {tint}));
}
// Cloth on a frame over a shop: a slope and its valance.
export function awning(k, u, h, w, {deep = 1.7, tint = 0xe5dcc6, stripe = null} = {}) {
  const n = stripe === null ? 1 : Math.round(w / .4), l = Math.hypot(deep, .55), a = Math.atan2(.55, deep);
  for (let i = 0; i < n; i++) { const x = u - w / 2 + (i + .5) * w / n, c = i % 2 ? stripe : tint; k.add('cloth', box(w / n, .025, l), c, x, h - .275, deep / 2, {rx: a}); k.add('cloth', box(w / n, .24, .02), c, x, h - .67, deep); }
  for (const s of [-1, 1]) k.bar('paint', [u + s * (w / 2 - .1), h - 1.1, .02], [u + s * (w / 2 - .1), h - .57, deep - .05], .018, 0xd8d8d4, {fine: true});
}
// Tiled hip roof on a rectangle of the local frame, u from 0 to L and d from 0 to -D.
export function hip(k, L, D, h, {rise = 1.7, over = .35, tint = 0xffffff} = {}) {
  const a = [-over, over], b = [L + over, over], c = [L + over, -D - over], d = [-over, -D - over], m = Math.min(L, D) / 2, long = L >= D, r0 = long ? [m, -D / 2] : [L / 2, -m], r1 = long ? [L - m, -D / 2] : [L / 2, -D + m];
  const p = [], q = (...v) => { for (const w of v.length === 4 ? [v[0], v[1], v[2], v[0], v[2], v[3]] : v) p.push(...w); }, P = (v, z) => [v[0], z, v[1]], A = P(a, h), B = P(b, h), C = P(c, h), E = P(d, h), R = P(r0, h + rise), S = P(r1, h + rise);
  if (long) { q(A, B, S, R); q(B, C, S); q(C, E, R, S); q(E, A, R); } else { q(A, B, R); q(B, C, S, R); q(C, E, S); q(E, A, R, S); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); k.add('roof_tile', g, tint); k.add('plaster', box(L + 2 * over, .14, D + 2 * over), LIME, L / 2, h - .08, -D / 2);
}
// What stands on a flat roof: tank, solar heater, aerial, stair head.
export function roofTop(k, L, D, h, seed) {
  const x = 1.4 + hash(seed, 1) * Math.max(0, L - 2.8), y = -1.4 - hash(seed, 2) * Math.max(0, D - 2.8), near = {fine: true};
  if (hash(seed, 3) < .5) { k.add('gloss', tube(.42, .42, 1.3, 14), 0xc9ced0, x, h + 1.25, y, {rz: Math.PI / 2}); k.add('gloss', box(1.7, .07, 1.5), 0x10151f, x, h + .62, y + 1, {rx: .72}); for (const s of [-.5, .5]) k.add('paint', box(.05, .9, .05), 0x8b9094, x + s, h + .45, y, near); }
  else if (hash(seed, 4) < .5) k.add('plaster', box(2.3, 2.3, 2.6), LIME, x, h + 1.15, y - .4);
  k.bar('paint', [x + .8, h, y - .6], [x + .8, h + 2.8, y - .6], .02, 0x9a9ea2, near); for (const z of [2.2, 2.45, 2.7]) k.bar('paint', [x + .35, h + z, y - .6], [x + 1.25, h + z, y - .6], .012, 0x9a9ea2, near);
}

// Outline drawn in by `d`, so that a floor ends inside its walls.
const within = (P, d) => P.map((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], la = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, lb = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1, x = -(p[1] - a[1]) / la - (b[1] - p[1]) / lb, y = (p[0] - a[0]) / la + (b[0] - p[0]) / lb, k = 2 * d / Math.max(.45, x * x + y * y); return [p[0] + x * k, p[1] + y * k]; });
// Grey run of rain down a wall, from h downwards.
export const streak = (k, u, h, w, H, d = .025) => k.add('drip', new THREE.PlaneGeometry(w, H), 0x87817a, u, h - H / 2, d, {fine: true});
/* What else may give a wall its openings: functions (p, l, a, base) for an edge from p along the heading a, its house level at `base`, giving stretches {u0, u1, top, holes, draw(k, pts, base), room}.
   A house with a `room` behind one of them has no solid of its own.
   Within a stretch, up to `top` metres, the house leaves its own openings out. */
export const fronts = [];
// House on a polygon (counter-clockwise on the map). `style`: hollow (no solid of its own), levels, storey, parapet, stone, paint, shutters, shop (edges with shop fronts), balconies (every how many bays, or which: (bay, floor, bays)), corbels (brackets under them), seed, front (heading its main fronts look to).
// Floors of the terraces: mostly limed, some of bare screed or red tiles.
const TERRACE = [['plaster', 0xf2f3f4], ['plaster', 0xe6e8ea], ['plaster', 0xf6f6f4], ['concrete', 0xc4cfe2], ['plaster', 0xeceeef], ['plaster', 0xd8a78f], ['concrete', 0xb4bed0]];
export function house(k, pts, style = {}) {
  const P = area(pts) < 0 ? [...pts].reverse() : pts, {levels = 2, storey = 3.15, par = .55, seed = 1, paint = BROWN, stone = OCHRE, shutters = 0, front = null, shops = false, balconies = false, corbels = true, tint = LIME, mat = 'plaster', roof = 'flat', cornice = true, hollow = false, arched = false, base = Math.max(...P.map(p => ground(...p))), tilt = 0} = style; let room = hollow;
  const H = levels * storey + .25, low = Math.min(...P.map(p => ground(...p))) - .6 - base, edges = P.map((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return {p, l, a: Math.atan2(q[1] - p[1], q[0] - p[0])}; });
  edges.forEach(({p, l, a}, e) => k.at(...p, base, a, () => {
    if (l < .3) return; const facing = front === null ? 1 : Math.cos(a - Math.PI / 2 - front), main = facing > .6, n = Math.max(1, Math.round(l / (main && shops ? 3.6 : 3))), bay = l / n, holes = [], after = [], given = fronts.flatMap(f => f(p, l, a, base)); for (const g of given) { holes.push(...g.holes); after.push(() => g.draw(k, P, base)); room ||= g.room; }
    if (l > 2) for (let f = 0; f < levels; f++) for (let i = 0; i < n; i++) {
      const u = (i + .5) * bay, r = hash(seed, e * 40 + i, f), z = f * storey; if (!main && r < .16 || given.some(g => z < g.top && u + bay / 2 - .4 > g.u0 && u - bay / 2 + .4 < g.u1)) continue;
      if (!f && main && shops) { const o = {u, h: .02, w: Math.min(2.5, bay - .9), H: 2.6, arch: shops === 'arch' ? 'round' : 0}; holes.push(o); after.push(() => { if (r > .3) shop(k, o, {paint, stone, seed: seed * 100 + i}); else door(k, o, {paint, stone}); if (r < .7) awning(k, u, 3.05, bay - .3, {deep: 1.5 + r, tint: [0xe5dcc6, 0xf0eee6, 0x355f8a, 0xc9b48c][Math.floor(r * 40) % 4]}); }); }
      else if (!f && main && i === Math.floor(hash(seed, e) * n)) { const o = {u, h: .02, w: 1.15, H: 2.3}; holes.push(o); after.push(() => door(k, o, {paint, stone})); }
      else if (f && main && balconies && (typeof balconies === 'function' ? balconies(i, f, n) : (i + f) % balconies === 0)) { const o = {u, h: z + .18, w: 1.15, H: 2.2}; holes.push({...o, h: Math.max(.31, o.h)}); after.push(() => { sash(k, o, {paint, stone, shutters}); balcony(k, u, z + .16, Math.min(2.5, bay - .3), {corbels}); }); }
      else { const o = {u, h: z + 1 + .15 * (f > 0), w: .95, H: arched ? 1.6 : 1.35, arch: arched ? 'round' : 0}; holes.push(o); after.push(() => sash(k, o, {paint, stone: r < .12 ? null : stone, shutters: r < .8 ? shutters : 0})); }
    }
    wall(k, l, low, H + (roof === 'flat' ? par : 0), holes, {mat, tint}); after.forEach(f => f()); if (l > 2) { holes.forEach((o, i) => { if (o.h > .5 && hash(seed, e, i + 7) < .55) streak(k, o.u + .4 * (hash(seed, e, i) - .5), o.h - .08, .5, .9 + .7 * hash(seed, i, e)); }); for (let u = .8; u < l; u += 2.1) if (hash(seed, e, u * 9) < .6) streak(k, u, H + (roof === 'flat' ? par : 0), .7, .8 + 1.4 * hash(seed, u * 5, e)); } if (cornice && roof === 'flat') k.add('plaster', box(l + .16, .14, .44), stone ?? LIME, l / 2, H + par, -.12);
  }));
  k.at(0, 0, base, 0, () => k.add(roof !== 'flat' ? 'plaster' : TERRACE[Math.floor(hash(seed, 77) * TERRACE.length)][0], new THREE.ExtrudeGeometry(shape(within(P, .15)), {depth: .2, bevelEnabled: false}).rotateX(-Math.PI / 2), roof !== 'flat' ? 0xd8d4c8 : TERRACE[Math.floor(hash(seed, 77) * TERRACE.length)][1], 0, H - .2)); if (!room) addSolid(P, base + H + (roof === 'flat' ? par : 0));
  const e = edges.reduce((m, q) => q.l > m.l ? q : m), far = Math.max(...P.map(([x, y]) => -(x - e.p[0]) * Math.sin(e.a) + (y - e.p[1]) * Math.cos(e.a)));
  k.at(...e.p, base, e.a, () => { if (roof === 'hip') hip(k, e.l, far, H + tilt); else if (area(P) > 30) roofTop(k, e.l, far * .7, H, seed); }); return {base, H};
}
// Paving draped on the ground inside a polygon, on the lattice of the relief so that it never sinks into it.
export function pave(k, pts, name, {step = 2.5, lift = .13, tint = 0xffffff, floor = -1e9} = {}) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), at = (v, o) => Math.floor((v - o) / step), [X, , Y] = world.bounds, pos = [], N = [], Z = (x, y) => Math.max(floor, ground(x, y) + lift);
  for (let i = at(Math.min(...xs), X); i <= at(Math.max(...xs), X); i++) for (let j = at(Math.min(...ys), Y); j <= at(Math.max(...ys), Y); j++) {
    const x = X + i * step, y = Y + j * step; for (const T of [[[x, y], [x + step, y], [x, y + step]], [[x + step, y], [x + step, y + step], [x, y + step]]]) {
      let P = pts; for (let e = 0; e < 3; e++) { const a = T[e], b = T[(e + 1) % 3], n = [b[1] - a[1], a[0] - b[0]]; P = cut(P, n, n[0] * a[0] + n[1] * a[1]); } if (P.length < 3) continue;
      for (let q = 1; q < P.length - 1; q++) for (const v of [P[0], P[q], P[q + 1]]) { pos.push(v[0], Z(...v), -v[1]); N.push(0, 1, 0); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); const old = k.frame; k.frame = new THREE.Matrix4(); k.add(name, g, tint); k.frame = old;
}
// Corners of a rectangle by its middle, its front length L, depth D and heading a of the front.
export const rect = (x, y, L, D, a) => { const c = Math.cos(a), s = Math.sin(a); return [[-L / 2, -D / 2], [L / 2, -D / 2], [L / 2, D / 2], [-L / 2, D / 2]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]); };
