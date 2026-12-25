// Rooms one walks into from the street, each behind a true opening: the scooter rental of Skala. Walls and floor always stand; the furniture is made when the eye comes near.
import * as THREE from 'three';
import {ground, addSolid, eye, V} from './world.js';
import {Kit} from './kit.js';
import {raise, frame} from './blocks.js';
import {cast, coat} from './solids.js';
import {scooterParts, wheelsInPlace} from './scooter.js';
import {B3, CY, lights} from './parts.js';
import {fading, arrive} from './fade.js';
import {indoors} from './indoors.js';
import {get} from './get.js';
import {stand} from './people.js';
import {opening} from './shops.js';
import {furnishCafe} from './petrino.js';
import {buildTufts} from './plants.js';
import {RENTAL, PLANS, footing, petrino, roomAt} from './roomplan.js';

export {roomAt};
export const rooms = {rental: {door: RENTAL.door, clerk: RENTAL.clerk, wait: RENTAL.wait}};

// The cafe's room stands once its house does: walls, ceiling and furniture, and the places of the waiter and the chairs in `rooms.petrino`.
function cafe(scene, shop) {
  const door = opening('petrino'), flat = petrino(door); if (!flat) return null;
  // The paving of the square runs under the house: the floor lies above its highest point.
  const [a, b, c, e] = flat.room, level = Math.max(...[0, .25, .5, .75, 1].flatMap(i => [0, .25, .5, .75, 1].map(j => ground(...flat.at(a + (b - a) * i, c + (e - c) * j)) + .17))), P = petrino(door, level);
  PLANS.petrino = P; rooms.petrino = {door: P.door, waiter: P.waiter, seats: P.seats}; for (const [pts, z, base] of P.solids) addSolid(pts, z, base);
  const [u0, u1, v0, v1] = P.room; for (const u of [u0 + 1.1, u0 + 2.6]) lights.push([...P.at(u, v1 - 2.1), P.floor + 2.2]); lights.push([...P.at((u0 + u1) / 2, (v0 + v1) / 2), P.floor + 2.6]);
  stand(scene, 'waiter', {x: P.waiter[0], y: P.waiter[1], face: P.waiter[3]});
  return indoors(furnishCafe(P, shop.stones));
}

// The cafe's waiter and its six chairs, for the service of src/table.js.
export const CAFE = {id: 'waiter', count: 6, plan: () => PLANS.petrino ?? null};

// The house of the map that stands for the rental and its neighbours.
export const claims = b => b.p?.[0] === -1678.8 && b.p[1] === -37.8;
export const clear = [RENTAL.outline, RENTAL.yard];
export function top(x, y) {
  if (PLANS.petrino && roomAt(x, y) === 'petrino') return PLANS.petrino.floor;
  return Math.abs(x + 1677) < 9 && Math.abs(y + 41) < 8 ? footing(x, y, ground) : null;
}

const YELLOW = '#f2cf1d', INK = '#1d2430', BLUE = [.03, .16, .42], RED = 0x9c1f1c;
// The finish of cast solids, for furniture that comes in softly.
const soft = coat.clone(); soft.onBeforeCompile = coat.onBeforeCompile; soft.name = 'furniture'; fading(soft);

// All signs on one sheet, in plain letters of our own: [x, y, width, height] in its pixels.
const SHEET = {over: [0, 0, 1024, 512], strip: [0, 512, 1024, 128], tall: [0, 640, 1024, 128], jamb: [0, 768, 256, 256]};
function signs() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), put = (s, x, y, px, color) => { g.font = `800 ${px}px "Alegreya Sans", sans-serif`; g.fillStyle = color; g.fillText(s, x, y); };
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = YELLOW; g.fillRect(0, 0, 1024, 1024); put('MOTO RENT', 512, 100, 130, INK); put('PATMOS EXPRESS', 512, 262, 136, '#b3201d'); put('RENT A CAR', 512, 420, 130, INK);
  g.fillStyle = '#a81f1c'; g.fillRect(0, 512, 1024, 128); put('CAR · MOTO · ATV', 512, 580, 104, '#fff'); put('RENT A CAR & MOTO', 512, 708, 104, INK); ['CAR', 'MOTO', 'ATV', 'E-BIKE'].forEach((s, i) => put(s, 128, 802 + i * 63, 56, INK));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({map: t, roughness: .6});
}
// A sign w by h metres at u, v and height z, facing the street; `up` turns its line upright, read downwards.
function plate(mat, name, w, h, u, v, z, up = false) {
  const g = new THREE.PlaneGeometry(up ? h : w, up ? w : h), [x, y, W, H] = SHEET[name], uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, (x + uv.getX(k) * W) / 1024, 1 - (y + (1 - uv.getY(k)) * H) / 1024);
  if (up) g.rotateZ(-Math.PI / 2); const m = new THREE.Mesh(g, mat), [X, Y] = RENTAL.at(u, v); m.position.copy(V(X, Y, z)); m.rotation.y = Math.atan2(RENTAL.d[1], RENTAL.d[0]); m.receiveShadow = true; return m;
}

/* What is made only when the eye comes within `reach` metres, and shown up to a little beyond; it comes in softly. */
class Furnished extends THREE.LOD {
  constructor(at, reach, make) { super(); this.spot = V(...at); this.reach = reach; this.make = make; this.inner = null; }
  update() {
    const d = this.spot.distanceTo(eye.value); const made = !this.inner && d < this.reach && this.make(); if (made) { this.add(this.inner = made); made.traverse(m => m.isMesh && arrive(m)); }
    if (this.inner) this.inner.visible = d < this.reach + 15;
  }
}

// Furniture of the rental, on its own axes: x along the front, y up from the floor, z out to the street.
function furnish() {
  const g = new THREE.Group(), P = RENTAL, WOOD = 0xa8662c, STEEL = 0xb9bec2, DARK = 0x1b1d20, {counter: c, shelf: f} = P.things, parts = [], back = -P.room[3];
  // Counter: orange wood under a pale top; a screen seen from behind, papers, a tray.
  { const w = c[1] - c[0], x = (c[0] + c[1]) / 2, z = -(c[2] + c[3]) / 2, D = c[3] - c[2]; parts.push([B3(w - .06, .94, D - .08), 0xc4621f, 'wood', x, .49, z], [B3(w, .05, D + .06), 0xd9d2c4, 'enamel', x, 1, z], [B3(w - .02, .08, D - .04), DARK, 'matte', x, .04, z]);
    for (let k = 1; k < 4; k++) parts.push([B3(.015, .84, .01), 0x7a3c14, 'wood', c[0] + k * w / 4, .5, -c[2] - .038]);
    parts.push([B3(.46, .3, .025), DARK, 'matte', x + .62, 1.29, z - .05, -.12, .25], [B3(.05, .16, .04), DARK, 'matte', x + .62, 1.09, z - .07], [B3(.2, .012, .15), DARK, 'matte', x + .62, 1.03, z - .07], [B3(.21, .012, .3), 0xf3f1ea, 'matte', x - .2, 1.031, z, 0, .2], [B3(.21, .008, .3), 0xe8eef2, 'matte', x - .5, 1.03, z + .03, 0, -.12], [B3(.26, .03, .18), 0x3d5a66, 'enamel', x - .9, 1.04, z]); }
  // Red cupboards along the back wall, the board of keys between them.
  for (const x of [-2.4, 1.2]) parts.push([B3(1.1, 2, .3), RED, 'enamel', x, 1.02, back + .16], [B3(.012, 1.9, .012), DARK, 'matte', x, 1.02, back + .315], ...[-.06, .06].map(o => [B3(.014, .16, .02), STEEL, 'steel', x + o, 1.05, back + .32]));
  { const x = -.6, z = back + .02; parts.push([B3(1.2, .62, .025), WOOD, 'wood', x, 1.75, z]); for (let k = 0; k < 18; k++) { const u = x - .45 + (k % 6) * .18, y = 1.95 - Math.floor(k / 6) * .19; parts.push([CY(.004, .004, .04, 5), STEEL, 'steel', u, y, z + .03, Math.PI / 2]); if (k % 5 !== 3) parts.push([B3(.012, .05, .004), STEEL, 'steel', u, y - .035, z + .035], [B3(.026, .042, .006), [0xc2452f, 0x2f6a8f, 0xd9a531][k % 3], 'enamel', u + .004, y - .085, z + .035]); } }
  // Red shelves of helmets along the right wall.
  { const z = -(f[2] + f[3]) / 2, D = f[3] - f[2], x = (f[0] + f[1]) / 2, tone = [0xe9e7e0, 0x1f2326, 0xd8d21e, 0xe9e7e0, 0x1f2326, 0xc9ccd0, 0xb5342a]; parts.push([B3(.03, 2.3, D), RED, 'enamel', f[1] - .02, 1.15, z]);
    for (let r = 0; r < 6; r++) parts.push([B3(.38, .03, D), RED, 'enamel', x, .22 + r * .38, z]); for (let q = 0; q < 5; q++) parts.push([B3(.38, 2.3, .035), RED, 'enamel', x, 1.15, z + (q / 4 - .5) * (D - .035)]);
    for (let r = 0; r < 5; r++) for (let k = 0; k < 12; k++) { const q = (r * 7 + k * 5) % 11; if (q === 4) continue; const at = z - D / 2 + .2 + k * (D - .4) / 11, turn = Math.PI / 2 + .45 * Math.sin(k * 2.3 + r), y = .36 + r * .38; parts.push([new THREE.SphereGeometry(.125, 14, 9, 0, 7, 0, 2.45).scale(.92, 1.16, 1.1), tone[(k * 3 + r * 2) % 7], 'enamel', x - .02, y, at, 0, turn], [new THREE.SphereGeometry(.129, 10, 4, Math.PI * 1.22, Math.PI * .56, 1.2, .6).scale(.92, 1.16, 1.1), 0x14181b, 'glass', x - .02, y, at, 0, turn]); } }
  // Fire extinguisher at the end of the shelves; the two lit panels of the ceiling.
  parts.push([CY(.07, .07, .42, 14), 0xb3241c, 'enamel', 1.62, .24, -.6], [CY(.02, .03, .08, 8), DARK, 'matte', 1.62, .49, -.6]);
  const solid = new THREE.Mesh(cast(parts), soft); solid.receiveShadow = true; g.add(solid);
  const pane = new THREE.PlaneGeometry(1.5, .8).rotateX(Math.PI / 2), white = fading(new THREE.MeshBasicMaterial({color: 0xfff6e2})); for (const z of [-2.2, -4.9]) { const m = new THREE.Mesh(pane, white); m.position.set(-.7, P.ceiling - P.floor - .015, z); g.add(m); }
  // Scooters in two rows on the left, their noses to the door.
  [0xe4e3de, 0x4d443d].forEach((paint, i) => { const one = cast([...scooterParts(paint), ...wheelsInPlace()]); for (const [x, z, turn] of [[[-2.72, -2.15, .1], [-1.85, -4.2, -.08]], [[-1.88, -2.2, -.06], [-2.7, -4.25, .07]]][i]) { const m = new THREE.Mesh(one, soft); m.position.set(x, .005, z); m.rotation.y = Math.PI + turn; m.receiveShadow = true; g.add(m); } });
  g.position.copy(V(...P.door, P.floor)); g.rotation.y = Math.atan2(P.d[1], P.d[0]); return indoors(g);
}

// Walls seen from within, floor and ceiling.
function lining(kit) {
  const P = RENTAL, [u0, u1, v0, v1] = P.room, F = P.floor, C = P.ceiling, h = P.half, at = (u, v, z) => [...P.at(u, v), z], LIME = [.93, .9, .83], FLOOR = [.55, .54, .52];
  const face = (a, b, z0 = F, z1 = C) => kit.poly('plaster', [at(...a, z0), at(...b, z0), at(...b, z1), at(...a, z1)], LIME);
  face([-h, v0], [u0, v0]); face([u0, v0], [u0, v1]); face([u0, v1], [u1, v1]); face([u1, v1], [u1, v0]); face([u1, v0], [h, v0]); face([h, v0], [-h, v0], P.head, C);
  // Cheeks and lintel of the opening, and its sill.
  face([h, v0], [h, 0], F, P.head); face([-h, 0], [-h, v0], F, P.head); kit.poly('plaster', [at(-h, 0, P.head), at(-h, v0, P.head), at(h, v0, P.head), at(h, 0, P.head)], LIME); kit.poly('plaster', [at(-h, 0, F), at(h, 0, F), at(h, v0, F), at(-h, v0, F)], [.72, .68, .6]);
  kit.poly('plaster', [at(u0, v0, F), at(u1, v0, F), at(u1, v1, F), at(u0, v1, F)], FLOOR); kit.poly('plaster', [at(u0, v0, C), at(u0, v1, C), at(u1, v1, C), at(u1, v0, C)], LIME);
}

// Street side of the rental: blue surround, folded leaf, ramp, pot, balcony, sign on its posts under the trees.
function front(kit, group) {
  const P = RENTAL, h = P.half, F = P.floor, turn = Math.atan2(P.d[1], P.d[0]), slab = (name, u, v, z, w, d, H, col, a = 0) => kit.box(name, ...P.at(u, v), z, w, d, H, turn + a, col), low = z => z - .5, base = ground(...P.at(0, -.1));
  for (const s of [-1, 1]) slab('plaster', s * (h + .11), -.02, low(base), .22, .1, P.head + .22 - low(base), BLUE); slab('plaster', 0, -.02, P.head, 2 * h, .1, .22, BLUE); slab('concrete', 0, -.02, low(base), 2 * h, .1, F - low(base), [.72, .68, .6]);
  // Leaf folded back into the room, on the left.
  slab('plaster', -h + .03, .62, F + .02, .05, .52, P.head - F - .06, [.86, .87, .84]); for (const [z, H] of [[.15, .7], [1, 1.3]]) slab('plaster', -h + .062, .62, F + z, .02, .34, H, [.76, .78, .76]);
  { const [u0, u1, v0, v1] = P.ramp, z = footing(...P.at(-.3, v0 + .001), ground) + .01, at = (u, v, H) => [...P.at(u, v), H], b = [.09, .25, .62]; kit.poly('plaster', [at(u0, v0, z), at(u1, v0, z), at(u1, v1, F), at(u0, v1, F)], b); kit.poly('plaster', [at(u0, v1, low(z)), at(u0, v0, low(z)), at(u0, v0, z), at(u0, v1, F)], b); kit.poly('plaster', [at(u1, v0, low(z)), at(u1, v1, low(z)), at(u1, v1, F), at(u1, v0, z)], b); kit.poly('plaster', [at(u0, v0, low(z)), at(u1, v0, low(z)), at(u1, v0, z), at(u0, v0, z)], b); }
  { const [u0, u1, v0, v1] = P.things.pot, [x, y] = P.at((u0 + u1) / 2, (v0 + v1) / 2), z = ground(x, y) + .1; kit.drum('terracotta', x, y, z, .13, .21, .34, [1, 1, 1], 18); kit.drum('terracotta', x, y, z + .34, .21, .15, .16, [1, 1, 1], 18); kit.drum('terracotta', x, y, z + .5, .18, .18, .04, [1, 1, 1], 18, false); }
  // Balcony of dark wood over the neighbour's door.
  { const z = F + 3.26, W = 2.2, u = -2.3, D = .95, wood = [.16, .09, .06]; slab('plaster', u, -D / 2, z - .16, W, D, .16, [.95, .95, .94]); for (const [H, s] of [[.08, .05], [.98, .07]]) { slab('wood', u, -D + .05, z + H, W, .06, s, wood); for (const e of [-1, 1]) slab('wood', u + e * (W / 2 - .04), -D / 2, z + H, .06, D - .06, s, wood); }
    for (let k = 0; k <= 18; k++) slab('wood', u - W / 2 + .04 + k * (W - .08) / 18, -D + .05, z + .1, .035, .03, .9, wood); for (const e of [-1, 1]) for (let k = 0; k < 7; k++) slab('wood', u + e * (W / 2 - .04), -D + .15 + k * .125, z + .1, .03, .035, .9, wood); }
  const mat = signs(); group.add(plate(mat, 'over', 2.35, 1.12, 0, -.09, P.head + .82), plate(mat, 'tall', .36, 2.7, h + .44, -.03, F + 1.35, true), plate(mat, 'jamb', .46, 1.7, -h - .5, -.03, F + 1.3));
  // The sign one sees from the road, on two steel posts.
  { const v = -7.2, g = ground(...P.at(0, v)); for (const u of [-1.45, 1.45]) { const [x, y] = P.at(u, v); kit.drum('metal', x, y, g - .3, .04, .04, 4.75, [.75, .77, .78], 10); addSolid([[x - .07, y - .07], [x + .07, y - .07], [x + .07, y + .07], [x - .07, y + .07]], g + 4.4); } slab('metal', 0, v, g + 2.55, 2.84, .06, 1.9, [.8, .8, .78]); group.add(plate(mat, 'over', 2.8, 1.4, 0, v - .04, g + 3.72), plate(mat, 'strip', 2.8, .4, 0, v - .04, g + 2.8));
    // The same board on the side of the house.
    for (const [name, h, z] of [['over', 1.4, 3.72], ['strip', .4, 2.8]]) { const m = plate(mat, name, 2.8, h, 0, v + .04, g + z); m.rotation.y += Math.PI; group.add(m); } }
}

// Built after the start button, as far places are.
export const jobs = scene => [{x: RENTAL.door[0], y: RENTAL.door[1], reach: 40, work: function* () { build(scene); }}];
function build(scene) {
  const P = RENTAL, F = P.floor, kit = new Kit(), group = new THREE.Group(), R = frame(P.door, [-P.d[0], -P.d[1]], P.w), STONE = [.66, .58, .46], GREY = [.6, .66, .7], vol = ([u0, u1, v0, v1]) => ({a: [-u1, -u0], b: [v0, v1]}); group.name = 'rooms';
  const window = (at, z, more) => ({at, z, w: .85, h: 1.25, kind: 'window', frame: .16, stoneCol: STONE, ...more}), door = (at, z, more) => ({at, z, w: .9, h: 2.2, kind: 'door', frame: .16, stoneCol: STONE, ...more});
  raise(kit, kit, R, [
    {...vol(P.shell), roof: P.roof, parapet: P.crest - P.roof, open: {W: [{at: 0, z: P.floor, w: 2 * P.half, h: P.head - P.floor, kind: 'open', frame: 0, deep: P.wall}, door(2.3, F + 3.26), window(-.6, F + 4.3)], S: null, N: null}},
    {...vol(P.low.east), roof: P.lowRoof, open: {W: [door(4.5, F - .2, {col: [.86, .86, .82]}), window(6.2, F + .75)], S: null}}, {...vol(P.low.west), roof: P.lowRoof, open: {W: [door(-3.4, F - .2, {col: GREY, frame: .06}), door(-4.6, F - .2, {col: GREY, frame: .06}), window(-6.5, F + .8, {col: GREY, frame: .06})], N: null}},
    {...vol(P.low.back), roof: P.lowRoof, top: [.86, .5, .36]},
  ], {wall: 'limewash', col: [.95, .95, .94], stone: 'plaster', win: {pitch: 3.4, frame: .1}});
  for (const [pts, z, base] of P.solids) addSolid(pts, z, base); const inner = new Kit(); lining(inner); group.add(indoors(inner.meshes(new THREE.Group()))); front(kit, group);
  // White wall round the yards behind.
  for (const [a, b] of [[[7.4, 7.5], [6.2, 26]], [[6.2, 26], [-6.2, 27.2]], [[-6.2, 27.2], [-7, 18.7]]]) { const p = P.at(...a), q = P.at(...b), l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [(q[1] - p[1]) / l * .15, (p[0] - q[0]) / l * .15], pts = [[p[0] + n[0], p[1] + n[1]], [q[0] + n[0], q[1] + n[1]], [q[0] - n[0], q[1] - n[1]], [p[0] - n[0], p[1] - n[1]]]; kit.prism('limewash', pts, F - 1.2, F + 1.9, [.95, .95, .94]); addSolid(pts, F + 1.9); }
  // The two big trees that shade the forecourt.
  for (const [u, v, r] of [[-4.3, -5.6, 3], [4.6, -8.4, 3.2]]) { const [x, y] = P.at(u, v), z = ground(x, y); buildTufts([[x, y, z, r, 'ficus']]); addSolid([[x - .25, y - .25], [x + .25, y - .25], [x + .25, y + .25], [x - .25, y + .25]], z + 2.4); }
  kit.meshes(group); { const [x, y] = P.at(-.7, 3.5); lights.push([x, y, P.ceiling - .3]); }
  group.add(new Furnished([...P.at(-.7, 4), P.floor + 1], 45, furnish)); scene.add(group);
  // The cafe's room is made where data/shops.json opens its house.
  get('data/shops.json').then(r => r.json()).then(({shops}) => { const shop = shops.find(s => s.id === 'petrino'); if (shop?.room) group.add(new Furnished([-1796.5, -8, 3], 45, () => cafe(scene, shop))); }, e => console.warn('no cafe', e.message));
  return group;
}
