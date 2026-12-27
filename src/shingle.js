// Shingle underfoot: real stones laid in square cells round the eye on the pebble beaches, wet and dark at the water line.
import * as THREE from 'three';
import {V, ground, shore, beach, town, onRoad, hash, ramp, eye, NOISE} from './world.js';

// Side of a cell and reach of the stones, metres; stones in a full cell; cells laid by one call, so that no frame waits.
export const CELL = 3, REACH = 24, FULL = matchMedia('(pointer: coarse)').matches ? 900 : 2900; const BUDGET = 6;
// Beaches with stones of their own: centre, radius, half length of the stones (m) from the least to the largest, colours, the common ones repeated; `wide` and `lift` where the shingle lies on a built bed.
const PETRA = {name: 'petra', size: [.011, .042], tones: [0xe2cca6, 0xe2cca6, 0xead8b6, 0xd2a96a, 0xc7954f, 0xf0e4ca, 0xbfa283, 0x99948d, 0x7e7a76, 0xb98560], edge: [0x9d7a5a, 0x8a6c52, 0xae8c66, 0x776253, 0xbb9b74, 0x94735a]};
const VAGIA = {name: 'vagia', size: [.014, .036], tones: [0xf9eed8, 0xf9eed8, 0xe2d2b8, 0xe2d2b8, 0xecdbc0, 0xcbbda9, 0xfffcee, 0xd6b999, 0xb5a897], bare: true};
// South of Petra: cream stones, and ochre to red-brown ones along the water.
const CREAM = {name: 'cream', size: [.016, .038], tones: [0xe6d5b8, 0xe6d5b8, 0xf0e2c8, 0xf0e2c8, 0xdcc7a4, 0xdcc7a4, 0xf8eedb, 0xcbb594, 0xb9a78d, 0xd0a878], edge: [0xbb9068, 0xa97a58, 0xcaa57c, 0x9a6a4e, 0xbd9a74, 0x957359]};
// Width of the bare sand between the pebbles of Vagia and the water, metres: less towards the far end.
export const sandStrip = x => 6 - 3.5 * ramp(720, 860, x);
const COVES = [[790, 3010, 200, VAGIA], [-115, -3045, 190, PETRA], [-40, -2935, 60, PETRA], [-215, -3290, 100, CREAM], [-1831, 238, 95, {name: 'skala', size: [.016, .042], tones: family(0x7f786f), wide: 10.5, lift: .06}]];
// Stones of one colour: lighter, darker, greyer, warmer, a few of rust. [light, warmth]
function family(hex) { return [[1, 0], [1, .04], [1.25, 0], [1.25, -.05], [.75, 0], [.75, .06], [1.7, .02], [.55, 0], [1, .2], [1.1, -.1], [.85, .35]].map(([l, w]) => { const c = new THREE.Color(hex); return c.setRGB(...[c.r * (1 + w), c.g, c.b * (1 - w)].map(v => Math.min(.8, v * l))).getHex(); }); }
const plain = new Map();
// The stones of a point: those of its beach, or a family of the colour of the strand; none on sand.
export function cove(x, y) {
  const own = COVES.find(([a, b, r]) => Math.hypot(a - x, b - y) < r); if (own) return own[3];
  const [, , color, loose] = beach(x, y); if (!loose) return null;
  if (!plain.has(color)) plain.set(color, {name: 'plain', size: [.016, .042], tones: family(color)}); return plain.get(color);
}
// Share of the stones of a cell shown at a distance (m): all underfoot, the largest alone further out.
export const share = d => d >= REACH ? 0 : (1 - ramp(1, REACH, d)) ** 2.6;

// Colour of a wet stone as a share of the dry one: darker and warmer, but for a stone that is red already.
const WET = [.45, .38, .29], WET_RED = [.36, .35, .37];
export const wetness = (z, d) => (1 - ramp(.16, .4, z)) * (1 - ramp(1.5, 2.6, d));
// Stones of the cell (i, j), the largest first: [x, y, z, half length, turn, colour, shade, wetness].
export function stones(i, j, full = FULL) {
  const x0 = i * CELL, y0 = j * CELL, mx = x0 + CELL / 2, my = y0 + CELL / 2, c = cove(mx, my); if (!c || Math.abs(shore(mx, my)) > 40) return [];
  const wide = c.wide || beach(mx, my)[0], lift = c.lift || 0; if (wide < 2 || town(mx, my) > .5) return [];
  // Share of loose stones at the corners: they thin out where the shingle ends.
  const [a, b, e, f] = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => c.wide ? 1 : beach(x0 + u * CELL, y0 + v * CELL)[3]); if (!(a + b + e + f)) return [];
  const road = onRoad(mx, my, CELL), out = [];
  for (let k = 0; k < full; k++) {
    const x = x0 + CELL * hash(i, j, 7 * k), y = y0 + CELL * hash(i, j, 7 * k + 1), d = shore(x, y), t = k / full, u = (x - x0) / CELL, v = (y - y0) / CELL;
    if (d < -4 || hash(i, j, 7 * k + 2) < ramp(wide * .7, wide * 1.05, d) || road && onRoad(x, y, .2)) continue;
    if (hash(i, j, 7 * k + 6) >= (a * (1 - u) + b * u) * (1 - v) + (e * (1 - u) + f * u) * v) continue;
    // Sand by the water, and again towards the trees at the back.
    // No pale pebbles on the rust bank of Vagia.
    if (c.bare && Math.hypot(x - 708, y - 3013) < 22 && ground(x, y) > 1.4) continue;
    if (c.bare && hash(k, j, i) >= ramp(-1.5, 4, d - sandStrip(x)) * (1 - ramp(13, 19, d))) continue;
    const z = ground(x, y) + lift, low = c.edge && d < 1.3 * hash(k, i, j), hues = low ? c.edge : c.tones;
    out.push([x, y, z, c.size[0] + (c.size[1] - c.size[0]) * (1 - t) ** 3, 2 * Math.PI * hash(i, j, 7 * k + 3), hues[Math.floor(hash(i, j, 7 * k + 4) * hues.length)], .78 + .44 * hash(i, j, 7 * k + 5), wetness(z, d) * (low ? .45 : 1)]);
  }
  return out;
}

// The part of a worn stone that shows: a flattened dome of unit half length, its rim below the ground. `lines`: height angles of its rings.
function dome(sides, lines) {
  const pos = [0, 1, 0], idx = [];
  lines.forEach((a, r) => { for (let k = 0; k < sides; k++) { const t = 2 * Math.PI * (k + .5 * (r % 2)) / sides, w = Math.cos(a) * (1 + .07 * Math.sin(3 * t + 1) + .05 * Math.sin(2 * t)); pos.push(w * Math.cos(t), Math.sin(a), w * Math.sin(t)); } });
  for (let k = 0; k < sides; k++) { const q = (k + 1) % sides; idx.push(0, 1 + q, 1 + k); for (let r = 1; r < lines.length; r++) { const a = 1 + (r - 1) * sides, b = 1 + r * sides, s = r % 2 ? 0 : 1; if (s) idx.push(a + k, a + q, b + q, a + k, b + q, b + k); else idx.push(a + k, a + q, b + k, a + q, b + q, b + k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// Stone: its own colour, clouded and speckled, shaded where it meets its neighbours, glossy by the water.
function stoneMatter() {
  const m = new THREE.MeshStandardMaterial({roughness: .82, metalness: 0});
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec4 vStone;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvStone = vec4((modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz, position.y);');
    s.fragmentShader = 'varying vec4 vStone; float gWet;\n' + NOISE + s.fragmentShader.replace('#include <map_fragment>', `
  { vec2 a = vStone.xz + vStone.y * vec2(0.7, -0.4); gWet = 1.0 - smoothstep(0.16, 0.4, vStone.y); diffuseColor.rgb *= (0.8 + 0.28 * nn(a * 45.0) + 0.14 * hh(floor(a * 700.0))) * mix(mix(0.5, 1.0, smoothstep(6.0, 20.0, length(vViewPosition))), 1.0, smoothstep(-0.3, 0.45, vStone.w)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.4, gWet);');
  };
  m.customProgramCacheKey = () => 'shingle'; return m;
}

const cells = new Map(), spare = []; let group, near, mid, far, material;
const O = new THREE.Object3D(), tone = new THREE.Color();
function lay(i, j) {
  const list = stones(i, j); if (!list.length) return {mesh: null, n: 0};
  const m = spare.pop() || new THREE.InstancedMesh(near, material, FULL), at = V((i + .5) * CELL, (j + .5) * CELL, list[0][2]);
  m.position.copy(at); m.receiveShadow = true; m.name = 'shingle';
  list.forEach(([x, y, z, r, turn, color, shade, wet], k) => {
    const h = hash(k, i, j), flat = .45 + .3 * h; O.position.copy(V(x, y, z + r * flat * .25)).sub(at); O.rotation.set(.5 * (hash(k, j, i) - .5), turn, .5 * (h - .5)); O.scale.set(r, r * flat, r * (.65 + .25 * hash(i, k, j))); O.updateMatrix(); m.setMatrixAt(k, O.matrix);
    tone.set(color).multiplyScalar(shade); const soaked = tone.b < .5 * tone.r ? WET_RED : WET; m.setColorAt(k, tone.setRGB(...['r', 'g', 'b'].map((c, n) => tone[c] * (1 - wet + wet * soaked[n]))));
  });
  m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; m.count = list.length; m.computeBoundingSphere(); group.add(m); return {mesh: m, n: list.length};
}
// Lays the cells the eye comes near to, takes up those it leaves, and thins the others with distance.
export function dressShingle(scene) {
  if (!group) { group = new THREE.Group(); near = dome(8, [.75, 0, -.6]); mid = dome(6, [.6, -.35]); far = dome(6, [-.1]); material = stoneMatter(); scene.add(group); }
  const {x: ex, y: ez, z} = eye.value, ey = -z, dist = (i, j) => Math.hypot((i + .5) * CELL - ex, (j + .5) * CELL - ey), high = ez - Math.max(0, ground(ex, ey)), I = Math.floor(ex / CELL), J = Math.floor(ey / CELL), R = Math.ceil(REACH / CELL), wanted = [];
  if (high < REACH && Math.abs(shore(ex, ey)) < 60) for (let i = I - R; i <= I + R; i++) for (let j = J - R; j <= J + R; j++) { const d = dist(i, j); if (d < REACH && !cells.has(i + '_' + j)) wanted.push([d, i, j]); }
  for (const [, i, j] of wanted.sort((a, b) => a[0] - b[0]).slice(0, cells.size ? BUDGET : 40)) cells.set(i + '_' + j, {i, j, ...lay(i, j)});
  for (const [key, c] of cells) {
    const d = Math.hypot(dist(c.i, c.j), Math.max(0, high - 2));
    if (d > REACH + CELL) { if (c.mesh) { group.remove(c.mesh); spare.push(c.mesh); } cells.delete(key); continue; }
    if (c.mesh) { c.mesh.count = Math.round(c.n * share(d)); c.mesh.visible = c.mesh.count > 0; c.mesh.geometry = d < 3 ? near : d < 6 ? mid : far; }
  }
}
