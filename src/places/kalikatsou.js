// Kalikatsou, the rock at the north end of the beach of Petra, carved by tools/build_kalikatsou.py.
import * as THREE from 'three';
import {addSolid} from '../world.js';
import {buildTufts} from '../plants.js';
import {matter} from '../materials.js';

// Middle of the rock, and distance (m) beyond which its coarse shape is enough.
const MIDDLE = new THREE.Vector3(-14, 6, 2893), FAR = 420;
export const claims = () => false;
export const clear = [[[-27, -2913], [-2, -2925], [20, -2923], [37, -2921], [37, -2907], [24, -2900], [22, -2874], [0, -2862], [-22, -2856], [-52, -2852], [-54, -2872], [-38, -2876], [-35, -2890], [-27, -2895]]];

// Mottled stone; the colours of the rock are relative to this bright one, since the photo of the stone is dark.
function stone() { const base = matter('boulder', {world: true, vertexColors: true, scale: 5}), m = base.clone(); m.onBeforeCompile = base.onBeforeCompile; m.customProgramCacheKey = base.customProgramCacheKey; m.onBeforeRender = base.onBeforeRender; m.color.setRGB(2, 1.95, 1.85); return m; }
// Levels of detail and outlines from the bytes of the carved rock.
export function unpack(buffer) {
  const size = new Uint32Array(buffer, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size))), {low, high} = head;
  let at = 4 + size;
  const take = (Kind, n) => { const a = new Kind(buffer, at, n); at += Math.ceil(a.byteLength / 4) * 4; return a; };
  const levels = head.levels.map(([points, faces]) => {
    const q = take(Uint16Array, 3 * points), n = take(Int8Array, 4 * points), c = take(Uint8Array, 4 * points), index = take(Uint32Array, 3 * faces), pos = new Float32Array(3 * points), nor = new Int8Array(4 * points);
    const k = low.map((v, i) => (high[i] - v) / 65535);
    for (let i = 0; i < points; i++) { pos[3 * i] = low[0] + q[3 * i] * k[0]; pos[3 * i + 1] = low[2] + q[3 * i + 2] * k[2]; pos[3 * i + 2] = -(low[1] + q[3 * i + 1] * k[1]); nor[4 * i] = n[4 * i]; nor[4 * i + 1] = n[4 * i + 2]; nor[4 * i + 2] = -n[4 * i + 1]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); g.setIndex(new THREE.BufferAttribute(index, 1)); return g;
  });
  return {levels, solids: head.solids.map(([base, top, p]) => ({base, top, pts: Array.from({length: p.length / 2}, (_, i) => [p[2 * i], p[2 * i + 1]])}))};
}

// Shrubs rooted in the ledges of the body, under the head: [x, y, z, radius, kind].
export const LEDGES = [[-4.8, -2881.6, 5.8, 0.92, 'mastic'], [2.4, -2882.8, 6.9, 0.4, 'thyme'], [-37.6, -2856.8, 6.3, 0.59, 'thyme'], [-20.0, -2865.2, 6.7, 0.91, 'mastic'], [-12.0, -2880.8, 6.1, 0.52, 'thyme'], [4.4, -2886.4, 8.8, 0.5, 'thyme'], [19.6, -2891.2, 5.8, 0.96, 'mastic'], [14.4, -2885.2, 6.5, 0.47, 'thyme'], [12.0, -2908.8, 5.3, 0.44, 'thyme'], [-38.4, -2856.4, 6.0, 1.04, 'mastic'], [-24.4, -2861.6, 8.2, 0.51, 'thyme'], [15.2, -2890.8, 7.4, 0.41, 'thyme'], [-22.0, -2864.0, 7.1, 1.08, 'mastic'], [-38.4, -2860.4, 5.3, 0.67, 'thyme'], [7.6, -2884.8, 7.4, 0.61, 'thyme'], [9.2, -2888.0, 9.9, 1.25, 'mastic'], [15.6, -2890.4, 7.4, 0.4, 'thyme'], [-38.4, -2854.1, 3.8, 0.35, 'thyme'], [8.0, -2887.5, 9.0, 1.25, 'mastic'], [-12.4, -2881.2, 5.7, 0.54, 'thyme'], [-28.4, -2862.4, 6.8, 0.64, 'thyme'], [-46.8, -2870.0, 3.2, 1.08, 'mastic'], [-8.4, -2879.2, 5.9, 0.58, 'thyme'], [-26.4, -2868.8, 6.6, 0.65, 'thyme'], [-36.8, -2861.6, 4.7, 0.94, 'mastic'], [-45.6, -2864.0, 3.6, 0.44, 'thyme'], [-6.8, -2881.0, 6.6, 0.48, 'thyme'], [12.8, -2887.6, 7.2, 1.19, 'mastic'], [16.0, -2892.8, 6.8, 0.53, 'thyme'], [-45.6, -2864.0, 3.6, 0.44, 'thyme']];

export async function build(scene) {
  buildTufts(LEDGES);
  const file = await fetch(new URL('../../assets/models/kalikatsou.bin', import.meta.url)); if (!file.ok) throw Error('kalikatsou.bin ' + file.status);
  const {levels, solids} = unpack(await file.arrayBuffer()), lod = new THREE.LOD(), mat = stone();
  lod.position.copy(MIDDLE); lod.name = 'kalikatsou';
  levels.forEach((g, i) => { g.translate(-MIDDLE.x, -MIDDLE.y, -MIDDLE.z); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.name = 'kalikatsou-' + i; lod.addLevel(m, i * FAR); });
  scene.add(lod);
  for (const {base, top, pts} of solids) addSolid(pts, top, base);
}
