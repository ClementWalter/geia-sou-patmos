// Masonry of the southern places: faces gathered by matter, then one mesh for each.
import * as THREE from 'three';
import {matter} from '../materials.js';
import {V, ground, hash, eye} from '../world.js';

const glass = new THREE.MeshStandardMaterial({color: 0x10161a, roughness: .12, metalness: 0});
export const gloss = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .38, metalness: 0, vertexColors: true});
const C = new THREE.Color(), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
export const signed = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
// Four corners round a middle: w along the angle a, d across; counter-clockwise from above.
export const rect = (x, y, w, d, a = 0) => [[-w, -d], [w, -d], [w, d], [-w, d]].map(([i, j]) => [x + (i * Math.cos(a) - j * Math.sin(a)) / 2, y + (i * Math.sin(a) + j * Math.cos(a)) / 2]);
// Outline moved inwards by d.
export const inset = (P, d) => P.map((p, i) => {
  const N = P.length, a = P[(i + N - 1) % N], b = P[(i + 1) % N], u = unit([p[0] - a[0], p[1] - a[1]]), v = unit([b[0] - p[0], b[1] - p[1]]), n = [-u[1] - v[1], u[0] + v[0]], k = 2 * d / Math.max(.4, n[0] ** 2 + n[1] ** 2);
  return [p[0] + n[0] * k, p[1] + n[1] * k];
});
// Every corner cut into two points r away from it.
export const soften = (P, r) => P.flatMap((p, i) => { const N = P.length, a = P[(i + N - 1) % N], b = P[(i + 1) % N], u = unit([p[0] - a[0], p[1] - a[1]]), v = unit([b[0] - p[0], b[1] - p[1]]); return [[p[0] - u[0] * r, p[1] - u[1] * r], [p[0] + v[0] * r, p[1] + v[1] * r]]; });
// Points along a line at most `step` apart, all coordinates interpolated.
export const resample = (L, step) => L.flatMap((p, i) => { if (!i) return [p]; const a = L[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / step)); return Array.from({length: n}, (_, k) => a.map((v, q) => v + (p[q] - v) * (k + 1) / n)); });

export class Heap {
  constructor(name) { this.name = name; this.parts = new Map(); }
  part(m) { if (!this.parts.has(m)) this.parts.set(m, {p: [], n: [], c: [], i: []}); return this.parts.get(m); }
  // A face, counter-clockwise from outside; N gives a normal for each corner, a list of tints a colour for each.
  face(m, pts, tint = 0xffffff, N) {
    const s = this.part(m), at = s.p.length / 3, n = N ? null : unit(cross(sub(pts[1], pts[0]), sub(pts[pts.length - 1], pts[0]))); if (!Array.isArray(tint)) C.set(tint);
    pts.forEach((p, k) => { if (Array.isArray(tint)) C.set(tint[k]); const v = n || N[k]; s.p.push(p[0], p[2], -p[1]); s.n.push(v[0], v[2], -v[1]); s.c.push(C.r, C.g, C.b); });
    for (let k = 2; k < pts.length; k++) s.i.push(at, at + k - 1, at + k);
  }
  // A flat cover over any outline, seen from above or below.
  cover(m, P, z, tint, up = true) {
    const s = this.part(m), at = s.p.length / 3; C.set(tint ?? 0xffffff); for (const [x, y] of P) { s.p.push(x, z, -y); s.n.push(0, up ? 1 : -1, 0); s.c.push(C.r, C.g, C.b); }
    for (const t of THREE.ShapeUtils.triangulateShape(P.map(p => new THREE.Vector2(...p)), [])) s.i.push(...(up ? t : [...t].reverse()).map(k => at + k));
  }
  upright(m, p, q, z0, z1, tint) { if (z1 - z0 > .002) this.face(m, [[p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], [p[0], p[1], z1]], tint); }
  block(m, P, z0, z1, tint, under = false) { P.forEach((p, i) => this.upright(m, p, P[(i + 1) % P.length], z0, z1, tint)); this.cover(m, P, z1, tint); if (under) this.cover(m, P, z0, tint, false); }
  // Any three.js geometry, moved by a matrix in three.js axes.
  geo(m, g, matrix, tint = 0xffffff) {
    g = g.clone(); if (matrix) g.applyMatrix4(matrix); const s = this.part(m), at = s.p.length / 3, P = g.attributes.position, K = g.attributes.color; C.set(tint);
    for (const v of P.array) s.p.push(v); for (const v of g.attributes.normal.array) s.n.push(v); for (let k = 0; k < P.count; k++) s.c.push(C.r * (K ? K.getX(k) : 1), C.g * (K ? K.getY(k) : 1), C.b * (K ? K.getZ(k) : 1));
    if (g.index) for (const v of g.index.array) s.i.push(at + v); else for (let k = 0; k < P.count; k++) s.i.push(at + k); g.dispose();
  }
  // A round bar between two points.
  rod(m, a, b, r, tint, sides = 6, r2 = r) { const A = V(...a), B = V(...b), d = B.clone().sub(A), l = d.length(); this.geo(m, new THREE.CylinderGeometry(r2, r, l, sides, 1), new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)), tint); }
  geometry(m) { const s = this.parts.get(m), g = new THREE.BufferGeometry(); for (const [k, v] of [['position', s.p], ['normal', s.n], ['color', s.c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); g.setIndex(s.i); return g; }
  build(scene, shadow = true) {
    const g = new THREE.Group(); g.name = this.name;
    for (const k of this.parts.keys()) { const m = new THREE.Mesh(this.geometry(k), stuff(k)); m.castShadow = shadow && k !== 'glass'; m.receiveShadow = true; m.name = this.name + ' ' + k; g.add(m); }
    scene.add(g); return g;
  }
}
// The material behind a name of matter.
export const stuff = k => k === 'glass' ? glass : k === 'gloss' ? gloss : matter(k, {world: true, vertexColors: true});

const LEAF = {
  // Boards between dark joints.
  door(h, at, w, z0, z1, tint) { h.face('wood', [[...at(0, .15), z0], [...at(w, .15), z0], [...at(w, .15), z1], [...at(0, .15), z1]], 0x40352b); const n = Math.max(3, Math.round(w / .15)); for (let k = 0; k < n; k++) h.face('wood_paint', [[...at(w * k / n + .006, .13), z0 + .02], [...at(w * (k + 1) / n - .006, .13), z0 + .02], [...at(w * (k + 1) / n - .006, .13), z1], [...at(w * k / n + .006, .13), z1]], tint); bars(h, at, w, z0, z1, .07, .1, tint, false); for (const z of [z0 + .35, z1 - .4]) bar(h, at, .07, w - .07, z, z + .1, .1, tint); },
  double(h, at, w, z0, z1, tint) { LEAF.door(h, at, w, z0, z1, tint); bar(h, at, w / 2 - .035, w / 2 + .035, z0, z1, .09, tint); },
  window(h, at, w, z0, z1, tint) { h.face('glass', [[...at(0, .14), z0], [...at(w, .14), z0], [...at(w, .14), z1], [...at(0, .14), z1]]); bars(h, at, w, z0, z1, .06, .1, tint, true); bar(h, at, w / 2 - .035, w / 2 + .035, z0, z1, .1, tint); if (z1 - z0 > .9) bar(h, at, 0, w, z1 - .38, z1 - .34, .11, tint); },
  dark(h, at, w, z0, z1) { h.face('plaster', [[...at(0, .9), z0], [...at(w, .9), z0], [...at(w, .9), z1], [...at(0, .9), z1]], 0x15120f); }
};
// A batten standing out of the recess, `deep` behind the wall face.
function bar(h, at, t0, t1, z0, z1, deep, tint) { const P = [at(t0, deep), at(t1, deep), at(t1, deep + .06), at(t0, deep + .06)]; h.block('wood_paint', P, z0, z1, tint, true); }
function bars(h, at, w, z0, z1, k, deep, tint, sill) { bar(h, at, 0, k, z0, z1, deep, tint); bar(h, at, w - k, w, z0, z1, deep, tint); bar(h, at, k, w - k, z1 - k, z1, deep, tint); if (sill) bar(h, at, k, w - k, z0, z0 + k, deep, tint); }
/* An upright wall from p to q with openings let into it.
   Each opening: {t: its middle along the wall, w: width, z: foot, h: height, leaf, tint, sill, shutters: colour}. */
export function wall(h, m, p, q, z0, z1, tint, holes = []) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], at = (t, deep = 0) => [p[0] + d[0] * t - d[1] * deep, p[1] + d[1] * t + d[0] * deep]; let edge = 0;
  for (const o of [...holes].sort((a, b) => a.t - b.t)) {
    const a = o.t - o.w / 2, e = o.t + o.w / 2, top = o.z + o.h, inside = (t, deep) => at(a + t, deep), deep = o.leaf === 'dark' ? .9 : .16;
    h.upright(m, at(edge), at(a), z0, z1, tint); h.upright(m, at(a), at(e), z0, o.z, tint); h.upright(m, at(a), at(e), top, z1, tint); edge = e;
    h.face(m, [[...at(a), o.z], [...at(a, deep), o.z], [...at(a, deep), top], [...at(a), top]], tint); h.face(m, [[...at(e, deep), o.z], [...at(e), o.z], [...at(e), top], [...at(e, deep), top]], tint);
    h.face(m, [[...at(a), o.z], [...at(e), o.z], [...at(e, deep), o.z], [...at(a, deep), o.z]], tint); h.face(m, [[...at(a, deep), top], [...at(e, deep), top], [...at(e), top], [...at(a), top]], tint);
    LEAF[o.leaf || 'window'](h, inside, o.w, o.z, top, o.tint ?? 0x2f6fa8);
    if (o.sill) h.block('plaster', [at(a - .08, -.06), at(e + .08, -.06), at(e + .08, .1), at(a - .08, .1)], o.z - .07, o.z, 0xf6f3ea, true);
    if (o.shutters !== undefined) for (const [s, t] of [[a - o.w / 2 - .02, a - .02], [e + .02, e + o.w / 2 + .02]]) h.block('wood_paint', [at(s, -.05), at(t, -.05), at(t, -.005), at(s, -.005)], o.z, top, o.shutters, true);
    if (o.frame !== undefined) for (const [s, t, u, v] of [[a - .16, a, o.z, top], [e, e + .16, o.z, top], [a - .16, e + .16, top, top + .2]]) h.block('ashlar', [at(s, -.04), at(t, -.04), at(t, .02), at(s, .02)], u, v, o.frame, true);
  }
  h.upright(m, at(edge), at(L), z0, z1, tint);
}
// A limed volume with rounded edges, a flat roof and a low parapet; `holes[k]` are the openings of side k.
export function house(h, {pts, foot, roof, par = .3, m = 'limewash', tint = 0xfaf8f1, cover = 0xe9e5da, holes = {}, r = .07}) {
  const top = roof + par, N = pts.length, S = soften(pts, r), lip = soften(inset(pts, r), r), inner = soften(inset(pts, .24), .02), nor = pts.map((p, i) => { const q = pts[(i + 1) % N], u = unit([q[1] - p[1], p[0] - q[0]]); return [...u, 0]; });
  pts.forEach((p, i) => {
    const a = S[2 * i + 1], b = S[(2 * i + 2) % (2 * N)], c = S[(2 * i + 3) % (2 * N)], n = nor[i], n2 = nor[(i + 1) % N];
    wall(h, m, a, b, foot, top - r, tint, (holes[i] || []).map(o => ({...o, t: o.t - r}))); h.face(m, [[...b, foot], [...c, foot], [...c, top - r], [...b, top - r]], tint, [n, n2, n2, n]);
  });
  S.forEach((a, i) => {
    const k = (i + 1) % S.length, b = S[k], na = nor[Math.floor(((i + 2 * N - 1) % (2 * N)) / 2)], nb = nor[Math.floor(((k + 2 * N - 1) % (2 * N)) / 2)], up = [0, 0, 1];
    h.face(m, [[...a, top - r], [...b, top - r], [...lip[k], top], [...lip[i], top]], tint, [na, nb, up, up]);
    h.face(m, [[...lip[i], top], [...lip[k], top], [...inner[k], top], [...inner[i], top]], tint); if (par > .01) h.face(m, [[...inner[k], roof], [...inner[i], roof], [...inner[i], top], [...inner[k], top]], tint);
  });
  h.cover('plaster', inner, roof, cover);
}
// Height of a course of flat stones.
const COURSE = .155;
/* A dry-stone wall under a thick coat of lime, along `line` of [x, y, top].
   The stones go down to the ground; the coat is uneven, as the brush left it. */
export function limedWall(h, line, w = .45, seed = 1, {closed = false, body = 'fieldstone', tint, stones, faces = [-1, 1], coat: [paint, white] = ['plaster_old', 0xfcfaf4]} = {}) {
  const L = resample(line, stones ? .37 : .8), n = L.length, end = i => closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i));
  const ring = L.map(([x, y, z], i) => { const a = L[end(i - 1)], b = L[end(i + 1)], d = unit([b[0] - a[0], b[1] - a[1]]), o = [d[1], -d[0]], k = w / 2 * (.88 + .3 * hash(i, seed)), t = z + (stones ? .11 : .07) * (hash(i, seed, 2) - .5), g = Math.min(ground(x + o[0] * .3, y + o[1] * .3), ground(x - o[0] * .3, y - o[1] * .3)) - .35; return {x, y, z, o, k, t, g, lump: [6, 7, 8].map(j => stones ? .07 * hash(i, seed, j) : 0), drip: [.16 + .16 * hash(i, seed, 3), .16 + .16 * hash(i, seed, 4)]}; });
  const pt = (q, s, z) => [q.x + q.o[0] * s, q.y + q.o[1] * s, z];
  // Section of the coat: [across in half widths, below the top, normal across, normal up], from the right foot to the left.
  const coat = q => [[1.1, q.drip[0], 1, 0], [1.12, .1, .95, .3], [.9, .025 + q.lump[0], .5, .87], [.1, q.lump[1], 0, 1], [-.9, .025 + q.lump[2], -.5, .87], [-1.12, .1, -.95, .3], [-1.1, q.drip[1], -1, 0]].map(([s, dz, a, b]) => [pt(q, s * q.k, q.t - dz), [q.o[0] * a, q.o[1] * a, b]]);
  for (let i = 0; i < n - (closed ? 0 : 1); i++) {
    const a = ring[i], b = ring[(i + 1) % n], A = coat(a), B = coat(b), v = .82 + .3 * hash(i, seed, 5), grey = tint ?? (stones ? new THREE.Color(.34 * v, .31 * v, .27 * v) : new THREE.Color(v, v * .97, v * .92));
    for (let k = 0; k < 6; k++) h.face(paint, [A[k][0], B[k][0], B[k + 1][0], A[k + 1][0]], white, [A[k][1], B[k][1], B[k + 1][1], A[k + 1][1]]);
    h.face(body, [pt(a, a.k, a.g), pt(b, b.k, b.g), pt(b, b.k, b.t - .08), pt(a, a.k, a.t - .08)], grey); h.face(body, [pt(b, -b.k, b.g), pt(a, -a.k, a.g), pt(a, -a.k, a.t - .08), pt(b, -b.k, b.t - .08)], grey);
  }
  // Flat stones in courses with broken joints, on the faces asked for, 1 on the right of the line, -1 on its left: [x, y, z, size, direction].
  if (stones) ring.forEach((q, i) => { for (const s of faces) { const [fx, fy] = pt(q, s * q.k, 0), foot = ground(fx, fy); for (let m = 0; m < 6; m++) { const j = seed + (s > 0 ? 40 : 60), z = q.z - .16 - COURSE * m + .02 * Math.sin(i * .7 + 2 * m); if (z < foot - .04) break; const r = COURSE * (.88 + .22 * hash(i, m, j)), along = (m % 2 ? .185 : 0) + .1 * (hash(i, m, j + 40) - .5); stones.push([fx - q.o[1] * along, fy + q.o[0] * along, z, r, Math.atan2(q.o[0], -q.o[1])]); } } });
  if (!closed) for (const [q, s] of [[ring[0], 1], [ring[n - 1], -1]]) { h.face(body, [pt(q, -q.k * s, q.g), pt(q, q.k * s, q.g), pt(q, q.k * s, q.t - .08), pt(q, -q.k * s, q.t - .08)], tint); const c = coat(q).map(p => p[0]); h.face(paint, s > 0 ? [...c].reverse() : c, white); }
}
// Sand blown against a platform: a skirt from its edge down to the ground, steeper where it stands high.
export function skirt(h, P, z, m = 'sand', tint = 0xffffff) {
  const L = resample([...P, P[0]], 1).slice(0, -1), n = L.length, ring = L.map(([x, y], i) => { const a = L[(i + n - 1) % n], b = L[(i + 1) % n], d = unit([b[0] - a[0], b[1] - a[1]]), o = [d[1], -d[0]], k = Math.max(.35, 4.5 * (z - ground(x + o[0], y + o[1]))) * (.8 + .4 * hash(i, 9)), q = [x + o[0] * k, y + o[1] * k]; return [[x, y, z], [...q, ground(...q) - .06], unit([...o, 4])]; });
  ring.forEach((a, i) => { const b = ring[(i + 1) % n]; h.face(m, [a[1], b[1], b[0], a[0]], tint, [a[2], b[2], b[2], a[2]]); });
}
// Thin outlines that stop the walker along a wall: [{pts, z}].
export const barrier = (line, w = .5) => line.slice(1).map((b, i) => { const a = line[i], d = unit([b[0] - a[0], b[1] - a[1]]), o = [d[1] * w / 2, -d[0] * w / 2]; return {pts: [[a[0] + o[0], a[1] + o[1]], [b[0] + o[0], b[1] + o[1]], [b[0] - o[0], b[1] - o[1]], [a[0] - o[0], a[1] - o[1]]], z: Math.max(a[2], b[2])}; });

// Rocks split along flat joints, three shapes of one metre.
const shapes = {};
const rocks = detail => shapes[detail] ||= [1, 2, 3].map(s => {
  const g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const cut = Array.from({length: 11}, (_, k) => { const z = 1 - 2 * (k + .5) / 11, a = k * 2.4 + 2 * hash(s, k), r = Math.sqrt(1 - z * z); return [r * Math.cos(a), z, r * Math.sin(a), .5 + .42 * hash(s, k, 2)]; }), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)]; let r = 1.25; for (const [a, b, c, d] of cut) { const t = v[0] * a + v[1] * b + v[2] * c; if (t > .05) r = Math.min(r, d / t); }
    r *= 1 + .045 * Math.sin(v[0] * 13 + s) * Math.sin(v[1] * 17) * Math.sin(v[2] * 11 + 2) + .02 * Math.sin(v[0] * 31 + v[1] * 27); p.setXYZ(i, v[0] * r, v[1] * r, v[2] * r);
  }
  // Each facet keeps its own plane: broken rock has edges.
  g.computeVertexNormals(); return g;
});
// The same rocks worn by weather, for small stones laid by hand: light runs softly over their edges.
const worn = {};
const cobbles = detail => worn[detail] ||= rocks(detail).map(rock => {
  const g = rock.clone(), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), f = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const l = v.length(); v.divideScalar(l); f.fromBufferAttribute(n, i).multiplyScalar(.62).addScaledVector(v, .38).normalize(); n.setXYZ(i, f.x, f.y, f.z); v.multiplyScalar(.86 * l + .14 * .82); p.setXYZ(i, v.x, v.y, v.z); }
  return g;
});
// Flat building stones: blocks with worn corners, no two edges quite straight.
const hewn = {};
const slabs = detail => hewn[detail] ||= rocks(detail).map((rock, s) => {
  const g = rock.clone(), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const k = (v.x ** 6 + v.y ** 6 + v.z ** 6) ** (-1 / 6); v.multiplyScalar(k * (.9 + .07 * Math.sin(3 * v.x + 2 * s) * Math.sin(4 * v.z + s) + .05 * Math.sin(5 * v.y + 3 * v.x + s))); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); const n = g.attributes.normal, f = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); f.fromBufferAttribute(n, i).multiplyScalar(.7).addScaledVector(v, .3).normalize(); n.setXYZ(i, f.x, f.y, f.z); }
  return g;
});
// Boulders: the same rocks with weathered edges and hollows, light rolling over them.
const large = {};
const boulders = detail => large[detail] ||= rocks(detail).map((rock, s) => {
  const g = rock.clone(), p = g.attributes.position, v = new THREE.Vector3(), key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(q => Math.round(q * 500)).join('_');
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const l = v.length(); v.divideScalar(l); const lump = .06 * Math.sin(5 * v.x + s + 2 * v.y) * Math.sin(6 * v.z + 1) + .045 * Math.sin(11 * v.y + 3 * v.x + s) * Math.sin(9 * v.x - 4 * v.z) + .03 * Math.sin(19 * v.z + 7 * v.y); v.multiplyScalar(.82 * l + .18 * .85 + lump); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); const n = g.attributes.normal, sum = new Map(), own = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const k = key(i); if (!sum.has(k)) sum.set(k, new THREE.Vector3()); sum.get(k).add(own.fromBufferAttribute(n, i)); }
  for (let i = 0; i < p.count; i++) { v.copy(sum.get(key(i))).normalize().multiplyScalar(.75).addScaledVector(own.fromBufferAttribute(n, i), .25).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
});
// Outcrops: `list` of [x, y, size, height over width]; each sits two fifths in the ground. Plainer from 260 m on, left out from 1200 m, where they are a few pixels wide.
export function outcrop(scene, name, list, m = 'boulder', tint = 0xffffff) {
  if (!list.length) return; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), mean = k => list.reduce((n, p) => n + p[k], 0) / list.length, mid = [mean(0), mean(1)];
  const drawn = detail => {
    const all = new THREE.Group();
    boulders(detail).forEach((g, s) => {
      const mine = list.filter((_, i) => i % 3 === s); if (!mine.length) return; const mesh = new THREE.InstancedMesh(g, matter(m, {world: true, tint}), mine.length);
      mine.forEach(([x, y, r, tall = .8], k) => { E.set(.5 * (hash(k, s, 1) - .5), 6.28 * hash(k, s, 2), .5 * (hash(k, s, 3) - .5)); mesh.setMatrixAt(k, M.compose(V(x, y, ground(x, y) + r * tall * .1), Q.setFromEuler(E), new THREE.Vector3(r * (1 + .4 * hash(k, s, 4)), r * tall, r))); });
      mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); all.add(mesh);
    });
    return all;
  };
  byDistance(scene, name + ' rocks', [...mid, ground(...mid)], [[drawn(4), 0], [drawn(2), 260]], 1200);
}
// Objects in world coordinates shown by the distance of the eye to a middle [x, y, z]: [[object, from], ...], nothing from `gone`.
export function byDistance(scene, name, mid, levels, gone) {
  const lod = new THREE.LOD(); lod.name = name; lod.position.copy(V(...mid)); for (const [o, from] of levels) { o.position.copy(lod.position).negate(); lod.addLevel(o, from); } lod.addLevel(new THREE.Object3D(), gone); scene.add(lod); return lod;
}
// Small stones of walls and steps, each at its own height: [x, y, z, size, direction it lies along if flat]. Cells of `split` metres are culled one by one,
// simpler from `mid` metres and gone from `gone`. Stones of a wall are worn and cast no shadow: its body does.
export function rubble(scene, name, list, {m = 'boulder', split = 15, mid: plain = 30, gone = 140, cast = false, tone = [1.25, 1.2, 1.12]} = {}) {
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), K = new THREE.Color(), cells = new Map(), mat = matter(m, {world: true, scale: 1.4});
  for (const s of list) { const k = Math.floor(s[0] / split) + '_' + Math.floor(s[1] / split); cells.has(k) ? cells.get(k).push(s) : cells.set(k, [s]); }
  let c = 0; for (const mine of cells.values()) {
    const lod = new THREE.LOD(), mid = [0, 1, 2].map(i => mine.reduce((t, s) => t + s[i], 0) / mine.length), shape = c++ % 3; lod.position.copy(V(...mid)); lod.name = name + ' stones';
    for (const [detail, from] of [[1, 0], [0, plain]]) {
      const mesh = new THREE.InstancedMesh((mine[0]?.[4] !== undefined ? slabs : cast ? rocks : cobbles)(detail)[shape], mat, mine.length);
      mine.forEach(([x, y, z, r, lie], k) => { const h = i => hash(k, c, i), laid = lie !== undefined; if (laid) E.set(.24 * (h(1) - .5), lie + (h(2) < .5 ? Math.PI : 0) + .3 * (h(3) - .5), .16 * (h(3) - .5)); else E.set(.8 * (h(1) - .5), 6.28 * h(2), .8 * (h(3) - .5)); mesh.setMatrixAt(k, M.compose(V(x, y, z), Q.setFromEuler(E), laid ? new THREE.Vector3(r * (1.26 + .35 * h(4)), r * (.52 + .08 * h(5)), r * (.6 + .35 * h(8))) : new THREE.Vector3(r * (1 + .5 * h(4)), r * (.75 + .3 * h(5)), r))); const v = .72 + .4 * h(6); mesh.setColorAt(k, K.setRGB(tone[0] * v, tone[1] * v, v * (tone[2] - .06 + .12 * h(7)))); });
      mesh.position.copy(lod.position).negate(); mesh.receiveShadow = true; mesh.castShadow = cast && detail === 1; mesh.computeBoundingSphere(); mesh.name = name + ' stones'; lod.addLevel(mesh, from);
    }
    lod.addLevel(new THREE.Object3D(), gone); scene.add(lod);
  }
}
// Upper half of a low cushion, lit as one soft dome.
let dome;
function cushion() {
  if (dome) return dome; const P = [], N = [], at = (ring, k) => ring === 2 ? [0, 1, 0] : [[1, -.12], [.68, .62]][ring].reduce((r, y) => { const A = 2 * Math.PI * (k + .5 * ring) / 6; return [r * Math.cos(A), y, r * Math.sin(A)]; });
  const put = (...T) => { for (const [ring, k] of T) { const p = at(ring, k), n = new THREE.Vector3(p[0], .6 * p[1] + .75, p[2]).normalize(); P.push(...p); N.push(n.x, n.y, n.z); } };
  for (let k = 0; k < 6; k++) { put([0, k], [1, k], [0, k + 1]); put([0, k + 1], [1, k], [1, k + 1]); put([1, k], [2, 0], [1, k + 1]); }
  dome = new THREE.BufferGeometry(); dome.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); dome.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return dome;
}
// Their dry matter; each cushion rises between `from` and `to` metres from the eye, has lobes of its own and a foot in the shade.
let dry;
function dryMatter(from, to) {
  if (dry) return dry; const base = matter('dry_grass', {world: true, scale: 1.4}), key = base.customProgramCacheKey(); dry = base.clone(); dry.onBeforeRender = base.onBeforeRender; dry.customProgramCacheKey = () => key + 'rises';
  dry.onBeforeCompile = (s, r) => { base.onBeforeCompile(s, r); s.uniforms.uEye = eye; s.uniforms.uRise = {value: new THREE.Vector2(from, to)}; s.vertexShader = 'uniform vec3 uEye; uniform vec2 uRise;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= mix(.38, 1.1, smoothstep(-.12, .9, position.y));').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat own = dot(instanceMatrix[3].xz, vec2(1.7, 2.9)), turn = atan(position.z, position.x + 1e-5); transformed.xz *= 1. + .24 * sin(2. * turn + own) + .2 * sin(3. * turn + 2.3 * own);\nfloat rise = clamp((distance((modelMatrix * instanceMatrix[3]).xyz, uEye) - uRise.x) / (uRise.y - uRise.x), 0., 1.); transformed *= vec3(step(.001, rise), rise, step(.001, rise));'); };
  return dry;
}
/* Cushions of thorn seen from afar, `list` of [x, y, z, size, tone, direction], each long in its direction. They take over between 40 and 46 m, where the plants near the eye sink; from 170 m every second one stands, a third broader. */
export function cushions(scene, name, list, tones, gone = 900) {
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), K = new THREE.Color(), cells = new Map(), split = 60;
  for (const s of list) { const k = Math.floor(s[0] / split) + '_' + Math.floor(s[1] / split); cells.has(k) ? cells.get(k).push(s) : cells.set(k, [s]); }
  for (const all of cells.values()) {
    const drawn = (mine, broad) => {
      const mesh = new THREE.InstancedMesh(cushion(), dryMatter(40, 46), mine.length);
      mine.forEach(([x, y, z, r, kind, lie], k) => { const h = n => hash(Math.round(x * 9), Math.round(y * 9), n), v = .62 + .62 * h(6), [a, b, c] = tones[kind], R = r * broad; E.set(.3 * (h(1) - .5), lie + .9 * (h(2) - .5), .3 * (h(3) - .5)); mesh.setMatrixAt(k, M.compose(V(x, y, z), Q.setFromEuler(E), new THREE.Vector3(R * (1.1 + 1.1 * h(4)), r * (.55 + .5 * h(5)), R * (.8 + .3 * h(9))))); mesh.setColorAt(k, K.setRGB(a * v, b * v, c * v * (.85 + .3 * h(7)))); });
      mesh.receiveShadow = true; mesh.computeBoundingSphere(); mesh.name = name; return mesh;
    };
    byDistance(scene, name, [0, 1, 2].map(i => all.reduce((t, s) => t + s[i], 0) / all.length), [[drawn(all, 1), 0], [drawn(all.filter((_, k) => k % 2 === 0), 1.35), 170]], gone);
  }
}
// Rocks strewn in a disc, large ones in the middle: [[x, y, size, tall], ...].
export const strew = (x, y, R, n, big, seed) => Array.from({length: n}, (_, k) => { const t = Math.sqrt((k + .3) / n), a = 2.4 * k + hash(seed, k), r = big * (1 - .75 * t) * (.55 + .6 * hash(seed, k, 2)); return [x + R * t * Math.cos(a), y + R * t * Math.sin(a), r, .6 + .5 * hash(seed, k, 3)]; });
