// The open runabout for hire at Camel: flat mint panels, roll hoops, brown seats, gold wheels, round lamps and a bull bar. Faces +x, wheels on the ground.
import * as THREE from 'three';
import {B3, CY} from '../parts.js';
import {pipe} from '../solids.js';

const BODY = 0xffffff, BLACK = 0x17181a, SEAT = 0x9a6230, GOLD = 0xb99a52, CHROME = 0xd4d8da, AMBER = 0xd9741c, ORANGE = 0xe08a16;
// Half length, half width.
export const SIZE = [1.53, .74];
export const MINT = 0xa6dcb6;
// Strokes of each letter of the name in a box one wide, one high.
const GLYPHS = {
  C: [[1, 1, 0, 1], [0, 1, 0, 0], [0, 0, 1, 0]], A: [[0, 0, .5, 1], [.5, 1, 1, 0], [.22, .4, .78, .4]], M: [[0, 0, 0, 1], [0, 1, .5, .4], [.5, .4, 1, 1], [1, 1, 1, 0]],
  E: [[0, 0, 0, 1], [0, 1, 1, 1], [0, .5, .8, .5], [0, 0, 1, 0]], L: [[0, 1, 0, 0], [0, 0, 1, 0]],
};
// Cross-section of the bonnet, [z, y]: rounded shoulders down to its flanks.
const HOOD = [[-.46, .4], [.46, .4], [.46, .63], [.42, .7], [.24, .82], [.16, .84], [-.16, .84], [-.24, .82], [-.42, .7], [-.46, .63]];
// The slope of a shoulder, radians from level.
const SLOPE = Math.atan2(.12, .18);
// The name in strokes of our own, lying on the right shoulder, read from that side.
const name = () => [...'CAMEL'].flatMap((letter, k) => GLYPHS[letter].map(([a, b, c, d]) => {
  const W = .095, H = .18, at = (u, v) => [.53 + k * .124 + u * W, -.018 - v * H], [x0, z0] = at(a, b), [x1, z1] = at(c, d);
  return [B3(Math.hypot(x1 - x0, z1 - z0) + .022, .006, .026).rotateY(Math.atan2(z0 - z1, x1 - x0)).translate((x0 + x1) / 2, .006, (z0 + z1) / 2).rotateX(SLOPE).translate(0, .7, .42), ORANGE, 'enamel'];
}));
// The bonnet, its section drawn out from the scuttle to the nose.
const hood = () => new THREE.ExtrudeGeometry(new THREE.Shape(HOOD.map(([z, y]) => new THREE.Vector2(-z, y))), {depth: .88, bevelEnabled: false}).rotateY(Math.PI / 2).translate(.46, 0, 0);
// A padded cushion `deep` along x, `high` by `wide`, its corners and edges rounded.
function pad(deep, high, wide, round = .045) {
  const a = wide / 2 - round, b = high / 2 - round, r = round * .8, s = new THREE.Shape();
  s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.absarc(r - a, b - r, r, Math.PI / 2, Math.PI); s.absarc(r - a, r - b, r, Math.PI, 1.5 * Math.PI); s.absarc(a - r, r - b, r, 1.5 * Math.PI, 2 * Math.PI);
  return new THREE.ExtrudeGeometry(s, {depth: deep - 2 * round, bevelThickness: round, bevelSize: round, bevelSegments: 2, curveSegments: 3}).translate(0, 0, round - deep / 2).rotateY(Math.PI / 2);
}

/* Its parts for cast(). `wheels` is the builder of the other vehicles, `fine` the model seen from close by. */
export function moke(wheels, fine) {
  // A straight run between two points needs no segments along it.
  const bar = (pts, r = .028, color = BODY, finish = 'shell') => [pipe(pts, r, fine ? 8 : 4, pts.length < 3 ? 1 : fine ? 24 : 8), color, finish];
  const disc = (r, x, y, z, color, finish, deep = .05) => [CY(r, r, deep, fine ? 20 : 8), color, finish, x, y, z, 0, 0, Math.PI / 2];
  const body = [
    // Floor, the two boxed sides with a low sill to step over, the tail.
    [B3(2.3, .08, 1.0), BODY, 'shell', -.3, .36, 0], ...[-1, 1].flatMap(s => [[B3(.72, .34, .24), BODY, 'shell', -1.08, .5, s * .6], [B3(.9, .12, .24), BODY, 'shell', -.27, .39, s * .6], [B3(.36, .34, .24), BODY, 'shell', .36, .5, s * .6], [B3(.86, .012, .22), BLACK, 'rubber', -.27, .456, s * .6]]), [B3(.08, .34, 1.44), BODY, 'shell', -1.42, .5, 0],
    // Scuttle, bonnet and its flat wings.
    [hood(), BODY, 'shell'], ...[-1, 1].flatMap(s => [[B3(.66, .05, .28), BODY, 'shell', 1.05, .66, s * .6], [B3(.1, .26, .28), BODY, 'shell', 1.36, .53, s * .6]]),
    // Grille of close slats in its surround.
    [B3(.02, .3, .54), BLACK, 'matte', 1.345, .56, 0], ...[.45, .49, .53, .57, .61, .65, .69].map(y => [B3(.016, .016, .5), BODY, 'shell', 1.362, y, 0]), ...[-1, 1].map(s => [B3(.02, .32, .03), BODY, 'shell', 1.362, .565, s * .27]),
    // Round lamps, a bright ring about a deep glass; amber ones below, red ones at the tail.
    ...[-1, 1].flatMap(s => [disc(.11, 1.38, .71, s * .37, BODY, 'shell', .08), [new THREE.TorusGeometry(.093, .018, 6, fine ? 24 : 10), CHROME, 'chrome', 1.43, .71, s * .37, 0, Math.PI / 2], disc(.08, 1.425, .71, s * .37, 0x8fa0a6, 'glass', .02), disc(.03, 1.44, .71, s * .37, CHROME, 'chrome', .012),
      disc(.042, 1.41, .48, s * .48, AMBER, 'glass', .03), disc(.05, -1.47, .55, s * .58, 0x7d0d0b, 'glass', .03)]),
    // The bumper across the nose and the guard standing on it, held to the body.
    bar([[1.46, .34, -.72], [1.5, .34, 0], [1.46, .34, .72]], .045), ...[-1, 1].flatMap(s => [bar([[1.25, .36, s * .5], [1.48, .34, s * .5]], .03), bar([[1.3, .68, s * .72], [1.46, .34, s * .72]], .022)]),
    bar([[1.49, .34, -.34], [1.57, .6, -.32], [1.55, .68, -.2], [1.55, .68, .2], [1.57, .6, .32], [1.49, .34, .34]]), bar([[1.54, .52, -.32], [1.54, .52, .32]], .022),
    // Windscreen in its frame, the two hoops and the rails between them.
    [B3(.014, .46, 1.22), 0x20282c, 'pane', .5, 1.12, 0],
    [B3(.02, .25, 1.24), BODY, 'shell', .478, .755, 0],
    // Its dark gasket and the two wipers.
    ...[.89, 1.36].map(y => [B3(.022, .03, 1.22), BLACK, 'rubber', .5, y, 0]), ...[-1, 1].map(s => [B3(.022, .47, .03), BLACK, 'rubber', .5, 1.125, s * .6]), ...[-.3, .22].map(z => [B3(.01, .018, .34), BLACK, 'matte', .515, .99, z, -.5]),
    ...[-1, 1].map(s => bar([[.52, .82, s * .63], [.48, 1.4, s * .63]], .024)), bar([[.48, 1.4, -.65], [.48, 1.4, .65]], .024),
    ...[-.45, -1.25].map(x => bar([[x, .6, -.68], [x, 1.52, -.66], [x, 1.63, -.5], [x, 1.63, .5], [x, 1.52, .66], [x, .6, .68]])), ...[-1, 1].map(s => bar([[.48, 1.4, s * .63], [-.45, 1.62, s * .55], [-1.25, 1.62, s * .55], [-1.45, .68, s * .62]], .022)),
    // Seats in brown, the two before and a bench behind.
    ...[-.32, .32].flatMap(z => [[pad(.46, .13, .46), SEAT, 'leather', -.22, .56, z], [pad(.15, .54, .46, .06), SEAT, 'leather', -.48, .88, z, 0, 0, .14], [pad(.11, .17, .28), SEAT, 'leather', -.55, 1.26, z], ...[.78, .93, 1.05].map((y, k) => [B3(.008, .012, .4), 0x5e3a1a, 'leather', -.4 - .02 * k, y, z])]),
    ...[-.25, .25].flatMap(z => [[pad(.34, .13, .5), SEAT, 'leather', -1.05, .6, z], [pad(.13, .42, .5, .055), SEAT, 'leather', -1.27, .86, z, 0, 0, .1], ...[.82, .96].map(y => [B3(.008, .012, .44), 0x5e3a1a, 'leather', -1.195 - (y - .82) * .1, y, z])]),
    // Dashboard, wheel on the left, mirrors on their stalks.
    [B3(.08, .2, 1.1), BLACK, 'matte', .46, .78, 0], [new THREE.TorusGeometry(.17, .016, 6, fine ? 24 : 10), BLACK, 'leather', .24, .93, -.3, 0, Math.PI / 2 - .45, 0],
    ...[-1, 1].flatMap(s => [bar([[.5, .98, s * .63], [.56, 1.06, s * .76]], .01, BLACK, 'matte'), disc(.065, .56, 1.08, s * .77, BLACK, 'matte', .025)]),
  ];
  // Black arches over the rear wheels.
  const arches = [-1, 1].map(s => [new THREE.TorusGeometry(.35, .04, 6, fine ? 18 : 8, Math.PI), BLACK, 'matte', -1.05, .28, s * .73]);
  return [...body, ...arches, ...wheels([-1.05, 1.02], .28, .2, .64, GOLD), ...(fine ? name() : [])];
}
