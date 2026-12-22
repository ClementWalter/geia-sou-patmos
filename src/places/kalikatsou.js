// Kalikatsou, the rock at the north end of the beach of Petra, carved by tools/build_kalikatsou.py.
import * as THREE from 'three';
import {addSolid} from '../world.js';
import {buildTufts} from '../plants.js';
import {matter} from '../materials.js';

// Middle of the rock, and distance (m) beyond which its coarse shape is enough.
const MIDDLE = new THREE.Vector3(-14, 6, 2893), FAR = 420;
export const claims = () => false;
export const clear = [[[-24, -2925], [-2, -2925], [20, -2916], [22, -2874], [0, -2862], [-22, -2856], [-52, -2852], [-54, -2872], [-30, -2876], [-24, -2890]]];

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
export const LEDGES = [[-3.2, -2881.4, 4.6, 0.92, 'mastic'], [4.0, -2881.2, 6.2, 0.4, 'thyme'], [-37.6, -2858.0, 6.1, 0.59, 'thyme'], [-18.8, -2866.2, 5.8, 0.91, 'mastic'], [-10.8, -2880.1, 5.4, 0.52, 'thyme'], [4.3, -2884.0, 7.8, 0.5, 'thyme'], [21.7, -2890.8, 5.0, 0.96, 'mastic'], [15.0, -2883.6, 4.6, 0.47, 'thyme'], [12.8, -2910.5, 4.2, 0.44, 'thyme'], [-39.6, -2856.0, 4.7, 1.04, 'mastic'], [-24.0, -2861.6, 8.2, 0.51, 'thyme'], [16.8, -2891.2, 6.8, 0.41, 'thyme'], [-22.0, -2864.0, 6.6, 1.08, 'mastic'], [-40.2, -2861.6, 3.0, 0.67, 'thyme'], [8.4, -2883.2, 7.2, 0.61, 'thyme'], [9.6, -2888.4, 8.0, 1.25, 'mastic'], [16.4, -2888.4, 5.8, 0.4, 'thyme'], [-37.2, -2852.4, 2.6, 0.35, 'thyme'], [8.2, -2885.6, 7.4, 1.25, 'mastic'], [-14.8, -2881.1, 4.2, 0.54, 'thyme'], [-28.0, -2863.3, 6.6, 0.64, 'thyme'], [-48.4, -2870.7, 2.6, 1.08, 'mastic'], [-8.7, -2877.6, 4.6, 0.58, 'thyme'], [-26.4, -2868.0, 5.2, 0.65, 'thyme'], [-36.3, -2863.6, 3.0, 0.94, 'mastic'], [-47.2, -2863.6, 2.7, 0.44, 'thyme'], [-6.4, -2878.8, 6.0, 0.48, 'thyme'], [13.2, -2887.7, 6.2, 1.19, 'mastic'], [17.2, -2894.3, 5.8, 0.53, 'thyme'], [-43.9, -2865.2, 2.6, 0.44, 'thyme']];

export async function build(scene) {
  buildTufts(LEDGES);
  const file = await fetch(new URL('../../assets/models/kalikatsou.bin', import.meta.url)); if (!file.ok) throw Error('kalikatsou.bin ' + file.status);
  const {levels, solids} = unpack(await file.arrayBuffer()), lod = new THREE.LOD(), mat = stone();
  lod.position.copy(MIDDLE); lod.name = 'kalikatsou';
  levels.forEach((g, i) => { g.translate(-MIDDLE.x, -MIDDLE.y, -MIDDLE.z); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.name = 'kalikatsou-' + i; lod.addLevel(m, i * FAR); });
  scene.add(lod);
  for (const {base, top, pts} of solids) addSolid(pts, top, base);
}
