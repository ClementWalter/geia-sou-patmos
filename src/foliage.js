// Plants as models: scanned or grown wood, clumps of photographed foliage, their physical material in the wind, and flat views of them for the distance.
import {halved, opened} from './halves.js';
import * as THREE from 'three';
import {PHONE} from './spare.js';
import {hash, ramp, clock, eye, arrived} from './world.js';
import {get, texture} from './get.js';
import {fading, band, GRAIN} from './fade.js';

const BASE = new URL('../assets/models/plants/', import.meta.url).href, SMALL = matchMedia('(pointer: coarse)').matches;
// Tiles of the foliage sheet, four in a row, five rows.
export const TILE = Object.fromEntries(['olive', 'olive2', 'tamarisk', 'tamarisk2', 'pine', 'pine2', 'cypress', 'carob', 'spurge', 'twigs', 'thyme', 'grass', 'oats', 'fig', 'bougainvillea', 'eucalyptus', 'frond', 'agave', 'prickly', 'oleander'].map((k, i) => [k, i]));
const COLS = 4, ROWS = 5, PINE_BARK = 3;
const sheet = (file, colour, side) => { const t = texture(BASE + file, halved.leaves ? opened.then(() => arrived) : arrived, halved.leaves ? side : undefined); t.flipY = false; t.anisotropy = SMALL ? 2 : 8; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; };
let sheets; const sheetsOf = () => sheets ||= {leafC: sheet('foliage_c.webp', true, [1024, 1280]), leafN: sheet('foliage_n.webp', false, [1024, 1280]), barkC: sheet('bark_c.webp', true, [1024, 1024]), barkN: sheet('bark_n.webp', false, [1024, 1024])};

// --- Geometry ----------------------------------------------------------------
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
/* Gathers wood and foliage into one geometry. `look` per vertex: wood 1 or leaf 0, sway in the wind, light reaching it. */
export function sheaf() {
  const p = [], N = [], uv = [], look = [], idx = [];
  const vert = (v, m, U, W, bark, sway, lit) => { p.push(v.x, v.y, v.z); N.push(m.x, m.y, m.z); uv.push(U, W); look.push(bark, sway, lit); return p.length / 3 - 1; };
  const s = {
    get triangles() { return idx.length / 3; },
    /* One clump: a tile standing on its stem at `from`, bent over `steps` pieces, growing along `dir` (unit), `size` long; `normal` lights it as part of its crown. */
    card(from, dir, side, size, tile, normal, sway, lit, bow = .12, wide = 1, steps = 2) {
      const x0 = tile % COLS / COLS, y0 = Math.floor(tile / COLS) / ROWS, e = .003, rows = []; w.copy(side).cross(dir).normalize();
      for (let k = 0; k <= steps; k++) { const f = k / steps, bend = bow * size * f * f; rows.push([-1, 1].map(q => { a.copy(from).addScaledVector(dir, f * size).addScaledVector(side, q * size * .5 * wide).addScaledVector(w, bend); a.y -= bend * .8; return vert(a, normal, x0 + (e + (1 - 2 * e) * (q + 1) / 2) / COLS, y0 + (e + (1 - 2 * e) * (1 - f)) / ROWS, 0, sway * (.35 + .65 * f), lit * (.62 + .38 * f)); })); }
      for (let k = 0; k < steps; k++) idx.push(rows[k][0], rows[k][1], rows[k + 1][0], rows[k][1], rows[k + 1][1], rows[k + 1][0]);
    },
    /* A limb through points [Vector3, radius]; its bark runs up and down the tile, finer on thin wood. */
    limb(pts, sides, tile = PINE_BARK) {
      let base = -1, v = hash(p.length, 3), rise = 1; const tx = tile % 2 / 2, ty = Math.floor(tile / 2) / 2;
      pts.forEach(([at, r], k) => {
        c.copy(pts[Math.min(k + 1, pts.length - 1)][0]).sub(pts[Math.max(k - 1, 0)][0]).normalize(); u.set(1, 0, .3).cross(c).normalize(); w.copy(c).cross(u); if (k) { v += rise * at.distanceTo(pts[k - 1][0]) / Math.max(.45, 6 * r); if (v > 1 || v < 0) { rise = -rise; v = Math.max(0, Math.min(1, v)); } }
        const ring = p.length / 3; for (let q = 0; q <= sides; q++) { const t = q / sides * 6.2832; n.copy(u).multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)); a.copy(at).addScaledVector(n, r); vert(a, n, tx + (.02 + .96 * Math.abs(1 - 2 * q / sides)) / 2, ty + (.02 + .96 * v) / 2, 1, 0, .75); }
        if (k) for (let q = 0; q < sides; q++) idx.push(base + q, ring + q, base + q + 1, base + q + 1, ring + q, ring + q + 1); base = ring;
      });
    },
    // Scanned wood: arrays of a level of detail and its tile of bark.
    wood({pos, nor, uvs, tri}, tile, lit) {
      const first = p.length / 3, tx = tile % 2 / 2, ty = Math.floor(tile / 2) / 2; for (let k = 0; k < pos.length; k += 3) { a.fromArray(pos, k); n.fromArray(nor, k).normalize(); vert(a, n, tx + uvs[k / 3 * 2] / 2, ty + uvs[k / 3 * 2 + 1] / 2, 1, 0, lit(a)); } for (const i of tri) idx.push(first + i);
    },
    done() { const g = new THREE.BufferGeometry(); for (const [k, v, m] of [['position', p, 3], ['normal', N, 3], ['uv', uv, 2], ['look', look, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, m)); g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
  };
  return s;
}
const unit = (s, k) => { const z = 2 * hash(s, k, 71) - 1, t = 6.2832 * hash(s, k, 72), r = Math.sqrt(1 - z * z); return new THREE.Vector3(r * Math.cos(t), z, r * Math.sin(t)); };
/* Foliage of a crown from its clumps [middle, direction, spread]. Clumps take the light of the crown as a whole; those inside are dark.
   `steps` bends a card in so many pieces, `every` keeps one clump in so many, `grow` widens those kept, `faces` crosses that many cards, `rough` turns each clump's light its own way, `foot` is the light at the foot of the crown. */
function dress(s, clumps, tiles, {every = 1, grow = 1, faces = 2, reach = 2.7, droop = 0, sway = 1, bow = .12, rough = .28, wide = 1, steps = 2, foot = .62}) {
  const box = new THREE.Box3().setFromPoints(clumps.map(k => k[0])), mid = box.getCenter(new THREE.Vector3()), half = box.getSize(new THREE.Vector3()).multiplyScalar(.5).max(new THREE.Vector3(.1, .1, .1)); mid.y -= half.y * .25;
  clumps.forEach(([at, dir, spread], i) => {
    if (i % every) return; const size = spread * reach * grow * (.85 + .3 * hash(i, 5)), d = dir.clone().addScaledVector(unit(i, 1), .35); d.y -= droop * (.6 + .8 * hash(i, 6)); d.normalize();
    const out = at.clone().sub(mid).divide(half), depth = Math.min(1.1, out.length()), light = .3 + .7 * ramp(.3, 1, depth) * (foot + (1 - foot) * ramp(-.9, .5, out.y)), norm = out.divide(half).normalize().multiplyScalar(.85).addScaledVector(d, .25).addScaledVector(unit(i, 2), rough); norm.y += .22; norm.normalize();
    const from = at.clone().addScaledVector(d, -.5 * size), side = unit(i, 3).cross(d).normalize();
    for (let f = 0; f < faces; f++) { if (f) side.applyAxisAngle(d, Math.PI / faces); s.card(from, d, side, size, tiles[(i + f) % tiles.length], norm, sway * (.4 + .6 * depth), light, bow, wide, steps); }
  });
}
/* Grows wood by halves: each limb wanders, lifts or droops, and carries smaller ones. Returns limbs [[point, radius]...] by level and the clumps at their ends. */
function grow(o, seed) {
  let k = seed * 1000; const r = (lo = 0, hi = 1) => lo + (hi - lo) * hash(++k, seed, 88), limbs = [], clumps = [];
  const limb = (at, dir, len, rad, level) => {
    const L = o.levels[level], pts = [[at.clone(), rad]], d = dir.clone(), m = L.steps || 5, p = at.clone();
    for (let q = 1; q <= m; q++) { d.addScaledVector(unit(++k, seed), L.wander || .15); d.y += (L.lift || 0) / m; d.normalize(); p.addScaledVector(d, len / m); pts.push([p.clone(), rad * (1 - (1 - (L.taper || .35)) * q / m)]); }
    pts[m][1] *= .3; limbs.push([level, pts]); const next = o.levels[level + 1];
    if (!next) { const t = L.clump; for (let q = 0; q < (L.clumps || 2); q++) { const f = Math.min(m, Math.round(m * (1 - q * .38 / (L.clumps || 2) * 2))), at = pts[f][0].clone().addScaledVector(unit(++k, seed), t * (L.scatter || .35)); clumps.push([at, d.clone().addScaledVector(unit(++k, seed), .3).normalize(), t * r(.8, 1.2)]); } return; }
    for (let q = 0; q < next.n; q++) {
      const f = (next.from ?? .35) + (1 - (next.from ?? .35)) * (q + r(.2, .8)) / next.n, i = Math.min(m - 1, Math.floor(f * m)), at = pts[i][0].clone().lerp(pts[i + 1][0], f * m - i), turn = q * 2.4 + r(0, .9);
      c.copy(pts[i + 1][0]).sub(pts[i][0]).normalize(); const s1 = new THREE.Vector3(1, .01, .2).cross(c).normalize(), s2 = c.clone().cross(s1), open = next.open * r(.8, 1.2), go = c.clone().multiplyScalar(Math.cos(open)).addScaledVector(s1, Math.sin(open) * Math.cos(turn)).addScaledVector(s2, Math.sin(open) * Math.sin(turn));
      limb(at, go.normalize(), len * next.len * (next.shape ? next.shape(f) : 1) * r(.75, 1.2), pts[i][1] * (next.thick || .55), level + 1);
    }
  };
  for (let q = 0; q < (o.trunks || 1); q++) { const t = q * 2.4 + seed, l = o.lean || .06; limb(new THREE.Vector3(.12 * Math.cos(t) * (o.trunks > 1), -.15, .12 * Math.sin(t) * (o.trunks > 1)), new THREE.Vector3(l * Math.cos(t), 1, l * Math.sin(t)).normalize(), o.height * r(.85, 1.1), o.radius * r(.8, 1.1), 0); }
  // A dome: tufts all over a rounded crown, those outside it left out; `lobes` swell and dent its outline, `hang` lets the tufts of its rim and underside droop; none points straight out, where its cards would be seen by their edge, and one in four lies deeper, a dark layer that stops the light.
  if (o.dome) {
    // `heads` [x, y, z, size], in shares of the dome, are smaller domes grown into each other: a broken outline.
    const {n, y, wide, tall, clump, lobes = .16, hang = 0, heads = () => [[0, 0, 0, 1]]} = o.dome, tops = heads(seed), area = tops.reduce((a, h) => a + h[3] ** 2, 0), inside = clumps.filter(([p]) => Math.hypot(p.x / wide, (p.y - y) / tall, p.z / wide) < .9); clumps.length = 0; clumps.push(...inside);
    for (const top of tops) for (let q = 0, m = Math.round(n * top[3] ** 2 / area); q < m; q++) { const v = 1 - 1.72 * (q + .5) / m, w = Math.sqrt(1 - v * v), t = q * 2.39996, d = new THREE.Vector3(w * Math.cos(t), v, w * Math.sin(t)), f = (hang && q % 4 === 1 ? .55 : .8 + .14 * hash(q, seed, 89)) * (1 + lobes * (Math.sin(3.1 * d.x + seed) + Math.sin(4.3 * d.z + 2 * seed + 2 * d.y) + Math.sin(5.2 * d.y + 3 * d.x + seed)) / 1.6); const [X, Y, Z] = [d.x, d.y, d.z].map((e, i) => top[i] + e * f * top[3]); if (tops.some(h => h !== top && Math.hypot(X - h[0], Y - h[1], Z - h[2]) < .62 * h[3])) continue; clumps.push([new THREE.Vector3(X * wide, y + Y * tall, Z * wide), d.clone().add(new THREE.Vector3(0, hang && hash(q, seed, 90) < .9 - v ? -hang : hang || .55, 0)).normalize(), clump * r(.8, 1.2)]); }
  }
  // A tuft with few others around it would hang in the air; those of a dome lie side by side on its surface, and none may miss there.
  // A cell is one number, 10 bits for each axis: no tree is 512 cells wide.
  const cells = new Map(), side = .14 * o.height, cell = p => (Math.round(p.x / side) + 512) * 1048576 + (Math.round(p.y / side) + 512) * 1024 + Math.round(p.z / side) + 512; for (const [p] of clumps) { const k = cell(p); cells.set(k, (cells.get(k) || 0) + 1); }
  const company = p => { const k = cell(p); let n = 0; for (let i = -1048576; i <= 1048576; i += 1048576) for (let j = -1024; j <= 1024; j += 1024) for (let l = -1; l <= 1; l++) n += cells.get(k + i + j + l) || 0; return n; };
  return {limbs, clumps: clumps.length > 600 && !o.dome ? clumps.filter(([p]) => company(p) > .012 * clumps.length) : clumps};
}
const GROWN = {
  // Aleppo pine: bare leaning trunk, crooked limbs, dense dark tufts of upright needles.
  pine: {o: {height: 6.2, radius: .19, lean: .16, levels: [{wander: .1, steps: 7, taper: .3}, {n: 11, from: .34, open: 1.15, len: .46, lift: .75, wander: .16, thick: .5, shape: f => 1.25 - .75 * f}, {n: 7, from: .2, open: .8, len: .42, lift: .5, clump: .14, clumps: 32, scatter: 1.5}]}, tiles: ['pine', 'pine2'], bark: 3, more: {far: {every: 15, grow: 3.1}, steps: 1, faces: 1, reach: 2.3, droop: -.5, rough: .3, wide: 1.1, bow: .2}, seeds: [1, 2]},
  pineYoung: {o: {height: 4.4, radius: .11, lean: .1, levels: [{wander: .06, steps: 6, taper: .25}, {n: 15, from: .12, open: 1.1, len: .42, lift: .6, wander: .12, thick: .45, shape: f => 1.3 - f}, {n: 5, from: .25, open: .75, len: .45, lift: .4, clump: .12, clumps: 24, scatter: 1.3}]}, tiles: ['pine', 'pine2'], bark: 3, more: {far: {every: 15, grow: 3.1}, steps: 1, faces: 1, reach: 2.3, droop: -.5, rough: .3, wide: 1.1, bow: .2}, seeds: [3]},
  // A pine of the windy slopes: low and broad, its boughs down to the ground.
  pineLow: {o: {height: 2, radius: .1, lean: .45, trunks: 3, levels: [{wander: .16, steps: 6, lift: .3, taper: .3}, {n: 9, from: .08, open: 1.1, len: .75, lift: .5, wander: .16, thick: .5, shape: f => 1.3 - .7 * f}, {n: 6, from: .2, open: .8, len: .45, lift: .4, clump: .13, clumps: 17, scatter: 1.7}]}, tiles: ['pine', 'pine2'], bark: 3, more: {far: {every: 14, grow: 3.2}, steps: 1, faces: 1, reach: 2.4, droop: -.5, rough: .3, wide: 1.1, bow: .2}, seeds: [18]},
  // An old pine of a churchyard at its real height: a dense head from low on the trunk, in tiers.
  pineOld: {o: {height: 11, radius: .26, lean: .05, levels: [{wander: .05, steps: 9, taper: .2}, {n: 26, from: .16, open: 1.15, len: .36, lift: .55, wander: .12, thick: .4, shape: f => 1.25 - .85 * f}, {n: 7, from: .25, open: .8, len: .42, lift: .4, clump: .19, clumps: 34, scatter: 1.7}]}, tiles: ['pine', 'pine2'], bark: 3, more: {far: {every: 16, grow: 3}, steps: 1, faces: 1, reach: 2.3, droop: -.4, rough: .3, wide: 1.1, bow: .15}, seeds: [17]},
  // Tamarisk: a fan of bare trunks under a round crown of fine upright shoots.
  tamarisk: {o: {height: 2.3, radius: .1, lean: .8, trunks: 5, levels: [{wander: .14, steps: 6, lift: .5, taper: .45}, {n: 5, from: .5, open: .8, len: .6, lift: .3, wander: .2, thick: .6}, {n: 5, from: .2, open: .8, len: .6, lift: .35, clump: .13, clumps: 22, scatter: 1.3}]}, tiles: ['tamarisk', 'tamarisk2'], bark: 2, more: {far: {every: 14, grow: 3}, steps: 1, faces: 1, reach: 2.1, droop: .1, bow: .35, sway: 1.5, wide: .8}, seeds: [4, 5]},
  // An old tamarisk of the beaches: branches above the head of a walker, a broad crown over the sand.
  tamariskTall: {o: {height: 3.5, radius: .14, lean: .5, trunks: 1, levels: [{wander: .3, steps: 7, lift: .2, taper: .55}, {n: 9, from: .62, open: .9, len: .72, lift: .6, wander: .24, thick: .6}, {n: 8, from: .2, open: .9, len: .5, lift: .15, clump: .15, clumps: 34, scatter: 1.7}]}, tiles: ['tamarisk', 'tamarisk2'], bark: 2, more: {far: {every: 14, grow: 3.1}, steps: 1, faces: 1, reach: 2.4, droop: .6, bow: .3, sway: 1.5, wide: .75}, seeds: [10]},
  // A sheltered tamarisk: a dense round crown that hides most of its trunks.
  tamariskRound: {o: {height: 2, radius: .16, lean: .5, trunks: 4, dome: {n: 1080, y: 2.75, wide: 2.1, tall: 2.45, clump: .17, lobes: .14, hang: .85}, levels: [{wander: .14, steps: 6, lift: .4, taper: .45}, {n: 6, from: .35, open: .95, len: .7, lift: .3, wander: .2, thick: .6}, {n: 3, from: .3, open: .8, len: .4, lift: .2, clump: .3, clumps: 1}]}, tiles: ['tamarisk', 'tamarisk2'], bark: 2, more: {far: {every: 7, grow: 2.6}, faces: 1, reach: 1.95, droop: .35, bow: .35, sway: 1.3, rough: .22, wide: .85}, seeds: [11]},
  // An old tamarisk in the open: six heads of unequal size and height, leaves almost to the sand, dark below.
  tamariskHeads: {o: {height: 2, radius: .17, lean: .6, trunks: 4, dome: {n: 1500, y: 2.75, wide: 2.1, tall: 2.45, clump: .165, lobes: .12, hang: .85, heads: seed => [[0, .16, 0, .7], ...[0, 1, 2, 3, 4].map(k => { const q = n => hash(k, seed, n), A = 1.2566 * k + .7 * q(61), d = .46 + .16 * q(62); return [d * Math.cos(A), [-.3, .3, -.42, .12, -.2][k] + .16 * (q(63) - .5), d * Math.sin(A), .4 + .2 * q(64)]; })]}, levels: [{wander: .14, steps: 6, lift: .4, taper: .45}, {n: 6, from: .35, open: .95, len: .7, lift: .3, wander: .2, thick: .6}, {n: 3, from: .3, open: .8, len: .4, lift: .2, clump: .3, clumps: 1}]}, tiles: ['tamarisk', 'tamarisk2'], bark: 2, more: {far: {every: 7, grow: 2.6}, faces: 1, reach: 1.95, droop: .35, bow: .35, sway: 1.3, rough: .22, wide: .85, foot: .42}, seeds: [21, 22]},
  cypress: {o: {height: 7.6, radius: .13, lean: .01, levels: [{wander: .015, steps: 8, taper: .12}, {n: 64, from: .05, open: .5, len: .15, lift: 1.2, wander: .1, thick: .3, steps: 3, shape: f => 1.15 * Math.min(1, 6 * f) * (1.08 - f * .85), clump: .3, clumps: 2}]}, tiles: ['cypress'], bark: 3, more: {reach: 3.2, bow: 0, sway: .6}, seeds: [6]},
  // A carob: short stout trunk, a broad dense dark crown of small leaves.
  carob: {o: {height: 2.1, radius: .15, lean: .3, trunks: 2, levels: [{wander: .18, steps: 6, taper: .6}, {n: 9, from: .5, open: .8, len: .85, lift: .9, wander: .22, thick: .6}, {n: 9, from: .25, open: .85, len: .46, lift: .5, wander: .2, clump: .095, clumps: 15, scatter: 2.3}]}, tiles: ['carob'], bark: 2, more: {far: {every: 22, grow: 3.8}, steps: 1, faces: 1, reach: 2.5, bow: .3, rough: .28, wide: 1.1, droop: -.35}, seeds: [15, 16]},
  fig: {o: {height: 1.7, radius: .12, lean: .45, trunks: 3, levels: [{wander: .2, steps: 5, lift: .2}, {n: 5, from: .35, open: .9, len: .7, lift: .4, thick: .6}, {n: 4, from: .3, open: .8, len: .5, lift: .3, clump: .3, clumps: 2}]}, tiles: ['fig'], bark: 2, more: {reach: 2.6}, seeds: [7]},
  eucalyptus: {o: {height: 9, radius: .25, lean: .07, levels: [{wander: .07, steps: 8, taper: .3}, {n: 10, from: .3, open: .65, len: .42, lift: .5, thick: .5, shape: f => 1.2 - .5 * f}, {n: 6, from: .3, open: .7, len: .42, lift: -.1, clump: .5, clumps: 3}]}, tiles: ['eucalyptus'], bark: 2, more: {reach: 2.8, droop: .8, bow: .3, sway: 1.6}, seeds: [8]},
  // A lentisk: a dense dark cushion of small leaves down to the ground.
  mastic: {o: {height: .5, radius: .035, lean: .9, trunks: 5, dome: {n: 140, y: .42, wide: 1, tall: .68, clump: .18}, levels: [{wander: .2, steps: 4, lift: .3, taper: .5}, {n: 3, from: .3, open: .8, len: .7, lift: .3, thick: .6, steps: 3, clump: .14, clumps: 1}]}, tiles: ['carob', 'olive2'], bark: 2, more: {reach: 2.2, bow: .2, sway: .5, rough: .2}, seeds: [13, 14]},
  // The shade tree of the square: one stout trunk under a dense round crown.
  ficus: {o: {height: 2.6, radius: .24, lean: .05, dome: {n: 260, y: 4.1, wide: 2.55, tall: 2.1, clump: .36}, levels: [{wander: .06, steps: 6, taper: .7}, {n: 9, from: .7, open: .8, len: .75, lift: .5, wander: .2, thick: .55}, {n: 4, from: .3, open: .8, len: .5, lift: .3, clump: .3, clumps: 1}]}, tiles: ['carob'], bark: 2, more: {reach: 2.3, bow: .3, rough: .15, wide: 1.15}, seeds: [12]},
  oleander: {o: {height: .9, radius: .04, lean: .5, trunks: 6, levels: [{wander: .1, steps: 4, lift: .4}, {n: 4, from: .3, open: .5, len: .8, lift: .5, thick: .6, clump: .3, clumps: 3}]}, tiles: ['oleander'], bark: 2, more: {reach: 2.7}, seeds: [9]},
};
const SCANNED = {olive1: ['olive', 'olive2'], olive2: ['olive', 'olive2']};
const scanMore = {olive1: {reach: 3, sway: 1}, olive2: {reach: 3, sway: 1}};

// Growth of the clumps of a light model beyond its own `grow`, so that its crown fills as much of the picture as that of the full one, measured from eight sides at 34 m.
const LIKE = {olive1: 1.5, olive2: 1.5, pineYoung: 1.15, pineOld: 1.25, tamarisk: 1.1, tamariskTall: 1.45, tamariskRound: 1.15, carob: 1.15, fig: 1.1, eucalyptus: 1.15, mastic: 1.8, ficus: 1.22, oleander: .85};
// Cells of height and bearing of the envelope of a crown, and the share of the leaves of a cell it holds: the farthest tips stand
// clear of the edge the eye sees.
const HEIGHTS = 16, SECTORS = 16, HELD = .85;
/* Draws the leaves of a light model inside the crown of the full one, else they show around it as dots while one fades into the other. */
export function fit(near, far) {
  const of = g => [g.attributes.position.array, g.attributes.look.array], [p, seen] = of(near), [q, light] = of(far), cells = Array.from({length: HEIGHTS * SECTORS}, () => []); let low = 1e9, high = -1e9;
  for (let i = 0; i < p.length; i += 3) if (!seen[i]) { low = Math.min(low, p[i + 1]); high = Math.max(high, p[i + 1]); }
  const row = y => Math.max(0, Math.min(HEIGHTS - 1, Math.floor((y - low) / (high - low) * HEIGHTS))), col = (x, z) => Math.floor((Math.atan2(z, x) / 6.2832 + .5) * SECTORS) % SECTORS;
  for (let i = 0; i < p.length; i += 3) if (!seen[i]) { cells[row(p[i + 1]) * SECTORS + col(p[i], p[i + 2])].push(Math.hypot(p[i], p[i + 2])); }
  const R = cells.map(c => c.sort((a, b) => a - b)[Math.floor(HELD * (c.length - 1))] || 0);
  // A cell without leaves takes the nearest one above or below on its bearing.
  const edge = (h, c) => { for (let d = 0; d < HEIGHTS; d++) { const r = Math.max(R[(h - d) * SECTORS + c] || 0, R[(h + d) * SECTORS + c] || 0); if (r) return r; } return 0; };
  for (let i = 0; i < q.length; i += 3) if (!light[i]) { q[i + 1] = Math.max(low, Math.min(high, q[i + 1])); const r = Math.hypot(q[i], q[i + 2]), k = Math.min(1, edge(row(q[i + 1]), col(q[i], q[i + 2])) / r); q[i] *= k; q[i + 2] *= k; }
  far.computeBoundingSphere(); far.computeBoundingBox(); return far;
}
// Both levels of a model; `far` keeps one clump of the full one in so many, larger.
function build(name, clumps, tiles, more, wood) { return [0, 1].map(far => { const s = sheaf(); wood(s, far); dress(s, clumps, tiles, {...more, ...(far ? {every: 4, faces: 1, ...more.far, grow: (more.far?.grow ?? 1.8) * (LIKE[name] ?? 1)} : {})}); return s.done(); }); }
// A bough of a domed crown ends where it would leave the leaves or come down to the sand: bare, it stands across the way like a
// stake. What grew from the part cut off goes with it. Limbs come parents first.
const seg = new THREE.Line3(), near = new THREE.Vector3();
function within({y, wide, tall}, limbs) {
  const out = [], outside = p => p.y < .6 || Math.hypot(p.x / wide, (p.y - y) / tall, p.z / wide) > .8;
  const held = (at, level) => out.some(([l, pts]) => l === level - 1 && pts.some(([p], k) => k && seg.set(pts[k - 1][0], p).closestPointToPoint(at, true, near).distanceTo(at) < .01));
  for (const [level, pts] of limbs) {
    if (!level) { out.push([level, pts]); continue; }
    const n = pts.findIndex(([p], k) => k && outside(p)), kept = n < 0 ? pts : pts.slice(0, n).map(([p, r], k) => [p, k === n - 1 ? .4 * r : r]);
    if (kept.length > 1 && held(pts[0][0], level)) out.push([level, kept]);
  }
  return out;
}
function grown(name, {o, tiles, bark, more, seeds}) {
  return seeds.map(q => { const {limbs, clumps} = grow(o, q), kept = o.dome?.hang ? within(o.dome, limbs) : limbs; return build(name, clumps, tiles.map(k => TILE[k]), more, (s, far) => { for (const [level, pts] of kept) if (level < (far ? o.levels.length - 1 : 3)) s.limb(far ? pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1) : level > 1 ? [pts[0], pts[2] || pts[1], pts[pts.length - 1]] : pts, far ? 4 : [8, 5, 3][level], bark); }); });
}
function scanned(name, doc, bin) {
  const e = doc[name], get = (T, [start, size]) => new T(bin, start, size), rows = get(Float32Array, e.cards), clumps = [];
  for (let k = 0; k < rows.length; k += 7) clumps.push([new THREE.Vector3().fromArray(rows, k), new THREE.Vector3().fromArray(rows, k + 3), rows[k + 6]]);
  return build(name, clumps, SCANNED[name].map(k => TILE[k]), scanMore[name], (s, far) => { const l = e.wood[far]; s.wood({pos: Array.from(get(Int16Array, l.p), v => v / 32767 * e.size), nor: Array.from(get(Int8Array, l.n)), uvs: Array.from(get(Uint16Array, l.t), v => v / 65535), tri: get(Uint16Array, l.i)}, e.tile ?? 2, p => .55 + .4 * ramp(e.top * .75, e.top * .2, p.y)); });
}
// A date palm: ringed trunk, an open head of arching fronds with sky between them, dry ones hanging along the trunk above the stubs of cut ones.
const palm = () => [[0, 1].map(far => {
  const s = sheaf(), H = 4.6, m = far ? 26 : 54, at = new THREE.Vector3(.25, H, 0); s.limb(Array.from({length: far ? 3 : 24}, (_, k, q = k / (far ? 2 : 23)) => [new THREE.Vector3(.25 * q * q, -.1 + H * q, 0), .25 - .05 * q + (far ? 0 : .055 * (k % 2) + .02 * hash(k, 91)) + (q > .85 ? .08 : 0)]), far ? 5 : 9, 0);
  const frond = (t, A, long, tile, wide, bow, lit) => {
    const d = new THREE.Vector3(Math.cos(A) * Math.cos(t), Math.sin(t), Math.sin(A) * Math.cos(t)), side = new THREE.Vector3(Math.sin(A), 0, -Math.cos(A)), norm = d.clone().multiplyScalar(.5).add(up).normalize();
    // The leaflets of a frond stand in a V along its rib.
    for (const q of far ? [0] : [-.7, .7]) s.card(at, d, side.clone().applyAxisAngle(d, q), long, tile, norm, .8, lit, bow, wide, far ? 2 : 6);
  };
  // Young fronds stand, old ones sink below the level of the head; no two alike in length or bend.
  for (let k = 0; k < m; k++) { const f = k / m, t = 1.42 - 1.7 * f ** 1.15 + .3 * (hash(k, 94) - .5); frond(t, k * 2.4 + .7 * (hash(k, 95) - .5), 2.1 + .85 * hash(k, 97), TILE.frond, far ? .36 : .25, .22 + .5 * Math.cos(t) * (.6 + .8 * hash(k, 96)), .42 + .5 * ramp(-.5, .9, t)); }
  for (let k = 0; k < (far ? 10 : 30); k++) frond(-.75 - .75 * hash(k, 98), k * 2.4 + 1, 1.3 + .8 * hash(k, 99), TILE.oats, .3, .12, .7 + .3 * hash(k, 93));
  // Stubs of cut fronds round the top of the trunk.
  if (!far) for (let k = 0; k < 22; k++) { const A = k * 2.4, y = H - .12 - .05 * k, x = .25 * (y / H) ** 2, go = new THREE.Vector3(Math.cos(A), .9, Math.sin(A)); s.limb([[new THREE.Vector3(x, y, 0).addScaledVector(go, .12), .045], [new THREE.Vector3(x, y, 0).addScaledVector(go, .2 + .14 * hash(k, 92)), .026]], 4, 0); }
  return s.done();
})];
// A bougainvillea on a wall, 2.6 m high: bare stems from the ground, a flat crown hanging from its top. The wall is behind, towards -z.
const climber = () => [[0, 1].map(far => {
  const s = sheaf(), clumps = [];
  for (let k = 0; k < 3; k++) s.limb(Array.from({length: far ? 4 : 10}, (_, i, q = i / (far ? 3 : 9)) => [new THREE.Vector3((k - 1) * .5 * q * q + .07 * Math.sin(q * 7 + k * 2.1), -.15 + (2.45 - .3 * (k % 2)) * q, .05 * Math.cos(q * 8 + k * 2.1)), .045 - .024 * q - .006 * k]), far ? 4 : 6, 0);
  for (let k = 0; k < 64; k++) { const A = k * 2.39996, f = Math.sqrt((k + .5) / 64), x = .8 * f * Math.cos(A), y = 2.2 + (Math.sin(A) > 0 ? .4 : .62 * (.45 + .55 * hash(k, 91))) * f * Math.sin(A), z = .06 + .26 * Math.sqrt(1 - f * f) * (.6 + .4 * hash(k, 92)); clumps.push([new THREE.Vector3(x, y, z), new THREE.Vector3(.5 * x, -.35 + .5 * hash(k, 93), .75).normalize(), .13]); }
  dress(s, clumps, [TILE.bougainvillea, TILE.bougainvillea, TILE.fig], {reach: 2.7, droop: .35, bow: .3, sway: .7, ...(far ? {every: 3, grow: 1.6, faces: 1} : {})}); return s.done();
})];
// The same behind a low wall whose crest is 1.9 m high, .1 to .5 m in front of the stems: its crown lies on the crest and hangs over, towards +z.
const spill = () => [[0, 1].map(far => {
  const s = sheaf(), clumps = [];
  for (let k = 0; k < 3; k++) s.limb(Array.from({length: far ? 4 : 8}, (_, i, q = i / (far ? 3 : 7)) => [new THREE.Vector3((k - 1) * .4 * q * q, -.15 + 2.35 * q, .3 * q * q * q), .05 - .025 * q]), far ? 4 : 6, 0);
  for (let k = 0; k < 130; k++) {
    const x = .95 * (2 * ((k * .618034) % 1) - 1), rim = Math.sqrt(1 - .8 * x * x), f = hash(k, 95), hang = k % 5 > 2, y = hang ? 1.95 - .75 * rim * f : 2.02 + .42 * rim * Math.sin(3.1416 * f), z = hang ? .66 + .12 * hash(k, 96) : -.2 + .95 * f;
    clumps.push([new THREE.Vector3(x, y, z), new THREE.Vector3(.4 * x, hang ? -.5 : .5, hang ? .6 : .9 * f - .1).normalize(), .13]);
  }
  dress(s, clumps, [TILE.bougainvillea, TILE.bougainvillea, TILE.fig], {reach: 2.7, droop: .3, bow: .3, sway: .8, ...(far ? {every: 3, grow: 1.6, faces: 1} : {})}); return s.done();
})];
// Cushions, tufts and succulents: cards standing on the ground around a middle; `open` is how far they lean outwards.
// `dome` closes a cushion: most cards lie on it like shingles, the others stand out of it.
function pad({tiles, near, far, size, open = 1.2, foot = .3, flat = 1, bow = .1, wide = 1, sway = .5, dome = 0}) {
  return [[near, far].map((m, l) => {
    const s = sheaf(), step = Math.max(1, Math.floor(near / m)); for (let q = 0; q < m; q++) {
      // A light pad has some of the cards of the full one, in the same places, of each kind a share.
      const k = l ? Math.min(near - 1, q * step + q % Math.min(4, step)) : q, f = (k + .5) / near, t = open * Math.sqrt(f) * (.85 + .3 * hash(k, 41)), A = k * 2.4 + hash(k, 42), d = new THREE.Vector3(Math.cos(A) * Math.sin(t), Math.cos(t) * flat, Math.sin(A) * Math.sin(t)), full = d.length() * size * (.85 + .25 * hash(k, 43)) * (dome ? 1 + .13 * Math.sin(2 * A + 1) + .1 * Math.sin(3 * A + 5 * t) : 1), len = full * (1 - dome) * (l ? 1.2 : 1); d.normalize();
      const at = new THREE.Vector3(Math.cos(A), 0, Math.sin(A)).multiplyScalar(foot * Math.sqrt(f)); at.y = -.06; at.addScaledVector(d, full * dome); const side = l || k % 3 ? new THREE.Vector3(-Math.sin(A), 0, Math.cos(A)).applyAxisAngle(d, .9 * (hash(k, 44) - .5)) : unit(k, 9).cross(d).normalize(), norm = d.clone().multiplyScalar(.8).addScaledVector(up, .45).addScaledVector(unit(k, 8), .25).normalize();
      if (dome && k % 4) { const lay = l ? 1 : .74, rise = new THREE.Vector3(-Math.cos(A) * Math.cos(t), Math.sin(t), -Math.sin(A) * Math.cos(t)).multiplyScalar(.9).addScaledVector(d, .42).normalize(); at.copy(d).multiplyScalar(full * .8).addScaledVector(rise, -.5 * lay * size); at.y = Math.max(at.y, -.12 * size); s.card(at, rise, new THREE.Vector3(-Math.sin(A), 0, Math.cos(A)).applyAxisAngle(d, .5 * (hash(k, 44) - .5)), lay * size, tiles[k % tiles.length], norm, sway, .5 + .3 * ramp(1.5, .4, t) + .2 * hash(k, 45), .1, 1.15); continue; }
      s.card(at, d, side, len, tiles[k % tiles.length], norm, sway, .72 + .28 * hash(k, 45), bow, wide * (l ? 1.3 : 1));
    } return s.done();
  })];
}
const LOW = {
  spurge: () => pad({tiles: [TILE.spurge], near: 60, far: 16, size: 1.05, open: 1.5, foot: .15, flat: .95, dome: .42, wide: 1.1}),
  twigs: () => pad({tiles: [TILE.twigs], near: 34, far: 11, size: 1.05, open: 1.45, foot: .15, flat: .95, dome: .25, wide: 1.1}),
  thyme: () => pad({tiles: [TILE.thyme, TILE.thyme, TILE.spurge], near: 60, far: 16, size: 1.05, open: 1.5, foot: .15, flat: .9, dome: .4, wide: 1.1}),
  grass: () => pad({tiles: [TILE.grass, TILE.oats], near: 7, far: 3, size: 1, open: .5, foot: .35, bow: .05, sway: 1.6}),
  oats: () => pad({tiles: [TILE.oats], near: 5, far: 2, size: 1.2, open: .35, foot: .3, sway: 2}),
  agave: () => pad({tiles: [TILE.agave], near: 26, far: 12, size: 1.2, open: 1.35, foot: .12, bow: -.18, wide: .9, sway: 0}),
  prickly: () => pad({tiles: [TILE.prickly], near: 12, far: 5, size: 1.3, open: .75, foot: .5, bow: 0, sway: 0}),
  bougainvillea: () => pad({tiles: [TILE.bougainvillea], near: 40, far: 14, size: 1, open: 1.5, foot: .5, bow: .4}),
  ivy: () => pad({tiles: [TILE.fig, TILE.eucalyptus], near: 26, far: 9, size: .8, open: 1.4, foot: .4, bow: .35}),
};
// Species to models. Each model: {near, far, radius of the crown, height, row on the sheet of flat views}.
export const models = {}; const SPECIES = {olive: ['olive1', 'olive2']};
let started, ready = false; export const isReady = () => ready;
/* Loads the scans and grows the rest, once; `low` gives the models of the low plants of the hills, kept as `low_` and their name. */
export function loadModels(low = {}) {
  return started ||= (async () => {
    sheetsOf(); const [doc, bin] = await Promise.all([get(BASE + 'trees.json').then(r => r.json()), get(BASE + 'trees.bin').then(r => r.arrayBuffer())]); let row = 0;
    const keep = (k, list) => { (models[k] ||= []).push(...list.map(([near, far]) => { if (!(k in LOW) && !k.startsWith('low_')) fit(near, far); const B = near.boundingBox, S = B.getSize(new THREE.Vector3()); return {near, far, radius: Math.max(.2, (S.x + S.z) / 4), height: B.max.y, row: row++}; })); }, rest = () => new Promise(r => setTimeout(r));
    for (const k in SPECIES) for (const q of SPECIES[k]) { keep(k, [scanned(q, doc, bin)]); await rest(); }
    for (const k in GROWN) { keep(k, grown(k, GROWN[k])); await rest(); } keep('palm', palm()); keep('climber', climber()); keep('spill', spill()); for (const k in LOW) keep(k, LOW[k]()); for (const k in low) { keep('low_' + k, low[k]()); await rest(); } ready = true;
  })();
}

// --- Material ----------------------------------------------------------------
const WIND = `
  #ifdef USE_INSTANCING
  { vec3 root = (modelMatrix * instanceMatrix[3]).xyz; float gust = 0.55 + 0.45 * sin(uTime * 0.6 + root.x * 0.03 + root.z * 0.021), beat = uTime * 1.9 + root.x * 0.7 + root.z * 0.9;
    transformed += look.y * gust * (0.012 + 0.012 * position.y) * vec3(sin(beat + position.y * 1.3), 0.35 * sin(beat * 1.7 + position.x * 5.0), cos(beat * 0.83 + position.z * 2.0)) + look.y * 0.006 * sin(uTime * 7.0 + position.x * 23.0 + position.z * 19.0); }
  #endif
`;
// Colour of the wood or the leaf; small far leaves keep their share of the sheet.
const PICK = `
  vec4 leafC = texture2D(map, vMapUv, -0.7); vec3 barkC = texture2D(uBarkC, vMapUv).rgb; bool wood = vLook.x > 0.5;
  { vec2 q = vMapUv * ${halved.leaves ? 'vec2(textureSize(map, 0))' : 'vec2(2048.0, 2560.0)'}; float lod = 0.5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q)))); leafC.a *= 1.0 + 0.12 * max(0.0, lod); }
  diffuseColor *= wood ? vec4(barkC, 1.0) : leafC;
`;
// Leaves let some of the sun through and shine a little.
const THROUGH = `
void RE_Direct_Leaf(const in IncidentLight directLight, const in vec3 p, const in vec3 nn, const in vec3 v, const in vec3 cc, const in PhysicalMaterial material, inout ReflectedLight r) {
  RE_Direct_Physical(directLight, p, nn, v, cc, material, r);
  float back = saturate(0.35 - 0.65 * dot(nn, directLight.direction)), glow = pow(saturate(dot(-v, directLight.direction)), 4.0); r.directDiffuse += leafy * (0.42 * back + 0.5 * glow) * directLight.color * BRDF_Lambert(material.diffuseColor) * vec3(1.15, 1.2, 0.6);
}
#undef RE_Direct
#define RE_Direct RE_Direct_Leaf
`;
const hook = (m, f, key) => { m.onBeforeCompile = f; m.customProgramCacheKey = () => key; return m; };
let mats;
/* Material of the models and the one that casts their shadows; both fade where `band` is set on a mesh. */
export function plantMaterial() {
  if (mats) return mats; const {leafC, leafN, barkC, barkN} = sheetsOf(), shared = s => Object.assign(s.uniforms, {uBarkC: {value: barkC}, uBarkN: {value: barkN}, uTime: clock});
  const vertex = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 look; varying vec3 vLook; uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLook = look;' + WIND); };
  const m = hook(new THREE.MeshStandardMaterial({map: leafC, normalMap: leafN, side: THREE.DoubleSide, alphaTest: .42, roughness: .72, metalness: 0}), s => {
    shared(s); vertex(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLook; uniform sampler2D uBarkC, uBarkN; float leafy = 1.0;').replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>' + THROUGH)
      .replace('#include <map_fragment>', PICK + 'leafy = wood ? 0.0 : 1.0;\nif (' + GRAIN + ' > smoothstep(0.35, 0.7, length(vViewPosition))) discard;')
      .replace('#include <color_fragment>', '#ifdef USE_COLOR\nif (!wood) diffuseColor.rgb *= vColor;\n#endif')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal), nonPerturbedNormal = normal; mat3 tbn = getTangentFrame(-vViewPosition, normal, vNormalMapUv); vec3 leafN = texture2D(normalMap, vNormalMapUv).xyz, barkN = texture2D(uBarkN, vNormalMapUv).xyz;')
      .replace('#include <normal_fragment_maps>', '{ vec3 t = (wood ? barkN : leafN) * 2.0 - 1.0; t = vec3(t.x, -t.y, wood ? t.z : 0.75) * vec3(wood ? 1.4 : 0.8, wood ? 1.4 : 0.8, 1.0); normal = normalize(tbn * t); }')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = wood ? 0.95 : roughness;')
      .replace('#include <aomap_fragment>', '{ float shade = vLook.z * (wood ? 1.0 : 0.45 + 0.55 * leafN.z); reflectedLight.indirectDiffuse *= wood ? vec3(shade) : vec3(1.08, 1.04, 0.86) * (0.5 + shade); reflectedLight.indirectSpecular *= shade * 0.5; reflectedLight.directDiffuse *= 0.35 + 0.65 * shade; reflectedLight.directSpecular *= wood ? shade : 0.25 * shade; }');
  }, 'plant');
  const d = hook(new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map: leafC, alphaTest: .42, side: THREE.DoubleSide}), s => { shared(s); vertex(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLook; uniform sampler2D uBarkC;').replace('#include <map_fragment>', PICK); }, 'plantDepth');
  return mats = {m: fading(m), d: fading(d)};
}

// --- Flat views for the distance ---------------------------------------------
// Each model seen from eight sides at two heights: colour (square root, times opacity) and normal in the space of the model.
const VIEWS = 8, LIFT = [.1, .85], CELL = SMALL ? 64 : 128; export const ROWN = 45;
let flat;
const flatSheet = () => { if (flat) return flat; const o = {minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: true, anisotropy: 4}, W = VIEWS * 2 * CELL, H = ROWN * CELL; return flat = {c: new THREE.WebGLRenderTarget(W, H, o), n: new THREE.WebGLRenderTarget(W, H, o), frames: Array.from({length: ROWN}, () => new THREE.Vector4(1, 0, 0, 0)), drawn: false}; };
/* Gives back the depth of a target that is not drawn into again; its picture stays. The buffer leaves the card only while the target is bound. */
export function flatten(renderer, rt) { const held = renderer.properties.get(rt); renderer.setRenderTarget(rt); renderer.getContext().deleteRenderbuffer(held.__webglDepthbuffer); held.__webglDepthbuffer = null; }
/* Draws the flat views, once the sheets are there. Returns whether they are ready. */
export function drawFlat(renderer) {
  const f = flatSheet(); if (f.drawn) return true; const {leafC, leafN, barkC, barkN} = sheetsOf(); if (!ready || ![leafC, leafN, barkC, barkN].every(t => t.userData.there)) return false;
  const m = new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: {map: {value: leafC}, uLeafN: {value: leafN}, uBarkC: {value: barkC}, uMode: {value: 0}}, vertexShader: 'attribute vec3 look; varying vec3 vLook, vN; varying vec2 vMapUv; void main() { vLook = look; vN = normal; vMapUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vLook, vN; varying vec2 vMapUv; uniform sampler2D map, uLeafN, uBarkC; uniform int uMode; void main() { vec4 diffuseColor = vec4(1.0);${PICK} if (diffuseColor.a < 0.42) discard; float shade = wood ? vLook.z : vLook.z * (0.45 + 0.55 * texture2D(uLeafN, vMapUv).z); gl_FragColor = uMode == 0 ? vec4(sqrt(diffuseColor.rgb), 1.0) : vec4(normalize(vN) * 0.5 + 0.5, shade); }`});
  const scene = new THREE.Scene(), mesh = new THREE.Mesh(undefined, m), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 100); scene.add(mesh); mesh.frustumCulled = false;
  const old = renderer.getRenderTarget(), clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), auto = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate; renderer.setClearColor(0, 0); renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
  for (const [mode, rt] of [[0, f.c], [1, f.n]]) {
    m.uniforms.uMode.value = mode; renderer.setRenderTarget(rt); rt.scissorTest = false; rt.viewport.set(0, 0, rt.width, rt.height); renderer.setRenderTarget(rt); renderer.clear();
    for (const k in models) for (const e of models[k]) {
      const R = Math.max(e.near.boundingSphere.radius, .1) * 1.02, C0 = e.near.boundingSphere.center; mesh.geometry = e.near; f.frames[e.row].set(R, C0.y, C0.x, C0.z); cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.near = .01; cam.far = 4 * R; cam.updateProjectionMatrix();
      for (let l = 0; l < 2; l++) for (let v = 0; v < VIEWS; v++) { const A = v / VIEWS * 6.2832; cam.position.set(Math.sin(A) * Math.cos(LIFT[l]), Math.sin(LIFT[l]), Math.cos(A) * Math.cos(LIFT[l])).multiplyScalar(2 * R).add(C0); cam.lookAt(C0); rt.viewport.set((l * VIEWS + v) * CELL, e.row * CELL, CELL, CELL); renderer.setRenderTarget(rt); renderer.render(scene, cam); }
    }
    rt.viewport.set(0, 0, rt.width, rt.height); if (PHONE) flatten(renderer, rt);
  }
  renderer.setRenderTarget(old); renderer.setClearColor(clear, alpha); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = shadows; m.dispose(); return f.drawn = true;
}
const QUAD = new THREE.PlaneGeometry(2, 2); let flatMats;
// Low plants of the hills: their flat views come in over these metres; far off fewer stand, and none beyond SIGHT.
export const LOWLAND = [24, 34], SIGHT = 430;
/* Share of the low plants that stands `d` metres from the eye. */
export const standing = d => Math.min(1, 130 / Math.max(1, d)) * ramp(SIGHT, SIGHT - 130, d);
// Full models of trees give way to light ones over NEARBY, these to flat views over OUTER, in metres.
export const NEARBY = [14, 22], OUTER = [42, 58];
/* Material of the flat views; `band` of a mesh says where they come in. Low plants of the hills have an order from 0 to 1, the last ones go first. */
export function flatMaterial() {
  if (flatMats) return flatMats; const f = flatSheet(), shared = s => Object.assign(s.uniforms, {uFlatC: {value: f.c.texture}, uFlatN: {value: f.n.texture}, uFrames: {value: f.frames}, uEyeAt: eye});
  const vertex = s => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 plant; varying float vShown; varying vec2 vFlat; varying vec2 vYaw; varying float vDeep; uniform vec4 uFrames[${ROWN}]; uniform vec3 uEyeAt;`).replace('#include <begin_vertex>', `
  vec4 fr = uFrames[int(plant.x + 0.5)]; mat4 inst = instanceMatrix; float sx = length(inst[0].xyz), sy = length(inst[1].xyz); vYaw = vec2(inst[0].x, -inst[0].z) / sx; vec3 mid = inst[3].xyz + inst[1].xyz * fr.y + inst[0].xyz * fr.z + inst[2].xyz * fr.w;
  vec3 eyeward = isOrthographic ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : normalize(cameraPosition - mid); float gap = distance(uEyeAt, inst[3].xyz), lift = asin(clamp(eyeward.y, -1.0, 1.0));
  float turn = atan(eyeward.x, eyeward.z) - atan(vYaw.y, vYaw.x), side = mod(floor(turn / 6.2832 * ${VIEWS}.0 + 0.5), ${VIEWS}.0), high = lift > ${((LIFT[0] + LIFT[1]) / 2).toFixed(2)} ? 1.0 : 0.0;
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), eyeward) + vec3(1e-5, 0.0, 0.0)), over = cross(eyeward, right); float stood = 1.08 * min(1.0, 130.0 / max(1.0, gap)) * (1.0 - smoothstep(${SIGHT - 130}.0, ${SIGHT}.0, gap)); vShown = plant.z < 0.0 ? 1.0 : 1.0 - smoothstep(stood - 0.08, stood, plant.z); float shown = vShown > 0.0 ? 1.0 : 0.0; vDeep = plant.y > 0.9 ? smoothstep(110.0, 380.0, gap) : 0.0;
  vFlat = (vec2(high * ${VIEWS}.0 + side, plant.x) + 0.5 + position.xy * 0.496) / vec2(${2 * VIEWS}.0, ${ROWN}.0);
  vec3 transformed = shown * fr.x * (right * position.x * sx + over * position.y * mix(sy, sx, high * 0.5)); vec3 flatMid = mid;`)
    .replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4(flatMid + transformed, 1.0); gl_Position = projectionMatrix * mvPosition;').replace('#include <worldpos_vertex>', '#if defined(USE_ENVMAP) || defined(DISTANCE) || defined(USE_SHADOWMAP) || defined(USE_TRANSMISSION) || NUM_SPOT_LIGHT_COORDS > 0\nvec4 worldPosition = modelMatrix * vec4(flatMid + transformed, 1.0);\n#endif'); };
  const m = hook(new THREE.MeshStandardMaterial({side: THREE.DoubleSide, alphaTest: .4, roughness: .85, metalness: 0}), s => {
    shared(s); vertex(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlat, vYaw; varying float vDeep, vShown; uniform sampler2D uFlatC, uFlatN; const float leafy = 1.0;').replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>' + THROUGH)
      .replace('#include <map_fragment>', 'if (' + GRAIN + ' >= vShown) discard; vec4 fc = texture2D(uFlatC, vFlat), fn = texture2D(uFlatN, vFlat); { vec2 q = vFlat * ' + `vec2(${2 * VIEWS * CELL}.0, ${ROWN * CELL}.0)` + '; float lod = 0.5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q)))); diffuseColor.a = fc.a * (1.0 + 0.25 * max(0.0, lod)); } fc.rgb /= max(fc.a, 0.05); diffuseColor.rgb = fc.rgb * fc.rgb;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 fm = fn.xyz / max(fc.a, 0.05) * 2.0 - 1.0; fm = vec3(vYaw.x * fm.x + vYaw.y * fm.z, fm.y, -vYaw.y * fm.x + vYaw.x * fm.z); vec3 normal = normalize((viewMatrix * vec4(fm, 0.0)).xyz), nonPerturbedNormal = normal;')
      .replace('#include <aomap_fragment>', `{ float shade = clamp(fn.a / max(fc.a, 0.05), 0.0, 1.0); reflectedLight.indirectDiffuse *= vec3(1.16, 1.08, 0.72) * (0.4 + 0.8 * shade + 0.55 * max(0.0, fm.y)); reflectedLight.indirectSpecular *= shade * 0.3; reflectedLight.directDiffuse *= 0.2 + 0.42 * shade; reflectedLight.directSpecular *= 0.5 * shade;
        // Far off a crown is black-green on its shaded side and at its foot, where near models show the gaps between their boughs.
        #if NUM_DIR_LIGHTS > 0
        float open = 0.75 * fm.y + 0.55 * dot(normal, directionalLights[0].direction), deep = mix(1.0, 0.3 + 0.75 * smoothstep(-0.25, 0.75, open), vDeep); reflectedLight.directDiffuse *= deep; reflectedLight.indirectDiffuse *= deep;
        #endif
      }`);
  }, 'flat');
  const d = hook(new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, alphaTest: .4, side: THREE.DoubleSide}), s => { shared(s); vertex(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlat; uniform sampler2D uFlatC;').replace('#include <map_fragment>', 'diffuseColor.a = texture2D(uFlatC, vFlat).a;'); }, 'flatDepth');
  return flatMats = {m: fading(m), d: fading(d)};
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
export const stand = (t, m = M4) => m.compose(P.set(t.x, t.z, -t.y), Q.setFromAxisAngle(up, t.turn), S.set(t.wide, t.tall, t.wide));
/* Flat views of a list of plants {x, y, z, model, turn, wide, tall, tint, from, order}, as one mesh that comes in over `come` metres. */
export function flats(list, come) {
  const {m, d} = flatMaterial(), g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, QUAD.attributes[k]); g.setIndex(QUAD.index); const plant = new Float32Array(3 * list.length), o = new THREE.InstancedMesh(g, m, list.length), box = new THREE.Box3();
  list.forEach((t, i) => { o.setMatrixAt(i, stand(t)); o.setColorAt(i, C.set(t.tint)); plant[3 * i] = t.model.row; plant[3 * i + 1] = t.from ?? 1; plant[3 * i + 2] = t.order ?? -1; box.expandByPoint(P.set(t.x, t.z, -t.y)); }); g.setAttribute('plant', new THREE.InstancedBufferAttribute(plant, 3)); for (const a of [o.instanceMatrix, o.instanceColor, g.attributes.plant]) if (a) a.laid = true; box.expandByScalar(9);
  o.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); o.boundingBox = box; o.customDepthMaterial = d; o.receiveShadow = true; o.name = 'far plants'; return come ? band(o, come) : o;
}
/* A mesh of up to `most` plants of one model at one level; `fill` sets them. */
export function crowd(geometry, most, cast) {
  const {m, d} = plantMaterial(), o = new THREE.InstancedMesh(geometry, m, most); o.setColorAt(0, C.set(1, 1, 1)); o.count = 0; o.frustumCulled = false; o.customDepthMaterial = d; o.castShadow = cast; o.receiveShadow = true; o.name = 'plants';
  o.fill = list => { o.count = Math.min(most, list.length); for (let i = 0; i < o.count; i++) { o.setMatrixAt(i, stand(list[i])); o.setColorAt(i, C.set(list[i].tint)); } o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; o.visible = o.count > 0; }; return o;
}
