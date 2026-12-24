// The Laertis at Grikos: a wooden ketch of 12 m, stern to the quay, Sarantis beside its gangway; he takes the walker aboard and
// round the coast, at the wheel, with a word at each place.
import * as THREE from 'three';
import {V, addSolid, clock, WATER} from '../world.js';
import {lines, sheet, house, body, deck, line, rail, draw} from '../hulls.js';
import {B3, CY} from '../parts.js';
import {coat} from '../solids.js';
import {Wake} from '../wake.js';
import {offer, deeds} from '../actions.js';
import {own} from '../language.js';
import {ways, take} from '../ways.js';
import {stand, people} from '../people.js';
import {get} from '../get.js';
import * as later from '../later.js';
import {BERTH, DECK, LONG, sailing, pace, world, half} from './tour.js';

// Height of the quay, which may be built after its captain stands on it.
const QUAY = 1.12;
const NAVY = 0x18233f, WHITE = 0xf2f0e8, VARNISH = 0x8a4f22, TEAK = 0xb08d62, ROOF = 0xa7c4d8, BLUE = 0x1f3f7a, CREAM = 0xeee3c4, PANE = 0x1a262e, ROPE = 0xc8b48a;
const H = lines({L: 12, B: 4, draft: .8, mid: 1.15, bow: 2.0, aft: 1.5, rake: 1.1, tail: .6, full: .36, c: .48});
const at = u => u / 12 + .5, floor = u => H.sheer(at(u)) - .34;
// The captain: pale blue shirt, a figure of the game.
const LOOK = {verb: 'do_talkSarantis', shirt: [.55, .72, .92], shorts: [.16, .2, .32], hair: [1.1, 1.05, 1], skin: [.82, .7, .62], tall: 1};

const box = (w, h, d, color, finish, x, y, z, rz = 0) => [B3(w, h, d), color, finish, x, y, z, 0, 0, rz];
const post = (x, z, y0, y1, r, color, finish = 'wood') => [CY(r * .7, r, y1 - y0, 10), color, finish, x, (y0 + y1) / 2, z];

// Hull, deckhouses, rig and gear; bow towards +x, waterline at y = 0, port towards -z.
function ketch() {
  const d = u => floor(u), D = s => H.sheer(s) - .34, mid = floor(0);
  return [
    ...body(H, {paint: NAVY, band: VARNISH, strake: WHITE, foul: 0x6e2a22, inside: WHITE, floor: D, cap: VARNISH, high: .42, boot: .08, finish: 'hull'}),
    ...rail(H, .46, .07, .06, VARNISH, 'wood'), deck(H, D, TEAK, 'deck', .02, .98, .05, .04),
    // White wheelhouse aft, pale blue roof, varnished door on its aft face.
    ...house({x0: -3.9, x1: -2.25, w: 1.9, y: floor(-3), h: 1.75, nose: .12, r: .05, rake: -.03, lean: .01, color: WHITE, finish: 'enamel', panes: [.5, .86, .55, .1], roof: ROOF, eave: .12}),
    box(.04, 1.5, .55, VARNISH, 'wood', -3.93, floor(-3) + .76, -.35), box(.02, .4, .36, PANE, 'glass', -3.96, floor(-3) + 1.15, -.35),
    // Long coachroof with its small ports, the striped cushion and the skylights.
    ...house({x0: -1.6, x1: 2.45, w: 1.9, y: mid - .03, h: .56, nose: .7, r: .12, rake: .12, lean: .06, color: WHITE, finish: 'enamel', panes: [.3, .72, .26, .55], roof: ROOF, eave: .06}),
    ...Array.from({length: 10}, (_, k) => box(.17, .09, 1.5, k % 2 ? WHITE : BLUE, 'cloth', -1.42 + .17 * k, mid + .61, 0)),
    ...[.65, 1.05].flatMap(x => [box(.34, .2, .8, VARNISH, 'wood', x, mid + .66, 0), box(.26, .02, .66, PANE, 'glass', x, mid + .765, 0)]),
    // Two varnished masts with their booms, sails stowed along them, and the thin stays.
    post(1.6, 0, mid, 10.2, .11, VARNISH), post(-4.65, 0, floor(-4.65), 9.3, .09, VARNISH),
    // Crosstrees.
    ...[[1.6, 5.9, .75], [1.6, 8.3, .5], [-4.65, 5.4, .65], [-4.65, 7.4, .45]].map(([x, y, w]) => box(.07, .07, 2 * w, VARNISH, 'wood', x, y, 0)),
    line([[1.5, 2.75, 0], [-1.9, 2.95, 0]], .07, VARNISH, 'wood', 8), line([[1.45, 2.88, 0], [.2, 3.02, 0], [-1.75, 3.06, 0]], .065, CREAM, 'cloth', 8),
    // Each boom hangs from its masthead by a lift; the main one rests on a crutch on the coachroof besides.
    line([[-1.9, 2.95, 0], [1.6, 9.9, 0]], .01, 0x6f7478, 'steel', 3), line([[-6.1, 3.15, 0], [-4.65, 9.1, 0]], .01, 0x6f7478, 'steel', 3),
    ...[-1, 1].map(s => line([[-1.5, mid + .5, s * .45], [-1.82, 2.95, 0]], .035, VARNISH, 'wood', 6)),
    line([[-4.7, 3.0, 0], [-6.1, 3.15, 0]], .05, VARNISH, 'wood'), line([[-4.75, 3.1, 0], [-5.9, 3.23, 0]], .05, CREAM, 'cloth', 8),
    ...[[[1.6, 10.1, 0], [7.5, 2.05, 0]], [[1.6, 9.5, 0], [5.7, 2.05, 0]], [[1.6, 10.1, 0], [-4.65, 9.2, 0]], [[-4.65, 9.2, 0], [-5.95, 1.55, 0]]].map(p => line(p, .008, 0x6f7478, 'steel', 3)),
    ...[-1, 1].flatMap(s => [line([[1.55, 9.4, 0], [1.35, H.sheer(at(1.3)), s * (half(1.3) - .05)]], .008, 0x6f7478, 'steel', 3), line([[1.55, 6.2, 0], [1.0, H.sheer(at(1)), s * (half(1) - .05)]], .008, 0x6f7478, 'steel', 3), line([[-4.65, 8.6, 0], [-4.4, H.sheer(at(-4.4)), s * (half(-4.4) - .05)]], .008, 0x6f7478, 'steel', 3)]),
    // Pale blue plank of the bowsprit, the dark blue jib furled on the forestay.
    box(2.3, .09, .34, ROOF, 'enamel', 6.55, H.sheer(1) + .04, 0, .03), line([[7.4, 2.25, 0], [2.0, 9.45, 0]], .085, BLUE, 'cloth', 8),
    // Cream awning over the after deck, on two thin posts.
    [sheet(6, 8, (i, j) => [-4.45 + 2.2 * i, 3.2 + .1 * Math.cos((j - .5) * Math.PI) + .02 * Math.sin(i * Math.PI), (j - .5) * 2.1]), CREAM, 'cloth'],
    ...[-1, 1].map(s => line([[-4.4, floor(-4.4), s * .86], [-4.4, 3.2, s * 1.02]], .02, 0xc9ced2, 'steel', 5)),
    // White fenders, the orange lifebuoy, the flag at the stern.
    ...[-3.4, -1, 1.6, 3.6].flatMap(u => [-1, 1].flatMap(s => [[CY(.14, .14, .6, 10), WHITE, 'gelcoat', u, .55, s * (half(u) + .12)], line([[u, .85, s * (half(u) + .1)], [u, H.sheer(at(u)), s * half(u)]], .008, ROPE, 'cloth', 3)])),
    [new THREE.TorusGeometry(.27, .07, 8, 20), 0xe0601c, 'gelcoat', -3.1, floor(-3) + .9, -1.03],
    line([[-5.8, floor(-5.5), 0], [-6.45, 2.75, 0]], .022, VARNISH, 'wood'),
    ...Array.from({length: 9}, (_, k) => box(.82, .055, .012, k % 2 ? WHITE : 0x1c5fae, 'cloth', -6.78, 2.68 - .055 * k, 0, .12)),
    box(.32, .275, .016, 0x1c5fae, 'cloth', -6.55, 2.6, 0, .12), box(.32, .05, .02, WHITE, 'cloth', -6.55, 2.6, 0, .12), box(.055, .275, .02, WHITE, 'cloth', -6.55, 2.6, 0, .12)];
}
// Gangway from the port quarter, clear of the name board, and a stern line to each bollard of the spur.
const FOOT = [-7.9, -1.55], HEAD = [-4.85, -.62];
function ashore() {
  const y = floor(HEAD[0]) + .06, dx = HEAD[0] - FOOT[0], dz = HEAD[1] - FOOT[1], run = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx), rz = Math.atan2(y - 1.04, run);
  return [[B3(Math.hypot(run, y - 1.04), .08, .6), TEAK, 'wood', (FOOT[0] + HEAD[0]) / 2, (y + 1.04) / 2, (FOOT[1] + HEAD[1]) / 2, 0, ry, rz],
    // The port one leaves the hull forward of the plank, and passes outboard of it.
    ...[[-5.35, .46], [-4, -(half(-4) - .02)]].map(([u, z]) => { const to = z < 0 ? -2.5 : 2.5; return line([[u, H.sheer(at(u)) + .03, z], [(u - 7.75) / 2, 1.1, (z + to) / 2], [-7.75, 1.34, to]], .024, ROPE, 'cloth', 5); })];
}

// The name, in our own lettering: on a varnished board at the stern, in dark blue on the white of each bow.
function name(ink, board, wide, high) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), map = new THREE.CanvasTexture(c); c.width = 512; c.height = 128; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const paint = () => { g.clearRect(0, 0, 512, 128); if (board) { g.fillStyle = board; g.fillRect(8, 8, 496, 112); } g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 700 84px "GFS Didot", serif'; g.fillText('Λαέρτης', 256, 68, 470); };
  paint(); document.fonts?.load('italic 700 84px "GFS Didot"', 'Λαέρτης').then(() => { paint(); map.needsUpdate = true; }, () => {});
  return new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshStandardMaterial({map, transparent: true, roughness: .8}));
}
function names(group) {
  const stern = name('#f4e7bd', '#7a431d', 1.1, .3); stern.position.set(-6.04, H.sheer(0) - .28, 0); stern.rotation.y = -Math.PI / 2; group.add(stern);
  for (const s of [-1, 1]) {
    const y = u => H.sheer(u) - .22, p = u => H.point(u, H.at(u, y(u))), a = p(at(3.1)), b = p(at(4.6)), bow = name('#14285c', null, 1.45, .36);
    bow.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, s * ((a[2] + b[2]) / 2 + .05)); bow.rotation.y = s > 0 ? Math.atan2(a[2] - b[2], b[0] - a[0]) : Math.PI - Math.atan2(a[2] - b[2], b[0] - a[0]); group.add(bow);
  }
}

let boat = null, quay = null, left = null, sitting = false, told = 0;
let walker = null, tell = () => {};
const since = () => left === null ? 0 : clock.value - left, trail = new Wake(1.9, 1.4, 90);
// The cushion one sits on, ahead and to port of the middle of the boat, and its height.
const SEAT = [-1, 0];

export function buildLaertis(scene) {
  const near = new THREE.Mesh(draw(ketch), coat), far = new THREE.Mesh(draw(ketch, 1), coat), lod = new THREE.LOD(); near.castShadow = near.receiveShadow = true; far.castShadow = true; lod.addLevel(near, 0); lod.addLevel(far, 160);
  quay = new THREE.Mesh(draw(ashore), coat); quay.castShadow = quay.receiveShadow = true; boat = new THREE.Group(); boat.name = 'laertis'; boat.add(lod, quay); names(boat);
  boat.position.copy(V(BERTH.x, BERTH.y, WATER)); boat.rotation.y = BERTH.a; scene.add(boat);
  addSolid([[-6, -1.2], [-3, -2], [2, -2], [7.5, -.2], [7.5, .2], [2, 2], [-3, 2], [-6, 1.2]].map(p => world(BERTH, p)), 2.4);
}

// Places the boat, its wake and its captain for the time it is, and tells his word at each place.
export function sailLaertis() {
  if (!boat) return; if (left !== null && walker?.way !== 'laertis') left = null;
  const captain = people.get('sarantis'); if (left === null) { trail.fade(clock.value); if (boat.userData.out) { boat.userData.out = false; quay.visible = true; boat.position.copy(V(BERTH.x, BERTH.y, WATER)); boat.rotation.y = BERTH.a; if (captain) Object.assign(captain, captain.ashore); } return; }
  const t = since(), p = sailing(t); boat.userData.out = true; boat.position.copy(V(p.x, p.y, WATER + .04 * Math.sin(t * 1.3))); boat.rotation.y = p.a; quay.visible = t >= LONG;
  trail.follow(...world(p, [-6, 0]), p.a, p.v, clock.value);
  if (captain) { const [x, y] = world(p, [-4.3, .42]); Object.assign(captain, {x, y, z: WATER + floor(-4.3), a: p.a - Math.PI / 2}); }
  const words = captain?.person.tour ?? []; if (told < words.length && t >= words[told].at) tell('Sarantis', own(words[told++].line));
}

/* Stands Sarantis on the quay and lets `me` go round the coast; `floor(x, y)` is the height a walker stands at. */
export async function laertisTrips(me, ground, say) {
  walker = me; tell = say;
  const person = (await (await get('data/people.json')).json()).sarantis, p = stand(boat.parent, 'sarantis', person, LOOK, person);
  if (p) Object.assign(p, {person, z: QUAY, ashore: {x: p.x, y: p.y, z: QUAY, a: p.a}});
  const foot = () => { const [x, y] = world(BERTH, [FOOT[0] - .3, -FOOT[1]]); return [x, y, ground(x, y)]; };
  let spot = DECK.start, bow = BERTH.a;
  const place = () => { const s = sailing(since()); [me.x, me.y] = world(s, sitting ? SEAT : spot); me.z = WATER + (sitting ? floor(SEAT[0]) + .62 : floor(spot[0])); const d = Math.atan2(Math.sin(s.a - bow), Math.cos(s.a - bow)); me.yaw += d; me.face += d; bow = s.a; };
  ways.laertis = {
    eye: 1.6, out: 'do_laertisOff', get pose() { return sitting ? 'ride' : 'stand'; }, seat: [0, 0, 0],
    step(_, dt, {fw, sd, quick}) {
      if (sitting && (fw || sd)) sitting = false;
      sailLaertis(); const ahead = sailing(since() + 40); later.some(1, ahead.x, ahead.y); place(); if (sitting) return 0;
      const k = 1 - Math.exp(-9 * dt), top = quick ? 2.4 : 1.3, wx = (-Math.sin(me.yaw) * fw + Math.cos(me.yaw) * sd) * top, wy = (Math.cos(me.yaw) * fw + Math.sin(me.yaw) * sd) * top; me.vx += (wx - me.vx) * k; me.vy += (wy - me.vy) * k;
      const c = Math.cos(bow), s = Math.sin(bow), was = spot; spot = pace(was, (me.vx * c + me.vy * s) * dt, (me.vy * c - me.vx * s) * dt); const v = Math.hypot(spot[0] - was[0], spot[1] - was[1]) / Math.max(dt, 1e-6);
      if (v > .15) { const want = Math.atan2(-me.vx, me.vy); me.face += Math.atan2(Math.sin(want - me.face), Math.cos(want - me.face)) * Math.min(1, 10 * dt); } me.phase += v * dt * 4.1; place(); return v;
    },
    // At any time: the trip is cut short and the walker stands on the quay again.
    leave() { const [x, y, z] = foot(); left = null; sitting = false; take(me, null); Object.assign(me, {x, y, z, face: 0, yaw: 0}); sailLaertis(); return true; },
    home: () => { const [x, y] = foot(); return {x, y, yaw: 0}; },
  };
  deeds.laertisAboard = () => { left = clock.value; told = 0; sitting = false; spot = DECK.start; bow = BERTH.a; take(me, 'laertis'); me.face = me.yaw = BERTH.a - Math.PI / 2; place(); };
  offer({at: () => me.way === 'laertis' && !sitting ? [...world(sailing(since()), SEAT), me.z] : null, reach: 2.6, in: ['laertis'], verb: 'do_laertisSit', act() { sitting = true; me.face = bow - Math.PI / 2; place(); }});
}
