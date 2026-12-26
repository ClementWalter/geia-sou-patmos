// Middle of the main square of Skala: stones in wide pale joints, the evergreens in their curved planter, the two pergolas of the cafes, the bust by the quay.
import * as THREE from 'three';
import {ground, addSolid} from '../world.js';
import {matter} from '../materials.js';
import {buildTufts} from '../plants.js';
import {Kit, box, tube, ball, slabOf, cut, pave, IRON} from '../build.js';
import {lights} from '../parts.js';
import {bustShape} from '../figure.js';
import {buildSigns} from '../shops.js';
import {southSquare} from '../skala/southsquare.js';
import {terraces} from '../skala/terraces.js';

export const claims = () => false, clear = [];
export const SQUARE = [[-1772, 40], [-1790, 46], [-1801, 24], [-1816, 4], [-1822, -12], [-1808, -30], [-1796, -44], [-1788, -72], [-1783, -72], [-1781, -30], [-1776, -20], [-1768, -4], [-1738, -11], [-1690, -21], [-1688, -12], [-1735, 2], [-1734, 14], [-1765, 24]];
// Height of the paving over the ground.
export const LIFT = .13;
// Middle, heading of the long side, length and width of each pergola.
export const WOODEN = {x: -1788.2, y: -16.2, a: -.496, L: 8.6, W: 5}, PALE = {x: -1782.3, y: 1.4, a: -.785, L: 9, W: 4};
const TREES = {x: -1785.3, y: -10.3, a: -.496}, SMALL = {x: -1786.9, y: -4.9}, BUST = {x: -1776, y: 29, a: -.35};
const TIMBER = 0x7a4a2c, CANVAS = 0xeee5cf, STEEL = 0xc9cbc8, COPING = 0xd8d0c0, BRONZE = 0x54452f, near = {fine: true};
const on = (k, {x, y, a = 0}, draw) => k.at(x, y, ground(x, y) + LIFT, a, draw);

// The photographed flags turned ochre-grey, each patch of a stone's width its own tone, the joints (the rough part of the picture) dark.
export function flags() {
  const m = matter('paving', {world: true, vertexColors: true, scale: 1.9, relief: .28}); if (m.userData.mortar) return m; m.userData.mortar = true; const compile = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { compile(s, r); s.fragmentShader = s.fragmentShader.replace('diffuseColor.rgb *= mt.c', 'mt.c = mix(max(mt.c * 0.82, vec3(0.27, 0.245, 0.2)) * vec3(1.04, 0.99, 0.8) * (0.68 + 0.64 * mnoise(vPlace.xz * 2.4)), vec3(0.15, 0.125, 0.085) * (0.8 + 0.5 * mt.c.g), 0.85 * smoothstep(0.71, 0.775, mt.m.g)); diffuseColor.rgb *= mt.c'); };
  m.customProgramCacheKey = () => key + 'mortar'; return m;
}
const ring = (n, f) => Array.from({length: n}, (_, i) => f(i / n * 2 * Math.PI));
// Low wall along an outline [[u, d], ...], from h0 to h1, `t` thick, under a flat coping; earth inside.
function bed(k, P, h1, {t = .38, h0 = -.2, wall = 'fieldstone', tint = 0xc9c9cc, soil = true} = {}) {
  const grow = q => P.map(([u, d]) => { const l = Math.hypot(u, d); return [u * (l + q) / l, d * (l + q) / l]; }), hoop = (out, inn, h, H) => { const s = new THREE.Shape(out.map(p => new THREE.Vector2(p[0], -p[1]))); s.holes.push(new THREE.Path(inn.map(p => new THREE.Vector2(p[0], -p[1])))); return [new THREE.ExtrudeGeometry(s, {depth: H - h, bevelEnabled: false}).rotateX(-Math.PI / 2), h]; };
  const [g, y] = hoop(P, grow(-t), h0, h1 - .07), [c, z] = hoop(grow(.04), grow(-t - .03), h1 - .07, h1);
  k.add(wall, g, tint, 0, y, 0); k.add('trachyte', c, COPING, 0, z, 0);
  if (soil) k.add('soil', slabOf(grow(-t).map(([u, d]) => [u, -d]), .1).rotateX(-Math.PI / 2), 0xffffff, 0, h1 - .2, 0);
  const base = k.spot(0, 0, 0)[2]; addSolid(P.map(([u, d]) => k.spot(u, 0, d).slice(0, 2)), base + h1);
}
const tuft = (k, u, h, d, r, kind) => { const [x, y, z] = k.spot(u, h, d); buildTufts([[x, y, z + .1, r, kind]]); };
// Cloth hanging from u0 to u1 with a scalloped hem.
function valance(k, L, h, d, turn = 0, u = 0, drop = .34) {
  const n = Math.round(L / .3), out = [[L / 2, 0], [-L / 2, 0]]; for (let i = 0; i < n; i++) for (const t of [0, .25, .5, .75]) out.push([-L / 2 + (i + t) * L / n, -drop + .09 * (1 - Math.sin(Math.PI * t))]); out.push([L / 2, -drop + .09]);
  k.add('cloth', slabOf(out.reverse(), .012), CANVAS, u, h, d, {ry: turn});
}
// Four iron-framed panes under a small roof.
function lantern(k, u, h, d, s = 1) {
  k.add('glass', tube(.13 * s, .08 * s, .3 * s, 4), 0xf2e2bb, u, h, d); k.add('paint', new THREE.ConeGeometry(.19 * s, .15 * s, 4), IRON, u, h + .22 * s, d); k.add('paint', tube(.1 * s, .06 * s, .05 * s, 4), IRON, u, h - .17 * s, d);
  for (let i = 0; i < 4; i++) { const c = Math.sin(i * Math.PI / 2), e = Math.cos(i * Math.PI / 2); k.bar('paint', [u + .085 * s * c, h - .15 * s, d + .085 * s * e], [u + .135 * s * c, h + .15 * s, d + .135 * s * e], .01 * s, IRON, near); }
}
const pot = (k, u, d, r, kind, tint = 0xffffff) => { k.add('terracotta', tube(.3, .21, .46, 16), tint, u, .23, d); k.add('terracotta', tube(.33, .33, .07, 16), tint, u, .45, d); k.add('soil', tube(.27, .27, .03, 12), 0xffffff, u, .475, d); k.solid(u - .25, u + .25, d - .25, d + .25, undefined, .5); tuft(k, u, .47, d, r, kind); };

// Brown timber on braced posts, bands of cream canvas between the rafters.
function wooden(k) {
  const {L, W} = WOODEN, eave = d => 2.86 - .13 * d, n = 9, span = L / n;
  for (const d of [-W / 2 + .1, W / 2 - .1]) {
    for (let i = 0; i < 4; i++) {
      const u = -L / 2 + .15 + i * (L - .3) / 3, H = eave(d); k.add('wood_paint', box(.15, H, .15), TIMBER, u, H / 2, d); k.solid(u - .1, u + .1, d - .1, d + .1, undefined, H);
      for (const s of [-1, 1]) if (i + s >= 0 && i + s < 4) k.bar('wood_paint', [u, H - .75, d], [u + .6 * s, H - .1, d], .045, TIMBER);
      k.bar('wood_paint', [u, H - .75, d], [u, H - .06 + .078 * Math.sign(d), d - .6 * Math.sign(d)], .045, TIMBER);
      if (i % 2 === (d > 0 ? 0 : 1)) { lantern(k, u, 2.02, d + .22 * Math.sign(d)); k.bar('paint', [u, 2.27, d], [u, 2.27, d + .22 * Math.sign(d)], .012, IRON, near); }
    }
    k.add('wood_paint', box(L + .3, .17, .11), TIMBER, 0, eave(d) + .06, d); valance(k, L + .5, eave(d * 1.12) + .12, d * 1.12);
  }
  const tilt = Math.atan(.13), run = (W + .5) / Math.cos(tilt);
  for (let i = 0; i <= n; i++) k.add('wood_paint', box(.07, .13, run + .3), TIMBER, -L / 2 + i * span, 3.03, 0, {rx: tilt});
  // Each band sags a little between two rafters.
  for (let i = 0; i < n; i++) k.add('cloth', new THREE.CylinderGeometry(.95, .95, run, 5, 1, true, -.53, 1.06).rotateX(Math.PI / 2), CANVAS, -L / 2 + (i + .5) * span, 3.92, 0, {rx: tilt});
  for (const s of [-1, 1]) k.sub(s * (L / 2 + .2), 3.08, 0, s * Math.PI / 2, () => k.add('cloth', box((W + .5) / Math.cos(tilt), .32, .012), CANVAS, 0, -.12, 0, {rz: s * tilt}));
  pot(k, -L / 2 - .35, W / 2 + .1, .42, 'mastic'); pot(k, L / 2 + .35, W / 2 + .1, .45, 'oleander'); pot(k, L / 2 + .4, -W / 2 + .5, .4, 'mastic', 0xffd98a);
  lights.push(k.spot(-L / 4, 2.4, 0), k.spot(L / 4, 2.4, 0));
}
// Pale metal: two bays on three pairs of square posts, a flat roof of slats, a black awning at its side, lamps of woven cane.
function pale(k) {
  const {L, W} = PALE, H = 2.8;
  for (const d of [-W / 2 + .1, W / 2 - .1]) { for (const u of [-L / 2 + .1, 0, L / 2 - .1]) { k.add('paint', box(.15, H, .15), STEEL, u, H / 2, d); k.add('paint', box(.26, .03, .26), STEEL, u, .015, d, near); k.solid(u - .1, u + .1, d - .1, d + .1, undefined, H); } k.add('paint', box(L + .1, .2, .1), STEEL, 0, H + .02, d); }
  for (const u of [-L / 2 + .1, 0, L / 2 - .1]) k.add('paint', box(.1, .2, W), STEEL, u, H + .02, 0);
  for (let i = 0; i < 20; i++) k.add('paint', box(L, .11, .035), STEEL, 0, H + .16, -W / 2 + .1 + i * (W - .2) / 19, {rx: .35});
  k.add('cloth', box(L, .02, 1.35), 0x222325, 0, H - .3, -W / 2 - .6, {rx: -.42}); k.add('cloth', box(L, .2, .015), 0x222325, 0, H - .67, -W / 2 - 1.2);
  const cane = [[.03, .34], [.07, .3], [.12, .2], [.19, .1], [.2, .02], [.13, -.08]].map(p => new THREE.Vector2(...p));
  for (let i = 0; i < 10; i++) { const u = -L / 2 + .9 + (i % 5) * (L - 1.8) / 4, d = i < 5 ? -.75 : .75, s = .85 + .12 * (i * 7 % 4), h = 2.12 + .07 * (i * 5 % 3); k.bar('paint', [u, h + .3 * s, d], [u, H, d], .008, IRON, near); k.add('cloth', new THREE.LatheGeometry(cane, 12).scale(s, s, s), [0xb78a50, 0xa87a42, 0xc49a62][i % 3], u, h, d); k.add('glass', ball(.05, 8, 6), 0xffe2b0, u, h + .08, d, near); }
  pot(k, -L / 2 - .3, W / 2 + .1, .4, 'oleander'); lights.push(k.spot(-L / 4, 2, 0), k.spot(L / 4, 2, 0));
}
// Curved planter: four thick trunks under one crown, a palm among them, shrubs, a stone basin on its foot, white urns on the coping.
function trees(k) {
  const P = ring(56, t => { const r = 1 + .07 * Math.sin(2 * t + .6) + .05 * Math.cos(3 * t); return [4.3 * r * Math.cos(t), 3.3 * r * Math.sin(t)]; }); bed(k, P, .58);
  ring(72, t => { const r = 1 + .07 * Math.sin(2 * t + .6) + .05 * Math.cos(3 * t); k.add('wood_paint', tube(.045, .045, .3, 6), 0x7b6248, (4.3 * r - .5) * Math.cos(t), .5, (3.3 * r - .5) * Math.sin(t), near); });
  for (const [u, d, r] of [[-2.1, -.5, 3.1], [.3, 1, 3.2], [2.2, -.4, 3.1], [.2, -1.5, 2.9]]) tuft(k, u, .38, d, r, 'ficus'); tuft(k, -.8, .38, 0, 2, 'palm');
  for (const [u, d, r, kind] of [[-3.1, .8, .5, 'mastic'], [-1.4, 1.8, .45, 'mastic'], [1.7, 1.8, .55, 'oleander'], [3.2, .5, .45, 'mastic'], [2.5, -1.6, .5, 'oleander'], [-2.6, -1.6, .5, 'mastic']]) tuft(k, u, .38, d, r, kind);
  k.add('trachyte', new THREE.LatheGeometry([[0, 0], [.26, 0], [.24, .1], [.11, .18], [.1, .55], [.2, .66], [.52, .84], [.56, .95], [.48, .95], [.3, .8], [0, .76]].map(p => new THREE.Vector2(...p)), 24), COPING, -.7, .38, 2.2);
  for (const t of [.35, 1.25, 2.6]) { const r = 1 + .07 * Math.sin(2 * t + .6) + .05 * Math.cos(3 * t), u = (4.3 * r - .2) * Math.cos(t), d = (3.3 * r - .2) * Math.sin(t); k.add('plaster', new THREE.LatheGeometry([[0, 0], [.1, 0], [.05, .07], [.16, .2], [.2, .3], [.15, .3], [0, .26]].map(p => new THREE.Vector2(...p)), 16), 0xffffff, u, .58, d); tuft(k, u, .82, d, .24, 'oleander'); }
}
function lamp(k) { k.add('paint', tube(.17, .2, .16, 12), IRON, 0, .08, 0); k.add('paint', tube(.09, .13, .6, 12), IRON, 0, .46, 0); k.add('paint', tube(.04, .06, 2.7, 10), IRON, 0, 2.1, 0); for (const h of [.78, 1.6, 3.2]) k.add('paint', tube(.075, .075, .05, 12), IRON, 0, h, 0, near); lantern(k, 0, 3.72, 0, 1.5); k.solid(-.12, .12, -.12, .12, undefined, 4); lights.push(k.spot(0, 3.5, 0)); }
// A flag hanging from its pole at `h`: it falls away from the hoist and folds, its nine stripes and its cross bent alike.
const FLY = 1.3, HOIST = .86;
function cloth(k, u0, u1, v0, v1, tint, h, off = 0) {
  const g = new THREE.PlaneGeometry(u1 - u0, v1 - v0, Math.max(2, Math.round((u1 - u0) * 14)), 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) + (u0 + u1) / 2, v = p.getY(i) + (v0 + v1) / 2, t = u / FLY; p.setXYZ(i, u * (.86 - .2 * t), v - .62 * t * t, .11 * t * Math.sin(u * 8.5 + v * 2) + off); }
  g.computeVertexNormals(); k.add('cloth', g, tint, .06, h, 0);
}
function flag(k, h) {
  const s = HOIST / 9, c = 5 * s, blue = 0x1658b8, white = 0xf6f6f4;
  for (let i = 0; i < 9; i++) cloth(k, i < 5 ? c : 0, FLY, -(i + 1) * s, -i * s, i % 2 ? white : blue, h);
  cloth(k, 0, c, -c, 0, blue, h); for (const off of [-.012, .012]) { cloth(k, 0, c, -3 * s, -2 * s, white, h, off); cloth(k, 2 * s, 3 * s, -c, 0, white, h, off); }
}
// The bust by the quay: a round bed with a step to sit on, cut straight along the road; pole with the flag, hydrant, bench.
function bust(k) {
  const chord = 2.1, disc = r => cut(ring(48, t => [r * Math.cos(t), r * Math.sin(t)]), [0, -1], chord);
  bed(k, disc(3.75), .3, {t: .7, soil: false}); bed(k, disc(3.15), .74, {t: .36});
  k.add('trachyte', box(.86, .22, .86), COPING, 0, .72, 0); k.add('trachyte', box(.62, 1.15, .62), COPING, 0, 1.38, 0); k.add('trachyte', box(.74, .1, .74), COPING, 0, 1.99, 0); k.add('gloss', box(.36, .24, .02), 0x6d5a3a, 0, 1.55, -.32);
  // A head and neck in dark bronze on a small square block: the walker's own, a man, no likeness.
  k.sub(0, 1.98, -.1, 0, () => {
    k.add('gloss', box(.34, .14, .3), BRONZE, 0, .13, .06); k.add('gloss', tube(.12, .15, .07, 24), BRONZE, 0, .23, .06);
    const man = bustShape(1.505, .1); if (man) { k.add('gloss', man.scale(1.6, 1.6, 1.6), BRONZE, 0, .23, 0, {ry: Math.PI});
      // His cap: a low dome on the head, which stands 10 cm ahead of the neck's foot, and a brim over the face.
      k.add('gloss', new THREE.SphereGeometry(1, 20, 6, 0, 2 * Math.PI, 0, Math.PI / 2).scale(.158, .1, .178), BRONZE, 0, .56, .1); k.add('gloss', new THREE.CylinderGeometry(.14, .14, .018, 16, 1, false, -Math.PI / 2, Math.PI), BRONZE, 0, .562, .235, {rx: .22}); }
  });
  for (const [u, d] of [[-1.05, -.25], [1, .35]]) tuft(k, u, .54, d, .55, 'olive');
  for (const [u, d, r] of [[-1.9, .5, .55], [-1.2, 1.2, .5], [-.2, 1.7, .6], [.9, 1.6, .55], [1.8, .9, .55], [2, -.3, .5], [-2, -.7, .5], [.2, 1, .45], [-.7, -1.2, .45], [.7, -1.2, .45]]) tuft(k, u, .5, d, r, 'mastic');
  k.sub(-3.35, 0, -2.45, 0, () => { k.add('paint', tube(.04, .065, 7.4, 10), 0xf1f1ee, 0, 3.7, 0); k.add('paint', ball(.08, 10, 8), 0xf1f1ee, 0, 7.44, 0); k.solid(-.1, .1, -.1, .1, undefined, 7);
    flag(k, 7.3); });
  k.sub(-4.1, 0, -2.6, 0, () => { const c = 0xb5483a; k.add('paint', tube(.13, .145, .06, 14), c, 0, .03, 0); k.add('paint', tube(.088, .1, .48, 14), c, 0, .29, 0); k.add('paint', tube(.115, .115, .04, 14), c, 0, .52, 0); k.add('paint', ball(.092, 14, 8), c, 0, .545, 0); k.add('paint', tube(.023, .023, .06, 6), c, 0, .65, 0); for (const s of [-1, 1]) k.add('paint', tube(.046, .046, .09, 10), c, s * .115, .385, 0, {rz: Math.PI / 2}); k.solid(-.16, .16, -.16, .16, undefined, .66); });
  // Bench of the road side: iron ends, seat and back of slats.
  k.sub(-.6, 0, -2.75, Math.PI, () => { for (let i = 0; i < 5; i++) k.add('wood_paint', box(1.9, .035, .075), 0x5d4634, 0, .44, -.2 + i * .1, near); for (let i = 0; i < 4; i++) k.add('wood_paint', box(1.9, .075, .035), 0x5d4634, 0, .54 + i * .1, -.27 - i * .03, near); for (const u of [-.85, .85]) { k.add('paint', box(.05, .44, .05), IRON, u, .22, .18, near); k.add('paint', box(.05, .9, .05), IRON, u, .45, -.3, {rx: -.12, ...near}); k.add('paint', box(.05, .04, .5), IRON, u, .41, -.05, near); } k.solid(-.95, .95, -.35, .25, undefined, .8); });
  k.sub(1.6, 0, -2.6, 0, () => { ring(14, t => k.bar('paint', [.17 * Math.cos(t), .1, .17 * Math.sin(t)], [.22 * Math.cos(t), .78, .22 * Math.sin(t)], .012, IRON, near)); k.add('paint', tube(.2, .16, .6, 12), 0x24272a, 0, .42, 0); k.solid(-.2, .2, -.2, .2, undefined, .8); });
}
// The small square down the main street: the green six-sided kiosk that lends books, one round tree in a white planter.
const KIOSK = {x: -1786.2, y: -41.6}, SHADE_TREE = {x: -1789.6, y: -44.2};
function kiosk(k) {
  const green = 0x24503a;
  k.add('wood_paint', tube(1.05, 1.05, 2.2, 6), green, 0, 1.1, 0);
  for (let i = 0; i < 6; i++) { const t = (i + .5) * Math.PI / 3; k.add('glass', box(.7, .7, .05), 0x1b2226, .93 * Math.sin(t), 1.55, .93 * Math.cos(t), {ry: t}); }
  k.add('wood_paint', tube(1.3, 1.3, .12, 6), 0x3c6a52, 0, 2.26, 0); k.add('wood_paint', new THREE.ConeGeometry(1.28, .9, 6), 0x93b3a0, 0, 2.77, 0); k.add('paint', ball(.08, 8, 6), green, 0, 3.27, 0);
  k.solid(-.95, .95, -.95, .95, undefined, 2.3);
}
function shadeTree(k) { bed(k, ring(24, t => [Math.cos(t), Math.sin(t)]), .5, {t: .25, wall: 'fieldstone'}); tuft(k, 0, .32, 0, 4.6, 'ficus'); }

export function build(scene) {
  const k = new Kit(), g = new THREE.Group(); g.name = 'square'; pave(k, SQUARE, 'paving', {lift: LIFT});
  on(k, WOODEN, wooden); on(k, PALE, pale); on(k, TREES, trees); on(k, BUST, bust);
  on(k, KIOSK, kiosk); on(k, SHADE_TREE, shadeTree);
  on(k, SMALL, () => { bed(k, ring(28, t => [1.3 * Math.cos(t), 1.3 * Math.sin(t)]), .5, {t: .3}); tuft(k, 0, .32, 0, 2.3, 'ficus'); for (const [u, d] of [[.6, .4], [-.5, .5], [0, -.65]]) tuft(k, u, .3, d, .38, 'mastic'); });
  for (const [x, y] of [[-1780.4, -10.6], [-1789.9, -9]]) on(k, {x, y}, lamp);
  southSquare(k);
  k.build(g, 'square'); buildSigns(scene); terraces(g, LIFT); for (const m of g.children) if (m.name === 'square-paving') m.material = flags(); scene.add(g);
}
