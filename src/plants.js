// Trees where the photo shows them, and the scrub, grass and stones around the walker's feet.
import * as THREE from 'three';
import {world, V, ground, shore, hash, ramp, onRoad, blocked, town} from './world.js';
import {MILLS, ABBEY} from './village.js';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
const place = (m, i, x, y, z, a, sx, sy, sz) => { Q.setFromAxisAngle(UP, a); m.setMatrixAt(i, M4.compose(P.set(x, z, -y), Q, S.set(sx, sy, sz))); };

// Sprays of small leaves (left half) and of needles (right half), white, tinted per tree.
function leafTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  for (let k = 0; k < 150; k++) { const a = hash(k, 1) * 6.28, r = Math.sqrt(hash(k, 2)) * 100, x = 128 + r * Math.cos(a), y = 128 + r * Math.sin(a), v = 150 + 105 * hash(k, 3); g.save(); g.translate(x, y); g.rotate(a + hash(k, 4) * 2 - 1); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(0, 0, 19, 6, 0, 0, 7); g.fill(); g.restore(); }
  for (let k = 0; k < 230; k++) { const a = hash(k, 5) * 6.28, r = hash(k, 6) * 60, v = 140 + 115 * hash(k, 7); g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 4; g.beginPath(); g.moveTo(384 + r * Math.cos(a), 128 + r * Math.sin(a)); g.lineTo(384 + (r + 52) * Math.cos(a + .2), 128 + (r + 52) * Math.sin(a + .2)); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Both faces of a blade or leaf take the light of its outward side, and some of it goes through.
// Plants dissolve within three metres of the camera, so none hides the walker.
const fade = s => { s.fragmentShader = s.fragmentShader.replace('#include <logdepthbuf_fragment>', '#include <logdepthbuf_fragment>\n#ifdef USE_LOGDEPTHBUF\nif (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) > smoothstep(1.4, 3.2, vFragDepth - 1.0)) discard;\n#endif'); };
const thin = o => { const m = new THREE.MeshLambertMaterial({side: THREE.DoubleSide, vertexColors: true, ...o}); m.onBeforeCompile = s => { fade(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;').replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * ambientLightColor * 0.1 + reflectedLight.indirectDiffuse * 0.45;\n#include <opaque_fragment>'); }; return m; };
const leafMat = thin({map: leafTexture(), alphaTest: .35}), barkMat = new THREE.MeshLambertMaterial({color: 0x8a765e}); barkMat.onBeforeCompile = fade;
// Unit tree: crown of radius 1 centred at height `mid`, built from lobes [x, y, z, r, flat].
function treeGeometry(lobes, trunk, needles, sprays) {
  const p = [], n = [], uv = [], c = [], i = [], u = new THREE.Vector3(), w = new THREE.Vector3(), N = new THREE.Vector3(); let s = 0;
  for (const [X, Y, Z, r, flat] of lobes) for (let k = 0, m = Math.round(sprays * r * r); k < m; k++, s++) {
    const t = 1 - 1.8 * (k + .5) / m, a = k * 2.4 + hash(s, 1), f = Math.sqrt(1 - t * t), d = .55 + .5 * hash(s, 2), size = .3 + .14 * hash(s, 3); N.set(Math.cos(a) * f, t, Math.sin(a) * f);
    const cx = X + N.x * r * d, cy = Z + N.y * r * flat * d, cz = -Y + N.z * r * d; N.y += .9; N.normalize(); u.set(hash(s, 4) - .5, hash(s, 5) - .5, hash(s, 6) - .5).cross(N).normalize(); w.copy(N).cross(u).lerp(N, .3 + .4 * hash(s, 7)).normalize();
    const v = (.68 + .45 * ramp(-1, 1, (cy - Z) / r / flat)) * (.8 + .4 * hash(s, 8)) * (.55 + .45 * d), at = p.length / 3, o = needles ? .5 : 0;
    for (const [e, g] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(cx + (u.x * e + w.x * g) * size, cy + (u.y * e + w.y * g) * size, cz + (u.z * e + w.z * g) * size); n.push(N.x, N.y, N.z); uv.push(o + (e + 1) / 4, (g + 1) / 2); c.push(v, v, v); } i.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  const split = i.length, cyl = new THREE.CylinderGeometry(trunk[0] * .55, trunk[0], trunk[1], 7, 1, true); cyl.translate(0, trunk[1] / 2, 0); const at = p.length / 3, q = cyl.attributes;
  p.push(...q.position.array); n.push(...q.normal.array); uv.push(...q.uv.array); for (let k = 0; k < q.position.count; k++) c.push(1, 1, 1); cyl.index.array.forEach(k => i.push(at + k));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(i);
  g.addGroup(0, split, 0); g.addGroup(split, i.length - split, 1); return g;
}
const KINDS = {
  olive: treeGeometry([[0, 0, 1.5, .85, .8], [.5, .3, 1.35, .6, .8], [-.45, -.35, 1.75, .55, .8]], [.08, 1.3], false, 95),
  tamarisk: treeGeometry([[0, 0, 1.9, .9, .95], [.55, -.3, 1.6, .6, 1], [-.5, .35, 1.7, .6, 1]], [.06, 1.6], true, 95),
  pine: treeGeometry([[0, 0, 2.5, .95, .55], [.4, .4, 3, .6, .6], [-.4, -.3, 2, .7, .5]], [.06, 2.6], true, 100),
  cypress: treeGeometry([[0, 0, 1.2, .5, 1.9], [0, 0, 2.6, .42, 2], [0, 0, 3.8, .28, 2.2]], [.05, 1], true, 190),
  juniper: treeGeometry([[0, 0, .6, .9, .7], [.5, .2, .5, .6, .7]], [.1, .4], true, 70),
};
const kindOf = (x, y, r) => { const h = hash(Math.round(x * 3), Math.round(y * 3)); return shore(x, y) < 60 && ground(x, y) < 6 ? 'tamarisk' : r < 1.9 ? 'juniper' : h < .08 ? 'cypress' : h < .3 && r > 2.4 ? 'pine' : 'olive'; };
const lump = (() => {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, c = [], v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const r = .86 + .3 * Math.sin(v.x * 5.1 + 1.7) * Math.sin(v.y * 4.3 + .4) * Math.sin(v.z * 4.7 + 2.2), s = .5 + .5 * ramp(-1, .7, v.y); p.setXYZ(i, v.x * r, v.y * r, v.z * r); c.push(s, s, s); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
})(), lumpMat = new THREE.MeshLambertMaterial({vertexColors: true});
// Photo colour lifted to a leaf seen up close, its green held back.
const tint = ([R, G, B], k) => { const l = .4 * R + .5 * G + .1 * B, m = v => Math.min(1, (v * .55 + l * .45) * k / 255); return C.setRGB(m(R) * .97, m(G), m(B) * .8, THREE.SRGBColorSpace); };

// Lumps of a chunk; the list stays for the leaves.
export async function plantChunk(c, group) {
  const list = await (await fetch(`world/chunks/${c.cx}_${c.cy}.json`)).json(); if (!c.near) return;
  c.trees = list.map(([u, v, r, ...rgb]) => { const x = c.cx * world.chunk + u, y = c.cy * world.chunk + v; return {x, y, r, rgb, z: ground(x, y), kind: kindOf(x, y, r)}; }).filter(t => t.z > .6 && !MILLS.some(([x, y]) => Math.hypot(t.x - x, t.y - y) < 34) && Math.hypot(t.x - ABBEY[0], t.y - ABBEY[1]) > 42 && !blocked(t.x, t.y, t.z, .4) && !onRoad(t.x, t.y, .2));
  const m = new THREE.InstancedMesh(lump, lumpMat, c.trees.length);
  c.trees.forEach((t, i) => { t.i = i; t.c = c; const a = hash(i, 9) * 6.28; place(m, i, t.x, t.y, t.z + t.r * .8, a, t.r, t.r * .85, t.r * .9); m.setColorAt(i, tint(t.rgb, 1.75)); });
  m.userData.rest = m.instanceMatrix.array.slice(); m.computeBoundingSphere(); c.lumps = m; group.add(m); moved = null;
}
let leaves, moved = null; const RANGE = 230, MOST = 1100;
export const nearTrees = [];
// Trees within RANGE of the walker stand in leaf, in place of their lumps.
export function dressTrees(scene, chunks, x, y) {
  if (!leaves) { leaves = {}; for (const k in KINDS) { const m = leaves[k] = new THREE.InstancedMesh(KINDS[k], [leafMat, barkMat], MOST); m.setColorAt(0, C.set(1, 1, 1)); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; scene.add(m); } }
  if (moved && Math.hypot(x - moved[0], y - moved[1]) < 18) return; moved = [x, y]; nearTrees.length = 0;
  for (const c of chunks.values()) if (c.lumps) {
    if (c.hidden) { c.lumps.instanceMatrix.array.set(c.lumps.userData.rest); c.lumps.instanceMatrix.needsUpdate = true; c.hidden = false; }
    if (Math.hypot(c.x - x, c.y - y) < RANGE + 720) for (const t of c.trees) { const d = Math.hypot(t.x - x, t.y - y); if (d < RANGE) { t.d = d; nearTrees.push(t); } }
  }
  nearTrees.sort((a, b) => a.d - b.d); nearTrees.length = Math.min(nearTrees.length, 2600); const n = {};
  for (const k in leaves) n[k] = 0;
  for (const t of nearTrees) {
    const m = leaves[t.kind], i = n[t.kind]; if (i >= MOST) continue; n[t.kind]++;
    place(m, i, t.x, t.y, t.z - .15, hash(t.i, 9) * 6.28, t.r, t.r * (.85 + .3 * hash(t.i, 8)), t.r); m.setColorAt(i, tint(t.rgb, t.kind === 'olive' ? 3 : 2.6));
    t.c.lumps.instanceMatrix.array.fill(0, 16 * t.i, 16 * t.i + 16); t.c.lumps.instanceMatrix.needsUpdate = t.c.hidden = true;
  }
  for (const k in leaves) { leaves[k].count = n[k]; leaves[k].instanceMatrix.needsUpdate = leaves[k].instanceColor.needsUpdate = true; }
}

// Phrygana, dry grass and stones on a 1.6 m grid around the feet.
let scrub, grass, rocks, at = null; const CELL = 1.6, REACH = 62;
export function dressGround(scene, x, y) {
  if (!scrub) {
    const dome = treeGeometry([[0, 0, .25, 1, .75]], [.02, .1], true, 34), blade = [], col = [];
    for (let k = 0; k < 44; k++) { const a = hash(k, 1) * 6.28, r = .5 * Math.sqrt(hash(k, 2)), X = r * Math.cos(a), Y = r * Math.sin(a), h = .45 + .55 * hash(k, 3), w = .014, b = a + 1.6; blade.push(X - w * Math.cos(b), 0, Y - w * Math.sin(b), X + w * Math.cos(b), 0, Y + w * Math.sin(b), X * 1.7, h, Y * 1.7); col.push(.45, .45, .4, .45, .45, .4, 1.1, 1.05, .95); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(blade, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(blade.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    const s = new THREE.DodecahedronGeometry(1, 0), n = 6000;
    scrub = new THREE.InstancedMesh(dome, [leafMat, barkMat], n); grass = new THREE.InstancedMesh(g, thin({}), n); rocks = new THREE.InstancedMesh(s, new THREE.MeshLambertMaterial({color: 0xffffff, flatShading: true}), n);
    for (const m of [scrub, grass, rocks]) { m.setColorAt(0, C.set(1, 1, 1)); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; scene.add(m); } scrub.castShadow = rocks.castShadow = true;
  }
  if (at && Math.hypot(x - at[0], y - at[1]) < 7) return; at = [x, y];
  const n = [0, 0, 0], ci = Math.round(x / CELL), cj = Math.round(y / CELL), R = Math.ceil(REACH / CELL);
  for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
    const X = (i + hash(i, j, 1)) * CELL, Y = (j + hash(i, j, 2)) * CELL, d = Math.hypot(X - x, Y - y); if (d > REACH) continue;
    // Clumps some ten metres wide, bare ground between.
    const h = hash(i, j, 3), clump = .5 + .25 * Math.sin(X * .21 + 1.7 * Math.sin(Y * .13)) + .25 * Math.sin(Y * .19 + 1.3 * Math.sin(X * .11)); if (h > .25 + .6 * clump) continue;
    const s = shore(X, Y); if (s < 9 || onRoad(X, Y)) continue; const z = ground(X, Y); if (z < 1.2 || blocked(X, Y, z, 1) || town(X, Y) > .3 + .7 * h) continue;
    const k = hash(i, j, 4), a = hash(i, j, 5) * 6.28, q = hash(i, j, 6), edge = 1 - ramp(REACH - 14, REACH, d);
    if (k < .34) { const r = (.22 + .42 * q) * edge; place(scrub, n[0], X, Y, z - .05, a, r, r * 1.05, r); scrub.setColorAt(n[0]++, C.setHSL(.13 + .11 * q, .32, .3 + .16 * hash(i, j, 7))); }
    else if (k < .84) { const r = (.2 + .3 * q) * edge; place(grass, n[1], X, Y, z - .02, a, r, r * .9, r); grass.setColorAt(n[1]++, C.setHSL(.115 + .03 * q, .48, .5 + .12 * hash(i, j, 7))); }
    else { const r = (.07 + .3 * q * q * q) * edge; place(rocks, n[2], X, Y, z, a, r * 1.4, r * .8, r); rocks.setColorAt(n[2]++, C.setHSL(.09, .16, .42 + .22 * q)); }
  }
  [scrub, grass, rocks].forEach((m, k) => { m.count = Math.min(6000, n[k]); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; });
}
