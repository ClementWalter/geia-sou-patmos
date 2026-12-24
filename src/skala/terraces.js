// The café terraces of the square of Skala: chairs and tables drawn as copies, one call for each kind, a full model near the eye
// and a plain one far off, the two sharing a fade.
import * as THREE from 'three';
import {ground, hash, addSolid} from '../world.js';
import {fading, band} from '../fade.js';
import {merge, box, tube} from '../build.js';

// Metres over which the full model gives way to the plain one.
const CHANGE = [26, 32];
const DARK = 0x17191b, OAK = 0xc79b68, CANVAS = 0x2a2b2e, ANY = 0xffffff;
const at = (x, y, z, ry = 0, rx = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z);
const part = (w, h, d, x, y, z, tint = ANY, rx = 0) => [box(w, h, d), at(x, y, z, 0, rx), tint];
const legs = (tint, h = .45, s = .18) => [-s, s].flatMap(x => [-s, s].map(z => part(.035, h, .035, x, h / 2, z, tint)));

// A chair looks towards -z. White parts take the colour of their copy.
const CHAIRS = {
  // Bent wood with a crossed back.
  bistro: {
    near: () => [...legs(ANY), [tube(.22, .22, .045, 16), at(0, .47, 0), ANY], ...[-.19, .19].map(x => part(.035, .48, .035, x, .71, .19)), part(.42, .05, .03, 0, .93, .19), ...[-1, 1].map(s => [box(.028, .5, .02).rotateZ(s * .7), at(0, .7, .19), ANY])],
    far: () => [part(.4, .06, .4, 0, .46, 0), part(.4, .34, .03, 0, .76, .19), part(.38, .43, .38, 0, .22, 0)],
  },
  // Folding frame, canvas seat and back.
  director: {
    near: () => [...[-.22, .22].flatMap(x => [part(.035, .66, .035, x, .31, 0, ANY, .55), part(.035, .66, .035, x, .31, 0, ANY, -.55), part(.05, .03, .46, x, .66, .02), part(.035, .5, .035, x, .7, .2)]), part(.42, .03, .38, 0, .47, 0, CANVAS), part(.42, .18, .02, 0, .84, .2, CANVAS)],
    far: () => [part(.44, .05, .4, 0, .47, 0, CANVAS), part(.44, .2, .03, 0, .84, .2, CANVAS), part(.4, .44, .36, 0, .22, 0)],
  },
  // Black rods with arms of light wood.
  armchair: {
    near: () => [...legs(DARK, .45, .24), part(.52, .04, .48, 0, .46, 0, OAK), ...[-.26, .26].flatMap(x => [part(.06, .03, .46, x, .68, .01, OAK), part(.025, .24, .025, x, .57, -.2, DARK), part(.025, .44, .025, x, .68, .23, DARK)]), ...[-.13, 0, .13].map(x => part(.02, .34, .02, x, .66, .23, DARK)), part(.54, .06, .04, 0, .88, .23, OAK)],
    far: () => [part(.54, .06, .48, 0, .46, 0, OAK), part(.52, .34, .04, 0, .72, .23, DARK), part(.5, .43, .46, 0, .22, 0, DARK)],
  },
};
const TABLES = {
  round: {
    near: () => [[tube(.32, .32, .035, 24), at(0, .74, 0), ANY], [tube(.03, .03, .72, 8), at(0, .36, 0), DARK], [tube(.2, .24, .03, 16), at(0, .015, 0), DARK]],
    far: () => [[tube(.32, .32, .04, 10), at(0, .74, 0), ANY], part(.06, .72, .06, 0, .36, 0, DARK)],
  },
  square: {
    near: () => [part(.66, .045, .66, 0, .74, 0), part(.08, .72, .08, 0, .36, 0, DARK), part(.42, .03, .05, 0, .015, 0, DARK), part(.05, .03, .42, 0, .015, 0, DARK)],
    far: () => [part(.66, .05, .66, 0, .74, 0), part(.08, .72, .08, 0, .36, 0, DARK)],
  },
};

/* The cafés: tables on a lattice of each front, from (x, y) along the heading `a`, `out` metres towards the square. */
const MARBLE = 0xe9e6df, WALNUT = 0x3a2418, STONE = 0xcdbfa4;
const CAFES = [
  // Before the bank and the clothes shop: dark bentwood round white marble.
  {chair: 'bistro', wood: WALNUT, table: 'round', top: MARBLE, from: [-1787.8, -24.6], a: 2.497, spots: [[.9, 2.2], [2.9, 2.1], [2, 3.7], [5, 2.2], [4.1, 3.8], [7, 2.1], [6.1, 3.7], [9, 2.3], [8.2, 3.9], [10.8, 2.2]]},
  // The loggia: black armchairs, square tables of pale stone.
  {chair: 'armchair', wood: ANY, table: 'square', top: STONE, from: [-1772.5, -9.2], a: -1.939, spots: [[.8, 1.3], [2.8, 2.2], [4.6, 1.3], [6.4, 2.3], [8.3, 1.4], [10.2, 2.2]]},
  // Under the pale pergola: whitewashed director's chairs with dark canvas, grey tables, a way left down the middle.
  {chair: 'director', wood: 0xe4e2dc, table: 'square', top: 0x8d9094, from: [-1785.48, 4.58], a: -.785, spots: [[1.4, 1.35], [3.6, 1.35], [5.8, 1.35], [7.8, 1.35], [1.4, -1.35], [3.6, -1.35], [5.8, -1.35], [7.8, -1.35]]},
  // The ice cream café of the small square: pale blue-green chairs, light wood.
  {chair: 'bistro', wood: 0x9cc4bc, table: 'round', top: OAK, from: [-1805.9, -59.9], a: 1.243, spots: [[12.6, 1.6], [14.4, 2.6], [16.2, 1.6], [18, 2.6], [13.4, 4]]},
  // The taverna next door: white chairs, wooden tables.
  {chair: 'bistro', wood: 0xf1f0ea, table: 'square', top: OAK, from: [-1805.9, -59.9], a: 1.243, spots: [[2.2, 1.2], [4.6, 1.9], [6.9, 1.2], [2.4, 4.3], [4.8, 4.4], [6.8, 4.3]]},
];

// Where every table and chair stands: [kind, x, y, turn, colour].
export function layout() {
  const tables = [], chairs = [];
  CAFES.forEach((c, n) => c.spots.forEach(([u, d], i) => {
    const x = c.from[0] + u * Math.cos(c.a) + d * Math.sin(c.a), y = c.from[1] + u * Math.sin(c.a) - d * Math.cos(c.a), turn = c.a + .25 * (hash(n, i, 11) - .5);
    tables.push([c.table, x, y, turn, c.top]);
    const seats = hash(n, i, 12) < .3 ? 3 : 4;
    for (let q = 0; q < seats; q++) { const t = turn + q * Math.PI / 2 + .35 * (hash(n, i, q) - .5), r = .56 + .12 * hash(i, q, n); chairs.push([c.chair, x + r * Math.cos(t), y + r * Math.sin(t), Math.atan2(Math.cos(t), -Math.sin(t)) + .3 * (hash(q, i, n) - .5), c.wood]); }
  }));
  return {tables, chairs};
}

let material, shade;
function copies(group, name, kind, model, list, height) {
  material ||= fading(new THREE.MeshStandardMaterial({vertexColors: true, roughness: .6}));
  shade ||= fading(new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking}));
  for (const [detail, come, go] of [['near', [0, 0], CHANGE], ['far', CHANGE, [0, 0]]]) {
    const geometry = merge(model[detail]().map(([g, m, tint]) => [g, m, tint])), mesh = new THREE.InstancedMesh(geometry, material, list.length), c = new THREE.Color();
    list.forEach(([, x, y, turn, tint], i) => { mesh.setMatrixAt(i, at(x, height(x, y), -y, turn)); mesh.setColorAt(i, c.set(tint)); });
    mesh.name = `${name}-${kind}-${detail}`; mesh.receiveShadow = true; mesh.castShadow = detail === 'near'; mesh.customDepthMaterial = shade; mesh.computeBoundingSphere(); band(mesh, come, go); group.add(mesh);
  }
}
export function terraces(group, lift) {
  const {tables, chairs} = layout(), height = (x, y) => ground(x, y) + lift;
  for (const [kind, model] of Object.entries(TABLES)) copies(group, 'table', kind, model, tables.filter(t => t[0] === kind), height);
  for (const [kind, model] of Object.entries(CHAIRS)) copies(group, 'chair', kind, model, chairs.filter(c => c[0] === kind), height);
  for (const [, x, y] of tables) addSolid([[x - .3, y - .3], [x + .3, y - .3], [x + .3, y + .3], [x - .3, y + .3]], height(x, y) + .75);
}
