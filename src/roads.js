// Roads, lanes, steps and the walls along them, laid on the relief. Local metres, x east, y north, z up.
import * as THREE from 'three';
import {cellKey, nearSeg, world, ground, shore, beach, town, blocked, addSolid, segDist, inPoly, hash, ramp, VALE} from './world.js';
import {matter} from './materials.js';
import {reindex} from './spare.js';

const TAR = new Set(['secondary', 'tertiary', 'unclassified', 'residential']), PACE = 2.5, CELL = 20;
// Height of each covering over the ground: where two overlap, the higher one shows.
export const LIFT = {verge: .05, earth: .07, tar: .09, stone: .11, flags: .12, kalderimi: .13, slabs: .14};
// Ways whose outer edges come down to the ground, and the height left there.
const RIM = .01;
// Ways that cars drive on: they lie smooth, without a step.
const CARS = new Set(['service', 'residential', 'unclassified', 'tertiary', 'secondary', 'track']);
// Paved squares: outline, covering.
const PLAZAS = [
  {cover: 'flags', p: [-1537, -1510, -1514, -1510, -1514, -1480, -1531, -1480, -1531, -1495, -1537, -1495, -1537, -1510]},
  {cover: 'slabs', p: [-1524, -1487, -1515, -1487, -1515, -1481, -1524, -1481, -1524, -1487]},
];
// The old paved way from Skala to Chora by the Cave of the Apocalypse.
const pilgrim = (x, y) => x > -1870 && x < -1610 && y > -1345 && y < -540;

// Paved approach of the Cave of the Apocalypse, without steps: centre and radius.
const FORECOURT = [-1662, -1003, 34];
// The way between the tamarisks and the water at Grikos: packed sand.
const strandWay = (x, y) => x > -230 && x < -164 && y > -2355 && y < -2230;
// Covering of a road, from its class and the place it runs through.
export function covering(r) {
  const k = 2 * Math.floor(r.p.length / 4), x = r.p[k], y = r.p[k + 1];
  if (TAR.has(r.k)) return strandWay(x, y) ? 'sand' : 'tar';
  if ((r.k === 'footway' || r.k === 'path' || r.k === 'steps') && pilgrim(x, y)) return 'kalderimi';
  if (r.k === 'steps' || r.k === 'pedestrian' || r.k === 'footway') return 'stone';
  return r.w < 4 && town(x, y) > .5 ? 'stone' : r.k === 'service' && town(x, y) > .3 ? 'tar' : 'earth';
}
// What a way shows: the paved lanes of old Chora lie in small worn flags, those of the port in broken slabs.
export const skin = r => r.cover === 'stone' && Math.hypot(r.p[0] + 1300, r.p[1] + 1620) < 430 ? 'flags' : r.cover;
const width = r => r.cover === 'kalderimi' ? Math.max(2.6, r.w) : r.cover === 'sand' ? 2.5 : r.w;
const closed = r => r.k === 'pedestrian' && r.p.length > 7 && Math.hypot(r.p[0] - r.p.at(-2), r.p[1] - r.p.at(-1)) < .5;

// Segments of every road by 20 m cell: [a, b, half width, road].
let cells; const NONE = [];
function near(x, y) {
  if (!cells) {
    cells = new Map();
    for (const r of world.roads) {
      r.cover = covering(r); r.width = width(r);
      for (let k = 2; k < r.p.length; k += 2) {
        const a = [r.p[k - 2], r.p[k - 1]], b = [r.p[k], r.p[k + 1]], w = r.width / 2 + 4;
        for (let i = Math.floor((Math.min(a[0], b[0]) - w) / CELL); i <= Math.floor((Math.max(a[0], b[0]) + w) / CELL); i++) for (let j = Math.floor((Math.min(a[1], b[1]) - w) / CELL); j <= Math.floor((Math.max(a[1], b[1]) + w) / CELL); j++) {
          const q = cellKey(i, j); if (!cells.has(q)) cells.set(q, []); cells.get(q).push([a, b, r.width / 2, r]);
        }
      }
    }
  }
  return cells.get(cellKey(Math.floor(x / CELL), Math.floor(y / CELL))) || NONE;
}
// Forgets the segments by cell, for a road laid anew.
export const relaid = () => { cells = undefined; };
// Is a point on a road, or within `pad` metres of its edge?
export function onRoad(x, y, pad = .6) { const some = near(x, y); for (let k = 0; k < some.length; k++) { const s = some[k]; if (nearSeg(x, y, s[0], s[1], s[2] + pad)) return true; } return false; }
// Metres from a point to the edge of the nearest road with this covering, positive on it.
const inside = (x, y, cover) => near(x, y).reduce((m, [a, b, w, r]) => r.cover === cover ? Math.max(m, w - segDist(x, y, a, b)) : m, -9);

// The path across the bank at the west end of Vagia is too faint to show: x, y, radius.
const FAINT = [718, 3020, 26];
const faint = (r, o) => r.k === 'path' && Math.hypot(o.x - FAINT[0], o.y - FAINT[1]) < FAINT[2];

// Points of a road every few metres: {x, y, nx, ny (left hand), s}.
export function pace(r, step = PACE) {
  const pts = [], p = r.p;
  for (let k = 2; k < p.length; k += 2) { const l = Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]), n = Math.max(1, Math.ceil(l / step)); for (let q = k > 2 ? 1 : 0; q <= n; q++) pts.push({x: p[k - 2] + (p[k] - p[k - 2]) * q / n, y: p[k - 1] + (p[k + 1] - p[k - 1]) * q / n}); }
  let s = 0;
  pts.forEach((o, k) => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; o.nx = -(b.y - a.y) / l; o.ny = (b.x - a.x) / l; if (k) s += Math.hypot(o.x - a.x, o.y - a.y); o.s = s; });
  return pts;
}
// Open width from a lane to the foot of the wall on one side, to a centimetre, up to 3 m past its edge; null when nothing stands there. Benches and door steps are no wall.
export function toWall(o, half, side) {
  const z = ground(o.x, o.y) + .9, stands = d => blocked(o.x + o.nx * side * d, o.y + o.ny * side * d, z, .02, .5), from = Math.max(.3, half - .8);
  for (let d = from; d < half + 3; d += .25) if (stands(d)) {
    let open = d - .25, shut = d; if (d > from) while (shut - open > .01) { const m = (open + shut) / 2; if (stands(m)) shut = m; else open = m; }
    return shut;
  }
  return null;
}
// Does a wall run straight on through three rows of a lane, at any angle to it? Metres to it, null where none stands, undefined past the end of the lane.
// Where it steps back or ends, no lime is drawn across the gap.
export const runsOn = (a, b, c) => ![a, b, c].includes(null) && (a === undefined || c === undefined || Math.abs(a + c - 2 * b) < .2);
// Is the wall at `d` metres on that side a mere garden wall, with open ground behind?
const thin = (o, d, side) => { const x = o.x + o.nx * side * (d + .8), y = o.y + o.ny * side * (d + .8); return !blocked(x, y, ground(x, y) + .9, .02, .5); };
// Height that keeps a strip over the folds of the ground between its points.
const over = (x, y, dx, dy) => { const z = ground(x, y); let up = 0; for (const [u, v] of [[dx, dy], [-dx, -dy]]) up = Math.max(up, ground(x + u / 2, y + v / 2) - (z + ground(x + u, y + v)) / 2); return z + up; };
// Gravel never stands more than 15 cm over the ground, at the foot of a bank either. By the water it keeps to the ground: over the drop at a quay it would come up through the deck, 15 cm higher than the land.
const loose = (x, y, dx, dy) => { const z = over(x, y, dx, dy), g = ground(x, y); return shore(x, y) < 25 && z - g > .08 ? g : Math.min(z, g + .15); };

const ring = z => z.ring ||= Array.from({length: z.p.length / 2 - 1}, (_, k) => [z.p[2 * k], z.p[2 * k + 1]]);
// Metres left to an end of a road that joins no other: its covering thins out there.
function toEnd(r) {
  const tail = [[r.p[0], r.p[1]], r.p.slice(-2)].map(q => !near(...q).some(([a, b, , o]) => o !== r && o.cover !== 'sand' && segDist(...q, a, b) < 1.5));
  return (o, last) => Math.min(tail[0] ? o.s : 99, tail[1] ? last - o.s : 99);
}

// Is a point on the strand? Paths are not drawn there: the sand itself is the way.
const sandy = (x, y) => { const d = shore(x, y); return d < 250 && beach(x, y)[0] > 3 && d < beach(x, y)[0]; };

class Strip {
  constructor() { this.p = []; this.w = []; this.i = []; }
  point(x, y, z, worn) { this.p.push(x, z, -y); this.w.push(...worn); return this.p.length / 3 - 1; }
  // Join two rows of n points given by their first ranks.
  join(a, b, n) { for (let q = 0; q < n - 1; q++) this.i.push(a + q, a + q + 1, b + q, a + q + 1, b + q + 1, b + q); }
  quad(a, b, c, d, worn) { const k = [a, b, c, d].map(v => this.point(...v, worn)); this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); }
  // `flat`: upright faces with sharp edges, whose own lit side casts the shadow so that it starts at the foot.
  mesh(mat, flat) {
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('worn', new THREE.Float32BufferAttribute(this.w, 3)); g.setIndex(this.i); if (flat) { g = g.toNonIndexed(); g.computeVertexNormals(); } else {
      // The slope of the land lights a strip evenly, even where it folds in a tight bend.
      const n = new Float32Array(this.p.length); for (let k = 0; k < n.length; k += 3) { const x = this.p[k], y = -this.p[k + 2], a = (ground(x - 1.5, y) - ground(x + 1.5, y)) / 3, b = (ground(x, y - 1.5) - ground(x, y + 1.5)) / 3, l = Math.hypot(a, b, 1); n.set([a / l, 1 / l, -b / l], k); }
      g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    }
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = !!flat; m.name = 'road'; if (flat) mat.shadowSide = THREE.FrontSide; return m;
  }
}
// Where no wall stands by a lane of the town, its paving goes on this far, under that of its neighbours.
const SPREAD = 1.6;
// Value of the lime in `worn` at which half of it shows: a strip of about 15 cm is limed along the foot of the walls. Below zero further off, so that it ends where it should between two rows of points.
const LIMED = .53;
const COLS = {tar: 6, earth: 4, stone: 6, kalderimi: 4};
// Side (+1 left, -1 right) on which the sea wall of Skala stands by the shore road, 0 elsewhere: the tar runs up to its foot, `KERB` m from the middle.
const KERB = 3.8;
export function seawall(r, o) {
  if (r.k !== 'secondary' || o.y < 212 || o.y > 350 || o.x < -1880 || o.x > -1750) return 0; const a = shore(o.x + 9 * o.nx, o.y + 9 * o.ny), b = shore(o.x - 9 * o.nx, o.y - 9 * o.ny);
  return Math.min(a, b) > 6 ? 0 : a < b ? 1 : -1;
}
// One covering between two rims, row by row; `mine` keeps the pieces of the chunk being built.
function lay(out, r, pts, mine) {
  const half = r.width / 2, n = COLS[r.cover] + 1, lift = LIFT[r.cover], hard = r.cover === 'stone', left = toEnd(r), total = pts.at(-1).s; let last = null;
  // Paved ends run on a little and come down there, so that ways meeting at an angle leave neither wedge nor lip between them.
  if (hard || r.cover === 'kalderimi') pts = pts.map((o, k) => { const e = k === 0 ? -half : k === pts.length - 1 ? half : 0; return e ? {...o, x: o.x + o.ny * e, y: o.y - o.nx * e} : o; });
  // Tar that meets another road runs on a little under it, so that no wedge of earth opens in the bend.
  if (r.cover === 'tar') { const on = (o, e) => left(o, total) > half ? [{...o, x: o.x + o.ny * e, y: o.y - o.nx * e, under: .05}] : []; pts = [...on(pts[0], -half), ...pts, ...on(pts.at(-1), half)]; }
  // Walls to the right and left of a row.
  const found = [], sides = k => found[k] ||= hard && r.k !== 'pedestrian' && town(pts[k].x, pts[k].y) > .05 ? [toWall(pts[k], half, -1), toWall(pts[k], half, 1)] : [null, null];
  const goesOn = (k, i) => runsOn(...[k - 1, k, k + 1].map(q => pts[q] ? sides(q)[i] : undefined));
  pts.forEach((o, k) => {
    if (!mine(o) && !(pts[k + 1] && mine(pts[k + 1]))) { last = null; return; }
    const end = r.cover === 'tar' || r.cover === 'earth' ? left(o, total) : 99, blown = r.cover === 'tar' ? ramp(45, 20, shore(o.x, o.y)) * (1 - town(o.x, o.y)) + ramp(12, 3, end) : 0;
    // Beside steps the paving ends where the bank rises over them.
    const step = r.cover === 'kalderimi' ? stepTop(o.x, o.y) : null, bank = (x, y) => step === null ? 9 : (step + .05 - ground(x, y)) * 1.5;
    const dx = (pts[k + 1] || o).x - o.x, dy = (pts[k + 1] || o).y - o.y, wall = sides(k), even = wall.map((d, i) => d !== null && goesOn(k, i)), open = hard && r.k !== 'pedestrian' && town(o.x, o.y) > .5, edge = wall.map((d, i) => d === null ? half + (open ? SPREAD : hard ? .25 : r.cover === 'kalderimi' ? .15 : .5) : open && thin(o, d, i ? 1 : -1) ? Math.max(d + .3, half + SPREAD) : d + .3), quay = r.cover === 'tar' ? seawall(r, o) : 0; if (quay) edge[quay < 0 ? 0 : 1] = KERB; let first = null;
    for (let q = 0; q < n; q++) {
      const t = q / (n - 1), d = -edge[0] + (edge[0] + edge[1]) * t, x = o.x + o.nx * d, y = o.y + o.ny * d, held = d < 0 ? wall[0] : wall[1], foot = held === null ? 9 : held - Math.abs(d);
      const spread = open && held === null, rim = d * quay > 0 ? 1.2 + KERB - Math.abs(d) : spread ? Math.min(half + SPREAD - Math.abs(d), -inside(x, y, 'tar'), PLAZAS.some(z => inPoly(x, y, ring(z))) ? -1 : 9) : held === null ? Math.min(inside(x, y, r.cover), end * .3 - .6, bank(x, y), r.cover === 'tar' ? 9 : -inside(x, y, 'tar'), (r.cover === 'earth' || r.k === 'footway') && sandy(x, y) ? -1 : 9, PLAZAS.some(z => inPoly(x, y, ring(z))) ? -1 : 9) + .12 : Math.max(.5, held - Math.abs(d) + .5), id = out.point(x, y, (r.cover === 'earth' ? loose : over)(x, y, dx, dy) + ((r.cover === 'kalderimi' || r.cover === 'earth') && (!q || q === n - 1) ? RIM : spread && (!q || q === n - 1) || hard && (!k || k === pts.length - 1) ? .03 : lift) - (o.under || 0), [rim, even[d < 0 ? 0 : 1] ? Math.min(.8, LIMED + 5 * (.15 - foot)) : -1, hard ? .16 : r.cover === 'tar' ? .42 + .9 * Math.min(1, blown) : .6]); first ??= id;
    }
    if (last !== null) out.join(first, last, n); last = first;
  });
}
// Dust and gravel along a road, thinning out into the land; four points on either side let it follow a bank down to its rim.
function verge(out, r, pts, mine) {
  const w = r.width / 2 + 1.5; let last = null;
  pts.forEach((o, k) => {
    if (!mine(o) && !(pts[k + 1] && mine(pts[k + 1]))) { last = null; return; }
    const dx = (pts[k + 1] || o).x - o.x, dy = (pts[k + 1] || o).y - o.y, quay = seawall(r, o); let first = null;
    for (const e of [-1, 1]) for (const c of e < 0 ? [0, .63, 1.27, 1.9] : [1.9, 1.27, .63, 0]) {
      // Under the rim of a street the verge lies well below the tar; no dust in the air where the ground drops away.
      const d = e * (w - c), x = o.x + o.nx * d, y = o.y + o.ny * d, z = c ? loose(x, y, dx, dy) : ground(x, y), high = r.cover === 'tar' ? .02 : LIFT.verge, id = out.point(x, y, z + RIM + (high - RIM) * Math.min(1, c / 1.27), [Math.min(c, 2.2 - Math.max(0, inside(x, y, 'tar')) * 1.5, sandy(x, y) || d * quay > 0 || z - ground(x, y) > .4 ? -1 : 9), 0, 1.05]); first ??= id;
    }
    if (last !== null) { out.join(first, last, 4); out.join(first + 4, last + 4, 4); } last = first;
  });
}
// Metres by which the walls of a stair in town may stand further apart than its own width.
const REACH = 2.4;
// Rise per metre that calls for steps where a side lies open, and the fall from side to side (m) that forbids them.
const STEEP = .22, ACROSS = .25;
/* Treads of a stair or of the stepped way: {x, y, nx, ny, half width, half depth, z, tilt (rise per metre to the left)}. A stair climbs by 17 cm at most,
   the pilgrims' way by long sloping treads; a lane nearly flat has none. */
export function treads(r) {
  const long = r.cover === 'kalderimi' && r.k !== 'steps', all = pace(r, r.cover === 'kalderimi' ? .1 : .5), length = all.at(-1).s; let climb = 0;
  for (let k = 1; k < all.length; k++) climb += Math.abs(ground(all[k].x, all[k].y) - ground(all[k - 1].x, all[k - 1].y));
  if (climb < .25) return [];
  const townStair = r.cover === 'stone' && town(r.p[0], r.p[1]) > .5;
  const n = Math.max(2, Math.min(Math.round(length / .29), Math.max(Math.round(climb / .17), Math.round(length / .9)))), out = [], cuts = [0]; let q = 0;
  // The long treads end after 1.35 m or a climb of 20 cm; those of a stair are all alike.
  if (long) { let z = ground(all[0].x, all[0].y); for (const o of all) { const g = ground(o.x, o.y), l = o.s - cuts.at(-1); if (l >= 1.35 || l >= .3 && Math.abs(g - z) >= .2) { cuts.push(o.s); z = g; } } if (length - cuts.at(-1) > .3) cuts.push(length); }
  else for (let k = 1; k <= n; k++) cuts.push(k * length / n);
  for (let k = 1; k < cuts.length; k++) {
    const depth = cuts[k] - cuts[k - 1], s = (cuts[k] + cuts[k - 1]) / 2; while (q < all.length - 2 && all[q + 1].s < s) q++;
    const a = all[q], b = all[q + 1], t = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s || 1))); let x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, w = r.width / 2; const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l;
    // A stair gives way to the tar of a street, to an earth road for cars and to the paving of a lane it crosses.
    if (inside(x, y, 'tar') > -w - .1 || near(x, y).some(([p, q, h, o]) => o !== r && (o.k !== 'steps' && o.cover === 'stone' || o.cover === 'earth' && CARS.has(o.k)) && segDist(x, y, p, q) < h)) continue;
    // Where the pilgrims' way hardly climbs, and before the Cave, its paving runs on plain.
    if (r.cover === 'kalderimi' && (Math.hypot(x - FORECOURT[0], y - FORECOURT[1]) < FORECOURT[2] || Math.abs(ground(x + ny * .7, y - nx * .7) - ground(x - ny * .7, y + nx * .7)) < .14)) continue;
    // In town a tread runs into the wall on either side. Along a single wall only a steep slope, level across, has steps: elsewhere it is paved plain.
    if (townStair) {
      let [L, R] = [1, -1].map(e => toWall({x, y, nx, ny}, w, e) ?? 1e3); const open = L + R > 2 * w + REACH;
      if (open && (Math.min(L, R) > w + .8 || Math.abs(ground(x + ny * .7, y - nx * .7) - ground(x - ny * .7, y + nx * .7)) < 1.4 * STEEP || Math.abs(ground(x + nx * w, y + ny * w) - ground(x - nx * w, y - ny * w)) > ACROSS)) continue;
      if (open) [L, R] = [L, R].map(v => v > w + .8 ? w - .04 : v);
      x += nx * (L - R) / 2; y += ny * (L - R) / 2; w = (L + R) / 2 + .04;
    }
    const d = depth / 2, z = ground(x, y), side = u => ground(x + nx * u, y + ny * u);
    // The pilgrims' way has level treads, sunk a little on the side of the hill.
    if (r.cover === 'kalderimi') { out.push({x, y, nx, ny, w, d, z: z + Math.min(.3, Math.max(0, Math.max(side(w), side(-w)) - z - .06)) + LIFT.kalderimi + .04, tilt: 0}); continue; }
    // In a stair each side lies over the highest ground of its depth: the paving never covers a tread.
    const high = u => Math.max(...[-d, 0, d].map(v => ground(x + nx * u + ny * v, y + ny * u - nx * v))), L = high(w), R = high(-w);
    out.push({x, y, nx, ny, w, d, z: Math.max((L + R) / 2, high(0)) + LIFT.stone + .03, tilt: (L - R) / (2 * w)});
  }
  // One or two steps left alone on a slope are none.
  const next = (a, b) => a && b && Math.hypot(a.x - b.x, a.y - b.y) < 1.5 * (a.d + b.d) + .3, runs = []; for (const t of out) { if (next(runs.at(-1)?.at(-1), t)) runs.at(-1).push(t); else runs.push([t]); }
  return townStair ? runs.filter(q => q.length > 2).flat() : out;
}
let stairs;
function stairCells() {
  if (stairs) return stairs; near(0, 0); stairs = new Map();
  for (const r of world.roads) if (r.k === 'steps' || r.cover === 'kalderimi') { r.treads = treads(r); for (const t of r.treads) { const k = Math.floor(t.x / 4) + '_' + Math.floor(t.y / 4); if (!stairs.has(k)) stairs.set(k, []); stairs.get(k).push(t); } }
  return stairs;
}
// Height of the tread underfoot, or null away from any step.
export function stepTop(x, y) {
  const S = stairCells(), i = Math.floor(x / 4), j = Math.floor(y / 4); let z = null;
  for (let u = i - 1; u <= i + 1; u++) for (let v = j - 1; v <= j + 1; v++) for (const t of S.get(u + '_' + v) || []) { const dx = x - t.x, dy = y - t.y, u = dx * t.nx + dy * t.ny, top = t.z + t.tilt * u; if (Math.abs(u) < t.w && Math.abs(dx * t.ny - dy * t.nx) <= t.d + .02 && (z === null || top > z)) z = top; }
  return z;
}
// Blocks of the treads: a worn top, a riser towards the lower side and closed flanks.
function steps(out, r, mine) {
  const white = town(r.p[0], r.p[1]) > .5 ? .62 : 0;
  for (const t of r.treads) {
    if (!mine(t)) continue; const e = t.d + .02, fx = t.ny, fy = -t.nx, at = (u, v, z) => [t.x + t.nx * u + fx * v, t.y + t.ny * u + fy * v, z + t.tilt * u], foot = (u, v) => { const p = at(u, v, t.z); return [p[0], p[1], Math.min(p[2] - .55, ground(p[0], p[1]) - .2)]; }, flat = [9, 0, 0], face = [9, white, 0];
    out.quad(at(t.w, -e, t.z), at(-t.w, -e, t.z), at(-t.w, e, t.z), at(t.w, e, t.z), flat);
    // The riser towards the hill lies behind the next step and is left out; the one in front is limed in town, the cheeks are bare stone.
    const uphill = ground(t.x + fx * e, t.y + fy * e) - ground(t.x - fx * e, t.y - fy * e);
    for (const [a, b, up, coat] of [[[-t.w, e], [t.w, e], uphill > .05, face], [[t.w, -e], [-t.w, -e], uphill < -.05, face], [[t.w, e], [t.w, -e], false, flat], [[-t.w, -e], [-t.w, e], false, flat]]) if (!up) out.quad(at(...b, t.z), at(...a, t.z), foot(...a), foot(...b), coat);
  }
}
// Paving of a square inside its outline.
// The rim of a mapped square comes down to the ground; a square of `PLAZAS` ends against others at its full height.
function square(out, r) {
  const pts = []; for (let k = 0; k < r.p.length - 2; k += 2) pts.push([r.p[k], r.p[k + 1]]);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.floor(Math.min(...xs)) - 1, y0 = Math.floor(Math.min(...ys)) - 1, nx = Math.ceil(Math.max(...xs)) + 2 - x0, ny = Math.ceil(Math.max(...ys)) + 2 - y0, rows = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = x0 + i, y = y0 + j, d = Math.min(...pts.map((p, k) => segDist(x, y, p, pts[(k + 1) % pts.length]))); const rim = inPoly(x, y, pts) ? d : -d, id = out.point(x, y, over(x, y, 1, 0) + (r.k ? RIM + (LIFT[r.cover] - RIM) * ramp(0, 1.2, rim) : LIFT[r.cover]), [rim, 0, .16]); if (!i) rows.push(id); }
  for (let j = 1; j < ny; j++) out.join(rows[j - 1], rows[j], nx);
}

// Outlines of the quays; asked for late, as the port itself stands on the modules that load this one.
let quays = [];
import('./port.js').then(m => { quays = m.quays; });
// Dry-stone parapets on the falling side of the roads that climb: pieces {a, b, z0, z1}.
const WALLED = new Set(['secondary', 'tertiary']);
// The bank of a road calls for a wall where it falls so much (m) so far out (m): the road lies in a level bed that reaches past its edge.
const BANK = [[6, 1.1], [10, 1.5], [14, 1.8]];
export function parapets(r) {
  if (!WALLED.has(r.k)) return []; const out = [], pts = pace(r, 3);
  for (const side of [-1, 1]) {
    const at = o => [o.x + o.nx * side * (r.width / 2 + 1), o.y + o.ny * side * (r.width / 2 + 1)];
    for (let k = 1; k < pts.length; k++) {
      const a = at(pts[k - 1]), b = at(pts[k]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], deep = BANK.some(([d, z]) => ground(...m) - ground(m[0] + pts[k].nx * side * d, m[1] + pts[k].ny * side * d) >= z);
      // Stretches of wall come and go every few dozen metres.
      if (!deep || shore(...m) < 6 || hash(Math.floor(pts[k].s / 36), Math.floor(r.p[0]), side) < .25 || Math.hypot(b[0] - a[0], b[1] - a[1]) < .4) continue;
      if (quays.some(q => inPoly(m[0], m[1], q.poly))) continue;
      if ([a, b, m].some(q => onRoad(q[0], q[1], .55) || blocked(q[0], q[1], ground(...q) + .2, .7))) continue;
      out.push({a, b, z0: ground(...a), z1: ground(...b)});
    }
  }
  return out;
}
const TALL = .72, THICK = .24;
function walls(out, r, mine) {
  for (const {a, b, z0, z1} of r.walls) {
    // Pieces run 5 cm into one another, so that no seam opens where the wall turns.
    if (!mine({x: a[0], y: a[1]})) continue; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), e = [(b[0] - a[0]) / l * .05, (b[1] - a[1]) / l * .05], w = {a: [a[0] - e[0], a[1] - e[1]], b: [b[0] + e[0], b[1] + e[1]], z0, z1}, nx = -(w.b[1] - w.a[1]) / l * THICK, ny = (w.b[0] - w.a[0]) / l * THICK, top = (q, z) => z + TALL + .1 * (hash(Math.round(q[0] * 2), Math.round(q[1] * 2)) - .5), za = top(a, z0), zb = top(b, z1), at = (q, s, z, k = 1) => [q[0] + s * nx * k, q[1] + s * ny * k, z], v = [9, 0, 0];
    out.quad(at(w.a, 1, za), at(w.a, -1, za), at(w.b, -1, zb), at(w.b, 1, zb), v);
    out.quad(at(w.a, -1, za), at(w.a, -1, w.z0 - .6, 1.4), at(w.b, -1, w.z1 - .6, 1.4), at(w.b, -1, zb), v); out.quad(at(w.b, 1, zb), at(w.b, 1, w.z1 - .6, 1.4), at(w.a, 1, w.z0 - .6, 1.4), at(w.a, 1, za), v);
    out.quad(at(w.a, 1, za), at(w.a, 1, w.z0 - .6, 1.4), at(w.a, -1, w.z0 - .6, 1.4), at(w.a, -1, za), v); out.quad(at(w.b, -1, zb), at(w.b, -1, w.z1 - .6, 1.4), at(w.b, 1, w.z1 - .6, 1.4), at(w.b, 1, zb), v);
  }
}
// Parapets of the whole island, solid for the walker; to be raised once the houses stand.
export function raiseWalls() {
  near(0, 0);
  for (const r of world.roads) { r.walls = parapets(r); for (const w of r.walls) { const l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), nx = -(w.b[1] - w.a[1]) / l * THICK, ny = (w.b[0] - w.a[0]) / l * THICK; w.solid = [[w.a[0] + nx, w.a[1] + ny], [w.b[0] + nx, w.b[1] + ny], [w.b[0] - nx, w.b[1] - ny], [w.a[0] - nx, w.a[1] - ny]]; } }
  for (const r of world.roads) for (const w of r.walls) addSolid(w.solid, Math.max(w.z0, w.z1) + TALL);
}

const MATTER = {verge: ['gravel', {tint: 0xe8e0d4, scale: 1.5, relief: .5}], earth: ['gravel', {scale: 1.5, relief: .5}], tar: ['asphalt', {tint: 0xb5b0ab}], stone: ['paving', {}], flags: ['flags', {}], slabs: ['ashlar', {tint: 0xf2e9dc, scale: 1.4}], kalderimi: ['kalderimi', {tint: 0xdfe3dc}], wall: ['fieldstone', {}]};
const cover = (k, upright) => matter(MATTER[k][0], {...MATTER[k][1], world: true, worn: true, relief: MATTER[k][1].relief ?? (upright ? .99 : 1)});
// Seen from afar: over the coarser ground there, stains of the tar too wide to show as a pattern.
const farCover = (k, vale) => matter(MATTER[k][0], {...MATTER[k][1], world: true, worn: true, pull: .012, ...(k === 'tar' ? {scale: 17} : {}), ...(vale ? {tint: 0xf2e6c8} : {})});
// Roads touching a square, by their extent.
const touching = (x0, y0, s) => world.roads.filter(r => {
  if (!r.box) { const b = r.box = [1e9, -1e9, 1e9, -1e9]; for (let k = 0; k < r.p.length; k += 2) { b[0] = Math.min(b[0], r.p[k]); b[1] = Math.max(b[1], r.p[k]); b[2] = Math.min(b[2], r.p[k + 1]); b[3] = Math.max(b[3], r.p[k + 1]); } }
  return r.box[1] >= x0 && r.box[0] <= x0 + s && r.box[3] >= y0 && r.box[2] <= y0 + s;
});
const ready = () => { near(0, 0); stairCells(); if (!world.roads[0].walls) raiseWalls(); };
// Side of the squares shown in full (m), and the distance under which they are.
export const TILE = 250; const FULL = 190;
// Triangles of the coverings drawn in full, by square of TILE metres, then by cell of `SPOT` metres.
const decks = new Map(), SPOT = 2, deckKey = (i, j) => i * 4096 + j;
function* deckOf(strips, x0, y0) {
  const cells = new Map(); let n = 0;
  for (const {p, w, i} of strips) for (let k = 0; k < i.length; k += 3) {
    const t = [0, 1, 2].flatMap(e => { const v = 3 * i[k + e]; return [p[v], -p[v + 2], p[v + 1], w[v]]; }), low = e => Math.floor((Math.min(t[e], t[e + 4], t[e + 8]) - (e ? y0 : x0)) / SPOT), high = e => Math.floor((Math.max(t[e], t[e + 4], t[e + 8]) - (e ? y0 : x0)) / SPOT);
    if (Math.max(t[3], t[7], t[11]) > 0) for (let a = low(0); a <= high(0); a++) for (let b = low(1); b <= high(1); b++) { const c = deckKey(a, b); if (!cells.has(c)) cells.set(c, []); cells.get(c).push(t); }
    if (++n % 500 === 0) yield;
  }
  return cells;
}
/* Height of the covering drawn at a point, down to the ground over the last 30 cm of its frayed rim; null off the roads
   and where they are seen from afar only. */
export function deck(x, y) {
  const i = Math.floor(x / TILE), j = Math.floor(y / TILE), here = decks.get(deckKey(i, j))?.get(deckKey(Math.floor((x - i * TILE) / SPOT), Math.floor((y - j * TILE) / SPOT))); if (!here) return null;
  let top = null, g = 0;
  for (const t of here) {
    const ax = t[4] - t[0], ay = t[5] - t[1], bx = t[8] - t[0], by = t[9] - t[1], q = ax * by - ay * bx; if (Math.abs(q) < 1e-9) continue;
    const u = ((x - t[0]) * by - (y - t[1]) * bx) / q, v = (ax * (y - t[1]) - ay * (x - t[0])) / q; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
    const rim = t[3] + u * (t[7] - t[3]) + v * (t[11] - t[3]); if (rim <= 0) continue; if (top === null) top = g = ground(x, y);
    top = Math.max(top, g + (t[2] + u * (t[6] - t[2]) + v * (t[10] - t[2]) - g) * ramp(0, .3, rim));
  }
  return top;
}
// Everything that covers the ways of one square of TILE metres, a mesh per matter; pauses after each road.
function* tileWork(i, j) {
  ready();
  const x0 = i * TILE, y0 = j * TILE, mine = o => o.x >= x0 && o.x < x0 + TILE && o.y >= y0 && o.y < y0 + TILE, B = Object.fromEntries(Object.keys(MATTER).map(k => [k, new Strip()])), tread = {stone: new Strip(), flags: new Strip(), kalderimi: new Strip()};
  for (const r of PLAZAS) if (mine({x: (r.p[0] + r.p[2]) / 2, y: (r.p[3] + r.p[5]) / 2})) square(B[r.cover], r);
  for (const r of touching(x0, y0, TILE)) {
    // Ways on foot follow the ground more closely than roads.
    const paved = r.cover === 'stone' || r.cover === 'kalderimi', pts = pace(r, paved || !CARS.has(r.k) ? 1.5 : PACE); if (closed(r) && mine(pts[0])) square(B[skin(r)], r);
    if (r.cover === 'sand') continue; // The sand of the strand itself is the way.
    const seen = o => mine(o) && !faint(r, o); lay(B[skin(r)], r, pts, seen); if (!paved) verge(B.verge, r, pts, seen); if (r.treads?.length) steps(tread[skin(r)], r, mine); walls(B.wall, r, mine); yield;
  }
  decks.set(deckKey(i, j), yield* deckOf(Object.entries(B).filter(([k]) => k !== 'wall').map(([, b]) => b), x0, y0));
  return [...Object.entries(B).filter(([, b]) => b.i.length).map(([k, b]) => b.mesh(cover(k, k === 'wall'), k === 'wall')), ...Object.entries(tread).filter(([, b]) => b.i.length).map(([k, b]) => b.mesh(cover(k, true), true))];
}
// Run a building to its end, or for `ms` milliseconds; its meshes, or null while unfinished.
function advance(work, ms = Infinity) { const t = performance.now(); for (;;) { const {done, value} = work.next(); if (done) return value; if (performance.now() - t > ms) return null; } }
export const roadsNear = (i, j) => advance(tileWork(i, j));
// The same ways seen from afar, for one square kilometre: plain bands, whose pieces are kept by square in `userData.tiles`.
export function buildRoads(c) {
  ready(); const s = world.chunk, x0 = c.cx * s, y0 = c.cy * s, B = {};
  for (const r of touching(x0, y0, s)) {
    if (r.cover === 'sand') continue;
    // In the tilled valley the ways seen from afar are narrow and pale beige.
    const vale = Math.hypot((r.p[0] - VALE[0]) / VALE[2], (r.p[1] - VALE[1]) / VALE[3]) < 1, key = skin(r) + (vale ? ':vale' : ''), half = r.width / 2 * (vale ? .55 : 1);
    const pts = pace(r, 5), b = B[key] ||= Object.assign(new Strip(), {tiles: new Map()}); let last = null;
    pts.forEach((o, k) => {
      const q = pts[k + 1] || o, first = [-1, 1].map(e => { const x = o.x + o.nx * e * half, y = o.y + o.ny * e * half; return b.point(x, y, over(x, y, q.x - o.x, q.y - o.y) + LIFT[r.cover] + .08, [9, 0, 0]); })[0], p = pts[k - 1];
      if (last !== null && !(r.cover === 'earth' && sandy(o.x, o.y)) && !faint(r, o) && p.x >= x0 && p.x < x0 + s && p.y >= y0 && p.y < y0 + s) { const t = Math.floor(p.x / TILE) + '_' + Math.floor(p.y / TILE); if (!b.tiles.has(t)) b.tiles.set(t, []); b.i = b.tiles.get(t); b.join(first, last, 2); }
      last = first;
    });
  }
  return Object.entries(B).filter(([, b]) => b.tiles.size).map(([k, b]) => { b.i = [...b.tiles.values()].flat(); const m = b.mesh(farCover(...k.split(':'))); m.userData.tiles = b.tiles; return m; });
}
// Full roads around the walker, plain bands elsewhere; the nearest squares are built first.
const shown = new Map(), works = new Map(), SLICE = 5;
export function dressRoads(scene, chunks, x, y) {
  const far = (i, j) => Math.hypot(Math.max(0, Math.abs(x - (i + .5) * TILE) - TILE / 2), Math.max(0, Math.abs(y - (j + .5) * TILE) - TILE / 2)); let changed = false;
  for (const [k, t] of shown) if (far(t.i, t.j) > FULL + 60) { t.group.children.forEach(m => m.geometry.dispose()); scene.remove(t.group); shown.delete(k); decks.delete(deckKey(t.i, t.j)); changed = true; }
  const wanted = [], n = Math.ceil(FULL / TILE), I = Math.floor(x / TILE), J = Math.floor(y / TILE);
  for (let i = I - n; i <= I + n; i++) for (let j = J - n; j <= J + n; j++) if (far(i, j) < FULL && !shown.has(i + '_' + j)) wanted.push([far(i, j), i, j]);
  wanted.sort((a, b) => a[0] - b[0]);
  // The square underfoot and its neighbours at hand come at once; the others are built a little at a time.
  for (const [d, i, j] of wanted) {
    const k = i + '_' + j; if (!works.has(k)) works.set(k, tileWork(i, j)); const parts = advance(works.get(k), d < 25 ? Infinity : SLICE); if (!parts) break;
    works.delete(k); const group = new THREE.Group(); for (const m of parts) group.add(m); scene.add(group); shown.set(k, {i, j, group}); changed = true; if (d >= 25) break;
  }
  for (const c of chunks.values()) for (const m of c.parts?.children || []) if (m.userData.tiles && (changed || !m.userData.cut)) { m.userData.cut = true; reindex(m.geometry, [...m.userData.tiles].filter(([k]) => !shown.has(k)).flatMap(([, i]) => i)); }
}
