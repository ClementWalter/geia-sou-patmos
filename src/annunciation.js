// Church of the Annunciation at Kampos: three domes behind a vaulted front, limed court wall, free-standing belfry.
import * as THREE from 'three';
import {V, ground, addSolid, onRoad, hash, eye} from './world.js';
import {Kit, box, rod, rect} from './beach.js';
import {park} from './cars.js';

// North end of the front, bearing along it to the south, width, depth of the nave, depth of the court.
export const CHURCH = {x: -703.2, y: 3264.4, a: Math.atan2(-13.2, -3.5), w: 13.66, d: 17.2, deep: 7};
const WHITE = 0xcbcdc8, DOOR = 0x5a2600, PANEL = 0x743200, DARKER = 0x2c1000, STONE = new THREE.Color(3, 2.75, 2.7), FRAME = 0xe2cdb4, BUFF = new THREE.Color(.95, .83, .94), PINK = 0xe3bfa2, DARK = 0x15181a, GATE = 6.85, WALL = 1.25, STEP = .42;

// Outline of an arched opening: middle u, foot y, width, height to the crown.
function arch(u, y, w, h) { const p = new THREE.Path(), r = w / 2; p.moveTo(u - r, y); p.lineTo(u - r, y + h - r); p.absarc(u, y + h - r, r, Math.PI, 0, true); p.lineTo(u + r, y); p.closePath(); return p; }
// Wall in the plane z = 0, its body behind, pierced by paths.
function wall(outline, holes, t) { const s = new THREE.Shape(outline.map(p => new THREE.Vector2(...p))); s.holes.push(...holes); return new THREE.ExtrudeGeometry(s, {depth: t, bevelEnabled: false, curveSegments: 10}).translate(0, 0, -t); }
const slab = (u, y, w, h, z, t = .05) => new THREE.ExtrudeGeometry(new THREE.Shape(arch(u, y, w, h).getPoints(10)), {depth: t, bevelEnabled: false}).translate(0, 0, z);
// Barrel vault with closed ends: middle, springing, length along x (or z when `deep`), half width, rise.
function vault(x, y, z, l, r, rise, deep = false) { const s = new THREE.Shape(); s.absellipse(0, 0, r, rise, 0, Math.PI); const g = new THREE.ExtrudeGeometry(s, {depth: l, bevelEnabled: false, curveSegments: 20}).translate(0, 0, -l / 2); if (!deep) g.rotateY(Math.PI / 2); return g.translate(x, y, z); }
// A shape dimmed by height, `f(y)` the share of light at each of its points.
const dim = (g, f) => { const P = g.attributes.position; return g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({length: P.count * 3}, (_, k) => f(P.getY(Math.floor(k / 3)))), 3)); };
const ease = (a, b, y) => THREE.MathUtils.smoothstep(y, a, b);
// Domes gather shade where they meet their drum.
const dome = (x, y, z, r, rise) => dim(new THREE.SphereGeometry(1, 32, 12, 0, 6.2832, 0, Math.PI / 2).scale(r, rise, r).translate(x, y, z), h => .72 + .28 * ease(y, y + rise * .55, h));
const cross = (x, y, z, h, m = 'smooth', c = WHITE, t = .13) => [[m, box(t, h, t, x, y + h / 2, z), c], [m, box(h * .62, t, t, x, y + h * .64, z), c]];

// A door of two panelled leaves in a pale stone frame, on a raised field of plaster that ends in a small cornice.
function door(u, w, h, crown) {
  const out = [['paint', box(w, h, .06, u, h / 2, .03), DOOR], ['paint', box(.035, h, .04, u, h / 2, .07), DARKER], ['aged', box(w + .4, .2, .16, u, h + .1, .06), STONE]];
  for (const s of [-1, 1]) {
    out.push(['aged', box(.2, h, .16, u + s * (w / 2 + .1), h / 2, .06), STONE], ['smooth', box(.1, crown, .06, u + s * (w / 2 + .42), crown / 2, .03), WHITE]);
    for (const [y, t] of [[.38, .5], [1.08, .62], [1.78, .52]]) out.push(['paint', box(w / 2 - .14, t, .02, u + s * w / 4, y, .062), DARKER], ['paint', box(w / 2 - .24, t - .1, .03, u + s * w / 4, y, .07), PANEL]);
  }
  for (const [y, l, t] of [[.03, .98, .12], [.1, 1.1, .2], [.16, 1.2, .27]]) out.push(['smooth', box(w + l, .065, t, u, crown + y, t / 2), WHITE]);
  return out;
}
function building({w, d}) {
  const H = 4.45, m = 6.7, out = [['smooth', box(w, H + 1.5, d, w / 2, H / 2 - .75, -d / 2), WHITE], ['smooth', box(w + .56, .13, d + .56, w / 2, H + .02, -d / 2), WHITE], ['smooth', box(w + .3, .14, d + .3, w / 2, H - .11, -d / 2), WHITE]];
  // The front, in shade under its cornice and grey with splashes at the foot.
  out.push(['smooth', dim(new THREE.PlaneGeometry(w, H, 1, 24).translate(w / 2, H / 2, .008), h => (1 - .42 * ease(H - .75, H - .15, h)) * (.82 + .18 * ease(0, .7, h))), WHITE]);
  // Barrel roof along the front, its ends rounded; low steps rise behind it to the domes.
  out.push(['smooth', vault(w / 2, H + .08, -1.6, w - 1.3, 1.45, 1.42), WHITE], ...[.65, w - .65].map(u => ['smooth', new THREE.SphereGeometry(1, 24, 12, 0, 6.2832, 0, Math.PI / 2).scale(.42, 1.42, 1.45).translate(u, H + .08, -1.6), WHITE]));
  out.push(['smooth', box(w - .5, 2, d - 5.6, w / 2, H + 1, -d / 2 - 1.3), WHITE], ['smooth', box(w - 1.3, .3, d - 6.4, w / 2, H + 2.13, -d / 2 - 1.5), WHITE]);
  // Arms of the cross under the central dome, the one to the front closed by a curved gable with a half-round light.
  const A = d - 5.4, R0 = 2.45, S = 6.3; out.push(['smooth', box(2 * R0, S - H + .2, A, m, (S + H) / 2, -4.1 - A / 2), WHITE], ['smooth', vault(m, S, -4.1 - A / 2, A, R0, 1.5, true), WHITE], ['smooth', vault(m, S + .02, -4.1, .16, R0 + .07, 1.56, true), WHITE], ['smooth', box(w - 1.6, S - H, 4.9, w / 2, (S + H) / 2, -12), WHITE], ['smooth', vault(w / 2, S, -12, w - 1.6, R0, 1.5), WHITE]);
  out.push(['smooth', slab(m, S + .3, .95, .48, -4.02, .05), 0xd6d3c6], ['glass', slab(m, S + .3, .6, .3, -3.97, .02)]);
  for (const s of [-1, 1]) { const u = m - .1 + s * 4.4, z = -7; out.push(['smooth', box(1.65, 3, 4.2, u, H + 1.25, z), WHITE], ['smooth', rod(2, 1.2, u, H + 2.35, z, 0, 0, 32), WHITE], ['smooth', dome(u, H + 2.9, z, 1.95, 1.45), WHITE], ...cross(u, H + 4.3, z, 1.15)); }
  // Octagonal drum, one face to the front, a niche with a cross-shaped slit in each.
  const R = 3.05, y = 5.6, h = 5.3, z = -12, drum = (r, t, at) => new THREE.CylinderGeometry(r, r, t, 8).rotateY(Math.PI / 8).toNonIndexed().translate(m, at, z);
  for (const [r, t, at] of [[R, h, y + h / 2], [R + .1, .12, y + h - .06], [R + .19, .12, y + h + .06]]) { const g = drum(r, t, at); g.computeVertexNormals(); out.push(['smooth', g, WHITE]); }
  for (let k = 0; k < 8; k++) for (const [kind, g, c] of [['smooth', slab(0, 8, 1, 2.2, 0, .05), WHITE], ['smooth', slab(0, 8.1, .74, 1.97, .035, .02), 0xaeb2ba], ['glass', box(.13, .92, .02, 0, 8.78, .06), DARK], ['glass', box(.42, .13, .02, 0, 8.93, .06), DARK], ['glass', box(.17, .17, .02, 0, 0, 0).rotateZ(Math.PI / 4).translate(0, 9.5, .06), DARK]]) out.push([kind, g.translate(0, 0, R * Math.cos(Math.PI / 8)).rotateY(k * Math.PI / 4).translate(m, 0, z), c]);
  out.push(['smooth', dome(m, y + h + .1, z, 2.6, 2.35), WHITE], ...cross(m, y + h + 2.4, z, 1.2));
  // The apse at the back.
  out.push(['smooth', rod(2, 4.2, m, 1.4, -d, 0, 0, 24), WHITE], ['smooth', dome(m, 3.5, -d, 2, 1), WHITE]);
  for (const u of [3.5, 11.6]) out.push(...door(u, 1, 2.1, 3.2), ['smooth', slab(u, 2.26, 1.24, .64, 0, .05), FRAME], ['glass', slab(u, 2.28, 1.02, .52, .02, .05)]);
  out.push(...door(GATE, 1.35, 2.23, 3.42), ['smooth', box(1.6, .7, .06, GATE, 2.96, .03), 0xe6e2d6]);
  return out;
}
// Limed court wall, its dark stones left bare, along x from u0 to u1.
function courtWall(u0, u1, h, seed) {
  const l = u1 - u0, out = [['lime', box(l, h + .6, .42, u0 + l / 2, h / 2 - .3, 0), WHITE], ['concrete', box(l, .26, .75, u0 + l / 2, -.05, .1), 0xd8cdbd]];
  // Broken grey-black stones in three rows, small ones between them.
  for (let r = 0; r < 3; r++) for (let u = u0 + .12 + .2 * hash(r, seed, 1), k = 0; u < u1 - .3; k++) {
    const small = hash(k, r, seed + 2) < .28, t = small ? .05 + .03 * hash(k, r, seed) : .095 + .05 * hash(k, r, seed), wide = 1.05 + .75 * hash(k, r, seed + 4), n = 7 + Math.floor(3 * hash(k, r, seed + 7)), chip = new THREE.CircleGeometry(t, n), P = chip.attributes.position; u += t * wide;
    for (let i = 1; i <= n; i++) { const f = .76 + .42 * hash(i, k, 10 * seed + r); P.setXY(i, P.getX(i) * f, P.getY(i) * f); } P.setXY(n + 1, P.getX(1), P.getY(1));
    for (const f of [-1, 1]) out.push(['rock', chip.clone().rotateZ(Math.PI / n + .5 * (hash(k, r, seed + 3) - .5)).scale(wide, 1, 1).rotateY(f > 0 ? 0 : Math.PI).translate(u, .24 + .36 * r + (small ? .16 : .08) * (hash(k, r, seed + 5) - .5), f * .214), new THREE.Color(.3, .37, .62).multiplyScalar(.28 + .5 * hash(k, r, seed + 6))]);
    u += t * wide + .025 + .06 * hash(k, r, seed + 1); }
  return out;
}
// Belfry along x from the square to the church, z = 0 on the lane and -B on the court: a thick base of pink dressed stone with a blind arch and a ledge; on it a wall of weathered stone with three open arches, the middle one wider and higher, and a pale block with one wide arch over the passage. Both end at one height.
/* Squared blocks over a face, their joints open to the wall behind. `at(s, y)` gives the point of the face; s runs from s0 to s1, y from y0 to y1.
   `holes` are arches [middle, foot, width, crown], ringed with wedge stones; `tone(s, y, k)` the shade of block k at a point. */
function blocks(at, s0, s1, y0, y1, holes, tone, seed, high = .31, long = .56) {
  const p = [], c = [], quad = (q, k) => { for (const i of [0, 1, 2, 0, 2, 3]) { p.push(...at(...q[i])); const t = tone(...q[i], k); c.push(t, t, t); } }, J = .009, RING = .2, n = Math.max(1, Math.round((y1 - y0) / high)), H = (y1 - y0) / n;
  for (let r = 0; r < n; r++) {
    const a = y0 + r * H, b = a + H, gaps = holes.filter(([, foot, , top]) => a < top + RING && b > foot).map(([m, , w, top]) => { const R = w / 2 + RING, low = Math.max(0, a + .3 * H - (top - w / 2)); return [m - Math.sqrt(Math.max(0, R * R - low * low)), m + Math.sqrt(Math.max(0, R * R - low * low))]; }).sort((g, h) => g[0] - h[0]);
    let from = s0; for (const [g0, g1] of [...gaps, [s1, s1]]) {
      const l = g0 - from, m = Math.max(1, Math.round(l / long)); let u = from; if (l > .05) for (let k = 0; k < m; k++) { const v = k === m - 1 ? g0 : from + l * (k + 1) / m + (m > 1 ? .22 * l / m * (hash(r, k, seed) - .5) + (r % 2 ? .2 : -.2) * l / m : 0); for (let q = 0; q < 3; q++) { const x0 = u + J + (v - u - 2 * J) * q / 3, x1 = u + J + (v - u - 2 * J) * (q + 1) / 3; quad([[x0, a + J], [x1, a + J], [x1, b - J], [x0, b - J]], hash(r, k, seed + 1 + Math.round(9 * from))); } u = v; }
      from = Math.max(from, g1); }
  }
  for (const [m, foot, w, top] of holes) {
    const R = w / 2, y = top - R, at2 = (e, q) => [m + q * Math.cos(e), y + q * Math.sin(e)];
    for (let k = 0; k < 9; k++) { const e = Math.PI * k / 9 + .02, f = Math.PI * (k + 1) / 9 - .02; quad([at2(f, R), at2(e, R), at2(e, R + RING - J), at2(f, R + RING - J)], hash(k, 7, seed + 3)); }
    for (let r = 0, l = Math.max(1, Math.round((y - foot) / high)); r < l; r++) for (const s of [-1, 1]) { const a = foot + (y - foot) * r / l + J, b = foot + (y - foot) * (r + 1) / l - J, x0 = m + s * R, x1 = m + s * (R + RING - J); quad(s > 0 ? [[x0, a], [x1, a], [x1, b], [x0, b]] : [[x1, a], [x0, a], [x0, b], [x1, b]], hash(r, 9 + s, seed + 4)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
// Water runs black from the top of a wall: the share of light left at s along it and `down` metres below its head.
const run = (s, down, deep) => { const k = Math.floor(s * 5), f = s * 5 - k, n = hash(k, 3, 71) * (1 - f) + hash(k + 1, 3, 71) * f; return 1 - .8 * n * (1 - ease(.1, deep * (.35 + n), down)); };
export const BELFRY = {u: 17.2, v: 7.5, l: 8, b: 1.3, pass: [5.34, 6.76]};
function belfry() {
  const B = BELFRY.b, E = BELFRY.l, L = 3.8, M = 5.06, ROSE = new THREE.Color(.5, .38, .34), CREAM = 0xa58a6a, OLD = new THREE.Color(.33, .27, .23), T = .62, back = -.15, P = .8, front = -.33, bays = [[1.38, .75, 6.64], [2.85, .96, 6.84], [4.14, .58, 6.64]], sill = L + .22;
  const out = [['buff', wall([[0, 0], [M, 0], [M, L], [0, L]], [arch(2.66, .3, .93, 3.09)], .16).translate(0, 0, .16 - B), ROSE], ['buff', box(M, L + 1, B - .16, M / 2, L / 2 - .5, (.16 - B) / 2), ROSE], ['buff', wall([[M, 0], [E, 0], [E, L - .1], [M, L - .1]], [arch(6.05, 0, 1.42, 3.19)], B), ROSE]];
  out.push(['buff', box(M + .1, .14, B + .2, M / 2 - .05, L + .05, -B / 2), OLD], ['buff', box(E - M + .1, .13, B + .16, (E + M) / 2 + .05, L - .06, -B / 2), CREAM]);
  // The arched wall rises a hand at a time towards the church.
  out.push(['buff', wall([[.43, L], [4.9, L], [4.9, 7.3], [3.4, 7.3], [3.4, 7.22], [1.9, 7.22], [1.9, 7.14], [.43, 7.14]], bays.map(([u, w, top]) => arch(u, sill, w, top - sill)), T).translate(0, 0, back), OLD]);
  for (const [u0, u1, y] of [[.33, 1.9, 7.2], [1.9, 3.4, 7.28], [3.4, 4.95, 7.36]]) out.push(['buff', box(u1 - u0, .12, T + .2, (u0 + u1) / 2, y, back - T / 2), OLD]);
  // A course at the springing of the arches, between the openings.
  for (const [u0, u1] of [[.43, 1], [1.76, 2.37], [3.33, 3.85], [4.43, 4.9]]) out.push(['buff', box(u1 - u0 + .05, .1, T + .15, (u0 + u1) / 2, 5.92, back - T / 2), OLD]);
  out.push(['buff', wall([[M, L - .05], [7.3, L - .05], [7.3, 7.14], [M, 7.14]], [arch(6.17, L, 1.37, 3.08)], P).translate(0, 0, front), CREAM], ['buff', box(7.4 - M, .12, P + .18, (7.35 + M) / 2 - .02, 7.2, front - P / 2), CREAM], ...[[M, 5.48], [6.86, 7.3]].map(([u0, u1]) => ['buff', box(u1 - u0 + .04, .1, P + .12, (u0 + u1) / 2, 5.95, front - P / 2), CREAM]));
  // Faces of dressed stone: rosy and even on the base, weathered on the old wall, pale on the block by the church.
  const F = .012, fronts = [], old = (u, y, k) => (.55 + .75 * k) * run(u, 7.3 - y, 3), rosy = (u, y, k) => (.86 + .2 * k) * run(u + 3, L - y, 1.1), pale = (u, y, k) => (.88 + .16 * k) * run(u + 7, 7.2 - y, .8);
  const face = (z, s) => (u, y) => [s > 0 ? u : -u, y, z + s * F], side = (x, s) => (u, y) => [x + s * F, y, s > 0 ? -u : u], flip = l => l.map(([m, ...q]) => [-m, ...q]);
  const OCHRE = new THREE.Color(1.45, 1.16, .82), RUDDY = new THREE.Color(1.86, 1.37, 1.2), SAND = new THREE.Color(2.5, 2, 1.56), o3 = bays.map(([u, w, top]) => [u, sill, w, top]), low = [[6.05, 0, 1.42, 3.19]], up = [[6.17, L, 1.37, 6.88]], blind = [[2.66, .3, .93, 3.39]];
  // The court side, turned from the sun, is the darker one.
  const NORTH = .66, add = (c, ...q) => fronts.push(['aged', blocks(...q), c]);
  add(OCHRE, face(back, 1), .43, 4.9, L + .12, 7.14, o3, old, 1); add(OCHRE, face(back - T, -1), -4.9, -.43, L + .12, 7.14, flip(o3), (u, y, k) => NORTH * old(-u, y, k), 2);
  add(OCHRE, side(.43, -1), back - T, back, L + .12, 7.14, [], old, 3, .31, .4); add(OCHRE, side(4.9, 1), -back, T - back, L + .12, 7.22, [], old, 4, .31, .4);
  add(RUDDY, face(0, 1), 0, M, 0, L, [], rosy, 5); add(RUDDY, face(-B, -1), -M, 0, 0, L, flip(blind), (...q) => NORTH * rosy(...q), 6); add(RUDDY, side(0, -1), -B, 0, 0, L, [], rosy, 7, .31, .5);
  add(RUDDY, face(0, 1), M, E, 0, L - .12, low, rosy, 8); add(RUDDY, face(-B, -1), -E, -M, 0, L - .12, flip(low), (...q) => NORTH * rosy(...q), 9); add(RUDDY, side(E, 1), 0, B, 0, L - .12, [], rosy, 10, .31, .5);
  add(SAND, face(front, 1), M, 7.3, L + .06, 7.14, up, pale, 11); add(SAND, face(front - P, -1), -7.3, -M, L + .06, 7.14, flip(up), (...q) => NORTH * pale(...q), 12); add(SAND, side(M, -1), front - P, front, L + .06, 7.14, [], pale, 13, .31, .5); add(SAND, side(7.3, 1), -front, P - front, L + .06, 7.14, [], pale, 14, .31, .5);
  out.push(...fronts);
  const bell = [[0, 0], [.1, 0], [.16, -.12], [.2, -.36], [.33, -.58], [.31, -.6]].map(p => new THREE.Vector2(...p)).reverse(), z = back - T / 2;
  for (const [u, y, k, w] of [[1.38, 5.85, .85, .75], [2.85, 5.95, 1.15, .96], [4.14, 5.7, .65, .58], [6.17, 5.85, 1.35, 1.37]]) out.push(['metal', new THREE.LatheGeometry(bell, 14).scale(k, k, k).translate(u, y, z), 0x4f5646], ['wood', box(w + .1, .1, .12, u, y + .05, z), 0x4a3626], ['wood', box(.3 * k, .3 * k, .16, u, y + .2, z), 0x4a3626]);
  return [...out, ...cross(2.35, 7.3, z, .85), ...cross(6.14, 7.26, front - P / 2, .8, 'aged', new THREE.Color(2.9, 2.35, 1.8))];
}
// Square between the court and the carriageway: strips of half a metre from the wall to the very rim of the road, each [u, v, v at the rim].
export function strips(at, v0, v1, u0, u1) {
  const out = []; for (let k = 0, n = Math.ceil((u1 - u0) / .5); k <= n; k++) { const u = u0 + (u1 - u0) * k / n; let v = v0; while (v < v1 && !onRoad(...at(u, v + .1), .02)) v += .1; out.push([u, v0, Math.min(v, v1)]); }
  return out;
}
const OVER = .14, KERB = .16, ROWS = 24;
// Its cobbles, over the dust of the roadside, and the kerb that closes them.
function square(at, z, S) {
  const quads = (list) => { const p = []; for (const [a, b, c, d] of list) for (const q of [a, b, c, a, c, d]) p.push(...q); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
  const on = (u, v, h) => [u, ground(...at(u, v)) - z + h, v], floor = [], kerb = [], row = (s, q) => on(s[0], s[1] + (s[2] - s[1]) * q / ROWS, OVER);
  for (let k = 1; k < S.length; k++) if (Math.max(S[k][2] - S[k][1], S[k - 1][2] - S[k - 1][1]) > .2) for (let q = 0; q < ROWS; q++) floor.push([row(S[k - 1], q), row(S[k - 1], q + 1), row(S[k], q + 1), row(S[k], q)]);
  const rim = S.map(([u, , v]) => [u, v]), first = S[0], last = S.at(-1), side = (s, back) => { const l = Array.from({length: 9}, (_, q) => [s[0], s[1] + (s[2] - s[1]) * q / 8]); return back ? l.reverse() : l; };
  // Outline of the kerb, its inner edge moved towards the middle of the square.
  const line = [...side(first), ...rim, ...side(last, true)].filter((p, k, l) => !k || Math.hypot(p[0] - l[k - 1][0], p[1] - l[k - 1][1]) > .05);
  const inner = line.map((p, k) => { const a = line[Math.max(0, k - 1)], b = line[Math.min(line.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] + (b[1] - a[1]) / l * KERB, p[1] - (b[0] - a[0]) / l * KERB]; });
  for (let k = 1; k < line.length; k++) { const [a, b, c, d] = [line[k - 1], line[k], inner[k], inner[k - 1]], T = OVER + .05; kerb.push([on(...a, T), on(...b, T), on(...c, T), on(...d, T)], [on(...a, -.2), on(...b, -.2), on(...b, T), on(...a, T)], [on(...d, T), on(...c, T), on(...c, OVER - .02), on(...d, OVER - .02)]); }
  return [quads(floor), quads(kerb)];
}
// Black street lamp with its lantern.
const lamp = () => [['metal', rod(.05, 3.1, 0, 1.55, 0, 0, 0, 8), DARK], ['metal', rod(.13, .7, 0, .35, 0, 0, 0, 8, .07), DARK], ['metal', rod(.2, .06, 0, 3.6, 0, 0, 0, 4, .04), DARK], ['lime', rod(.09, .42, 0, 3.35, 0, 0, 0, 4, .16), 0x55524a], ['metal', rod(.1, .05, 0, 3.12, 0, 0, 0, 6), DARK]];

// Flag hanging from the head of a white pole of height h: nine stripes and the cross, or plain yellow.
function flag(h, greek) {
  const out = [['paint', rod(.035, h, 0, h / 2, 0, 0, 0, 8, .025), 0xf2f2ee]], sheet = (x, y, w, t, c, off = 0) => { const g = new THREE.PlaneGeometry(w, t, 10, 2).translate(x + w / 2, y, 0), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getX(i); P.setXYZ(i, .06 + u * .72, h - .1 + P.getY(i) - .55 * u, .13 * u * Math.sin(5 * u + 2 * P.getY(i)) + off); } g.computeVertexNormals(); out.push(['cloth', g, c]); }, B = 0x1f4f9c, W = 0xf0efea, T = .11;
  if (!greek) { sheet(0, -.5, 1.4, 1, 0xe0b013); return out; }
  for (let k = 0; k < 9; k++) sheet(0, -T * (k + .5), 1.4, T, k % 2 ? W : B);
  for (const o of [-.012, .012]) { sheet(0, -T * 2.5, T * 5, T * 5, B, o); sheet(0, -T * 2.5, T * 5, T, W, 1.8 * o); sheet(T * 2, -T * 2.5, T, T * 5, W, 1.8 * o); }
  return out;
}
// Ground kept free of plants: the church with its court.
export const plot = rect(CHURCH.x, CHURCH.y, CHURCH.a, -3.4, 17.8, -CHURCH.d - 2.5, CHURCH.deep + 14);
export function annunciation(kit, floors, lights, scene) {
  const {x, y, a, w, d, deep} = CHURCH, at = (u, v) => rect(x, y, a, u, u, v, v)[0], end = BELFRY.u - BELFRY.b, court = rect(x, y, a, -3, end, 0, deep), z = Math.max(...court.map(p => ground(...p)), ground(...at(GATE, 0))) + .05, solid = (u0, u1, v0, v1, top, base) => addSolid(rect(x, y, a, u0, u1, v0, v1), z + top, base === undefined ? undefined : z + base);
  kit.put(building(CHURCH), x, y, z + STEP, a); solid(0, w, -d, 0, 11); solid(w / 2 - 2, w / 2 + 2, -d - 2, -d, 5);
  // Two steps along the front, up to the doors.
  for (const [v, h] of [[1.5, STEP], [1.85, STEP / 2]]) { kit.put([['concrete', box(w, h, v, w / 2, h / 2, v / 2), 0xe6dfd2]], x, y, z, a); floors.push({pts: rect(x, y, a, 0, w, 0, v), z: z + h}); }
  kit.put([['concrete', box(end + 3, 1.2, deep, (end - 3) / 2, -.6, deep / 2), 0xe6dfd2]], x, y, z, a); floors.push({pts: court, z});
  const [cobbles, kerb] = square(at, z, strips(at, deep, deep + 14, -4, end)); kit.put([['cobble', cobbles, new THREE.Color(.36, .365, .35)], ['concrete', kerb, 0xcfc8ba]], x, y, z, a);
  // Court walls on both sides of the gate, and the return beside the pine.
  const G = .74; kit.put([...courtWall(-3, GATE - G, WALL, 3), ...courtWall(GATE + G, end, WALL, 5)], ...at(0, deep), z, a); solid(-3, GATE - G, deep - .21, deep + .21, WALL); solid(GATE + G, end, deep - .21, deep + .21, WALL);
  kit.put(courtWall(0, deep, WALL, 7), ...at(-3, 0), z, a - Math.PI / 2); solid(-3.21, -2.79, 0, deep, WALL); kit.put(courtWall(0, 3, WALL, 9), ...at(-3, 0), z, a); solid(-3, 0, -.21, .21, WALL);
  // The brown gate under its iron hoop, shut from afar, swings into the court before a visitor, whom the camera follows some 4 m behind.
  const doors = new Kit('north-gate'), at0 = V(...at(GATE, deep - .1), z + 1); doors.put([['paint', wall([[.02, .05], [.72, .05], [.72, 1.98], [.45, 1.9], [.2, 1.68], [.02, 1.6]], [], .06), DOOR], ...[[.37, .45, .7], [.37, 1.2, .62]].flatMap(([u, v, t]) => [['paint', box(.52, t, .075, u, v, -.03), DARKER], ['paint', box(.42, t - .1, .1, u, v, -.03), PANEL]])]);
  for (const s of [-1, 1]) { const leaf = doors.group(), [X, Y] = at(GATE + s * G, deep - .1), turn = q => a + (s > 0 ? Math.PI - q : q); leaf.position.copy(V(X, Y, z)); leaf.rotation.y = turn(.04); scene.add(leaf);
    leaf.children[0].onBeforeRender = () => { leaf.rotation.y = turn(.04 + 1.45 * (1 - ease(5.5, 8, eye.value.distanceTo(at0)))); }; }
  const hoop = new THREE.TorusGeometry(1.25, .025, 6, 28, Math.PI).translate(GATE, 2.35, 0); kit.put([['paint', hoop, 0xdfe6ea], ...[-1, 1].map(s => ['paint', rod(.025, 1.3, GATE + s * 1.25, 1.7, 0), 0xdfe6ea]), ...cross(GATE, 3.6, 0, .45, 'paint', 0x3f6fa8, .03)], ...at(0, deep), z, a);
  // Belfry between the court and the lane, its lower arch by the church.
  { const {u, v, l, b, pass} = BELFRY; kit.put(belfry(), ...at(u, v), z, a + Math.PI / 2); solid(u - b, u, v - pass[0], v, 7.2); solid(u - b, u, v - l, v - pass[1], 7.2); solid(u - b, u, v - pass[1], v - pass[0], 7.2, 3); }
  for (const [u, greek] of [[5.5, true], [8.85, false]]) { kit.put(flag(5.4, greek), ...at(u, deep - .5), z, a + .3); solid(u - .06, u + .06, deep - .56, deep - .44, 5.2); }
  // A small car by the wall, clear of the right-hand door as one looks from the square.
  { const p = at(13.5, deep + 1.85); park('hatch', ...p, ground(...p) + .08, a + Math.PI + .04, 0x3b4146); }
  for (const u of [-.7, 15.6]) { const p = at(u, deep + .75); kit.put(lamp(), ...p, ground(...p), a, 1.12); addSolid(rect(...p, a, -.08, .08, -.08, .08), ground(...p) + 3.9); lights.push([...p, ground(...p) + 3.75]); }
}
