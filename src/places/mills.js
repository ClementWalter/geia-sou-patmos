// The three windmills on the ridge of Chora: rubble towers in ochre mortar, low cones of grey boards,
// wheels of twelve bare spars on red beams stayed by ropes to a bowsprit, a yard of pale gravel on a long low base, field walls, the stump of a fourth mill.
import * as THREE from 'three';
import {Kit, rgb, along, round} from '../kit.js';
import {nearby, fieldstone} from '../blocks.js';
import {matter} from '../materials.js';
import {world, onRoad, ground, addSolid, hash, inPoly, segDist, ramp} from '../world.js';

const PI = Math.PI, TAU = 2 * PI;
// Bearings, radians clockwise from north: the wheels face the summer wind, the doors are in the lee.
export const WIND = 300 * PI / 180, DOOR = 232 * PI / 180, SPARS = 12, REACH = 5.6;
// North, middle, south: place, foot radius, height of the wall.
export const MILLS = [[-1077.7, -1448], [-1086, -1460.4], [-1093, -1474]];
export const SIZES = [{r: 2.85, h: 5.6}, {r: 3.05, h: 6.1}, {r: 3.35, h: 7.2}];
const STUMP = [-1113.4, -1491.6];
export const WALLS = [[[-1066, -1436], [-1065.2, -1459.6], [-1079, -1462]], [[-1080.4, -1465.4], [-1083.2, -1475.8], [-1082.6, -1489], [-1085.4, -1502]], [[-1107.5, -1481.5], [-1120, -1483.5], [-1122.5, -1494]], [[-1119, -1498], [-1106, -1498.5], [-1103.5, -1489]]];
export const claims = b => MILLS.some(([x, y]) => Math.hypot(b.x - x, b.y - y) < 8);
// The hilltop is bare gravel, trodden round the mills.
export const clear = [[[-1122, -1494], [-1112, -1505], [-1097, -1508], [-1083, -1502], [-1080, -1463], [-1067, -1459], [-1068, -1440], [-1084, -1435.5], [-1096, -1435], [-1109, -1440.5], [-1117.5, -1454], [-1122, -1472]], ...MILLS.map(([x, y]) => round(x, y, 7.5, 16)), round(...STUMP, 3.2, 12)];
const TIMBER = rgb(0x5f4636), DOORS = rgb(0x74522f), CANVAS = [.84, .77, .66], ROPE = [.34, .27, .2], BOARD = [1.52, 2.16, 2.68];

// Shift of the uv (m, whole tiles) that marks a wall of packed stones for `masonry`.
const PACKED = 880;
// Round wall of rubble standing at z, uneven, with openings {b: bearing, z, w, h} cut through; uv in metres round the tower.
export function tower(sheet, x, y, z, r0, r1, h, holes = [], seed = 0, packed = false, cap = 0) {
  const mid = (r0 + r1) / 2, angles = new Set(Array.from({length: 72}, (_, k) => k * TAU / 72)), rows = new Set(Array.from({length: Math.ceil(h / .3) + 1}, (_, k) => k * h / Math.ceil(h / .3))), wrap = a => ((a % TAU) + TAU) % TAU;
  for (const o of holes) { for (const s of [-1, 1]) angles.add(wrap(o.b + s * o.w / 2 / mid)); rows.add(o.z); rows.add(o.z + o.h); }
  // The eaves' shade: a sharp edge `cap` metres under the top.
  if (cap) { rows.add(h - cap); rows.add(h - cap - .03); }
  const sorted = s => [...s].sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1] > 1e-4), A = [...sorted(angles)], Z = sorted(rows); A.push(A[0] + TAU);
  // Tiles close on themselves round the tower.
  const n = A.length, span = 2 * PI * mid, at = sheet.p.length / 3, wobble = (a, v) => { const k = Math.round(wrap(a) * mid / .5), e = o => (hash(k, Math.round(v / .3), seed + o) - .5) * .07; return holes.some(o => Math.abs(Math.atan2(Math.sin(a - o.b), Math.cos(a - o.b))) * mid < o.w / 2 + .3 && v > o.z - .3 && v < o.z + o.h + .3) ? 0 : e(0); };
  for (const v of Z) for (const a of A) {
    const r = r0 + (r1 - r0) * v / h + wobble(a, v), damp = .78 + .22 * Math.min(1, v / 1.6), k = hash(Math.round(wrap(a) * 5), Math.round(v * 1.2), seed + 3) * .16 + .9, l = Math.hypot(1, (r0 - r1) / h);
    sheet.p.push(x + r * Math.sin(a), z + v, -(y + r * Math.cos(a))); sheet.n.push(Math.sin(a) / l, (r0 - r1) / h / l, -Math.cos(a) / l); const lit = damp * k * (cap && v > h - cap - .01 ? .42 : 1); sheet.c.push(lit, lit, lit); sheet.uv.push(-a / TAU * span + (packed ? PACKED : 0), v);
  }
  for (let j = 0; j + 1 < Z.length; j++) for (let i = 0; i + 1 < n; i++) {
    const a = (A[i] + A[i + 1]) / 2, v = (Z[j] + Z[j + 1]) / 2; if (holes.some(o => Math.abs(Math.atan2(Math.sin(a - o.b), Math.cos(a - o.b))) * mid < o.w / 2 && v > o.z && v < o.z + o.h)) continue;
    const p = at + j * n + i; sheet.i.push(p, p + n, p + 1, p + 1, p + n, p + n + 1);
  }
}

// Rubble drowned in sandy mortar: separate dark grey, brown and few ochre stones, from a hand to two feet across, faint beds behind.
export function masonry() {
  // A strength of relief of its own keeps this material apart from the shared rubble.
  const m = matter('rubble', {vertexColors: true, scale: 4.4, relief: 1.22}), laid = m.onBeforeCompile; if (m.userData.stones) return m; m.userData.stones = true;
  m.onBeforeCompile = (s, r) => {
    laid(s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      vec3 dice(vec2 c) { return fract(sin(vec3(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)), dot(c, vec2(419.2, 371.9)))) * 43758.5453); }
      // Cover (x) and tone (y) of the stones at q, in cells, a \`share\` of which holds one; \`rag\` frays their outline.
      vec2 stones(vec2 q, float rag, float share) {
        vec2 best = vec2(0.0); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 c = floor(q) + vec2(i, j); vec3 h = dice(c), k = dice(c + 57.0); if (k.x > share) continue; float r = 0.09 + 0.5 * h.z * h.z * h.z, t = (k.y - 0.5) * 1.2; vec2 d = q - c - 0.25 - 0.5 * h.xy; d = mat2(cos(t), -sin(t), sin(t), cos(t)) * d; d.y *= 1.1 + 0.6 * k.z;
          float l = pow(pow(abs(d.x), 2.6) + pow(abs(d.y), 2.6), 1.0 / 2.6) + rag, w = fwidth(q.x) + 0.035, s = 1.0 - smoothstep(r - w, r + w, l); if (s > best.x) best = vec2(s, k.z); }
        return best; }
      // Pale stones in uneven courses: tone (x) and the paler joint between them (y).
      vec2 courses(vec2 p, float gap) {
        p += 0.05 * vec2(sin(p.y * 9.0 + 2.0 * sin(p.x * 3.1)), sin(p.x * 7.0 + 1.5 * sin(p.y * 4.3))); float row = floor(p.y / 0.29), v = fract(p.y / 0.29), w = 0.42 + 0.22 * dice(vec2(row, 3.0)).x, x = p.x / w + dice(vec2(row, 9.0)).y, u = fract(x), cell = floor(x);
        float e = min(min(u, 1.0 - u) * w, min(v, 1.0 - v) * 0.29), soft = fwidth(p.x) + 0.012; return vec2(dice(vec2(cell, row)).z, 1.0 - smoothstep(gap, 1.5 * gap + soft, e)); }`)
      .replace('#include <map_fragment>', `vec3 grain = texture2D(map, vMapUv).rgb, mean = textureLod(map, vMapUv, 12.0).rgb; float light = dot(grain, vec3(0.333)) / dot(mean, vec3(0.333)); vec2 metres = vMapUv * 4.4; float packed = step(440.0, metres.x); metres.x -= 880.0 * packed;
        float rag = 0.09 * (light - 1.0) + 0.045 * sin(metres.x * 23.0 + 3.0 * sin(metres.y * 17.0)) + 0.035 * sin(metres.y * 31.0 + 2.0 * sin(metres.x * 19.0));
        float clump = 0.5 + 0.5 * sin(metres.x * 2.3 + 2.2 * sin(metres.y * 1.6)) * sin(metres.y * 1.9 + 1.4 * sin(metres.x * 1.1));
        vec2 big = stones(metres / vec2(0.66, 0.54), rag, 0.3 + 0.6 * clump), low = stones(metres / vec2(0.3, 0.25) + 7.3, 1.4 * rag, 0.15 + 0.55 * (1.0 - clump)), st = big.x > 0.5 * low.x ? big : low, bed = courses(metres, 0.03);
        float patchy = 0.5 + 0.25 * sin(metres.x * 1.3 + 2.0 * sin(metres.y * 0.9)) + 0.25 * sin(metres.y * 2.1 + 1.7 * sin(metres.x * 1.7));
        vec3 mortar = mean * mix(vec3(1.0), grain / mean, 0.6) * mix(vec3(1.02, 0.98, 0.92), vec3(1.28, 1.24, 1.18), patchy) * (0.95 + 0.07 * bed.x + 0.07 * bed.y);
        vec3 kind = st.y < 0.45 ? vec3(0.44, 0.43, 0.46) : st.y < 0.8 ? vec3(0.62, 0.44, 0.36) : vec3(1.0, 0.82, 0.6), stone = mean * kind * (0.8 + 0.5 * fract(st.y * 17.0)) * (0.4 + 0.6 * light);
        vec2 bond = courses(metres * 1.25 + 3.1, 0.012); float hue = fract(bond.x * 7.3); vec3 brown = hue < 0.4 ? vec3(0.72, 0.58, 0.47) : hue < 0.7 ? vec3(0.92, 0.77, 0.6) : hue < 0.88 ? vec3(0.56, 0.5, 0.47) : vec3(0.8, 0.55, 0.42);
        vec3 field = mean * mix(brown * (0.8 + 0.4 * bond.x) * (0.3 + 0.7 * light), vec3(0.95, 0.87, 0.75) * (0.6 + 0.4 * light), 0.7 * bond.y);
        field = mix(field, stone, 0.65 * big.x) * (0.86 + 0.24 * patchy);
        diffuseColor.rgb *= mix(mix(mortar, stone, 0.92 * st.x) * vec3(1.04, 1.02, 0.99), field * vec3(0.91, 0.95, 1.02), packed);`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * mix(mix(0.3, 0.75, st.x), 0.85, packed);'));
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
  const N = 12, C = 18, P = (q, k, o = 0) => { const a = (k + .5) * TAU / N, r = R * (1 - q); return [x + r * Math.sin(a), y + r * Math.cos(a), z + rise * (q + .12 * q * (1 - q)) + o]; };
  for (let j = 0; j < C; j++) for (let k = 0; k < N; k++) {
    const t = .7 + .45 * hash(k, j, seed), c = BOARD.map(v => v * t), a = P(j / C, k + 1, .05), b = P(j / C, k, .05), u = P((j + 1.1) / C > 1 ? 1 : (j + 1.1) / C, k), v = P((j + 1.1) / C > 1 ? 1 : (j + 1.1) / C, k + 1);
    kit.poly('wood', j === C - 1 ? [a, b, u] : [a, b, u, v], c); kit.poly('wood', [P(j / C, k + 1, j ? 0 : -.08), P(j / C, k, j ? 0 : -.08), b, a], c.map(e => e * .5));
  }
  // Ends of single planks stand out of the eaves by a hand or less.
  for (let k = 0; k < N; k++) for (let e = 0; e < 5; e++) {
    const out = -.17 * hash(5 * k + e, 3, seed + 1) / R, mix = (q, t, o) => { const a = P(q, k, o), b = P(q, k + 1, o); return a.map((v, i) => v + (b[i] - v) * t); }, t0 = e / 5 + .012, t1 = (e + 1) / 5 - .012, c = BOARD.map(v => v * (.7 + .4 * hash(5 * k + e, 4, seed)));
    const a = mix(out, t0, .06), b = mix(out, t1, .06), u = mix(.05, t0, .06), v = mix(.05, t1, .06), low = p => [p[0], p[1], p[2] - .05];
    kit.poly('wood', [b, a, u, v], c); kit.poly('wood', [low(b), low(a), a, b], c.map(v => v * .5)); kit.poly('wood', [low(a), low(b), low(v), low(u)], c.map(v => v * .4));
  }
  kit.flat('wood', Array.from({length: N}, (_, k) => P(0, k).slice(0, 2)).reverse(), z - .08, [.8, .75, .7], true); kit.geo('wood', new THREE.ConeGeometry(.14, .22, 8), BOARD, x, y, z + rise + .06);
}

function mill(kit, thin, sheet, i) {
  const [x, y] = MILLS[i], {r, h} = SIZES[i], r1 = r * .92, around = round(x, y, r, 8).map(p => ground(...p)), z = Math.max(...around, ground(x, y)), deep = z - Math.min(...around) + .6, at = b => r + (r1 - r) * b / h, door = {b: DOOR, z: deep + .08, w: .98, h: 1.95}, win = {b: DOOR - .04, z: deep + h - 1.75, w: .72, h: .9}, back = {b: DOOR + PI * .8, z: deep + h - 1.9, w: .55, h: .7};
  tower(sheet, x, y, z - deep, r + .03, r1, h + deep, [door, win, back], 90 + i * 7, i < 2, .38);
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
  kit.drum('wood', x, y, z + h, r1 + .04, r1 + .04, .2, [.8, .72, .66], 36); roof(kit, x, y, z + h + .14, r1 + .66, 2.65 * r / 3.35, 40 + i);
  // The south mill, nearest to the yard, carries the widest wheel.
  const k = r / 3.35, wide = i === 2 ? 1.08 : 1, hub = [x + Math.sin(WIND) * (r1 + 1.35), y + Math.cos(WIND) * (r1 + 1.35), z + h + .12]; wheel(kit, thin, hub, .13 + i * .17, (.55 + .45 * k) * wide, 2 * r1 + 1.75);
  addSolid(round(x, y, r + .05, 14), z + h + 2);
  return z;
}

// Long low base of the yard, from the west of the south mill round its front to the foot of the middle one.
export const BASE = [...Array.from({length: 13}, (_, k) => [280 - k * 14, 5.2]).map(([b, r]) => [MILLS[2][0] + r * Math.sin(b * PI / 180), MILLS[2][1] + r * Math.cos(b * PI / 180)]), [-1086.4, -1470.2], [-1084.1, -1465.8]];
// Two courses of small rounded stones under one of larger pale ones, on a core in shade; posts and slack ropes on its first `roped` metres.
function base(kit, thin, roped = 9) {
  const tones = [[1.12, .98, .66], [.95, .84, .61], [1.06, .88, .57], [.7, .62, .48]], HIGH = .52; let gone = 0, last = null;
  for (let i = 0; i + 1 < BASE.length; i++) {
    const a = BASE[i], b = BASE[i + 1], {l, d, n} = along(a, b), at = (t, o = 0) => [a[0] + d[0] * t + n[0] * o, a[1] + d[1] * t + n[1] * o], turn = Math.atan2(d[1], d[0]);
    for (const c of [0, 1, 2]) for (let t = 0, k = 0; t < l - .05; k++) { const h = e => hash(k + 40 * i, 7 * c + e, 92), w = Math.min(c === 2 ? .3 + .2 * h(1) : .17 + .22 * h(1), l - t), tall = c === 2 ? .27 : .22, [x, y] = at(t + w / 2, .06 * (h(2) - .5)), r = .1;
      kit.geo('boulder', fieldstone(r, 1 + k + 60 * i + 7 * c), tones[Math.floor(h(6) * (c === 2 ? 3 : 4))].map(v => v * (.88 + .24 * h(7))), x, y, ground(x, y) + [.05, .2, .385][c] + .03 * (h(4) - .5), {ry: turn + .3 * (h(5) - .5), rz: .16 * (h(8) - .5), s: [w * 1.18 / (2 * r), tall * 1.2 / (2 * r), (.42 + .08 * h(3)) / (2 * r)]}); t += w; }
    { const N = Math.ceil(l / .7); for (let k = 0; k < N; k++) { const [x, y] = at((k + .5) * l / N); kit.box('boulder', x, y, ground(x, y) - .4, l / N + .04, .25, .8, turn, [.42, .38, .33]); } }
    addSolid([at(0, .22), at(0, -.22), at(l, -.22), at(l, .22)], Math.max(ground(...a), ground(...b)) + HIGH);
    if (gone < roped) { const [x, y] = a, z = ground(x, y) + HIGH - .05, top = [x, y, z + .95]; bar(kit, 'wood', [x, y, z], top, .04, .035, [.9, .7, .6], 7);
      if (last) for (const o of [0, -.38]) { let p = [last[0], last[1], last[2] - .06 + o]; for (let q = .2; q < 1.01; q += .2) { const e = [0, 1, 2].map(v => last[v] + (top[v] - last[v]) * q); e[2] += o - .06 - .3 * q * (1 - q); bar(thin, 'wood_paint', p, e, .014, .014, [.5, .42, .32], 4); p = e; } } last = top; }
    gone += l;
  }
}

// Dry stone wall along a line, following the ground, its cope uneven and limewashed.
function fence(kit, line, seed, high = .78) {
  const CAP = [[1, 0], [.86, .1], [.45, .17], [-.45, .17], [-.86, .1], [-1, 0]], LIMED = [.84, .82, .79];
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1], {l, d, n} = along(a, b), N = Math.ceil(l / .7), Q = k => { const t = k * l / N, u = a[0] + d[0] * t, v = a[1] + d[1] * t, w = .27 + .06 * hash(k, i, seed), z = ground(u, v); return {at: (s, h) => [u + n[0] * w * s, v + n[1] * w * s, z + h], t: high + .1 * (hash(k, i, seed + 1) - .5)}; };
    for (let k = 0; k < N; k++) { const p = Q(k), q = Q(k + 1), c = [0, 1, 2].map(e => [.8, .84, 1.24][e] * (.86 + .28 * hash(k, i, seed + 2)));
      kit.poly('rubble', [p.at(1, -.5), q.at(1, -.5), q.at(1, q.t), p.at(1, p.t)], c); kit.poly('rubble', [q.at(-1, -.5), p.at(-1, -.5), p.at(-1, p.t), q.at(-1, q.t)], c);
      for (let e = 0; e + 1 < CAP.length; e++) { const [s0, h0] = CAP[e], [s1, h1] = CAP[e + 1]; kit.poly('limewash', [p.at(s0, p.t + h0), q.at(s0, q.t + h0), q.at(s1, q.t + h1), p.at(s1, p.t + h1)], LIMED); }
      if (!k) kit.poly('rubble', [p.at(-1, -.5), p.at(1, -.5), ...CAP.map(([s, h]) => p.at(s, p.t + h))], c); if (k === N - 1) kit.poly('rubble', [q.at(1, -.5), q.at(-1, -.5), ...[...CAP].reverse().map(([s, h]) => q.at(s, q.t + h))], c); }
    addSolid([[a[0] + n[0] * .3, a[1] + n[1] * .3], [a[0] - n[0] * .3, a[1] - n[1] * .3], [b[0] - n[0] * .3, b[1] - n[1] * .3], [b[0] + n[0] * .3, b[1] + n[1] * .3]], Math.max(ground(...a), ground(...b)) + high);
  }
}

// The trodden top of the hill: outline of the bare gravel.
export const YARD = [[-1126, -1496], [-1113, -1508], [-1097, -1511], [-1082, -1505], [-1080, -1463], [-1067, -1459], [-1067, -1437], [-1084, -1435], [-1096, -1434.5], [-1110, -1440], [-1119, -1453], [-1127, -1476]];
// How bare a point is: 1 on the yard, fading over some metres beyond its uneven edge.
export function bare(x, y) {
  const out = inPoly(x, y, YARD) ? 0 : Math.min(...YARD.map((p, i) => segDist(x, y, p, YARD[(i + 1) % YARD.length])));
  return ramp(9, 1, out + 2.2 * Math.sin(x * .55 + 1.7 * Math.sin(y * .31)) * Math.sin(y * .47 + x * .13));
}
// How much gravel lies at a point: none on a road. Needs the roads of the world, `bare` does not.
export const laid = (x, y) => onRoad(x, y, .25) ? 0 : bare(x, y);
// Crumbs of stone from 1 to 4 cm on a ground laid by its place in the world, a few of them orange, lit from one side; gone where they fall under a pixel.
function crumbs(m) {
  if (m.userData.crumbs) return; m.userData.crumbs = true; const laidDown = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    laidDown.call(m, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      vec4 crumbDice(vec2 c) { return fract(sin(vec4(dot(c, vec2(12.7, 31.1)), dot(c, vec2(26.9, 18.3)), dot(c, vec2(41.9, 37.1)), dot(c, vec2(7.3, 53.7)))) * 4375.85); }
      // Factor on the colour of the ground from the crumbs of one size, a \`share\` of the cells of \`wide\` metres holding one.
      vec3 crumb(vec2 p, float wide, float share) {
        vec2 q = p / wide, c = floor(q); float px = max(fwidth(q.x), fwidth(q.y)), seen = 1.0 - smoothstep(0.25, 0.7, px); if (seen <= 0.0) return vec3(1.0); vec4 h = crumbDice(mod(c, 911.0)), k = crumbDice(mod(c, 911.0) + 61.0); if (k.x > share) return vec3(1.0);
        float r = 0.12 + 0.2 * h.z, a = 6.28 * h.w; vec2 d = fract(q) - 0.36 - 0.28 * h.xy; vec2 e = mat2(cos(a), -sin(a), sin(a), cos(a)) * d; e.y *= 1.0 + 0.6 * k.y; float l = max(abs(e.x) + 0.45 * abs(e.y), abs(e.y) + 0.35 * abs(e.x)), body = 1.0 - smoothstep(r - px, r + px, l), shade = 1.0 - smoothstep(r, 1.5 * r + px, length(d - 0.3 * r));
        vec3 tone = k.z < 0.09 ? vec3(1.12, 0.78, 0.5) : k.z < 0.4 ? vec3(0.62, 0.58, 0.54) : k.z < 0.75 ? vec3(0.88, 0.82, 0.74) : vec3(1.16, 1.14, 1.1); tone *= 0.9 - 0.35 * clamp(dot(d, vec2(0.7)) / r, -1.0, 1.0);
        return mix(vec3(1.0), mix(vec3(1.0 - 0.35 * shade), tone, body), seen); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= crumb(vPlace.xz, 0.05, 0.4) * crumb(vPlace.xz + 3.7, 0.11, 0.3);`);
  };
  m.customProgramCacheKey = () => key + 'crumbs';
}
// Pale gravel laid on the triangles of the relief, a finger above it, transparent towards its edge.
export function gravel() {
  const CUT = 4, d = world.step / CUT, [x0, , y0] = world.bounds, X = YARD.map(p => p[0]), Y = YARD.map(p => p[1]), snap = (v, o, up) => o + (up ? Math.ceil : Math.floor)((v - o) / world.step) * world.step;
  const a = snap(Math.min(...X) - 12, x0), b = snap(Math.max(...X) + 12, x0, 1), c = snap(Math.min(...Y) - 12, y0), e = snap(Math.max(...Y) + 12, y0, 1), W = Math.round((b - a) / d) + 1, H = Math.round((e - c) / d) + 1, p = [], n = [], col = [], i = [];
  for (let j = 0; j < H; j++) for (let k = 0; k < W; k++) {
    const x = a + k * d, y = c + j * d, N = new THREE.Vector3(ground(x - 2, y) - ground(x + 2, y), 4, ground(x, y + 2) - ground(x, y - 2)).normalize(), patch = .5 + .5 * Math.sin(x * .23 + 2 * Math.sin(y * .17)) * Math.sin(y * .29 + 1.3 * Math.sin(x * .11)), t = .74 + .3 * patch;
    p.push(x, ground(x, y) + .03, -y); n.push(N.x, N.y, N.z); col.push(t * 1.24, t * 1.16, t * 1.04, laid(x, y));
    if (k + 1 < W && j + 1 < H) { const q = j * W + k; if (Math.max(laid(x, y), laid(x + d, y), laid(x, y + d), laid(x + d, y + d)) > 0) i.push(q, q + 1, q + W, q + 1, q + W + 1, q + W); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(i);
  // A strength of relief of its own keeps this transparent material apart from the shared sand.
  const m = matter('sand', {vertexColors: true, world: true, relief: 1.21}); m.transparent = true; m.depthWrite = false; crumbs(m);
  const mesh = new THREE.Mesh(g, m); mesh.name = 'gravel'; mesh.receiveShadow = true; return mesh;
}
// Loose stones over the yard.
function litter(kit) {
  for (let k = 0; k < 3600; k++) {
    const x = -1130 + 66 * hash(k, 1, 71), y = -1514 + 82 * hash(k, 2, 71), b = laid(x, y), h = hash(k, 3, 71); if (b < .05 || MILLS.some(([u, v]) => Math.hypot(x - u, y - v) < 4.4) || Math.hypot(x - STUMP[0], y - STUMP[1]) < 3) continue;
    const z = ground(x, y); const r = .018 + .15 * hash(k, 4, 71) ** 7, t = .8 + .5 * hash(k, 5, 71); kit.geo('boulder', fieldstone(r, k), [t, t * .95, t * .88], x, y, z + r * .25, {ry: 6 * h, rx: h / 2, s: [1.3, .7, 1]});
  }
}

export function build(scene) {
  const kit = new Kit(), thin = new Kit(), sheet = {p: [], n: [], c: [], uv: [], i: []}; MILLS.forEach((_, i) => mill(kit, thin, sheet, i));
  base(kit, thin);
  WALLS.forEach((l, i) => fence(kit, l, 20 + i));
  // The stump: a ring of wall round a dark floor.
  { const [x, y] = STUMP, z = ground(x, y) - .8; tower(sheet, x, y, z, 2.6, 2.5, 3, [{b: DOOR, z: .8, w: .9, h: 1.7}], 60); kit.skin('fieldstone', round(x, y, 1.85, 24).reverse(), z, round(x, y, 1.85, 24).reverse(), z + 3); const I = round(x, y, 1.85, 24), O = round(x, y, 2.52, 24); I.forEach((p, k) => { const j = (k + 1) % 24; kit.poly('fieldstone', [[...O[k], z + 3], [...O[j], z + 3], [...I[j], z + 3], [...p, z + 3]]); }); addSolid(round(x, y, 2.6, 12), z + 3); }
  const g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', sheet.p, 3], ['normal', sheet.n, 3], ['color', sheet.c.map((v, i) => v * [1.1, 1.18, 1.5][i % 3]), 3], ['uv', sheet.uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); g.setIndex(sheet.i);
  const rubble = new THREE.Mesh(g, masonry()); rubble.castShadow = rubble.receiveShadow = true;
  const small = new Kit(); litter(small); const group = kit.meshes(); group.add(gravel(), nearby(small, [-1095, -1470, 204], 130), rubble, nearby(thin, [-1086, -1462, 208], 220)); group.name = 'mills'; scene.add(group); return group;
}
