// A round pizza on its plate, cut in six: a margherita of our own, each slice a thing of its own so that it can leave.
import * as THREE from 'three';
import {CY} from '../parts.js';
import {ball, cast, coat} from '../solids.js';

export const SLICES = 6;
// Radius of the plate and of the pizza, thickness of its base; metres.
const PLATE = .155, ROUND = .138, THICK = .012, SPAN = 2 * Math.PI / SLICES, GAP = .02;
const CRUST = 0xc98f4a, SAUCE = 0xa03c26, BROWN = 0x8f5a2a, CHEESE = 0xf3ead0, LEAF = 0x3f6b2a, CHINA = 0xf2efe6;
// A sector lying flat, its point at the middle, `h` high.
function sector(r, h) {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.absarc(0, 0, r, GAP, SPAN - GAP, false); s.lineTo(0, 0); return new THREE.ExtrudeGeometry(s, {depth: h, bevelEnabled: false, curveSegments: 7}).rotateX(-Math.PI / 2);
}
/* Solids of slice `k`, for `cast`: its point at the middle of the pizza, or its own middle there when `alone`. */
export function sliceParts(k, alone = false) {
  const spot = (r, a) => [r * Math.cos(a), -r * Math.sin(a)], parts = [[sector(ROUND - .004, THICK), CRUST, 'matte', 0, 0, 0], [sector(ROUND * .86, .003), SAUCE, 'matte', 0, THICK, 0]];
  // The raised edge, one roll of dough, browned here and there.
  parts.push([new THREE.TorusGeometry(ROUND - .009, .0105, 7, 9, SPAN - 2 * GAP).rotateZ(GAP).rotateX(-Math.PI / 2), CRUST, 'matte', 0, THICK * .75, 0]);
  for (const [a, size] of [[.2 + .1 * (k % 3), .009], [.62 + .08 * (k % 2), .011]]) { const [x, z] = spot(ROUND - .009, SPAN * a); parts.push([ball(size, 7, 5).scale(1.1, .45, 1.1), BROWN, 'matte', x, THICK * .75 + .007, z]); }
  for (const [r, a, size] of [[.05, .55, .012], [.085, .28, .016], [.092, .74, .014]]) { const [x, z] = spot(r, SPAN * (a + .06 * (k % 3 - 1))); parts.push([ball(size, 10, 5).scale(1.1, .22, .95), CHEESE, 'matte', x, THICK + .003, z, 0, k + r * 40, 0]); }
  const [x, z] = spot(.068, SPAN * (k % 2 ? .4 : .62)); parts.push([ball(.012, 6, 4).scale(1, .2, .55), LEAF, 'matte', x, THICK + .008, z, 0, k * 1.7, 0]);
  if (!alone) return parts; const [mx, mz] = spot(ROUND * .6, SPAN / 2); return parts.map(([g, c, f, x, y, z, ...turn]) => [g, c, f, x - mx, y, z - mz, ...turn]);
}
function slice(k) { const m = new THREE.Mesh(cast(sliceParts(k)), coat); m.name = 'pizza-slice'; m.rotation.y = k * SPAN; m.position.y = .012; m.castShadow = m.receiveShadow = true; return m; }
/* {root, show(n)}: the plate, and as many slices as are left; those towards +z, where the guest sits, go first. */
export function buildPizza() {
  const root = new THREE.Group(), plate = new THREE.Mesh(cast([[CY(PLATE, PLATE * .72, .012, 28), CHINA, 'enamel', 0, .006, 0]]), coat), slices = [4, 5, 3, 0, 2, 1].map(slice);
  root.name = 'pizza'; plate.castShadow = plate.receiveShadow = true; root.add(plate, ...slices); return {root, show(n) { slices.forEach((m, k) => { m.visible = k >= SLICES - n; }); }};
}
