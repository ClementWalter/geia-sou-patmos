// Where plants grow: trees seen on the aerial photo, phrygana and dry grass over the hills; and the stones and terrace walls among them.
import * as THREE from 'three';
import {world, V, ground, shore, hash, ramp, onRoad, blocked, town, beach, steep, terraced, level, addSolid, inPoly, eye} from './world.js';
import {MILLS} from './places/mills.js';
import {placeTop, cleared} from './places/index.js';
import {matter} from './materials.js';
import {PLANTED, WOODS, OPEN} from './planted.js';
import {models, loadModels, isReady, drawFlat, flats, crowd, FROM} from './foliage.js';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
const place = (m, i, x, y, z, a, sx, sy, sz) => { Q.setFromAxisAngle(UP, a); m.setMatrixAt(i, M4.compose(P.set(x, z, -y), Q, S.set(sx, sy, sz))); };
const loading = loadModels();
// Where no plant may stand: roads, lanes, quays, decks, houses, the grounds of a place.
export const barred = (x, y, z, pad = .5) => onRoad(x, y, pad) || placeTop(x, y) !== null || cleared(x, y) || blocked(x, y, z, pad);

// Is a house within some hundred metres? Trees stand there; farther out the dark dots of the photo are scrub.
let farms;
function tame(x, y) {
  if (!farms) { farms = new Set(); for (const b of world.houses) { const i = Math.floor(b.x / 55), j = Math.floor(b.y / 55); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) farms.add((i + u) * 4096 + j + v); } }
  return farms.has(Math.floor(x / 55) * 4096 + Math.floor(y / 55));
}
// Around Chora and the Cave: olives and carobs, pines and eucalyptus above; around Skala gardens and some pines: [x, y, radius].
const GROVE = [-1450, -1230, 480];
export function kindOf(x, y, z) {
  const h = hash(Math.round(x * 3), Math.round(y * 3)), s = shore(x, y), grove = Math.hypot(GROVE[0] - x, GROVE[1] - y) < GROVE[2], built = town(x, y);
  if (BARE.some(([a, b, r]) => Math.hypot(a - x, b - y) < r)) return h < .3 ? 'mastic' : h < .75 ? 'spurge' : 'thyme'; if (!grove && !tame(x, y)) return h < .03 ? 'carob' : 'mastic';
  if (s < 75 && z < 7) return h < .05 && built > .2 ? 'palm' : h < .85 ? 'tamarisk' : 'olive';
  if (built > .3) return h < .05 && z < 25 ? 'palm' : h < .13 ? 'cypress' : h < .28 ? 'fig' : h < .36 ? 'eucalyptus' : h < .5 ? 'pine' : h < .58 ? 'oleander' : 'olive';
  if (grove) return z > 95 ? (h < .2 ? 'pine' : h < .34 ? 'fig' : h < .7 ? 'carob' : 'olive') : h < .1 ? 'pine' : h < .17 ? 'fig' : h < .58 ? 'carob' : 'olive';
  return h < .04 ? 'cypress' : h < .1 ? 'fig' : h < .22 ? 'pine' : h < .25 ? 'eucalyptus' : h < .48 ? 'carob' : 'olive';
}
// Summits and slopes without a tree: [x, y, radius].
const BARE = [[-2000, -2565, 160], [-1370, -4930, 170]];
// Shades of a species: a dusty or a fresh year, darker or lighter from one plant to the next.
const TONE = {olive: [2.8, 2.75, 2.3], carob: [3.6, 3.2, 2.3], mastic: [3.4, 2.8, 1.9], tamarisk: [3.1, 3, 2], tamariskTall: [3.1, 3, 2], tamariskRound: [3.3, 3.3, 1.8], pine: [2, 2, 1.6], pineYoung: [2.1, 2.1, 1.6], cypress: [1.9, 1.85, 1.5], eucalyptus: [2.1, 2, 1.7], fig: [1, .95, .8], spurge: [2.2, 2.2, 1.55], twigs: [2.1, 2, 1.9], thyme: [2, 1.8, 1.4], grass: [1.1, 1.05, .9], oats: [1.25, 1.15, .95]};
const shade = (kind, h, q) => { const [r, g, b] = TONE[kind] || [1, 1, 1], l = .8 + .4 * h; return new THREE.Color(r * l * (.92 + .2 * q), g * l, b * l * (1.05 - .2 * q)); };
/* A plant of a species whose crown is `r` metres in radius. */
export function plant(kind, x, y, z, r, seed = 0) {
  // A cypress stays slim: a broad one would tower over the houses.
  if (kind === 'cypress') r = Math.min(r, 1.1);
  const i = Math.round(x * 7), j = Math.round(y * 7), h = hash(i, j, seed + 1), q = hash(i, j, seed + 2), list = models[kind], model = list[Math.floor(h * 7919) % list.length], wide = r / model.radius;
  return {x, y, z: z - .06, r, kind, model, turn: 6.2832 * hash(i, j, seed + 3), wide, tall: wide * (kind === 'cypress' ? .6 + .65 * hash(i, j, seed + 4) : .85 + .3 * hash(i, j, seed + 4)), tint: shade(kind, h, q)};
}
// Usual breadth of a crown (m) where the photo gives only a dark spot.
const SPAN = {pine: [1.9, 3.4], cypress: [.7, 1.1], palm: [1.9, 2.5], eucalyptus: [2.6, 4.2], olive: [1.8, 3], carob: [2.1, 3.5], fig: [1.2, 2.1], tamarisk: [1.6, 3.4], oleander: [.8, 1.4], mastic: [.45, 1.05], spurge: [.5, .95], thyme: [.45, .85]};
const blooms = [], tufts = [];
// Bougainvillea on the walls and geraniums in their pots: [x, y, z, radius, tone].
export function buildFlowers(list) { blooms.push(...list); return new THREE.Group(); }
// Tufts standing in the cracks of a rock: [x, y, z, radius, kind], thyme by default.
export function buildTufts(list) { tufts.push(...list); return new THREE.Group(); }

// Trees and shrubs of a chunk, `c.trees`, with their flat views for the distance, and its boulders.
export async function plantChunk(c, group) {
  const X0 = c.cx * world.chunk, Y0 = c.cy * world.chunk, mine = (x, y) => x >= X0 && x < X0 + world.chunk && y >= Y0 && y < Y0 + world.chunk; group.add(crags(c, X0, Y0));
  const [list] = await Promise.all([fetch(`world/chunks/${c.cx}_${c.cy}.json`).then(r => r.json()), loading]); if (!c.near) return;
  const taken = new Set(), out = [], key = (x, y, s) => Math.floor(x / s) * 8192 + Math.floor(y / s) + (s > 4 ? .5 : 0);
  const hold = (x, y, r) => { for (let a = -r; a <= r; a += 1.7) for (let b = -r; b <= r; b += 1.7) if (a * a + b * b <= r * r) taken.add(key(x + a, y + b, 3.4)); };
  for (const [x, y, r, kind] of [...PLANTED, ...(world.planted || []).map(p => [p[0], p[1], p[2], p[6]])]) if (mine(x, y)) { const z = ground(x, y); if (z < .3 || blocked(x, y, z, .4) || onRoad(x, y, .3)) continue; out.push(plant(kind || 'tamarisk', x, y, z, r)); hold(x, y, r * .9); }
  for (const [pts, kinds, gap, lo, hi] of WOODS) {
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    for (let i = Math.floor(Math.min(...xs) / gap); i * gap < Math.max(...xs); i++) for (let j = Math.floor(Math.min(...ys) / gap); j * gap < Math.max(...ys); j++) { const x = (i + hash(i, j, 61)) * gap, y = (j + hash(i, j, 62)) * gap; if (!mine(x, y) || !inPoly(x, y, pts) || OPEN.some(o => inPoly(x, y, o))) continue; const z = ground(x, y); if (z < 1.5 || shore(x, y) < 12 || barred(x, y, z, 1)) continue; out.push(plant(kinds[Math.floor(hash(i, j, 64) * kinds.length)], x, y, z, lo + (hi - lo) * hash(i, j, 63))); hold(x, y, Math.min(2.4, gap * .6)); }
  }
  for (const [u, v, r] of list) {
    const x = X0 + u, y = Y0 + v, k = key(x, y, 3.4); if (taken.has(k) || OPEN.some(o => inPoly(x, y, o))) continue; taken.add(k); const z = ground(x, y); if (z < .8 || shore(x, y) < 6 || MILLS.some(([a, b]) => Math.hypot(x - a, y - b) < 22) || barred(x, y, z, .9) || Math.hypot(x, y + 2890) < 26) continue;
    const kind = kindOf(x, y, z), g = key(x, y, 4.4); if (kind !== 'mastic') { if (taken.has(g)) continue; taken.add(g); } const h = hash(Math.round(x * 5), Math.round(y * 5)), [lo, hi] = SPAN[kind]; out.push(plant(kind, x, y, z, Math.max(lo, Math.min(hi, r * (.75 + .45 * h)))));
  }
  for (const [x, y, z, r, k] of blooms) if (mine(x, y)) out.push(plant('bougainvillea', x, y, z - r * .6, r * 1.05, Math.round(k * 99)));
  for (const [x, y, z, r, kind = 'thyme'] of tufts) if (mine(x, y)) out.push(Object.assign(plant(kind, x, y, z - .1, r), {ledge: true}));
  if (!out.length) return; for (const t of out) if (COVER.includes(t.kind)) t.from = LOW; c.trees = out; c.lumps = flats(out); group.add(c.lumps); moved = at = null;
}
const boulder = (() => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const r = .86 + .2 * Math.sin(v.x * 3.1 + 1) * Math.sin(v.y * 3.7 + 2) + .16 * Math.sin(v.z * 4.9 + v.x * 3); p.setXYZ(i, Math.max(-.72, Math.min(.8, v.x * r)), Math.min(.66, v.y * r), Math.max(-.7, Math.min(.74, v.z * r))); } g.computeVertexNormals(); return g; })(), rockMat = matter('boulder', {world: true});

// Boulders along the rocky shores and in outcrops on the hills; the large ones stop the walker.
function crags(c, X0, Y0) {
  const out = [], n = Math.floor(world.chunk / 9);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const h = hash(X0 / 9 + i, Y0 / 9 + j, 31), x = X0 + (i + hash(i, j, X0 + 32)) * 9, y = Y0 + (j + hash(i, j, Y0 + 33)) * 9, s = shore(x, y); if (s < -4) continue;
    const coast = s < 9, crop = Math.sin(x * .031 + 2 * Math.sin(y * .017)) * Math.sin(y * .027 + 1.7 * Math.sin(x * .013)); if (h > (coast ? .6 : .55 * ramp(.35, .8, crop) + .02)) continue;
    const g = steep(x, y); if (coast ? beach(x, y)[0] > 3 : g < .16 || tame(x, y)) continue; const z = ground(x, y), q = hash(i, j, X0 + 34), r = (coast ? .7 + 2.3 * q * q : .5 + 2.2 * q * q * q); if (onRoad(x, y, r + 1) || placeTop(x, y) !== null || town(x, y) > .1 || blocked(x, y, z, r + 1)) continue;
    out.push([x, y, z, r, q, coast]);
    if (r > 2.2 && g < .3 && !c.solid) addSolid(Array.from({length: 7}, (_, k) => [x + .75 * r * Math.cos(k * .8976), y + .75 * r * Math.sin(k * .8976)]), z + .7 * r);
  }
  c.solid = true; const m = new THREE.InstancedMesh(boulder, rockMat, out.length);
  out.forEach(([x, y, z, r, q, coast], k) => { place(m, k, x, y, z + .08 * r, q * 40, r * 1.25, r * (.75 + .5 * hash(k, 3)), r); m.setColorAt(k, C.set(coast ? (q < .5 ? 0xe0c59a : 0xcbbfb0) : q < .4 ? 0xdcc3ac : 0xc9bbaa).multiplyScalar(.85 + .35 * hash(k, 4))); });
  m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); c.crags = m; return m;
}
// Models stand within these distances of the eye (m): full near, lighter up to where the flat views begin.
const FULL = 22, most = {near: 90, far: 520}, MANY = 2400; let crowds, moved = null;
export const nearTrees = [];
const stands = (scene, k) => { const list = models[k]; return list.map(m => ({near: crowd(m.near, most.near, true), far: crowd(m.far, COVER.includes(k) ? MANY : most.far, true)})).map(o => { scene.add(o.near, o.far); return o; }); };
const share = (kinds, list, full, edge = Infinity) => {
  const by = new Map(); for (const k of kinds) for (const m of models[k]) by.set(m, [[], []]); for (const t of list) { const e = by.get(t.model); if (!e) continue; if (t.d < full && e[0].length < most.near) e[0].push(t); else if (t.d < edge) e[1].push(t); }
  for (const k of kinds) models[k].forEach((m, i) => { const [near, far] = by.get(m); crowds[k][i].near.fill(near); crowds[k][i].far.fill(far); });
};
const COVER = ['spurge', 'twigs', 'thyme', 'grass', 'oats'];
/* Sets the models around the eye; the flat views stand everywhere else. */
export function dressTrees(scene, chunks, x, y) {
  if (!isReady()) return; if (globalThis.game && !drawFlat(globalThis.game.renderer)) return;
  if (!crowds) { crowds = {}; for (const k in models) crowds[k] = stands(scene, k); }
  const ex = eye.value.x, ey = -eye.value.z; for (const c of chunks.values()) if (c.crags) c.crags.visible = Math.hypot(Math.max(0, Math.abs(x - c.x) - world.chunk / 2), Math.max(0, Math.abs(y - c.y) - world.chunk / 2)) < 160;
  if (moved && Math.hypot(ex - moved[0], ey - moved[1]) < 5) return; moved = [ex, ey]; nearTrees.length = 0; const s = world.chunk / 2;
  for (const c of chunks.values()) if (c.trees && Math.hypot(Math.max(0, Math.abs(ex - c.x) - s), Math.max(0, Math.abs(ey - c.y) - s)) < FROM.value) for (const t of c.trees) { t.d = Math.hypot(t.x - ex, t.y - ey, t.z - eye.value.y); if (t.d < FROM.value + 6) nearTrees.push(t); }
  nearTrees.sort((a, b) => a.d - b.d); share(Object.keys(models).filter(k => !COVER.includes(k) && models[k]), nearTrees.filter(t => !COVER.includes(t.kind)), FULL);
}

// --- Phrygana ----------------------------------------------------------------
// The hills wear low cushions in clumps, golden spurge, grey burnet, thyme, with dry grass and stones between them. Squares of SIDE metres are filled as the eye comes near.
const SIDE = 96, STEP = 1.45, NEAR = 46, SIGHT = 430, LOW = .5; let cover, at = null, filling = false;
function* fillSquare(I, J) {
  const out = [], rocks = [], n = Math.floor(SIDE / STEP);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = I * n + i, b = J * n + j, X = I * SIDE + (i + hash(a, b, 1)) * SIDE / n, Y = J * SIDE + (j + hash(a, b, 2)) * SIDE / n, s = shore(X, Y); if (s < 6) continue;
      const h = hash(a, b, 3), clump = .5 + .25 * Math.sin(X * .21 + 1.7 * Math.sin(Y * .13)) + .25 * Math.sin(Y * .19 + 1.3 * Math.sin(X * .11)); if (h > .74 + .45 * clump) continue;
      const z = ground(X, Y); if (z < 1.2) continue; const [wide] = beach(X, Y); if (s < 95 && (s < Math.max(12, wide * .5 + 3) && wide > 2 || Math.hypot(X + 1470, Y + 4965) < 130 && steep(X, Y) < .14)) continue;
      const built = town(X, Y); if (built > .25 + .6 * h || barred(X, Y, z, .7)) continue;
      const farm = tame(X, Y), k = hash(a, b, 4) * (farm ? 1.9 : 1) + .25 * built, q = hash(a, b, 6), t = (hash(a, b, 8) * .65 + .35 * (.5 + .5 * Math.sin(X * .09 + 2 * Math.sin(Y * .07)))) % 1;
      if (k < .58 + .32 * clump) out.push(low(t < .5 ? 'spurge' : t < .7 ? 'twigs' : 'thyme', X, Y, z, .4 + .7 * q * (.35 + .65 * clump)));
      else if (k > .6) out.push(low(q < .7 ? 'grass' : 'oats', X, Y, z, .22 + .3 * q));
      else rocks.push([X, Y, z, .08 + .42 * q * q * q, h]);
    }
    yield;
  }
  // In random order, so that a part of the list is a thinner cover.
  for (let i = out.length - 1; i > 0; i--) { const k = Math.floor(hash(i, I, J) * (i + 1)); [out[i], out[k]] = [out[k], out[i]]; } return {out, rocks};
}
const low = (kind, x, y, z, r) => Object.assign(plant(kind, x, y, z, r), {from: LOW});
async function fillCover(scene, x, y) {
  if (filling) return; filling = true; const R = Math.ceil(SIGHT / SIDE), I = Math.floor(x / SIDE), J = Math.floor(y / SIDE), todo = [];
  for (let i = I - R; i <= I + R; i++) for (let j = J - R; j <= J + R; j++) { const d = Math.hypot((i + .5) * SIDE - x, (j + .5) * SIDE - y); if (d < SIGHT && !cover.has(i + '_' + j)) todo.push([d, i, j]); }
  todo.sort((a, b) => a[0] - b[0]); let t = performance.now();
  for (const [d, i, j] of todo) {
    if (Math.hypot(eye.value.x - x, -eye.value.z - y) > SIDE) break; const g = fillSquare(i, j); let s; while (!(s = g.next()).done) if (performance.now() - t > 4) { await new Promise(r => setTimeout(r)); t = performance.now(); }
    const e = {i, j, ...s.value}; if (e.out.length) { e.mesh = flats(e.out); scene.add(e.mesh); } cover.set(i + '_' + j, e); if (d < 2 * SIDE) at = null;
  }
  filling = false;
}
const EDGE = 2.4; let stones;
export function dressGround(scene, x, y) {
  if (!isReady() || !crowds) return; cover ||= new Map(); const ex = eye.value.x, ey = -eye.value.z;
  stones ||= {rocks: new THREE.InstancedMesh(boulder, rockMat, 1500), walls: new THREE.InstancedMesh(wallPiece(), matter('fieldstone', {world: true, vertexColors: true}), 700)}; const o = stones;
  if (!o.rocks.parent) for (const m of [o.rocks, o.walls]) { m.setColorAt(0, C.set(1, 1, 1)); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; scene.add(m); }
  fillCover(scene, ex, ey); if (at && Math.hypot(ex - at[0], ey - at[1]) < 5) return; at = [ex, ey]; const around = [], loose = [];
  for (const [k, e] of cover) {
    const d = Math.hypot(Math.max(0, Math.abs((e.i + .5) * SIDE - ex) - SIDE / 2), Math.max(0, Math.abs((e.j + .5) * SIDE - ey) - SIDE / 2)); if (d > SIGHT + 2 * SIDE) { if (e.mesh) { scene.remove(e.mesh); e.mesh.geometry.dispose(); e.mesh.dispose(); } cover.delete(k); continue; }
    if (e.mesh) e.mesh.count = Math.ceil(e.out.length * Math.min(1, 130 / Math.max(1, d)) * ramp(SIGHT + 20, SIGHT - 60, d)); if (d > NEAR + 6) continue; for (const t of e.out) { t.d = Math.hypot(t.x - ex, t.y - ey, t.z - eye.value.y); if (t.d < NEAR + 2) around.push(t); } for (const r of e.rocks) if (Math.hypot(r[0] - ex, r[1] - ey) < 48) loose.push(r);
  }
  for (const t of nearTrees) if (COVER.includes(t.kind) && t.d < NEAR + 2) around.push(t);
  around.sort((a, b) => a.d - b.d); share(COVER, around, 15);
  o.rocks.count = Math.min(1500, loose.length); for (let i = 0; i < o.rocks.count; i++) { const [X, Y, z, r, h] = loose[i]; place(o.rocks, i, X, Y, z + .02, h * 40, r * 1.4, r, r); o.rocks.setColorAt(i, C.setHSL(.07, .16, .72 + .2 * h)); }
  x = ex; y = ey; let n = 0;
  // Marching squares over the terrace level: one piece of wall in each square that a whole level crosses.
  const E = Math.ceil(NEAR / EDGE), wi = Math.round(x / EDGE), wj = Math.round(y / EDGE), W = 2 * E + 2, L = lvl ||= new Float32Array(W * W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const X = (wi - E + i) * EDGE, Y = (wj - E + j) * EDGE; L[j * W + i] = level(X, Y, ground(X, Y)); }
  for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) {
    const a = L[j * W + i], b = L[j * W + i + 1], c = L[j * W + W + i], e = L[j * W + W + i + 1], k = Math.floor(Math.max(a, b, c, e)); if (Math.min(a, b, c, e) >= k || n >= 700) continue;
    const X = (wi - E + i) * EDGE, Y = (wj - E + j) * EDGE, cut = []; for (const [p, q, x0, y0, u, v] of [[a, b, 0, 0, 1, 0], [c, e, 0, 1, 1, 0], [a, c, 0, 0, 0, 1], [b, e, 1, 0, 0, 1]]) if (p < k !== q < k) { const t = (k - p) / (q - p); cut.push([X + (x0 + u * t) * EDGE, Y + (y0 + v * t) * EDGE]); } if (cut.length !== 2) continue;
    const [[x0, y0], [x1, y1]] = cut, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, l = Math.hypot(x1 - x0, y1 - y0); if (l < .25 || !walled(mx, my) || hash(wi - E + i, wj - E + j, 41) < .16) continue; const z = ground(mx, my); if (z < 2 || onRoad(mx, my, 1.2) || blocked(mx, my, z, 1) || town(mx, my) > .5) continue;
    place(o.walls, n, mx, my, z - .12, Math.atan2(y1 - y0, x1 - x0) + (hash(i, j, 3) < .5 ? Math.PI : 0), l * 1.06, .8 + .4 * hash(wi - E + i, wj - E + j, 42), 1); o.walls.setColorAt(n++, C.setHSL(.075, .2, .78 + .16 * hash(i, j, 43)));
  }
  o.walls.count = n; for (const m of [o.rocks, o.walls]) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
}
let lvl;
// Does an old terrace wall still stand here?
export const walled = (x, y) => { if (terraced(x, y) < .12 || shore(x, y) < 18) return false; const g = steep(x, y); return g > .13 && g < .5; };

// One metre of dry-stone wall along x: uneven courses of rough stones.
function wallPiece() {
  const p = [], c = [], b = new THREE.Vector3(); let s = 0;
  for (let r = 0; r < 4; r++) for (let x = -.52; x < .5;) {
    const w = .15 + .17 * hash(s, 1), q = new THREE.IcosahedronGeometry(1, 0).rotateX(6 * hash(s, 4)).rotateZ(6 * hash(s, 5)).attributes.position, v = .6 + .55 * hash(s, 3); if (r < 3 || hash(s, 8) < .5) for (let k = 0; k < q.count; k++) { b.fromBufferAttribute(q, k).clampScalar(-.72, .72); p.push(b.x * w * .76 + x + w / 2, b.y * .14 + .1 + r * .17 + .05 * (hash(s, 6) - .5), b.z * (.24 + .08 * hash(s, 2)) + .1 * (hash(s, 7) - .5)); c.push(v, v * .97, v * .93); } x += w; s++;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
