// What the hills hide is not drawn: the skyline of the relief around the eye, and the things that stand wholly under it.
import * as THREE from 'three';

// Bearings of the table; distances (m) of its rings, each a little farther than the last; metres taken off every hill, for the steps the eye makes until the table is renewed.
export const TURNS = 720, RINGS = Array.from({length: 70}, (_, i) => 16 * 1.09 ** i), SLACK = 1.5;
const R = RINGS.length, SHARE = 8, STEP = .4, FAR = 10, REST = 40;
export const blank = () => ({x: 0, y: 0, z: 0, up: new Float32Array(TURNS * R)});
/* Fills bearings `from` to `to` for an eye at (x, y), height z: for each ring the steepest slope of the ground met up to it. */
export function survey(table, ground, x, y, z, from = 0, to = TURNS) {
  for (let a = from; a < to; a++) {
    const t = a / TURNS * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); let top = -9;
    for (let k = 0; k < R; k++) { const d = RINGS[k]; top = Math.max(top, (ground(x + c * d, y + s * d) - SLACK - z) / d); table.up[a * R + k] = top; }
  }
  Object.assign(table, {x, y, z}); return table;
}
/* Whether a box (metres east x0..x1, north y0..y1, top z) lies wholly behind the ground, seen from the eye of the table. */
export function under(table, x0, x1, y0, y1, top) {
  const dx = Math.max(x0 - table.x, 0, table.x - x1), dy = Math.max(y0 - table.y, 0, table.y - y1), near = Math.hypot(dx, dy); if (near < 60) return false;
  let k = -1; while (k + 1 < R && RINGS[k + 1] < near) k++; if (k < 0) return false;
  const h = top - table.z, slope = h > 0 ? h / near : h / Math.hypot(Math.max(table.x - x0, x1 - table.x), Math.max(table.y - y0, y1 - table.y));
  // Bearings of the four corners, counted from the middle of the box.
  const mid = Math.atan2((y0 + y1) / 2 - table.y, (x0 + x1) / 2 - table.x); let lo = 0, hi = 0;
  for (const X of [x0, x1]) for (const Y of [y0, y1]) { let w = Math.atan2(Y - table.y, X - table.x) - mid; if (w > Math.PI) w -= 2 * Math.PI; else if (w < -Math.PI) w += 2 * Math.PI; lo = Math.min(lo, w); hi = Math.max(hi, w); }
  const unit = TURNS / 2 / Math.PI, a = Math.floor((mid + lo) * unit) - 1, b = Math.ceil((mid + hi) * unit) + 1;
  for (let i = a; i <= b; i++) if (table.up[((i % TURNS) + TURNS) % TURNS * R + k] <= slope) return false;
  return true;
}

// The table in use, and the one being filled for the place `from` where its round began.
let table = blank(), next = blank(), turn = SHARE, rest = 0, known = false; const box = new THREE.Box3(), from = {x: 0, y: 0, z: 0};
// Boxes are measured a few per round, the thing being drawn meanwhile.
let left = 0;
function boxOf(m) {
  const o = m.isInstancedMesh ? m : m.geometry; if (!o.boundingBox) { if (!m.geometry.attributes.position || left-- <= 0) return null; o.computeBoundingBox(); } return o.boundingBox;
}
function sort(m) {
  if (!m.isMesh || !m.frustumCulled || m.isSkinnedMesh) return; const b = boxOf(m); let out = false;
  if (b) { box.copy(b).applyMatrix4(m.matrixWorld); out = under(table, box.min.x, box.max.x, -box.max.z, -box.min.z, box.max.y); }
  // Layers, since `visible` belongs to those who dress the scene.
  m.layers.mask = out ? 0 : 1;
}
/* Once a frame, `eye` being the place of the camera. A step of the eye starts a round: a share of the bearings per frame, then the things of the scene. An eye at rest costs nothing but a look at what has come since; a leap is surveyed at once. */
export function hideBehindHills(scene, ground, eye) {
  const x = eye.x, y = -eye.z, z = eye.y, off = Math.hypot(x - table.x, y - table.y, z - table.z);
  if (!known || off > FAR) { survey(table, ground, x, y, z); known = true; turn = SHARE; rest = REST; }
  else if (turn < SHARE) { const n = TURNS / SHARE; survey(next, ground, from.x, from.y, from.z, turn * n, (turn + 1) * n); if (++turn < SHARE) return; [table, next] = [next, table]; rest = REST; }
  else if (off > STEP) { Object.assign(from, {x, y, z}); turn = 0; return; }
  if (++rest <= REST) return; rest = 0; left = 12; scene.traverse(sort);
}
