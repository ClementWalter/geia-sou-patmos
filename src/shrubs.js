// Low plants near the eye: open twiggy domes of thorn, burnet and thyme in ragged clumps along the slope, dry grass at their hem, thistles in the gaps.
import * as THREE from 'three';
import {ground, hash, ramp, steep, onSand, eye, town, inPoly} from './world.js';
import {TILE, sheaf, crowd, LOWLAND} from './foliage.js';
import {band, bandEach} from './fade.js';

// Side of a cell that may hold one clump, metres. Full models give way to light ones over FULL for the cushions, over SMALL for
// grass and thistles, whose change of shape covers few pixels, these to flat views over LOWLAND. The models are set again after STRIDE metres, with some to spare for the way walked or ridden meanwhile.
export const CELL = 2.9, FULL = [9, 20], SMALL = [5, 9]; const STRIDE = 3;
/* Metres to spare beyond a band after a step of `step` metres; a jump on the map is no step. */
export const spare = step => 1 + (step > 25 ? STRIDE : Math.max(STRIDE, step));
const UP = new THREE.Vector3(0, 1, 0), vec = (x, y, z) => new THREE.Vector3(x, y, z);

// --- Models, about 1 m in radius -----------------------------------------------
// Outline of a dome: lobes of unequal weight, so that no two sides are alike.
const bulge = (A, seed) => .78 + .2 * Math.sin(A + 6 * hash(seed, 1)) + .15 * Math.sin(2 * A + 6 * hash(seed, 2)) + .1 * Math.sin(5 * A + 6 * hash(seed, 3));
// Parts of the light models: one of `every` sprays, each `grow` times larger, and one of `stems` stems. BARK: tile of the sheet of barks.
const LIGHT = {every: 3, grow: 1.4, stems: 3}, BARK = 3;
// A twig as one flat strip from a to b, seen from both sides.
function twig(s, a, b, wide, narrow, turn) {
  const d = b.clone().sub(a).normalize(), side = vec(Math.cos(turn), .3, Math.sin(turn)).cross(d).normalize(), n = side.clone().cross(d); if (n.y < 0) n.negate();
  s.wood({pos: [[a, -wide], [a, wide], [b, narrow], [b, -narrow]].flatMap(([p, w]) => p.clone().addScaledVector(side, w).toArray()), nor: [n, n, n, n].flatMap(v => v.toArray()), uvs: [.4, .1, .5, .1, .5, .9, .4, .9], tri: [0, 1, 2, 0, 2, 3]}, BARK, () => .75);
}
/* A dome of `stems` forking twigs that rise from a small foot, with sprays of leaf only at their ends: the eye goes in between.
   `tall` is its height against its radius, `leaf` the share of ends in leaf. The light model takes its sprays and stems from the full one, their outer ends in the same places, so that both have one outline, height and tone. */
function dome({stems, tiles, tall, leaf, spray, thick}, seed, far) {
  const s = sheaf(); let nth = 0;
  for (let k = 0; k < stems; k++) {
    const f = (k + .5) / stems, A = k * 2.39996 + .7 * hash(k, seed, 4), lean = 1.42 * Math.sqrt(f), R = bulge(A, seed) * (.82 + .3 * hash(k, seed, 5)), dir = vec(Math.cos(A) * Math.sin(lean), Math.cos(lean) * tall + .08, Math.sin(A) * Math.sin(lean));
    const root = vec(Math.cos(A), 0, Math.sin(A)).multiplyScalar(.16 * Math.sqrt(f)).setY(-.05), end = root.clone().addScaledVector(dir, R), mid = root.clone().lerp(end, .5).add(vec(.1 * (hash(k, seed, 6) - .5), .07, .1 * (hash(k, seed, 7) - .5)));
    if (!far) s.limb([[root, thick], [mid, thick * .7], [end, thick * .3]], 3); else if (k % LIGHT.stems === 0) twig(s, root, mid, .8 * thick, .5 * thick, A);
    const out = dir.clone().normalize(), light = .5 + .5 * ramp(0, .7, end.y / tall);
    // Two forks from the middle of each stem, then the sprays.
    const tips = [[end, out]]; for (const q of [0, 1]) { const turn = out.clone().applyAxisAngle(UP, (q ? 1 : -1) * (.5 + .5 * hash(k, seed, 8 + q))).setY(out.y + .25).normalize(), tip = mid.clone().addScaledVector(turn, R * (.38 + .16 * hash(k, seed, 10 + q))); if (!far) twig(s, mid, tip, thick * .6, thick * .3, A + 2 * q); tips.push([tip, turn]); }
    tips.forEach(([at, d], q) => {
      if (hash(k, seed, 12 + q) > leaf || (far && nth++ % LIGHT.every)) return; const own = spray * (.75 + .5 * hash(k, seed, 15 + q)), size = own * (far ? LIGHT.grow : 1), side = vec(hash(k, seed, 18 + q) - .5, .4 * (hash(k, seed, 21 + q) - .5), hash(k, seed, 24 + q) - .5).cross(d).normalize(), norm = d.clone().multiplyScalar(.8).addScaledVector(UP, .5).normalize();
      s.card(at.clone().addScaledVector(d, .45 * own - size), d, side, size, tiles[(k + q) % tiles.length], norm, .4, light, .1, 1.1, 1);
    });
  }
  return s.done();
}
// Dry grass: blades in a loose tuft. Its few blades are one model at both levels, so that nothing changes where the levels do.
function tuft(tiles, m, open, seed) {
  const s = sheaf();
  for (let k = 0; k < m; k++) { const A = 6.2832 * hash(k, seed, 31), r = .75 * Math.sqrt(hash(k, seed, 32)), t = open * r * (.5 + hash(k, seed, 33)), d = vec(Math.cos(A) * Math.sin(t), Math.cos(t), Math.sin(A) * Math.sin(t)), B = 6.2832 * hash(k, seed, 34); s.card(vec(Math.cos(A) * r, -.05, Math.sin(A) * r), d, vec(Math.cos(B), 0, Math.sin(B)).cross(d).normalize(), .6 + .6 * hash(k, seed, 35), tiles[hash(k, seed, 37) * tiles.length | 0], UP, 1.4, .75 + .25 * hash(k, seed, 36), .08, 1, 1); }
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
  grass: () => Array.from({length: KINDS}, (_, v) => { const one = tuft([TILE.oats, TILE.oats, TILE.grass, TILE.oats], 16, .7, v + 1); return [one, one.clone()]; }),
  thistle: () => Array.from({length: KINDS}, (_, v) => [thistle(v + 1), thistle(v + 1)]),
};

// --- Where they grow -----------------------------------------------------------
// Slopes where golden thorn reigns: [x, y, radius].
const GOLD = [[-1480, -4900, 420]];
// How deep a point lies in the round places [x, y, radius] of a list, 0 to 1, no less than `least`. Asked for every plant: it makes no object.
function within(x, y, list, least) { let m = least; for (let k = 0; k < list.length; k++) { const o = list[k], r = o[2]; m = Math.max(m, ramp(r, .7 * r, Math.hypot(x - o[0], y - o[1]))); } return m; }
const golden = (x, y) => within(x, y, GOLD, 0);
// Smooth noise 0 to 1 over cells of `size` metres.
const eased = t => t * t * (3 - 2 * t);
function field(x, y, size, seed) { const X = x / size, Y = y / size, i = Math.floor(X), j = Math.floor(Y), u = eased(X - i), v = eased(Y - j); return (hash(i, j, seed) * (1 - u) + hash(i + 1, j, seed) * u) * (1 - v) + (hash(i, j + 1, seed) * (1 - u) + hash(i + 1, j + 1, seed) * u) * v; }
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

// --- Drawing -------------------------------------------------------------------
// Colour multiplied into the leaves of a species; away from the golden slopes the thorn is a dusty ochre-olive, DULL.
const TONE = {thorn: [4.1, 2.8, .75], burnet: [2, 1.9, 1.6], thyme: [2.15, 2.1, 1.2], grass: [2.9, 2.6, 2], thistle: [2.1, 1.8, 1.3]}, DULL = [2.05, 1.85, 1.05], STRAW = {thorn: [3.7, 2.8, 1], thyme: [3, 2.5, 1.05]},
  // Thorn not yet dry on a golden slope: yellow still, a shade deeper.
  OCHRE = [3.2, 2.3, .7], MOST = {near: 600, far: 1200};
let crowds, at = null; const cells = new Map();
// The hill behind Grikos is one russet brown: nothing on it shows yellow.
const RUSSET = [.62, .5, .45];
export const russet = (x, y) => Math.hypot(x - 260, y + 2080) < 340 ? RUSSET : null;
// The hill across the water from Lambi is dark green all over: what grows there takes the shade of its scrub.
const LEE = [[520, 4900], [880, 4900], [880, 5480], [520, 5480]], SHADE = [.45, .62, .55];
/* How a cushion of a golden slope has dried, by patches of neighbours: with grey burnet as straw and green thyme as olive, about a third of all cushions has each tone. */
export const dried = (kind, x, y) => {
  const t = .6 * (.5 + .5 * Math.sin(x * .21 + 2 * Math.sin(y * .13)) * Math.sin(y * .24 + 1.7 * Math.sin(x * .11))) + .4 * hash(Math.round(x * 9), Math.round(y * 9), 90);
  return kind === 'thorn' ? t > .5 ? 'gold' : t > .3 ? 'straw' : 'olive' : kind === 'burnet' || t > .7 ? 'straw' : 'olive';
};
// Height of a species against its breadth, where it is not as high as wide.
const TALL = {grass: 2, thistle: 1};
/* A plant of `patch` as it stands: place, turn, breadth, height and tint; each one a little drier or fresher. */
export function stood(p) {
  const kind = p[0], x = p[1], y = p[2], r = p[3], i = Math.round(x * 9), j = Math.round(y * 9), l = .62 + .62 * hash(i, j, 91), q = hash(i, j, 92) - .5, gold = golden(x, y), dry = dried(kind, x, y), cast = russet(x, y) ?? (inPoly(x, y, LEE) ? SHADE : null), rest = kind === 'thorn' ? DULL : TONE[kind], full = (kind === 'thorn' || kind === 'thyme') && dry === 'straw' ? STRAW[kind] : kind === 'thorn' && dry === 'olive' ? OCHRE : TONE[kind], a = (full[0] * gold + rest[0] * (1 - gold)) * (cast ? cast[0] : 1), b = (full[1] * gold + rest[1] * (1 - gold)) * (cast ? cast[1] : 1), c = (full[2] * gold + rest[2] * (1 - gold)) * (cast ? cast[2] : 1), tall = TALL[kind] ?? 1;
  return {kind, x, y, r, z: foot(x, y), v: Math.floor(hash(i, j, 93) * KINDS), turn: 6.2832 * hash(i, j, 94), wide: r, tall: r * tall * (.75 + .55 * hash(i, j, 95)), tint: new THREE.Color(a * l * (1 + .2 * q), b * l, c * l * (1 - .3 * q))};
}
// Where its foot stands, a little under the ground.
const foot = (x, y) => ground(x, y) - .03;
const sown = new Map();
/* Models of a species, each variant [near, far], made once. */
export const variants = k => sown.get(k) || sown.set(k, shapes[k]()).get(k);
// Where a frame has no triangles to spare besides the streets: [x, y, radius].
const HEAVY = [[-750, 3200, 450], [-1405, -1712, 70]];
/* How short of triangles a place is, 0 to 1. */
export const cramped = (x, y) => within(x, y, HEAVY, town(x, y));
/* The band over which a species changes from its full model to its light one; a cushion's narrows to SMALL where cramped. */
export const fades = (k, tight = 0) => DOMES[k] ? FULL.map((v, n) => v + (SMALL[n] - v) * tight) : SMALL;
/* Models that need a flat view: every dome, one tuft and one thistle for all. */
export const flatShapes = Object.fromEntries(Object.keys(shapes).map(k => [k, () => DOMES[k] ? variants(k) : variants(k).slice(0, 1)]));
/* The plants that stand in the cell (i, j), near and far alike; `free(x, y, z)` tells where one may grow. */
export function growing(i, j, free) {
  // Only what may stand here is dressed.
  const out = []; for (const p of patch(i, j)) if (!onSand(p[1], p[2]) && free(p[1], p[2], foot(p[1], p[2]))) out.push(stood(p)); return out;
}
/* Sets the models of the low plants around the eye. */
export function dressShrubs(scene, free) {
  const ex = eye.value.x, ey = -eye.value.z; const step = at ? Math.hypot(ex - at[0], ey - at[1]) : STRIDE; if (step < STRIDE) return; at = [ex, ey]; const more = spare(step), reach = LOWLAND[1] + more;
  if (!crowds) { crowds = {}; for (const k in shapes) crowds[k] = variants(k).map(([near, far]) => ({near: band(crowd(near, MOST.near, k !== 'grass'), [0, 0], fades(k)), far: band(crowd(far === near ? far.clone() : far, MOST.far, k !== 'grass'), fades(k), LOWLAND)})); for (const k in crowds) for (const c of crowds[k]) { c.near.name = c.far.name = 'shrubs'; scene.add(c.near, c.far); } }
  const n = Math.ceil(reach / CELL), I = Math.floor(ex / CELL), J = Math.floor(ey / CELL), list = [];
  for (let i = I - n; i <= I + n; i++) for (let j = J - n; j <= J + n; j++) {
    const key = i + '_' + j; if (!cells.has(key)) cells.set(key, growing(i, j, free));
    for (const t of cells.get(key)) { t.d = Math.hypot(t.x - ex, t.y - ey, t.z - eye.value.y); if (t.d < reach) list.push(t); }
  }
  // Both models of a plant stand where the shader may need either before the next filling.
  if (cells.size > 6000) cells.clear(); list.sort((a, b) => a.d - b.d);
  for (const k in crowds) crowds[k].forEach((c, v) => { const mine = list.filter(t => t.kind === k && t.v === v); const held = t => fades(k, t.tight ??= cramped(t.x, t.y)), near = mine.filter(t => t.d < held(t)[1] + more), far = mine.filter(t => t.d > held(t)[0] - more); bandEach(c.near, near.flatMap(t => [0, 0, ...held(t)])).fill(near); bandEach(c.far, far.flatMap(t => [...held(t), ...LOWLAND])).fill(far); });
}
