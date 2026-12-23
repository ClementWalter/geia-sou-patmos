// The three windmills on the ridge of Chora: rubble towers in ochre mortar, low cones of grey boards,
// wheels of twelve bare spars on red beams stayed by ropes to a bowsprit, a kerbed yard of pale gravel, field walls, the stump of a fourth mill.
import * as THREE from 'three';
import {Kit, rgb, along, round} from '../kit.js';
import {nearby} from '../blocks.js';
import {matter} from '../materials.js';
import {world, onRoad, ground, addSolid, hash, inPoly, segDist, ramp} from '../world.js';

const PI = Math.PI, TAU = 2 * PI;
// Bearings, radians clockwise from north: the wheels face the summer wind, the doors are in the lee.
export const WIND = 300 * PI / 180, DOOR = 232 * PI / 180, SPARS = 12, REACH = 5.6;
// North, middle, south: place, foot radius, height of the wall.
export const MILLS = [[-1077.7, -1448], [-1086, -1462.5], [-1093, -1474]];
export const SIZES = [{r: 2.85, h: 5.6}, {r: 3.05, h: 6.1}, {r: 3.35, h: 7.2}];
const STUMP = [-1113.4, -1491.6];
export const WALLS = [[[-1066, -1436], [-1065.2, -1459.6], [-1079, -1462]], [[-1080, -1466], [-1082, -1476.5], [-1081, -1490], [-1084, -1503]], [[-1107.5, -1481.5], [-1120, -1483.5], [-1122.5, -1494]], [[-1119, -1498], [-1106, -1498.5], [-1103.5, -1489]]];
export const claims = b => MILLS.some(([x, y]) => Math.hypot(b.x - x, b.y - y) < 8);
// The hilltop is bare gravel, trodden round the mills.
export const clear = [[[-1121, -1487], [-1098, -1496], [-1083, -1492], [-1080, -1463], [-1067, -1459], [-1068, -1440], [-1084, -1435.5], [-1096, -1435], [-1109, -1440.5], [-1117.5, -1454], [-1122, -1472]], ...MILLS.map(([x, y]) => round(x, y, 7.5, 16)), round(...STUMP, 3.2, 12)];
const TIMBER = rgb(0x5f4636), DOORS = rgb(0xb86a30), CANVAS = [.84, .77, .66], ROPE = [.34, .27, .2], BOARD = [.95, 1.35, 1.9];

// Round wall of rubble standing at z, uneven, with openings {b: bearing, z, w, h} cut through; uv in metres round the tower.
export function tower(sheet, x, y, z, r0, r1, h, holes = [], seed = 0) {
  const mid = (r0 + r1) / 2, angles = new Set(Array.from({length: 72}, (_, k) => k * TAU / 72)), rows = new Set(Array.from({length: Math.ceil(h / .3) + 1}, (_, k) => k * h / Math.ceil(h / .3))), wrap = a => ((a % TAU) + TAU) % TAU;
  for (const o of holes) { for (const s of [-1, 1]) angles.add(wrap(o.b + s * o.w / 2 / mid)); rows.add(o.z); rows.add(o.z + o.h); }
  const sorted = s => [...s].sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1] > 1e-4), A = [...sorted(angles)], Z = sorted(rows); A.push(A[0] + TAU);
  // Tiles close on themselves round the tower.
  const n = A.length, span = 2 * PI * mid, at = sheet.p.length / 3, wobble = (a, v) => { const k = Math.round(wrap(a) * mid / .5), e = o => (hash(k, Math.round(v / .3), seed + o) - .5) * .07; return holes.some(o => Math.abs(Math.atan2(Math.sin(a - o.b), Math.cos(a - o.b))) * mid < o.w / 2 + .3 && v > o.z - .3 && v < o.z + o.h + .3) ? 0 : e(0); };
  for (const v of Z) for (const a of A) {
    const r = r0 + (r1 - r0) * v / h + wobble(a, v), damp = .78 + .22 * Math.min(1, v / 1.6), k = hash(Math.round(wrap(a) * 5), Math.round(v * 1.2), seed + 3) * .16 + .9, l = Math.hypot(1, (r0 - r1) / h);
    sheet.p.push(x + r * Math.sin(a), z + v, -(y + r * Math.cos(a))); sheet.n.push(Math.sin(a) / l, (r0 - r1) / h / l, -Math.cos(a) / l); sheet.c.push(damp * k, damp * k, damp * k); sheet.uv.push(-a / TAU * span, v);
  }
  for (let j = 0; j + 1 < Z.length; j++) for (let i = 0; i + 1 < n; i++) {
    const a = (A[i] + A[i + 1]) / 2, v = (Z[j] + Z[j + 1]) / 2; if (holes.some(o => Math.abs(Math.atan2(Math.sin(a - o.b), Math.cos(a - o.b))) * mid < o.w / 2 && v > o.z && v < o.z + o.h)) continue;
    const p = at + j * n + i; sheet.i.push(p, p + n, p + 1, p + 1, p + n, p + n + 1);
  }
}

// Rubble drowned in mortar: the photographed wall, quietened, with scattered dark field stones of a hand to a foot across.
export function masonry() {
  // A strength of relief of its own keeps this material apart from the shared rubble.
  const m = matter('rubble', {vertexColors: true, scale: 4.4, relief: 1.22}), laid = m.onBeforeCompile; if (m.userData.stones) return m; m.userData.stones = true;
  m.onBeforeCompile = (s, r) => {
    laid(s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      vec3 dice(vec2 c) { return fract(sin(vec3(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)), dot(c, vec2(419.2, 371.9)))) * 43758.5453); }
      // Cover (x) and tone (y) of the stones at q, in cells; \`rag\` frays their outline.
      vec2 stones(vec2 q, float rag) {
        vec2 best = vec2(0.0); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 c = floor(q) + vec2(i, j); vec3 h = dice(c), k = dice(c + 57.0); if (k.x > 0.55) continue; float r = 0.17 + 0.3 * h.z * h.z, t = (k.y - 0.5) * 1.2; vec2 d = q - c - 0.25 - 0.5 * h.xy; d = mat2(cos(t), -sin(t), sin(t), cos(t)) * d; d.y *= 1.1 + 0.6 * k.z;
          float l = pow(pow(abs(d.x), 2.6) + pow(abs(d.y), 2.6), 1.0 / 2.6) + rag, w = fwidth(q.x) + 0.035, s = 1.0 - smoothstep(r - w, r + w, l); if (s > best.x) best = vec2(s, k.z); }
        return best; }
      // Pale stones in uneven courses: tone (x) and the paler joint between them (y).
      vec2 courses(vec2 p) {
        p += 0.05 * vec2(sin(p.y * 9.0 + 2.0 * sin(p.x * 3.1)), sin(p.x * 7.0 + 1.5 * sin(p.y * 4.3))); float row = floor(p.y / 0.27), v = fract(p.y / 0.27), w = 0.36 + 0.16 * dice(vec2(row, 3.0)).x, x = p.x / w + dice(vec2(row, 9.0)).y, u = fract(x), cell = floor(x);
        float e = min(min(u, 1.0 - u) * w, min(v, 1.0 - v) * 0.27), soft = fwidth(p.x) + 0.012; return vec2(dice(vec2(cell, row)).z, 1.0 - smoothstep(0.018, 0.03 + soft, e)); }`)
      .replace('#include <map_fragment>', `vec3 grain = texture2D(map, vMapUv).rgb, mean = textureLod(map, vMapUv, 12.0).rgb; float light = dot(grain, vec3(0.333)) / dot(mean, vec3(0.333)); vec2 metres = vMapUv * 4.4;
        vec2 st = stones(metres / vec2(0.44, 0.36), 0.05 * (light - 1.0) + 0.03 * sin(metres.x * 23.0 + 3.0 * sin(metres.y * 17.0)));
        vec2 bed = courses(metres); vec3 mortar = mean * mix(vec3(1.0), grain / mean, 0.45) * mix(mix(vec3(0.84, 0.82, 0.8), vec3(1.16, 1.1, 1.0), bed.x), vec3(1.26, 1.25, 1.24), 0.8 * bed.y), stone = mean * mix(vec3(0.5, 0.46, 0.44), vec3(0.86, 0.72, 0.58), st.y * st.y) * (0.55 + 0.45 * light);
        diffuseColor.rgb *= mix(mortar, stone, 0.88 * st.x);`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * mix(0.3, 0.75, st.x);'));
  };
  m.customProgramCacheKey = () => 'masonry'; return m;
}

// Straight round bar between two points {x east, y north, z up}.
function bar(kit, name, a, b, r0, r1, col, n = 6) {
  const d = new THREE.Vector3(b[0] - a[0], b[2] - a[2], a[1] - b[1]), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, n, 1, false);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); kit.geo(name, g, col, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}
// Squared timber between two points, its wide side turned to `f`.
function beam(kit, a, b, w, t, f, col) {
  const y = new THREE.Vector3(b[0] - a[0], b[2] - a[2], a[1] - b[1]), l = y.length(), z = new THREE.Vector3(f[0], f[2], -f[1]), x = new THREE.Vector3().crossVectors(y.normalize(), z).normalize();
  kit.geo('wood_paint', new THREE.BoxGeometry(w, l, t).applyMatrix4(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y))), col, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

// Tips of the spars about a hub c, in the plane across the wind axis.
export const tips = (c, turn, reach = REACH) => Array.from({length: SPARS}, (_, s) => { const a = turn + s * TAU / SPARS, u = Math.cos(a) * reach, v = Math.sin(a) * reach; return [c[0] + Math.cos(WIND) * u, c[1] - Math.sin(WIND) * u, c[2] + v]; });
function wheel(kit, thin, hub, turn, k, back) {
  const f = [Math.sin(WIND), Math.cos(WIND), 0], off = (p, o) => [p[0] + f[0] * o, p[1] + f[1] * o, p[2]], end = off(hub, 4.7 * k), T = tips(hub, turn, REACH * k);
  bar(kit, 'wood_paint', off(hub, -back), off(hub, .9), .2, .17, TIMBER, 10); bar(kit, 'wood_paint', off(hub, .8), end, .13, .07, TIMBER, 8);
  for (let s = 0; s < SPARS; s++) {
    // Six beams run through the shaft one before the other; a spar is lashed along each arm.
    const o = (s % 6 - 2.5) * .2 + .3, t = T[s], at = (q, e = 0) => [hub[0] + (t[0] - hub[0]) * q + f[0] * (o + e), hub[1] + (t[1] - hub[1]) * q + f[1] * (o + e), hub[2] + (t[2] - hub[2]) * q], tip = at(1, .12), next = T[(s + 1) % SPARS], oo = ((s + 1) % SPARS % 6 - 2.5) * .2 + .42;
    beam(kit, at(0), at(.34), .16, .14, f, TIMBER); bar(kit, 'plaster', at(.2, .13), tip, .06, .038, CANVAS, 7);
    // Lashings, and the furled sail wound on the spar.
    for (const q of [.24, .33]) bar(kit, 'wood_paint', at(q - .006, .06), at(q + .006, .06), .16, .16, ROPE, 7);
    for (let q = .42; q < .97; q += .09) bar(kit, 'plaster', at(q, .12), at(q + .045, .12), .058, .052, CANVAS.map(v => v * (.86 + .14 * hash(s, q * 100, 5))), 6);
    bar(thin, 'wood_paint', tip, off(next, oo), .013, .013, ROPE, 3); bar(thin, 'wood_paint', tip, end, .013, .013, ROPE, 3);
    if (s % 4 === 1) bar(kit, 'wood_paint', at(.3, .05), off(hub, 3.4 * k), .05, .035, TIMBER, 6);
  }
}

// Low cone in twelve flat sides, boarded in level courses, each lapping over the one below.
function roof(kit, x, y, z, R, rise, seed) {
  const N = 12, C = 13, P = (q, k, o = 0) => { const a = (k + .5) * TAU / N, r = R * (1 - q); return [x + r * Math.sin(a), y + r * Math.cos(a), z + rise * (q + .12 * q * (1 - q)) + o]; };
  for (let j = 0; j < C; j++) for (let k = 0; k < N; k++) {
    const t = .7 + .45 * hash(k, j, seed), c = BOARD.map(v => v * t), a = P(j / C, k + 1, .05), b = P(j / C, k, .05), u = P((j + 1.1) / C > 1 ? 1 : (j + 1.1) / C, k), v = P((j + 1.1) / C > 1 ? 1 : (j + 1.1) / C, k + 1);
    kit.poly('wood', j === C - 1 ? [a, b, u] : [a, b, u, v], c); kit.poly('wood', [P(j / C, k + 1, j ? 0 : -.08), P(j / C, k, j ? 0 : -.08), b, a], c.map(e => e * .5));
  }
  kit.flat('wood', Array.from({length: N}, (_, k) => P(0, k).slice(0, 2)).reverse(), z - .08, [.8, .75, .7], true); kit.geo('wood', new THREE.ConeGeometry(.14, .22, 8), BOARD, x, y, z + rise + .06);
}

function mill(kit, thin, sheet, i) {
  const [x, y] = MILLS[i], {r, h} = SIZES[i], r1 = r * .92, around = round(x, y, r, 8).map(p => ground(...p)), z = Math.max(...around, ground(x, y)), deep = z - Math.min(...around) + .6, at = b => r + (r1 - r) * b / h, door = {b: DOOR, z: deep + .08, w: .98, h: 1.95}, win = {b: DOOR - .04, z: deep + h - 1.75, w: .72, h: .9}, back = {b: DOOR + PI * .8, z: deep + h - 1.9, w: .55, h: .7};
  tower(sheet, x, y, z - deep, r + .03, r1, h + deep, [door, win, back], 90 + i * 7);
  for (const o of [door, win, back]) {
    // Reveal, leaf and frame, square to the bearing of the opening.
    const n = [Math.sin(o.b), Math.cos(o.b)], d = [-n[1], n[0]], R = at(o.z - deep), P = (t, u, q) => [x + n[0] * q + d[0] * t, y + n[1] * q + d[1] * t, z - deep + o.z + u], w = o.w / 2, g = o.h, out = Math.sqrt(R * R - w * w) - .0, inn = R - .38, isDoor = o === door, C = isDoor ? DOORS : TIMBER;
    for (const [a, b] of [[[-w, 0], [w, 0]], [[w, 0], [w, g]], [[w, g], [-w, g]], [[-w, g], [-w, 0]]]) kit.poly('sandstone', [P(...a, out + .02), P(...a, inn), P(...b, inn), P(...b, out + .02)], [.62, .5, .38]);
    const slab = (t0, t1, u0, u1, q0, q1, c, name = 'wood_paint') => { const c0 = P((t0 + t1) / 2, u0, (q0 + q1) / 2); kit.box(name, ...c0, t1 - t0, q1 - q0, u1 - u0, Math.atan2(d[1], d[0]), c); };
    slab(-w - .16, w + .16, g, g + .15, out - .25, out + .045, [1.1, .9, .7], 'wood'); if (!isDoor) slab(-w - .08, w + .08, -.07, 0, out - .2, out + .08, [.9, .75, .6], 'sandstone');
    for (const s of [-1, 1]) slab(s < 0 ? -w : w - .09, s < 0 ? -w + .09 : w, 0, g, inn, inn + .16, C); slab(-w, w, g - .09, g, inn, inn + .16, C);
    if (isDoor) { for (let k = 0; k < 5; k++) slab(-w + .09 + k * (2 * w - .18) / 5, -w + .08 + (k + 1) * (2 * w - .18) / 5, 0, g - .09, inn, inn + .06, C.map(v => v * (.9 + .1 * hash(k, i, 4)))); for (const u of [.3, 1.5]) slab(-w + .09, w - .09, u, u + .12, inn + .06, inn + .085, C.map(v => v * .9)); slab(-.28, .28, 1.02, 1.42, inn + .05, inn + .075, [1, 1, 1], 'glass'); slab(w - .24, w - .19, .85, 1.02, inn + .06, inn + .12, [.05, .05, .05], 'metal'); }
    else { slab(-w + .09, w - .09, .02, g - .09, inn, inn + .05, [1, 1, 1], 'glass'); slab(-.025, .025, 0, g - .09, inn, inn + .1, C); slab(-w, w, g * .47, g * .47 + .05, inn, inn + .1, C); slab(-w, w, 0, .07, inn, inn + .16, C); }
    if (isDoor) slab(-w - .25, w + .25, -.5, 0, inn, out + .45, [.7, .6, .5], 'sandstone');
  }
  // Wall plate under the eaves, roof, then the shaft just above the plate.
  kit.drum('wood', x, y, z + h, r1 + .04, r1 + .04, .2, [.8, .72, .66], 36); roof(kit, x, y, z + h + .14, r1 + .5, 2.45 * r / 3.35, 40 + i);
  const k = r / 3.35, hub = [x + Math.sin(WIND) * (r1 + 1.35), y + Math.cos(WIND) * (r1 + 1.35), z + h + .12]; wheel(kit, thin, hub, .13 + i * .17, .55 + .45 * k, 2 * r1 + 1.75);
  addSolid(round(x, y, r + .05, 14), z + h + 2);
  return z;
}

// Dry-stone base round a mill, open before its door: [bearing where it starts, where it ends] and its radius.
export const BASES = SIZES.map(({r}) => ({r: r + 1.95, from: DOOR + .3, to: DOOR + TAU - .3}));
const HIGH = .62;
// Three courses of rough blocks along the base; posts and slack ropes stand on it over the bearings `rail`.
function kerb(kit, thin, [x, y], {r, from, to}, rail, seed) {
  const n = Math.round((to - from) * r / .46), P = (b, o = 0) => [x + (r + o) * Math.sin(b), y + (r + o) * Math.cos(b)], tones = [[1.3, 1.22, 1.1], [1.05, 1, .98], [1.2, 1.08, .95], [.8, .76, .74]]; let last = null;
  for (let k = 0; k < n; k++) {
    const b = from + (k + .5) * (to - from) / n, [u, v] = P(b), z = ground(u, v), t = hash(k, seed, 7);
    for (const c of [0, 1, 2]) { const e = b + (c % 2) * .24 / r, [m, q] = P(e), w = .4 - .04 * c + .05 * hash(k, seed + c, 6); kit.box('boulder', m, q, z - .3 + c * .3, .45 + .04 * t, w, c === 2 ? HIGH - .3 + .05 * (hash(k, seed, 8) - .5) : .3, -e, tones[Math.floor(hash(k, seed + 5 * c, 9) * 4)]); }
    if (k % 6 === 0) { const f = Math.min(to, b + 6 * (to - from) / n); addSolid([P(b, -.22), P(f, -.22), P(f, .22), P(b, .22)], z + HIGH); }
    if (k % 5 !== 2) continue; if (!rail.some(([p, q]) => b > p && b < q)) { last = null; continue; }
    const top = [u, v, z + 1.35]; bar(kit, 'wood', [u, v, z], top, .045, .04, [.9, .7, .6], 7);
    if (last) for (const o of [0, -.4]) { let p = [last[0], last[1], last[2] - .06 + o]; for (let s = 1; s <= 5; s++) { const q = s / 5, e = [last[0] + (u - last[0]) * q, last[1] + (v - last[1]) * q, last[2] + (top[2] - last[2]) * q - .06 + o - .6 * q * (1 - q)]; bar(thin, 'wood_paint', p, e, .018, .018, [.5, .42, .32], 4); p = e; } }
    last = top;
  }
}

// Dry stone wall along a line, following the ground, its cope uneven and limewashed.
function fence(kit, line, seed, high = .95) {
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1], {l, d, n} = along(a, b), N = Math.ceil(l / .9), Q = k => { const t = k * l / N, u = a[0] + d[0] * t, v = a[1] + d[1] * t, w = .27 + .06 * hash(k, i, seed); return {l: [u + n[0] * w, v + n[1] * w], r: [u - n[0] * w, v - n[1] * w], z: ground(u, v), t: high + .08 * (hash(k, i, seed + 1) - .5)}; };
    for (let k = 0; k < N; k++) { const p = Q(k), q = Q(k + 1), at = (s, z) => [...s, z]; kit.poly('fieldstone', [at(p.l, p.z - .5), at(q.l, q.z - .5), at(q.l, q.z + q.t), at(p.l, p.z + p.t)]); kit.poly('fieldstone', [at(q.r, q.z - .5), at(p.r, p.z - .5), at(p.r, p.z + p.t), at(q.r, q.z + q.t)]); kit.poly('limewash', [at(p.l, p.z + p.t), at(q.l, q.z + q.t), at(q.r, q.z + q.t), at(p.r, p.z + p.t)], [.8, .77, .72]);
      if (!k) kit.poly('fieldstone', [at(p.r, p.z - .5), at(p.l, p.z - .5), at(p.l, p.z + p.t), at(p.r, p.z + p.t)]); if (k === N - 1) kit.poly('fieldstone', [at(q.l, q.z - .5), at(q.r, q.z - .5), at(q.r, q.z + q.t), at(q.l, q.z + q.t)]); }
    addSolid([[a[0] + n[0] * .3, a[1] + n[1] * .3], [a[0] - n[0] * .3, a[1] - n[1] * .3], [b[0] - n[0] * .3, b[1] - n[1] * .3], [b[0] + n[0] * .3, b[1] + n[1] * .3]], Math.max(ground(...a), ground(...b)) + high);
  }
}

// The trodden top of the hill: outline of the bare gravel.
export const YARD = [[-1124, -1491], [-1112, -1500], [-1097, -1502], [-1083, -1497], [-1080, -1463], [-1067, -1459], [-1067, -1437], [-1084, -1435], [-1096, -1434.5], [-1110, -1440], [-1119, -1453], [-1127, -1476]];
// How bare a point is: 1 on the yard, fading over some metres beyond its uneven edge.
export function bare(x, y) {
  const out = inPoly(x, y, YARD) ? 0 : Math.min(...YARD.map((p, i) => segDist(x, y, p, YARD[(i + 1) % YARD.length])));
  return ramp(9, 1, out + 2.2 * Math.sin(x * .55 + 1.7 * Math.sin(y * .31)) * Math.sin(y * .47 + x * .13));
}
// How much gravel lies at a point: none on a road. Needs the roads of the world, `bare` does not.
export const laid = (x, y) => onRoad(x, y, .25) ? 0 : bare(x, y);
// Pale gravel laid on the triangles of the relief, a finger above it, transparent towards its edge.
export function gravel() {
  const CUT = 4, d = world.step / CUT, [x0, , y0] = world.bounds, X = YARD.map(p => p[0]), Y = YARD.map(p => p[1]), snap = (v, o, up) => o + (up ? Math.ceil : Math.floor)((v - o) / world.step) * world.step;
  const a = snap(Math.min(...X) - 12, x0), b = snap(Math.max(...X) + 12, x0, 1), c = snap(Math.min(...Y) - 12, y0), e = snap(Math.max(...Y) + 12, y0, 1), W = Math.round((b - a) / d) + 1, H = Math.round((e - c) / d) + 1, p = [], n = [], col = [], i = [];
  for (let j = 0; j < H; j++) for (let k = 0; k < W; k++) {
    const x = a + k * d, y = c + j * d, N = new THREE.Vector3(ground(x - 2, y) - ground(x + 2, y), 4, ground(x, y + 2) - ground(x, y - 2)).normalize(), patch = .5 + .5 * Math.sin(x * .23 + 2 * Math.sin(y * .17)) * Math.sin(y * .29 + 1.3 * Math.sin(x * .11)), t = .74 + .3 * patch;
    p.push(x, ground(x, y) + .03, -y); n.push(N.x, N.y, N.z); col.push(t * 1.23, t * 1.16, t * 1.12, laid(x, y));
    if (k + 1 < W && j + 1 < H) { const q = j * W + k; if (Math.max(laid(x, y), laid(x + d, y), laid(x, y + d), laid(x + d, y + d)) > 0) i.push(q, q + 1, q + W, q + 1, q + W + 1, q + W); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(i);
  // A strength of relief of its own keeps this transparent material apart from the shared sand.
  const m = matter('sand', {vertexColors: true, world: true, relief: 1.21}); m.transparent = true; m.depthWrite = false;
  const mesh = new THREE.Mesh(g, m); mesh.name = 'gravel'; mesh.receiveShadow = true; return mesh;
}
// Loose stones over the yard.
function litter(kit) {
  for (let k = 0; k < 1300; k++) {
    const x = -1130 + 66 * hash(k, 1, 71), y = -1506 + 74 * hash(k, 2, 71), b = laid(x, y), h = hash(k, 3, 71); if (b < .05 || MILLS.some(([u, v]) => Math.hypot(x - u, y - v) < 4.4) || Math.hypot(x - STUMP[0], y - STUMP[1]) < 3) continue;
    const z = ground(x, y); const r = .04 + .15 * hash(k, 4, 71) ** 3, t = .8 + .5 * hash(k, 5, 71); kit.geo('boulder', new THREE.IcosahedronGeometry(r, r > .08 ? 1 : 0), [t, t * .95, t * .88], x, y, z + r * .25, {ry: 6 * h, rx: h / 2, s: [1.3, .7, 1]});
  }
}

export function build(scene) {
  const kit = new Kit(), thin = new Kit(), sheet = {p: [], n: [], c: [], uv: [], i: []}; MILLS.forEach((_, i) => mill(kit, thin, sheet, i));
  MILLS.forEach((m, i) => kerb(kit, thin, m, BASES[i], [[4.35, 5.1], [2.2 + TAU, 3.85 + TAU]], 1 + i));
  WALLS.forEach((l, i) => fence(kit, l, 20 + i));
  // The stump: a ring of wall round a dark floor.
  { const [x, y] = STUMP, z = ground(x, y) - .8; tower(sheet, x, y, z, 2.6, 2.5, 3, [{b: DOOR, z: .8, w: .9, h: 1.7}], 60); kit.skin('fieldstone', round(x, y, 1.85, 24).reverse(), z, round(x, y, 1.85, 24).reverse(), z + 3); const I = round(x, y, 1.85, 24), O = round(x, y, 2.52, 24); I.forEach((p, k) => { const j = (k + 1) % 24; kit.poly('fieldstone', [[...O[k], z + 3], [...O[j], z + 3], [...I[j], z + 3], [...p, z + 3]]); }); addSolid(round(x, y, 2.6, 12), z + 3); }
  const g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', sheet.p, 3], ['normal', sheet.n, 3], ['color', sheet.c.map((v, i) => v * [1.1, 1.18, 1.5][i % 3]), 3], ['uv', sheet.uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); g.setIndex(sheet.i);
  const rubble = new THREE.Mesh(g, masonry()); rubble.castShadow = rubble.receiveShadow = true;
  const small = new Kit(); litter(small); const group = kit.meshes(); group.add(gravel(), nearby(small, [-1095, -1470, 204], 130), rubble, nearby(thin, [-1086, -1462, 208], 220)); group.name = 'mills'; scene.add(group); return group;
}
