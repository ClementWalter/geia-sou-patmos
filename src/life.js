// The animals: cats of the quays and lanes, goats of the hills, gulls over the harbours and the cliffs. Models face -z.
import * as THREE from 'three';
import {V, ground, shore, steep, blocked, hash, ramp, WATER} from './world.js';
import {settled} from './later.js';
import {ball, cast, coat, limb} from './solids.js';

const FUR = 0xffffff, DARK = 0x1b1613, HORN = 0x6b5a46, PINK = 0xb98a78;
const both = f => [-1, 1].flatMap(f), wedge = (w, h) => new THREE.ConeGeometry(w, h, 5).scale(1, 1, .45);
// Cat: [body, head]; the head turns about [0, y, z].
const catHead = () => cast([[ball(.048, 14, 10).scale(1, .92, 1.05), FUR, 'fur', 0, .02, -.03], [limb([[0, -.07, .05, .05], [0, -.03, .02, .046], [0, .02, -.01, .04], [0, .04, -.02, .02]], 12), FUR, 'fur'], [ball(.026, 10, 8).scale(1.1, .8, 1), 0xe9e0d2, 'fur', 0, .004, -.072], [ball(.007, 6, 5), PINK, 'leather', 0, .014, -.097], ...both(s => [[wedge(.021, .036), FUR, 'fur', s * .028, .064, -.018, 0, 0, -s * .3], [ball(.007, 8, 6), 0x8a8f3a, 'glass', s * .02, .027, -.0715], [ball(.0045, 6, 5), DARK, 'glass', s * .0205, .027, -.0765]])]);
const CAT = {
  sit: [() => cast([[limb([[0, .04, .1, .05], [0, .09, .07, .085], [0, .17, .02, .075], [0, .25, -.03, .055], [0, .3, -.05, .036]], 14), FUR, 'fur'], [limb([[0, .13, -.055, .03], [0, .2, -.075, .045], [0, .27, -.07, .03]], 10), 0xe9e0d2, 'fur'], ...both(s => [[limb([[s * .03, .2, -.055, .02], [s * .032, .1, -.075, .017], [s * .032, .015, -.08, .015], [s * .032, .012, -.105, .013]], 8), FUR, 'fur'], [limb([[s * .055, .1, .06, .04], [s * .075, .06, .02, .045], [s * .07, .02, -.03, .02], [s * .068, .013, -.07, .014]], 8), FUR, 'fur']]), [limb([[0, .03, .13, .016], [.08, .018, .16, .015], [.14, .016, .09, .014], [.13, .016, .0, .011]], 8), FUR, 'fur']]), [0, .315, -.06]],
  lie: [() => cast([[limb([[0, .06, .2, .03], [0, .08, .14, .075], [.01, .085, .02, .08], [0, .085, -.1, .065], [0, .1, -.16, .038]], 14), FUR, 'fur'], ...both(s => [[limb([[s * .035, .05, -.1, .024], [s * .035, .018, -.16, .016], [s * .03, .015, -.24, .013]], 8), FUR, 'fur'], [limb([[s * .06, .07, .12, .05], [s * .08, .03, .06, .03], [s * .08, .014, .0, .014]], 8), FUR, 'fur']]), [limb([[0, .04, .21, .016], [-.08, .018, .26, .015], [-.16, .016, .19, .014], [-.17, .015, .08, .01]], 8), FUR, 'fur']]), [0, .13, -.185]],
  stand: [() => cast([[limb([[0, .2, .2, .035], [0, .215, .14, .062], [0, .2, .02, .066], [0, .215, -.1, .06], [0, .25, -.16, .036]], 14), FUR, 'fur'], ...both(s => [[limb([[s * .035, .19, -.1, .026], [s * .034, .1, -.1 - s * .03, .016], [s * .034, .015, -.1 - s * .045, .013], [s * .034, .012, -.125 - s * .045, .012]], 8), FUR, 'fur'], [limb([[s * .036, .2, .14, .04], [s * .036, .13, .15 + s * .03, .024], [s * .036, .07, .19 + s * .03, .014], [s * .036, .012, .17 + s * .03, .013]], 8), FUR, 'fur']]), [limb([[0, .22, .2, .016], [0, .27, .27, .015], [0, .38, .29, .014], [0, .46, .25, .01]], 8), FUR, 'fur']]), [0, .28, -.185]]};
// Goat: body, then neck and head about its withers.
const goatBody = () => cast([[limb([[0, .66, .5, .07], [0, .66, .42, .15], [0, .6, .2, .19], [0, .6, -.05, .185], [0, .64, -.28, .15], [0, .7, -.36, .08]], 16), FUR, 'fur'], ...both(s => [[limb([[s * .09, .6, -.25, .08], [s * .09, .42, -.26, .042], [s * .09, .3, -.27, .03], [s * .09, .1, -.27, .021], [s * .09, .03, -.28, .024]], 8), FUR, 'fur'], [limb([[s * .09, .62, .36, .11], [s * .1, .44, .36, .055], [s * .1, .3, .44, .028], [s * .1, .1, .41, .021], [s * .1, .03, .4, .024]], 8), FUR, 'fur'], [new THREE.CylinderGeometry(.024, .03, .05, 8), DARK, 'matte', s * .09, .025, -.285], [new THREE.CylinderGeometry(.024, .03, .05, 8), DARK, 'matte', s * .1, .025, .395]]), [limb([[0, .7, .5, .03], [0, .76, .57, .028], [0, .8, .61, .012]], 7), FUR, 'fur']]);
const goatNeck = () => cast([[limb([[0, 0, .05, .08], [0, .03, 0, .11], [0, .15, -.09, .085], [0, .25, -.145, .064], [0, .33, -.17, .05]], 14), FUR, 'fur'], [limb([[0, .35, -.1, .045], [0, .35, -.17, .07], [0, .3, -.27, .052], [0, .25, -.36, .038], [0, .235, -.39, .02]], 12), FUR, 'fur'], [limb([[0, .25, -.31, .02], [0, .18, -.31, .018], [0, .1, -.3, .004]], 7), DARK, 'fur'], ...both(s => [[limb([[s * .03, .4, -.14, .024], [s * .05, .51, -.08, .02], [s * .08, .57, .03, .015], [s * .12, .55, .14, .005]], 8), HORN, 'wood'], [limb([[s * .055, .36, -.11, .015], [s * .13, .33, -.1, .028], [s * .19, .28, -.1, .008]], 7), FUR, 'fur'], [ball(.013, 8, 6), 0xb08a3a, 'glass', s * .058, .34, -.21]])]);
// Gull: body, one wing (right; the left is its mirror image), standing bird.
const WHITE = 0xf2f1ec, GREY = 0x8f989f, BILL = 0xd9a21f;
const gullParts = () => [[limb([[0, .0, .26, .01], [0, .0, .16, .045], [0, -.01, .02, .075], [0, .01, -.12, .06], [0, .035, -.19, .042], [0, .035, -.24, .03]], 12), WHITE, 'cloth'], [limb([[0, .033, -.215, .016], [0, .03, -.25, .013], [0, .022, -.275, .009], [0, .01, -.285, .003]], 7), BILL, 'leather'], ...both(s => [[ball(.006, 6, 5), DARK, 'glass', s * .026, .048, -.225]])];
const wing = (() => {
  const P = [], I = [], C = [], F = [], white = new THREE.Color(WHITE), grey = new THREE.Color(GREY), black = new THREE.Color(0x15171a), N = 12, M = 6; for (let i = 0; i <= N; i++) { const u = i / N, x = .04 + u * .64, lead = -.09 - .07 * Math.sin(Math.min(1, u * 2) * Math.PI / 2) + .2 * Math.max(0, u - .45) ** 1.3 * 1.9, chord = .17 * (1 - .85 * u ** 2.6); for (let j = 0; j <= M; j++) { const v = j / M; P.push(x, .02 + .045 * Math.sin(u * Math.PI * .8) + .014 * Math.sin(v * Math.PI), lead + chord * v); const c = u > .84 ? black : v > .85 || v < .06 ? white : grey; C.push(c.r, c.g, c.b); F.push(.9, 0, 0, .3); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  return s => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.map((v, k) => k % 3 ? v : s * v), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('finish', new THREE.Float32BufferAttribute(F, 4)); g.setIndex(s > 0 ? I : I.map((_, k) => I[k - k % 3 + 2 - k % 3])); g.computeVertexNormals(); return g; };
})();
const gullStanding = () => cast([[limb([[0, .15, .24, .01], [0, .17, .13, .05], [0, .2, 0, .075], [0, .26, -.09, .055], [0, .32, -.13, .04], [0, .325, -.17, .028]], 12), WHITE, 'cloth'], [limb([[0, .325, -.14, .016], [0, .32, -.18, .0135], [0, .312, -.205, .01], [0, .296, -.216, .003]], 7), BILL, 'leather'], ...both(s => [[limb([[s * .05, .23, -.06, .02], [s * .066, .21, .04, .042], [s * .045, .175, .16, .026], [s * .02, .16, .3, .005]], 8).scale(1, 1, 1), GREY, 'cloth'], [limb([[s * .028, .15, 0, .009], [s * .028, .005, 0, .006]], 5), BILL, 'leather'], [ball(1, 6, 4).scale(.02, .004, .03), BILL, 'leather', s * .028, .006, -.014], [ball(.006, 6, 5), DARK, 'glass', s * .024, .335, -.155]])]);

/* Where they live. Cats: [x, y, radius, number]; goats: herds on open slopes; gulls: [x, y, height, radius, number]. */
export const HOMES = {cats: [[-1700, 30, 45, 7], [-1760, 90, 60, 5], [-1690, 480, 90, 4], [-1870, -1130, 130, 12], [-110, -2235, 70, 4], [-820, 800, 60, 2], [20, 3010, 50, 2], [1010, 4805, 40, 1]], goats: [[-1050, -2150, 160, 9], [600, 3700, 200, 9], [-1900, -2700, 220, 9], [1500, 4200, 220, 8], [-1100, 3300, 220, 8]], gulls: [[-1600, 120, 22, 70, 7], [-1600, 420, 28, 90, 4], [-60, -2330, 24, 80, 4], [-650, 940, 26, 80, 3], [-900, -5050, 34, 120, 4], [1000, 4920, 24, 90, 3]]};
// Quays where gulls stand: [x, y, radius, number].
const ROOSTS = [[-1680, 15, 60, 6], [-1640, 480, 90, 4], [-100, -2222, 30, 3]];
const COATS = {cats: [0x4a4037, 0xc58348, 0x26221f, 0xdcd3c4, 0x8a7b69, 0x6d5a48, 0xb9793f], goats: [0x2a211b, 0x5e3f2a, 0xd9d0c0, 0x1c1816, 0x8a6a4a, 0x3b2c22]};
const cats = [], goats = [], gulls = [], perched = [], O = new THREE.Object3D(), Q = new THREE.Object3D(), M = new THREE.Matrix4(), C = new THREE.Color(); O.rotation.order = Q.rotation.order = 'YXZ';
const herd = {};
const shape = (scene, name, g, n) => { const m = new THREE.InstancedMesh(g, coat, Math.max(1, n)); m.name = 'life-' + name; m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; scene.add(m); return herd[name] = m; };
const put = (m, matrix, color) => { m.setMatrixAt(m.count, matrix); if (color !== undefined) m.setColorAt(m.count, C.set(color)); m.count++; };
const many = list => list.reduce((s, h) => s + h.at(-1), 0);
// Animals on the free `floor` around their homes, each home once all that is built there stands.
export function buildLife(scene, floor) {
  const flat = (x, y, r) => [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => Math.abs(floor(x + a, y + b) - floor(x, y)) < .1);
  for (const [cx, cy, rad, n] of HOMES.cats) settled(cx, cy, rad).then(() => { for (let k = 0, got = 0; k < 300 && got < n; k++) { const x = cx + (hash(k, cx, 1) - .5) * 2 * rad, y = cy + (hash(k, cy, 2) - .5) * 2 * rad, z = floor(x, y); if (z < WATER + .4 || z - ground(x, y) > 3 || blocked(x, y, z, .35) || !blocked(x, y, z, 2.2) || !flat(x, y, .3)) continue; got++; cats.push({x, y, z, a: hash(k, 5) * 6.28, pose: ['sit', 'lie', 'sit', 'stand', 'lie'][cats.length % 5], color: COATS.cats[Math.floor(hash(k, cy, 7) * 7)], size: .92 + .2 * hash(k, 8), look: 0, k}); } });
  for (const [cx, cy, rad, n] of HOMES.goats) settled(cx, cy, rad).then(() => { for (let k = 0, got = 0; k < 400 && got < n; k++) { const x = cx + (hash(k, cx, 3) - .5) * 2 * rad, y = cy + (hash(k, cy, 4) - .5) * 2 * rad, z = ground(x, y); if (shore(x, y) < 25 || z < 6 || steep(x, y) > .5 || Math.abs(floor(x, y) - z) > .05 || blocked(x, y, z, 1.2)) continue; got++; goats.push({x, y, z, a: hash(k, 6) * 6.28, color: COATS.goats[Math.floor(hash(k, cx, 9) * 6)], size: .85 + .25 * hash(k, 10), k}); } });
  for (const [x, y, h, rad, n] of HOMES.gulls) for (let k = 0; k < n; k++) gulls.push({x: x + (hash(k, x, 1) - .5) * rad, y: y + (hash(k, y, 2) - .5) * rad, h: h * (.6 + .8 * hash(k, 3)), r: rad * (.35 + .5 * hash(k, 4)), w: (hash(k, 5) < .5 ? -1 : 1) * (.11 + .06 * hash(k, 6)), k: hash(k, x, 7) * 40});
  for (const [cx, cy, rad, n] of ROOSTS) settled(cx, cy, rad).then(() => { for (let k = 0, got = 0; k < 400 && got < n; k++) { const x = cx + (hash(k, cx, 11) - .5) * 2 * rad, y = cy + (hash(k, cy, 12) - .5) * 2 * rad, z = floor(x, y); if (z < WATER + .5 || shore(x, y) > 6 || blocked(x, y, z, .5) || !flat(x, y, .3)) continue; got++; perched.push({x, y, z, a: hash(k, 13) * 6.28}); } });
  for (const k in CAT) shape(scene, k, CAT[k][0](), many(HOMES.cats)); shape(scene, 'cathead', catHead(), many(HOMES.cats)); shape(scene, 'goat', goatBody(), many(HOMES.goats)); shape(scene, 'neck', goatNeck(), many(HOMES.goats)); shape(scene, 'gull', cast(gullParts()), gulls.length); shape(scene, 'right', wing(1), gulls.length); shape(scene, 'left', wing(-1), gulls.length); shape(scene, 'perched', gullStanding(), many(ROOSTS));
}
// How far a goat has lowered its head at time t: 0 up, 1 at the grass.
export const graze = (t, k) => { const u = (t / 14 + k * .37) % 1; return ramp(.05, .12, u) * (1 - ramp(.72, .8, u)); };
// Wing angle of a gull: long glides between bouts of beating.
export const flap = (t, k) => { const beat = ramp(.1, .4, Math.sin(t * .5 + k)); return .1 + beat * .55 * Math.sin(t * 9 + k); };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// One step of the animals within sight of x, y at time t; cats watch who comes near, gulls roost by night.
export function live(t, x, y, night = 0) {
  if (!herd.gull) return; for (const k in herd) herd[k].count = 0;
  for (const c of cats) {
    const d = Math.hypot(c.x - x, c.y - y); if (d > 90) continue; O.position.copy(V(c.x, c.y, c.z)); O.rotation.set(0, c.a, 0); O.scale.setScalar(c.size); O.updateMatrix(); put(herd[c.pose], O.matrix, c.color);
    const want = d < 7 ? Math.max(-1.3, Math.min(1.3, wrap(Math.atan2(-(x - c.x), y - c.y) - c.a))) : .7 * Math.sin(t * .23 + c.k) ** 3; c.look += (want - c.look) * .06; Q.position.set(...CAT[c.pose][1]); Q.rotation.set(c.pose === 'lie' && d > 7 ? -.25 : 0, c.look, 0); Q.updateMatrix(); put(herd.cathead, M.multiplyMatrices(O.matrix, Q.matrix), c.color);
  }
  for (const g of goats) {
    if (Math.hypot(g.x - x, g.y - y) > 420) continue; const f = [-Math.sin(g.a), Math.cos(g.a)], pitch = Math.atan2(ground(g.x + f[0] * .3, g.y + f[1] * .3) - ground(g.x - f[0] * .4, g.y - f[1] * .4), .7);
    O.position.copy(V(g.x, g.y, g.z - .02)); O.rotation.set(pitch, g.a, 0); O.scale.setScalar(g.size); O.updateMatrix(); put(herd.goat, O.matrix, g.color); const down = graze(t, g.k); Q.position.set(0, .66, -.27); Q.rotation.set(-2.0 * down + .03 * down * Math.sin(t * 5 + g.k), (1 - down) * .5 * Math.sin(t * .3 + g.k), 0); Q.updateMatrix(); put(herd.neck, M.multiplyMatrices(O.matrix, Q.matrix), g.color);
  }
  O.scale.setScalar(1);
  if (night < .6) for (const b of gulls) {
    const a = t * b.w + b.k, px = b.x + b.r * Math.cos(a), py = b.y + b.r * .7 * Math.sin(a); if (Math.hypot(px - x, py - y) > 650) continue; const vx = -b.r * Math.sin(a) * b.w, vy = b.r * .7 * Math.cos(a) * b.w;
    O.position.copy(V(px, py, b.h + 3 * Math.sin(a * 2.3 + b.k) + Math.max(0, ground(px, py)))); O.rotation.set(0, Math.atan2(-vx, vy), Math.sign(b.w) * .32); O.updateMatrix(); put(herd.gull, O.matrix); const w = flap(t, b.k);
    for (const [name, s] of [['right', 1], ['left', -1]]) { Q.position.set(0, 0, 0); Q.rotation.set(0, 0, s * w); Q.updateMatrix(); put(herd[name], M.multiplyMatrices(O.matrix, Q.matrix)); }
  }
  for (const p of perched) { if (Math.hypot(p.x - x, p.y - y) > 200) continue; O.position.copy(V(p.x, p.y, p.z)); O.rotation.set(0, p.a + .3 * Math.sin(t * .2 + p.x), 0); O.updateMatrix(); put(herd.perched, O.matrix); }
  for (const k in herd) { const m = herd[k]; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
}
export const counts = () => ({cats: cats.length, goats: goats.length, gulls: gulls.length, perched: perched.length}), animals = {cats, goats, gulls, perched};
