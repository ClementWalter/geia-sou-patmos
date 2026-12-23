// What lies on the ground near the walker: small stones, gravel by the roads, dead leaves and twigs under the trees, dry seagrass on the strand, tufts at the foot of walls, loose stones on the slopes.
import * as THREE from 'three';
import {world, ground, shore, beach, town, onRoad, blocked, steep, level, RISE, hash, ramp, eye} from './world.js';
import {placeTop, cleared} from './places/index.js';
import {nearTrees} from './plants.js';
import {cove} from './shingle.js';
import {block, stone, walled} from './rocks.js';

// Side of a cell and reach of the litter, metres; cells laid by one call, so that no frame waits.
export const CELL = 2.5, REACH = 20; const BUDGET = 4, FIRST = 60;
const COARSE = matchMedia('(pointer: coarse)').matches ? .4 : 1;
// Kinds: the most drawn at once, tries per square metre where the kind is at its densest, half length from the least to the largest (m), colours.
export const KINDS = {
  stone: {most: 2000, dense: 60, size: [.012, .042], tones: [0xe4dac8, 0x9a8d7c, 0x857a6c, 0xb5a893, 0x6f665b, 0xa08a70, 0xc4b8a4]},
  leaf: {most: 7000, dense: 190, size: [.016, .045], tones: [0x6b4a2a, 0x7d5a34, 0x59402a, 0x94713f, 0x8a7a4c, 0x4a3624]},
  twig: {most: 600, dense: 5, size: [.04, .17], tones: [0x5a4938, 0x6e5d4a, 0x7f7262]},
  weed: {most: 2700, dense: 420, size: [.03, .11], tones: [0x5a4430, 0x6e543a, 0x84684a, 0x4a3828]},
  // Fibres of seagrass rolled by the waves into balls.
  ball: {most: 300, dense: 26, size: [.015, .04], tones: [0x6b4c2c, 0x5a4026, 0x7a5a38]},
  tuft: {most: 400, dense: 7, size: [.05, .15], tones: [0xa89560, 0x8f8a4e, 0x6f7a3e, 0xbca873]},
  cobble: {most: 650, dense: 7, size: [.032, .095], tones: [0xf2e4d6, 0xdcd2c8, 0xffecd8, 0xc8c0b8]},
};
const NAMES = Object.keys(KINDS);

// Share of the litter of a cell shown at a distance (m).
export const share = d => d >= REACH ? 0 : (1 - ramp(2, REACH, d)) ** 1.6;
// Patches of ground richer or poorer in litter, 0 to 1.
const patch = (x, y) => .5 + .25 * Math.sin(x * 1.3 + 1.7 * Math.sin(y * .9)) + .25 * Math.sin(y * 1.7 + 1.3 * Math.sin(x * 1.1));
// The last wave's reach on the strand as a distance from the water (m), winding along the beach, where the wet sand ends.
export const wrack = (x, y) => 2.6 + .3 * Math.sin(x * .31 + y * .23) + .15 * Math.sin(x * .9 - y * .7);

// Mats of seagrass along that line, 0 between them to 1.
export const mat = (x, y) => ramp(.5, .85, .5 + .3 * Math.sin(x * 1.1 + y * .8) + .2 * Math.sin(x * 2.3 - y * 2.9));

// Strands the surf keeps clean of seagrass: [x, y, radius].
const CLEAN = [[-1470, -4965, 230]];
// Lines of dried mud and weed round the dry lagoon of Petra, broken and winding, 0 between them to 1.
export function crust(x, y) {
  const u = (x + 140) / 46, v = (y + 2975) / 54, l = Math.hypot(u, v); if (l > 1) return 0;
  const turn = l * 26 + 1.5 * Math.sin(x * .19 + 1.3 * Math.sin(y * .13)) + .7 * Math.sin(x * .53 - y * .47), gap = .5 + .3 * Math.sin(x * .23 - y * .17) + .2 * Math.sin(x * .61 + y * .71);
  return ramp(.62, .95, Math.sin(turn)) * ramp(.28, .5, gap) * ramp(.15, .35, l);
}

// How thick each kind lies at a point, 0 to 1. `flat`: open level ground behind a shore; `mud`: on a crust of the lagoon; `under`: 1 at the foot of a tree, 0 out of its crown; `d`: metres from the tide line; `foot`: at the foot of a terrace wall.
export function thick(kind, {under, d, strand, pebbles, wall, foot, verge, built, slope, heap, p, flat = false, mud = 0}) {
  if (kind === 'leaf') return Math.max(under * (.15 + .85 * p * p), foot || wall ? .12 * p : 0, verge ? .03 * p : .006 * p);
  if (kind === 'twig') return Math.max(under * (.3 + .7 * p), foot ? .3 * p : flat ? .12 * p : strand ? 0 : .01 * p, .3 * mud);
  if (kind === 'weed') return Math.max(.3 * mud, strand ? ramp(.1 + .16 * heap, .02, Math.abs(d)) * (.05 + .95 * heap) : 0);
  if (kind === 'ball') return strand ? ramp(.4, .05, Math.abs(d)) * (.1 + .9 * heap) : 0;
  if (kind === 'cobble') return strand || built > .3 ? 0 : Math.min(1, ramp(.06, .3, slope) * p + (foot ? .5 : verge ? .12 : 0));
  if (kind === 'tuft') return wall || foot ? .7 * p : flat ? .1 * p * p : 0;
  return built > .5 && !verge ? 0 : Math.max(verge ? .9 : 0, foot ? .5 : 0, pebbles, flat ? .08 * p : 0, strand ? .05 * p : .02 * p + .15 * ramp(.06, .3, slope) * p);
}

// Trees whose crown reaches the cell (i, j).
const over = (i, j) => { const x = (i + .5) * CELL, y = (j + .5) * CELL; return nearTrees.filter(t => t.r > .9 && Math.hypot(t.x - x, t.y - y) < t.r * 1.25 + CELL); };
// Litter of the cell (i, j), by kind: [x, y, z, half length, turn, colour, shade]. The ground a place keeps clear of plants is bare too, save its sand.
export function litter(i, j, trees = over(i, j)) {
  const x0 = i * CELL, y0 = j * CELL, mx = x0 + CELL / 2, my = y0 + CELL / 2, out = Object.fromEntries(NAMES.map(n => [n, []])), s = shore(mx, my); if (s < -CELL) return out;
  const [wide, share] = beach(mx, my), sandy = s < wide, shingle = cove(mx, my), built = town(mx, my), road = onRoad(mx, my, CELL + .6), walls = blocked(mx, my, ground(mx, my), CELL), slope = steep(mx, my), terrace = !sandy && walled(mx, my), clean = CLEAN.some(([x, y, r]) => Math.hypot(mx - x, my - y) < r), flat = !sandy && !shingle && !built && slope < .06 && s < 130;
  NAMES.forEach((kind, n) => {
    const {dense, size, tones} = KINDS[kind]; if ((kind === 'weed' || kind === 'ball') && (!sandy || clean) || kind === 'tuft' && !walls && !terrace && !flat || kind === 'stone' && shingle) return;
    for (let k = 0, tries = Math.round(dense * CELL * CELL * COARSE); k < tries; k++) {
      const h = c => hash(i, j, 8 * (k + 1000 * n) + c), x = x0 + CELL * h(0), y = y0 + CELL * h(1), far = shore(x, y); if (far < .3) continue;
      let under = 0; for (const t of trees) under = Math.max(under, 1 - ramp(.35, 1.2, Math.hypot(t.x - x, t.y - y) / t.r));
      const z = ground(x, y), down = terrace ? (Math.ceil(level(x, y, z)) - level(x, y, z)) * RISE / slope : 0;
      const verge = road && onRoad(x, y, .5), near = {under, foot: down > .3 && down < .6, slope, heap: mat(x, y), d: far - wrack(x, y), strand: sandy, flat, mud: crust(x, y), pebbles: sandy ? .2 * share : 0, verge, built, p: patch(x, y), wall: walls && kind === 'tuft'};
      if (h(2) > thick(kind, near) || road && onRoad(x, y, .02) || placeTop(x, y) !== null || !sandy && cleared(x, y)) continue;
      if (z < .15 || walls && blocked(x, y, z, .02) || near.wall && !near.foot && !flat && !blocked(x, y, z, .14)) continue;
      out[kind].push([x, y, z, size[0] + (size[1] - size[0]) * h(3) ** 1.7, 2 * Math.PI * h(4), tones[Math.floor(h(5) * tones.length)], .75 + .5 * h(6)]);
    }
  });
  return out;
}

const mesh = (pos, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
// Shapes of unit half length lying along x, the ground at y = 0.
const SHAPES = {
  stone() { const pos = [.08, .5, .05], idx = []; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, r = k % 2 ? .85 : 1; pos.push(r * Math.cos(a), -.12, .75 * r * Math.sin(a)); idx.push(0, 1 + (k + 1) % 6, 1 + k); } return mesh(pos, idx); },
  ball: () => SHAPES.stone().scale(1, 1.5, 1),
  cobble: () => block(8, 0),
  // Pointed at both ends, the middle raised.
  leaf: () => mesh([-1, .08, 0, -.2, .3, .26, 1, .2, 0, .15, .22, -.24], [0, 1, 2, 0, 2, 3]),
  twig() { const pos = [], idx = []; [[-1, .05, .02], [1, .09, -.12]].forEach(([x, y, z]) => { for (let k = 0; k < 3; k++) { const a = k * 2 * Math.PI / 3; pos.push(x, y + .05 * Math.cos(a), z + .05 * Math.sin(a)); } }); for (let k = 0; k < 3; k++) { const q = (k + 1) % 3; idx.push(k, q, 3 + q, k, 3 + q, 3 + k); } return mesh(pos, idx); },
  // A curled ribbon of two lengths.
  weed: () => mesh([-1, .04, -.05, -1, .04, .05, -.1, .16, .12, -.1, .13, .23, 1, .05, -.12, 1, .07, -.02], [0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4]),
  // Ten blades leaning out of one root.
  tuft() { const pos = [], idx = []; for (let k = 0; k < 10; k++) { const a = k * 2.4, l = .35 + .5 * hash(k, 3), c = Math.cos(a), s = Math.sin(a), b = 3 * k; pos.push(.1 * c - .05 * s, -.05, .1 * s + .05 * c, .1 * c + .05 * s, -.05, .1 * s - .05 * c, l * c, 1.1 + .7 * hash(k, 5), l * s); idx.push(b, b + 1, b + 2); } return mesh(pos, idx); },
};
const FLAT = new Set(['leaf', 'weed', 'tuft']);
const faces = g => (g.index || g.attributes.position).count / 3;
export const triangles = () => NAMES.reduce((n, k) => n + KINDS[k].most * faces(SHAPES[k]()), 0);

const O = new THREE.Object3D(), C = new THREE.Color(), cells = new Map(); let meshes;
// Matrices and colours of a cell, ready to be copied into the meshes.
function lay(i, j, trees) {
  const list = litter(i, j, trees), out = {i, j, trees: trees.length};
  for (const kind of NAMES) {
    const m = new Float32Array(16 * list[kind].length), c = new Float32Array(3 * list[kind].length);
    list[kind].forEach(([x, y, z, r, turn, color, shade], k) => {
      const lean = kind === 'tuft' ? .1 : .35; O.position.set(x, z + .004, -y); O.rotation.set(lean * (hash(k, i, j) - .5), turn, lean * (hash(k, j, i) - .5)); O.scale.set(r, r * (.7 + .6 * hash(i, k, j)), r * (.7 + .6 * hash(j, k, i))); O.updateMatrix(); O.matrix.toArray(m, 16 * k); C.set(color).multiplyScalar(shade).toArray(c, 3 * k);
    });
    out[kind] = {m, c, n: list[kind].length};
  }
  return out;
}
function fill(near) {
  for (const kind of NAMES) {
    const o = meshes[kind], most = o.instanceMatrix.count; let n = 0;
    for (const [d, c] of near) { const k = Math.min(most - n, Math.round(c[kind].n * share(d))); if (k <= 0) continue; o.instanceMatrix.array.set(c[kind].m.subarray(0, 16 * k), 16 * n); o.instanceColor.array.set(c[kind].c.subarray(0, 3 * k), 3 * n); n += k; }
    o.count = n; o.visible = n > 0; o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true;
  }
}
// Lays the cells the eye comes near to, and again those over which a tree has come to stand; takes up those it leaves.
let at = null;
export function dressLitter(scene) {
  if (!world.bounds) return;
  if (!meshes) { meshes = {}; for (const kind of NAMES) { const o = meshes[kind] = new THREE.InstancedMesh(SHAPES[kind](), kind === 'cobble' ? stone() : new THREE.MeshStandardMaterial({roughness: .95, metalness: 0, side: FLAT.has(kind) ? THREE.DoubleSide : THREE.FrontSide}), KINDS[kind].most); o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3 * KINDS[kind].most), 3); o.name = 'litter'; o.count = 0; o.frustumCulled = false; o.receiveShadow = true; o.castShadow = kind === 'cobble'; scene.add(o); } }
  const {x: ex, y: ez, z} = eye.value, ey = -z, high = Math.max(0, ez - Math.max(0, ground(ex, ey)) - 2), dist = (i, j) => Math.hypot((i + .5) * CELL - ex, (j + .5) * CELL - ey, high), I = Math.floor(ex / CELL), J = Math.floor(ey / CELL), R = Math.ceil(REACH / CELL), wanted = []; let changed = false;
  for (const [key, c] of cells) if (dist(c.i, c.j) > REACH + CELL) { cells.delete(key); changed = true; }
  if (high < REACH) for (let i = I - R; i <= I + R; i++) for (let j = J - R; j <= J + R; j++) { const d = dist(i, j); if (d >= REACH) continue; const c = cells.get(i + '_' + j), trees = over(i, j); if (!c || c.trees !== trees.length) wanted.push([d, i, j, trees]); }
  for (const [, i, j, trees] of wanted.sort((a, b) => a[0] - b[0]).slice(0, cells.size ? BUDGET : FIRST)) { cells.set(i + '_' + j, lay(i, j, trees)); changed = true; }
  if (!changed && at && Math.hypot(ex - at[0], ey - at[1], high - at[2]) < .8) return; at = [ex, ey, high];
  fill([...cells.values()].map(c => [dist(c.i, c.j), c]).sort((a, b) => a[0] - b[0]));
}
