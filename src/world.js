// The island: relief, shore, photo chunks, roads. Local metres, x east, y north, z up.
import * as THREE from 'three';

export const V = (x, y, z) => new THREE.Vector3(x, z, -y);
export const lin = hex => new THREE.Color(hex);
export const ramp = (a, b, t) => { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
export const hash = (i, j, k = 0) => { let h = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(k | 0, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// Level of the sea, and range (m) within which a chunk shows its own photo.
export const WATER = .12, NEAR = 1500;
export const daylight = {value: 1}, eye = {value: new THREE.Vector3()}, clock = {value: 0};

export const world = {};
export async function loadWorld() {
  const get = async f => { const r = await fetch('world/' + f); if (!r.ok) throw Error(f + ' ' + r.status); return r; };
  const [doc, bin, around] = await Promise.all([get('world.json').then(r => r.json()), get('island.bin').then(r => r.arrayBuffer()), get('around.bin').then(r => r.arrayBuffer())]);
  const n = doc.nx * doc.ny;
  Object.assign(world, doc, {h: new Int16Array(bin, 0, n), shore: new Int8Array(bin, 2 * n, n), far: new Int16Array(around)});
  world.has = new Set(doc.chunks.map(c => c.join('_')));
  world.solids = new Map();
  doc.houses.forEach((b, i) => {
    b.pts = []; for (let k = 0; k < b.p.length; k += 2) b.pts.push([b.p[k], b.p[k + 1]]);
    b.x = b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length; b.y = b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length;
  });
  return world;
}
// Heights at the nodes, metres.
const node = (i, j) => world.h[Math.max(0, Math.min(world.ny - 1, j)) * world.nx + Math.max(0, Math.min(world.nx - 1, i))] / 10;
// Ground height at a point, on the very triangles the terrain draws.
export function ground(x, y) {
  const fx = (x - world.bounds[0]) / world.step, fy = (y - world.bounds[2]) / world.step, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
  const b = node(i + 1, j), c = node(i, j + 1);
  if (u + v <= 1) { const a = node(i, j); return a + (b - a) * u + (c - a) * v; }
  const d = node(i + 1, j + 1); return d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
// Signed distance to the shore (m), positive on land, capped at 127.
export function shore(x, y) {
  const fx = Math.max(0, Math.min(world.nx - 1.001, (x - world.bounds[0]) / world.step)), fy = Math.max(0, Math.min(world.ny - 1.001, (y - world.bounds[2]) / world.step));
  const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, k = j * world.nx + i, s = world.shore;
  return (s[k] * (1 - u) + s[k + 1] * u) * (1 - v) + (s[k + world.nx] * (1 - u) + s[k + world.nx + 1] * u) * v;
}
export function inPoly(x, y, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [d, e] = pts[j]; if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c; }
  return c;
}
export function segDist(x, y, a, b) {
  const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / l));
  return Math.hypot(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - y);
}
// How built-up a place is, 0 to 1: houses whose centre lies within 26 m.
let homes;
export function town(x, y) {
  if (!homes) { homes = new Map(); for (const b of world.houses) { const k = Math.floor(b.x / 26) + '_' + Math.floor(b.y / 26); if (!homes.has(k)) homes.set(k, []); homes.get(k).push(b); } }
  const i = Math.floor(x / 26), j = Math.floor(y / 26); let n = 0;
  for (let u = i - 1; u <= i + 1; u++) for (let v = j - 1; v <= j + 1; v++) for (const b of homes.get(u + '_' + v) || []) n += 1 - ramp(16, 26, Math.hypot(b.x - x, b.y - y));
  return ramp(1.2, 4, n);
}
// Solids the walker meets: {pts, z} polygons with their top, in 20 m cells.
export function addSolid(pts, z) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), s = {pts, z};
  for (let i = Math.floor((Math.min(...xs) - 1) / 20); i <= Math.floor((Math.max(...xs) + 1) / 20); i++) for (let j = Math.floor((Math.min(...ys) - 1) / 20); j <= Math.floor((Math.max(...ys) + 1) / 20); j++) {
    const k = i + '_' + j; if (!world.solids.has(k)) world.solids.set(k, []); world.solids.get(k).push(s);
  }
}
// Is a body of radius r at height z stopped here?
export function blocked(x, y, z, r = .3) {
  for (const s of world.solids.get(Math.floor(x / 20) + '_' + Math.floor(y / 20)) || []) {
    if (z >= s.z - .05) continue;
    if (inPoly(x, y, s.pts) || s.pts.some((p, i) => segDist(x, y, p, s.pts[(i + 1) % s.pts.length]) < r)) return true;
  }
  return false;
}

export const NOISE = `
float hh(vec2 p) { vec3 r = fract(vec3(p.xyx) * 0.1031); r += dot(r, r.yzx + 33.33); return fract((r.x + r.y) * r.z); }
float nn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + 1.0), f.x), f.y); }
`;
let pave;
// Ground material: the photo placed by position, with a finer grain, scrub and stones near the eye.
function groundMaterial(map, box) {
  const m = new THREE.MeshLambertMaterial({color: 0xffffff});
  m.userData.u = {uMap: {value: map}, uBox: {value: box}, uEye: eye, uPave: {value: pave ||= roadTexture('stone')}};
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = 'attribute float town; varying float vTown; varying vec3 vP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vTown = town;');
    sh.fragmentShader = 'varying float vTown; varying vec3 vP;\nuniform sampler2D uMap, uPave; uniform vec4 uBox; uniform vec3 uEye;\n' + NOISE + sh.fragmentShader.replace('#include <map_fragment>', `
  vec2 q = vec2(vP.x, -vP.z); vec3 c = texture2D(uMap, (q - uBox.xy) / uBox.zw).rgb;
  float d = distance(uEye, vP), near = 1.0 - smoothstep(90.0, 600.0, d), close = 1.0 - smoothstep(12.0, 60.0, d);
  mat2 turn = mat2(0.8, 0.6, -0.6, 0.8); vec2 q1 = turn * q, q2 = turn * q1, q3 = turn * q2;
  float n1 = nn(q1 * 1.1), n2 = nn(q2 * 2.9), n3 = nn(q3 * 8.0), n4 = mix(0.5, nn(q1 * 24.0), close), g = n1 * 0.3 + n2 * 0.28 + n3 * 0.24 + n4 * 0.18;
  float lum = dot(c, vec3(0.3, 0.59, 0.11)), wild = 1.0 - smoothstep(0.2, 0.34, lum);
  float tuft = smoothstep(0.5, 0.62, nn(q2 * 0.7 + 31.0) * 0.45 + n2 * 0.25 + n3 * 0.3);
  // The spring photo turns to the gold of the dry season.
  c = mix(c, vec3(1.32, 1.08, 0.66) * mix(lum, lum + 0.03, 0.5), 0.38 * wild);
  c *= mix(1.0, (0.35 + 1.3 * g) * (1.1 - 0.38 * tuft * wild), near);
  // Flagstones between the houses of a village.
  c = mix(c, texture2D(uPave, q / 3.0).rgb * (0.72 + 0.4 * nn(q1 * 0.35)) * 0.8, vTown * (1.0 - smoothstep(60.0, 260.0, d)) * smoothstep(0.35, 0.55, vTown * 0.7 + 0.3 * n1));
  // Wet sand at the edge of the water.
  c *= mix(0.72, 1.0, smoothstep(0.12, 0.4, vP.y));
  diffuseColor.rgb = c * 1.12;`);
  };
  return m;
}

export const chunks = new Map(); const loader = new THREE.TextureLoader();
let overview, wholeBox;
const N = () => world.chunk / world.step;
export function buildTerrain(scene) {
  overview = loader.load('world/island.jpg'); overview.colorSpace = THREE.SRGBColorSpace; overview.anisotropy = 8;
  const [x0, x1, y0, y1] = world.bounds; wholeBox = new THREE.Vector4(x0, y0, x1 - x0, y1 - y0);
  const n = N(), fine = [], coarse = [], W = n + 1;
  const grid = (out, s) => { for (let j = 0; j < n; j += s) for (let i = 0; i < n; i += s) { const a = j * W + i, b = a + s, c = a + s * W, d = c + s; out.push(a, b, c, b, d, c); } };
  grid(fine, 1); grid(coarse, 4);
  const iFine = new THREE.BufferAttribute(new Uint16Array(fine), 1), iCoarse = new THREE.BufferAttribute(new Uint16Array(coarse), 1);
  for (const [cx, cy] of world.chunks) {
    const X = cx * world.chunk, Y = cy * world.chunk, i0 = (X - x0) / world.step, j0 = (Y - y0) / world.step, pos = new Float32Array(3 * W * W), nor = new Float32Array(3 * W * W), tw = new Float32Array(W * W);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = 3 * (j * W + i), I = i0 + i, J = j0 + j, dx = (node(I - 1, J) - node(I + 1, J)) / (2 * world.step), dy = (node(I, J - 1) - node(I, J + 1)) / (2 * world.step), l = Math.hypot(dx, dy, 1);
      tw[j * W + i] = town(X + i * world.step, Y + j * world.step);
      pos.set([X + i * world.step, node(I, J), -(Y + j * world.step)], k); nor.set([dx / l, 1 / l, -dy / l], k);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('town', new THREE.BufferAttribute(tw, 1)); g.setIndex(iCoarse);
    const m = new THREE.Mesh(g, groundMaterial(overview, wholeBox)); m.receiveShadow = true; m.name = 'ground'; scene.add(m);
    chunks.set(cx + '_' + cy, {cx, cy, m, near: false, x: X + world.chunk / 2, y: Y + world.chunk / 2, parts: null, iFine, iCoarse});
  }
}
// Distance from a point to the square of a chunk.
const chunkDist = (c, x, y) => { const s = world.chunk / 2; return Math.hypot(Math.max(0, Math.abs(x - c.x) - s), Math.max(0, Math.abs(y - c.y) - s)); };
// Chunks coming near get their photo and `fill` adds their trees and roads; those left behind give them back.
export function streamChunks(x, y, fill, drop) {
  for (const c of chunks.values()) {
    const d = chunkDist(c, x, y);
    if (d < NEAR && !c.near) {
      c.near = true; c.m.geometry.setIndex(c.iFine);
      loader.load(`world/chunks/${c.cx}_${c.cy}.jpg`, t => {
        if (!c.near) return t.dispose();
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; c.photo = t;
        const u = c.m.material.userData.u; u.uMap.value = t; u.uBox.value = new THREE.Vector4(c.cx * world.chunk, c.cy * world.chunk, world.chunk, world.chunk);
      });
      fill(c);
    } else if (d > NEAR + 500 && c.near) {
      c.near = false; c.m.geometry.setIndex(c.iCoarse); const u = c.m.material.userData.u; u.uMap.value = overview; u.uBox.value = wholeBox;
      if (c.photo) { c.photo.dispose(); c.photo = null; }
      drop(c);
    }
  }
}
// Neighbouring islands on the horizon, hazy.
export function buildHorizon(scene) {
  const A = world.around, pos = [], idx = [];
  for (let j = 0; j < A.ny; j++) for (let i = 0; i < A.nx; i++) pos.push(A.x0 + i * A.step, world.far[j * A.nx + i] > 1 ? world.far[j * A.nx + i] : -30, -(A.y0 + j * A.step));
  for (let j = 0; j < A.ny - 1; j++) for (let i = 0; i < A.nx - 1; i++) {
    const a = j * A.nx + i, b = a + 1, c = a + A.nx, d = c + 1; if (Math.max(world.far[a], world.far[b], world.far[c], world.far[d]) < 2) continue; idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({color: 0x9a8a68})); m.name = 'horizon'; scene.add(m);
}

// Roads as ribbons laid on the ground, by chunk of their first point's square.
const PAVED = new Set(['steps', 'pedestrian', 'footway']), TAR = new Set(['secondary', 'tertiary', 'unclassified', 'residential']);
export function roadTexture(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = {tar: '#77746e', stone: '#cfc6b2', quay: '#b9b2a4', earth: '#a8977a'}[kind]; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 2600; k++) { const v = hash(k, 1); g.fillStyle = `rgba(${v < .5 ? '40,34,26' : '255,248,230'},${.05 + .1 * hash(k, 2)})`; g.fillRect(hash(k, 3) * 256, hash(k, 4) * 256, 1 + 3 * hash(k, 5), 1 + 3 * hash(k, 6)); }
  if (kind === 'stone') {
    // Irregular flagstones with limed joints.
    const P = Array.from({length: 40}, (_, k) => [(k % 6 + .5 + .7 * (hash(k, 7) - .5)) * 43, (Math.floor(k / 6) + .5 + .7 * (hash(k, 8) - .5)) * 37]), im = g.getImageData(0, 0, 256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      let a = 1e9, b = 1e9, w = 0;
      P.forEach(([px, py], n) => { for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { const d = Math.hypot(px + ox - x, py + oy - y); if (d < a) { b = a; a = d; w = n; } else if (d < b) b = d; } });
      const k = 4 * (y * 256 + x), t = b - a < 4 ? 1.13 : .8 + .22 * hash(w, 9); for (let q = 0; q < 3; q++) im.data[k + q] *= t;
    }
    g.putImageData(im, 0, 0);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let roadMats;
export function buildRoads(c) {
  roadMats ||= Object.fromEntries(['tar', 'stone', 'earth'].map((k, i) => [k, new THREE.MeshLambertMaterial({map: roadTexture(k), polygonOffset: true, polygonOffsetFactor: -2 - i, polygonOffsetUnits: -6 - i})]));
  if (!world.roadsOf) {
    world.roadsOf = new Map();
    for (const r of world.roads) { const k = Math.floor(r.p[0] / world.chunk) + '_' + Math.floor(r.p[1] / world.chunk); if (!world.roadsOf.has(k)) world.roadsOf.set(k, []); world.roadsOf.get(k).push(r); }
  }
  const B = {tar: {p: [], uv: [], i: []}, stone: {p: [], uv: [], i: []}, earth: {p: [], uv: [], i: []}};
  for (const r of world.roadsOf.get(c.cx + '_' + c.cy) || []) {
    const b = B[TAR.has(r.k) ? 'tar' : PAVED.has(r.k) || r.w < 4 && town(...r.p.slice(0, 2)) > .5 ? 'stone' : 'earth'], pts = [];
    for (let k = 2; k < r.p.length; k += 2) { const [x0, y0, x1, y1] = r.p.slice(k - 2, k + 2), n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2.5)); for (let q = k > 2 ? 1 : 0; q <= n; q++) pts.push([x0 + (x1 - x0) * q / n, y0 + (y1 - y0) * q / n]); }
    let s = 0; const base = b.p.length / 3, across = 4;
    pts.forEach(([x, y], k) => {
      const [ax, ay] = pts[Math.max(0, k - 1)], [bx, by] = pts[Math.min(pts.length - 1, k + 1)], l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l;
      if (k) s += Math.hypot(x - ax, y - ay);
      for (let q = 0; q <= across; q++) { const t = (q / across - .5) * r.w, X = x + nx * t, Y = y + ny * t; b.p.push(X, ground(X, Y) + .1, -Y); b.uv.push(t / 3, s / 3); }
      if (k) for (let q = 0; q < across; q++) { const a = base + (k - 1) * (across + 1) + q, d = a + across + 1; b.i.push(a, d, a + 1, a + 1, d, d + 1); }
    });
  }
  return Object.entries(B).filter(([, b]) => b.i.length).map(([k, b]) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); g.setIndex(b.i); g.computeVertexNormals();
    const m = new THREE.Mesh(g, roadMats[k]); m.receiveShadow = true; m.name = 'road'; return m;
  });
}
// Distance to the nearest road edge within its 20 m cell, for the scrub to keep off.
let roadCells;
export function onRoad(x, y, pad = .6) {
  if (!roadCells) {
    roadCells = new Map();
    for (const r of world.roads) for (let k = 2; k < r.p.length; k += 2) {
      const a = [r.p[k - 2], r.p[k - 1]], b = [r.p[k], r.p[k + 1]], w = r.w / 2 + 2;
      for (let i = Math.floor((Math.min(a[0], b[0]) - w) / 20); i <= Math.floor((Math.max(a[0], b[0]) + w) / 20); i++) for (let j = Math.floor((Math.min(a[1], b[1]) - w) / 20); j <= Math.floor((Math.max(a[1], b[1]) + w) / 20); j++) {
        const q = i + '_' + j; if (!roadCells.has(q)) roadCells.set(q, []); roadCells.get(q).push([a, b, r.w / 2]);
      }
    }
  }
  return (roadCells.get(Math.floor(x / 20) + '_' + Math.floor(y / 20)) || []).some(([a, b, w]) => segDist(x, y, a, b) < w + pad);
}
