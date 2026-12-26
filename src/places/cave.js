// Monastery of the Cave of the Apocalypse: the entrance wall with its mosaic above a bare rock, the domed chapel of Saint Anne
// behind it, white volumes stepping down the slope to the east.
import * as THREE from 'three';
import * as ahead from '../ahead.js';
import {Kit, rect, round} from '../kit.js';
import {buildTufts} from '../plants.js';
import {fieldstone, frame, corners, raise, nearby, cross} from '../blocks.js';
import {ground, onRoad, addSolid, inPoly, ramp, hash} from '../world.js';

// `a` runs along the entrance wall to the north-north-west, `b` into the building.
const L = frame([-1646.9, -1007.9], [-.37, .929], [.929, .37]), TURN = Math.atan2(.929, -.37), SILL = 80.85, HEAD = 85.7;
const BROWN = [.32, .17, .09], GREY = [1.15, 1.25, 1.5], small = {w: .8, h: 1.3, pitch: 2.7, frame: .1, col: BROWN};
export const VOLUMES = [
  // Along the front each lower piece runs 5 cm into its taller neighbour, a finger behind its face, so that no light shows in the joint.
  {a: [-4, 1.55], b: [.4, 7], roof: 84.6, win: small},
  {a: [1.5, 11], b: [0, 7], roof: HEAD - .4, open: {W: [{at: 5.3, z: SILL, w: 1.15, h: 1.95, kind: 'open', frame: .2, stoneCol: GREY}, {at: 9.45, z: 83.95, w: .62, h: .85, kind: 'window', frame: 0, col: BROWN}]}},
  {a: [10.95, 14], b: [.5, 7], roof: 84.7, open: {W: []}},
  {a: [13.95, 16.8], b: [.51, 7], roof: 83.8, open: {W: []}},
  {a: [16.75, 20.8], b: [.52, 7], roof: 82.8, open: {W: [{at: 18.4, z: 81, w: .6, h: .95, kind: 'window', frame: .08, col: BROWN}]}},
  {a: [22, 32], b: [-1, 5.5], roof: 77, win: small},
  // Two tiers behind the entrance, then the three floors that look down on the harbour.
  {a: [-4.5, 8], b: [7, 14], roof: 84.6, win: small}, {a: [8, 19], b: [7, 14], roof: 82.4, win: small},
  {a: [4, 21.5], b: [14, 22.5], roof: 80, open: {E: [77, 72.8, 68.6].flatMap(z => [5.8, 9.2, 12.5, 18.7].map(at => ({at, z, w: .95, h: 1.75, kind: 'window', frame: 0, col: BROWN})))}, win: {...small, pitch: 3.6, storey: 4.2}},
  {a: [-4, 4], b: [14, 20.5], roof: 79, win: small}, {a: [-5, 4], b: [20.5, 26.5], roof: 75.2, win: small}, {a: [-9.5, -5], b: [20, 26.5], roof: 74.6, win: small}, {a: [21.5, 31], b: [11, 18.5], roof: 73.4, win: small, parapet: .7},
  {a: [-21, -12.5], b: [-3, 5], roof: 86.2, win: small},
];
export const claims = b => inPoly(b.x, b.y, corners(L, {a: [-8, 34], b: [-2, 29]}));
// Outer edge of the rock, as `b` at a given `a`: just short of the stepped path, 2.6 m wide, that leaves the door aslant.
const rim = a => -9.5 - Math.min(7, Math.max(0, .7 * a - 2.6));
const BARE = [L(-7, -9.5), L(-7, .3), L(13.5, .3), L(13.5, -16.3), L(3.7, -9.5)].reverse();
// Ground between the stepped path and the road, as (a, b): worn rock like the rest.
const WEDGE = [[-.2, -11.6], [3, -13], [12.6, -19.6], [6.2, -20.8], [3.4, -17.4]];
export const clear = [BARE, WEDGE.map(p => L(...p)), corners(L, {a: [-6, 34], b: [-1.5, 28]}), corners(L, {a: [-22, -11], b: [-4, 6]})];

// Depth (m) of the joints that run across the rock, at (a, b).
export function joints(a, b) {
  const cut = d => .16 * Math.max(0, 1 - Math.abs(d) / .13); return cut(b + 3.2 + .6 * Math.sin(a * .9) + .2 * Math.sin(a * 3.7)) + cut(a - 6.4 - .5 * Math.sin(b * 1.1) - .15 * Math.sin(b * 4.1))
    + .8 * cut(b + 6.6 + .5 * Math.sin(a * 1.2 + 2) + .15 * Math.sin(a * 4.3)) + .7 * cut(a - 10.6 - .7 * Math.sin(b * .8) - .2 * Math.sin(b * 3.3)) + .6 * cut(a - 2.2 - .4 * Math.sin(b * 1.4 + 1));
}
// Colour of the rock: warm buff with ochre and grey patches, dark in the joints and pits.
export function tint(a, b) {
  const f = (u, v, k) => .5 + .5 * Math.sin(a * u + 1.7 * Math.sin(b * v + k)) * Math.sin(b * u * 1.2 + 1.3 * Math.sin(a * v - k)), warm = f(.9, .7, 1), grey = f(.6, 1.1, 4), fine = f(5.3, 3.1, 2), l = (.74 + .16 * f(1.9, 1.4, 3) + .14 * fine) * (1 - .8 * Math.min(1, joints(a, b) / .1));
  return [l * (1.2 + .12 * warm - .1 * grey), l * (1 + .01 * warm), l * (.76 - .13 * warm + .15 * grey)];
}

// The rock before the door: level at the threshold, humped to the north, falling away behind; null outside it.
export function top(x, y) {
  const u = x + 1646.9, v = y + 1007.9, a = -.37 * u + .929 * v, b = .929 * u + .37 * v; const low = rim(a); if (a < -7 || a > 14.2 || b < low || b > .3) return null;
  const g = ground(x, y), end = a + 3.8, far = end > 12 ? 1 : 0, wave = far && 2.6 * (drift(b / 2.3, a / 3, 0, 89) - .5) + 1.1 * (drift(b / .8, a / .9, 0, 90) - .5), other = far && 2.4 * (drift(b / 1.6, a / 2, 3, 91) - .5), fall = Math.min(ramp(18, 17.1, end), .5 * ramp(16.6, 14.6, end + wave) + .3 * ramp(17.1, 16.3, end + other) + .2 * ramp(18, 16.2, end - .5 * wave)), edge = ramp(-7, -3, a) * fall * ramp(low, low + 3 - 1.6 * ramp(2.5, 5, a), b), clear = Math.max(ramp(-.3, -1.6, b), ramp(11, 13, a));
  // Broad humps with rounded shoulders, a ledge, weathered pits, and joints running across the rock.
  const w = a + .7 * Math.sin(b * .9) + .3 * Math.sin(b * 2.3), hump = .3 * (.55 * ramp(2.6, 8, w) + .45 * ramp(6.6, 9, w)) * ramp(13.6, 11.4, w) * ramp(-9, -6.6, b) * ramp(-.6, -2.6, b), ledge = .32 * ramp(-4.1, -4.5, b + .5 * Math.sin(a * .8)) * ramp(7.5, 6, a), pit = Math.abs(Math.sin(a * 1.7 + 1.1 * Math.sin(b * 1.9))) * Math.abs(Math.sin(b * 2.1 + .8 * Math.sin(a * 2.3)));
  const cracks = joints(a, b), z = SILL - .1 + hump - ledge - 1.4 * ramp(10.8, 13.6, a) + clear * (.07 * (pit - .4) + .035 * Math.sin(a * 5.1 + b * 3.3) * Math.sin(b * 6.1 - a * 2.2) + .03 * (Math.abs(Math.sin(a * 2.9 + 1.9 * Math.sin(b * 2.3))) - .6) + .035 * (Math.abs(Math.sin(b * 7.3 + 2.1 * Math.sin(a * 4.7))) - .6) - cracks);
  // Where the slope rises above that level the rock is a worn skin over it.
  const skin = .05 + .13 * pit * ramp(-6.5, -9, b) - .3 * cracks; return g + edge * Math.max(.02, skin, z - g) - .25 * (1 - ramp(0, .12, edge));
}
function rock(kit) {
  const A = 240, B = 120, p = [], n = [], i = [], c = [], at = (k, j) => { const a = -7 + 21.2 * k / A, low = rim(a); return [a, low + (.3 - low) * j / B]; }, P = (k, j) => { const [x, y] = L(...at(k, j)); return [x, y, top(x, y) ?? ground(x, y) - .25]; };
  for (let j = 0; j <= B; j++) for (let k = 0; k <= A; k++) { const [x, y, z] = P(k, j), e = .07, h = (u, v) => top(x + u, y + v) ?? z, m = new THREE.Vector3(h(-e, 0) - h(e, 0), 2 * e, h(0, e) - h(0, -e)).normalize(); p.push(x, z, -y); n.push(m.x, m.y, m.z); c.push(...tint(...at(k, j))); if (k < A && j < B) { const q = j * (A + 1) + k; i.push(q, q + A + 1, q + 1, q + 1, q + A + 1, q + A + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(i); const S = kit.sheet('boulder'), from = S.c.length; kit.geo('boulder', g); c.forEach((v, k) => { S.c[from + k] = v; });
}

// Low skin of rock over the wedge, sunk where a road runs or its outline ends.
function apron(kit) {
  const D = .16, A = 82, B = 60, from = kit.sheet('boulder').c.length, p = [], i = [], c = [];
  const rise = (a, b) => { const [x, y] = L(a, b), t = drift(a / 1.3, b / 1.3, 0, 86), pads = [.02, .16, .34, .6].filter(d => !onRoad(x, y, d)).length / 4, rim = inPoly(a, b, WEDGE) ? 1 : 0; return ground(x, y) + (rim * pads ? .03 + .16 * t * pads : -.2); };
  for (let j = 0; j <= B; j++) for (let k = 0; k <= A; k++) { const a = -.3 + k * D, b = -21 + j * D, [x, y] = L(a, b); p.push(x, rise(a, b), -y); c.push(...tint(a, b)); if (k < A && j < B) { const q = j * (A + 1) + k; i.push(q, q + A + 1, q + 1, q + 1, q + A + 1, q + A + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals(); kit.geo('boulder', g); const S = kit.sheet('boulder'); c.forEach((v, k) => { S.c[from + k] = v; });
}
// Broken stones at the foot of the falling end.
function rubble(kit) {
  for (let k = 0; k < 46; k++) { const a = 13.1 + 1.9 * hash(k, 1, 87), b = -15.5 + 13 * hash(k, 2, 87), [x, y] = L(a, b), r = .09 + .34 * hash(k, 3, 87) ** 2, t = .75 + .4 * hash(k, 4, 87); if (onRoad(x, y, r + .1)) continue; kit.geo('boulder', fieldstone(r, k), [t * 1.1, t, t * .88], x, y, ground(x, y) + r * .2, {ry: 6 * hash(k, 5, 87), s: [1.25, .8, 1]}); }
}

// Mosaic over the door: Saint John standing before the dark of the cave, Prochoros seated at his desk, on gold, in small tesserae.
export function mosaic() {
  const W = 512, H = 342, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), shape = (col, ...P) => { g.fillStyle = col; g.beginPath(); P.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill(); }, disc = (col, x, y, r, q = r) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, r, q, 0, 0, 7); g.fill(); };
  g.fillStyle = '#cf9a3c'; g.fillRect(0, 0, W, H);
  // Rocks in two lights, the mouth of the cave between them.
  shape('#7b6f8e', [0, 342], [0, 215], [50, 150], [80, 175], [130, 80], [180, 130], [215, 105], [262, 190], [270, 342]); shape('#b7a6b4', [130, 80], [180, 130], [150, 215], [105, 160]); shape('#d8c3bd', [215, 105], [262, 190], [222, 180]); shape('#86758c', [290, 342], [330, 190], [375, 130], [420, 172], [455, 140], [512, 215], [512, 342]); shape('#c2adb0', [375, 130], [420, 172], [400, 260], [350, 190]); shape('#3c2c33', [45, 342], [55, 232], [100, 192], [145, 232], [152, 342]); shape('#8a6a3c', [0, 342], [0, 306], [512, 292], [512, 342]);
  // Prochoros on his stool, writing at the desk.
  disc('#f0d27e', 148, 164, 34); disc('#4a2c1c', 144, 163, 21); disc('#c58c62', 153, 170, 14, 16); shape('#a63f2c', [100, 306], [104, 214], [130, 186], [165, 192], [192, 244], [240, 262], [236, 306]); shape('#6f2a22', [118, 306], [132, 214], [150, 306]); shape('#d8a15c', [158, 212], [226, 236], [220, 250], [150, 232]); shape('#f1e8cf', [202, 236], [252, 222], [262, 244], [212, 258]); shape('#5c3b1f', [222, 258], [282, 246], [286, 306], [234, 306]); shape('#3f2a18', [92, 290], [180, 290], [180, 306], [92, 306]);
  // John, tall, turned back towards the light, a hand held out over the writer.
  disc('#f0d27e', 352, 82, 40); disc('#d9d2c4', 354, 80, 23); disc('#c58c62', 350, 88, 15, 18); shape('#e4ddcb', [336, 100], [366, 100], [352, 134]); shape('#27507e', [322, 304], [320, 136], [338, 108], [372, 108], [390, 140], [400, 304]); shape('#c4793f', [352, 112], [386, 130], [404, 304], [366, 304], [340, 186]); shape('#e0a35a', [362, 140], [378, 154], [388, 300], [374, 300]); shape('#27507e', [328, 130], [268, 176], [276, 192], [338, 164]); disc('#c58c62', 266, 188, 10);
  // Rays from the upper corner.
  g.strokeStyle = '#fff0c0'; g.lineWidth = 7; for (const [x, y] of [[424, 96], [452, 126], [470, 70]]) { g.beginPath(); g.moveTo(512, 10); g.lineTo(x, y); g.stroke(); }
  // Band of dark red with gold squares along the foot.
  g.fillStyle = '#6e2a22'; g.fillRect(0, 314, W, 28); g.fillStyle = '#e3b85a'; for (let x = 8; x < W; x += 34) g.fillRect(x, 322, 14, 12);
  // Tesserae: small squares of uneven tone, each row set half a piece aside.
  const d = g.getImageData(0, 0, W, H), D = d.data; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = 4 * (y * W + x), u = x + 3 * (y / 6 & 1), t = (hash(u / 6 | 0, y / 6 | 0, 5) - .5) * 44 - (u % 6 === 0 || y % 6 === 0 ? 30 : 0); for (let e = 0; e < 3; e++) D[k + e] += t; } g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// Half width and height of the lunette.
export const LUNETTE = [.88, 1.16];
ahead.plan('mosaic', mosaic);

// Height of the hand-laid crest above the wall, along `t` metres.
export const crest = t => .07 + .035 * Math.sin(t * 1.1) + .025 * Math.sin(t * 2.7 + 1) + .02 * Math.sin(t * 6.1 + 2);
// One uneven band of lime closing the top of a wall from a0 to a1, its outer face flush with the wall.
function coping(kit, b, a0, a1, z) {
  const n = Math.ceil((a1 - a0) / .22), P = k => { const t = a0 + (a1 - a0) * k / n, h = crest(t); return [[...L(t, b), z - .02], [...L(t, b), z + h * .7], [...L(t, b + .09), z + h], [...L(t, b + .3), z + h * .8], [...L(t, b + .3), z - .02]]; };
  for (let k = 0; k < n; k++) { const p = P(k), q = P(k + 1); for (let e = 0; e < 4; e++) kit.poly('limewash', [q[e], p[e], p[e + 1], q[e + 1]]); }
  kit.poly('limewash', P(0)); kit.poly('limewash', P(n).reverse());
}
// Smooth noise, 0 to 1, of a place on a grid of whole steps.
function drift(x, y, z, k) {
  const i = Math.floor(x), j = Math.floor(y), l = Math.floor(z), a = x - i, b = y - j, c = z - l, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), w = c * c * (3 - 2 * c);
  const p = hash(i + 57 * l, j, k), q = hash(i + 57 * l, j + 1, k), r = hash(i + 57 * (l + 1), j, k), s = hash(i + 57 * (l + 1), j + 1, k), lo = p + (hash(i + 1 + 57 * l, j, k) - p) * u, hi = q + (hash(i + 1 + 57 * l, j + 1, k) - q) * u, Lo = r + (hash(i + 1 + 57 * (l + 1), j, k) - r) * u, Hi = s + (hash(i + 1 + 57 * (l + 1), j + 1, k) - s) * u;
  const near = lo + (hi - lo) * v, far = Lo + (Hi - Lo) * v; return near + (far - near) * w;
}
// Coats of lime of many years at [x, y, z]: fresh patches, thin grey ones, warm damp near the ground.
export function lime([x, y, z]) {
  const t = .6 * drift(x / 3.1, y / 3.1, z / 2.3, 83) + .4 * drift(x / 1.1, y / 1.1, z / 1.3, 84), v = .74 + .3 * ramp(.2, .66, t), damp = ramp(1.9, .1, z - ground(x, y)) * (.4 + .6 * drift(x / 1.7, y / 1.7, z / 2, 85));
  // Full white at most: beyond it the sun would burn the relief away.
  return [[1.04, .16], [1.01, .2], [.95, .27]].map(([tone, lost]) => Math.min(1, tone * v * (1 - lost * damp)));
}
// Rain stains under the crest: [a, width, length], clear of the openings, the lantern and the plaque.
export const STAINS = [[1.8, .4, 1.5], [2.35, .16, 2.3], [3.3, .5, .8], [4.0, .2, 1.3], [6.9, .22, .7], [7.9, .5, 1.1], [8.6, .18, 1.9], [10.05, .3, 1.7], [10.6, .4, 1], [11.6, .5, 1.3], [12.5, .25, 1.9], [13.3, .45, 1], [14.7, .4, 1.2], [15.9, .3, 1.6], [17.3, .4, .9], [19.7, .4, 1.2]];
function stains() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'), d = g.createImageData(64, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const u = x / 63, v = y / 127, run = .45 + .55 * hash(x >> 2, 0, 81) * (.7 + .3 * hash(x, 1, 81)), k = 4 * (y * 64 + x); d.data.set([92, 84, 70, 255 * .85 * run * Math.sin(Math.PI * u) * ramp(run * 1.15, 0, v)], k); } g.putImageData(d, 0, 0);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const p = [], n = [], uv = [], i = [];
  for (const [a, w, l] of STAINS) { const v = VOLUMES.find(o => o.b[0] < 1 && o.b[0] >= 0 && a >= o.a[0] && a < o.a[1]), z = v.roof + (v.parapet ?? .4), q = p.length / 3; for (const [s, h] of [[-1, 0], [1, 0], [1, l], [-1, l]]) { const [x, y] = L(a + s * w / 2, v.b[0] - .02); p.push(x, z - h, -y); n.push(-.929, 0, .37); uv.push((s + 1) / 2, 1 - h / l); } i.push(q, q + 1, q + 2, q, q + 2, q + 3); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(i);
  const m = new THREE.Mesh(G, new THREE.MeshStandardMaterial({map, transparent: true, depthWrite: false, roughness: 1, side: THREE.DoubleSide})); m.name = 'stains'; m.receiveShadow = true; return m;
}

// Red clumps down the north flank of the rock, where it falls towards the harbour: [a, b, radius].
// A wide loose shrub of big leaves along the foot of the wall by the dome, its top uneven: [a, b, radius, height].
const SHRUB = [[14.9, -.7, 1.55, 2.05], [12.9, -.6, 1.65, 2.15], [11.4, -.6, 1.1, 1.55]];
const CLUMPS = [[12.4, -3.2, .75], [12.6, -5, .8], [12.9, -6.8, .8], [13.1, -9, .7]];
export function build(scene) {
  buildTufts(CLUMPS.map(([a, b, r]) => { const [x, y] = L(a, b); return [x, y, top(x, y) ?? ground(x, y), r, 'bougainvillea', [.85, .7, .2]]; }));
  buildTufts(SHRUB.map(([a, b, r, high]) => [...L(a, b), SILL - 1.3, r, 'fig', [.8, .9, .7], high]));
  const kit = new Kit(), near = new Kit(), group = new THREE.Group(); group.name = 'cave';
  raise(kit, near, L, VOLUMES, {wall: 'limewash', col: lime, stone: 'trachyte'}); for (const v of VOLUMES) addSolid(v.pts, v.roof + (v.parapet ?? .4)); rock(kit); apron(kit); rubble(kit); group.add(stains());
  for (const v of VOLUMES.slice(0, 5)) coping(kit, v.b[0], ...v.a, v.roof + (v.parapet ?? .4));
  const wall = (a, o, z) => [...L(a, -o), z], slab = (K, name, a, w, z, h, o, t, col) => K.box(name, ...L(a, -(o + t / 2)), z, w, t, h, TURN, col);
  // Passage behind the door: whitewashed, flagged, its dark leaf standing open.
  { const [l, r, f, c] = [5.3 + .575, 5.3 - .575, SILL, SILL + 2.3], P = (a, b, z) => [...L(a, b), z], W = [.85, .84, .8]; const inside = (name, col, ...pts) => { kit.poly(name, pts, col); kit.poly(name, [...pts].reverse(), col); };
    inside('limewash', W, P(l, .24, f), P(l, 5, f), P(l, 5, c), P(l, .24, c)); inside('limewash', W, P(r, .24, f), P(r, 5, f), P(r, 5, c), P(r, .24, c)); inside('paving', [1, 1, 1], P(l, -.05, f), P(r, -.05, f), P(r, 5, f), P(l, 5, f)); inside('limewash', W, P(l, .2, c), P(l, 5, c), P(r, 5, c), P(r, .2, c)); inside('wood', [.9, .8, .7], P(l, 5, f), P(r, 5, f), P(r, 5, c), P(l, 5, c));
    kit.box('wood', ...L(l - .06, .8), f, .06, 1, 1.9, TURN, [.8, .5, .35]); }
  // Lunette, its frame, the steps, the marble plaque, the notice and the lantern.
  const [R, Q] = LUNETTE, foot = SILL + 1.95 + .24, disc = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape().absellipse(0, 0, R, Q, 0, Math.PI), 24), new THREE.MeshStandardMaterial({map: ahead.take('mosaic', mosaic), roughness: .45})), uv = disc.geometry.attributes.uv, q = disc.geometry.attributes.position;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (q.getX(k) + R) / 2 / R, q.getY(k) / Q); { const [x, y] = L(5.3, -.03); disc.position.set(x, foot, -y); disc.rotation.y = Math.atan2(-.929, .37); } disc.receiveShadow = true; group.add(disc);
  for (let k = 0; k < 16; k++) { const t0 = k * Math.PI / 16, t1 = t0 + Math.PI / 16, P = (t, r, o) => wall(5.3 - (R + r) * Math.cos(t), o, foot + (Q + r) * Math.sin(t)); kit.poly('concrete', [P(t0, 0, .05), P(t0, .07, .05), P(t1, .07, .05), P(t1, 0, .05)], [.5, .36, .26]); kit.poly('concrete', [P(t0, .07, .05), P(t0, .07, 0), P(t1, .07, 0), P(t1, .07, .05)], [.5, .36, .26]); }
  slab(kit, 'concrete', 5.3, 1.7, SILL - .3, .27, 0, .5, [.5, .5, .52]); slab(kit, 'concrete', 8.6, 3.4, SILL - .5, .42, 0, .3, [.42, .42, .44]); slab(kit, 'sandstone', 5.3, 2.1, foot - .06, .07, 0, .1, [.6, .58, .55]);
  slab(kit, 'boulder', 7.9, .82, SILL + .1, 1.45, 0, .06, [1.7, 1.45, 1.15]); slab(near, 'metal', 7.9, .56, SILL + 1, .38, .06, .015, [.75, .52, .16]); slab(near, 'wood', 6.85, .34, SILL + 1.2, .42, 0, .03, [.5, .4, .3]); slab(near, 'plaster', 6.85, .27, SILL + 1.235, .35, .03, .008, [.9, .9, .85]);
  { const [x, y] = L(6.5, -.22), z = SILL + 2.75; near.box('metal', ...L(6.5, -.1), z + .3, .03, .22, .03, TURN, [.05, .05, .05]); near.drum('metal', x, y, z + .22, .13, .02, .1, [.05, .05, .05], 6); near.drum('glass', x, y, z, .06, .1, .22, [1, 1, 1], 6); near.drum('metal', x, y, z - .03, .03, .07, .03, [.05, .05, .05], 6); }
  cross(kit, ...L(5.3, .2), HEAD + .12, TURN, .78);
  // Dome of Saint Anne on its low drum; a smaller vault further down.
  { const [x, y] = L(16, 3.2); kit.prism('limewash', round(x, y, 1.75, 28), 83, 85.32); kit.prism('limewash', round(x, y, 1.9, 28), 85.3, 85.47, [1, 1, 1], {bottom: true}); kit.dome('limewash', x, y, 85.45, 1.72, [1, 1, 1], .52, 28); cross(kit, x, y, 86.38, TURN, .5); }
  for (const [a, b, z, r] of [[0, 17.5, 79, 1.7], [0, 23.5, 75.2, 1.9]]) { const [x, y] = L(a, b); kit.prism('limewash', round(x, y, r + .08, 8), z - .2, z + 1.1); kit.dome('limewash', x, y, z + 1.1, r, [1, 1, 1], .6, 24); }
  for (const [a, b, z] of [[3, 5.6, 85.3], [-1, 9, 84.6], [7, 16, 80], [20, 16, 80]]) { const [x, y] = L(a, b); kit.prism('limewash', rect(x, y, .6, .6, TURN), z, z + 1.3); kit.prism('concrete', rect(x, y, .75, .75, TURN), z + 1.3, z + 1.38, [.8, .78, .74], {bottom: true}); }
  kit.meshes(group); group.add(nearby(near, [...L(8, 8), 82], 110)); scene.add(group); return group;
}
