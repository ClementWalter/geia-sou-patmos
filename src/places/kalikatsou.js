// Kalikatsou, the rock at the north end of the beach of Petra, carved by tools/build_kalikatsou.py.
import * as THREE from 'three';
import {world, addSolid} from '../world.js';
import {buildTufts} from '../plants.js';
import {matter} from '../materials.js';
import {get} from '../get.js';
import {enter} from '../stage.js';
import {weathered} from '../grikos/petra_stone.js';

// Middle of the rock, and distance (m) beyond which its coarse shape is enough.
const MIDDLE = new THREE.Vector3(-14, 6, 2893), FAR = 420;
export const claims = () => false;
export const clear = [[[-32, -2906], [-24, -2914], [-2, -2925], [20, -2923], [48, -2923], [48, -2907], [24, -2900], [22, -2874], [0, -2862], [-22, -2856], [-52, -2852], [-54, -2872], [-38, -2876], [-37, -2890]]];

// Mottled stone; the colours of the rock are relative to this bright one, since the photo of the stone is dark.
function stone() { const base = matter('boulder', {world: true, vertexColors: true, scale: 5}), m = base.clone(); m.onBeforeCompile = base.onBeforeCompile; m.customProgramCacheKey = base.customProgramCacheKey; m.onBeforeRender = base.onBeforeRender; m.color.setRGB(2, 1.95, 1.85); return weathered(m, 1.4, .5, .22); }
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
export const LEDGES = [[-7.6, -2882.0, 6.5, 0.92, 'mastic'], [1.2, -2884.3, 7.1, 0.4, 'thyme'], [-36.8, -2857.6, 5.5, 0.59, 'thyme'], [-20.4, -2863.6, 7.1, 0.91, 'mastic'], [-11.2, -2880.8, 5.9, 0.52, 'thyme'], [3.6, -2887.6, 11.6, 0.5, 'thyme'], [17.6, -2891.6, 6.5, 0.96, 'mastic'], [12.8, -2888.0, 7.1, 0.47, 'thyme'], [12.0, -2908.4, 7.6, 0.44, 'thyme'], [-36.8, -2857.6, 5.5, 1.04, 'mastic'], [-24.0, -2861.2, 8.3, 0.51, 'thyme'], [15.2, -2892.4, 7.3, 0.41, 'thyme'], [-22.4, -2864.8, 6.7, 1.08, 'mastic'], [-38.1, -2859.2, 5.4, 0.67, 'thyme'], [8.0, -2888.0, 7.9, 0.61, 'thyme'], [8.0, -2888.0, 7.9, 1.25, 'mastic'], [15.2, -2892.4, 7.3, 0.4, 'thyme'], [-39.2, -2856.0, 4.1, 0.35, 'thyme'], [8.0, -2888.0, 7.9, 1.25, 'mastic'], [-11.2, -2880.8, 5.9, 0.54, 'thyme'], [-28.0, -2863.2, 6.1, 0.64, 'thyme'], [-47.6, -2869.6, 2.6, 1.08, 'mastic'], [-7.6, -2881.6, 6.3, 0.58, 'thyme'], [-26.8, -2870.4, 6.5, 0.65, 'thyme'], [-38.0, -2859.3, 5.4, 0.94, 'mastic'], [-45.2, -2863.6, 2.9, 0.44, 'thyme'], [-7.6, -2882.0, 6.5, 0.48, 'thyme'], [12.4, -2888.0, 6.9, 1.19, 'mastic'], [15.1, -2892.4, 7.0, 0.53, 'thyme'], [-45.2, -2863.6, 2.9, 0.44, 'thyme']];

// The shrubs of the ledges are counted with the island's; the carved rock, a heavy file far from the start, is fetched after the button.
// Shrubs on the strand, x, y, radius, kind, tint: the full bright bush at the foot of the rock, and a second crown grown
// into the tamarisk before it, through which the pale rock would otherwise show in specks.
const STRAND = [[1, -2913.5, 2.1, 'mastic', [1.35, 1.8, .7]], [-25.3, -2927.4, 2.5, 'tamarisk']];
export const early = () => { (world.planted ||= []).push(...STRAND.map(([x, y, r, kind, tint]) => [x, y, r, 90, 80, 50, kind, tint])); return buildTufts(LEDGES); };
export const jobs = scene => [{x: MIDDLE.x, y: -MIDDLE.z, reach: 50, *work(late) { carve(scene, late).catch(e => console.error(e)); }}];
async function carve(scene, late) {
  const file = await get(new URL('../../assets/models/kalikatsou.bin', import.meta.url));
  const {levels, solids} = unpack(await file.arrayBuffer()), lod = new THREE.LOD(), mat = stone();
  lod.position.copy(MIDDLE); lod.name = 'kalikatsou';
  levels.forEach((g, i) => { g.translate(-MIDDLE.x, -MIDDLE.y, -MIDDLE.z); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.name = 'kalikatsou-' + i; lod.addLevel(m, i * FAR); });
  enter(lod, scene, late);
  for (const {base, top, pts} of solids) addSolid(pts, top, base);
}
