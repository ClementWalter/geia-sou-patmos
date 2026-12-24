// Building kit: geometry gathered per material name and merged; walls with real openings, joinery, domes, arches.
// Local metres: x east, y north, z up. Outlines run counter-clockwise seen from above, so the outside is on the right.
import * as THREE from 'three';
import {matter} from './materials.js';
import index from '../assets/tex/index.js';
import {lamps} from './parts.js';

const PI = Math.PI, WHITE = [1, 1, 1];
export const rgb = hex => new THREE.Color(hex).toArray();
export const signed = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
export const ccw = P => signed(P) < 0 ? [...P].reverse() : P;
export const along = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6; return {l, d: [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n: [(b[1] - a[1]) / l, (a[0] - b[0]) / l]}; };
// Rectangle of width w and depth d about a point, turned by a.
export const rect = (x, y, w, d, a = 0) => [[-w, -d], [w, -d], [w, d], [-w, d]].map(([i, j]) => [x + (i * Math.cos(a) - j * Math.sin(a)) / 2, y + (i * Math.sin(a) + j * Math.cos(a)) / 2]);
export const round = (x, y, r, n = 24) => Array.from({length: n}, (_, k) => [x + r * Math.cos(k * 2 * PI / n), y + r * Math.sin(k * 2 * PI / n)]);
// Outline moved outwards by o, corners mitred up to three times the offset.
export function grow(P, o) {
  return P.map((p, i) => { const a = along(P[(i + P.length - 1) % P.length], p).n, b = along(p, P[(i + 1) % P.length]).n, x = a[0] + b[0], y = a[1] + b[1], k = 2 * o / Math.max(.45, x * x + y * y); return [p[0] + x * k, p[1] + y * k]; });
}

// Glass panes: the brown dusk of a room behind glossy glass, some lit at night.
export const glass = new THREE.MeshStandardMaterial({color: 0x3a2c20, roughness: .12, metalness: 0});
export const lit = new THREE.MeshStandardMaterial({color: 0x3a2c20, roughness: .2, emissive: 0xffb45e, emissiveIntensity: 0});
lamps.push(lit);
const OWN = {glass, lit}, made = new Map();
// Material of a sheet: triplanar for what stands still, by uv in metres for what moves.
// Matter of a great wall: finer courses, melting towards their mean colour as they recede from 50 to 220 m.
function receding(name, world) {
  const m = matter(name, {vertexColors: true, world, scale: index[name].size * .6}); if (m.userData.recedes || !world) return m; m.userData.recedes = true; const compile = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = s => { compile(s); s.uniforms.uMean = {value: new THREE.Color(...index[name].mean)}; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uMean;').replace('diffuseColor.rgb *= mt.c', '{ float away = smoothstep(50.0, 220.0, length(vViewPosition)); mt.c = mix(mt.c, uMean, 0.5 * away); mt.n = normalize(mix(mt.n, worldN, 0.7 * away)); mt.m.r = mix(mt.m.r, 1.0, 0.5 * away); } diffuseColor.rgb *= mt.c'); };
  m.customProgramCacheKey = () => key + 'away'; return m;
}
const material = (name, world, great) => { if (OWN[name]) return OWN[name]; const k = name + world + great; if (!made.has(k)) made.set(k, great ? receding(name, world) : matter(name, {vertexColors: true, world})); return made.get(k); };

// A long list of numbers in half the room of a plain one; it is only added to and measured.
export class Row {
  constructor() { this.held = new Float32Array(3072); this.length = 0; }
  // Two numbers or three.
  push(a, b, c) {
    if (this.length + 3 > this.held.length) { const more = new Float32Array(Math.max(3072, Math.ceil(1.5 * this.held.length))); more.set(this.held); this.held = more; }
    this.held[this.length++] = a; this.held[this.length++] = b; if (c !== undefined) this.held[this.length++] = c;
  }
  // The numbers in an array of their own; the list is empty after that.
  take() { const out = this.held.slice(0, this.length); this.held = new Float32Array(0); this.length = 0; return out; }
}
export class Kit {
  constructor({world = true, great = false} = {}) { this.world = world; this.great = great; this.sheets = new Map(); }
  sheet(name) { let s = this.sheets.get(name); if (!s) this.sheets.set(name, s = {p: [], n: [], c: [], uv: [], i: []}); return s; }
  get triangles() { let t = 0; for (const s of this.sheets.values()) t += s.i.length / 3; return t; }
  // One vertex; uv in metres on the axis plane the normal faces most.
  vertex(s, x, y, z, n, col) {
    const a = Math.abs(n[0]), b = Math.abs(n[1]), c = Math.abs(n[2]); s.p.push(x, z, -y); s.n.push(n[0], n[2], -n[1]); s.c.push(col[0], col[1], col[2]);
    s.uv.push(c > a && c > b ? x : a > b ? y : x, c > a && c > b ? y : z);
  }
  // Flat polygon, counter-clockwise from outside, in one colour or one per corner; `tris` when it is not convex.
  poly(name, pts, col = WHITE, tris) {
    const s = this.sheet(name), at = s.p.length / 3, n = [0, 0, 0];
    for (let k = 0; k < pts.length; k++) { const p = pts[k], q = pts[(k + 1) % pts.length]; n[0] += (p[1] - q[1]) * (p[2] + q[2]); n[1] += (p[2] - q[2]) * (p[0] + q[0]); n[2] += (p[0] - q[0]) * (p[1] + q[1]); }
    const l = Math.hypot(...n); if (l < 1e-7) return; for (let k = 0; k < 3; k++) n[k] /= l;
    const each = Array.isArray(col[0]); for (let k = 0; k < pts.length; k++) { const p = pts[k]; this.vertex(s, p[0], p[1], p[2], n, each ? col[k] : col); }
    if (tris) for (const t of tris) s.i.push(at + t[0], at + t[1], at + t[2]); else for (let k = 2; k < pts.length; k++) s.i.push(at, at + k - 1, at + k);
  }
  // Level surface on an outline, seen from above, or from below.
  flat(name, P, z, col, below = false) {
    const t = THREE.ShapeUtils.triangulateShape(P.map(p => new THREE.Vector2(...p)), []); if (!below) return this.poly(name, P.map(p => [...p, z]), col, t);
    const s = this.sheet(name), at = s.p.length / 3; for (const p of P) this.vertex(s, ...p, z, [0, 0, -1], col ?? WHITE); for (const [a, b, c] of t) s.i.push(at + a, at + c, at + b);
  }
  prism(name, P, z0, z1, col, {top = true, bottom = false} = {}) {
    P.forEach((p, i) => { const q = P[(i + 1) % P.length]; this.poly(name, [[...p, z0], [...q, z0], [...q, z1], [...p, z1]], col); });
    if (top) this.flat(name, P, z1, col); if (bottom) this.flat(name, P, z0, col, true);
  }
  // Block standing at z.
  box(name, x, y, z, w, d, h, a = 0, col = WHITE) { this.prism(name, rect(x, y, w, d, a), z, z + h, col, {bottom: true}); }
  // Skin between two outlines of the same length; smooth across corners when `soft`.
  skin(name, P, z0, Q, z1, col = WHITE, soft = false) {
    const N = P.length, zp = k => Array.isArray(z0) ? z0[k] : z0, zq = k => Array.isArray(z1) ? z1[k] : z1; if (!soft) return P.forEach((p, i) => { const j = (i + 1) % N; this.poly(name, [[...p, zp(i)], [...P[j], zp(j)], [...Q[j], zq(j)], [...Q[i], zq(i)]], col); });
    const s = this.sheet(name), at = s.p.length / 3;
    for (let i = 0; i <= N; i++) { const k = i % N, a = along(P[(k + N - 1) % N], P[(k + 1) % N]).n, rise = zq(k) - zp(k), out = (P[k][0] - Q[k][0]) * a[0] + (P[k][1] - Q[k][1]) * a[1], l = Math.hypot(rise, out) || 1, n = [a[0] * rise / l, a[1] * rise / l, out / l]; this.vertex(s, ...P[k], zp(k), n, col); this.vertex(s, ...Q[k], zq(k), n, col); }
    for (let i = 0; i < N; i++) { const k = at + 2 * i; s.i.push(k, k + 2, k + 3, k, k + 3, k + 1); }
  }
  // Any three.js geometry (y up), turned then placed.
  geo(name, g, col = WHITE, x = 0, y = 0, z = 0, {rx = 0, ry = 0, rz = 0, s = 1} = {}) {
    const S = this.sheet(name), at = S.p.length / 3, k = Array.isArray(s) ? s : [s, s, s], m = new THREE.Matrix4().compose(new THREE.Vector3(x, z, -y), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(...k)), nm = new THREE.Matrix3().getNormalMatrix(m), e = m.elements, f = nm.elements, P = g.attributes.position, A = P.array, Q = g.attributes.normal.array;
    for (let i = 0; i < P.count; i++) {
      const o = 3 * i, px = A[o], py = A[o + 1], pz = A[o + 2], X = Q[o], Y = Q[o + 1], Z = Q[o + 2], w = 1 / (e[3] * px + e[7] * py + e[11] * pz + e[15]);
      const nx = f[0] * X + f[3] * Y + f[6] * Z, ny = f[1] * X + f[4] * Y + f[7] * Z, nz = f[2] * X + f[5] * Y + f[8] * Z, l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      this.vertex(S, (e[0] * px + e[4] * py + e[8] * pz + e[12]) * w, -((e[2] * px + e[6] * py + e[10] * pz + e[14]) * w), (e[1] * px + e[5] * py + e[9] * pz + e[13]) * w, [nx * l, -(nz * l), ny * l], col);
    }
    if (g.index) for (const i of g.index.array) S.i.push(at + i); else for (let i = 0; i < P.count; i++) S.i.push(at + i);
  }
  // Drum or shaft between two radii.
  drum(name, x, y, z, r0, r1, h, col, n = 24, open = true) { this.geo(name, new THREE.CylinderGeometry(r1, r0, h, n, 1, open), col, x, y, z + h / 2); }
  dome(name, x, y, z, r, col, rise = 1, n = 24) { this.geo(name, new THREE.SphereGeometry(r, n, Math.ceil(n / 3), 0, 2 * PI, 0, PI / 2), col, x, y, z, {s: [1, rise, 1]}); }
  // Rounded corner of a wall at p, between the walls coming in and going out.
  corner(name, p, a, b, r, z0, z1, col = WHITE, n = 3) {
    const s = this.sheet(name), at = s.p.length / 3, t = Math.atan2(a.n[1], a.n[0]), turn = Math.atan2(a.n[0] * b.n[1] - a.n[1] * b.n[0], a.n[0] * b.n[0] + a.n[1] * b.n[1]), R = r / Math.tan((PI - turn) / 2), c = [p[0] - a.d[0] * r - a.n[0] * r * r / R, p[1] - a.d[1] * r - a.n[1] * r * r / R];
    for (let k = 0; k <= n; k++) { const q = t + turn * k / n, m = [Math.cos(q), Math.sin(q), 0], x = c[0] + m[0] * r * r / R, y = c[1] + m[1] * r * r / R; this.vertex(s, x, y, z0, m, col); this.vertex(s, x, y, z1, m, col); }
    for (let k = 0; k < n; k++) { const q = at + 2 * k; s.i.push(q, q + 2, q + 3, q, q + 3, q + 1); }
  }
  // Merged meshes, one per material.
  meshes(group = new THREE.Group(), {cast = true} = {}) {
    for (const [name, s] of this.sheets) {
      if (!s.i.length) continue; const g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', s.p, 3], ['normal', s.n, 3], ['color', s.c, 3], ['uv', s.uv, 2]]) g.setAttribute(k, v instanceof Row ? new THREE.BufferAttribute(v.take(), n) : new THREE.Float32BufferAttribute(v, n)); g.setIndex(s.i);
      const m = new THREE.Mesh(g, material(name, this.world, this.great)); m.name = name; m.castShadow = cast; m.receiveShadow = true; group.add(m);
    }
    return group;
  }
}

// Fine relief of a kit, drawn within `range` metres of its middle (x, y, z) only.
export function nearby(kit, x, y, z, range) {
  const lod = new THREE.LOD(), g = kit.meshes(); g.position.set(-x, -z, y); lod.position.set(x, z, -y); lod.addLevel(g, 0); lod.addLevel(new THREE.Group(), range); return lod;
}

// Outline of an opening in the plane of the wall, counter-clockwise: [along, up].
export function outline({t, z, w, h, arch}, o = 0) {
  const r = w / 2 + o, P = [[t - r, z - o], [t + r, z - o]]; if (!arch) return [...P, [t + r, z + h + o], [t - r, z + h + o]];
  const y = z + h - w / 2, N = w > 2 ? 14 : 8; for (let k = 0; k <= N; k++) P.push([t + r * Math.cos(k * PI / N), y + r * Math.sin(k * PI / N)]); return P;
}
// Lines of a grid between two ends: through every given mark, no farther apart than `step`.
const lines = (from, to, marks, step) => { const M = [from, ...marks.filter(v => v > from + .01 && v < to - .01).sort((a, b) => a - b), to].filter((v, k, A) => !k || v - A[k - 1] > .01), out = [from]; for (let k = 1; k < M.length; k++) { const n = Math.ceil((M[k] - M[k - 1]) / step); for (let i = 1; i <= n; i++) out.push(M[k - 1] + (M[k] - M[k - 1]) * i / n); } return out; };
// Face of a wall in small pieces, each corner in the colour `tint([x, y, z])`, pierced by `holes`.
function mosaic(kit, wall, at, l, bottom, z1, holes, tint, step = .9) {
  const low = Math.max(...bottom), pad = .08, box = holes.map(H => { const t = H.map(p => p[0]), z = H.map(p => p[1]); return [Math.max(0, Math.min(...t) - pad), Math.min(l, Math.max(...t) + pad), Math.max(low, Math.min(...z) - pad), Math.min(z1, Math.max(...z) + pad)]; });
  const T = lines(0, l, box.flatMap(b => [b[0], b[1]]), step), Z = lines(low, z1, box.flatMap(b => [b[2], b[3]]), step), put = (P, tris) => { const Q = P.map(([t, z]) => at(t, z)); kit.poly(wall, Q, Q.map(tint), tris); };
  if (Math.min(...bottom) < low - .01) put([[0, bottom[0]], [l, bottom[1]], [l, low], [0, low]]);
  for (let i = 1; i < T.length; i++) for (let j = 1; j < Z.length; j++) { const t = (T[i] + T[i - 1]) / 2, z = (Z[j] + Z[j - 1]) / 2; if (!box.some(b => t > b[0] && t < b[1] && z > b[2] && z < b[3])) put([[T[i - 1], Z[j - 1]], [T[i], Z[j - 1]], [T[i], Z[j]], [T[i - 1], Z[j]]]); }
  box.forEach((b, k) => { const C = [[b[0], b[2]], [b[1], b[2]], [b[1], b[3]], [b[0], b[3]]], H = [...holes[k]].reverse(), v = p => new THREE.Vector2(...p); put([...C, ...H], THREE.ShapeUtils.triangulateShape(C.map(v), [H.map(v)])); });
}
/* Wall from a to b between z0 and z1 with real openings; `col` is one colour, or a colour for each point [x, y, z].
   openings: {t: middle along the wall, z: sill, w, h, arch, kind: window|shutters|door|slit|open, col: joinery, lit, frame: width of the stone frame, bars}.
   `near` receives the relief of the joinery; `kit` alone reads well from afar. `plain` draws the joinery by its front faces only. */
export function facade(kit, near, a, b, z0, z1, openings, {wall = 'plaster', col = WHITE, stone = 'sandstone', stoneCol = WHITE, deep = .2, proud = .05, plain = false} = {}) {
  const {l, d, n} = along(a, b), at = (t, z, o = 0) => [a[0] + d[0] * t + n[0] * o, a[1] + d[1] * t + n[1] * o, z], turn = Math.atan2(d[1], d[0]), put = (K, name, P, o, c) => K.poly(name, P.map(([t, z]) => at(t, z, o)), c);
  const slab = (K, name, t0, t1, u0, u1, o0, o1, c) => { const P = [at(t0, 0, o1), at(t1, 0, o1), at(t1, 0, o0), at(t0, 0, o0)].map(p => p.slice(0, 2)); K.prism(name, P, u0, u1, c, {bottom: true}); };
  const bottom = Array.isArray(z0) ? z0 : [z0, z0], C = [[0, bottom[0]], [l, bottom[1]], [l, z1], [0, z1]], holes = openings.map(o => outline(o)), all = [C, ...holes].flat();
  const mixed = typeof col === 'function' ? col : null; if (mixed) { mosaic(kit, wall, at, l, bottom, z1, holes, mixed); col = mixed(at(l / 2, z1)); }
  else kit.poly(wall, all.map(([t, z]) => at(t, z)), col, holes.length ? THREE.ShapeUtils.triangulateShape(C.map(p => new THREE.Vector2(...p)), holes.map(H => [...H].reverse().map(p => new THREE.Vector2(...p)))).map(t => t.map(k => { let s = C.length; if (k < s) return k; for (const H of holes) { if (k < s + H.length) return s + H.length - 1 - (k - s); s += H.length; } })) : undefined);
  openings.forEach((o, i) => {
    const H = holes[i], F = o.frame ?? .16, D = o.deep ?? deep, c = o.col ?? WHITE, sc = o.stoneCol ?? stoneCol;
    // Reveal: the thickness of the wall, from the face of the frame where there is one; the sill of a door reaches as far, over the back of its step.
    H.forEach((p, k) => { const q = H[(k + 1) % H.length], face = F ? proud : 0; kit.poly(F ? stone : wall, [at(...p, face), at(...q, face), at(...q, -D), at(...p, -D)], F ? sc : col); });
    if (F) {
      const G = outline(o, F), door = o.kind === 'door' || o.kind === 'open', from = door ? 1 : 0; if (door) { G[0][1] = G[1][1] = o.z; }
      for (let k = from; k < H.length; k++) { const j = (k + 1) % H.length; put(kit, stone, [H[k], G[k], G[j], H[j]], proud, sc); kit.poly(stone, [at(...G[k], proud), at(...G[k]), at(...G[j]), at(...G[j], proud)], sc); }
      if (!door && near) slab(near, stone, o.t - o.w / 2 - F - .06, o.t + o.w / 2 + F + .06, o.z - F - .02, o.z - F + .07, 0, proud + .09, sc);
      if (o.cornice && near) slab(near, stone, o.t - o.w / 2 - F - .1, o.t + o.w / 2 + F + .1, o.z + o.h + F, o.z + o.h + F + .1, 0, proud + .12, sc);
    }
    if (o.kind === 'open') return;
    const pane = o.kind === 'door' || o.kind === 'shutters' ? 'wood_paint' : o.lit ? 'lit' : 'glass'; put(kit, pane, H, -D, pane === 'wood_paint' ? c : WHITE);
    if (o.kind === 'slit' || !near) return;
    const L = o.t - o.w / 2, R = o.t + o.w / 2, top = o.arch ? o.z + o.h - o.w / 2 : o.z + o.h, wood = (t0, t1, u0, u1, k = .05, q = c) => plain ? near.poly('wood_paint', [at(t0, u0, -D + k), at(t1, u0, -D + k), at(t1, u1, -D + k), at(t0, u1, -D + k)], q) : slab(near, 'wood_paint', t0, t1, u0, u1, -D, -D + k, q), e = .065;
    wood(L, L + e, o.z, top); wood(R - e, R, o.z, top); wood(L, R, o.z, o.z + e); wood(L, R, top - e, top); wood(o.t - .045, o.t + .045, o.z, top, .065);
    if (o.arch) for (let k = 1; k < 4; k++) { const q = k * PI / 4, r = o.w / 2; put(near, 'wood_paint', [[o.t - .02, top], [o.t + .02, top], [o.t + r * Math.cos(q) + .02, top + r * Math.sin(q)], [o.t + r * Math.cos(q) - .02, top + r * Math.sin(q)]], -D + .03, c); }
    for (const [t0, t1] of [[L + e, o.t - .045], [o.t + .045, R - e]]) {
      if (o.kind === 'window') { const N = Math.max(1, Math.round((top - o.z) / .42)); for (let k = 1; k < N; k++) { const u = o.z + (top - o.z) * k / N; wood(t0, t1, u - .016, u + .016, .035); } }
      else if (o.kind === 'shutters') { const N = Math.round((top - o.z) / .11); for (let k = 1; k < N; k++) { const u = o.z + (top - o.z) * k / N; near.poly('wood_paint', [at(t0, u - .05, -D + .045), at(t1, u - .05, -D + .045), at(t1, u + .035, -D + .008), at(t0, u + .035, -D + .008)], c); } }
      else for (const [f0, f1] of o.h > 1.9 ? [[.06, .3], [.35, .62], [.67, .95]] : [[.08, .92]]) { const u0 = o.z + (top - o.z) * f0, u1 = o.z + (top - o.z) * f1, m = .05; wood(t0 + m, t1 - m, u0, u1, .03, c.map(v => v * .92)); wood(t0 + m + .05, t1 - m - .05, u0 + .05, u1 - .05, .045); }
    }
    if (o.bars) { for (let t = L + .12; t < R - .05; t += .14) slab(near, 'metal', t - .009, t + .009, o.z, top, -.07, -.052, [.03, .03, .035]); for (const u of [.25, .75]) slab(near, 'metal', L, R, o.z + (top - o.z) * u - .012, o.z + (top - o.z) * u + .012, -.075, -.05, [.03, .03, .035]); }
  });
  return {l, d, n, at, turn};
}
