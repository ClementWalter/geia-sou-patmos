// Diogenis at Grikos: the pizzeria's terrace on the quay, under a vine on thin grey posts, with a low wall towards the boats.
import * as THREE from 'three';
import {hash} from '../world.js';
import {box, tube, LIME} from '../build.js';
import {buildTufts} from '../plants.js';
import {lights} from '../parts.js';
import {fading, band} from '../fade.js';
import {write} from '../shops.js';
import {stand} from '../people.js';
import {buildPizza, SLICES} from './pizza.js';

// North-west corner of the terrace, its size eastwards and towards the water, and the deck of the quay under it.
export const SITE = {x: -2, y: -2182.5, L: 13, D: 8.3, z: 1.12};
// Middles of the tables as [u, d]: u metres east of the corner, d metres south of it.
export const TABLES = [[2, 2.2], [5.2, 2.4], [9.4, 2.1], [2.3, 5.9], [5.4, 6.2], [10.2, 5.8]];
// Thin posts of the vine and the flower pots, [u, d] from the corner; the pots with what grows in them.
export const POSTS = [.1, 4.35, 8.6, SITE.L - .1].flatMap(u => [.2, SITE.D - .45].map(d => [u, d]));
export const POTS = [[.5, SITE.D - .5, 'oleander'], [6, SITE.D - .45, 'mastic'], [9.5, SITE.D - .5, 'oleander'], [SITE.L - .5, SITE.D - .5, 'thyme'], [SITE.L - .4, .6, 'mastic']];
// The board with the name, over the way in from the road: metres east of the corner, and the height of its middle.
const SIGN = {u: 7.2, h: 2.2};
const CLOTH = 0x8d9d8c, STRIPE = 0xc9d0c2, WICKER = 0xb0926a, STEEL = 0xb9bdc0, POST = 0x8b9094, PALE = 0x9fc3dc, near = {fine: true};
const SHADES = [[3.6, 4.2], [9.9, 3.8], [7.2, 6.6]];
const LEAVES = [0x3d5a1a, 0x567422, 0x2c4615, 0x718c2e];

/* The cloth draped over a table: narrow stripes that run on over its edges, corners rounded, folds in the hem. */
function cloth(k, u, d) {
  const half = .44, wide = 1.32 / 17;
  for (let q = 0; q < 17; q++) {
    const g = new THREE.PlaneGeometry(wide, 1.32, 1, 18).rotateX(-Math.PI / 2).translate((q - 8) * wide, 0, 0), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i), ex = Math.max(0, Math.abs(x) - half), ez = Math.max(0, Math.abs(z) - half), e = Math.hypot(ex, ez), flare = e ? (.02 + .022 * Math.sin(17 * (x + z)) * Math.min(1, e / .15)) / e : 0;
      P.setXYZ(i, Math.sign(x) * (Math.min(Math.abs(x), half) + ex * flare), .772 - Math.min(.24, e), Math.sign(z) * (Math.min(Math.abs(z), half) + ez * flare));
    }
    g.computeVertexNormals(); k.add('cloth', g, q % 3 === 1 ? STRIPE : CLOTH, u, 0, d);
  }
}
// A table of the terrace in its striped cloth.
function table(k, u, d, i) {
  cloth(k, u, d);
  k.add('paint', tube(.035, .035, .72, 8), POST, u, .36, d); k.add('paint', tube(.24, .28, .03, 12), POST, u, .015, d, near);
  k.add('gloss', tube(.07, .06, .03, 10), 0xd8dcd8, u + .1 * (hash(i, 1) - .5), .79, d, near);
}
// Piece of a ring lying flat, `span` radians wide about +d.
const arc = (r, thick, span) => new THREE.TorusGeometry(r, thick, 4, 10, span).rotateZ(Math.PI / 2 - span / 2).rotateX(Math.PI / 2);
// A thin tube bent through points [x, h, d].
const bent = (points, r = .014) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 10, r, 5);
// Wicker chair on thin metal legs, its woven back curved round the sitter, its arms bent tube; it looks towards -d.
function chair(k) {
  for (const x of [-.21, .21]) {
    for (const d of [-.19, .19]) k.add('chrome', tube(.015, .015, .45, 6), STEEL, x, .225, d, near);
    const t = Math.sign(x); k.add('chrome', bent([[x, .42, -.19], [x * 1.22, .62, -.18], [x * 1.3, .68, -.06], [x * 1.22, .69, .14], [t * .17, .72, .25]]), STEEL, 0, 0, 0);
  }
  k.add('wood', tube(.25, .23, .05, 16), WICKER, 0, .45, 0);
  for (let j = 0; j < 6; j++) k.add('wood', arc(.3, j % 5 ? .011 : .022, 1.9), j % 2 ? WICKER : 0x9a7e58, 0, .56 + j * .062, -.04, j % 5 ? near : {});
  for (let q = 0; q < 9; q++) { const a = -.95 + q * 1.9 / 8; k.add('wood', tube(.009, .009, .34, 4), 0x9a7e58, .3 * Math.sin(a), .715, -.04 + .3 * Math.cos(a), q % 4 ? near : {}); }
}
// Leaf of a vine: five lobes, one metre across before it is scaled.
function leaf() {
  const s = new THREE.Shape([[0, -.32], [.28, -.46], [.46, -.2], [.4, -.02], [.54, .2], [.26, .26], [.16, .46], [0, .54], [-.16, .46], [-.26, .26], [-.54, .2], [-.4, -.02], [-.46, -.2], [-.28, -.46]].map(p => new THREE.Vector2(...p)));
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
}
/* The vine: a deep roof of leaves in clumps on woody branches, out to the wall, tendrils hanging by the posts.
   The tendrils keep to the posts, so that the view from a chair stays open between them. Clear of the board with the name. */
function vine(k) {
  const {L, D} = SITE, one = leaf();
  // No leaf hangs before the board: over its width they all stay above every line of sight to it.
  const put = (x, y, z, size, i) => { if (Math.abs(x - SIGN.u) < 1.6) { if (z < 1) return; if (y < 2.9) y += .45; } const g = one.clone().scale(size, size, size).rotateZ(1.3 * (hash(i, 3) - .5)).rotateX(1.3 * (hash(i, 4) - .5)).rotateY(6.28 * hash(i, 5)); k.add('cloth', g, LEAVES[i % 4], x, y, z, i % 3 ? near : {}); };
  for (let c = 0; c < 440; c++) {
    const u = L * hash(c, 1), d = (D + .1) * hash(c, 2), h = 2.72 + .42 * hash(c, 6) ** 2 - (hash(c, 7) < .18 ? .22 : 0);
    for (let j = 0; j < 13; j++) put(u + .5 * (hash(c, j, 8) - .5), h + .22 * (hash(c, j, 9) - .5), d + .5 * (hash(c, j, 10) - .5), .15 + .13 * hash(c, j, 11), 13 * c + j);
  }
  let s = 0;
  for (const u of [.1, 4.35, 8.6, L - .1]) for (const d of [.2, D - .45]) for (let q = 0; q < 4; q++, s++) {
    const x = u + .5 * (hash(s, 11) - .5), z = d + .35 * (hash(s, 12) - .5), drop = 5 + Math.floor(8 * hash(s, 13)) * (q ? 1 : .5);
    k.bar('bark', [x, 2.75, z], [x + .05, 2.75 - .07 * drop, z], .006, 0x6f7a3a, {sides: 4, fine: true});
    for (let j = 0; j < drop; j++) put(x + .14 * (hash(s, j) - .5), 2.72 - .07 * j, z + .14 * (hash(j, s) - .5), .1 + .05 * hash(s, j, 3), 6000 + 13 * s + j);
  }
  // Twisted trunks up two posts, then branches that wander under the leaves.
  for (const [u, d] of [[.25, .35], [L - .3, .35]]) for (let j = 0; j < 9; j++) k.bar('bark', [u + .06 * Math.sin(j * 1.7), j * .31, d + .06 * Math.cos(j * 1.3)], [u + .06 * Math.sin((j + 1) * 1.7), (j + 1) * .31, d + .06 * Math.cos((j + 1) * 1.3)], .055 - .002 * j, 0x8a7560, {sides: 6});
  for (let b = 0; b < 11; b++) {
    let p = [.3 + b * (L - .6) / 10, 2.76, .2];
    for (let j = 1; j <= 5; j++) { const q = [p[0] + .7 * (hash(b, j, 21) - .5), 2.72 + .2 * hash(b, j, 22), .2 + j * (D - .5) / 5]; k.bar('bark', p, q, .034 - .004 * j, 0x8a7560, {sides: 5}); p = q; }
  }
}
/* The old fabric shades: eight panels, thin enough to glow, on an iron frame with a scalloped rim.
   One mesh of their own, for their cloth lets the light through. */
function shades(scene, places) {
  const cloth = [], iron = [];
  const at = (r, h, a, [x, y, z]) => [x + r * Math.cos(a), y + h, z + r * Math.sin(a)];
  for (const spot3 of places) for (let q = 0; q < 8; q++) {
    const a = q * Math.PI / 4, b = a + Math.PI / 4, m = a + Math.PI / 8, A = at(.16, .3, a, spot3), B = at(.16, .3, b, spot3), C = at(.37, 0, b, spot3), E = at(.37, 0, a, spot3), M = at(.34, -.05, m, spot3);
    cloth.push(...A, ...B, ...C, ...A, ...C, ...E, ...E, ...C, ...M);
    for (const [p, r] of [[A, B], [A, E], [E, M], [M, C]]) iron.push(new THREE.Vector3(...p), new THREE.Vector3(...r));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(cloth, 3)); g.computeVertexNormals();
  const skin = new THREE.Mesh(g, fading(new THREE.MeshStandardMaterial({color: 0x645a49, roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: .78, emissive: 0x1a160e, depthWrite: false})));
  const frame = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(iron), new THREE.LineBasicMaterial({color: 0x26221c}));
  for (const o of [skin, frame]) { o.name = 'diogenis-shades'; o.geometry.computeBoundingSphere(); scene.add(o); }
  band(skin, [0, 0], [70, 85]);
}
function lantern(k, u, d) { k.bar('paint', [u, 2.75, d], [u, 2.55, d], .008, 0x222222, near); k.add('glass', tube(.085, .06, .22, 6), 0xf2e2bb, u, 2.42, d); k.add('paint', new THREE.ConeGeometry(.12, .1, 6), 0x20252a, u, 2.58, d); k.add('paint', tube(.07, .05, .04, 6), 0x20252a, u, 2.29, d, near); }

// The point u metres east and d metres south of the corner.
const spot = (u, d) => [SITE.x + u, SITE.y - d];
// Two chairs a table, west then east, each looking at its table.
const SEATS = TABLES.flatMap(([u, d]) => [-1, 1].map(t => [...spot(u + t * .72, d), SITE.z, t * Math.PI / 2]));
// The waiter's place at the head of the path, looking south; the way to a chair follows the path, then the aisle between the rows.
const PATH = 7.3, AISLE = 4.1, HOME = [...spot(PATH, .8), SITE.z, Math.PI];
export const SERVICE = {id: 'server', count: SEATS.length, dish: {id: 'pizza', count: SLICES, high: .774, far: .455, build: buildPizza}, plan: () => ({seats: SEATS, waiter: HOME, round: k => {
  const [u, d] = TABLES[k >> 1], x = u + (k % 2 ? .72 : -.72);
  return [spot(PATH, AISLE), spot(x, AISLE), spot(x, d < AISLE ? d + .75 : d - .75)];
}})};

/* Puts the terrace into the kit of the bay, its waiter into the scene. */
export function diogenis(k, scene) {
  const {x, y, z, L, D} = SITE;
  stand(scene, 'server', {x: HOME[0], y: HOME[1], face: HOME[3]});
  k.at(x, y, z, 0, () => {
    // Crushed grey stone, and a path of flat slabs from the road to the water.
    k.add('concrete', box(L, .03, D), 0xb9bcbc, L / 2, .005, D / 2);
    for (let i = 0; i < 9; i++) for (const t of [-1, 1]) k.add('paving', box(.55 + .2 * hash(i, t, 1), .02, .75 + .12 * hash(i, t, 2)), 0xf2eee2, 7.3 + t * .36, .028, .5 + i * .9);
    // The low wall towards the boats, open where the path goes through.
    for (const [a, b] of [[0, 6.4], [8.2, L]]) { k.add('limewash', box(b - a, .55, .34), LIME, (a + b) / 2, .275, D); k.add('limewash', box(b - a + .06, .08, .42), PALE, (a + b) / 2, .59, D); k.solid(a, b, D - .2, D + .2, undefined, .65); }
    for (const [u, d] of POSTS) { k.add('paint', tube(.035, .035, 2.95, 8), POST, u, 1.475, d); k.solid(u - .06, u + .06, d - .06, d + .06, undefined, 2.95); }
    for (const d of [.2, D - .45]) k.bar('paint', [.1, 2.9, d], [L - .1, 2.9, d], .022, POST);
    for (const u of [.1, 4.35, 8.6, L - .1]) k.bar('paint', [u, 2.9, .2], [u, 2.9, D - .45], .018, POST);
    TABLES.forEach(([u, d], i) => {
      table(k, u, d, i); k.solid(u - .45, u + .45, d - .45, d + .45, undefined, .77);
      // Chairs west and east, so that who sits looks over the table and the boats are beside it.
      for (const t of [-1, 1]) k.sub(u + t * .72, 0, d + .06 * (hash(i, t) - .5), t * Math.PI / 2 + .25 * (hash(i, t, 3) - .5), () => chair(k));
    });
    vine(k);
    for (const [u, d] of SHADES) { k.bar('paint', [u, 2.75, d], [u, 2.56, d], .008, 0x222222, near); k.add('glass', tube(.045, .045, .12, 8), 0xf6e3ae, u, 2.32, d, near); lights.push([...spot(u, d), z + 2.3]); }
    // World places of the shades: east, up, south.
    shades(scene, SHADES.map(([u, d]) => [x + u, z + 2.24, -(y - d)]));
    for (const [u, d] of [[1.2, D - .6], [8.55, D - .6], [5.4, 1]]) lantern(k, u, d);
    for (const [u, d] of POTS) k.add('terracotta', tube(.22, .15, .38, 12), 0xffffff, u, .19, d);
    // The name on a board over the way in from the road.
    k.add('wood_paint', box(2.6, .62, .06), 0x2f4a63, SIGN.u, SIGN.h, .12);
    for (const t of [-1.1, 1.1]) k.bar('paint', [SIGN.u + t, SIGN.h + .3, .12], [SIGN.u + t, 2.9, .2], .006, 0x222222, near);
    for (const [turn, d] of [[0, .16], [Math.PI, .08]]) k.sub(SIGN.u, SIGN.h, d, turn, () => { write(k, 'Διογένης', '#f4f2ea', 0, .12, 0, .34); write(k, 'Diogenis · pizza', '#f4f2ea', 0, -.17, 0, .2); });
  });
  for (const [u, d, kind] of POTS) buildTufts([[...spot(u, d), z + .45, .3, kind]]);
}
