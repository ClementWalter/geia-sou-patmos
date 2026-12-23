// The Patmias school: a grid of white cubes climbing the slope above the Cave in three steps, a long terrace at its foot, a gatehouse to the west.
import {Kit} from '../kit.js';
import {frame, corners, raise, nearby, cross} from '../blocks.js';
import {addSolid, inPoly} from '../world.js';

// `a` runs along the lower front to the east-south-east, `b` up the slope.
const L = frame([-1702, -1070.7], [.9, -.436], [-.436, -.9]), DEEP = 13.9;
const FRAME = [.2, .22, .24], ROOFS = [117.2, 121.9, 126.2], STEPS = [113.4, 116.4, 118.8, 121.1, 122.6, 124.7], SPANS = [[0, 12.4], [20, 32.4], [40, 52.4]], GAPS = [[12.4, 20], [32.4, 40]];
const pane = (at, z, w = .85, h = 1.25) => ({at, z, w, h, kind: 'window', frame: 0, col: FRAME});
// Tone of the whitewash of a cube on step j, column i: each was limed in another year.
export const tone = (i, j) => [[1, .84, .93], [.86, .97, .8], [.95, .82, 1]][j][i];
const wash = t => [.98 * t, .975 * t, .96 * t + .02 * (1 - t)];
// Three blind cubes on each step, a single window by the west corner of their lower face; lower terraces between the columns.
export const VOLUMES = [
  ...ROOFS.flatMap((roof, j) => SPANS.map(([a0, a1], i) => ({a: [a0, a1], b: [j * DEEP, (j + 1) * DEEP], roof, parapet: .35, cube: true, col: wash(tone(i, j)), open: {
    S: i || j ? i ? null : [pane(j * DEEP + 9, roof - 3.2), pane(j * DEEP + 10.8, roof - 3.2)] : [pane(3, 108.6), pane(4.6, 108.6)],
    E: null, N: null, W: [pane(a0 + 1.9, roof - 3.1), ...(i || j ? [] : [3.2, 6.6, 10].map(t => pane(t, 107.9, 2.7, 1.7)))]}}))),
  ...STEPS.flatMap((roof, j) => GAPS.map(a => ({a, b: [1.2 + j * DEEP / 2, 1.2 + (j + 1) * DEEP / 2], roof, parapet: .6, col: wash(.62), open: {W: j % 2 && j > 1 ? [] : [2, 4, 6].map(t => pane(a[0] + t - .2, roof - 2.4, 1.3, 1.7))}}))),
  // Terrace along the front, and the gatehouse.
  {a: [12.4, 60], b: [-4.6, 0], roof: 109, parapet: .9, win: null}, {a: [-9.5, -1], b: [-6, 1.5], roof: 109.3, open: {N: null, S: [{at: -2.2, z: 105.6, w: 1.7, h: 2.6, arch: true, kind: 'door', frame: .18, col: [.24, .13, .07]}]}},
];
export const claims = b => inPoly(b.x, b.y, corners(L, {a: [-3, 55], b: [-3, 44]}));
export const clear = [corners(L, {a: [-10.5, 61], b: [-7, 43]})];

export function build(scene) {
  const kit = new Kit(), near = new Kit(); raise(kit, near, L, VOLUMES, {wall: 'plaster', col: [.98, .975, .96], stone: 'concrete', stoneCol: [.8, .78, .75], top: [.72, .7, .66]});
  for (const v of VOLUMES) addSolid(v.pts, v.roof + (v.parapet ?? .4));
  // Thin grey coping round the top of each cube.
  for (const {a: [a0, a1], b: [b0, b1], roof} of VOLUMES.filter(v => v.cube)) for (const [p, q] of [[[a0 - .07, a1 + .07], [b0 - .07, b0 + .32]], [[a0 - .07, a1 + .07], [b1 - .32, b1 + .07]], [[a0 - .07, a0 + .32], [b0 + .32, b1 - .32]], [[a1 - .32, a1 + .07], [b0 + .32, b1 - .32]]]) kit.prism('concrete', corners(L, {a: p, b: q}), roof + .34, roof + .47, [.74, .73, .71], {bottom: true});
  // Stair heads and water tanks on the roofs.
  for (const [a, b, z] of [[3, 32, 126.2], [43, 20, 121.9]]) { kit.prism('plaster', corners(L, {a: [a, a + 3.2], b: [b, b + 4]}), z, z + 2.3, [.96, .95, .93]); }
  for (const a of [24, 28]) kit.drum('metal', ...L(a, 36), 126.2, .6, .6, 1.1, [.6, .62, .64], 14, false);
  cross(kit, ...L(-5.2, -2.2), 109.75, 0, .7);
  const g = kit.meshes(); g.name = 'patmias'; g.add(nearby(near, [...L(26, 14), 114], 170)); scene.add(g); return g;
}
