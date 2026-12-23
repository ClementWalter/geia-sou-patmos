// Church of the Annunciation at Kampos: three domes behind a vaulted front, limed court wall, free-standing belfry.
import * as THREE from 'three';
import {ground, addSolid, onRoad, hash} from './world.js';
import {box, rod, rect} from './beach.js';
import {park} from './cars.js';

// North end of the front, bearing along it to the south, width, depth of the nave, depth of the court.
export const CHURCH = {x: -703.2, y: 3264.4, a: Math.atan2(-13.2, -3.5), w: 13.66, d: 17.2, deep: 7};
const WHITE = 0xd3d5d0, DOOR = 0x8a4526, FRAME = 0xe2cdb4, BUFF = new THREE.Color(.95, .83, .94), PINK = 0xe3bfa2, DARK = 0x15181a, GATE = 6.85, WALL = .95;

// Outline of an arched opening: middle u, foot y, width, height to the crown.
function arch(u, y, w, h) { const p = new THREE.Path(), r = w / 2; p.moveTo(u - r, y); p.lineTo(u - r, y + h - r); p.absarc(u, y + h - r, r, Math.PI, 0, true); p.lineTo(u + r, y); p.closePath(); return p; }
// Wall in the plane z = 0, its body behind, pierced by paths.
function wall(outline, holes, t) { const s = new THREE.Shape(outline.map(p => new THREE.Vector2(...p))); s.holes.push(...holes); return new THREE.ExtrudeGeometry(s, {depth: t, bevelEnabled: false, curveSegments: 10}).translate(0, 0, -t); }
const slab = (u, y, w, h, z, t = .05) => new THREE.ExtrudeGeometry(new THREE.Shape(arch(u, y, w, h).getPoints(10)), {depth: t, bevelEnabled: false}).translate(0, 0, z);
// Barrel vault with closed ends: middle, springing, length along x (or z when `deep`), half width, rise.
function vault(x, y, z, l, r, rise, deep = false) { const s = new THREE.Shape(); s.absellipse(0, 0, r, rise, 0, Math.PI); const g = new THREE.ExtrudeGeometry(s, {depth: l, bevelEnabled: false, curveSegments: 20}).translate(0, 0, -l / 2); if (!deep) g.rotateY(Math.PI / 2); return g.translate(x, y, z); }
const dome = (x, y, z, r, rise) => new THREE.SphereGeometry(1, 32, 12, 0, 6.2832, 0, Math.PI / 2).scale(r, rise, r).translate(x, y, z);
const cross = (x, y, z, h, m = 'lime', c = WHITE, t = .13) => [[m, box(t, h, t, x, y + h / 2, z), c], [m, box(h * .62, t, t, x, y + h * .64, z), c]];

// A door of two panelled leaves in its stone frame, under a small moulding.
function door(u, w, h, crown) {
  const out = [['paint', box(w, h, .06, u, h / 2, .02), DOOR], ['paint', box(.03, h, .03, u, h / 2, .06), 0x3a1a0e], ...[-1, 1].map(s => ['lime', box(.14, h, .12, u + s * (w / 2 + .07), h / 2, .03), FRAME]), ['lime', box(w + .28, .16, .12, u, h + .08, .03), FRAME], ['lime', box(w + .75, .09, .22, u, crown, .08), WHITE]];
  for (const s of [-1, 1]) for (const [y, t] of [[.45, .55], [1.35, .95]]) out.push(['paint', box(w / 2 - .16, t, .03, u + s * w / 4, y, .06), 0xa1562f]);
  return out;
}
function building({w, d}) {
  const H = 4.45, m = w / 2, out = [['lime', box(w, H + 1.5, d, m, H / 2 - .75, -d / 2), WHITE], ['lime', box(w + .3, .2, d + .3, m, H - .02, -d / 2), 0xeceae6]];
  out.push(['lime', vault(m, H + .08, -2, w - .5, 1.8, WALL), WHITE], ['lime', box(w - 1, .85, d - 4.2, m, H + .45, -d / 2 - 1.9), WHITE]);
  // Arms of the cross under the central dome.
  out.push(['lime', box(4.4, 1.7, d - 4, m, H + .8, -d / 2 - 1.2), WHITE], ['lime', vault(m, H + 1.6, -d / 2 - 1.2, d - 4, 2.2, 1.3, true), WHITE], ['lime', box(w - 1.6, 1.6, 4.4, m, H + .8, -9.4), WHITE], ['lime', vault(m, H + 1.55, -9.4, w - 1.6, 2.2, 1.1), WHITE]);
  out.push(['glass', slab(m, H + 1.85, .62, .36, -3.21, .03)]);
  for (const s of [-1, 1]) { const u = m + s * 4.05; out.push(['lime', box(3.9, 1.75, 3.9, u, H + .9, -5.9), WHITE], ['lime', box(3.1, .35, 4.3, u, H + 1.85, -5.9), WHITE], ['lime', rod(1.78, .3, u, H + 2.1, -5.9, 0, 0, 32), WHITE], ['lime', dome(u, H + 2.25, -5.9, 1.72, 1.4), WHITE], ...cross(u, H + 3.6, -5.9, .95)); }
  // Octagonal drum, one face to the front, a niche with a cross-shaped slit in each.
  const R = 2.87, y = 5.6, h = 3.95, z = -9.4, drum = (r, t, at) => new THREE.CylinderGeometry(r, r, t, 8).rotateY(Math.PI / 8).toNonIndexed().translate(m, at, z);
  for (const [r, t, at] of [[R, h, y + h / 2], [R + .14, .16, y + h]]) { const g = drum(r, t, at); g.computeVertexNormals(); out.push(['lime', g, WHITE]); }
  for (let k = 0; k < 8; k++) for (const [kind, g, c] of [['lime', slab(0, 7.05, .72, 1.55, 0, .02), 0xc9ccd2], ['glass', box(.13, .8, .02, 0, 7.72, .025), DARK], ['glass', box(.38, .13, .02, 0, 7.86, .025), DARK]]) out.push([kind, g.translate(0, 0, R * Math.cos(Math.PI / 8)).rotateY(k * Math.PI / 4).translate(m, 0, z), c]);
  out.push(['lime', dome(m, y + h + .06, z, 2.38, 1.7), WHITE], ...cross(m, y + h + 1.7, z, 1.1));
  // The apse at the back.
  out.push(['lime', rod(2, 4.2, m, 1.4, -d, 0, 0, 24), WHITE], ['lime', dome(m, 3.5, -d, 2, 1), WHITE]);
  for (const u of [3.45, 11.5]) out.push(...door(u, 1, 2.1, 3.05), ['lime', slab(u, 2.26, 1.24, .62, 0, .05), FRAME], ['glass', slab(u, 2.28, 1.02, .5, .02, .05)]);
  out.push(...door(GATE, 1.35, 2.15, 3.35), ['lime', box(1.6, .68, .06, GATE, 2.85, .03), 0xe6e2d6]);
  return out;
}
// Limed court wall, its dark stones left bare, along x from u0 to u1.
function courtWall(u0, u1, h, seed) {
  const l = u1 - u0, out = [['lime', box(l, h + .6, .42, u0 + l / 2, h / 2 - .3, 0), WHITE], ['concrete', box(l, .26, .75, u0 + l / 2, -.05, .1), 0xd8cdbd]];
  for (let r = 0, y = .2; y < h - .14; y += .185, r++) for (let u = u0 + .15 + .25 * hash(r, seed, 1), k = 0; u < u1 - .15; k++) {
    const s = .05 + .085 * hash(k, r, seed), chip = new THREE.CircleGeometry(s, 9), P = chip.attributes.position; for (let i = 1; i < 10; i++) { const f = .78 + .4 * hash(i % 9, k, r + seed); P.setXY(i, P.getX(i) * f, P.getY(i) * f); } P.setXY(9, P.getX(1), P.getY(1));
    if (hash(k, r, seed + 2) > .12) for (const f of [-1, 1]) out.push(['rock', chip.clone().rotateZ(.5 * hash(k, r, seed + 3)).scale(1.35, .8, 1).rotateY(f > 0 ? 0 : Math.PI).translate(u, y + .07 * (hash(k, r, seed + 5) - .5), f * .214), new THREE.Color(.34, .42, .78).multiplyScalar(.75 + .7 * hash(k, r, seed + 6))]); u += 2.1 * s + .06 + .13 * hash(k, r, seed + 1); }
  return out;
}
// Belfry along x, its blind arch at the back towards the court: a thick base of pink dressed stone with a ledge; on it three open arches of unequal height in weathered stone, and a pale block with one wide arch over the passage next to the church.
function belfry() {
  const T = .8, B = 1.1, L = 3.15, ROSE = new THREE.Color(1, .84, .93), CREAM = 0xe8c9a6, OLD = new THREE.Color(.78, .72, .74), bays = [[.95, .82, 2.1], [2.35, 1.02, 2.5], [3.62, .62, 2.05]], back = -(B - T) / 2;
  const out = [['buff', wall([[-.1, 0], [4.55, 0], [4.55, L], [-.1, L]], [arch(2.3, .35, .95, 2.15)], .16).translate(0, 0, .16 - B), ROSE], ['buff', box(4.65, L, B - .16, 2.225, L / 2, (.16 - B) / 2), ROSE], ['buff', wall([[4.55, 0], [6.25, 0], [6.25, L - .25], [4.55, L - .25]], [arch(5.4, 0, 1, 2.2)], B - .1).translate(0, 0, -.05), ROSE]];
  out.push(['buff', box(4.9, .14, B + .2, 2.2, L + .05, -B / 2), OLD], ['buff', box(1.85, .13, B + .1, 5.42, L - .2, -B / 2), CREAM]);
  // The arched wall rises in steps towards the square.
  out.push(['buff', wall([[.05, L], [4.5, L], [4.5, 6.3], [3, 6.3], [3, 6.42], [1.5, 6.42], [1.5, 6.55], [.05, 6.55]], bays.map(([u, w, h]) => arch(u, L + .1, w, h)), T).translate(0, 0, back), OLD]);
  for (const [u0, u1, y] of [[0, 1.5, 6.6], [1.5, 3, 6.47], [3, 4.56, 6.35]]) out.push(['buff', box(u1 - u0, .11, T + .2, (u0 + u1) / 2, y, back - T / 2), OLD]);
  // A course at the springing of the arches, between the openings.
  const solid = [[.05, .54], [1.36, 1.84], [2.86, 3.31], [3.93, 4.5]]; for (const [u0, u1] of solid) out.push(['buff', box(u1 - u0 + .05, .09, T + .13, (u0 + u1) / 2, L + 1.72, back - T / 2), OLD]);
  out.push(['lime', wall([[4.62, L - .15], [6.12, L - .15], [6.12, 5.75], [4.62, 5.75]], [arch(5.37, L - .1, 1.02, 2.25)], T).translate(0, 0, back), CREAM], ['lime', box(1.66, .1, T + .18, 5.37, 5.8, back - T / 2), CREAM], ['lime', box(.3, .08, T + .1, 4.74, L + 1.3, back - T / 2), CREAM], ['lime', box(.3, .08, T + .1, 6, L + 1.3, back - T / 2), CREAM]);
  const bell = [[0, 0], [.1, 0], [.16, -.12], [.2, -.36], [.33, -.58], [.31, -.6]].map(p => new THREE.Vector2(...p)).reverse(), z = back - T / 2;
  for (const [u, y, k, w] of [[.95, 4.75, .8, .82], [2.35, 5.05, 1, 1.02], [3.62, 4.7, .62, .62], [5.37, 4.85, 1.05, 1.02]]) out.push(['metal', new THREE.LatheGeometry(bell, 14).scale(k, k, k).translate(u, y, z), 0x4f5646], ['wood', box(w + .1, .1, .12, u, y + .05, z), 0x4a3626], ['wood', box(.3 * k, .3 * k, .16, u, y + .2, z), 0x4a3626]);
  return [...out, ...cross(2.25, 6.5, z, .72), ...cross(5.37, 5.84, z, .62, 'lime', CREAM)];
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
export const plot = rect(CHURCH.x, CHURCH.y, CHURCH.a, -3.4, CHURCH.w + .5, -CHURCH.d - 2.5, CHURCH.deep + 14);
export function annunciation(kit, floors, lights) {
  const {x, y, a, w, d, deep} = CHURCH, at = (u, v) => rect(x, y, a, u, u, v, v)[0], court = rect(x, y, a, -3, w, 0, deep), z = Math.max(...court.map(p => ground(...p)), ground(...at(GATE, 0))) + .05, solid = (u0, u1, v0, v1, top, base) => addSolid(rect(x, y, a, u0, u1, v0, v1), z + top, base === undefined ? undefined : z + base);
  kit.put(building(CHURCH), x, y, z, a); solid(0, w, -d, 0, 9); solid(w / 2 - 2, w / 2 + 2, -d - 2, -d, 5);
  kit.put([['concrete', box(w + 3, 1.2, deep, (w - 3) / 2, -.6, deep / 2), 0xe6dfd2]], x, y, z, a); floors.push({pts: court, z});
  const [cobbles, kerb] = square(at, z, strips(at, deep, deep + 14, -4, w + .5)); kit.put([['cobble', cobbles, new THREE.Color(.3, .3, .305)], ['concrete', kerb, 0xcfc8ba]], x, y, z, a);
  // Court walls on both sides of the gate, and the return beside the pine.
  const G = .74; kit.put([...courtWall(-3, GATE - G, WALL, 3), ...courtWall(GATE + G, w - .9, WALL, 5)], ...at(0, deep), z, a); solid(-3, GATE - G, deep - .21, deep + .21, WALL); solid(GATE + G, w - .9, deep - .21, deep + .21, WALL);
  kit.put(courtWall(0, deep, WALL, 7), ...at(-3, 0), z, a - Math.PI / 2); solid(-3.21, -2.79, 0, deep, WALL); kit.put(courtWall(0, 3, WALL, 9), ...at(-3, 0), z, a); solid(-3, 0, -.21, .21, WALL);
  // The brown gate stands open under its iron hoop.
  for (const s of [-1, 1]) { const leaf = [['paint', wall([[0, .05], [.7, .05], [.7, 1.98], [.45, 1.9], [.2, 1.68], [0, 1.6]], [], .06), DOOR], ...[[.35, .5], [.35, 1.2]].map(([u, v]) => ['paint', box(.44, .52, .09, u, v, -.03), 0xa1562f])]; kit.put(leaf, ...at(GATE + s * G, deep - .2), z, a + Math.PI / 2 + s * .12); }
  const hoop = new THREE.TorusGeometry(1.25, .025, 6, 28, Math.PI).translate(GATE, 2.35, 0); kit.put([['paint', hoop, 0xdfe6ea], ...[-1, 1].map(s => ['paint', rod(.025, 1.3, GATE + s * 1.25, 1.7, 0), 0xdfe6ea]), ...cross(GATE, 3.6, 0, .45, 'paint', 0x3f6fa8, .03)], ...at(0, deep), z, a);
  // Belfry on the lane, its lower arch by the church, its front to the court.
  kit.put(belfry(), ...at(w - 1, 6.9), z - .1, a + Math.PI / 2); solid(w - 1, w + .1, 2.35, 7, 6.5); for (const v of [.65, 2]) solid(w - 1, w + .1, v, v + .35, 5.7);
  for (const [u, greek] of [[4.7, true], [9.1, false]]) { kit.put(flag(6.2, greek), ...at(u, deep - .5), z, a + .3); solid(u - .06, u + .06, deep - .56, deep - .44, 6); }
  { const p = at(10.6, deep + 2.1); park('saloon', ...p, ground(...p) + .08, a + .06, 0x7f858a); }
  for (const u of [-1.6, 12.4]) { const p = at(u, deep + .75); kit.put(lamp(), ...p, ground(...p), a); addSolid(rect(...p, a, -.08, .08, -.08, .08), ground(...p) + 3.5); lights.push([...p, ground(...p) + 3.35]); }
}
