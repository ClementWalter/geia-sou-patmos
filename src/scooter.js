// The scooter: pressed-steel body, leg shield, chromed trim. Wheels on the ground, facing -z, at true size (1.75 m long).
import * as THREE from 'three';
import {cast, coat, loft, pipe, turned, ball} from './solids.js';
import {B3, CY} from './parts.js';

const PAINT = 0x7fa9a4, DARK = 0x17181a, STEEL = 0xc4c8cc, RED = 0x7a100c;
const TYRE = [[.15, -.03], [.2, -.05], [.232, -.046], [.25, -.03], [.254, 0], [.25, .03], [.232, .046], [.2, .05], [.15, .03]], RIM = [[0, -.012], [.05, -.03], [.06, -.03], [.075, -.008], [.12, -.004], [.14, -.03], [.158, -.036], [.158, .036], [.14, .03], [.12, .004], [.075, .008], [.06, .03], [.05, .03], [0, .012]];
const wheelParts = () => [[turned(TYRE, 40), DARK, 'rubber'], [turned(RIM, 32), 0xd9dcdc, 'enamel'], [CY(.018, .018, .13), STEEL, 'steel', 0, 0, 0, 0, 0, Math.PI / 2], ...Array.from({length: 5}, (_, k) => { const a = k * Math.PI * 2 / 5; return [CY(.009, .009, .075, 6), STEEL, 'steel', 0, .045 * Math.sin(a), .045 * Math.cos(a), 0, 0, Math.PI / 2]; })];
// Pressed sheet bent like a shell: half width and curl by height.
function shield() {
  const pos = [], idx = [], M = 16, N = 14, rows = [[.27, -.3, .2], [.33, -.37, .235], [.45, -.42, .25], [.6, -.45, .245], [.75, -.47, .215], [.86, -.485, .16], [.92, -.49, .1]], at = u => { const k = Math.min(rows.length - 2, Math.floor(u * (rows.length - 1))), f = u * (rows.length - 1) - k; return rows[k].map((v, q) => v + (rows[k + 1][q] - v) * f); };
  for (const d of [0, .016]) for (let i = 0; i <= M; i++) { const [y, z, w] = at(i / M); for (let j = 0; j <= N; j++) { const v = j / N * 2 - 1; pos.push(w * v, y, z + d + .1 * v * v - .035 * (1 - Math.abs(v)) ** 2); } }
  for (const o of [0, (M + 1) * (N + 1)]) for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = o + i * (N + 1) + j, b = a + N + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function guard(R, w, a0, a1) {
  const pos = [], idx = [], M = 22, N = 10; for (let i = 0; i <= M; i++) { const a = a0 + (a1 - a0) * i / M, k = Math.sin(Math.PI * Math.min(1, .12 + i / M * .8)) ** .5; for (let j = 0; j <= N; j++) { const v = j / N * Math.PI, r = R + .055 * Math.sin(v) ** .7 - .06 * (1 - Math.sin(v)); pos.push(w * k * Math.cos(v), r * Math.sin(a), -r * Math.cos(a)); } }
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Every fixed part, for the ridden scooter and the parked ones.
export const scooterParts = (paint = PAINT, finish = 'enamel') => [
  [loft([[.06, .5, .12, .16, .8], [.14, .53, .15, .2, .75], [.34, .52, .165, .21, .75], [.56, .52, .15, .19, .8], [.76, .52, .1, .14, .9], [.86, .53, .035, .06, 1]]), paint, finish],
  // Side cowls, louvred.
  ...[-1, 1].flatMap(s => [[loft([[.08, .43, .01, .04, .9], [.2, .44, .07, .13, .85], [.45, .45, .085, .155, .85], [.68, .46, .06, .12, .9], [.84, .47, .01, .04, 1]]), paint, finish, s * .125], ...[0, 1, 2, 3].map(k => [B3(.012, .014, .11), DARK, 'matte', s * .211, .4 + k * .032, .42, 0, 0, s * .1]), [pipe([[s * .2, .37, .1], [s * .222, .33, .4], [s * .19, .36, .74]], .007), STEEL, 'chrome']]),
  // Floor with rubber runners.
  [new THREE.ExtrudeGeometry(new THREE.Shape([[-.19, -.32], [.19, -.32], [.2, -.1], [.17, .12], [-.17, .12], [-.2, -.1]].map(p => new THREE.Vector2(...p))), {depth: .03, bevelThickness: .012, bevelSize: .012, bevelSegments: 3}).rotateX(Math.PI / 2), paint, finish, 0, .285, 0], ...[-.13, -.07, .07, .13].map(x => [B3(.022, .012, .36), DARK, 'rubber', x, .304, -.1]),
  [shield(), paint, finish], [pipe([[-.18, .285, -.2], [-.232, .37, -.27], [-.25, .5, -.325], [-.24, .65, -.35], [-.195, .8, -.38], [-.1, .915, -.425], [0, .93, -.5], [.1, .915, -.425], [.195, .8, -.38], [.24, .65, -.35], [.25, .5, -.325], [.232, .37, -.27], [.18, .285, -.2]], .0085, 6, 60), STEEL, 'chrome'],
  [loft([[-.52, .62, .02, .16, 1], [-.5, .62, .045, .24, .9], [-.46, .62, .05, .27, .9], [-.42, .62, .03, .2, 1]], 16), paint, finish],
  // Seat, rack, handlebar with its headlamp.
  [loft([[.03, .755, .06, .025, .8], [.09, .765, .115, .045, .75], [.3, .772, .135, .05, .7], [.5, .79, .13, .052, .7], [.68, .785, .1, .042, .8], [.75, .78, .05, .02, 1]]), 0x4a2f1f, 'leather'], [pipe([[-.09, .69, .74], [-.1, .73, .9], [.1, .73, .9], [.09, .69, .74]], .009), STEEL, 'chrome'],
  [CY(.028, .032, .36), paint, finish, 0, .86, -.475, .22], [pipe([[-.35, 1.0, -.36], [-.2, 1.0, -.42], [0, .995, -.445], [.2, 1.0, -.42], [.35, 1.0, -.36]], .02, 10), paint, finish], [loft([[-.6, 1.0, .07, .07, 1], [-.585, 1.0, .078, .078, 1], [-.5, 1.0, .085, .075, .95], [-.4, 1.0, .06, .04, 1], [-.37, .99, .02, .015, 1]]), paint, finish],
  [new THREE.SphereGeometry(.07, 20, 10, 0, 7, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 1, .35), 0xe9e6da, 'glass', 0, 1.0, -.598], [new THREE.TorusGeometry(.074, .007, 6, 26), STEEL, 'chrome', 0, 1.0, -.598],
  ...[-1, 1].flatMap(s => [[CY(.021, .021, .12, 12), DARK, 'rubber', s * .345, 1.0, -.362, 0, s * .38, Math.PI / 2], [pipe([[s * .27, .985, -.43], [s * .34, .98, -.45], [s * .42, .985, -.415]], .005), STEEL, 'chrome'], [pipe([[s * .24, 1.01, -.42], [s * .3, 1.12, -.42], [s * .36, 1.2, -.41]], .005), STEEL, 'chrome'], [loft([[-.018, 0, .01, .01, 1], [-.012, 0, .05, .035, .9], [.004, 0, .052, .037, .9]], 18, 3), DARK, 'matte', s * .375, 1.225, -.4], [B3(.085, .058, .002), 0xdfe6ea, 'chrome', s * .375, 1.225, -.394]]),
  // Fork, mudguard, engine, exhaust, stand, lights, plate.
  ...[-1, 1].map(s => [pipe([[s * .035, .55, -.5], [s * .065, .38, -.6], [s * .066, .25, -.66]], .014), STEEL, 'steel']), [guard(.27, .088, .1, 2.75), paint, finish, 0, .25, -.66],
  [loft([[.3, .3, .06, .06, .8], [.42, .28, .09, .08, .75], [.6, .26, .075, .065, .8], [.68, .25, .03, .03, 1]], 14), 0x6f7376, 'steel', -.06], [pipe([[.05, .24, .3], [.12, .2, .42], [.13, .2, .62]], .016), 0x5b5f62, 'steel'], [loft([[.5, .21, .02, .02, 1], [.54, .21, .045, .04, 1], [.76, .23, .045, .04, 1], [.8, .235, .02, .02, 1]], 14), 0x5b5f62, 'steel', .13],
  [ball(.045, 14, 10), RED, 'glass', 0, .6, .83], [B3(.17, .13, .006), 0xe8e6de, 'enamel', 0, .43, .875, .25], [guard(.27, .07, 1.7, 3.0), DARK, 'matte', 0, .25, .56],
];
export const WHEELS = [[0, .254, -.66], [0, .254, .56]];
export const wheelsInPlace = () => WHEELS.flatMap(at => wheelParts().map(([g, c, f, x = 0, y = 0, z = 0, ...turn]) => [g, c, f, x + at[0], y + at[1], z + at[2], ...turn]));
export function buildScooter() {
  const g = new THREE.Group(), w = cast(wheelParts()), body = new THREE.Mesh(cast(scooterParts()), coat); g.add(body);
  g.wheels = WHEELS.map(p => { const m = new THREE.Mesh(w, coat); m.position.set(...p); g.add(m); return m; }); g.traverse(m => { m.castShadow = m.receiveShadow = !!m.isMesh; });
  // The lamp hangs in a group of its own, never hidden: with one light fewer the card would need another program for every lit thing.
  g.visible = false; g.beam = new THREE.Group(); g.lamp = new THREE.SpotLight(0xffe2b0, 0, 45, .62, 1, 1.2); g.lamp.position.set(0, 1, -.6); g.lamp.target.position.set(0, -.6, -10); g.beam.add(g.lamp, g.lamp.target); return g;
}
