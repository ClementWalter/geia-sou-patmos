// Solids of boats, vehicles and small props.
import * as THREE from 'three';
import {CY} from './parts.js';
import {eye} from './world.js';
import {fading, band} from './fade.js';

export const ball = (r, a = 8, b = 6) => new THREE.SphereGeometry(r, a, b);
// Block of width w with a drawn side: [[x, y], ...].
export const block = (pts, w) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), {depth: w, bevelEnabled: false}).translate(0, 0, -w / 2);
// Bar between two points.
export const bar = (a, b, r, color, n = 5) => { const u = new THREE.Vector3(...a), v = new THREE.Vector3(...b), g = CY(r, r, u.distanceTo(v), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().sub(u).normalize())); const m = u.add(v).multiplyScalar(.5); return [g, color, m.x, m.y, m.z]; };
export const net = (x, y, z, r, c) => [ball(r, 9, 6).scale(1, .45, .8), c, x, y, z];

// Finishes: roughness, metalness, share of the instance colour, wear (-2 car paint with road dust, -1 a car window, 0 clean to 1 weathered; 2 caulked planks along x, 3 painted strakes of a wooden hull).
export const FINISH = {fur: [.95, 0, 1, .9], matte: [.8, 0, 0, .3], enamel: [.26, 0, 0, .06], shell: [.1, .14, 1, -2], hull: [.42, 0, 0, .7], strakes: [.46, 0, 0, 3], planks: [.62, 0, 1, 3], chrome: [.16, 1, 0, 0], steel: [.42, .9, 0, .2], rubber: [.88, 0, 0, .3], glass: [.05, 0, 0, 0], pane: [.06, 0, 0, -1], leather: [.55, 0, 0, .25], cloth: [.95, 0, 0, .4], wood: [.62, 0, 0, .8], deck: [.72, 0, 0, 2], gelcoat: [.22, 0, 0, .08]};
const M3 = new THREE.Matrix3(), point = new THREE.Vector3();
/* Whether the faces of a solid look inwards, or those of a near flat sheet upwards: they are turned, so that shadows are cast by
   the faces away from the sun. Its points are the `n` of P from number `at` on, its corners the `m` of I from `to` on. */
function wrongWay(P, at, n, I, to, m) {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let k = 3 * at; k < 3 * (at + n); k += 3) { const x = P[k], y = P[k + 1], z = P[k + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const X = (x0 + x1) * .5, Y = (y0 + y1) * .5, Z = (z0 + z1) * .5; let area = 0, volume = 0, sx = 0, sy = 0, sz = 0;
  for (let k = to; k < to + m; k += 3) {
    const a = 3 * I[k], b = 3 * I[k + 1], c = 3 * I[k + 2], ax = P[a] - X, ay = P[a + 1] - Y, az = P[a + 2] - Z, bx = P[b] - X - ax, by = P[b + 1] - Y - ay, bz = P[b + 2] - Z - az, cx = P[c] - X - ax, cy = P[c + 1] - Y - ay, cz = P[c + 2] - Z - az;
    const nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx; area += Math.sqrt(nx * nx + ny * ny + nz * nz); sx += nx; sy += ny; sz += nz; volume += nx * ax + ny * ay + nz * az;
  }
  return !(Math.sqrt(sx * sx + sy * sy + sz * sz) > .8 * area && Math.abs(sy) > .5 * area ? sy <= 0 : volume >= 0);
}
/* One geometry from solids [geometry, colour, finish name, x, y, z, rotation about x, y, z].
   Attributes: position, normal, color, finish. */
export function cast(parts) {
  // Sized before they are filled: a list grown number by number is copied over and over.
  let vertices = 0, corners = 0; for (const [geo] of parts) { const n = geo.attributes.position.count; vertices += n; corners += geo.index ? geo.index.count : n; }
  const P = new Float32Array(3 * vertices), N = new Float32Array(3 * vertices), C = new Float32Array(3 * vertices), F = new Float32Array(4 * vertices), I = new (vertices > 65535 ? Uint32Array : Uint16Array)(corners); let at = 0, to = 0; const o = new THREE.Object3D(), k = new THREE.Color(); o.rotation.order = 'YXZ';
  for (const [geo, color, finish = 'matte', x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of parts) {
    const {position, normal} = geo.attributes, n = position.count, m = geo.index ? geo.index.count : n, f = FINISH[finish]; o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.updateMatrix(); M3.getNormalMatrix(o.matrix); k.set(color);
    for (let q = 0; q < n; q++) { point.fromBufferAttribute(position, q).applyMatrix4(o.matrix).toArray(P, 3 * (at + q)); point.fromBufferAttribute(normal, q).applyNormalMatrix(M3).toArray(N, 3 * (at + q)); k.toArray(C, 3 * (at + q)); F.set(f, 4 * (at + q)); }
    if (geo.index) { const from = geo.index.array; for (let q = 0; q < m; q++) I[to + q] = at + from[q]; } else for (let q = 0; q < m; q++) I[to + q] = at + q;
    if (wrongWay(P, at, n, I, to, m)) { for (let q = to; q < to + m; q += 3) { const first = I[q]; I[q] = I[q + 1]; I[q + 1] = first; } for (let q = 3 * at; q < 3 * (at + n); q++) N[q] = -N[q]; }
    at += n; to += m;
  }
  const g = new THREE.BufferGeometry(); for (const [name, a, size] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['finish', F, 4]]) g.setAttribute(name, new THREE.BufferAttribute(a, size)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
// The matter of cast solids: gloss, metal, paint and wear come from the geometry.
export const coat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide, shadowSide: THREE.BackSide}); coat.name = 'coat';
coat.onBeforeCompile = s => {
  s.vertexShader = 'attribute vec4 finish; varying vec4 vFinish; varying vec3 vBody;\n' + s.vertexShader.replace('#include <color_vertex>', `vFinish = finish; vBody = position; vColor = color;
#ifdef USE_INSTANCING_COLOR
  vColor *= mix(vec3(1.0), instanceColor, finish.z);
#endif`);
  s.fragmentShader = `varying vec4 vFinish; varying vec3 vBody;
float chash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float cnoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0, 1); return mix(mix(mix(chash(i), chash(i + e.yxx), f.x), mix(chash(i + e.xyx), chash(i + e.yyx), f.x), f.y), mix(mix(chash(i + e.xxy), chash(i + e.yxy), f.x), mix(chash(i + e.xyy), chash(i + e.yyy), f.x), f.y), f.z); }
float wearAt, seam;\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float far = 1.0 / (1.0 + 14.0 * length(fwidth(vBody))), worn = clamp(vFinish.w, 0.0, 1.0);
  wearAt = cnoise(vBody * vec3(2.3, 5.0, 2.3)) * .55 + cnoise(vBody * vec3(9.0, 31.0, 9.0)) * .3 + cnoise(vBody * vec3(60.0, 14.0, 60.0)) * .15 * far; seam = 0.0;
  diffuseColor.rgb *= 1.0 + worn * (wearAt - .52) * .55;
  // Seats and pillars half seen behind a car window.
  float dust = vFinish.w < -1.5 ? smoothstep(.85, .22, vBody.y) * (.35 + .65 * smoothstep(.3, .7, cnoise(vBody * vec3(5.0, 9.0, 5.0)))) + .16 * wearAt : 0.0; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.44, .36, .27), .4 * dust);
  // Car paint: the flanks mirror the dark road below the shoulder, sills lie in shade.
  if (vFinish.w < -1.5) diffuseColor.rgb *= !gl_FrontFacing ? .05 : mix(.5, 1.0, smoothstep(.12, .62, vBody.y)) * mix(.8, 1.0, smoothstep(.7, .86, vBody.y));
  if (vFinish.w < -.5 && vFinish.w > -1.5) diffuseColor.rgb *= mix(.3, 1.5, smoothstep(.35, .65, cnoise(vec3(vBody.x * 2.6, vBody.y * 3.4, vBody.z * 2.2)) * .6 + .5 * smoothstep(.9, 1.5, vBody.y)));
  if (vFinish.w > 2.5) { float strake = vBody.y / .13 - .035 * vBody.x * vBody.x; seam = smoothstep(.44, .5, abs(fract(strake) - .5)) * smoothstep(.09, .02, fwidth(vBody.y)); float slime = smoothstep(.34, .06, vBody.y + .16 * (wearAt - .5)); diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - .42 * seam), vec3(.09, .1, .06), .45 * slime); 
    // Paint fades in the sun and lifts first along the seams and, on a hull keel up, along its keel.
    float bare = vFinish.z > .5 ? 1.0 : 0.0, joint = smoothstep(.2, .5, abs(fract(strake) - .5)), ridge = bare * smoothstep(.62, .84, vBody.y), grain = cnoise(vBody * vec3(3.5, 90.0, 9.0)) * .5 + cnoise(vBody * vec3(26.0, 140.0, 40.0)) * .3 + wearAt * .3;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.35, .5, .15))) + .02, (.03 + .09 * wearAt) * bare); float most = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), least = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.56, .5, .46), bare * (most - least) / max(most, .01));
    float chip = smoothstep(.8, .9, grain + .24 * joint + .22 * ridge); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.2, .165, .125), vec3(.33, .29, .24), wearAt), .8 * chip * far); }
  else if (vFinish.w > 1.5) { float board = vBody.z / .09, id = floor(board); seam = smoothstep(.43, .5, abs(fract(board) - .5)) * smoothstep(.06, .015, fwidth(vBody.z)); diffuseColor.rgb *= (.86 + .28 * chash(vec3(id, 3.0, 7.0))) * mix(1.0, .28, seam); }`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vFinish.x + worn * (wearAt - .45) * .5 + .5 * dust, .04, 1.0);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;');
};

/* Tube through rings [z, y, half width, half height, squareness (1 round, below 1 boxy), lift of the widest line], closed at its ends. */
export function loft(rings, n = 24, steps = 4) {
  const spline = rings[0].map((_, k) => new THREE.CatmullRomCurve3(rings.map((r, i) => new THREE.Vector3(i, r[k] ?? 0, 0)), false, 'centripetal')), pos = [], idx = [], m = (rings.length - 1) * steps;
  for (let i = 0; i <= m; i++) {
    const [z, y, w, h, e = 1, lift = 0] = spline.map(c => c.getPoint(i / m).y);
    for (let j = 0; j <= n; j++) { const a = j / n * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); pos.push(Math.max(0, w) * Math.sign(c) * Math.abs(c) ** Math.max(.2, e), y + Math.max(0, h) * Math.sign(s) * Math.abs(s) ** Math.max(.2, e) + lift * h * (1 - s * s), z); }
  }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  for (const i of [0, m]) { const at = pos.length / 3, y = spline[1].getPoint(i / m).y, z = spline[0].getPoint(i / m).y; pos.push(0, y, z); const f = i * (n + 1), base = pos.length / 3; for (let j = 0; j <= n; j++) pos.push(pos[3 * (f + j)], pos[3 * (f + j) + 1], pos[3 * (f + j) + 2]); for (let j = 0; j < n; j++) i ? idx.push(at, base + j, base + j + 1) : idx.push(at, base + j + 1, base + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let i = 0; i <= m; i++) { const a = i * (n + 1), b = a + n, v = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); for (const k of [a, b]) N.setXYZ(k, v.x, v.y, v.z); }
  return g;
}
// Round pipe along points.
export const pipe = (pts, r, n = 8, seg = pts.length * 5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, n);
// Turned solid about the x axis from [radius, x] pairs.
export const turned = (pairs, n = 28) => new THREE.LatheGeometry(pairs.map(p => new THREE.Vector2(...p)), n).rotateZ(-Math.PI / 2);

/* Many copies of one model, drawn in full near by and ever lighter with distance. levels: [[geometry, reach in metres], ...]; only the first casts shadows, nothing is drawn beyond the last.
   `fade`: metres before each reach over which a level gives its pixels to the next, so that none is ever swapped at once. */
const SIGHT = new THREE.Frustum(), M4 = new THREE.Matrix4(), BALL = new THREE.Sphere(), AT = new THREE.Vector3(); let watched = false;
// Crowds leave out what `camera` cannot see; with no camera they show all in reach.
export function watch(camera) { watched = !!camera; if (watched) SIGHT.setFromProjectionMatrix(M4.copy(camera.matrixWorld).invert().premultiply(camera.projectionMatrix)); }
// Nearer than this, a model out of sight may still throw its shadow into view.
const SHADOW = 45;
export class Crowd {
  constructor(scene, name, levels, count, painted = false, fade = null) {
    levels[0][0].computeBoundingSphere(); this.ball = levels[0][0].boundingSphere;
    this.levels = levels.map(([g, reach], k) => { const mesh = new THREE.InstancedMesh(g, coat, count); mesh.name = `${name}-${k}`; mesh.frustumCulled = false; mesh.receiveShadow = !k; mesh.castShadow = !k || reach <= 60; if (painted) mesh.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(mesh); return {mesh, reach, from: k && fade ? levels[k - 1][1] - fade[k - 1] : 0}; });
    this.beside = this.levels.flatMap(({mesh}, k) => (levels[k][0].userData.also ?? []).map(([g, material]) => { const m = new THREE.InstancedMesh(g, material, 0); m.instanceMatrix = mesh.instanceMatrix; m.name = `${name}-beside-${k}`; m.frustumCulled = false; scene.add(m); return [m, mesh]; }));
    this.fade = fade; if (fade) { fading(coat); this.levels.forEach(({mesh, reach}, k) => { const come = k ? [this.levels[k].from, levels[k - 1][1]] : [0, 0]; for (const m of [mesh, ...this.beside.filter(([, own]) => own === mesh).map(([m]) => m)]) { fading(m.material); band(m, come, [reach - fade[k], reach]); } }); }
  }
  begin() { for (const {mesh} of this.levels) mesh.count = 0; }
  // What goes with each copy in another material, such as its glass: [geometry, material] pairs in `userData.also` of a level.
  add(d, matrix, color) {
    if (watched && d > SHADOW && !SIGHT.intersectsSphere(BALL.copy(this.ball).applyMatrix4(matrix))) return;
    if (!this.fade) return this.put(this.levels.find(l => d < l.reach)?.mesh, matrix, color);
    // By the distance the shader measures: a copy is in every level that has some of its pixels.
    const away = eye.value.distanceTo(AT.setFromMatrixPosition(matrix)); for (const l of this.levels) if (away >= l.from && away < l.reach) this.put(l.mesh, matrix, color);
  }
  put(m, matrix, color) { if (!m) return; m.setMatrixAt(m.count, matrix); if (color) m.setColorAt(m.count, color); m.count++; }
  end() { for (const [m, own] of this.beside) { m.count = own.count; m.visible = m.count > 0; } for (const {mesh: m} of this.levels) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
}

// Limb of varying thickness along [x, y, z, radius] points, closed at its ends.
export function limb(pts, n = 10, steps = 4) {
  const at = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'), thick = new THREE.CatmullRomCurve3(pts.map((p, i) => new THREE.Vector3(i, p[3], 0)), false, 'centripetal'), m = (pts.length - 1) * steps, P = [], I = [], side = new THREE.Vector3(), up = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i <= m; i++) { const c = at.getPoint(i / m), r = i && i < m ? Math.max(.001, thick.getPoint(i / m).y) : .001; at.getTangent(i / m, t); side.set(1, 0, 0).addScaledVector(t, -t.x).normalize(); up.crossVectors(t, side); for (let j = 0; j <= n; j++) { const a = j / n * 2 * Math.PI; P.push(...['x', 'y', 'z'].map(k => c[k] + r * (Math.cos(a) * side[k] + Math.sin(a) * up[k]))); } }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
