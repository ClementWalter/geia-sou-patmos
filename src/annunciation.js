// Church of the Annunciation at Kampos: three domes behind a vaulted front, limed court wall, free-standing belfry.
import * as THREE from 'three';
import {ground, addSolid, onRoad, hash} from './world.js';
import {box, rod, rect} from './beach.js';
import {park} from './cars.js';

// North end of the front, bearing along it to the south, width, depth of the nave, depth of the court.
export const CHURCH = {x: -703.2, y: 3264.4, a: Math.atan2(-13.2, -3.5), w: 13.66, d: 17.2, deep: 7};
const WHITE = 0xcbcdc8, DOOR = 0x6e3018, FRAME = 0xe2cdb4, BUFF = new THREE.Color(.95, .83, .94), PINK = 0xe3bfa2, DARK = 0x15181a, GATE = 6.85, WALL = 1.25, STEP = .42;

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
const cross = (x, y, z, h, m = 'lime', c = WHITE, t = .13) => [[m, box(t, h, t, x, y + h / 2, z), c], [m, box(h * .62, t, t, x, y + h * .64, z), c]];

// A door of two panelled leaves in its stone frame, under a small moulding.
function door(u, w, h, crown) {
  const out = [['paint', box(w, h, .06, u, h / 2, .02), DOOR], ['paint', box(.03, h, .03, u, h / 2, .06), 0x3a1a0e], ...[-1, 1].map(s => ['lime', box(.14, h, .12, u + s * (w / 2 + .07), h / 2, .03), FRAME]), ['lime', box(w + .28, .16, .12, u, h + .08, .03), FRAME], ['lime', box(w + .75, .09, .22, u, crown, .08), WHITE]];
  for (const s of [-1, 1]) for (const [y, t] of [[.45, .55], [1.35, .95]]) out.push(['paint', box(w / 2 - .16, t, .03, u + s * w / 4, y, .06), 0x843c1d]);
  return out;
}
function building({w, d}) {
  const H = 4.45, m = 6.7, out = [['lime', box(w, H + 1.5, d, w / 2, H / 2 - .75, -d / 2), WHITE], ['lime', box(w + .56, .13, d + .56, w / 2, H + .02, -d / 2), WHITE], ['lime', box(w + .3, .14, d + .3, w / 2, H - .11, -d / 2), WHITE]];
  // The front, in shade under its cornice and grey with splashes at the foot.
  out.push(['lime', dim(new THREE.PlaneGeometry(w, H, 1, 24).translate(w / 2, H / 2, .008), h => (1 - .42 * ease(H - .75, H - .15, h)) * (.82 + .18 * ease(0, .7, h))), WHITE]);
  // Barrel roof along the front, its ends rounded; low steps rise behind it to the domes.
  out.push(['lime', vault(w / 2, H + .08, -1.6, w - 1.3, 1.45, 1.42), WHITE], ...[.65, w - .65].map(u => ['lime', new THREE.SphereGeometry(1, 24, 12, 0, 6.2832, 0, Math.PI / 2).scale(.42, 1.42, 1.45).translate(u, H + .08, -1.6), WHITE]));
  out.push(['lime', box(w - .5, 2, d - 5.6, w / 2, H + 1, -d / 2 - 1.3), WHITE], ['lime', box(w - 1.3, .3, d - 6.4, w / 2, H + 2.13, -d / 2 - 1.5), WHITE]);
  // Arms of the cross under the central dome, the one to the front closed by a curved gable with a half-round light.
  const A = d - 5.4, R0 = 2.45, S = 6.3; out.push(['lime', box(2 * R0, S - H + .2, A, m, (S + H) / 2, -4.1 - A / 2), WHITE], ['lime', vault(m, S, -4.1 - A / 2, A, R0, 1.5, true), WHITE], ['lime', vault(m, S + .02, -4.1, .16, R0 + .07, 1.56, true), WHITE], ['lime', box(w - 1.6, S - H, 4.9, w / 2, (S + H) / 2, -12), WHITE], ['lime', vault(w / 2, S, -12, w - 1.6, R0, 1.5), WHITE]);
  out.push(['lime', slab(m, S + .3, .95, .48, -4.02, .05), 0xd6d3c6], ['glass', slab(m, S + .3, .6, .3, -3.97, .02)]);
  for (const s of [-1, 1]) { const u = m - .1 + s * 4.4, z = -7; out.push(['lime', box(1.65, 3, 4.2, u, H + 1.25, z), WHITE], ['lime', rod(2, 1.2, u, H + 2.35, z, 0, 0, 32), WHITE], ['lime', dome(u, H + 2.9, z, 1.95, 1.45), WHITE], ...cross(u, H + 4.3, z, 1.15)); }
  // Octagonal drum, one face to the front, a niche with a cross-shaped slit in each.
  const R = 3.05, y = 5.6, h = 5.3, z = -12, drum = (r, t, at) => new THREE.CylinderGeometry(r, r, t, 8).rotateY(Math.PI / 8).toNonIndexed().translate(m, at, z);
  for (const [r, t, at] of [[R, h, y + h / 2], [R + .1, .12, y + h - .06], [R + .19, .12, y + h + .06]]) { const g = drum(r, t, at); g.computeVertexNormals(); out.push(['lime', g, WHITE]); }
  for (let k = 0; k < 8; k++) for (const [kind, g, c] of [['lime', slab(0, 8, 1, 2.2, 0, .05), WHITE], ['lime', slab(0, 8.1, .74, 1.97, .035, .02), 0xaeb2ba], ['glass', box(.13, .92, .02, 0, 8.78, .06), DARK], ['glass', box(.42, .13, .02, 0, 8.93, .06), DARK], ['glass', box(.17, .17, .02, 0, 0, 0).rotateZ(Math.PI / 4).translate(0, 9.5, .06), DARK]]) out.push([kind, g.translate(0, 0, R * Math.cos(Math.PI / 8)).rotateY(k * Math.PI / 4).translate(m, 0, z), c]);
  out.push(['lime', dome(m, y + h + .1, z, 2.6, 2.35), WHITE], ...cross(m, y + h + 2.4, z, 1.2));
  // The apse at the back.
  out.push(['lime', rod(2, 4.2, m, 1.4, -d, 0, 0, 24), WHITE], ['lime', dome(m, 3.5, -d, 2, 1), WHITE]);
  for (const u of [3.5, 11.6]) out.push(...door(u, 1, 2.1, 3.2), ['lime', slab(u, 2.26, 1.24, .64, 0, .05), FRAME], ['glass', slab(u, 2.28, 1.02, .52, .02, .05)]);
  out.push(...door(GATE, 1.35, 2.23, 3.42), ['lime', box(1.6, .7, .06, GATE, 2.96, .03), 0xe6e2d6]);
  return out;
}
// Limed court wall, its dark stones left bare, along x from u0 to u1.
function courtWall(u0, u1, h, seed) {
  const l = u1 - u0, out = [['lime', box(l, h + .6, .42, u0 + l / 2, h / 2 - .3, 0), WHITE], ['concrete', box(l, .26, .75, u0 + l / 2, -.05, .1), 0xd8cdbd]];
  // Small rounded stones in uneven rows, close together.
  for (let r = 0, y = .16; y < h - .1; y += .215, r++) for (let u = u0 + .15 + .25 * hash(r, seed, 1), k = 0; u < u1 - .2; k++) {
    const t = .06 + .035 * hash(k, r, seed), wide = 1.1 + .9 * hash(k, r, seed + 4), q = 6.28 * hash(k, r, seed + 7), chip = new THREE.CircleGeometry(t, 14), P = chip.attributes.position; u += t * wide;
    for (let i = 1; i < P.count; i++) { const e = 6.2832 * (i - 1) / 14, f = 1 + .1 * Math.sin(2 * e + q) + .08 * Math.sin(3 * e + 2 * q); P.setXY(i, P.getX(i) * f, P.getY(i) * f); }
    if (hash(k, r, seed + 2) > .06) for (const f of [-1, 1]) out.push(['rock', chip.clone().scale(wide, 1, 1).rotateZ(.35 * (hash(k, r, seed + 3) - .5)).rotateY(f > 0 ? 0 : Math.PI).translate(u, y + .06 * (hash(k, r, seed + 5) - .5), f * .214), new THREE.Color(.34, .36, .52).multiplyScalar(.45 + .6 * hash(k, r, seed + 6))]);
    u += t * wide + .045 + .09 * hash(k, r, seed + 1); }
  return out;
}
// Belfry along x from the square to the church, z = 0 on the lane and -B on the court: a thick base of pink dressed stone with a blind arch and a ledge; on it a wall of weathered stone with three open arches, the middle one wider and higher, and a pale block with one wide arch over the passage. Both end at one height.
export const BELFRY = {u: 17.2, v: 7.5, l: 8, b: 1.3, pass: [5.34, 6.76]};
function belfry() {
  const B = BELFRY.b, E = BELFRY.l, L = 3.8, M = 5.06, ROSE = new THREE.Color(1, .84, .93), CREAM = 0xe8c9a6, OLD = new THREE.Color(.56, .49, .47), T = .62, back = -.15, P = .8, front = -.33, bays = [[1.38, .75, 6.64], [2.85, .96, 6.84], [4.14, .58, 6.64]], sill = L + .22;
  const out = [['buff', wall([[0, 0], [M, 0], [M, L], [0, L]], [arch(2.66, .3, .93, 3.09)], .16).translate(0, 0, .16 - B), ROSE], ['buff', box(M, L + 1, B - .16, M / 2, L / 2 - .5, (.16 - B) / 2), ROSE], ['buff', wall([[M, 0], [E, 0], [E, L - .1], [M, L - .1]], [arch(6.05, 0, 1.42, 3.19)], B), ROSE]];
  out.push(['buff', box(M + .1, .14, B + .2, M / 2 - .05, L + .05, -B / 2), OLD], ['buff', box(E - M + .1, .13, B + .16, (E + M) / 2 + .05, L - .06, -B / 2), CREAM]);
  // The arched wall rises a hand at a time towards the church.
  out.push(['buff', wall([[.43, L], [4.9, L], [4.9, 7.3], [3.4, 7.3], [3.4, 7.22], [1.9, 7.22], [1.9, 7.14], [.43, 7.14]], bays.map(([u, w, top]) => arch(u, sill, w, top - sill)), T).translate(0, 0, back), OLD]);
  for (const [u0, u1, y] of [[.33, 1.9, 7.2], [1.9, 3.4, 7.28], [3.4, 4.95, 7.36]]) out.push(['buff', box(u1 - u0, .12, T + .2, (u0 + u1) / 2, y, back - T / 2), OLD]);
  // A course at the springing of the arches, between the openings.
  for (const [u0, u1] of [[.43, 1], [1.76, 2.37], [3.33, 3.85], [4.43, 4.9]]) out.push(['buff', box(u1 - u0 + .05, .1, T + .15, (u0 + u1) / 2, 5.92, back - T / 2), OLD]);
  out.push(['lime', wall([[M, L - .05], [7.3, L - .05], [7.3, 7.14], [M, 7.14]], [arch(6.17, L, 1.37, 3.08)], P).translate(0, 0, front), CREAM], ['lime', box(7.4 - M, .12, P + .18, (7.35 + M) / 2 - .02, 7.2, front - P / 2), CREAM], ...[[M, 5.48], [6.86, 7.3]].map(([u0, u1]) => ['lime', box(u1 - u0 + .04, .1, P + .12, (u0 + u1) / 2, 5.95, front - P / 2), CREAM]));
  const bell = [[0, 0], [.1, 0], [.16, -.12], [.2, -.36], [.33, -.58], [.31, -.6]].map(p => new THREE.Vector2(...p)).reverse(), z = back - T / 2;
  for (const [u, y, k, w] of [[1.38, 5.85, .85, .75], [2.85, 5.95, 1.15, .96], [4.14, 5.7, .65, .58], [6.17, 5.85, 1.35, 1.37]]) out.push(['metal', new THREE.LatheGeometry(bell, 14).scale(k, k, k).translate(u, y, z), 0x4f5646], ['wood', box(w + .1, .1, .12, u, y + .05, z), 0x4a3626], ['wood', box(.3 * k, .3 * k, .16, u, y + .2, z), 0x4a3626]);
  return [...out, ...cross(2.35, 7.3, z, .85), ...cross(6.14, 7.26, front - P / 2, .8, 'lime', CREAM)];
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
export function annunciation(kit, floors, lights) {
  const {x, y, a, w, d, deep} = CHURCH, at = (u, v) => rect(x, y, a, u, u, v, v)[0], end = BELFRY.u - BELFRY.b, court = rect(x, y, a, -3, end, 0, deep), z = Math.max(...court.map(p => ground(...p)), ground(...at(GATE, 0))) + .05, solid = (u0, u1, v0, v1, top, base) => addSolid(rect(x, y, a, u0, u1, v0, v1), z + top, base === undefined ? undefined : z + base);
  kit.put(building(CHURCH), x, y, z + STEP, a); solid(0, w, -d, 0, 11); solid(w / 2 - 2, w / 2 + 2, -d - 2, -d, 5);
  // Two steps along the front, up to the doors.
  for (const [v, h] of [[1.5, STEP], [1.85, STEP / 2]]) { kit.put([['concrete', box(w, h, v, w / 2, h / 2, v / 2), 0xe6dfd2]], x, y, z, a); floors.push({pts: rect(x, y, a, 0, w, 0, v), z: z + h}); }
  kit.put([['concrete', box(end + 3, 1.2, deep, (end - 3) / 2, -.6, deep / 2), 0xe6dfd2]], x, y, z, a); floors.push({pts: court, z});
  const [cobbles, kerb] = square(at, z, strips(at, deep, deep + 14, -4, end)); kit.put([['cobble', cobbles, new THREE.Color(.3, .3, .305)], ['concrete', kerb, 0xcfc8ba]], x, y, z, a);
  // Court walls on both sides of the gate, and the return beside the pine.
  const G = .74; kit.put([...courtWall(-3, GATE - G, WALL, 3), ...courtWall(GATE + G, end, WALL, 5)], ...at(0, deep), z, a); solid(-3, GATE - G, deep - .21, deep + .21, WALL); solid(GATE + G, end, deep - .21, deep + .21, WALL);
  kit.put(courtWall(0, deep, WALL, 7), ...at(-3, 0), z, a - Math.PI / 2); solid(-3.21, -2.79, 0, deep, WALL); kit.put(courtWall(0, 3, WALL, 9), ...at(-3, 0), z, a); solid(-3, 0, -.21, .21, WALL);
  // The brown gate stands open under its iron hoop.
  for (const s of [-1, 1]) { const leaf = [['paint', wall([[0, .05], [.7, .05], [.7, 1.98], [.45, 1.9], [.2, 1.68], [0, 1.6]], [], .06), DOOR], ...[[.35, .5], [.35, 1.2]].map(([u, v]) => ['paint', box(.44, .52, .09, u, v, -.03), 0x843c1d])]; kit.put(leaf, ...at(GATE + s * G, deep - .2), z, a + Math.PI / 2 + s * .12); }
  const hoop = new THREE.TorusGeometry(1.25, .025, 6, 28, Math.PI).translate(GATE, 2.35, 0); kit.put([['paint', hoop, 0xdfe6ea], ...[-1, 1].map(s => ['paint', rod(.025, 1.3, GATE + s * 1.25, 1.7, 0), 0xdfe6ea]), ...cross(GATE, 3.6, 0, .45, 'paint', 0x3f6fa8, .03)], ...at(0, deep), z, a);
  // Belfry between the court and the lane, its lower arch by the church.
  { const {u, v, l, b, pass} = BELFRY; kit.put(belfry(), ...at(u, v), z, a + Math.PI / 2); solid(u - b, u, v - pass[0], v, 7.2); solid(u - b, u, v - l, v - pass[1], 7.2); solid(u - b, u, v - pass[1], v - pass[0], 7.2, 3); }
  for (const [u, greek] of [[5.5, true], [8.85, false]]) { kit.put(flag(5.4, greek), ...at(u, deep - .5), z, a + .3); solid(u - .06, u + .06, deep - .56, deep - .44, 5.2); }
  // A small car by the wall, clear of the right-hand door as one looks from the square.
  { const p = at(13.5, deep + 1.85); park('hatch', ...p, ground(...p) + .08, a + Math.PI + .04, 0x3b4146); }
  for (const u of [-.7, 15.6]) { const p = at(u, deep + .75); kit.put(lamp(), ...p, ground(...p), a, 1.12); addSolid(rect(...p, a, -.08, .08, -.08, .08), ground(...p) + 3.9); lights.push([...p, ground(...p) + 3.75]); }
}
