// The boats of Patmos: open boats, caiques, yachts, the ferry; their berths, the bays they anchor in, and their motion.
import * as THREE from 'three';
import {V, shore, ground, steep, blocked, inPoly, addSolid, hash, world, clock, WATER} from './world.js';
import {B3, CY, lamps, shade} from './parts.js';
import {ball, cast, coat, Crowd, pipe, watch} from './solids.js';
import {FLEET, skiff, body, deck, draw, house, line, lines} from './hulls.js';
import {buildCars, park, showCars, PAINT} from './cars.js';
import * as ahead from './ahead.js';
import {BERTH as QUAY, clearOf} from './voyage.js';
import {ferryTrips, sailFerry, FOOT} from './ferry.js';
import {buildLaertis} from './grikos/laertis.js';
import {sailLaertis, laertisTrips} from './grikos/trip.js';
import {clearOf as clearOfTour} from './grikos/tour.js';
import {clearOf as clearOfFoil} from './foil/course.js';
import {SKIFF, launch, sail, float, way, ashore as landing} from './helm.js';
import {Wake} from './wake.js';
import {avatar} from './figure.js';
import {offer} from './actions.js';
import {t} from './language.js';
import {ways, take} from './ways.js';

export const claims = () => false, clear = [];

const crews = {}, boats = [];
export {boats as fleet};
// What of each kind is solid, for the board and for the eye: height of the hull, then its cabins as [from, to ahead of the middle, half width, top]; metres above the water.
const caique = [1.7, [-2.85, -.95, .95, 2.7]], yacht = k => [1.25 * k, [-1.8 * k, 3.4 * k, 1.15 * k, 1.65 * k]], launched = k => [2.1 * k, [-5.7 * k, 4.7 * k, 2.05 * k, 3.5 * k], [-4.3 * k, 1.4 * k, 1.85 * k, 4.6 * k]];
const BULK = {trawler: caique, navy: caique, red: caique, sloop: yacht(1), cutter: yacht(1.14), ketch: yacht(1.25), tender: launched(.5), launch: launched(1), excursion: launched(1.5), superyacht: launched(1.84), gulet: [2.6, [-4.6, 3.3, 1.75, 3.1]]};
// A boat of the fleet at x, y with its bow at angle a.
export function moor(kind, x, y, a, quay = false) {
  const [, l, w] = FLEET[kind]; if (boats.some(b => Math.hypot(b.x - x, b.y - y) < (b.w + w) * .95)) return false;
  boats.push({x, y, a, l, w, kind, quay, k: hash(boats.length, 7) * 6, slow: 5 / (l + 4)}); const b = boats.at(-1), [hull, ...cabins] = BULK[kind] ?? [1], c = Math.cos(a), s = Math.sin(a); b.pts = outline(b); b.solids = [b.pts, ...cabins.map(([u, v, half]) => [[u, -half], [v, -half], [v, half], [u, half]].map(([p, q]) => [x + p * c - q * s, y + p * s + q * c]))]; b.solids.forEach((pts, k) => addSolid(pts, k ? cabins[k - 1][3] : hull)); return true;
}
const outline = ({x, y, a, l, w}) => [[-l, -w], [l, -w], [l, w], [-l, w]].map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]);
const ashore = [];
// A skiff lying keel up on the ground z at x, y.
export function careen(x, y, z, a, paint) { ashore.push([x, y, z, a, paint]); const c = Math.cos(a), s = Math.sin(a); addSolid([[-2.3, -.85], [2.3, -.85], [2.3, .85], [-2.3, .85]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]), z + .9); }
let hauled = null;
// Along an edge, water on its right: sterns to the quay, `gap` metres between hulls.
export function berth(front, kinds, {gap = 1.2, from = 0, to = 1e9, seed = 1, skip = .12} = {}) {
  const L = [0]; front.forEach((p, i) => { if (i) L.push(L[i - 1] + Math.hypot(p[0] - front[i - 1][0], p[1] - front[i - 1][1])); });
  let s = from; const end = Math.min(to, L.at(-1)); for (let n = 0; s < end; n++) {
    const kind = kinds[Math.floor(hash(n, seed) * kinds.length)], [, l, w] = FLEET[kind], c = s + w + gap / 2; if (c + w > end) break; s += 2 * w + gap; if (hash(n, seed, 2) < skip) continue;
    let k = 1; while (k < L.length - 1 && L[k] < c) k++; const t = (c - L[k - 1]) / (L[k] - L[k - 1]), p = front[k - 1], q = front[k], d = [(q[0] - p[0]) / (L[k] - L[k - 1]), (q[1] - p[1]) / (L[k] - L[k - 1])], out = [d[1], -d[0]], o = l + 1.6, x = p[0] + (q[0] - p[0]) * t + out[0] * o, y = p[1] + (q[1] - p[1]) * t + out[1] * o;
    moor(kind, x, y, Math.atan2(out[1], out[0]) + (hash(n, seed, 3) - .5) * .06, true);
  }
}
const HALF = Math.PI / 2, TINT = new THREE.Color(), O = new THREE.Object3D(); O.rotation.order = 'YXZ';
// Boats around x, y and in the sight of `camera` ride the swell; those a stone's throw away cast shadows.
export function rockBoats(t, x, y, camera) {
  watch(camera); sailFerry(); sailLaertis(); if (own?.helm) { const h = own.helm; trail.follow(h.x - 2.3 * Math.cos(h.a), h.y - 2.3 * Math.sin(h.a), h.a, way(h), t); } else trail.fade(t);
  for (const k in crews) crews[k].begin();
  for (const b of boats) {
    const d = Math.hypot(b.x - x, b.y - y); if (d > 2600) continue;
    if (b.helm) { lay(b, t); crews[b.kind].add(d, O.matrix); continue; }
    O.position.set(b.x, WATER + .06 * Math.sin(t * 1.1 * b.slow + b.k), -b.y); O.rotation.set(.045 * b.slow * Math.sin(t * 1.3 * b.slow + b.k), b.a, .02 * b.slow * Math.sin(t * .9 * b.slow + b.k * 2)); O.updateMatrix(); crews[b.kind].add(d, O.matrix);
  }
  for (const k in crews) crews[k].end();
  if (hauled) { hauled.begin(); for (const [bx, by, z, a, paint] of ashore) { O.position.set(bx, z - .05, -by); O.rotation.set(0, a, 0); O.updateMatrix(); hauled.add(Math.hypot(bx - x, by - y), O.matrix, TINT.set(paint)); } hauled.end(); }
  showCars(x, y);
}

// Boats riding at anchor, clear of the `quays`.
export function anchorFleet(quays) {
  // No berth where another quay already stands.
  const decks = quays.filter(q => !q.thin).map(q => q.poly), dry = b => [-1, 0, 1].some(k => decks.some(p => inPoly(b.x + k * b.l * Math.cos(b.a), b.y + k * b.l * Math.sin(b.a), p))); for (let k = boats.length - 1; k >= 0; k--) if (dry(boats[k])) boats.splice(k, 1)[0].solids.forEach(lift);
  // Boats known at their place: Grikos, Meloi, Agriolivado, Kampos, Vagia.
  if (moor('blue', ...BERTH)) own = boats.at(-1);
  for (const b of KNOWN) moor(...b);
  // At anchor in the bays, 22 to 95 m off the shore, all heading to the wind.
  let n = 0;
  for (const [bx, cy, count, rad] of [[-1640, 330, 20, 330], [-120, -2310, 16, 210], [-640, 960, 10, 170], [-620, 2100, 8, 150], [-1390, -4960, 3, 130], [200, 3010, 9, 200], [-150, -3400, 4, 115], [130, -2330, 6, 120]]) for (let k = 0, got = 0; k < 400 && got < count; k++) {
    const x = bx + (hash(k, bx) - .5) * 2 * rad, y = cy + (hash(k, cy, 2) - .5) * 2 * rad, d = -shore(x, y), t = hash(k, 3); if (d < (t < .5 ? 34 : 18) || d > 110 || Math.hypot(x - FERRY[0], y - FERRY[1]) < 80 || quays.some(q => q.poly.some(p => Math.hypot(p[0] - x, p[1] - y) < 22)) || boats.some(b => Math.hypot(b.x - x, b.y - y) < 18) || clearOf(x, y) < 28 || clearOfTour(x, y) < 22 || clearOfFoil(x, y) < 12) continue;
    got++; n++; moor(t < .34 ? ['sloop', 'cutter', 'ketch'][n % 3] : t < .5 ? ['trawler', 'navy', 'red'][n % 3] : ['blue', 'white', 'speed', 'aqua', 'yellow', 'blue'][n % 6], x, y, 1.2 + (hash(k, 6) - .5) * .5);
  }
  moor('blue', -26, -2198, -1.9); moor('white', -93, -2214, -1.1); moor('speed', -66, -2211, -1.2);
}
// The ferry of the Piraeus line, at the quay of Skala: tall blue hull, white decks behind long windows, boats in their davits, a yellow funnel.
function ferryModel() {
  const W = 0xf4f3ee, NAVY = 0x163a7c, DIM = 0x23303a, GREEN = 0x5f7a6c, YELLOW = 0xe9b52a, STEEL = 0xc4c9cc, H = lines({L: 96, B: 15.6, draft: 3, mid: 6.6, bow: 9.4, aft: 6.6, rake: 7, tail: -1, transom: .95, full: .14, c: .42, flare: .5}), floor = u => H.sheer(u) - .4;
  const tier = (x0, x1, w, y, h, nose, panes, more = {}) => house({x0, x1, w, y, h, nose, r: .5, rake: .25, lean: 0, color: W, finish: 'enamel', panes, blind: w / 2 - .5, roof: GREEN, eave: .5, ...more});
  const parts = [...body(H, {paint: NAVY, band: W, strake: NAVY, foul: 0x7c2f22, floor, cap: W, high: .9, boot: .5, finish: 'enamel'}), deck(H, floor, GREEN, 'matte'),
    ...tier(-46, 32, 13, 6.2, 2.9, 30, [.34, .7, 1.5, .9]), ...tier(-42, 29, 13.6, 9.15, 2.8, 16, [.34, .7, 1.9, .5]), ...tier(-30, 26, 12.8, 12, 2.8, 8, [.34, .7, 1.5, .9]), ...tier(12, 25, 15.2, 14.9, 2.5, 3.4, [.4, .82, 1.5, .16], {rake: -.18, lean: -.02, blind: 0}),
    // Funnel with its dark cap and pipes, louvred casing, satellite domes, mast.
    ...house({x0: -21, x1: -10, w: 4.8, y: 14.9, h: 5.2, nose: 2.4, r: 1.2, rake: -.12, back: -.12, lean: .05, color: YELLOW, finish: 'enamel'}), ...house({x0: -21.6, x1: -10.7, w: 4.4, y: 20.1, h: 1.3, nose: 2.2, r: 1.1, rake: -.1, back: -.1, lean: .05, color: DIM, finish: 'enamel'}), ...[-.9, .9].flatMap(z => [-17.5, -15.5].map(x => [CY(.32, .32, 1.7, 14), DIM, 'matte', x, 22, z, 0, 0, .15])), ...house({x0: -29, x1: -22, w: 6, y: 14.9, h: 1.9, nose: .4, r: .3, rake: 0, color: W, finish: 'enamel'}),
    line([[17, 17.4, 0], [15.8, 24.5, 0]], .22, W, 'enamel', 10), line([[19, 17.4, 0], [16.1, 22.6, 0]], .12, W, 'enamel'), [B3(.4, .26, 4.6), W, 'enamel', 16.6, 21.4, 0], [B3(.3, .3, 3), W, 'enamel', 16.2, 23, 0], ...[-1, 1].flatMap(s => [[ball(.75, 18, 12), W, 'gelcoat', 13.6, 18.4, s * 3.6], line([[13.6, 17.3, s * 3.6], [13.6, 17.8, s * 3.6]], .22, W, 'enamel', 8)]), line([[45.5, 9.2, 0], [45.2, 13, 0]], .07, W, 'enamel'),
    // Stern door, shut, its ramp folded up against it.
    [B3(.3, 4.8, 9.4), 0x15191c, 'matte', -46.9, 3.6, 0], [B3(.28, 5.2, 8.4), 0x596066, 'steel', -47.2, 4.1, 0], ...Array.from({length: 8}, (_, k) => [B3(.08, .12, 7.8), 0x3c4246, 'steel', -47.38, 1.9 + k * .62, 0]), ...[-1, 1].map(s => line([[-47.4, 1.7, s * 4], [-47.1, 6.8, s * 4]], .05, STEEL)),
    // Door in the side for those on foot.
    ...[-1, 1].map(s => [B3(1.7, 2.3, .24), 0x15191c, 'matte', FOOT[0], 4.05, s * (H.half(FOOT[0] / 96 + .5) + .02)]),
    ...[36, 39].flatMap(x => [-2, 2].map(z => [CY(.32, .4, .7, 14), DIM, 'steel', x, floor(x / 96 + .5) + .4, z]))];
  for (const s of [-1, 1]) {
    // Covered lifeboats hung in their davits.
    for (let k = 0; k < 4; k++) { const x = -26 + k * 9; parts.push([new THREE.SphereGeometry(1, 20, 10, 0, 7, HALF, HALF).scale(3.5, 1.3, 1.2), 0xf0eee6, 'gelcoat', x, 14.0, s * 7.5], [new THREE.SphereGeometry(1, 20, 10, 0, 7, 0, HALF).scale(3.5, 1.15, 1.2), 0xd9601e, 'gelcoat', x, 14.0, s * 7.5], [B3(6.7, .12, 2.3), DIM, 'rubber', x, 14, s * 7.5]); for (const d of [-2.3, 2.3]) parts.push(line([[x + d, 12.1, s * 6.6], [x + d, 15.4, s * 6.7], [x + d, 16, s * 7.5]], .14, W, 'enamel', 6), line([[x + d, 16, s * 7.5], [x + d, 14.9, s * 7.5]], .03, DIM)); }
    for (const [x0, x1, y, z] of [[-42, 29, 12.0, 7.1], [-30, 11, 14.85, 6.8], [-46, -42.6, 9.15, 7.2]]) { for (const h of [.4, .75, 1.1]) parts.push([B3(x1 - x0, .05, .05), W, 'enamel', (x0 + x1) / 2, y + h, s * z]); for (let x = x0; x <= x1; x += 1.8) parts.push([B3(.05, 1.1, .05), W, 'enamel', x, y + .55, s * z]); }
    for (let k = 0; k < 17; k++) { const x = -33 + k * 3.6, u = x / 96 + .5, [px, py, z] = H.point(u, H.at(u, 4.3)); parts.push([CY(.3, .3, .1, 14), DIM, 'glass', px, py, s * z, HALF], [new THREE.TorusGeometry(.33, .05, 5, 16), W, 'enamel', px, py, s * (z + .03)]); }
    const [ax, ay, az] = H.point(.93, .62); parts.push([B3(.8, 1.3, .3), DIM, 'steel', ax, ay, s * az], [CY(.5, .5, .2, 14), DIM, 'steel', ax, ay + .9, s * az, HALF]);
    for (const x of [-34, -12, 10, 24]) parts.push([B3(.25, 5.4, .22), 0x12326c, 'enamel', x, 3.6, s * (H.half(x / 96 + .5) + .04)]);
  }
  const g = new THREE.Group(), glass = new THREE.MeshStandardMaterial({color: 0x18242d, roughness: .08, emissive: 0xffc06a, emissiveIntensity: 0, side: THREE.DoubleSide}), pane = p => p[2] === 'glass'; g.add(new THREE.Mesh(cast(parts.filter(p => !pane(p))), coat), new THREE.Mesh(cast(parts.filter(pane)), glass));
  shade(g); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(20, 2.5), NAMED ??= lettering('ΠΑΤΜΟΣ')); m.position.set(-1, 2.7, s * (H.half(.49) + .17)); m.rotation.y = s < 0 ? Math.PI : 0; m.receiveShadow = true; g.add(m); }
  // Gangway from the pier to the door in the side: planks, battens, rails.
  const rise = [2.95 - 1.24 + WATER, FOOT[1] - 7.7], span = Math.hypot(...rise), lean = Math.atan2(rise[0], rise[1]), planks = [[B3(1.3, .1, span), 0x8d9296, 'steel', 0, 0, 0], ...Array.from({length: 11}, (_, k) => [B3(1.2, .03, .05), 0x4a4f53, 'steel', 0, .06, -span / 2 + .3 + k * (span - .6) / 10]), ...[-.64, .64].flatMap(x => [.5, 1.0].map(h => line([[x, h, -span / 2], [x, h, span / 2]], .025, W, 'enamel')).concat([-1, -.33, .33, 1].map(k => line([[x, 0, k * span * .48], [x, 1, k * span * .48]], .025, W, 'enamel'))))];
  const plank = new THREE.Mesh(cast(planks), coat); plank.name = 'gangway'; plank.position.set(FOOT[0], (2.95 + 1.24 - WATER) / 2, -(FOOT[1] + 7.7) / 2); plank.rotation.x = -lean; plank.castShadow = plank.receiveShadow = true; g.add(plank);
  g.userData.glass = glass; return g;
}
ahead.plan('ferry', ferryModel);
export function buildFerry(scene) { const g = ahead.take('ferry', ferryModel); g.position.copy(V(...FERRY, WATER)); g.rotation.y = FERRY_YAW; scene.add(g); g.name = 'ferry'; lamps.push(g.userData.glass); delete g.userData.glass; return g; }
// Plain white capitals, spaced, on nothing.
let NAMED = null;
function lettering(word) { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1024; c.height = 128; g.fillStyle = '#f4f3ee'; g.font = '600 118px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '60px'; g.fillText(word, 542, 68); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return new THREE.MeshStandardMaterial({map, transparent: true, roughness: .4, polygonOffset: true, polygonOffsetFactor: -1}); }
const KNOWN = [['sloop', -47, -2209, -2.1], ['navy', -56, -2204, -2.4], ['cutter', -36, -2212, -1.9], ['trawler', -27, -2208, -1.7], ['ketch', -20, -2216, -1.7], ['blue', -61, -2199, -2.4], ['white', -52, -2196, -2.2], ['yellow', -44, -2197.5, -2], ['launch', -33, -2195, -1.8], ['blue', -790, 792, 2.2], ['white', -784, 797, 2.1], ['aqua', -787, 783, 2.3], ['red', -745, 850, 1.3], ['trawler', -735, 870, 1.2], ['sloop', -640, 960, 1.3], ['white', -682, 2146, .4], ['blue', -690, 2090, 1.1], ['yellow', -660, 2110, 1.4], ['launch', -660, 1950, 1.2], ['aqua', 166, 3047, .5], ['trawler', 230, 3010, 1.2], ['blue', 300, 3080, 1.4], ['yellow', 330, 3085, 1.1], ['white', 780, 2985, 1.3]];
// Where cars stand behind the beaches: Lambi, Kampos, Agriolivado.
const BEACH = [[1008, 4800, 1.4], [1012, 4800, 1.5], [1016, 4801, 1.45], [1021, 4801, 1.4], [42, 3010, 1.6], [46, 3010, 1.55], [51, 3010, 1.6], [57, 3011, 1.5], [-814, 2075, .8], [-810, 2075, .75], [-806, 2076, .8]];
const FERRY = [QUAY.x, QUAY.y], FERRY_YAW = QUAY.a; let ferry = null;
// Ropes: stern lines to the quay behind, a bow line down to the anchor.
function moorings(scene) {
  const parts = [], HIGH = {trawler: [1.5, 1.95], navy: [1.5, 1.95], red: [1.5, 1.95], sloop: [1.1, 1.4], ketch: [1.35, 1.75], cutter: [1.2, 1.6], launch: [1.5, 2.5], superyacht: [2.8, 4.6], gulet: [2.9, 3.4]};
  for (const b of boats) if (b !== own) {
    const [aft, bow] = HIGH[b.kind] || [.8, .95], c = Math.cos(b.a), s = Math.sin(b.a), at = (u, v, z) => [b.x + u * c - v * s, z + WATER, -(b.y + u * s + v * c)], sag = (p, q, d) => [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - d, (p[2] + q[2]) / 2], q], rope = pts => parts.push([pipe(pts, .016, 4, 6), 0xb9a883, 'cloth']);
    if (b.quay) for (const v of [-1, 1]) rope(sag(at(.35 - b.l, v * b.w * .55, aft), at(-b.l - 1.75, v * b.w * .95, 1.22), .12)); rope(sag(at(b.l * .93, 0, bow), at(b.l + 2.5 + bow, 0, -.5), .1));
  }
  const m = new THREE.Mesh(cast(parts), coat); m.name = 'moorings'; scene.add(m);
}
// The ferry, one instanced mesh per kind of boat, and the vehicles parked so far.
export function build(scene) {
  BEACH.forEach(([x, y, a], k) => { const z = ground(x, y); if (shore(x, y) > 3 && steep(x, y) < .12 && !blocked(x, y, z, 2)) park('car', x, y, z, a, PAINT[k % PAINT.length]); });
  if (ashore.length) hauled = new Crowd(scene, 'fleet-skiff', [40, 400].map((reach, level) => [draw(skiff, level), reach]), ashore.length, true);
  ferry = buildFerry(scene); buildLaertis(scene); buildCars(scene); moorings(scene);
  for (const kind in FLEET) { const n = boats.filter(b => b.kind === kind).length; if (n) crews[kind] = new Crowd(scene, 'fleet-' + kind, [70, 320, 2600].map((reach, level) => [ahead.take(`${kind} ${level}`, () => draw(FLEET[kind][0], level)), reach]), n); }
}
// From the hills first, the quickest made.
for (const level of [2, 1, 0]) for (const kind in FLEET) ahead.plan(`${kind} ${level}`, () => draw(FLEET[kind][0], level));

// --- The small boat one steers ------------------------------------------------------
// Off the shingle of the south cove, stern to the strand, bow to the open bay.
const BERTH = [-1582.7, -74.9, .75], STERN = [-1.7, .16];
const trail = new Wake(1, .45, 150);
let own = null, spot = null, wait = 0, last = null;
// Lays O on the waves as the boat under way lies.
function lay(b, t) { const f = float(b.helm, t, .35); O.position.set(b.x, WATER + f.z, -b.y); O.rotation.set(f.roll, b.a, f.pitch); O.updateMatrix(); }
// Nearest point of the hull to a walker.
function side(b, me) { const c = Math.cos(b.a), s = Math.sin(b.a), dx = me.x - b.x, dy = me.y - b.y, u = Math.max(-b.l, Math.min(b.l, dx * c + dy * s)), v = Math.max(-b.w, Math.min(b.w, dy * c - dx * s)); return [b.x + u * c - v * s, b.y + u * s + v * c, WATER + .5]; }
// A boat under way is no obstacle to itself, nor to the camera behind it.
function lift(pts) { for (const list of world.solids.values()) { const k = list.findIndex(s => s.pts === pts); if (k >= 0) list.splice(k, 1); } }
/* Lets `me` board the small boat, steer it and step ashore, and take the ferry; `floor(x, y)` is the height a walker stands at, `say(title, text)` shows a word, `settle(x, y)` builds at once what stands around a spot. */
export function embark(me, floor, say, settle) {
  ferryTrips(me, floor, ferry, lift, say, settle); laertisTrips(me, floor, say, lift, settle).catch(e => console.error(e));
  if (!own) return; const b = own, sea = {
    open: (x, y) => floor(x, y) < WATER - .3 && !blocked(x, y, WATER, .15, 1.5),
    stand(x, y) { const z = floor(x, y); return z > WATER - .4 && z < WATER + 1.7 && !blocked(x, y, z, .35) ? z : null; }};
  ways.boat = {
    eye: 1.75, back: () => 3.2 + .25 * Math.abs(me.speed), pose: 'stand', steer: true, out: 'do_boatOff', slow: .9, engine: .05, rev: () => 34 + 22 * Math.abs(b.helm.gas),
    step(_, dt, {fw, sd, quick}) {
      const h = b.helm, a = h.a; sail(h, {gas: fw * (fw > 0 && !quick ? .6 : 1), helm: sd}, dt, sea);
      me.yaw += Math.atan2(Math.sin(h.a - a), Math.cos(h.a - a)); me.face = h.a - HALF; me.x = b.x = h.x; me.y = b.y = h.y; b.a = h.a; me.z = WATER; me.speed = way(h);
      if ((wait -= dt) <= 0) { wait = .2; spot = landing(h, sea, b); } return 0;
    },
    // The helmsman stands at the tiller and leans with the hull.
    draw() { const A = avatar.root; lay(b, clock.value); A.position.set(STERN[0], STERN[1], 0).applyMatrix4(O.matrix); A.quaternion.copy(O.quaternion).multiply(TURN); },
    // Only where there is ground to step on.
    get leave() { return spot && (() => {
      const [x, y, z] = spot; b.helm = null; addSolid(b.pts = outline(b), 1); take(me, null); Object.assign(me, {x, y, z, swim: 0}); spot = null; return true;
    }); },
    // Asked to get off where there is no ground near, or with way on.
    stuck: () => say(t('boatShore'), ''),
    home: () => last,
    // Back at its berth, nobody aboard.
    moor() { lift(b.pts); b.helm = spot = null; [b.x, b.y, b.a] = BERTH; addSolid(b.pts = outline(b), 1); },
  };
  offer({at: () => side(b, me), reach: 2.6, high: 1.2, verb: 'do_boatOn', when: () => !me.air, act() {
    last = {x: me.x, y: me.y, yaw: me.yaw}; lift(b.pts); b.helm = launch(SKIFF, b.x, b.y, b.a); spot = null; wait = 0; take(me, 'boat'); me.face = me.yaw = b.a - HALF; me.x = b.x; me.y = b.y; me.z = WATER;
  }});
}
const TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -HALF);
