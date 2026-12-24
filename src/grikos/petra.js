// The beach of Petra: broken rock at its north end, slatted beds under thatch, a plain kiosk, tamarisks on the flat behind,
// parked scooters, a few bathers; across the water, the bare slope and the white sheds of the islet.
import * as THREE from 'three';
import {V, world, ground, hash, addSolid, blocked, shore} from '../world.js';
import {Kit, walk, seaward, within, box, rod} from '../beach.js';
import {buildScooter} from '../scooter.js';
import {shoreRocks} from './petra_stone.js';

// Slope of the islet of Tragonisi that faces the beach, where nothing grows.
export const PETRA_CLEAR = [[[250, -3180], [300, -3020], [405, -3020], [470, -3110], [440, -3250], [510, -3340], [520, -3450], [470, -3540], [330, -3500], [262, -3350]]];

// Line of the sun beds, south to north, metres from the water, and kiosk.
const LINE = [[-88, -3064], [-104, -3082], [-122, -3098]], ROWS = [6.5, 11], KIOSK = [-118, -3056];
// Spots of the beds: [x, y, height, bearing that faces the sea, seed]; told once, before their own poles stop the walker.
let laid;
export function beds() {
  return laid ||= ROWS.flatMap((d, row) => walk(LINE, 5.6 + row, d).map(([x, y], k) => [x + 1.2 * (hash(k, row, 3) - .5), y + 1.2 * (hash(k, row, 4) - .5), k + 9 * row]))
    .map(([x, y, seed]) => [x, y, ground(x, y), seaward(x, y) + Math.PI / 2, seed]).filter(([x, y, z]) => z > .4 && !blocked(x, y, z, 1));
}

const WOOD = [0x57422f, 0x4a3a2c, 0x634d37], REED = [0x77736c, 0x66625c, 0x86827a];
// A low bed of dark weathered boards, its length along the slope, its head up the beach.
const bed = seed => [
  ...[-.31, -.155, 0, .155, .31].map((x, i) => ['wood', box(.095, .032, 1.92, x, .34 + .004 * hash(seed, i), 0), WOOD[(seed + i) % 3]]),
  ...[-.84, -.2, .45, .84].map(z => ['wood', box(.78, .06, .09, 0, .296, z), WOOD[1]]),
  ...[-1, 1].flatMap(s => [-.84, .84].map(z => ['wood', box(.08, .3, .09, s * .33, .14, z), WOOD[(seed + 1) % 3]])),
];
// A round thatch of dry reed with a ragged fringe over a dark pole.
function reed(seed) {
  const pos = [], N = 40, R = 1.3, apex = [0, 2.55, 0];
  const rim = (k, out, y) => { const a = 2 * Math.PI * (k % N) / N, q = R * out * (.94 + .12 * hash(k % N, seed, 5)); return [q * Math.cos(a), y - .08 * hash(k % N, seed, 6), q * Math.sin(a)]; };
  for (let k = 0; k < N; k++) {
    const a = rim(k, .9, 2.12), b = rim(k + 1, .9, 2.12), mid = 2 * Math.PI * (k + .5) / N, tip = [(R * (.98 + .2 * hash(k, seed, 7))) * Math.cos(mid), 1.93 + .1 * hash(k, seed, 8), (R * (.98 + .2 * hash(k, seed, 7))) * Math.sin(mid)];
    pos.push(...apex, ...b, ...a, ...a, ...b, ...tip);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const tone = new Float32Array(pos.length); for (let i = 0; i < pos.length / 3; i++) tone.fill(.72 + .5 * hash(Math.floor(i / 6), seed, 9), 3 * i, 3 * i + 3);
  g.setAttribute('color', new THREE.BufferAttribute(tone, 3)); return g;
}
const shade = seed => [['metal', rod(.028, 2.55, 0, 1.27, 0), 0x2e3a52], ['straw', reed(seed), REED[seed % 3]]];

// A plain hut of boards under a flat roof, its counter open to the sea: nobody has seen its look.
const hut = () => [['lime', box(3, 2.3, 2.2, 0, 1.15, 0), 0xd9d2c4], ['wood', box(3.5, .12, 2.9, 0, 2.38, .25), 0x6b5a46], ['wood', box(2.2, .08, .45, 0, 1.05, 1.3), 0x57422f], ['metal', box(2, .85, .05, 0, 1.6, 1.11), 0x2b2f33]];
// A white shed of one room.
const shed = () => [['lime', box(5, 2.6, 3.6, 0, 1.1, 0), 0xf2efe8], ['wood', box(.8, 1.7, .05, -1, .85, 1.82), 0x3b6a8c]];
export const SHEDS = [[322, -2968, .5], [337, -2978, .2]];

// A bather's head and shoulders in the sea, or a body stretched on a bed.
const SKIN = [0xb98a68, 0x9c6e50, 0xc99c7a], SUIT = [0x1f4f8c, 0x2b2b2e, 0x9c3b32, 0xe0d8c8];
const limb = (r, l, x, y, z, rx = 0) => new THREE.CapsuleGeometry(r, l, 3, 7).rotateX(rx).translate(x, y, z);
const head = (seed, y, z) => [['cloth', new THREE.SphereGeometry(.11, 10, 8).translate(0, y, z), SKIN[seed % 3]], ['cloth', new THREE.SphereGeometry(.116, 10, 6, 0, 6.29, 0, 1.5).rotateX(-.35).translate(0, y + .012, z - .012), 0x2a1f16]];
const swimmer = seed => [...head(seed, .11, 0), ['cloth', limb(.085, .3, 0, -.05, -.02).rotateZ(0), SKIN[seed % 3]], ['cloth', new THREE.CapsuleGeometry(.075, .34, 3, 7).rotateZ(Math.PI / 2).translate(0, -.04, -.03), SKIN[seed % 3]]];
const lying = seed => [...head(seed, .5, -.72), ['cloth', limb(.15, .34, 0, .49, -.36, Math.PI / 2), SUIT[seed % 4]], ['cloth', limb(.14, .12, 0, .49, .02, Math.PI / 2), SUIT[(seed + 1) % 4]],
  ...[-1, 1].flatMap(s => [['cloth', limb(.072, .7, s * .09, .43, .55, Math.PI / 2), SKIN[seed % 3]], ['cloth', limb(.042, .5, s * .24, .45, -.25, Math.PI / 2), SKIN[seed % 3]]])];
// In the water: [x, y].
export const SWIMMERS = [[-76, -3050], [-90, -3065], [-63, -3034]];

// Tamarisks along the back of the north strand and behind the beds, and clumps of lentisk on the flat: [x, y, radius, kind].
export const GREEN = [
  ...[[-146, -2934, 2.9], [-138, -2928, 2.4], [-129, -2933, 3.2], [-119, -2929, 2.6], [-108, -2933, 3.1], [-98, -2928, 2.3], [-88, -2931, 2.9], [-79, -2927, 2.5], [-70, -2933, 3], [-63, -2942, 2.2], [-124, -3050, 3], [-135, -3062, 3.4], [-144, -3085, 2.8], [-108, -3040, 2.3], [-159, -3112, 3.2], [-88, -3022, 2.6]].map(q => [...q, 'tamarisk']),
  ...[[-100, -3032, 1.1], [-98.4, -3033.5, .8], [-133, -3052, 1.3], [-150, -3075, .9], [-151.4, -3076.6, 1.2], [-78, -3006, 1.2], [-76.5, -3004.6, .7], [-60, -2971, 1], [-168, -3105, 1.4]].map(q => [...q, 'mastic']),
];
// Parked at the end of the track: [x, y, turn].
export const SCOOTERS = [[-113.5, -3031, 1.9], [-112.2, -3032.4, 2.05], [-110.8, -3033.6, 1.8]];

export function* dressPetra(scene) {
  world.planted ||= []; for (const [x, y, r, kind] of GREEN) world.planted.push([x, y, r, 90, 80, 50, kind]);
  scene.add(within(shoreRocks(), -22, -2950, 420)); yield;
  const near = new Kit('petra-beach'), far = new Kit('petra-islet');
  beds().forEach(([x, y, z, a, seed], n) => {
    near.put(shade(seed), x, y, z, a); addSolid(Array.from({length: 4}, (_, i) => [x + .1 * Math.cos(1.57 * i), y + .1 * Math.sin(1.57 * i)]), z + 2.1);
    for (const q of [-1, 1]) { const X = x + q * .8 * Math.cos(a), Y = y + q * .8 * Math.sin(a); near.put(bed(seed + q), X, Y, ground(X, Y), a); if (q > 0 && (n === 2 || n === 7)) near.put(lying(n), X, Y, ground(X, Y), a); }
  });
  const [kx, ky] = KIOSK, ka = seaward(kx, ky) + Math.PI / 2; near.put(hut(), kx, ky, ground(kx, ky), ka); addSolid([[-1.5, -1.1], [1.5, -1.1], [1.5, 1.1], [-1.5, 1.1]].map(([u, v]) => [kx + u * Math.cos(ka) - v * Math.sin(ka), ky + u * Math.sin(ka) + v * Math.cos(ka)]), ground(kx, ky) + 2.4);
  SWIMMERS.forEach(([x, y], k) => near.put(swimmer(k), x, y, .02, 2.1 * k));
  for (const [x, y, a] of SHEDS) far.put(shed(), x, y, ground(x, y), a);
  scene.add(within(near.group(), -100, -3050, 420)); yield; scene.add(far.group());
  scene.add(within(parkedScooters(), -112, -3032, 160));
}
// The parked scooters as two draws: their bodies, their wheels.
function parkedScooters() {
  const parked = new THREE.Group(), s = buildScooter(), [body, ...wheels] = s.children.filter(m => m.isMesh), o = new THREE.Object3D(); parked.name = 'petra-scooters';
  const stands = SCOOTERS.map(([x, y, a]) => { o.position.copy(V(x, y, ground(x, y))); o.rotation.set(0, a, 0); o.updateMatrix(); return o.matrix.clone(); });
  for (const [mesh, at] of [[body, [new THREE.Vector3()]], [wheels[0], wheels.map(w => w.position)]]) {
    const all = stands.flatMap(m => at.map(p => m.clone().multiply(new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)))), m = new THREE.InstancedMesh(mesh.geometry, mesh.material, all.length);
    all.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = m.receiveShadow = true; m.name = 'petra-scooters'; m.computeBoundingSphere(); parked.add(m);
  }
  return parked;
}
