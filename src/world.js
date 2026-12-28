// The island: relief, shore, photo chunks, roads. Local metres, x east, y north, z up.
import {halved} from './halves.js';
import {lean} from './lean.js';
import {PHONE, reindex} from './spare.js';
import * as THREE from 'three';
import {matter, layers, MATTER, LAYERS} from './materials.js';
import {roadTexture} from './textures.js';
import {decoded, get, picture, texture} from './get.js';
export {roadTexture};
import {onRoad} from './roads.js';
export {buildRoads, onRoad} from './roads.js';

export const V = (x, y, z) => new THREE.Vector3(x, z, -y);
export const lin = hex => new THREE.Color(hex);
export const ramp = (a, b, t) => { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
export const hash = (i, j, k = 0) => { let h = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(k | 0, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// Level of the sea, and range (m) within which a chunk shows its own photo.
export const WATER = .12, NEAR = 1500;
export const daylight = {value: 1}, eye = {value: new THREE.Vector3()}, clock = {value: 0};

export const world = {};
// Bytes of a gzip file, or the bytes themselves when the server has opened it already.
async function unpack(b) { const [p, q] = new Uint8Array(b, 0, 2); return p === 0x1f && q === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; }
// Grid number k of world/island.bin, nx by ny: low bytes, then high bytes, of folded differences from the plane through the neighbours to the left and below (tools/grids.py). Whole numbers, as in the file: millions of nodes.
export function grid(bytes, k, nx, ny) {
  const n = nx * ny, at = 2 * n * k, out = new Int16Array(n), row = new Int32Array(nx);
  for (let j = 0, q = 0; j < ny; j++) for (let i = 0, along = 0; i < nx; i++, q++) { const z = bytes[at + q] | bytes[at + n + q] << 8; along += (z >> 1) ^ -(z & 1); out[q] = row[i] += along; }
  return out;
}
// Settled once the relief is here or has failed: what the start does not wait for leaves the line free until then.
let told; export const arrived = new Promise(done => { told = done; });
export async function loadWorld() {
  const [doc, bin, around] = await Promise.all([get('world/world.json').then(r => r.json()), get('world/island.bin').then(r => r.arrayBuffer()).finally(told), get('world/around.bin').then(r => r.arrayBuffer())]);
  const raw = new Uint8Array(await unpack(bin));
  Object.assign(world, doc, {h: grid(raw, 0, doc.nx, doc.ny), shore: grid(raw, 1, doc.nx, doc.ny), far: new Int16Array(around)});
  world.has = new Set(doc.chunks.map(c => c.join('_')));
  world.solids = new Map();
  doc.houses.forEach((b, i) => {
    b.pts = []; for (let k = 0; k < b.p.length; k += 2) b.pts.push([b.p[k], b.p[k + 1]]);
    b.x = b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length; b.y = b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length;
  });
  return world;
}
// Heights at the nodes, metres; world.h holds centimetres, world.shore decimetres.
const node = (i, j) => world.h[Math.max(0, Math.min(world.ny - 1, j)) * world.nx + Math.max(0, Math.min(world.nx - 1, i))] / 100;
// Ground height at a point, on the very triangles the terrain draws.
export function ground(x, y) {
  const fx = (x - world.bounds[0]) / world.step, fy = (y - world.bounds[2]) / world.step, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
  // Within the grid its nodes are read straight: this is asked millions of times.
  if (i >= 0 && j >= 0 && i < world.nx - 1 && j < world.ny - 1) {
    const h = world.h, k = j * world.nx + i, b = h[k + 1] / 100, c = h[k + world.nx] / 100;
    if (u + v <= 1) { const a = h[k] / 100; return a + (b - a) * u + (c - a) * v; }
    const d = h[k + world.nx + 1] / 100; return d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  const b = node(i + 1, j), c = node(i, j + 1);
  if (u + v <= 1) { const a = node(i, j); return a + (b - a) * u + (c - a) * v; }
  const d = node(i + 1, j + 1); return d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
// Signed distance to the shore (m), positive on land, capped at 127.
export function shore(x, y) {
  const fx = Math.max(0, Math.min(world.nx - 1.001, (x - world.bounds[0]) / world.step)), fy = Math.max(0, Math.min(world.ny - 1.001, (y - world.bounds[2]) / world.step));
  const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, k = j * world.nx + i, s = world.shore;
  return ((s[k] * (1 - u) + s[k + 1] * u) * (1 - v) + (s[k + world.nx] * (1 - u) + s[k + world.nx + 1] * u) * v) / 10;
}
// Asked millions of times while the island is built: it makes no object.
export function inPoly(x, y, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const p = pts[i], q = pts[j], b = p[1], e = q[1]; if ((b > y) !== (e > y) && x < (q[0] - p[0]) * (y - b) / (e - b) + p[0]) c = !c; }
  return c;
}
// The same for a list of outlines that never change: each is met by its bounding box first, kept on it as `box`.
export const boxOf = q => q.box ||= [Math.min(...q.map(a => a[0])), Math.max(...q.map(a => a[0])), Math.min(...q.map(a => a[1])), Math.max(...q.map(a => a[1]))];
export function inAny(x, y, list) { for (let k = 0; k < list.length; k++) { const q = list[k], b = boxOf(q); if (x >= b[0] && x <= b[1] && y >= b[2] && y <= b[3] && inPoly(x, y, q)) return true; } return false; }
export function segDist(x, y, a, b) {
  const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / l));
  return Math.hypot(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - y);
}
// Is a point less than r from a segment? Most are far: their squares tell, with a margin past any rounding.
export function nearSeg(x, y, a, b, r) {
  const ux = b[0] - a[0], uy = b[1] - a[1], vx = x - a[0], vy = y - a[1], l = ux * ux + uy * uy || 1, t = Math.max(0, Math.min(1, (vx * ux + vy * uy) / l)), dx = ux * t - vx, dy = uy * t - vy;
  return r > 0 && dx * dx + dy * dy < 1.001 * r * r + 1e-6 && segDist(x, y, a, b) < r;
}
/* Those of a list whose reach meets the square of 64 m around a point, in the order of the list; each square is searched once. `list` gives the list, `frame` the box [x0, x1, y0, y1] of an item. */
export function among(list, frame) {
  const SIDE = 64; let from, cells;
  return (x, y) => {
    const all = list(); if (all !== from) { from = all; cells = new Map(); }
    const i = Math.floor(x / SIDE), j = Math.floor(y / SIDE), key = i * 65536 + j; let some = cells.get(key);
    if (!some) cells.set(key, some = all.filter(q => { const [x0, x1, y0, y1] = frame(q); return x1 >= i * SIDE && x0 <= (i + 1) * SIDE && y1 >= j * SIDE && y0 <= (j + 1) * SIDE; }));
    return some;
  };
}
const disc = (more, times = 1) => ([a, b, r]) => { const R = r * times + more; return [a - R, a + R, b - R, b + R]; };
// How built-up a place is, 0 to 1: houses whose centre lies within 26 m.
let homes, blocks;
export function town(x, y) {
  if (!homes) { homes = new Map(); blocks = new Map(); for (const b of world.houses) { const k = Math.floor(b.x / 26) + '_' + Math.floor(b.y / 26); if (!homes.has(k)) homes.set(k, []); homes.get(k).push(b); } }
  const i = Math.floor(x / 26), j = Math.floor(y / 26), key = cellKey(i, j); let some = blocks.get(key), n = 0;
  if (!some) { some = []; for (let u = i - 1; u <= i + 1; u++) for (let v = j - 1; v <= j + 1; v++) some.push(...homes.get(u + '_' + v) || []); blocks.set(key, some); }
  if (!some.length) return 0;
  // One past 26 m counts for nothing.
  for (let k = 0; k < some.length; k++) { const dx = some[k].x - x, dy = some[k].y - y; if (dx * dx + dy * dy < 677) n += 1 - ramp(16, 26, Math.hypot(dx, dy)); }
  return ramp(1.2, 4, n);
}
// Key of a cell by its column and row.
export const cellKey = (i, j) => i * 65536 + j;
// Solids the walker meets: {pts, z, base, box} polygons with their top, underside and extent, in 20 m cells.
export function addSolid(pts, z, base = -1e9) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), box = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], s = {pts, z, base, box};
  for (let i = Math.floor((box[0] - 1) / 20); i <= Math.floor((box[1] + 1) / 20); i++) for (let j = Math.floor((box[2] - 1) / 20); j <= Math.floor((box[3] + 1) / 20); j++) {
    const k = cellKey(i, j); if (!world.solids.has(k)) world.solids.set(k, []); world.solids.get(k).push(s);
  }
}
// Is a point within r of an outline? Makes no object either.
export function nearLine(x, y, pts, r) {
  for (let i = 0, n = pts.length; i < n; i++) if (nearSeg(x, y, pts[i], pts[(i + 1) % n], r)) return true;
  return false;
}
// Is a body of radius r and height `tall`, feet at z, stopped here?
export function blocked(x, y, z, r = .3, tall = 1.75) {
  const some = world.solids.get(cellKey(Math.floor(x / 20), Math.floor(y / 20))); if (!some) return false;
  for (let k = 0; k < some.length; k++) {
    const s = some[k], b = s.box; if (x < b[0] - r || x > b[1] + r || y < b[2] - r || y > b[3] + r || z >= s.z - .05 || z + tall <= s.base) continue;
    if (inPoly(x, y, s.pts) || nearLine(x, y, s.pts, r)) return true;
  }
  return false;
}

export const NOISE = `
float hh(vec2 p) { vec3 r = fract(vec3(p.xyx) * 0.1031); r += dot(r, r.yzx + 33.33); return fract((r.x + r.y) * r.z); }
float nn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + 1.0), f.x), f.y); }
`;
// Grain, stains and joints of bare rock on a lit material, by place in the world.
export function rocky(m) {
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vR;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 rp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nrp = instanceMatrix * rp;\n#endif\nvR = (modelMatrix * rp).xyz;');
    s.fragmentShader = 'varying vec3 vR;\n' + NOISE + s.fragmentShader.replace('#include <map_fragment>', `
  vec2 ra = vR.xz + vR.y * vec2(0.63, -0.41), rb = vec2(vR.x + vR.z * 0.7, vR.y * 1.6 - vR.z * 0.2); float rpx = length(fwidth(vR));
  float r1 = nn(ra * 0.55) * 0.5 + nn(rb * 0.8) * 0.5, r2 = mix(0.5, nn(ra * 2.7) * 0.5 + nn(rb * 3.1) * 0.5, 1.0 - smoothstep(0.1, 0.5, rpx)), r3 = mix(0.5, nn(ra * 13.0) * 0.5 + nn(rb * 15.0) * 0.5, 1.0 - smoothstep(0.03, 0.1, rpx)), rj = abs(nn(rb * 0.62 + r2 * 0.5) - 0.5);
  diffuseColor.rgb *= (0.62 + 0.3 * r1 + 0.3 * r2 + 0.22 * r3) * mix(vec3(1.06, 0.97, 0.86), vec3(0.97, 1.0, 1.04), smoothstep(0.35, 0.65, r1)) * mix(0.55, 1.0, smoothstep(0.0, 0.035 + rpx, rj));`).replace('#include <normal_fragment_maps>', `
  { float rh = 0.32 * r1 + 0.16 * r2 + 0.035 * r3 + 0.1 * smoothstep(0.0, 0.06, rj); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, normal), b = cross(normal, sx); float det = dot(sx, a); normal = normalize(abs(det) * normal - (1.0 - smoothstep(0.12, 0.6, rpx)) * sign(det) * (dFdx(rh) * a + dFdy(rh) * b)); }`);
  };
  return m;
}
// Colour of the rock by the water.
const rocksBy = among(() => world.rocks, disc(1));
function rockAt(x, y) { const some = rocksBy(x, y); for (let k = 0; k < some.length; k++) { const q = some[k]; if (Math.hypot(q[0] - x, q[1] - y) < q[2]) return q; } return BANK; }
export const shoreRock = (x, y) => rockAt(x, y)[3], ledged = (x, y) => !!rockAt(x, y)[4];
export const steep = (x, y) => Math.hypot(ground(x + 7, y) - ground(x - 7, y), ground(x, y + 7) - ground(x, y - 7)) / 14;
// Strand at a point: [width in metres, pebbles 0 to 1, colour, share of loose stones]; none under a steep shore.
// Beaches melt into each other over 2 SEAM metres, along an uneven line.
const PLAIN = 0xa58c70, OCHRE = 0x6e5d4b, SEAM = 3.5, LOOSE = .7, BANK = [0, 0, 0, OCHRE, 0];
const wander = (x, y) => 1.3 * Math.sin(x * .29 + 1.4 * Math.sin(y * .17)) + .9 * Math.sin(y * .43 + 1.2 * Math.sin(x * .21));
// Metres inside an outline, negative outside.
export function inside(x, y, pts) {
  let d = Infinity; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const ax = pts[j][0], ay = pts[j][1], ux = pts[i][0] - ax, uy = pts[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1))); d = Math.min(d, Math.hypot(ax + t * ux - x, ay + t * uy - y)); }
  return inPoly(x, y, pts) ? d : -d;
}
const mixed = (a, b, t, k) => Math.round((a >> k & 255) * (1 - t) + (b >> k & 255) * t) << k, between = (a, b, t) => mixed(a, b, t, 16) | mixed(a, b, t, 8) | mixed(a, b, t, 0);
// The strand last asked for: width, pebbles, colour, loose stones. Asked for every plant and every node of the ground, it lies in numbers and not in a list.
let wide = 0, pebbly = 0, tone = 0, loose = 0;
function melt(d, w, p, c) {
  const t = Math.min(1, .5 + d / (2 * SEAM)), l = p >= LOOSE ? 1 : 0; if (t <= 0) return; if (t >= 1) { wide = w; pebbly = p; tone = c; loose = l; return; }
  tone = wide < 1 ? c : between(tone, c, t); wide += (w - wide) * t; pebbly += (p - pebbly) * t; loose += (l - loose) * t;
}
const turned = new Map(), under = list => { if (!turned.has(list)) turned.set(list, [...list].reverse()); return turned.get(list); };
const boxes = new Map(), frameOf = pts => { if (!boxes.has(pts)) { const X = pts.map(p => p[0]), Y = pts.map(p => p[1]); boxes.set(pts, [Math.min(...X) - 14, Math.max(...X) + 14, Math.min(...Y) - 14, Math.max(...Y) + 14]); } return boxes.get(pts); };
const beachesBy = among(() => under(world.beaches), disc(6)), sandsBy = among(() => under(world.sands), ([outline]) => frameOf(outline));
// Whether a point lies on a sand drawn by outline.
export function onSand(x, y) { const some = sandsBy(x, y); for (let k = 0; k < some.length; k++) if (inPoly(x, y, some[k][0])) return true; return false; }
const NONE = [];
export const beach = (x, y) => { strand(x, y); return [wide, pebbly, tone, loose]; };
// The width of that strand alone.
export function strand(x, y) {
  const s = shore(x, y), strands = s <= 250 ? beachesBy(x, y) : NONE, sands = sandsBy(x, y), n = strands.length || sands.length ? wander(x, y) : 0; wide = pebbly = loose = 0; tone = PLAIN;
  // The first of a list lies on top.
  if (s <= 250 && !ledged(x, y)) { const slope = steep(x, y), flat = 1 - ramp(.15, .32, slope); wide = 7 * (1 - ramp(.08, .2, slope)); pebbly = .6; for (let k = 0; k < strands.length; k++) { const q = strands[k]; melt(q[2] - Math.hypot(q[0] - x, q[1] - y) + n, q[3] * flat, q[4], q[5]); } }
  for (let k = 0; k < sands.length; k++) { const outline = sands[k][0], f = frameOf(outline); if (x > f[0] && x < f[1] && y > f[2] && y < f[3]) {
    // Behind a strand the pebbles are gone, 8 m before the sand that lies there.
    const d = inside(x, y, outline) + n, w = wide, gone = ramp(w * 1.1, w * 1.1 + Math.max(6, w * .6), s) * Math.max(0, Math.min(1, (d + SEAM + 8) / 8));
    pebbly *= 1 - gone; loose *= 1 - gone; melt(d, 30 + 1.5 * Math.max(0, s), sands[k][1], sands[k][2]); } }
  return wide;
}
// Old terraces: where hills carry them (above zero), and their level; a dry-stone wall stands at each whole level.
// Hillsides kept in steps to this day, 0 to 1.
const steppedBy = among(() => world.stepped, disc(1)), ruggedBy = among(() => world.rugged, disc(1, 1.3));
export function stepped(x, y) { const some = steppedBy(x, y); let m = 0; for (let k = 0; k < some.length; k++) { const q = some[k], r = q[2]; m = Math.max(m, ramp(r, r * .7, Math.hypot(q[0] - x, q[1] - y))); } return m; }
// Hills of broken rock, never terraced.
export function wild(x, y) { const some = ruggedBy(x, y); let m = 0; for (let k = 0; k < some.length; k++) { const q = some[k], r = q[2]; if (!q[3]) m = Math.max(m, ramp(r * 1.3, r * .9, Math.hypot(q[0] - x, q[1] - y))); } return m; }
export const terraced = (x, y) => Math.max(Math.min(Math.sin(x * .0091 + 1.3 * Math.sin(y * .0047)) + Math.sin(y * .0083 + 1.1 * Math.sin(x * .0053) + 2), .55 + Math.sin(x * .043 + 1.6 * Math.sin(y * .029)) + Math.sin(y * .037 + 1.4 * Math.sin(x * .023))), .5 * stepped(x, y)) - 4 * wild(x, y);
export const RISE = 3.4, level = (x, y, z) => z / RISE + .18 * Math.sin(x * .05) + .16 * Math.sin(y * .061);
// Where rock breaks through: crests and knolls standing out of their surroundings, on slopes; 0 to 1.
export function craggy(x, y) {
  const s = steep(x, y), hills = ruggedBy(x, y); let bare = 0; for (const [a, b, r, f = 0] of hills) if (f) bare = Math.max(bare, f * ramp(r, r * .6, Math.hypot(a - x, b - y)));
  // Banks cut by a road show their rock.
  if (s < .1) return bare; if (s > .3 && onRoad(x, y, 7)) return .5; if (stepped(x, y) > .5) return 0;
  const out = ground(x, y) - (ground(x + 9, y) + ground(x - 9, y) + ground(x, y + 9) + ground(x, y - 9)) / 4, patch = .5 + .5 * Math.sin(x * .013 + 2 * Math.sin(y * .008)) * Math.sin(y * .011 + 1.7 * Math.sin(x * .009));
  let wild = 0; for (const [a, b, r] of hills) wild = Math.max(wild, ramp(r, r * .6, Math.hypot(a - x, b - y)));
  return Math.max(bare, ramp(.1, .3, s) * Math.max(wild * (.3 + .4 * patch), ramp(.15, .9, out), .45 * ramp(.6, .9, patch) * (1 - ramp(0, .3, terraced(x, y)))));
}
// The tilled valley between Profitis Ilias and Chora, an oval [x, y, half width, half height]: fields by terrace, dark trees.
export const VALE = [-1700, -2050, 430, 450];
// Matter of the ground, by its rank in the array textures.
const SOIL = 0, GRASS = 1, CLIFF = 2, COAST = 3, SAND = 4, PEBBLES = 5, PAVE = 6; let stuff;
const RANKS = `const float SOIL = ${SOIL}.0, GRASS = ${GRASS}.0, CLIFF = ${CLIFF}.0, COAST = ${COAST}.0, SAND = ${SAND}.0, PEBBLES = ${PEBBLES}.0, PAVE = ${PAVE}.0;`;
// Ground: colour of the land from the photo placed by position, grain, relief and gloss from photographed matter chosen by slope, shore and use.
function groundMaterial(map, box) {
  stuff ||= layers(['soil', 'dry_grass', 'cliff', 'coast_rock', 'sand', 'pebbles', 'flags']);
  const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, metalness: 0});
  m.userData.u = {uMap: {value: map}, uBox: {value: box}, uEye: eye, tc: {value: stuff.c}, tn: {value: stuff.n}, uSize: {value: stuff.size}, uMean: {value: stuff.mean.map(c => new THREE.Vector3(...c))}};
  m.onBeforeRender = () => stuff.load(); m.customProgramCacheKey = () => 'ground';
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = 'attribute vec4 town; attribute vec4 strand; varying vec4 vTown; varying vec3 vP, vN, vStrand; varying float vCrag;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vTown = town; vN = normal; vStrand = strand.rgb * strand.rgb; vCrag = strand.a;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; varying vec4 vTown; varying vec3 vP, vN, vStrand; varying float vCrag;\nuniform sampler2D uMap; uniform sampler2DArray tc, tn; uniform vec4 uBox; uniform vec3 uEye; uniform float uSize[7]; uniform vec3 uMean[7];\n' + RANKS + NOISE + MATTER + LAYERS + `
  // A matter with its colour as a share of its mean, so that any tint can be laid on; normal in world axes.
  Matter laid(float k, vec2 p, vec2 dx, vec2 dy, vec3 T, vec3 B, vec3 N, float relief) { int i = int(k); float s = uSize[i]; Matter r = layerAt(tc, tn, k, p / s, dx / s, dy / s); r.c /= uMean[i]; r.n = normalize(relief * (T * r.n.x + B * r.n.y) + N * max(r.n.z, 0.1)); return r; }
  Matter blend(Matter a, Matter b, float t) { return Matter(mix(a.c, b.c, t), normalize(mix(a.n, b.n, t)), mix(a.m, b.m, t)); }
  // Rock seen from the side it faces most, or from above where it lies flat.
  Matter rock(float k, vec3 p, vec3 dx, vec3 dy, vec3 N, float relief) {
    vec3 w = pow(abs(N), vec3(5.0)) * vec3(1.0, 1.4, 1.0); w /= w.x + w.y + w.z; w = max(w - 0.12, 0.0); w /= w.x + w.y + w.z; Matter r = Matter(vec3(0.0), vec3(0.0), vec3(0.0)), t;
    if (w.x > 0.0) { t = laid(k, p.zy, dx.zy, dy.zy, vec3(0.0, 0.0, 1.0), vec3(0.0, 1.0, 0.0), N, relief); r.c += w.x * t.c; r.n += w.x * t.n; r.m += w.x * t.m; }
    if (w.y > 0.0) { t = laid(k, vec2(p.x, -p.z), vec2(dx.x, -dx.z), vec2(dy.x, -dy.z), vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, -1.0), N, relief); r.c += w.y * t.c; r.n += w.y * t.n; r.m += w.y * t.m; }
    if (w.z > 0.0) { t = laid(k, p.xy, dx.xy, dy.xy, vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), N, relief); r.c += w.z * t.c; r.n += w.z * t.n; r.m += w.z * t.m; }
    return r;
  }
  // Scattered cushions on a grid of side s: cover, height from rim to top, and a number for each.
  vec3 discs(vec2 p, float s, float full) { p /= s; vec2 i = floor(p), f = fract(p) - 0.5; float h = hh(i + 3.0); f -= 0.36 * (vec2(hh(i + 7.0), hh(i + 13.0)) - 0.5); float r = 0.2 + 0.26 * hh(i + 19.0), e = length(f * vec2(1.0, 0.8 + 0.5 * h)) / r * (0.7 + 0.7 * nn(p * 5.0)); return step(hh(i + 29.0), full) * vec3(1.0 - smoothstep(0.75, 1.05, e), 1.0 - min(e, 1.0), 0.0) + vec3(0.0, 0.0, h); }
  // Angular stones on a grid of side s: slope of the face met (xy) and height above the earth (z), below zero beside a stone.
  vec3 chips(vec2 p, float s, float full) {
    p /= s; vec2 i = floor(p), f = fract(p) - 0.5; if (hh(i + 29.0) > full) return vec3(0.0, 0.0, -1.0); f -= 0.3 * (vec2(hh(i + 7.0), hh(i + 13.0)) - 0.5); float r = 0.16 + 0.2 * hh(i + 19.0), turn = 6.28 * hh(i + 3.0), far = 0.0; vec2 dir = vec2(0.0);
    for (int k = 0; k < 5; k++) { float w = turn + 1.257 * float(k) + 0.5 * hh(i + float(k)); vec2 e = vec2(cos(w), sin(w)); float g = dot(f, e) / (0.75 + 0.5 * hh(i + 50.0 + float(k))); if (g > far) { far = g; dir = e; } }
    float up = 1.0 - far / r; return vec3(dir * (1.0 - smoothstep(0.35, 0.6, up)), up);
  }
  // Pebbles a few centimetres long: two turned layers in patches, so that none repeats in sight, dark between the stones, in clouds of grey and warm.
  Matter pebbly(vec2 q, vec2 dx, vec2 dy, vec3 N, float cloud) {
    const mat2 M = mat2(0.8, 0.6, -0.6, 0.8); const vec3 X = vec3(1.0, 0.0, 0.0), Z = vec3(0.0, 0.0, -1.0); float t = smoothstep(0.42, 0.58, nn(q * 0.43 + 3.0)); Matter r;
    // Far off the picture softens and specks that never repeat take over from its stones.
    float melt = smoothstep(0.03, 0.09, min(length(dx), length(dy))); dx *= 1.0 + 3.0 * melt; dy *= 1.0 + 3.0 * melt;
    if (t < 0.99) r = laid(PEBBLES, q * 1.7, dx * 1.7, dy * 1.7, X, Z, N, 2.4); if (t > 0.01) { Matter b = laid(PEBBLES, M * q * 1.45, M * dx * 1.45, M * dy * 1.45, 0.8 * X - 0.6 * Z, 0.6 * X + 0.8 * Z, N, 2.4); if (t > 0.99) r = b; else r = blend(r, b, t); }
    r.c = pow(mix(r.c, vec3(dot(r.c, vec3(0.333))), 0.35), vec3(1.6)) * mix(0.55, 1.05, r.m.r) * mix(vec3(0.9, 0.93, 0.97), vec3(1.1, 1.05, 0.98), 0.6 * cloud + 0.4 * nn(q * 0.9)); if (melt > 0.0) r.c *= 1.0 + melt * (0.55 * (nn(M * q * 4.7 + 9.0) - 0.5) + 0.6 * (nn(q * 9.1) - 0.5)); return r;
  }
  // Sand laid at two sizes, one turned, in patches; its dark marks melt with distance, where their repeat would show as dots.
  Matter sandy(vec2 q, vec2 g1, vec2 g2, vec3 X, vec3 Z, vec3 N) {
    const mat2 R = mat2(0.545, 0.839, -0.839, 0.545) * 0.71; float t = smoothstep(0.35, 0.65, nn(q * 0.4 + 11.0)); Matter s;
    if (t < 0.99) s = laid(SAND, q, g1, g2, X, Z, N, 1.0);
    if (t > 0.01) { Matter o = laid(SAND, R * q + 3.7, R * g1, R * g2, 0.545 * X - 0.839 * Z, 0.839 * X + 0.545 * Z, N, 1.0); if (t > 0.99) s = o; else s = blend(s, o, t); }
    s.c = max(s.c, vec3(0.88 * smoothstep(0.008, 0.035, max(length(g1), length(g2))))); return s;
  }
  // Tracks trodden over the flat of Psili Ammos: past the huts to the beach on either side, and down the middle. 0 to 1.
  float leg(vec2 q, vec2 a, vec2 b) { vec2 d = b - a; return length(q - a - d * clamp(dot(q - a, d) / dot(d, d), 0.0, 1.0)); }
  float tracks(vec2 q) {
    if (length(q - vec2(-1435.0, -4850.0)) > 75.0) return 0.0; vec2 w = q + 2.4 * (vec2(nn(q * 0.09), nn(q * 0.09 + 31.0)) - 0.5) + 0.5 * (vec2(nn(q * 0.6), nn(q * 0.6 + 17.0)) - 0.5);
    float d = min(min(leg(w, vec2(-1381.0, -4804.0), vec2(-1401.0, -4812.0)), leg(w, vec2(-1401.0, -4812.0), vec2(-1421.0, -4828.0))), min(leg(w, vec2(-1421.0, -4828.0), vec2(-1433.0, -4847.0)), leg(w, vec2(-1433.0, -4847.0), vec2(-1450.0, -4888.0))));
    d = min(d, min(leg(w, vec2(-1421.0, -4828.0), vec2(-1444.0, -4831.0)), min(leg(w, vec2(-1444.0, -4831.0), vec2(-1467.0, -4838.0)), leg(w, vec2(-1467.0, -4838.0), vec2(-1478.0, -4888.0)))));
    return (1.0 - smoothstep(0.5, 1.7, d)) * (0.65 + 0.35 * nn(q * 0.35));
  }
  // Dry sand full of footprints: worn bowls of 25 to 40 cm side by side, lit on one flank and shaded on the other. xy: slope, z: height 0 to 1.
  vec3 bowls(vec2 q) {
    q = q / 0.31 + 0.5 * vec2(nn(q * 1.7), nn(q * 1.7 + 9.0)); vec2 c = floor(q), slope = vec2(0.0); float sum = 0.0, high = 0.0;
    for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) {
      vec2 o = c + vec2(a, b), v = q - o - 0.5 - 0.9 * (vec2(hh(o), hh(o + 17.0)) - 0.5); float turn = 6.2832 * hh(o + 5.0), cs = cos(turn), sn = sin(turn); vec2 u = vec2(cs * v.x + sn * v.y, 1.35 * (cs * v.y - sn * v.x));
      float r = 0.45 + 0.6 * hh(o + 31.0), l = length(u) / r, x = clamp(l, 0.0, 1.0), w = exp(-6.0 * l * l) + 1e-4, deep = 0.15 + 0.85 * hh(o + 43.0); vec2 d = u / (length(u) + 1e-3) * 6.0 * x * (1.0 - x) * deep;
      sum += w; high += w * (1.0 - deep * (1.0 - x * x * (3.0 - 2.0 * x))); slope += w * vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y);
    }
    return vec3(slope, high) / sum;
  }
  Matter trodden(Matter s, vec2 q, float k) {
    if (k < 0.01) return s; float soft = nn(q * 1.1), t = smoothstep(0.42, 0.58, nn(q * 0.55 + 6.0)); vec3 h = vec3(0.0);
    // Two sizes on lattices turned against each other, in patches, so that no row shows.
    const mat2 T = mat2(0.545, 0.839, -0.839, 0.545); if (t < 0.99) h += (1.0 - t) * bowls(q); if (t > 0.01) { vec3 g = bowls(T * q * 0.74 + 7.0); h += t * vec3(g.xy * T, g.z); }
    s.n = normalize(s.n - 0.5 * k * (0.6 + 0.6 * soft) * vec3(h.x, 0.0, -h.y)); s.c *= mix(1.0, mix(0.62, 1.1, h.z) * (0.93 + 0.14 * soft), k); return s;
  }
  float gGloss, gShade, gDull; vec3 gN;
`).replace('#include <map_fragment>', `
      vec2 q = vec2(vP.x, -vP.z), q1 = mat2(0.8, 0.6, -0.6, 0.8) * q, q2 = mat2(0.28, 0.96, -0.96, 0.28) * q; vec3 N = normalize(vN), P1 = dFdx(vP), P2 = dFdy(vP); vec2 g1 = vec2(P1.x, -P1.z), g2 = vec2(P2.x, -P2.z);
      vec3 photo = texture2D(uMap, (q - uBox.xy) / uBox.zw).rgb; float d = distance(uEye, vP), px = length(fwidth(q)), slope = length(N.xz) / max(N.y, 0.05);
      #define SEEN(m) (1.0 - smoothstep(0.3, 1.0, px / (m)))
      // Bushes and their shade in the photo would lie as stains on bare ground: its dark is lifted near the eye, and at every distance on the flat behind a beach.
      float still = 1.0 - smoothstep(0.1, 0.3, slope), back = still * (1.0 - smoothstep(90.0, 200.0, vTown.y)), shown = dot(photo, vec3(0.3, 0.59, 0.11)), lift = max(1.0, mix(mix(0.17, 0.25, still), 0.33, back) / max(shown, 0.01)); lift = mix(1.0, lift, max(back, mix(0.6, 1.0, still) * (1.0 - smoothstep(mix(60.0, 250.0, still), mix(240.0, 700.0, still), d))));
      float told = shown * lift; photo = mix(photo * lift, vec3(1.16, 0.97, 0.74) * told, 0.7 * back * smoothstep(1.0, 1.5, lift));
      float n0 = nn(q1 * 0.045), n1 = nn(q1 * 0.31), n2 = mix(0.5, nn(q2 * 1.3), SEEN(0.8)), lum = mix(shown, told, back), open = 1.0 - vTown.x, hill = open * smoothstep(8.0, 22.0, vTown.y);
      const vec3 X = vec3(1.0, 0.0, 0.0), Z = vec3(0.0, 0.0, -1.0);
      // Hills of the dry season: brown scrub, pinkish earth, pale gold grass, kept near the photo.
      vec3 dry = mix(vec3(0.05, 0.04, 0.02), vec3(0.17, 0.112, 0.06), smoothstep(0.025, 0.13, told)); dry = mix(dry, vec3(0.34, 0.245, 0.145), smoothstep(0.12, 0.36, told)) * mix(vec3(1.04, 0.97, 0.95), vec3(1.05, 1.0, 0.82), nn(q * 0.007) * 0.6 + n0 * 0.4);
      vec3 land = mix(photo * vec3(0.8, 0.72, 0.6), dry, (0.8 - 0.3 * smoothstep(0.35, 0.6, told)) * open);
      // Earth, bushes and broken stone in the colours of each hill; level ground keeps more of its own.
      vec3 earth, bush, broken; float near; vec3 strewing = vec3(1.0, 0.0, 0.0);
${world.scrub.map(([x, y, r, ...c], i) => { const [e, b, k] = c.slice(0, 3).map(h => `vec3(${lin(h).toArray().map(v => v.toFixed(4))})`); return i ? `  near = 1.0 - smoothstep(${(r * .6).toFixed(1)}, ${r.toFixed(1)}, distance(q, vec2(${x.toFixed(1)}, ${y.toFixed(1)}))); earth = mix(earth, ${e}, near); bush = mix(bush, ${b}, near); broken = mix(broken, ${k}, near); strewing = mix(strewing, vec3(${[c[3] ?? 1, c[4] ?? 0, c[5] ?? 0].map(v => v.toFixed(2))}), near);` : `  earth = ${e}; bush = ${b}; broken = ${k};`; }).join('\n')}
  // Close by, the scrub stands by itself on earth lighter than hill and scrub together.
  earth *= mix(1.9, 1.0, smoothstep(25.0, 140.0, d));
  land = mix(land, earth * (0.62 + 0.76 * smoothstep(0.05, 0.4, told)), hill * mix(0.25, 1.0, smoothstep(0.04, 0.14, slope)));
  // Round the bay of Agriolivado the earth is golden rather than red or pale, and dark with low scrub on the slopes.
  float bay = open * (1.0 - smoothstep(400.0, 620.0, length(q - vec2(-650.0, 2260.0))));
  if (bay > 0.0) { vec3 a = discs(q1 + 57.0, 1.5, 0.85), b = discs(q2 + 23.0, 2.8, 0.55); float thicker = nn(q * 0.045 + 11.0), tufts = mix(0.3, max(a.x, 0.85 * b.x), SEEN(1.1)) * (0.35 + 0.9 * thicker) * smoothstep(0.05, 0.16, slope);
    land = mix(land, mix(land * vec3(0.86, 0.94, 0.86), vec3(0.085, 0.078, 0.038), min(0.85, tufts)), bay); }
  // The straw field between the road and the sand of that bay.
  land = mix(land, vec3(0.42, 0.29, 0.11) * (0.85 + 0.3 * nn(q * 0.4)), 0.9 * (1.0 - smoothstep(18.0, 30.0, distance(q, vec2(-815.0, 1952.0)))));
  // Earth and stones, or dead grass, in patches some metres wide.
  float grassy = smoothstep(0.42, 0.62, 0.55 * n0 + 0.35 * n1 + 0.5 * smoothstep(0.1, 0.3, lum) - 0.35 * smoothstep(0.35, 0.6, slope)); Matter mt;
  if (grassy < 0.99) mt = laid(SOIL, q, g1, g2, X, Z, N, 1.2); if (grassy > 0.01) { Matter t = laid(GRASS, q1, mat2(0.8, 0.6, -0.6, 0.8) * g1, mat2(0.8, 0.6, -0.6, 0.8) * g2, X, Z, N, 1.0); if (grassy > 0.99) mt = t; else mt = blend(mt, t, grassy); }
  // Far off the soil picture (colour, relief and shade) and the noise of some metres weave the hills: their means take over.
  float farg = smoothstep(200.0, 450.0, d); mt.c = mix(mt.c, vec3(1.0), farg); mt.n = normalize(mix(mt.n, N, farg)); mt.m = mix(mt.m, vec3(0.9, 0.9, mt.m.b), farg);
  vec3 c = land * mt.c * (0.86 + 0.28 * mix(n1, 0.5, farg));
  // Unevenness of the ground at four sizes, for what lies close by.
  float t5 = nn(q2 * 0.21 + 9.0), t1 = nn(q1 * 1.1 + 4.0), t03 = 0.5, t01 = 0.5, fine = 1.0 - smoothstep(14.0, 25.0, d), close = open * (1.0 - smoothstep(60.0, 170.0, d)); if (fine > 0.0) { t03 = mix(0.5, nn(q * 3.7), fine); t01 = mix(0.5, nn(q2 * 11.0), fine * SEEN(0.1)); }
  // Close by: greyer earth; within 25 m darker crumbs, straw and pale dust, mixed at a hand to half a metre.
  if (close > 0.0) { vec3 pale = mix(c, vec3(dot(c, vec3(0.333))) * vec3(1.12, 1.0, 0.9), 0.4) * 1.55, tone = vec3(1.06, 1.05, 1.0);
    if (fine > 0.0) { float dusty = smoothstep(0.44, 0.6, 0.2 * (1.0 - t1) + 0.42 * t03 + 0.38 * t01), straw = smoothstep(0.5, 0.64, 0.6 * nn(q1 * 1.7 + 31.0) + 0.4 * t03), crumb = 1.0 - smoothstep(0.32, 0.46, 0.45 * t03 + 0.55 * t01);
      tone = mix(tone, mix(vec3(1.0), vec3(1.14, 1.1, 0.96), straw) * mix(vec3(1.0), vec3(1.35, 1.33, 1.3), 0.4 * dusty) * mix(1.0, 0.75, crumb), fine); }
    c = mix(c, pale * tone, close); }
  // Patches of very unequal size, 1 to 15 m, with ragged edges, broad in some places and mere specks in others: uneven parts rock from earth, crowded gathers scrub and leaves gaps.
  vec2 bent = q1 + 9.0 * vec2(nn(q2 * 0.09 + 3.0), nn(q * 0.09 + 21.0)); float uneven = 0.36 * nn(bent * 0.066) + 0.28 * nn(bent.yx * 0.17 + 5.0) + 0.2 * n1 + 0.16 * n2 + 0.32 * (nn(q2 * 0.017 + 8.0) - 0.5), crowded = smoothstep(0.4, 0.6, 0.45 * nn(bent.yx * 0.055 + 40.0) + 0.3 * nn(bent * 0.21 + 11.0) + 0.25 * n2);
  if (strewing.z > 0.01) uneven = mix(uneven, 0.38 * n1 + 0.36 * nn(q2 * 0.62 + 3.0) + 0.26 * n2, strewing.z);
  // Cushions of scrub seen from afar, thicker where the photo is dark.
  float thick = clamp(0.52 + 0.6 * smoothstep(0.2, 0.05, lum) + 0.7 * (n0 - 0.5) + 0.4 * vCrag, 0.08, 0.95) * 1.2 * (1.0 - 0.55 * smoothstep(0.55, 1.0, slope));
  // Drifts where the scrub closes, tens of metres wide.
  float drift = smoothstep(0.42, 0.68, 0.6 * nn(q1 * 0.02 + 5.0) + 0.4 * nn(q2 * 0.075)); thick += 0.3 * drift; c = mix(c, bush * (1.3 + 0.8 * n1), 0.5 * drift * hill * (1.0 - close));
  // On flat ground they melt into dry grass, and nowhere do they stand out one by one at less than 200 m.
  float lush = mix(0.08, 1.0, smoothstep(0.12, 0.3, slope)) * mix(0.4, 1.0, smoothstep(70.0, 220.0, d));
  for (int k = 0; k < 2; k++) { float s = k == 0 ? 2.3 : 5.2, a = lush * SEEN(s * 0.5) * (k == 0 ? smoothstep(26.0, 58.0, d) : 0.8 * smoothstep(40.0, 90.0, d)); if (a * hill < 0.01) continue;
    vec3 b = discs(k == 0 ? q1 : q2, s, thick * (0.2 + 1.3 * crowded)), t = bush * (0.6 + 0.8 * b.z); c = mix(c, t * (0.5 + 0.8 * b.y) * (0.7 + 0.6 * n2), a * hill * b.x); }
  // Scrub closed into clumps of 3 to 10 m.
  if (strewing.y > 0.01) c = mix(c, bush * (0.8 + 0.7 * n2), strewing.y * hill * (1.0 - close) * smoothstep(0.5, 0.58, 0.55 * nn(q1 * 0.13 + 17.0) + 0.3 * nn(q2 * 0.37) + 0.15 * n2 + 0.1 * smoothstep(25.0, 60.0, vP.y)));
  // Broken stone lying between the cushions, seen from afar; the largest towards the summits.
  for (int k = 0; k < 3; k++) { float s = k == 0 ? 1.7 : k == 1 ? 4.1 : 10.5, a = (k == 2 ? smoothstep(35.0, 80.0, vP.y) : 1.0) * SEEN(s * 0.5) * smoothstep(20.0, 50.0, d) * hill * smoothstep(0.14, 0.28, slope); if (a < 0.01) continue;
    vec3 b = discs((k == 0 ? q2 : q1) + 31.0 + 9.0 * float(k), s, (k == 0 ? 0.55 : 0.8) * vCrag * 2.0 * smoothstep(0.42, 0.62, uneven) * strewing.x); c = mix(c, broken * (0.85 + 0.3 * b.z) * (0.45 + 0.9 * smoothstep(0.0, 0.5, b.y)) * (0.75 + 0.5 * n2), 0.9 * a * smoothstep(0.1, 0.5, b.x)); }
  // Dry-stone walls along the contours.
  float zone = min(sin(q.x * 0.0091 + 1.3 * sin(q.y * 0.0047)) + sin(q.y * 0.0083 + 1.1 * sin(q.x * 0.0053) + 2.0), 0.55 + sin(q.x * 0.043 + 1.6 * sin(q.y * 0.029)) + sin(q.y * 0.037 + 1.4 * sin(q.x * 0.023))), lv = vP.y / ${RISE.toFixed(1)} + 0.18 * sin(q.x * 0.05) + 0.16 * sin(q.y * 0.061), off = (fract(lv + 0.5) - 0.5) * ${RISE.toFixed(1)} / max(slope, 0.12);
  float steps = 0.0;
${world.stepped.map(([x, y, r]) => `  steps = max(steps, 1.0 - smoothstep(${(r * .7).toFixed(1)}, ${r.toFixed(1)}, distance(q, vec2(${x.toFixed(1)}, ${y.toFixed(1)}))));`).join('\n')}
  zone = max(zone, 0.5 * steps); float untilled = 0.0;
${world.rugged.filter(w => !w[3]).map(([x, y, r]) => `  untilled = max(untilled, 1.0 - smoothstep(${(r * .9).toFixed(1)}, ${(r * 1.3).toFixed(1)}, distance(q, vec2(${x.toFixed(1)}, ${y.toFixed(1)}))));`).join('\n')}
  zone -= 4.0 * untilled; steps *= smoothstep(0.1, 0.16, slope) * hill;
  float held = smoothstep(0.0, 0.25, zone) * smoothstep(0.1, 0.16, slope) * hill * (1.0 - smoothstep(900.0, 2600.0, d)), wide = max(0.42, px * 0.55);
  // Old walls have fallen in places and stand uneven: no line runs on for long.
  float kept = smoothstep(0.4, 0.62, 0.6 * nn(q1 * 0.045 + 13.0 * floor(lv + 0.5)) + 0.4 * nn(q2 * 0.16)); held *= kept;
  c = mix(c, vec3(0.2, 0.155, 0.11) * (0.6 + 0.9 * n2), held * smoothstep(20.0, 60.0, d) * (1.0 - smoothstep(wide * 0.6, wide, abs(off))) * min(1.0, 0.75 / max(px, 0.01)));
  // Hillsides in steps, from afar: the shaded face of each wall, and straw on the tread above it.
  float up = (fract(lv + 0.5) - 0.5) * ${RISE.toFixed(1)}, sharp = max(0.12, px * slope); c = mix(c, c * vec3(1.3, 1.22, 1.0), steps * 0.8 * (0.3 + 0.7 * kept) * (1.0 - smoothstep(0.6, 1.7, up)) * step(0.0, up));
  c = mix(c, vec3(0.05, 0.043, 0.032) * (0.6 + 0.8 * n2), steps * smoothstep(60.0, 200.0, d) * (1.0 - smoothstep(0.5 - sharp, 0.5 + sharp, abs(up + 0.3))) * 0.75 * kept);
  // The valley below Profitis Ilias: each terrace its own field of brown earth or dry grass, a thin broken wall at its lip.
  float vale = (1.0 - smoothstep(0.75, 1.0, length((q - vec2(${VALE[0].toFixed(1)}, ${VALE[1].toFixed(1)})) / vec2(${VALE[2].toFixed(1)}, ${VALE[3].toFixed(1)})))) * open;
  if (vale > 0.0) { float row = floor(lv + 0.5), f = nn(q * 0.028 + row * 5.3), thin = max(0.1, 0.5 * fwidth(vP.y));
    vec3 field = mix(vec3(0.225, 0.14, 0.062), vec3(0.115, 0.08, 0.04), smoothstep(0.4, 0.6, f)); field = mix(field, vec3(0.28, 0.19, 0.088), smoothstep(0.62, 0.72, nn(q * 0.05 + row * 11.0)));
    c = mix(c, field * (0.65 + 0.7 * n2), 0.75 * vale);
    float wall = vale * smoothstep(0.03, 0.09, slope) * smoothstep(0.42, 0.62, 0.6 * nn(q1 * 0.09 + row * 3.0) + 0.4 * nn(q2 * 0.3));
    c = mix(c, vec3(0.25, 0.19, 0.13) * (0.6 + 0.8 * n2), 0.8 * wall * (1.0 - smoothstep(thin, 2.0 * thin, abs(up))));
    c *= 1.0 - 0.45 * wall * (1.0 - smoothstep(thin, 2.0 * thin, abs(up + 2.0 * thin)));
    // Olive scrub gathered along the walls, in strips that come and go.
    float scrub = vale * smoothstep(0.03, 0.09, slope) * smoothstep(0.5, 0.64, 0.55 * nn(q1 * 0.055 + row * 7.0) + 0.45 * nn(q2 * 0.45));
    c = mix(c, vec3(0.045, 0.058, 0.024) * (0.6 + 0.9 * n2), 0.85 * scrub * (1.0 - smoothstep(0.45, 0.9, abs(up - 0.6)))); }
  // Between the houses of a town seen from afar lies their shade, not pale ground.
  c *= 1.0 - 0.45 * vTown.x * smoothstep(350.0, 800.0, d);
  // Outside the valley, dry straw on every tread seen from afar, and the pale stones along the head of each wall.
  if (d > 120.0 && max(held, steps) > 0.0 && vale < 1.0) {
    float stair = max(held, steps * kept) * (1.0 - vale), seen = stair * smoothstep(120.0, 320.0, d); c = mix(c, vec3(0.5, 0.265, 0.06) * (0.7 + 0.6 * n2), seen * mix(0.45, 0.75, step(0.0, up)));
    c = mix(c, vec3(0.2, 0.158, 0.1) * (0.55 + 0.9 * n1), seen * 0.6 * smoothstep(0.34, 0.56, nn(q2 * 0.22 + 7.0)) * (1.0 - smoothstep(0.16 - 0.5 * sharp, 0.16 + sharp, abs(up + 0.04)))); }
  // Bare rock on steep ground and along the water: ochre by the sea, grey-pink above.
  float sea = 1.0 - smoothstep(25.0, 80.0, vTown.y + 40.0 * (n0 - 0.5)), rocky = open * max(smoothstep(0.5, 0.72, slope + 0.4 * (n1 - 0.5) + 0.9 * vCrag * smoothstep(0.45, 0.6, uneven)), sea * smoothstep(0.3, 0.5, slope + 0.3 * (n1 - 0.5)));
  rocky = max(rocky, open * (1.0 - smoothstep(3.0, 9.0, vTown.y + 5.0 * n1)) * (1.0 - smoothstep(2.0, 5.0, vTown.w)));
  rocky *= 1.0 - 0.95 * steps;
  // Above its foot, the hill across the water from Lambi is under scrub: little rock shows.
  float lee = (1.0 - smoothstep(840.0, 900.0, q.x)) * smoothstep(4860.0, 4920.0, q.y) * (1.0 - smoothstep(5850.0, 6100.0, q.y)) * smoothstep(8.0, 24.0, vP.y);
  rocky *= 1.0 - 0.85 * lee; c = mix(c, bush * (0.9 + 1.1 * n2), lee * (0.35 + 0.45 * smoothstep(0.3, 0.6, uneven)));
  float bare = 0.0;
  if (rocky > 0.01) {
    // The same rock at two sizes: joints a hand wide close by, faces as tall as a house from afar, bent to unequal sizes and paler with distance.
    float far = smoothstep(25.0, 160.0, d), big = 7.0; Matter r = Matter(vec3(1.0), N, vec3(0.9, 0.85, 0.0));
    if (far < 0.99) r = rock(sea > 0.5 ? COAST : CLIFF, vP, P1, P2, N, 1.5); { float veil = 1.0 - 0.7 * smoothstep(120.0, 450.0, d); Matter t = rock(CLIFF, (vP + 7.0 * vec3(bent - q1, n0 * 9.0).xzy / 9.0) / big, P1 / big, P2 / big, N, 1.8); r = Matter(r.c * mix(vec3(1.0), t.c, (0.5 + 0.5 * far) * veil), normalize(r.n + 1.5 * veil * t.n), vec3(r.m.r * t.m.r, r.m.g, 0.0)); }
    // Rust belongs to ochre rock, not to grey or black.
    float ochre = smoothstep(1.25, 1.7, vStrand.r / max(vStrand.b, 0.001));
    vec3 stone = mix(broken, mix(vStrand, vStrand * mix(vec3(0.6), vec3(0.72, 0.52, 0.45), ochre), smoothstep(0.55, 0.75, n0 * 0.6 + n1 * 0.4)), sea * 0.75); stone = mix(stone, vec3(0.3, 0.26, 0.215), 0.7 * sea * (1.0 - smoothstep(0.8, 3.0, vP.y)) * smoothstep(0.15, 0.3, vStrand.r));
    // Psili Ammos: the foot of the headland is dark where the sea wets it.
    stone *= mix(1.0, 0.45, (1.0 - smoothstep(150.0, 210.0, length(q - vec2(-1650.0, -5080.0)))) * (1.0 - smoothstep(0.8, 3.5, vP.y + 1.5 * (n1 - 0.5))));
    float t = smoothstep(0.25 - 0.22 * close, 0.75 + 0.22 * close, rocky + (0.5 * (dot(r.c, vec3(0.333)) - 1.0) + close * (0.9 * (t1 - 0.5) + 0.9 * (t03 - 0.5) + 0.5 * (t01 - 0.5))) * (1.0 - rocky * rocky)); bare = t; mt = blend(mt, r, t); r.c = pow(r.c, vec3(1.9));
    // Beds dipping through the face, some rusty, and gullies running down it.
    float bed = nn(vec2(vP.y * 0.9 + 0.22 * q.x + 0.12 * q.y + 2.5 * n0, 0.06 * q.y)), gully = nn(vec2(0.2 * (q.x + q.y) + n1, 0.03 * vP.y)) * 0.6 + 0.4 * nn(vec2(0.55 * (q.x - q.y), 0.08 * vP.y));
    stone *= mix(1.0, (0.68 + 0.5 * smoothstep(0.3, 0.6, bed)) * (0.6 + 0.5 * smoothstep(0.3, 0.55, gully)), smoothstep(0.35, 0.7, slope) * (1.0 - bay));
    // There, outcrops in sun and shade instead of beds.
    stone *= mix(1.0, 0.5 + 0.9 * smoothstep(0.3, 0.7, 0.6 * nn(q * 0.11 + vec2(0.0, 0.14 * vP.y)) + 0.4 * nn(q * 0.37)), bay);
    r.c = mix(r.c, vec3(0.55 + 0.75 * nn(q * 0.23 + 5.0 + 0.2 * vP.y)), 0.85 * bay * far); stone = mix(stone, stone * vec3(1.05, 0.72, 0.5), 0.6 * ochre * sea * smoothstep(0.55, 0.75, n0 * 0.7 + bed * 0.3)); c = mix(c, stone * mix(vec3(dot(r.c, vec3(0.333))), r.c, 0.4), t);
  }
  // The hill over Grikos: even red-brown under fine dark scrub, small grey stones, faint terrace lines.
  float red = (1.0 - smoothstep(380.0, 600.0, distance(q, vec2(250.0, -2000.0)))) * hill * smoothstep(60.0, 140.0, d); if (red > 0.01) {
    c = mix(c, earth * mt.c * vec3(0.78, 0.88, 0.86) * (0.8 + 0.4 * n2), 0.88 * red);
    vec3 b = discs(q1 + 71.0, 3.0, 1.0); c = mix(c, bush * (0.4 + 0.4 * b.z), red * b.x * SEEN(1.2));
    b = discs(q2 + 29.0, 1.9, 0.6); c = mix(c, bush * 0.6, red * b.x * SEEN(0.8));
    b = discs(q2 + 13.0, 3.6, 0.28); c = mix(c, broken * (1.3 + 0.7 * b.z), red * b.x * SEEN(1.0));
    // Grey rock stands out along the crest.
    b = discs(q1 + 37.0, 7.0, 0.55); c = mix(c, broken * (1.2 + 0.8 * b.z) * (0.6 + 0.8 * smoothstep(0.0, 0.5, b.y)), red * b.x * smoothstep(62.0, 82.0, vP.y + 14.0 * (n1 - 0.5)) * SEEN(2.0));
    c *= 1.0 - 0.3 * red * (1.0 - smoothstep(0.3, 0.9, abs(off))) * smoothstep(0.4, 0.6, nn(q1 * 0.02 + 90.0)) * min(1.0, 1.2 / max(px, 0.01)); }
  // Grit of 1 to 3 cm bedded in the earth, laid on the plane the ground faces most, thicker where rock comes out.
  float strewn = fine * close * (1.0 - bare) * (1.0 - smoothstep(0.5, 1.0, vTown.w)); if (strewn > 0.01) {
    vec3 T = X, B = Z, W = abs(N); vec2 along = q; if (W.x > W.y && W.x > W.z) { T = -Z; B = vec3(0.0, 1.0, 0.0); along = vP.zy; } else if (W.z > W.y) { B = vec3(0.0, 1.0, 0.0); along = vP.xy; }
    for (int k = 0; k < 2; k++) { float s = k == 0 ? 0.035 : 0.065, a = 0.8 * strewn * SEEN(s * 0.7); if (a < 0.01) continue; vec3 h = chips(along + 5.0 * float(k), s, (k == 0 ? 0.3 : 0.16) + 0.3 * smoothstep(0.5, 0.7, t5) + 0.45 * smoothstep(0.03, 0.4, rocky)); if (h.z < 0.0) continue;
      vec3 n = normalize(N + 1.1 * (T * h.x + B * h.y)); float t = a * smoothstep(0.0, 0.25, h.z); c = mix(c * (1.0 - 0.45 * a * (1.0 - t)), mix(c, broken, 0.6) * (0.75 + 0.7 * hh(floor((along + 5.0 * float(k)) / s) + 41.0)) * (0.85 + 0.3 * t01), t); mt.n = normalize(mix(mt.n, n, t)); } }
  // Seen from across that bay, its hill is broad soft patches of olive-grey scrub and ochre soil, rock only towards the crest.
  float soft = bay * smoothstep(9.0, 20.0, vP.y) * smoothstep(250.0, 420.0, d) * (1.0 - smoothstep(64.0, 86.0, vP.y));
  if (soft > 0.01) { float patchy = smoothstep(0.34, 0.56, 0.65 * nn(q * 0.019 + 3.0) + 0.35 * nn(q * 0.055)), grain = 0.55 * nn(q * 0.45) + 0.45 * nn(q * 1.1 + 7.0);
    vec3 patches = mix(vec3(0.27, 0.165, 0.055), vec3(0.11, 0.085, 0.026), patchy); patches *= 1.0 - 0.5 * smoothstep(0.55, 0.75, grain) * (0.35 + 0.65 * patchy);
    c = mix(c, patches * (0.85 + 0.3 * n1), soft); mt.n = normalize(mix(mt.n, N, soft)); }
  // Small pale stones in the light, thick under its crest and thinning downhill.
  float stony = bay * smoothstep(22.0, 62.0, vP.y) * smoothstep(250.0, 420.0, d);
  // Ochre grey like their ground, each dark on its downhill side; gathered under the crest.
  vec2 uphill = normalize(vec2(-N.x, N.z) + 0.0001);
  for (int k = 0; k < 3; k++) { if (stony < 0.01) break; float s = k == 0 ? 1.8 : k == 1 ? 3.3 : 6.4, many = (k == 0 ? 0.34 : k == 1 ? 0.24 : 0.12) * stony * stony * (0.08 + 2.2 * smoothstep(0.38, 0.7, nn(q * 0.035 + 9.0)));
    vec2 at = (k == 1 ? q2 : q1) + 91.0 + 31.0 * float(k) + 2.5 * vec2(nn(q * 0.21), nn(q * 0.21 + 17.0)), up = k == 1 ? mat2(0.28, 0.96, -0.96, 0.28) * uphill : mat2(0.8, 0.6, -0.6, 0.8) * uphill;
    vec3 b = discs(at, s, many), under = discs(at + up * s * 0.2, s, many);
    c = mix(c, c * 0.45, 0.8 * under.x * (1.0 - b.x)); c = mix(c, mix(c * 1.6, vec3(0.33, 0.27, 0.185), 0.45) * (0.75 + 0.35 * smoothstep(0.0, 0.5, b.y)) * (0.8 + 0.4 * b.z), 0.9 * b.x); }
  // Stubble in straw yellow strips along the slope under the houses.
  float stubble = bay * (1.0 - smoothstep(110.0, 175.0, distance(q, vec2(-515.0, 2290.0)))) * smoothstep(3.0, 6.0, vP.y) * (1.0 - smoothstep(34.0, 44.0, vP.y));
  if (stubble > 0.01) { float rows = vP.y / 7.0 + 0.5 * nn(q * 0.025) + 0.12 * nn(q * 0.11);
    c = mix(c, vec3(0.48, 0.32, 0.085) * (0.6 + 0.5 * nn(q * 0.6) + 0.35 * nn(q * 0.09)), 0.8 * stubble * smoothstep(0.1, 0.18, fract(rows)) * (1.0 - smoothstep(0.55, 0.65, fract(rows))) * step(0.35, nn(q * 0.03 + 31.0))); }
  // Strand: trodden sand or pebbles in the colour of that beach, a band of wet brown shingle at the water.
  // Dark spots of the photo part the sand inland, but for the sands drawn by outline, 30 m wide or more.
  float strand = (vTown.w > 1.0 ? 1.0 - smoothstep(vTown.w * 0.75, vTown.w * 1.1, vTown.y + 3.0 * (n1 - 0.5)) : 0.0) * smoothstep(0.1, 0.2, lum + (vTown.w > 9.0 ? 1.0 : 0.4) * (1.0 - smoothstep(4.0, 14.0, vTown.y)) + step(29.0, vTown.w)) * open * (1.0 - rocky); strand *= 1.0 - smoothstep(0.2, 0.34, slope);
  float south = 1.0 - smoothstep(90.0, 100.0, length(q - vec2(-215.0, -3290.0))), vagia = 1.0 - smoothstep(190.0, 200.0, length(q - vec2(790.0, 3010.0))), meloi = 1.0 - smoothstep(170.0, 200.0, length(q - vec2(-735.0, 935.0)));
  if (strand > 0.01) {
    float stones = smoothstep(0.35, 0.65, vTown.z + 0.3 * (n1 - 0.5)); Matter s;
    // Vagia: bare sand between the pebbles and the water, narrower towards the far end; stones thin out into it.
    if (vagia > 0.0) stones *= 1.0 - vagia * (1.0 - smoothstep(-2.0, 3.0, vTown.y - 6.0 + 3.5 * smoothstep(720.0, 860.0, q.x) + 3.0 * (nn(q * 0.3) - 0.5) + 1.2 * (nn(q * 1.7) - 0.5))) * (1.0 - vagia * smoothstep(13.0, 19.0, vTown.y + 7.0 * (nn(q * 0.17) - 0.5))); if (stones < 0.99) s = trodden(sandy(q, g1, g2, X, Z, N), q, smoothstep(2.2, 4.2, vTown.y + 1.6 * nn(q * 0.6)) * (1.0 - 1.6 * vTown.z) * mix(0.35, 1.0, smoothstep(0.25, 0.6, nn(q * 0.23 + 2.0))) * mix(1.0, 0.4, smoothstep(9.0, 15.0, vTown.y)) * (1.0 - smoothstep(0.03, 0.22, max(length(g1), length(g2))))); if (stones > 0.01) { Matter t = pebbly(q, g1, g2, N, n1); t.c *= mix(0.5, 1.0, smoothstep(3.0, 15.0, d) + 1.0 - smoothstep(0.62, 0.7, vTown.z)); if (stones > 0.99) s = t; else s = blend(s, t, stones); }
    // At Agriolivado the damp band is narrow, plain brown, darker at the very edge; at Meloi narrower still, the dry sand a tone darker and greyer.
    float plain = 1.0 - smoothstep(280.0, 300.0, length(q - vec2(-720.0, 2110.0))), brown = (1.0 - smoothstep(0.8, 2.6, vTown.y + 1.2 * n1)) * (1.0 - meloi), damp = (1.0 - smoothstep(0.0, 0.2, vTown.z)) * (1.0 - smoothstep(2.3, 2.9, vTown.y + 1.2 * plain + 1.7 * meloi + 1.3 * nn(q * 0.45) + 0.3 * nn(q * 2.1))) * smoothstep(-1.2, 0.0, vTown.y) * (1.0 - 0.85 * smoothstep(17.0, 23.0, vTown.w));
    // The sand of Grikos is brown in a narrow band where the water reaches it.
    float grikos = 1.0 - smoothstep(400.0, 420.0, length(q - vec2(-125.0, -2115.0))); vec3 dry = vStrand * mix(vec3(1.0), vec3(0.68, 0.47, 0.3), (1.0 - smoothstep(0.8, 1.7, vTown.y + 0.6 * n1)) * grikos * 0.7);
    // Its sand is coarse: grain and small pebbles, the sand's own ripples faint.
    if (grikos > 0.0) { s.c = mix(s.c, vec3(1.0), 0.6 * grikos); vec3 b = discs(q, 0.22, 0.65); dry *= mix(1.0, 0.62 + 0.76 * nn(q * 8.0), grikos * SEEN(0.12)) * mix(1.0, 0.35 + 1.15 * b.z, b.x * grikos * SEEN(0.18)); }
    // The flat of Psili Ammos: ochre in uneven patches, paler where people walk.
    if (vTown.w > 17.0 && vTown.z < 0.05) dry *= mix(vec3(0.84, 0.80, 0.74), vec3(1.08), smoothstep(0.25, 0.75, 0.6 * nn(q * 0.07 + 4.0) + 0.4 * nn(q * 0.31))) * (1.0 + 0.34 * tracks(q));
    // Vagia: pebbles lighter and warmer, sand a little darker and warmer than they are, damp at the water; south of Petra cream, with a loose line of red-brown pebbles along the water.
    dry *= mix(vec3(1.0), mix(vec3(0.90, 0.80, 0.66) * mix(vec3(1.0), vec3(0.85, 0.72, 0.60), 1.0 - smoothstep(0.8, 2.0, vTown.y + 0.8 * n1)), vec3(1.26, 1.17, 1.02), stones), vagia); if (south > 0.0) dry *= mix(vec3(1.0), mix(vec3(1.3, 1.23, 1.07), vec3(0.76, 0.61, 0.48) * (0.75 + 0.5 * nn(q * 6.0)), (1.0 - smoothstep(0.4, 1.1, vTown.y + 0.8 * (nn(q * 0.8) - 0.5))) * smoothstep(0.3, 0.5, nn(q * 9.0))), south);
    vec3 bed = dry * mix(vec3(1.0), vec3(0.8, 0.75, 0.55), 0.3 * brown) * mix(vec3(1.0), mix(mix(vec3(0.86, 0.60, 0.28), vec3(0.80, 0.71, 0.58) * mix(0.72, 1.0, smoothstep(0.1, 0.9, vTown.y + 0.5 * n1)), plain), vec3(0.76, 0.74, 0.71), meloi), damp); c = mix(c, bed * s.c * (0.88 + 0.24 * n1), strand); mt = blend(mt, s, strand);
    // Lambi: single white, ochre and rust stones among the grey.
    float odd = strand * stones * (1.0 - smoothstep(300.0, 450.0, distance(q, vec2(900.0, 4950.0)))) * SEEN(0.22);
    // One disc to a cell, three in ten of them coloured.
    if (odd > 0.01) { vec2 o = (q + 3.0) / 0.11, i = floor(o); float k = hh(i + 17.0); if (k < 0.3) c = mix(c, (k < 0.135 ? vec3(0.75, 0.74, 0.7) : k < 0.216 ? vec3(0.45, 0.25, 0.07) : vec3(0.3, 0.07, 0.035)) * (0.8 + 0.3 * n2), odd * (1.0 - smoothstep(0.3, 0.42, length(fract(o) - 0.5 - 0.4 * vec2(k * 3.3 - 0.5, fract(k * 37.0) - 0.5))))); }
  }
  // Worn paving between the houses of a village.
  // The yards of Chora lie in the warm slabs of its lanes, those of the other villages in browner stone.
  float paved = vTown.x * (1.0 - smoothstep(60.0, 260.0, d)) * smoothstep(0.35, 0.55, vTown.x * 0.7 + 0.3 * n1); if (paved > 0.01) { Matter t = laid(PAVE, q, g1, g2, X, Z, N, 1.0); c = mix(c, mix(uMean[int(PAVE)], vec3(0.323, 0.248, 0.196), smoothstep(400.0, 430.0, length(q - vec2(-1300.0, -1620.0)))) * t.c, paved); mt = blend(mt, t, paved); }
  // Wet at the edge of the water: darker and glossy, less so on a broad beach of pale sand; red shingle turns dark, not orange.
  float cala = 1.0 - smoothstep(200.0, 320.0, length(q - vec2(-110.0, -2235.0))), wet = (1.0 - smoothstep(0.16 - 0.08 * cala, 0.4 - 0.2 * cala, vP.y)) * (1.0 - smoothstep(1.5, 2.6, vTown.y + 1.0 - smoothstep(280.0, 300.0, length(q - vec2(-720.0, 2110.0))) + 1.2 * (1.0 - smoothstep(170.0, 200.0, length(q - vec2(-735.0, 935.0)))))); c *= mix(vec3(1.0), mix(mix(vec3(0.42, 0.39, 0.28), vec3(0.33, 0.33, 0.36), smoothstep(0.75, 1.0, vTown.z) * smoothstep(0.45, 0.58, 1.0 - vStrand.b / max(vStrand.r, 0.01))), vec3(0.62, 0.57, 0.47), max(max(max(south, vagia), 1.0 - smoothstep(170.0, 200.0, length(q - vec2(-735.0, 935.0)))), smoothstep(17.0, 23.0, vTown.w) * (1.0 - smoothstep(0.0, 0.2, vTown.z)))), wet * (1.0 - 0.45 * cala)); c = mix(c, vec3(dot(c, vec3(0.333))) * vec3(1.25, 1.0, 0.68), 0.8 * cala * wet); c *= 1.0 + 0.5 * cala * smoothstep(0.015, 0.035, vP.y) * (1.0 - smoothstep(0.06, 0.09, vP.y)); gGloss = mix(mt.m.g, 0.45, wet); gShade = mt.m.r; gDull = 1.0 - 0.85 * wet; gN = mt.n;
  // The islet off Vagia: scrub on its flat top, ochre where it falls to the sea.
  float crown = (1.0 - smoothstep(110.0, 160.0, length(q - vec2(1125.0, 2800.0)))) * smoothstep(5.0, 9.0, vP.y + 3.0 * (nn(q * 0.06) - 0.5)) * open; c = mix(c, vec3(0.055, 0.072, 0.02) * (0.7 + 0.6 * nn(q * 0.4)), 0.85 * crown);
  // The bank at the west end of Vagia: rust earth and stones above the beach.
  float rust = (1.0 - smoothstep(22.0, 23.5, length(q - vec2(704.0, 3015.0)) + 9.0 * (nn(q * 0.23) - 0.5) + 4.0 * (nn(q * 1.1) - 0.5))) * smoothstep(0.55, 1.1, vP.y) * open;
  if (rust > 0.0) { vec2 g = mat2(0.8, 0.6, -0.6, 0.8) * q; vec3 earth = mix(vec3(0.19, 0.078, 0.028), vec3(0.26, 0.135, 0.06), smoothstep(0.3, 0.7, 0.5 * nn(q * 1.9) + 0.5 * nn(g * 5.3))) * (0.7 + 0.6 * nn(g * 23.0)); float pebble = smoothstep(0.74, 0.82, nn(g * 12.0 + 7.0)); c = mix(c, mix(earth, vec3(0.31, 0.21, 0.12), 0.8 * pebble), 0.95 * rust); }
  // Vagia: a red-brown band of weed where the water reaches the strand.
  float weedvagia = (1.0 - smoothstep(130.0, 160.0, length(q - vec2(800.0, 3025.0)))) * (1.0 - smoothstep(1.2, 2.8, vTown.y + 1.4 * (nn(q * 0.6) - 0.5))) * smoothstep(-0.05, 0.5, vTown.y) * open; c = mix(c, vec3(0.19, 0.075, 0.028) * (0.6 + 0.8 * nn(q * 3.0)), 0.8 * weedvagia);
  diffuseColor.rgb = clamp(c, 0.0, 0.85);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gGloss, 0.2, 1.0);').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz);').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gShade; reflectedLight.indirectSpecular *= gShade * gDull;');
  };
  return m;
}

export const chunks = new Map();
let overview, wholeBox;
// Phones hold the photos at half size.
const SMALL = matchMedia('(pointer: coarse)').matches, SIDE = halved.ground || lean ? 512 : 1024;
// Nodes between two vertices of a far chunk; side of a tile in cells; spacings of a tile by its distance; depth (m) of the skirts that close the joints.
const COARSE = 4, TILE = 50, SPACINGS = [[1, SMALL ? 260 : 420], [2, SMALL ? 600 : 1000], [5, 1e9]], SKIRT = 9;
const plans = new Map();
// Triangles of a tile (i, j) of a grid of W x W vertices, one vertex in `s`, with its skirts.
export function tilePlan(W, tile, i, j, s) {
  const key = [W, tile, i, j, s].join(); if (plans.has(key)) return plans.get(key);
  const out = [], A = i * tile, B = j * tile, E = A + tile, F = B + tile, lines = (W - 1) / tile + 1, side = W * W, at = (u, v) => v * W + u;
  for (let v = B; v < F; v += s) for (let u = A; u < E; u += s) { const a = at(u, v), b = at(u + s, v), c = at(u, v + s), d = at(u + s, v + s); out.push(a, b, c, b, d, c); }
  const hem = (a, b, c, d) => out.push(a, b, c, b, d, c, a, c, b, b, c, d);
  for (const n of [j, j + 1]) for (let u = A; u < E; u += s) hem(at(u, n * tile), at(u + s, n * tile), side + n * W + u, side + n * W + u + s);
  for (const n of [i, i + 1]) for (let v = B; v < F; v += s) hem(at(n * tile, v), at(n * tile, v + s), side + (lines + n) * W + v, side + (lines + n) * W + v + s);
  const plan = new Uint16Array(out); plans.set(key, plan); return plan;
}
// Give a chunk its vertices, one node in `s`; near chunks (s = 1) are then cut into tiles by `refine`.
function* moulding(c, s) {
  const [x0, , y0] = world.bounds, n = world.chunk / world.step / s, W = n + 1, tile = s === 1 ? TILE : n, lines = n / tile + 1, count = W * W + 2 * lines * W, X = c.cx * world.chunk, Y = c.cy * world.chunk, i0 = (X - x0) / world.step, j0 = (Y - y0) / world.step, unit = world.step * s;
  const pos = new Float32Array(3 * count), nor = new Float32Array(3 * count), tw = new Float32Array(4 * count), st = new Uint8Array(4 * count), far = 1 + Math.ceil(20 / unit), built = [];
  for (let j = 0; j * far <= n + far; j++) for (let i = 0; i * far <= n + far; i++) built.push(town(X + i * far * unit, Y + j * far * unit));
  yield;
  const wide = Math.floor((n + far) / far) + 1, homes = (i, j) => { const u = i / far, v = j / far, a = Math.floor(u), b = Math.floor(v), k = b * wide + a, f = u - a, g = v - b; return (built[k] * (1 - f) + built[k + 1] * f) * (1 - g) + ((built[k + wide] ?? 0) * (1 - f) + (built[k + wide + 1] ?? 0) * f) * g; };
  // Paused every few points, a whole row being longer than a frame can spare.
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    if (i % 24 === 0) yield;
    const k = j * W + i, I = i0 + i * s, J = j0 + j * s, dx = (node(I - s, J) - node(I + s, J)) / (2 * unit), dy = (node(I, J - s) - node(I, J + s)) / (2 * unit), l = Math.sqrt(dx * dx + dy * dy + 1), x = X + i * unit, y = Y + j * unit, off = world.shore[Math.min(world.ny - 1, J) * world.nx + Math.min(world.nx - 1, I)] / 10;
    pos[3 * k] = x; pos[3 * k + 1] = node(I, J); pos[3 * k + 2] = -y; nor[3 * k] = dx / l; nor[3 * k + 1] = 1 / l; nor[3 * k + 2] = -dy / l; tw[4 * k] = homes(i, j); tw[4 * k + 1] = off;
    const b = beach(x, y), tone = b[0] > 1 ? b[2] : shoreRock(x, y); tw[4 * k + 2] = b[1]; tw[4 * k + 3] = b[0];
    st[4 * k] = tone >> 16; st[4 * k + 1] = tone >> 8 & 255; st[4 * k + 2] = tone & 255; if (off > 4) st[4 * k + 3] = 255 * craggy(x, y);
  }
  const hem = (to, from) => { for (let q = 0; q < 3; q++) { pos[3 * to + q] = pos[3 * from + q] - (q === 1 ? SKIRT : 0); nor[3 * to + q] = nor[3 * from + q]; } for (let q = 0; q < 4; q++) { tw[4 * to + q] = tw[4 * from + q]; st[4 * to + q] = st[4 * from + q]; } };
  for (let a = 0; a < lines; a++) for (let u = 0; u < W; u++) { hem(W * W + a * W + u, a * tile * W + u); hem(W * W + (lines + a) * W + u, u * W + a * tile); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('town', new THREE.BufferAttribute(tw, 4)); g.setAttribute('strand', new THREE.BufferAttribute(st, 4, true)); g.computeBoundingSphere();
  if (s > 1) g.setIndex(new THREE.BufferAttribute(tilePlan(W, tile, 0, 0, 1), 1));
  // Tiles lying wholly on the deep bed are left to the sea.
  yield; c.dry = []; if (s === 1) for (let b = 0; b < n / tile; b++) for (let a = 0; a < n / tile; a++) { let top = -99; for (let v = 0; v <= tile; v++) for (let u = 0; u <= tile; u++) top = Math.max(top, pos[3 * ((b * tile + v) * W + a * tile + u) + 1]); if (top > -2.5) c.dry.push([a, b]); }
  c.cut = ''; c.m.geometry.dispose(); c.m.geometry = g; if (s === 1) refineChunk(c, ...seen);
}
const seen = [0, 0];
const mould = (c, s) => { for (const _ of moulding(c, s)); };
// Near chunks being moulded a few points per frame, nearest first; their coarse shape stays in view meanwhile.
const works = new Map();
export const shaping = () => works.size;
export function mouldOn(ms) {
  const t = performance.now(), far = c => chunkDist(c, ...seen);
  while (works.size) { const c = [...works.keys()].reduce((m, q) => far(q) < far(m) ? q : m), work = works.get(c); while (!work.next().done) if (performance.now() - t > ms) return; works.delete(c); }
}
function refineChunk(c, x, y) {
  const side = TILE * world.step, W = world.chunk / world.step + 1, pick = c.dry.map(([a, b]) => { const u = c.cx * world.chunk + (a + .5) * side, v = c.cy * world.chunk + (b + .5) * side, d = Math.hypot(Math.max(0, Math.abs(x - u) - side / 2), Math.max(0, Math.abs(y - v) - side / 2)); return SPACINGS.find(([, r]) => d < r)[0]; });
  const cut = pick.join(''); if (c.cut === cut) return; c.cut = cut;
  const parts = c.dry.map(([a, b], k) => tilePlan(W, TILE, a, b, pick[k])), all = new Uint16Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; }
  reindex(c.m.geometry, new THREE.BufferAttribute(all, 1)); c.m.visible = all.length > 0;
}
// The tiles of the near chunks follow the walker: every node close by, fewer farther off.
function refine(x, y) { seen[0] = x; seen[1] = y; for (const c of chunks.values()) if (c.near && !works.has(c)) refineChunk(c, x, y); }
export function buildTerrain(scene) {
  overview = texture('world/island.jpg', undefined, halved.island ? [1000, 1500] : undefined); overview.colorSpace = THREE.SRGBColorSpace; overview.anisotropy = 8;
  const [x0, x1, y0, y1] = world.bounds; wholeBox = new THREE.Vector4(x0, y0, x1 - x0, y1 - y0);
  for (const [cx, cy] of world.chunks) {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), groundMaterial(overview, wholeBox)); m.receiveShadow = true; m.name = 'ground'; /* Its matter is the dearest: drawn after all that hides it. */ m.renderOrder = 1; scene.add(m);
    const c = {cx, cy, m, near: false, x: cx * world.chunk + world.chunk / 2, y: cy * world.chunk + world.chunk / 2, parts: null}; chunks.set(cx + '_' + cy, c); mould(c, COARSE);
  }
}
// Distance from a point to the square of a chunk.
const chunkDist = (c, x, y) => { const s = world.chunk / 2; return Math.hypot(Math.max(0, Math.abs(x - c.x) - s), Math.max(0, Math.abs(y - c.y) - s)); };
// Photo of a chunk, decoded beside the main thread so that its upload is short.
// Photos on their way to the card, a strip of rows per frame: one sent whole holds a frame for 40 ms.
const pouring = [], ROWS = 128, strip = new THREE.Box2(), row = new THREE.Vector2();
export function pour(renderer) {
  while (pouring[0] && !pouring[0].wanted()) { const {to, done} = pouring.shift(); done(to); }
  const next = pouring[0]; if (!next) return; const {to, from, done} = next, {width: w, height: h} = from.image;
  if (!next.y) { to.source.dataReady = false; to.needsUpdate = true; renderer.initTexture(to); }
  // The smaller copies are made with the last strip.
  const y = next.y, end = Math.min(h, y + ROWS); to.generateMipmaps = end === h; strip.min.set(0, y); strip.max.set(w, end); renderer.copyTextureToTexture(from, to, strip, row.set(0, y));
  // The card holds the photo now: on a phone the decoded copy, megabytes outside the script's heap, is given back.
  next.y = end; if (end === h) { pouring.shift(); if (PHONE) from.image.close?.(); done(to); }
}
// The same photo where the browser cannot decode it so: drawn upside down on a canvas.
async function drawnOver(url) {
  const im = await picture(url), c = document.createElement('canvas'), g = c.getContext('2d'), side = SMALL || lean ? SIDE : im.naturalWidth; c.width = c.height = side; g.translate(0, side); g.scale(1, -1); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, side, side); return c;
}
async function photo(url, wanted) {
  const t = new THREE.Texture(await decoded(await (await get(url)).blob(), true, (SMALL || lean) && [SIDE, SIDE]) ?? await drawnOver(url));
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const from = new THREE.Texture(t.image); return new Promise(done => pouring.push({to: t, from, y: 0, wanted, done}));
}
const drain = t => { t.dispose(); t.image.close?.(); };
// Chunks coming near get their photo and `fill` adds their trees and roads; those left behind give them back.
export function streamChunks(x, y, fill, drop) {
  refine(x, y); let turn = true;
  // Those underfoot at once, the others one at each call, nearest first, so that no frame waits for all.
  for (const [d, c] of [...chunks.values()].map(c => [chunkDist(c, x, y), c]).sort((a, b) => a[0] - b[0])) {
    if (d < NEAR && !c.near) {
      if (d > 150) { if (!turn) continue; turn = false; }
      c.near = true; if (d > 150) works.set(c, moulding(c, 1)); else mould(c, 1);
      photo(`world/chunks/${c.cx}_${c.cy}.jpg`, () => c.near).then(t => {
        if (!c.near || c.photo) return drain(t);
        c.photo = t; const u = c.m.material.userData.u; u.uMap.value = t; u.uBox.value = new THREE.Vector4(c.cx * world.chunk, c.cy * world.chunk, world.chunk, world.chunk);
      }).catch(e => console.warn(e));
      fill(c);
    } else if (d <= 150 && works.has(c)) { for (const _ of works.get(c)); works.delete(c); refineChunk(c, x, y);
    } else if (d > NEAR + 500 && c.near) {
      c.near = false; works.delete(c); mould(c, COARSE); const u = c.m.material.userData.u; u.uMap.value = overview; u.uBox.value = wholeBox;
      if (c.photo) { drain(c.photo); c.photo = null; }
      drop(c);
    }
  }
}
// Whether the ground within `reach` of a spot has its full shape and its photo.
export const ready = (x, y, reach = 500) => [...chunks.values()].every(c => chunkDist(c, x, y) > reach || c.near && c.photo && !works.has(c));
// Neighbouring islands on the horizon, hazy.
export function buildHorizon(scene) {
  const A = world.around, pos = [], idx = [];
  for (let j = 0; j < A.ny; j++) for (let i = 0; i < A.nx; i++) pos.push(A.x0 + i * A.step, world.far[j * A.nx + i] > 1 ? world.far[j * A.nx + i] : -30, -(A.y0 + j * A.step));
  for (let j = 0; j < A.ny - 1; j++) for (let i = 0; i < A.nx - 1; i++) {
    const a = j * A.nx + i, b = a + 1, c = a + A.nx, d = c + 1; if (Math.max(world.far[a], world.far[b], world.far[c], world.far[d]) < 2) continue; idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({color: 0x655c4c})); m.name = 'horizon'; scene.add(m);
}
