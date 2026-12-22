// Trees where the photo shows them, and the scrub, grass, stones and terrace walls around the walker's feet.
import * as THREE from 'three';
import {world, V, ground, shore, hash, ramp, onRoad, blocked, town, beach, steep, terraced, level, addSolid, rocky} from './world.js';
import {MILLS, pierTop} from './village.js';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
const place = (m, i, x, y, z, a, sx, sy, sz) => { Q.setFromAxisAngle(UP, a); m.setMatrixAt(i, M4.compose(P.set(x, z, -y), Q, S.set(sx, sy, sz))); };

// Tiles, white, tinted per plant: sprigs of narrow leaves, feathery tufts, closed foliage, a palm frond, the skin of a cushion.
const TILES = 5, LEAF = 0, TUFT = 1, CORE = 2, FROND = 3, SKIN = 4;
function leafTexture() {
  const c = document.createElement('canvas'), T = 512; c.width = TILES * T; c.height = T; const g = c.getContext('2d'), grey = v => `rgb(${v | 0},${v | 0},${v | 0})`;
  const leaf = (x, y, a, l, w, v) => { g.fillStyle = grey(v); g.beginPath(); g.ellipse(x, y, l, w, a, 0, 7); g.fill(); };
  const tile = (k, draw) => { g.save(); g.beginPath(); g.rect(k * T, 0, T, T); g.clip(); g.translate(k * T, 0); draw(); g.restore(); };
  tile(LEAF, () => { for (let k = 0; k < 95; k++) { let a = hash(k, 1) * 6.28, r = Math.sqrt(hash(k, 2)) * 165, x = 256 + r * Math.cos(a), y = 256 + r * Math.sin(a), h = a + 2.4 * (hash(k, 3) - .5); const v = 110 + 110 * hash(k, 4); for (let q = 0; q < 9; q++) { x += 8 * Math.cos(h); y += 8 * Math.sin(h); h += .16 * (hash(k, q, 5) - .5); for (const s of [-1, 1]) leaf(x + 9 * Math.cos(h + s * .7), y + 9 * Math.sin(h + s * .7), h + s * .7, 11, 3, v + 50 * (hash(k, q, s + 7) - .3)); } } });
  tile(TUFT, () => { g.lineCap = 'round'; for (let k = 0; k < 210; k++) { const a = hash(k, 5) * 6.28, r = Math.sqrt(hash(k, 6)) * 200, x = 256 + r * Math.cos(a), y = 256 + r * Math.sin(a), h = hash(k, 8) * 6.28, v = 90 + 120 * hash(k, 7); for (let q = 0; q < 15; q++) { const b = h + 1.9 * (hash(k, q, 9) - .5), l = 14 + 22 * hash(k, q, 10); g.strokeStyle = grey(v + 60 * hash(k, q, 11)); g.lineWidth = 2.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * Math.cos(b), y + l * Math.sin(b)); g.stroke(); } } });
  tile(CORE, () => { g.fillStyle = '#5c5c5c'; g.fillRect(0, 0, T, T); for (let k = 0; k < 4600; k++) leaf(hash(k, 11) * T, hash(k, 12) * T, hash(k, 13) * 6.28, 9, 3, 50 + 180 * hash(k, 14) * (.35 + .65 * k / 4600)); });
  tile(FROND, () => { g.strokeStyle = grey(190); g.lineWidth = 7; g.beginPath(); g.moveTo(0, 256); g.lineTo(505, 256); g.stroke(); for (let x = 12; x < 500; x += 7) for (const s of [-1, 1]) { const l = 235 * Math.pow(Math.sin(Math.PI * (.12 + .84 * x / 512)), .6); g.strokeStyle = grey(130 + 110 * hash(x, s, 2)); g.lineWidth = 5; g.beginPath(); g.moveTo(x, 256); g.lineTo(Math.min(511, x + l * .5), 256 + s * l); g.stroke(); } });
  tile(SKIN, () => { g.fillStyle = '#808080'; g.fillRect(0, 0, T, T); g.lineCap = 'round'; for (let k = 0; k < 14000; k++) { const x = hash(k, 21) * T, y = hash(k, 22) * T, a = Math.atan2(y - 256, x - 256) + 1.6 * (hash(k, 23) - .5), l = 2 + 4 * hash(k, 24); g.strokeStyle = grey(75 + 180 * hash(k, 25)); g.lineWidth = 1.9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * Math.cos(a), y + l * Math.sin(a)); g.stroke(); } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.premultiplyAlpha = true; return t;
}
// Both faces of a blade or leaf take the light of its outward side, and some of it goes through.
// Plants dissolve within three metres of the camera, so none hides the walker.
const fade = s => { s.fragmentShader = s.fragmentShader.replace('#include <logdepthbuf_fragment>', '#include <logdepthbuf_fragment>\n#ifdef USE_LOGDEPTHBUF\nif (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) > smoothstep(1.4, 3.2, vFragDepth - 1.0)) discard;\n#endif'); };
const thin = o => { const m = new THREE.MeshLambertMaterial({side: THREE.DoubleSide, vertexColors: true, ...o}); m.onBeforeCompile = s => { fade(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\nvec4 leaf = texture2D(map, vMapUv); leaf.rgb /= pow(max(leaf.a, 0.06), 2.2); diffuseColor *= leaf;\n#endif').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;').replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * ambientLightColor * 0.08 + reflectedLight.indirectDiffuse * 0.3;\n#include <opaque_fragment>'); }; return m; };
const leafMat = thin({map: leafTexture(), alphaTest: .33}), barkMat = new THREE.MeshLambertMaterial({color: 0x85745f}); barkMat.onBeforeCompile = fade;

// Collects blobs, sprays of leaves and limbs into one geometry: leaves in group 0, bark in group 1.
function builder() {
  const p = [], n = [], uv = [], c = [], i = [], bark = [], u = new THREE.Vector3(), w = new THREE.Vector3(), N = new THREE.Vector3(); let s = 0;
  const vert = (x, y, z, a, b, d, U, W, v) => { p.push(x, y, z); n.push(a, b, d); uv.push(U, W); c.push(v, v, v); return p.length / 3 - 1; };
  const b = {
    // Closed ball of foliage at [x, y, up]; `keep` drops the faces below that height.
    blob([X, Y, Z], r, flat, detail, tile, dark, keep = -2, rough = .16) {
      const q = new THREE.IcosahedronGeometry(1, detail).attributes.position;
      for (let k = 0; k < q.count; k += 3) {
        if ((q.getY(k) + q.getY(k + 1) + q.getY(k + 2)) / 3 < keep) continue; const at = [];
        for (let e = 0; e < 3; e++) { u.fromBufferAttribute(q, k + e); const d = r * (1 + rough * Math.sin(u.x * 5 + X * 9 + 1) * Math.sin(u.y * 6 + r * 7) + rough * Math.sin(u.z * 5.5 + X * 5) * Math.sin(u.x * 3)), f = 1 - .38 * Math.max(0, u.y); N.set(u.x, u.y / flat + .15, u.z).normalize(); at.push(vert(X + u.x * d, Z + u.y * d * flat, -Y + u.z * d, N.x, N.y, N.z, (tile + .5 + .47 * u.x * f) / TILES, .5 + .47 * u.z * f, dark * (.45 + .55 * ramp(-.5, .9, u.y)))); }
        i.push(...at);
      }
      return b;
    },
    // `m` tilted squares of leaves over the ball, brighter towards the top and the outside of the crown (centre height `mid`, radius 1).
    sprays([X, Y, Z], r, flat, m, size, tile, mid, droop = 0, from = 1, stand = 0) {
      for (let k = 0; k < m; k++, s++) {
        const t = from - (from + .8) * (k + .5) / m, a = k * 2.4 + hash(s, 1) * 1.3, f = Math.sqrt(Math.max(0, 1 - t * t)), d = .62 + .5 * hash(s, 2), h = size * (.8 + .45 * hash(s, 3)); N.set(Math.cos(a) * f, t, Math.sin(a) * f);
        const x = X + N.x * r * d, y = Z + N.y * r * flat * d, z = -Y + N.z * r * d; u.set(x, (y - mid) * 1.2, z); const out = Math.min(1.2, u.length()); if (out > .01) N.multiplyScalar(.6).addScaledVector(u.normalize(), .8); N.y += .35; N.normalize();
        u.set(hash(s, 4) - .5, (hash(s, 5) - .5) * (1 - droop), hash(s, 6) - .5).cross(N).normalize(); w.copy(N).cross(u).lerp(N, .5 * hash(s, 7)).normalize(); if (droop) { w.y -= droop; w.normalize(); } if (stand) w.lerp(N, stand).normalize();
        const v = (.42 + .62 * ramp(-.8, .9, y - mid)) * (.78 + .44 * hash(s, 8)) * (.6 + .4 * ramp(.3, 1, out)) * (stand ? .72 : 1), at = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([e, g]) => vert(x + (u.x * e + w.x * g) * h, y + (u.y * e + w.y * g) * h, z + (u.z * e + w.z * g) * h, N.x, N.y, N.z, (tile + .5 + e * .49) / TILES, .5 + g * .49, v)); i.push(at[0], at[1], at[2], at[0], at[2], at[3]);
      }
      return b;
    },
    limb([X, Y, Z], [A, B, D], r, q, sides = 5) {
      u.set(A - X, D - Z, Y - B).normalize(); w.set(u.y, -u.x, .3).cross(u).normalize(); const o = new THREE.Vector3().copy(u).cross(w), ring = [];
      for (const [x, y, z, R] of [[X, Z, -Y, r], [A, D, -B, q]]) for (let k = 0; k < sides; k++) { const a = k / sides * 6.283, e = Math.cos(a), f = Math.sin(a), nx = w.x * e + o.x * f, ny = w.y * e + o.y * f, nz = w.z * e + o.z * f; ring.push(vert(x + nx * R, y + ny * R, z + nz * R, nx, ny, nz, 0, 0, 1)); }
      for (let k = 0; k < sides; k++) { const e = (k + 1) % sides; bark.push(ring[k], ring[e], ring[k + sides], ring[e], ring[e + sides], ring[k + sides]); } return b;
    },
    // Arching ribbon of a palm frond.
    frond(a, lift, len, z) {
      const ca = Math.cos(a), sa = Math.sin(a), rows = []; let x = 0, y = z, t = lift;
      for (let k = 0; k <= 4; k++) { const h = .24 * len, v = .62 + .4 * ramp(-.8, 1, lift); rows.push([-1, 1].map(e => vert(ca * x - sa * h * e, y - .1 * h, sa * x + ca * h * e, ca * -.3, 1, sa * -.3, (FROND + .01 + .98 * k / 4) / TILES, .5 + .49 * e, v))); x += Math.cos(t) * len / 4; y += Math.sin(t) * len / 4; t -= .5; }
      for (let k = 0; k < 4; k++) i.push(rows[k][0], rows[k][1], rows[k + 1][0], rows[k][1], rows[k + 1][1], rows[k + 1][0]); return b;
    },
    done() { const g = new THREE.BufferGeometry(); for (const [k, a, m] of [['position', p, 3], ['normal', n, 3], ['uv', uv, 2], ['color', c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, m)); g.setIndex([...i, ...bark]); g.addGroup(0, i.length, 0); if (bark.length) g.addGroup(i.length, bark.length, 1); return g; }
  };
  return b;
}
// Boughs of a crown of radius 1 centred at height `mid`: [x, y, up, radius].
const around = (n, seed, flat, mid, r = .42, low = -.55, wide = 1) => Array.from({length: n}, (_, k) => { const t = 1 - (1 - low) * (k + .5) / n, a = k * 2.4 + seed + .9 * hash(k, seed), f = Math.sqrt(1 - t * t) * (.4 + .42 * hash(k, seed, 1)) * wide; return [f * Math.cos(a), f * Math.sin(a), mid + t * (.5 + .3 * hash(k, seed, 3)) * flat, r * (.68 + .62 * hash(k, seed, 2))]; });
// A tree near (full of leaves, limbs up to its boughs) and the same one farther off.
function tree(boughs, {tile, mid, flat = .8, size = .19, m = 40, droop = 0, trunks = [[0, 0]], fork = .5, thick = .075}) {
  return [false, true].map(far => {
    const b = builder();
    boughs.forEach(([x, y, z, r], k) => { b.blob([x, y, z], r * .72, flat, 0, CORE, .62); b.sprays([x, y, z], r, flat, Math.max(5, Math.round((far ? .17 : 1) * m * (r / .42) ** 2)), size * (far ? 2.1 : 1), tile, mid, droop); if (!far) { const [u, v] = trunks[k % trunks.length]; b.limb([u * 2.4, v * 2.4, z > fork ? fork : z * .6], [x * .9, y * .9, z], thick * .75, thick * .3, 4); } });
    for (const [u, v] of trunks) b.limb([u, v, -.1], [u * 2.4, v * 2.4, fork], thick, thick * .62, far ? 3 : 6); return b.done();
  });
}
const palm = () => [false, true].map(far => { const b = builder(), n = far ? 12 : 26; for (let k = 0; k < n; k++) b.frond(k * 2.4, 1.15 - 1.7 * k / n, .95, 2.5); b.limb([0, 0, -.1], [.05, 0, 2.55], .09, .075, far ? 4 : 8); return b.done(); });
const col = Array.from({length: 9}, (_, k) => [.07 * Math.sin(k * 2.4), .07 * Math.cos(k * 2.4), .45 + k * .37, .33 * Math.sin(Math.PI * (.24 + .7 * k / 9))]), three = [[.05, .02], [-.04, .05], [0, -.06]];
const KINDS = {
  olive: tree(around(12, 1, .8, 1.1, .42, -.55, 1.1), {tile: LEAF, mid: 1.15, trunks: [[.03, 0], [-.03, .02]], fork: .5}),
  carob: tree(around(12, 7, .8, .95, .46, -.8), {tile: LEAF, mid: .95, fork: .35}),
  tamarisk: tree(around(15, 3, .75, 1.1, .38, -.4, 1.4), {tile: TUFT, mid: 1.1, size: .2, trunks: three, fork: .4, thick: .05}),
  pine: tree(around(13, 5, 1.25, 1.35, .4, -.8), {tile: TUFT, mid: 1.35, flat: .6, size: .2, fork: .8, thick: .07}),
  eucalyptus: tree(around(13, 9, 1.75, 2.5, .37, -.8), {tile: LEAF, mid: 2.5, droop: .7, fork: 1.4, thick: .07}),
  cypress: tree(col, {tile: TUFT, mid: 1.9, flat: 1.25, size: .15, m: 34, droop: -.8, fork: .4, thick: .06}),
  fig: tree(around(9, 11, .75, .85, .44, -.6), {tile: LEAF, mid: .85, size: .27, m: 22, trunks: three, fork: .3, thick: .05}),
  palm: palm(),
  mastic: tree(around(6, 13, .7, .28, .48, -.2), {tile: LEAF, mid: .3, size: .2, m: 22, fork: .12, thick: .04}),
};
// Leaves by kind, and the lump seen from far: [colour, width, height, height of the middle].
const LOOK = {olive: [0x9fa678, 1, .78, 1.15], carob: [0x737d50, 1.05, .8, .95], tamarisk: [0x8f9b68, 1.3, .7, 1.1], pine: [0x858f5a, .95, .95, 1.35], eucalyptus: [0x93a070, .85, 1.35, 2.5], cypress: [0x5a6d41, .3, 1.75, 1.9], fig: [0x8a9d5a, 1, .7, .85], palm: [0x93a45c, .7, .4, 2.6], mastic: [0x9a9868, 1, .6, .25]};
const tint = (t, k) => { const [R, G, B] = t.rgb, l = Math.max(.72, Math.min(1.18, .55 + (.3 * R + .59 * G + .11 * B) / 125)) * k, h = hash(t.i, 7); C.set(LOOK[t.kind][0]); return C.setRGB(C.r * l * (.9 + .3 * h), C.g * l, C.b * l * (.95 - .3 * h)); };
// Is a house within some hundred metres? Trees stand there; farther out the dark dots of the photo are scrub.
let farms;
function tame(x, y) {
  if (!farms) { farms = new Set(); for (const b of world.houses) { const i = Math.floor(b.x / 55), j = Math.floor(b.y / 55); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) farms.add((i + u) * 4096 + j + v); } }
  return farms.has(Math.floor(x / 55) * 4096 + Math.floor(y / 55));
}
// Woods: [x, y, radius, pines].
const WOODS = [[-1450, -1230, 480, 0], [-620, 1130, 230, 1]];
function kindOf(x, y, z) {
  const h = hash(Math.round(x * 3), Math.round(y * 3)), s = shore(x, y), wood = WOODS.find(([a, b, r]) => Math.hypot(a - x, b - y) < r), built = town(x, y);
  if (!wood && !tame(x, y)) return h < .015 ? 'carob' : 'mastic';
  if (s < 75 && z < 7) return h < .07 && built > .2 ? 'palm' : h < .85 ? 'tamarisk' : 'olive';
  if (wood?.[3]) return h < .85 ? 'pine' : 'carob';
  if (built > .3) return h < .05 && z < 25 ? 'palm' : h < .15 ? 'cypress' : h < .3 ? 'fig' : h < .4 ? 'eucalyptus' : h < .5 ? 'pine' : 'olive';
  if (z > 105 && wood) return h < .3 ? 'eucalyptus' : h < .44 ? 'pine' : h < .52 ? 'cypress' : h < .7 ? 'carob' : 'olive';
  return h < .04 ? 'cypress' : h < .1 ? 'fig' : h < .16 ? 'pine' : h < .2 ? 'eucalyptus' : h < .45 ? 'carob' : 'olive';
}
// Tamarisks behind the beaches: [x, y, radius].
const SHADE = [[-25, -2927, 2.7], [-10, -2915, 1.6], [-53, -2921, 2.8], [-70, -2935, 3.4], [-82, -2939, 3], [-92, -2939, 3.6], [-101, -2939, 2.6], [-109, -2939, 3.6], [-122, -2935, 3], [-131, -2931, 2.6], [-42, -2962, 3.2], [-1473, -4873, 4], [-1458, -4868, 4], [-1450, -4876, 4.2], [-1443, -4885, 3.6], [-1429, -4876, 4.2], [-1470, -4885, 3], [-1460, -4900, 2.4], [-1482, -4935, 3.6], [-1476, -4953, 4.4], [-1490, -4977, 4.2], [-1489, -4997, 4.2], [-1493, -5011, 3], [-1503, -5027, 4.6], [-1515, -5043, 3.8], [-1448, -5040, 2.6], ...Array.from({length: 13}, (_, k) => [-740 - 4.4 * k, 1012 - 7.2 * k, 3.6 + hash(k, 5)]), ...Array.from({length: 11}, (_, k) => [-706 + 8 * k, 2164 + 5.4 * k - .16 * k * k, 2.8 + hash(k, 6)])];

const ball = (detail, rough) => { const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, c = [], v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const r = 1 + rough * (Math.sin(v.x * 5.1 + 1.7) * Math.sin(v.y * 4.3 + .4) + Math.sin(v.z * 4.7 + 2.2) * Math.sin(v.x * 3.4 + .8)), s = .42 + .58 * ramp(-.8, .7, v.y); p.setXYZ(i, v.x * r, v.y * r, v.z * r); c.push(s, s, s); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
const lumpGeo = ball(0, .1), lumpMat = new THREE.MeshLambertMaterial({vertexColors: true}); lumpGeo.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from(lumpGeo.attributes.position.array), 3)); lumpGeo.normalizeNormals();
// A far crown: light and dark boughs, ragged at its edge.
lumpMat.onBeforeCompile = s => {
  s.vertexShader = 'varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position * 3.4 + instanceMatrix[3].xyz * 0.37;');
  s.fragmentShader = 'varying vec3 vO;\nfloat h3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }\nfloat n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(1.0, 0.0); return mix(mix(mix(h3(i), h3(i + e.xyy), f.x), mix(h3(i + e.yxy), h3(i + e.xxy), f.x), f.y), mix(mix(h3(i + e.yyx), h3(i + e.xyx), f.x), mix(h3(i + e.yxx), h3(i + e.xxx), f.x), f.y), f.z); }\n' + s.fragmentShader.replace('#include <map_fragment>', 'float tuft = n3(vO) * 0.6 + n3(vO * 2.7) * 0.4; if (dot(normalize(vNormal), normalize(vViewPosition)) < 1.7 * (tuft - 0.34)) discard; diffuseColor.rgb *= 0.12 + 1.75 * tuft * tuft + 0.3 * tuft;').replace('#include <opaque_fragment>', 'outgoingLight += reflectedLight.indirectDiffuse * 0.35;\n#include <opaque_fragment>');
};
const boulder = (() => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const r = .86 + .2 * Math.sin(v.x * 3.1 + 1) * Math.sin(v.y * 3.7 + 2) + .16 * Math.sin(v.z * 4.9 + v.x * 3); p.setXYZ(i, Math.max(-.72, Math.min(.8, v.x * r)), Math.min(.66, v.y * r), Math.max(-.7, Math.min(.74, v.z * r))); } g.computeVertexNormals(); return g; })(), rockMat = rocky(new THREE.MeshLambertMaterial({color: 0xffffff}));

// Lumps and boulders of a chunk; the list stays for the leaves, trees first, then scrub.
export async function plantChunk(c, group) {
  const list = await (await fetch(`world/chunks/${c.cx}_${c.cy}.json`)).json(); if (!c.near) return;
  const X0 = c.cx * world.chunk, Y0 = c.cy * world.chunk, taken = new Set(), trees = [], scrub = [];
  for (const [x, y, r, ...rgb] of [...SHADE, ...(world.planted || [])]) if (x >= X0 && x < X0 + world.chunk && y >= Y0 && y < Y0 + world.chunk) { trees.push({x, y, r, rgb: rgb.length ? rgb : [62, 78, 48], z: ground(x, y), kind: 'tamarisk'}); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) taken.add((Math.floor(x / 3.4) + a) * 8192 + Math.floor(y / 3.4) + b); }
  for (const [u, v, r, ...rgb] of list) {
    const x = X0 + u, y = Y0 + v, k = Math.floor(x / 3.4) * 8192 + Math.floor(y / 3.4); if (taken.has(k)) continue; taken.add(k); const z = ground(x, y); if (z < .6 || MILLS.some(([a, b]) => Math.hypot(x - a, y - b) < 22) || blocked(x, y, z, .9) || onRoad(x, y, .2) || Math.hypot(x, y + 2890) < 26) continue;
    const kind = kindOf(x, y, z), g = Math.floor(x / 5) * 8192 + Math.floor(y / 5) + .5; if (kind !== 'mastic') { if (taken.has(g)) continue; taken.add(g); } const h = hash(Math.round(x * 5), Math.round(y * 5)); (kind === 'mastic' ? scrub : trees).push({x, y, r: kind === 'mastic' ? .7 + .22 * r * h : r * (.72 + .3 * h), rgb, z, kind});
  }
  c.trees = [...trees, ...scrub]; c.stand = trees.length;
  const m = new THREE.InstancedMesh(lumpGeo, lumpMat, c.trees.length);
  c.trees.forEach((t, i) => { t.i = i; t.c = c; const a = hash(i, 9) * 6.28, [, w, h, up] = LOOK[t.kind]; place(m, i, t.x, t.y, t.z + t.r * up, a, t.r * w, t.r * h, t.r * w * (.85 + .2 * hash(i, 8))); m.setColorAt(i, tint(t, .62)); });
  m.userData.rest = m.instanceMatrix.array.slice(); m.computeBoundingSphere(); c.lumps = m; group.add(m, crags(c, X0, Y0)); moved = null;
}
// Boulders along the rocky shores and in outcrops on the hills; the large ones stop the walker.
function crags(c, X0, Y0) {
  const out = [], n = Math.floor(world.chunk / 9);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const h = hash(X0 / 9 + i, Y0 / 9 + j, 31), x = X0 + (i + hash(i, j, X0 + 32)) * 9, y = Y0 + (j + hash(i, j, Y0 + 33)) * 9, s = shore(x, y); if (s < -4) continue;
    const coast = s < 9, crop = Math.sin(x * .031 + 2 * Math.sin(y * .017)) * Math.sin(y * .027 + 1.7 * Math.sin(x * .013)); if (h > (coast ? .6 : .55 * ramp(.35, .8, crop) + .02)) continue;
    const g = steep(x, y); if (coast ? beach(x, y)[0] > 3 : g < .16 || tame(x, y)) continue; const z = ground(x, y), q = hash(i, j, X0 + 34), r = (coast ? .7 + 2.3 * q * q : .5 + 2.2 * q * q * q); if (onRoad(x, y, r + 1) || pierTop(x, y) !== null || town(x, y) > .1 || blocked(x, y, z, r + 1)) continue;
    out.push([x, y, z, r, q, coast]);
    if (r > 2.2 && g < .3 && !c.solid) addSolid(Array.from({length: 7}, (_, k) => [x + .75 * r * Math.cos(k * .8976), y + .75 * r * Math.sin(k * .8976)]), z + .7 * r);
  }
  c.solid = true; const m = new THREE.InstancedMesh(boulder, rockMat, out.length);
  out.forEach(([x, y, z, r, q, coast], k) => { place(m, k, x, y, z + .08 * r, q * 40, r * 1.25, r * (.75 + .5 * hash(k, 3)), r); m.setColorAt(k, C.set(coast ? (q < .5 ? 0xe0c59a : 0xcbbfb0) : q < .4 ? 0xdcc3ac : 0xc9bbaa).multiplyScalar(.85 + .35 * hash(k, 4))); });
  m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); c.crags = m; return m;
}
let leaves, moved = null; const RANGE = 170, FULL = 48, MOST = [260, 1300];
export const nearTrees = [];
// Trees within RANGE of the walker stand in leaf, in place of their lumps.
export function dressTrees(scene, chunks, x, y) {
  if (!leaves) { leaves = {}; for (const k in KINDS) leaves[k] = KINDS[k].map((g, far) => { const m = new THREE.InstancedMesh(g, [leafMat, barkMat], MOST[far]); m.setColorAt(0, C.set(1, 1, 1)); m.count = 0; m.frustumCulled = false; m.castShadow = !far; m.receiveShadow = true; scene.add(m); return m; }); }
  if (moved && Math.hypot(x - moved[0], y - moved[1]) < 12) return; moved = [x, y]; nearTrees.length = 0; const s = world.chunk / 2;
  for (const c of chunks.values()) if (c.lumps) {
    const away = Math.hypot(Math.max(0, Math.abs(x - c.x) - s), Math.max(0, Math.abs(y - c.y) - s)); c.lumps.count = away < 350 ? c.trees.length : c.stand; c.crags.visible = away < 160;
    if (c.hidden) { c.lumps.instanceMatrix.array.set(c.lumps.userData.rest); c.lumps.instanceMatrix.needsUpdate = true; c.hidden = false; }
    if (away < RANGE) for (const t of c.trees) { const d = Math.hypot(t.x - x, t.y - y); if (d < RANGE) { t.d = d; nearTrees.push(t); } }
  }
  nearTrees.sort((a, b) => a.d - b.d); const n = {}; for (const k in leaves) n[k] = [0, 0];
  for (const t of nearTrees) {
    const far = t.d < FULL && n[t.kind][0] < MOST[0] ? 0 : 1, m = leaves[t.kind][far], i = n[t.kind][far]; if (i >= MOST[far]) continue; n[t.kind][far]++;
    place(m, i, t.x, t.y, t.z - .08, hash(t.i, 9) * 6.28, t.r * (.85 + .3 * hash(t.i, 6)), t.r * (.82 + .36 * hash(t.i, 8)), t.r); m.setColorAt(i, tint(t, 1));
    t.c.lumps.instanceMatrix.array.fill(0, 16 * t.i, 16 * t.i + 16); t.c.lumps.instanceMatrix.needsUpdate = t.c.hidden = true;
  }
  for (const k in leaves) leaves[k].forEach((m, far) => { m.count = n[k][far]; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; });
}

// Cushions of phrygana: golden spurge, burnet gone rust, bare grey twigs, olive heath.
const TONES = [0xe8cf8c, 0xdfc27a, 0xd6b873, 0xcfb285, 0xcba880, 0xbd9e80, 0xbcb1a0, 0xc6bc82, 0xb0aa74].map(c => new THREE.Color(c));
// Tufts standing in the cracks of a rock: [x, y, z, radius].
export function buildTufts(list) { const m = new THREE.InstancedMesh(cushions()[0], leafMat, list.length); list.forEach(([x, y, z, r], i) => { place(m, i, x, y, z, i * 2, r, r * .9, r); m.setColorAt(i, C.set(i % 3 ? 0x9aa852 : 0xb5a45a)); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); return m; }
let pads; const cushions = () => pads ||= [
  builder().blob([0, 0, 0], .92, .78, 3, SKIN, 1, -.05, .13).sprays([0, 0, 0], .93, .78, 190, .13, TUFT, .1, 0, 1, .75).done(),
  builder().blob([0, 0, 0], 1, .8, 1, SKIN, 1, 0, .13).sprays([0, 0, 0], .95, .8, 22, .3, TUFT, .1, 0, 1, .6).done()];
// One metre of dry-stone wall along x: uneven courses of rough stones.
function wallPiece() {
  const p = [], c = [], b = new THREE.Vector3(); let s = 0;
  for (let r = 0; r < 4; r++) for (let x = -.52; x < .5;) {
    const w = .15 + .17 * hash(s, 1), q = new THREE.IcosahedronGeometry(1, 0).rotateX(6 * hash(s, 4)).rotateZ(6 * hash(s, 5)).attributes.position, v = .6 + .55 * hash(s, 3); if (r < 3 || hash(s, 8) < .5) for (let k = 0; k < q.count; k++) { b.fromBufferAttribute(q, k).clampScalar(-.72, .72); p.push(b.x * w * .76 + x + w / 2, b.y * .14 + .1 + r * .17 + .05 * (hash(s, 6) - .5), b.z * (.24 + .08 * hash(s, 2)) + .1 * (hash(s, 7) - .5)); c.push(v, v * .97, v * .93); } x += w; s++;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
// Phrygana, dry grass and stones on a grid around the feet, and the walls of the old terraces.
let scrub, spread, grass, rocks, walls, at = null; const CELL = 1.45, REACH = 62, EDGE = 2.4;
export function dressGround(scene, x, y) {
  if (!scrub) {
    const blade = [], tone = [];
    for (let k = 0; k < 44; k++) { const a = hash(k, 1) * 6.28, r = .5 * Math.sqrt(hash(k, 2)), X = r * Math.cos(a), Y = r * Math.sin(a), h = .45 + .55 * hash(k, 3), w = .014, b = a + 1.6; blade.push(X - w * Math.cos(b), 0, Y - w * Math.sin(b), X + w * Math.cos(b), 0, Y + w * Math.sin(b), X * 1.7, h, Y * 1.7); tone.push(.45, .45, .4, .45, .45, .4, 1.1, 1.05, .95); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(blade, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(blade.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    scrub = new THREE.InstancedMesh(cushions()[0], leafMat, 1500); spread = new THREE.InstancedMesh(cushions()[1], leafMat, 6000); grass = new THREE.InstancedMesh(g, thin({}), 3000); rocks = new THREE.InstancedMesh(boulder, rockMat, 1800); walls = new THREE.InstancedMesh(wallPiece(), rocky(new THREE.MeshLambertMaterial({color: 0xffffff, vertexColors: true})), 700);
    for (const m of [scrub, spread, grass, rocks, walls]) { m.setColorAt(0, C.set(1, 1, 1)); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; scene.add(m); } scrub.castShadow = rocks.castShadow = walls.castShadow = true;
  }
  if (at && Math.hypot(x - at[0], y - at[1]) < 7) return; at = [x, y];
  const n = [0, 0, 0, 0, 0], ci = Math.round(x / CELL), cj = Math.round(y / CELL), R = Math.ceil(REACH / CELL);
  for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
    const X = (i + hash(i, j, 1)) * CELL, Y = (j + hash(i, j, 2)) * CELL, d = Math.hypot(X - x, Y - y); if (d > REACH) continue;
    // Clumps some ten metres wide, stony ground between; farms keep more grass than scrub.
    const h = hash(i, j, 3), clump = .5 + .25 * Math.sin(X * .21 + 1.7 * Math.sin(Y * .13)) + .25 * Math.sin(Y * .19 + 1.3 * Math.sin(X * .11)); if (h > .72 + .5 * clump) continue;
    const s = shore(X, Y); if (s < 5 || s < 95 && (s < beach(X, Y)[0] * .5 + 3 || Math.hypot(X + 1470, Y + 4965) < 130 && steep(X, Y) < .14) || onRoad(X, Y) || pierTop(X, Y) !== null) continue; const z = ground(X, Y), built = town(X, Y); if (z < 1 || blocked(X, Y, z, .6) || built > .3 + .7 * h) continue;
    const a = hash(i, j, 5) * 6.28, q = hash(i, j, 6), u = hash(i, j, 7), k = hash(i, j, 4) * (tame(X, Y) ? 1.9 : 1) + .25 * built, edge = 1 - ramp(REACH - 12, REACH, d);
    if (k < .58 + .34 * clump) { const r = (.4 + 1.05 * q * (.15 + .85 * clump)) * edge, near = d < 21 && n[0] < 1500, m = near ? scrub : spread, e = near ? 0 : 1; if (n[e] >= m.instanceMatrix.count) continue; place(m, n[e], X, Y, z - .1, a, r, r * (.6 + .55 * u), r * (.75 + .4 * hash(i, j, 9))); m.setColorAt(n[e]++, C.copy(TONES[Math.floor(TONES.length * ((hash(i, j, 8) * .6 + .4 * (.5 + .5 * Math.sin(X * .09 + 2 * Math.sin(Y * .07)))) % 1))]).multiplyScalar(1 + .4 * u)); }
    else if (k > .62 && n[2] < 3000 && d < 45) { const r = (.22 + .3 * q) * edge; place(grass, n[2], X, Y, z - .02, a, r, r * .9, r); grass.setColorAt(n[2]++, C.setHSL(.105 + .03 * q, .5, .48 + .12 * u)); }
    else if (n[3] < 1800) { const r = (.1 + .42 * q * q * q) * edge; place(rocks, n[3], X, Y, z + .02, a, r * 1.4, r, r); rocks.setColorAt(n[3]++, C.setHSL(.07, .14, .5 + .2 * u)); }
  }
  // Marching squares over the terrace level: one piece of wall in each square that a whole level crosses.
  const E = Math.ceil(REACH / EDGE), wi = Math.round(x / EDGE), wj = Math.round(y / EDGE), W = 2 * E + 2, L = lvl ||= new Float32Array(W * W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const X = (wi - E + i) * EDGE, Y = (wj - E + j) * EDGE; L[j * W + i] = level(X, Y, ground(X, Y)); }
  for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) {
    const a = L[j * W + i], b = L[j * W + i + 1], c = L[j * W + W + i], e = L[j * W + W + i + 1], k = Math.floor(Math.max(a, b, c, e)); if (Math.min(a, b, c, e) >= k || n[4] >= 700) continue;
    const X = (wi - E + i) * EDGE, Y = (wj - E + j) * EDGE, cut = []; for (const [p, q, x0, y0, u, v] of [[a, b, 0, 0, 1, 0], [c, e, 0, 1, 1, 0], [a, c, 0, 0, 0, 1], [b, e, 1, 0, 0, 1]]) if (p < k !== q < k) { const t = (k - p) / (q - p); cut.push([X + (x0 + u * t) * EDGE, Y + (y0 + v * t) * EDGE]); } if (cut.length !== 2) continue;
    const [[x0, y0], [x1, y1]] = cut, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, l = Math.hypot(x1 - x0, y1 - y0); if (l < .25 || !walled(mx, my) || hash(wi - E + i, wj - E + j, 41) < .16) continue; const z = ground(mx, my); if (z < 2 || onRoad(mx, my, 1.2) || blocked(mx, my, z, 1) || town(mx, my) > .5) continue;
    place(walls, n[4], mx, my, z - .12, Math.atan2(y1 - y0, x1 - x0) + (hash(i, j, 3) < .5 ? Math.PI : 0), l * 1.06, .8 + .4 * hash(wi - E + i, wj - E + j, 42), 1); walls.setColorAt(n[4]++, C.setHSL(.075, .22, .5 + .14 * hash(i, j, 43)));
  }
  [scrub, spread, grass, rocks, walls].forEach((m, k) => { m.count = n[k]; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; });
}
let lvl;
// Does an old terrace wall still stand here?
export const walled = (x, y) => { if (terraced(x, y) < .12 || shore(x, y) < 18) return false; const g = steep(x, y); return g > .13 && g < .5; };

// Bougainvillea on the walls and geraniums in their pots: [x, y, z, radius, tone].
const PETALS = [0xc2187a, 0xd42a5c, 0xb5179e, 0xd1391f, 0xe0567f]; let bloom;
export function buildFlowers(list) {
  bloom ||= [[0, 0, 0, .8, 1], [.35, .1, -.75, .6, 1.1], [-.4, 0, .35, .5, .9]].reduce((b, [x, y, z, r, f]) => b.blob([x, y, z], r * .8, f, 0, CORE, 1).sprays([x, y, z], r, f, Math.round(38 * r * r), .33, LEAF, 0), builder()).done();
  const m = new THREE.InstancedMesh(bloom, leafMat, 2 * list.length);
  list.forEach(([x, y, z, r, k], i) => { place(m, 2 * i, x, y, z, k * 6.28, r, r, r); m.setColorAt(2 * i, C.set(PETALS[Math.floor(k * 4.99)])); place(m, 2 * i + 1, x, y, z - r * .35, k * 9, r * .96, r * .96, r * .96); m.setColorAt(2 * i + 1, C.set(0x4c6a2c)); });
  m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); return m;
}
