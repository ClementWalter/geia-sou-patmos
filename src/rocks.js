// Stone lying on the land: boulders and outcrops of the hills, blocks fallen along the shore, dry-stone walls of the terraces.
import * as THREE from 'three';
import {world, V, ground, shore, hash, eye, ramp, onRoad, blocked, town, beach, steep, craggy, shoreRock, ledged, terraced, level, addSolid} from './world.js';
import {cleared} from './places/index.js';
import {matter} from './materials.js';
import {fading, band, arrive} from './fade.js';
import {Store} from './store.js';

// A block cut by random planes, its edges worn round and its faces pitted; radius about 1, `detail` as in IcosahedronGeometry.
export function block(seed, detail, worn = .06) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new THREE.Vector3(), cuts = Array.from({length: 13}, (_, k) => { const z = 1 - 2 * (k + .5) / 13, a = k * 2.4 + 2 * hash(k, seed), f = Math.sqrt(1 - z * z); return [new THREE.Vector3(f * Math.cos(a), z, f * Math.sin(a)), .62 + .34 * hash(k, seed, 1)]; });
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); let sum = Math.exp(-14 * 1.25); for (const [n, d] of cuts) { const c = v.dot(n); if (c > .05) sum += Math.exp(-14 * d / c); } let r = -Math.log(sum) / 14;
    r += worn * (Math.sin(v.x * 5.3 + seed) * Math.sin(v.y * 6.1 + 2 * seed) + .6 * Math.sin(v.z * 11 + seed) * Math.sin(v.x * 9.7) + .35 * Math.sin(v.x * 23 + seed) * Math.sin(v.y * 19 + 3 * seed) * Math.sin(v.z * 21)); v.multiplyScalar(r); p.setXYZ(i, v.x, v.y * .8, v.z);
  }
  g.computeVertexNormals(); return smooth(g);
}
// One normal for all corners that meet in a point.
function smooth(g) {
  const p = g.attributes.position, n = g.attributes.normal, met = new Map(), key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(q => Math.round(q * 1e4)).join();
  for (let i = 0; i < p.count; i++) { const k = key(i), s = met.get(k) || met.set(k, new THREE.Vector3()).get(k); s.add(new THREE.Vector3().fromBufferAttribute(n, i)); }
  for (let i = 0; i < p.count; i++) { const s = met.get(key(i)).normalize(); n.setXYZ(i, s.x, s.y, s.z); }
  return g;
}
// A row of broken blocks with sharp edges, leaning one way; about 1 to each side.
export function ledge(seed) {
  const pos = [], v = new THREE.Vector3();
  for (let k = 0; k < 8; k++) {
    const u = n => hash(k, seed, n), g = new THREE.BoxGeometry(.35 + .55 * u(1), .5 + .8 * u(2) * u(2), .3 + .45 * u(3)).toNonIndexed(), p = g.attributes.position, turn = .7 * (u(4) - .5), at = [-.95 + 1.9 * (k + u(5)) / 8, .05 + .35 * u(6) * (1 - Math.abs(k - 3.5) / 5), .9 * (u(7) - .5)];
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const c = (v.x > 0) + 2 * (v.y > 0) + 4 * (v.z > 0), j = n => .26 * (hash(8 * k + c, seed, n) - .5); v.set(v.x + j(11), v.y + j(12), v.z + j(13)).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn); pos.push(v.x + at[0], v.y + at[1], v.z + at[2]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
// Share of a steep shore covered by ledges: crowded by the water, in groups, none high up.
const crowdedLedge = (x, y, z) => ramp(15, 5, z) * ramp(-.5, .7, Math.sin(x * .11 + 2 * Math.sin(y * .047)) + Math.sin(y * .093 + 1.6 * Math.sin(x * .061)) + ramp(6, 1, z));
// Rocks of the hills lie in groups: 0 between them, 2 in their midst.
const grouped = (x, y) => 2 * ramp(.1, 1, Math.sin(x * .061 + 2 * Math.sin(y * .023)) + Math.sin(y * .053 + 1.7 * Math.sin(x * .031)) + .5 * Math.sin(x * .19 + y * .13));
// Lightness of loose rock on a hill, 1 on most: dark where the hill itself is of dark stone.
function lightness(x, y) { let m = 1; for (let i = 1; i < world.scrub.length; i++) { const q = world.scrub[i]; if (Math.hypot(q[0] - x, q[1] - y) < q[2]) m = Math.max(.3, Math.min(1, ((q[5] >> 8) & 255) / 100)); } return m; }
// Outcrops of the hill behind Agriolivado: none at its foot, thickest at the top; 0 to 1.
const TOR = [-660, 2420, 330], outcrop = (x, y, z) => ramp(TOR[2], TOR[2] * .75, Math.hypot(TOR[0] - x, TOR[1] - y)) * ramp(46, 68, z);
// Are there houses within some 25 m?
const housed = (x, y) => town(x + 25, y) > .05 || town(x - 25, y) > .05 || town(x, y + 25) > .05 || town(x, y - 25) > .05;
// Rocks of a chunk, scattered once: the large ones, being solid, would push themselves off their own places the next time.
export const rocksOf = c => c.bed ||= scatter(c);
// Each as {x, y, z, r, h, coast}, h a number of its own; none on roads, in houses, on strands or where a place keeps clear.
function scatter(c) {
  const X0 = c.cx * world.chunk, Y0 = c.cy * world.chunk, STEP = 5, n = Math.floor(world.chunk / STEP), out = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const h = hash(X0 / STEP + i, Y0 / STEP + j, 31), x = X0 + (i + hash(i, j, X0 + 32)) * STEP, y = Y0 + (j + hash(i, j, Y0 + 33)) * STEP, s = shore(x, y); if (s < -3) continue;
    const slab = s < 24 && s > -2 && ledged(x, y) && beach(x, y)[0] < 3 && steep(x, y) > .25, coast = s < 9 || slab, crag = coast ? 0 : h > .8 ? 0 : craggy(x, y), tor = coast ? 0 : outcrop(x, y, ground(x, y)); if (coast && !slab && housed(x, y)) continue; if (coast ? h > (slab ? .97 * crowdedLedge(x, y, ground(x, y)) : .34) || beach(x, y)[0] > 3 : h > (.015 + .75 * crag + .3 * tor * tor) * Math.max(grouped(x, y), .5 * tor)) continue; const g = steep(x, y); if (g > (slab ? 1.6 : coast ? 1.1 : .55)) continue;
    const z = ground(x, y), q = hash(i, j, X0 + 34), r = slab ? 1.1 + 3.6 * q * q * q : coast ? .3 + 1.5 * q * q * q : .28 + (.7 + 1.7 * crag) * q * q * q + tor * (1 + 5.5 * q * q * q); if (town(x, y) > .1 || onRoad(x, y, r + 1) || blocked(x, y, z, r + 1) || cleared(x, y)) continue;
    // Bedded in the slope, so that no underside shows.
    out.push({x, y, z: z - .6 * r * g, r, h: hash(i, j, 77), coast, slab, tor});
    // Smaller ones lean against a large one.
    if (r > 1.5 && !slab) for (let k = 0; k < 3; k++) { const a = 6.28 * hash(i, j, 50 + k), u = x + r * 1.1 * Math.cos(a), v = y + r * 1.1 * Math.sin(a); if (!onRoad(u, v, 1.5) && !cleared(u, v) && steep(u, v) < .55) out.push({x: u, y: v, z: ground(u, v) - .2 * r * g, r: r * (.3 + .3 * hash(i, j, 60 + k)), h: hash(i, j, 70 + k), coast}); }
  }
  // Largest first, so that the small ones go without when there are too many.
  return out.sort((a, b) => b.r - a.r);
}
const O = new THREE.Object3D(), C = new THREE.Color(), HILL = [0xf2e4d6, 0xdcd2c8, 0xffecd8, 0xc8c0b8], WHITE = new THREE.Color(0xffffff), RUST = new THREE.Color(0xf2a35c);
// Round the bay of Agriolivado the outcrops are grey-ochre, not rust.
const BUFF = new THREE.Color(0xe8c48a), rust = t => Math.hypot(t.x + 650, t.y - 2260) < 620 ? BUFF : RUST;
function place(m, i, t) {
  O.position.copy(V(t.x, t.y, t.z + .02 * t.r)); O.rotation.set(.5 * hash(i, 3) - .25, t.h * 40, .5 * hash(i, 4) - .25); O.scale.set(t.r * (1 + .7 * hash(i, 5)), t.r * (.8 + .6 * hash(i, 6)), t.r); 
  // Ledges all dip the same way.
  if (t.slab) { O.rotation.set(.3, .5 + .9 * (t.h - .5), .16); O.scale.set(t.r * (1.2 + hash(i, 5)), t.r * (.6 + .7 * hash(i, 6)), t.r * (.8 + .5 * hash(i, 8))); }
  O.updateMatrix(); m.setMatrixAt(i, O.matrix);
  m.setColorAt(i, (t.coast ? C.set(shoreRock(t.x, t.y)).lerp(WHITE, t.slab ? .12 : .5).multiplyScalar(t.slab ? 1.7 : 2.3) : C.set(HILL[Math.floor(t.h * 3.99)]).multiplyScalar(lightness(t.x, t.y)).lerp(rust(t), .95 * (t.tor || 0))).multiplyScalar((t.coast ? .85 : .66) + .3 * hash(i, 7)));
}
// Lets the copies of a mesh grow out of the ground over the last quarter of the distance `seen` (m) at which each one shows; those without `seen` stay whole.
function growing(m) {
  if (m.userData.grows) return m; m.userData.grows = true; const compile = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    compile(s, r); s.uniforms.uRockEye = eye;
    s.vertexShader = 'attribute float seen; uniform vec3 uRockEye;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
    if (seen > 0.0) transformed *= clamp((seen - distance(uRockEye, (modelMatrix * instanceMatrix[3]).xyz)) / (0.25 * seen), 0.0, 1.0);
  #endif`);
  };
  m.customProgramCacheKey = () => key + ' grows'; return m;
}
export const stone = () => fading(growing(matter('boulder', {world: true, relief: 1.4})));
// Shadows come, go and grow with the stone that casts them.
let shade; const shadow = () => shade ||= fading(growing(new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking})));
// Distance (m) at which a rock begins to show: by its size, within the chunks that are laid.
const SEEN = .004, reach = t => Math.min(1300, t.r * (t.tor > .3 ? 2 : 1) / SEEN);
// The rocks of a chunk with their matrices and colours; the large ones stop the walker.
export function rocksReady(c) {
  const list = rocksOf(c), m = new THREE.InstancedMesh(new THREE.BufferGeometry(), undefined, list.length); list.forEach((t, i) => place(m, i, t));
  if (!c.stony) for (const t of list) if (t.r > 1.7) addSolid(Array.from({length: 7}, (_, k) => [t.x + .8 * t.r * Math.cos(k * .8976), t.y + .8 * t.r * Math.sin(k * .8976)]), t.z + 1.1 * t.r); c.stony = true;
  c.rocks = {list, at: m.instanceMatrix.array, tint: m.instanceColor?.array, seen: Float32Array.from(list, reach)}; m.dispose();
}

// Walls at the whole levels of the terraces: a ribbon with an uneven top, along the contours, for a whole chunk; `far` gives one sloping face for each stretch.
const TALL = 1.15, THICK = .55;
// Bands (m from the eye) over which near walls give way to far ones, and far ones to nothing.
const LOW = [212, 238], GONE = [1200, 1500];
export const walled = (x, y) => { if (terraced(x, y) < .12 || shore(x, y) < 18) return false; const g = steep(x, y); return g > .13 && g < .5; };
// What the walls are written into, one chunk after the other: corners, normals, indices, levels of the ground; the two ends of a stretch.
const pos = new Store(), nor = new Store(), idx = new Store(Uint32Array), cutX = new Float64Array(4), cutY = new Float64Array(4); let L = new Float32Array(0);
// Four corners turned towards the normal N.
function face(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, Nx, Ny, Nz) {
  const at = pos.length / 3, u0 = bx - ax, u1 = by - ay, u2 = bz - az, v0 = dx - ax, v1 = dy - ay, v2 = dz - az, up = (u1 * v2 - u2 * v1) * Nx + (u2 * v0 - u0 * v2) * Ny + (u0 * v1 - u1 * v0) * Nz > 0;
  pos.push3(ax, az, -ay); pos.push3(bx, bz, -by); pos.push3(cx, cz, -cy); pos.push3(dx, dz, -dy); for (let k = 0; k < 4; k++) nor.push3(Nx, Nz, -Ny);
  if (up) { idx.push3(at, at + 1, at + 2); idx.push3(at, at + 2, at + 3); } else { idx.push3(at, at + 2, at + 1); idx.push3(at, at + 3, at + 2); }
}
// A crossing of the level `top` with an edge from height p to q; how many there are then.
function crossing(n, p, q, top, x, y, u, v, X, Y, S) { if (p < top === q < top) return n; const t = (top - p) / (q - p); cutX[n] = X + (x + u * t) * S; cutY[n] = Y + (y + v * t) * S; return n + 1; }
// One end of a piece of wall: x and y of its outer and inner side, foot, top.
const post = (to, x, y, nx, ny, h) => {
  const base = Math.min(ground(x + nx * THICK, y + ny * THICK), ground(x, y)), z = ground(x - nx * THICK / 2, y - ny * THICK / 2) - .1;
  to[0] = x + nx * THICK / 2; to[1] = y + ny * THICK / 2; to[2] = x - nx * THICK / 2; to[3] = y - ny * THICK / 2; to[4] = base - .3; to[5] = Math.max(z + .25, base + h);
};
const high = (x, y) => TALL * (.72 + .4 * hash(Math.round(x), Math.round(y), 5));
let from = new Float64Array(6), upto = new Float64Array(6);
export function wallsMesh(c, far = false) {
  const S = world.step, n = world.chunk / S, X0 = c.cx * world.chunk, Y0 = c.cy * world.chunk, W = n + 1; if (L.length !== W * W) L = new Float32Array(W * W); pos.length = nor.length = idx.length = 0;
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) L[j * W + i] = level(X0 + i * S, Y0 + j * S, ground(X0 + i * S, Y0 + j * S));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = L[j * W + i], b = L[j * W + i + 1], d = L[j * W + W + i], e = L[j * W + W + i + 1], top = Math.floor(Math.max(a, b, d, e)); if (Math.min(a, b, d, e) >= top) continue;
    const X = X0 + i * S, Y = Y0 + j * S; if (crossing(crossing(crossing(crossing(0, a, b, top, 0, 0, 1, 0, X, Y, S), d, e, top, 0, 1, 1, 0, X, Y, S), a, d, top, 0, 0, 0, 1, X, Y, S), b, e, top, 1, 0, 0, 1, X, Y, S) !== 2) continue;
    const x0 = cutX[0], y0 = cutY[0], x1 = cutX[1], y1 = cutY[1], mx = (x0 + x1) / 2, my = (y0 + y1) / 2, l = Math.hypot(x1 - x0, y1 - y0);
    // Gaps where a wall has fallen, some tens of metres apart.
    if (l < .2 || !walled(mx, my) || Math.sin(mx * .17 + 2 * Math.sin(my * .05)) * Math.sin(my * .15) > .62) continue; const z = ground(mx, my); if (z < 2 || onRoad(mx, my, 1.5) || onRoad(x0, y0, 1) || onRoad(x1, y1, 1) || blocked(mx, my, z, 1.2) || town(mx, my) > .4 || cleared(mx, my)) continue;
    let nx = -(y1 - y0) / l, ny = (x1 - x0) / l; if (ground(mx + nx, my + ny) > ground(mx - nx, my - ny)) { nx = -nx; ny = -ny; }
    // Pieces about two metres long, foot in the ground on both sides; one ends where the next begins.
    const m = far ? 1 : Math.max(1, Math.round(l / 2)); post(from, x0, y0, nx, ny, TALL * .9);
    for (let k = 1; k <= m; k++) {
      const t = k / m, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; post(upto, x, y, nx, ny, k === m ? TALL * .9 : high(x, y)); const {0: po, 1: pp, 2: pi, 3: pq, 4: pb, 5: pt} = from, {0: qo, 1: qp, 2: qi, 3: qq, 4: qb, 5: qt} = upto; [from, upto] = [upto, from];
      if (far) { face(po, pp, pb, qo, qp, qb, qi, qq, qt, pi, pq, pt, nx * .9, ny * .9, .44); continue; }
      face(po, pp, pb, qo, qp, qb, qo, qp, qt, po, pp, pt, nx, ny, 0); face(pi, pq, pb, qi, qq, qb, qi, qq, qt, pi, pq, pt, -nx, -ny, 0); face(po, pp, pt, qo, qp, qt, qi, qq, qt, pi, pq, pt, 0, 0, 1);
    }
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry(), wide = pos.length / 3 > 65535; g.setAttribute('position', new THREE.BufferAttribute(pos.take(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor.take(), 3)); g.setIndex(new THREE.BufferAttribute(idx.take(wide ? Uint32Array : Uint16Array), 1));
  const w = new THREE.Mesh(g, fading(matter('fieldstone', {world: true, tint: 0xe6dccb, relief: 1.6}))); w.customDepthMaterial = shadow(); w.castShadow = w.receiveShadow = true; w.name = 'walls'; return far ? band(w, LOW, GONE) : band(w, [0, 0], LOW);
}

// Rocks around the eye, for all chunks together, in four shapes: fine ones with their shadow give way to coarse ones of the same outline over the band FINE.
let near, far, ledges, last = null; const FINE = [40, 52], MOST = 700, FAR = 2500, SPARE = 7, STRIDE = 6;
const crowd = (g, n) => { const m = new THREE.InstancedMesh(g, stone(), n); m.setColorAt(0, C.set(1, 1, 1)); g.setAttribute('seen', new THREE.InstancedBufferAttribute(new Float32Array(n), 1)); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.customDepthMaterial = shadow(); m.name = 'rocks'; return m; };
// Whether a rock at distance d, showing from `seen` on, is laid fine and coarse: both within the band and, for a walker who goes on before the next laying, SPARE beyond it.
export const stages = (d, seen) => d > seen + SPARE ? [false, false] : [d < FINE[1] + SPARE, d > FINE[0] - SPARE];
// Whether the near and the far walls of a chunk can show: least and greatest distance (m) to its points.
export const wallStages = (least, most) => [least < LOW[1] + SPARE, most > LOW[0] - SPARE && least < GONE[1] + SPARE];
export function dressRocks(scene, chunks, x, y) {
  if (!near) {
    near = [3, 8, 14, 21].map(seed => band(crowd(block(seed, 6), MOST), [0, 0], FINE)); far = [3, 8, 14, 21].map(seed => { const m = band(crowd(block(seed, 1, 0), FAR), FINE); m.geometry.computeVertexNormals(); return m; });
    ledges = [5, 12].map(seed => crowd(ledge(seed), 700)); for (const m of [...near, ...ledges]) m.castShadow = true; scene.add(...far, ...near, ...ledges);
  }
  const ready = [...chunks.values()].filter(c => c.near && c.rocks), half = world.chunk / 2, all = [...far, ...near, ...ledges];
  for (const c of chunks.values()) if (c.walls) { const a = Math.abs(x - c.x), b = Math.abs(y - c.y), [low, high] = wallStages(Math.hypot(Math.max(0, a - half), Math.max(0, b - half)), Math.hypot(a + half, b + half)); c.walls.visible = low; if (c.wallsFar) c.wallsFar.visible = high; }
  if (last && last[2] === ready.length && Math.hypot(x - last[0], y - last[1]) < STRIDE) return; last = [x, y, ready.length]; const bare = all.every(m => !m.count); for (const m of all) m.count = 0;
  for (const {rocks: {list, at, tint, seen}} of ready) for (let i = 0; i < list.length; i++) {
    const t = list[i], [fine, coarse] = stages(Math.hypot(t.x - x, t.y - y), seen[i]), k = Math.floor(t.h * 97);
    for (const m of t.slab ? [(fine || coarse) && ledges[k % 2]] : [fine && near[k % 4], coarse && far[k % 4]]) {
      if (!m || m.count >= m.instanceMatrix.count) continue;
      m.instanceMatrix.array.set(at.subarray(16 * i, 16 * i + 16), 16 * m.count); m.geometry.attributes.seen.array[m.count] = seen[i]; m.instanceColor.array.set(tint.subarray(3 * i, 3 * i + 3), 3 * m.count++);
    }
  }
  for (const m of all) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.geometry.attributes.seen.needsUpdate = true;
  // The first rocks after a leap come in over a moment, all versions together.
  if (bare) for (const m of all) if (m.count) arrive(m);
}
// Stones of a chunk, laid in turns so that no frame waits for all of them; settles once the rocks lie, for plants to grow around them.
export async function layStones(c, group) {
  const later = f => new Promise(done => setTimeout(() => { if (c.near && c.parts === group) f(); done(); }));
  await later(() => { rocksReady(c); last = null; }); later(() => { c.walls = wallsMesh(c); if (c.walls) group.add(c.walls); }); later(() => { c.wallsFar = wallsMesh(c, true); if (c.wallsFar) { c.wallsFar.castShadow = false; group.add(c.wallsFar); } });
}
