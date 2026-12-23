// Low plants near the eye: open twiggy domes of thorn, burnet and thyme in ragged clumps along the slope, dry grass at their hem, thistles in the gaps.
import * as THREE from 'three';
import {world, ground, hash, ramp, steep, inPoly, eye} from './world.js';
import {TILE, sheaf, crowd} from './foliage.js';

// Side of a cell that may hold one clump, reach of these plants and of their full models, metres.
export const CELL = 2.9, REACH = 46; const FULL = 10, FADE = 6;
const UP = new THREE.Vector3(0, 1, 0), vec = (x, y, z) => new THREE.Vector3(x, y, z);

// --- Models, about 1 m in radius -----------------------------------------------
// Outline of a dome: lobes of unequal weight, so that no two sides are alike.
const bulge = (A, seed) => .78 + .2 * Math.sin(A + 6 * hash(seed, 1)) + .15 * Math.sin(2 * A + 6 * hash(seed, 2)) + .1 * Math.sin(5 * A + 6 * hash(seed, 3));
/* A dome of `stems` forking twigs that rise from a small foot, with sprays of leaf only at their ends: the eye goes in between.
   `tall` is its height against its radius, `leaf` the share of ends in leaf. */
function dome({stems, tiles, tall, leaf, spray, thick}, seed, far) {
  const s = sheaf(), n = far ? Math.ceil(stems * .28) : stems;
  for (let k = 0; k < n; k++) {
    const f = (k + .5) / n, A = k * 2.39996 + .7 * hash(k, seed, 4), lean = 1.42 * Math.sqrt(f), R = bulge(A, seed) * (.82 + .3 * hash(k, seed, 5)), dir = vec(Math.cos(A) * Math.sin(lean), Math.cos(lean) * tall + .08, Math.sin(A) * Math.sin(lean));
    const root = vec(Math.cos(A), 0, Math.sin(A)).multiplyScalar(.16 * Math.sqrt(f)).setY(-.05), end = root.clone().addScaledVector(dir, R), mid = root.clone().lerp(end, .5).add(vec(.1 * (hash(k, seed, 6) - .5), .07, .1 * (hash(k, seed, 7) - .5)));
    if (!far) s.limb([[root, thick], [mid, thick * .7], [end, thick * .3]], 3);
    const out = dir.clone().normalize(), light = .5 + .5 * ramp(0, .7, end.y / tall);
    // Two forks from the middle of each stem, then the sprays.
    const tips = [[end, out]]; for (const q of far ? [] : [0, 1]) { const turn = out.clone().applyAxisAngle(UP, (q ? 1 : -1) * (.5 + .5 * hash(k, seed, 8 + q))).setY(out.y + .25).normalize(), tip = mid.clone().addScaledVector(turn, R * (.38 + .16 * hash(k, seed, 10 + q))); s.limb([[mid, thick * .5], [tip, thick * .2]], 3); tips.push([tip, turn]); }
    tips.forEach(([at, d], q) => {
      if (!far && hash(k, seed, 12 + q) > leaf) return; const size = spray * (far ? 2.1 : 1) * (.75 + .5 * hash(k, seed, 15 + q)), side = vec(hash(k, seed, 18 + q) - .5, .4 * (hash(k, seed, 21 + q) - .5), hash(k, seed, 24 + q) - .5).cross(d).normalize(), norm = d.clone().multiplyScalar(.8).addScaledVector(UP, .5).normalize();
      s.card(at.clone().addScaledVector(d, -.55 * size), d, side, size, tiles[(k + q) % tiles.length], norm, .4, light, .1, 1.1, far ? 1 : 2);
    });
  }
  return s.done();
}
// Dry grass: blades in a loose tuft, thinner towards its hem.
function tuft(tiles, m, open, seed, far) {
  const s = sheaf(), n = far ? Math.ceil(m / 3) : m;
  for (let k = 0; k < n; k++) { const A = 6.2832 * hash(k, seed, 31), r = .75 * Math.sqrt(hash(k, seed, 32)), t = open * r * (.5 + hash(k, seed, 33)), d = vec(Math.cos(A) * Math.sin(t), Math.cos(t), Math.sin(A) * Math.sin(t)), B = 6.2832 * hash(k, seed, 34); s.card(vec(Math.cos(A) * r, -.05, Math.sin(A) * r), d, vec(Math.cos(B), 0, Math.sin(B)).cross(d).normalize(), .6 + .6 * hash(k, seed, 35), tiles[k % tiles.length], UP, 1.4, .75 + .25 * hash(k, seed, 36), .08, far ? 1.7 : 1, 1); }
  return s.done();
}
// Thistle: one dry branching stem, spiny heads at its ends.
function thistle(seed) {
  const s = sheaf(), top = vec(.12 * (hash(seed, 41) - .5), 1, .12 * (hash(seed, 42) - .5)); s.limb([[vec(0, -.05, 0), .016], [top.clone().multiplyScalar(.5), .013], [top, .006]], 4);
  for (let k = 0; k < 7; k++) { const A = k * 2.4 + hash(k, seed, 43), h = .25 + .1 * k, at = top.clone().multiplyScalar(h), d = vec(Math.cos(A), 1.1, Math.sin(A)).normalize(), tip = at.clone().addScaledVector(d, .4 - .03 * k); s.limb([[at, .008], [tip, .004]], 3); for (const q of [0, 1.57]) s.card(tip.clone().addScaledVector(d, -.03), d, vec(Math.cos(A + q), 0, Math.sin(A + q)).cross(d).normalize(), .13, TILE.spurge, d, .8, 1, 0, .9, 1); }
  return s.done();
}
const DOMES = {
  thorn: {stems: 58, tiles: [TILE.spurge, TILE.twigs, TILE.thyme, TILE.twigs, TILE.spurge], tall: .66, leaf: .75, spray: .52, thick: .009},
  burnet: {stems: 60, tiles: [TILE.twigs], tall: .74, leaf: .7, spray: .56, thick: .009},
  thyme: {stems: 46, tiles: [TILE.thyme, TILE.thyme, TILE.twigs], tall: .82, leaf: .8, spray: .5, thick: .008},
};
const KINDS = 3;
/* Two levels of each variant of a species: [near, far]. */
export const shapes = {
  ...Object.fromEntries(Object.entries(DOMES).map(([k, o]) => [k, () => Array.from({length: KINDS}, (_, v) => [dome(o, v + 1, false), dome(o, v + 1, true)])])),
  grass: () => Array.from({length: KINDS}, (_, v) => [tuft([TILE.oats, TILE.oats, TILE.grass, TILE.oats], 16, .7, v + 1, false), tuft([TILE.oats, TILE.grass], 16, .7, v + 1, true)]),
  thistle: () => Array.from({length: KINDS}, (_, v) => { const g = thistle(v + 1); return [g, g]; }),
};

// --- Where they grow -----------------------------------------------------------
// Slopes where golden thorn reigns: [x, y, radius].
const GOLD = [[-1480, -4900, 420]], golden = (x, y) => GOLD.reduce((m, [X, Y, r]) => Math.max(m, ramp(r, .7 * r, Math.hypot(x - X, y - Y))), 0);
// Smooth noise 0 to 1 over cells of `size` metres.
function field(x, y, size, seed) { const X = x / size, Y = y / size, i = Math.floor(X), j = Math.floor(Y), e = t => t * t * (3 - 2 * t), u = e(X - i), v = e(Y - j), h = (a, b) => hash(a, b, seed); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; }
/* Plants of the cell (i, j): [kind, x, y, radius]. A clump is long across the slope, its cushions overlap and shrink towards its ends; whole patches stay bare. */
export function patch(i, j) {
  const h = k => hash(i, j, k), cx = (i + h(51)) * CELL, cy = (j + h(52)) * CELL, thick = .6 * field(cx, cy, 17, 61) + .4 * field(cx, cy, 6.5, 62), out = [];
  const slope = steep(cx, cy), dry = field(cx, cy, 31, 63), gx = ground(cx + 1, cy) - ground(cx - 1, cy), gy = ground(cx, cy + 1) - ground(cx, cy - 1), along = (Math.hypot(gx, gy) > .1 ? Math.atan2(gx, -gy) : 6.2832 * h(53)) + .9 * (h(54) - .5);
  // Shares of thorn and burnet, the rest is thyme: thorn on dry and steep ground, thyme in the hollows; on the golden slopes 60, 15 and 20 in a hundred.
  const gold = golden(cx, cy), arid = ramp(.2, .8, dry + .35 * ramp(.1, .5, slope)), thorn = (.25 + .35 * arid) * (1 - gold) + .63 * gold, burnet = (.18 + .1 * arid) * (1 - gold) + .16 * gold;
  const pick = t => t < thorn ? 'thorn' : t < thorn + burnet ? 'burnet' : 'thyme', main = pick(h(66)), c = Math.cos(along), s = Math.sin(along);
  // Clumps touch one another on a slope and thin out on level ground.
  const full = ramp(.1, .32, slope);
  if (gold > .5 && full > .2) {
    // Golden slopes: patches of 2 to 5 cushions grown into each other, one large and the others of any size, on bare ground.
    if (h(55) > .46 + .5 * ramp(.3, .65, thick)) { if (h(59) < .4) out.push(['grass', cx, cy, .14 + .2 * h(65)]); return out; }
    const n = 2 + Math.floor(4 * h(56) ** 1.3), big = .62 + .46 * h(57) ** 1.2; let x = cx, y = cy, last = big;
    for (let k = 0; k < n; k++) {
      const q = K => hash(i, j, 100 * k + K), r = k ? big * (.32 + .6 * q(73) ** 1.4) : big, A = along + (q(71) < .5 ? 0 : Math.PI) + 1.5 * (q(72) - .5), d = k ? .68 * (last + r) : 0;
      x += d * Math.cos(A); y += d * Math.sin(A); last = r; out.push([q(74) < .75 ? main : pick(q(78)), x, y, r]);
    }
    for (let k = 0; k < 3; k++) { const A = 6.2832 * hash(i, j, 100 * k + 75), R = big * (1.1 + .5 * hash(i, j, 100 * k + 76)); out.push(['grass', cx + R * Math.cos(A), cy + R * Math.sin(A), .16 + .2 * hash(i, j, 100 * k + 77)]); }
    return out;
  }
  if (h(55) < Math.min(1, ramp(.35, .75, thick) + .75 * full)) {
    const n = 2 + Math.floor((8 * thick + 3 * full) * h(56) + 2 * h(57)), long = .45 + .32 * n, wide = .3 + .7 * h(58);
    for (let k = 0; k < n; k++) { const u = (hash(i, j, 100 * k + 71) - .5) * 2, v = (hash(i, j, 100 * k + 72) - .5) * 2, r = (.24 + .5 * hash(i, j, 100 * k + 73) ** 1.6) * (1.15 - .5 * Math.abs(u)), x = cx + long * u * c - wide * v * s, y = cy + long * u * s + wide * v * c; out.push([hash(i, j, 100 * k + 74) < .75 ? main : pick(hash(i, j, 100 * k + 78)), x, y, r]); }
    for (let k = 0; k < 4; k++) { const A = 6.2832 * hash(i, j, 100 * k + 75), R = 1.05 + .4 * hash(i, j, 100 * k + 76); out.push(['grass', cx + R * long * Math.cos(A) * c - R * (wide + .3) * Math.sin(A) * s, cy + R * long * Math.cos(A) * s + R * (wide + .3) * Math.sin(A) * c, .16 + .2 * hash(i, j, 100 * k + 77)]); }
  } else {
    // Open ground: a few tufts, on gentle slopes a thistle.
    for (let k = 0, n = Math.floor(5 * field(cx, cy, 9, 64) * h(59)); k < n; k++) out.push(['grass', cx + 2.6 * (hash(i, j, 100 * k + 81) - .5), cy + 2.6 * (hash(i, j, 100 * k + 82) - .5), .14 + .2 * hash(i, j, 100 * k + 83)]);
    if (slope < .35 && h(60) < .16) out.push(['thistle', cx, cy, .45 + .4 * h(65)]);
  }
  return out;
}

/* The same plants for a view from afar, where a cushion is one smooth dome: a large one is broken into small ones that fill its outline. */
export function clump(i, j) {
  return patch(i, j).flatMap(([kind, x, y, r], k) => r < .5 || !DOMES[kind] ? [[kind, x, y, r]] : Array.from({length: Math.ceil(5.5 * r * r) + 1}, (_, n) => {
    const q = K => hash(i * 31 + n, j * 17 + k, K), d = .8 * r * Math.sqrt((n + .3) / (Math.ceil(5.5 * r * r) + 1)), A = 2.4 * n + 6.2832 * q(85); return [kind, x + d * Math.cos(A), y + d * Math.sin(A), .3 + .25 * q(86) ** 1.5];
  }));
}

// --- Drawing -------------------------------------------------------------------
// Colour multiplied into the leaves of a species; away from the golden slopes the thorn is a dusty ochre-olive, DULL.
const TONE = {thorn: [4.1, 2.8, .75], burnet: [2, 1.9, 1.6], thyme: [2.15, 2.1, 1.2], grass: [2.9, 2.6, 2], thistle: [2.1, 1.8, 1.3]}, DULL = [2.05, 1.85, 1.05], MOST = {near: 90, far: 900};
let crowds, at = null; const cells = new Map();
/* A plant of `clump` as it stands: place, turn, breadth, height, tint and the distance to which it shows, the small ones from near only; each one a little drier or fresher. */
export function stood([kind, x, y, r]) {
  const i = Math.round(x * 9), j = Math.round(y * 9), l = .62 + .62 * hash(i, j, 91), q = hash(i, j, 92) - .5, g = kind === 'thorn' ? golden(x, y) : 1, [a, b, c] = TONE[kind].map((v, n) => v * g + DULL[n] * (1 - g)), tall = {grass: 2, thistle: 1}[kind] ?? 1;
  const reach = kind === 'grass' ? 13 + 26 * hash(i, j, 96) ** 2 : r > .42 ? REACH : 18 + (REACH - 18) * hash(i, j, 96) * r / .42;
  return {kind, x, y, reach, z: ground(x, y) - .03, v: Math.floor(hash(i, j, 93) * KINDS), turn: 6.2832 * hash(i, j, 94), wide: r, tall: r * tall * (.75 + .55 * hash(i, j, 95)), tint: new THREE.Color(a * l * (1 + .2 * q), b * l, c * l * (1 - .3 * q))};
}
/* Sets the low plants around the eye; `free(x, y, z)` tells where one may grow. */
export function dressShrubs(scene, free) {
  const ex = eye.value.x, ey = -eye.value.z; if (at && Math.hypot(ex - at[0], ey - at[1]) < 3) return; at = [ex, ey];
  if (!crowds) { crowds = {}; for (const k in shapes) crowds[k] = shapes[k]().map(([near, far]) => ({near: crowd(near, MOST.near, k !== 'grass'), far: crowd(far, MOST.far, k !== 'grass')})); for (const k in crowds) for (const c of crowds[k]) { c.near.name = c.far.name = 'shrubs'; scene.add(c.near, c.far); } }
  const n = Math.ceil(REACH / CELL), I = Math.floor(ex / CELL), J = Math.floor(ey / CELL), list = [];
  for (let i = I - n; i <= I + n; i++) for (let j = J - n; j <= J + n; j++) {
    const key = i + '_' + j; if (!cells.has(key)) cells.set(key, patch(i, j).filter(([, X, Y]) => !world.sands.some(([line]) => inPoly(X, Y, line))).map(stood).filter(t => free(t.x, t.y, t.z)));
    for (const t of cells.get(key)) { t.d = Math.hypot(t.x - ex, t.y - ey, t.z - eye.value.y); if (t.d < t.reach) list.push(t.d < t.reach - FADE ? t : {...t, tall: t.tall * (t.reach - t.d) / FADE}); }
  }
  if (cells.size > 6000) cells.clear(); list.sort((a, b) => a.d - b.d);
  for (const k in crowds) crowds[k].forEach((c, v) => { const mine = list.filter(t => t.kind === k && t.v === v), cut = Math.min(MOST.near, mine.findIndex(t => t.d >= FULL) < 0 ? mine.length : mine.findIndex(t => t.d >= FULL)); c.near.fill(mine.slice(0, cut)); c.far.fill(mine.slice(cut)); });
}
