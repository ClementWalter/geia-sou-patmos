// Buildings of stepped white volumes on a slope: walls down to the ground, windows where the air is free, parapets.
import * as THREE from 'three';
import {Kit, ccw, along, facade} from './kit.js';
import {ground, inPoly, hash, V} from './world.js';

// Local axes of a building: `a` along a bearing vector, `b` across it, both in metres from o.
export const frame = ([ox, oy], [ax, ay], [bx, by]) => (a, b) => [ox + a * ax + b * bx, oy + a * ay + b * by];
export const corners = (L, {a: [a0, a1], b: [b0, b1]}) => ccw([L(a0, b0), L(a1, b0), L(a1, b1), L(a0, b1)]);
const lowest = (p, q) => { let z = 1e9; for (let k = 0; k <= 4; k++) z = Math.min(z, ground(p[0] + (q[0] - p[0]) * k / 4, p[1] + (q[1] - p[1]) * k / 4)); return z; };

/* Windows of a wall from p to q under `roof`: floors counted down from the roof, one opening every `pitch`,
   none where the ground or a neighbouring volume stands before the sill. */
export function windows(p, q, roof, others, {pitch = 2.7, w = .75, h = 1.15, storey = 3.1, sill = 1, ...more} = {}) {
  const {l, d, n} = along(p, q), N = Math.floor((l - .8) / pitch), out = []; if (N < 1) return out;
  for (let top = roof - storey; top > lowest(p, q) - 1; top -= storey) for (let k = 0; k < N; k++) {
    const t = l / 2 + (k - (N - 1) / 2) * pitch, z = top + sill, free = [-w / 2 - .3, w / 2 + .3].every(o => { const x = p[0] + d[0] * (t + o) + n[0] * .5, y = p[1] + d[1] * (t + o) + n[1] * .5; return ground(x, y) < z - .5 && !others.some(v => v.roof > z - .3 && inPoly(x, y, v.pts)); });
    if (free) out.push({t, z, w, h, kind: 'window', ...more});
  }
  return out;
}

/* Raises volumes {a, b, roof, open: {side: openings | null}, win, parapet}. Sides: W and E face -b and +b, S and N face -a and +a.
   An opening gives `at`, its place on the local axis; a side without openings of its own gets windows. */
export function raise(kit, near, L, vols, {wall = 'plaster_old', col = [1, 1, 1], stone = 'sandstone', stoneCol = [.62, .56, .48], top = [.8, .77, .72], win = {}} = {}) {
  for (const v of vols) v.pts = corners(L, v);
  for (const v of vols) {
    const {a: [a0, a1], b: [b0, b1], roof, pts} = v, par = v.parapet ?? .4, others = vols.filter(o => o !== v), high = roof + par;
    for (const [side, p, q, along0, sign] of [['W', L(a1, b0), L(a0, b0), a1, -1], ['E', L(a0, b1), L(a1, b1), a0, 1], ['S', L(a0, b0), L(a0, b1), b0, 1], ['N', L(a1, b1), L(a1, b0), b1, -1]]) {
      const mine = v.open?.[side], list = mine === null || v.win === null ? [] : mine ? mine.map(o => ({...o, t: sign * (o.at - along0)})) : windows(p, q, roof, others, {...win, ...v.win});
      facade(kit, near, p, q, lowest(p, q) - 1.5, high, list, {wall, col: v.col ?? col, stone, stoneCol, deep: .24});
    }
    // Roof sunk behind the parapet.
    const inner = corners(L, {a: [a0 + .3, a1 - .3], b: [b0 + .3, b1 - .3]});
    kit.flat('concrete', inner, roof, v.top ?? top);
    const put = P => { const c = v.col ?? col; kit.poly(wall, P, typeof c === 'function' ? P.map(c) : c); };
    pts.forEach((p, i) => { const j = (i + 1) % 4; put([[...p, high], [...pts[j], high], [...inner[j], high], [...inner[i], high]]); put([[...inner[j], roof], [...inner[i], roof], [...inner[i], high], [...inner[j], high]]); });
  }
  return vols;
}

// Small parts drawn only within `reach` metres of a point.
export function nearby(kit, [x, y, z], reach) { const lod = new THREE.LOD(), g = kit.meshes(); lod.position.copy(V(x, y, z)); g.position.copy(lod.position).negate(); lod.addLevel(g, 0); lod.addLevel(new THREE.Group(), reach); return lod; }
// Iron cross on a small plinth.
export function cross(kit, x, y, z, turn = 0, h = .8, col = [.16, .05, .04]) { kit.dome('plaster_old', x, y, z - .05, .22, [1, 1, 1], .9, 10); kit.box('metal', x, y, z + .1, .045, .045, h, turn, col); kit.box('metal', x, y, z + .1 + h * .62, h * .55, .045, .05, turn, col); for (const s of [-1, 1]) kit.box('metal', x + s * Math.cos(turn) * h * .27, y + s * Math.sin(turn) * h * .27, z + .1 + h * .62 - .04, .05, .06, .13, turn, col); }

// Broken field stone about r across its half: an uneven solid with flat faces, one of many by `seed`.
export function fieldstone(r, seed) {
  const g = new THREE.IcosahedronGeometry(r, r > .08 ? 1 : 0), p = g.attributes.position, near = v => Math.round(v / r * 50);
  for (let k = 0; k < p.count; k++) { const [x, y, z] = [p.getX(k), p.getY(k), p.getZ(k)], f = .72 + .46 * hash(near(x) + 97 * seed, near(y) + 131 * near(z), 88); p.setXYZ(k, x * f, y * f, z * f); }
  g.computeVertexNormals(); return g;
}
