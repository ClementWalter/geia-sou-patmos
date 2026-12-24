// The Laertis at Grikos: a wooden ketch of 12 m, stern to the quay. Its trips are in trip.js.
import * as THREE from 'three';
import {V, addSolid, WATER} from '../world.js';
import {lines, sheet, house, body, deck, line, rail, draw} from '../hulls.js';
import {B3, CY} from '../parts.js';
import {coat} from '../solids.js';
import * as ahead from '../ahead.js';
import {BERTH, world, half} from './tour.js';

// Height of the quay, which may be built after its captain stands on it.
const QUAY = 1.12;
const NAVY = 0x0d1c4c, WHITE = 0xf2f0e8, VARNISH = 0x8a4f22, TEAK = 0xb08d62, ROOF = 0xa7c4d8, BLUE = 0x1f3f7a, CREAM = 0xeee3c4, PANE = 0x1a262e, ROPE = 0xc8b48a;
const H = lines({L: 12, B: 4, draft: .8, mid: 1.15, bow: 2.0, aft: 1.5, rake: 1.1, tail: .6, full: .36, c: .48});
const at = u => u / 12 + .5, floor = u => H.sheer(at(u)) - .34;
// The captain: pale blue shirt, a figure of the game.
const LOOK = {verb: 'do_talkSarantis', shirt: [.55, .72, .92], shorts: [.16, .2, .32], hair: [1.1, 1.05, 1], skin: [.82, .7, .62], tall: 1};

const box = (w, h, d, color, finish, x, y, z, rz = 0) => [B3(w, h, d), color, finish, x, y, z, 0, 0, rz];
const post = (x, z, y0, y1, r, color, finish = 'wood') => [CY(r * .7, r, y1 - y0, 10), color, finish, x, (y0 + y1) / 2, z];

// White wheelhouse aft under a pale blue roof: open windows all round, the door folded back inside, the wheel on its console.
function wheelhouse() {
  const y = floor(-3), wall = (w, d, x, z, h0 = -.1, h1 = .95) => box(w, h1 - h0, d, WHITE, 'enamel', x, y + (h0 + h1) / 2, z);
  return [
    wall(.05, 1.9, -2.27, 0), ...[-1, 1].map(s => wall(1.65, .05, -3.075, s * .93)),
    // The aft face leaves the doorway free.
    wall(.05, .29, -3.88, -.8), wall(.05, .99, -3.88, .45),
    // Posts and mullions of the windows, the band above them.
    ...[[-3.88, -.92], [-3.88, -.66], [-3.88, -.04], [-3.88, .45], [-3.88, .92], [-2.27, -.92], [-2.27, -.31], [-2.27, .31], [-2.27, .92], [-3.075, -.93], [-3.075, .93]].map(([x, z]) => wall(.06, .06, x, z, .95, 1.8)),
    wall(.05, 1.9, -2.27, 0, 1.8, 2.02), wall(.05, 1.9, -3.88, 0, 1.8, 2.02), ...[-1, 1].map(s => wall(1.65, .05, -3.075, s * .93, 1.8, 2.02)),
    box(1.9, .1, 2.14, ROOF, 'enamel', -3.075, y + 2.07, 0),
    box(.6, 1.8, .04, VARNISH, 'wood', -3.55, y + .9, -.68),
    box(.3, .9, 1.25, VARNISH, 'wood', -2.46, y + .45, .1), box(.22, .14, .7, 0x23282c, 'matte', -2.48, y + .97, .2),
    [new THREE.TorusGeometry(.27, .025, 6, 24), VARNISH, 'wood', -2.66, y + .98, 0, 0, Math.PI / 2], ...[0, 1, 2].map(k => [B3(.025, .66, .03), VARNISH, 'wood', -2.66, y + .98, 0, k * Math.PI / 3])];
}
// The ensign, hoisted along a white staff stepped on the stern rail: nine stripes, the cross in the upper corner next to the staff.
const STAFF = [[-5.8, floor(-5.5)], [-6.3, 2.95]];
function flag() {
  const [[x0, y0], [x1, y1]] = STAFF, lean = (x1 - x0) / (y1 - y0), blue = 0x1c5fae, top = y1 - .08, high = .06, wide = .85;
  // A point of the cloth, `u` metres out from the staff and `v` down from its head: it sags and ripples towards the fly.
  const at = (u, v) => { const y = top - v; return [x0 + lean * (y - y0) - u, y - .18 * u * u, .1 * Math.sin(u * 8.5 - v * 2) * u]; };
  const cloth = (u0, u1, k, color) => [sheet(Math.ceil((u1 - u0) / .07), 1, (i, j) => at(u0 + (u1 - u0) * i, high * (k + j))), color, 'cloth'];
  return [line([[x0, y0, 0], [x1, y1, 0]], .032, WHITE, 'enamel', 8), [new THREE.SphereGeometry(.05, 8, 6), 0xd9b13a, 'gelcoat', x1, y1 + .03, 0],
    ...Array.from({length: 9}, (_, k) => { const even = k % 2 ? WHITE : blue; return k > 4 ? [cloth(0, wide, k, even)] : [cloth(.33, wide, k, even), ...(k === 2 ? [cloth(0, .33, k, WHITE)] : [cloth(0, .135, k, blue), cloth(.135, .195, k, WHITE), cloth(.195, .33, k, blue)])]; }).flat()];
}
// The furled sail: thick low down, thin at both ends, on the line from the bowsprit's tip to the masthead.
function jib() {
  const foot = [7.64, H.sheer(1) + .12], head = [1.6, 10.2], dx = head[0] - foot[0], dy = head[1] - foot[1], L = Math.hypot(dx, dy), turn = Math.atan2(-dx, dy);
  const part = (a, b, ra, rb) => [new THREE.CylinderGeometry(rb, ra, (b - a) * L, 8), BLUE, 'cloth', foot[0] + dx * (a + b) / 2, foot[1] + dy * (a + b) / 2, 0, 0, 0, turn];
  return [part(0, .06, .015, .12), part(.06, .5, .12, .09), part(.5, 1, .09, .012)];
}
// The awning, from the wheelhouse roof forward to the mainmast over the cushion: ridged on the boom, its front corners held to the shrouds.
function awning() {
  const aft = -2.2, fore = 1.45, wide = u => 1.05 - .4 * u, high = (u, s) => 3.2 - .2 * s * s + .03 * Math.sin(u * Math.PI);
  return [[sheet(8, 8, (i, j) => [aft + (fore - aft) * i, high(i, 2 * j - 1), (2 * j - 1) * wide(i)]), CREAM, 'cloth'],
    ...[-1, 1].map(s => line([[fore, high(1, 1), s * wide(1)], [1.39, 3.05, s * 1.48]], .008, ROPE, 'cloth', 3))];
}
// Hull, deckhouses, rig and gear; bow towards +x, waterline at y = 0, port towards -z.
function ketch() {
  const d = u => floor(u), D = s => H.sheer(s) - .34, mid = floor(0);
  return [
    ...body(H, {paint: NAVY, band: VARNISH, strake: WHITE, foul: 0x121829, inside: WHITE, floor: D, cap: VARNISH, high: .42, boot: -.1, finish: 'enamel'}),
    ...rail(H, .46, .07, .06, VARNISH, 'wood'), deck(H, D, TEAK, 'deck', .02, .98, .05, .04),
    ...wheelhouse(),
    // Long coachroof with its small ports, the striped cushion and the skylights.
    ...house({x0: -1.6, x1: 2.45, w: 1.9, y: mid - .03, h: .56, nose: .7, r: .12, rake: .12, lean: .06, color: WHITE, finish: 'enamel', panes: [.3, .72, .26, .55], roof: ROOF, eave: .06}),
    ...[.65, 1.05].flatMap(x => [box(.34, .2, .8, VARNISH, 'wood', x, mid + .66, 0), box(.26, .02, .66, PANE, 'glass', x, mid + .765, 0)]),
    // Two varnished masts with their booms, sails stowed along them, and the thin stays.
    post(1.6, 0, mid, 10.2, .11, VARNISH), post(-4.65, 0, floor(-4.65), 9.3, .09, VARNISH),
    // Crosstrees.
    ...[[1.6, 5.9, .75], [1.6, 8.3, .5], [-4.65, 5.4, .65], [-4.65, 7.4, .45]].map(([x, y, w]) => box(.07, .07, 2 * w, VARNISH, 'wood', x, y, 0)),
    line([[1.5, 2.75, 0], [-1.9, 2.95, 0]], .07, VARNISH, 'wood', 8), line([[1.45, 2.88, 0], [.2, 3.02, 0], [-1.75, 3.06, 0]], .065, CREAM, 'cloth', 8),
    // Each boom hangs from its masthead by a lift.
    line([[-1.9, 2.95, 0], [1.6, 9.9, 0]], .01, 0x6f7478, 'steel', 3), line([[-6.1, 3.15, 0], [-4.65, 9.1, 0]], .01, 0x6f7478, 'steel', 3),
    line([[-4.7, 3.0, 0], [-6.1, 3.15, 0]], .05, VARNISH, 'wood'), line([[-4.75, 3.1, 0], [-5.9, 3.23, 0]], .05, CREAM, 'cloth', 8),
    ...[[[1.6, 9.5, 0], [5.7, 2.05, 0]], [[1.6, 10.1, 0], [-4.65, 9.2, 0]], [[-4.65, 9.2, 0], [-5.95, 1.55, 0]]].map(p => line(p, .008, 0x6f7478, 'steel', 3)),
    ...[-1, 1].flatMap(s => [line([[1.55, 9.4, 0], [1.35, H.sheer(at(1.3)), s * (half(1.3) - .05)]], .008, 0x6f7478, 'steel', 3), line([[1.55, 6.2, 0], [1.0, H.sheer(at(1)), s * (half(1) - .05)]], .008, 0x6f7478, 'steel', 3), line([[-4.65, 8.6, 0], [-4.4, H.sheer(at(-4.4)), s * (half(-4.4) - .05)]], .008, 0x6f7478, 'steel', 3)]),
    // Pale blue plank of the bowsprit, the dark blue jib furled from the masthead to its tip.
    box(2.3, .09, .34, ROOF, 'enamel', 6.55, H.sheer(1) + .04, 0, .03),
    ...jib(),
    ...awning(),
    // The orange lifebuoy, the flag at the stern.
    [new THREE.TorusGeometry(.27, .07, 8, 20), 0xe0601c, 'gelcoat', -3.1, floor(-3) + .9, -1.03],
    ...flag()];
}
// Half beam of the skin u metres ahead of the middle, at height y.
export const beam = (u, y) => H.point(at(u), H.at(at(u), y))[2];
// A white fender hung from the rail, lying along the skin on side `s`: leaned as the hull is, clear of its fullest part.
function fender(u, s) {
  const low = .25, high = .85, z0 = beam(u, low), z1 = beam(u, high), y = (low + high) / 2, lean = Math.atan2(z1 - z0, high - low);
  const out = Math.max(...Array.from({length: 7}, (_, k) => beam(u, low + (high - low) * k / 6) - (z0 + (z1 - z0) * k / 6))) + .15, top = s * (z1 + out);
  return [[CY(.14, .14, (high - low) / Math.cos(lean), 10), WHITE, 'gelcoat', u, y, s * ((z0 + z1) / 2 + out), s * lean, 0, 0], line([[u, high, top], [u, H.sheer(at(u)), s * half(u)]], .008, ROPE, 'cloth', 3)];
}
// What a berth needs and a crew takes in to sail: the gangway from the port quarter, clear of the name board, a stern line to each bollard
// of the spur, the white fenders.
const FOOT = [-7.9, -1.55], HEAD = [-4.85, -.62];
function ashore() {
  const y = floor(HEAD[0]) + .06, dx = HEAD[0] - FOOT[0], dz = HEAD[1] - FOOT[1], run = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx), rz = Math.atan2(y - 1.04, run);
  return [[B3(Math.hypot(run, y - 1.04), .08, .6), TEAK, 'wood', (FOOT[0] + HEAD[0]) / 2, (y + 1.04) / 2, (FOOT[1] + HEAD[1]) / 2, 0, ry, rz],
    // The port one leaves the hull forward of the plank, and passes outboard of it.
    ...[[-5.35, .46], [-4, -(half(-4) - .02)]].map(([u, z]) => { const to = z < 0 ? -2.5 : 2.5; return line([[u, H.sheer(at(u)) + .03, z], [(u - 7.75) / 2, 1.1, (z + to) / 2], [-7.75, 1.34, to]], .024, ROPE, 'cloth', 5); }),
    ...[-3.4, -1, 1.6, 3.6].flatMap(u => [-1, 1].flatMap(s => fender(u, s)))];
}

// The name, in our own lettering: cream on a board at the stern, dark letters carved in a varnished plate on each bow.
function lettering(ink, board) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), map = new THREE.CanvasTexture(c); c.width = 512; c.height = 96; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const paint = () => {
    g.clearRect(0, 0, 512, 96); g.fillStyle = board; g.beginPath(); g.roundRect(2, 2, 508, 92, 40); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 700 74px "GFS Didot", serif';
    // A light edge under each letter gives it the depth of a cut.
    g.fillStyle = '#d9a866'; g.fillText('Λαέρτης', 257, 52, 440); g.fillStyle = ink; g.fillText('Λαέρτης', 255, 50, 440);
  };
  paint(); document.fonts?.load('italic 700 74px "GFS Didot"', 'Λαέρτης').then(() => { paint(); map.needsUpdate = true; }, () => {});
  return new THREE.MeshStandardMaterial({map, transparent: true, roughness: .5, side: THREE.DoubleSide});
}
// The bow plate of side `s` (three's z): it follows the skin, so no letter sinks into it, and reads from the outside.
function plate(s, material) {
  const g = new THREE.PlaneGeometry(1.4, .26, 16, 2), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const u = at(4.25 + s * P.getX(i)), [x, y, z] = H.point(u, H.at(u, H.sheer(u) - .22 + P.getY(i)), .03); P.setXYZ(i, x, y, s * z);
  }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, material); m.name = 'laertis-name'; return m;
}
function names(group) {
  const stern = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .22), lettering('#f4e7bd', '#7a431d')); stern.position.set(-6.04, H.sheer(0) - .28, 0); stern.rotation.y = -Math.PI / 2; group.add(stern);
  const carved = lettering('#22120a', '#a5672f'); for (const s of [-1, 1]) group.add(plate(s, carved));
}
// The cushion on the coachroof: ticking of white and blue stripes 2 cm wide, fore and aft, one even tone from afar.
function cushion() {
  const ink = [0xf2, 0xf0, 0xe8, 255, 0x1f, 0x3f, 0x7a, 255], map = new THREE.DataTexture(new Uint8Array(ink), 1, 2);
  Object.assign(map, {wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, colorSpace: THREE.SRGBColorSpace, needsUpdate: true});
  const g = B3(1.7, .09, 1.5), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, 0, P.getZ(i) / .04);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({map, roughness: .95})); m.position.set(-.655, floor(0) + .61, 0); m.receiveShadow = true; m.name = 'laertis-cushion'; return m;
}

// What the trip moves: the boat, its gangway and ropes, the solid it makes at its berth, the height of its deck, and where the captain steers from, metres ahead of its middle and to port.
export const ship = {boat: null, quay: null, solid: [[-6, -1.2], [-3, -2], [2, -2], [7.5, -.2], [7.5, .2], [2, 2], [-3, 2], [-6, 1.2]].map(p => world(BERTH, p)), high: 2.4, floor, wheel: [-2.95, 0], foot: FOOT, look: LOOK, shore: QUAY};

const near0 = () => draw(ketch), near1 = () => draw(ketch, 1); ahead.plan('laertis 0', near0); ahead.plan('laertis 1', near1);
export function buildLaertis(scene) {
  const near = new THREE.Mesh(ahead.take('laertis 0', near0), coat), far = new THREE.Mesh(ahead.take('laertis 1', near1), coat), lod = new THREE.LOD(), boat = ship.boat = new THREE.Group(), quay = ship.quay = new THREE.Mesh(draw(ashore), coat);
  near.castShadow = near.receiveShadow = true; far.castShadow = true; lod.addLevel(near, 0); lod.addLevel(far, 160); quay.castShadow = quay.receiveShadow = true; boat.name = 'laertis'; boat.add(lod, quay); names(boat); boat.add(cushion());
  boat.position.copy(V(BERTH.x, BERTH.y, WATER)); boat.rotation.y = BERTH.a; scene.add(boat); addSolid(ship.solid, ship.high);
}
