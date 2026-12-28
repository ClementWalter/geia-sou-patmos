// Where plants grow: trees seen on the aerial photo, phrygana and dry grass over the hills and the small stones among them.
import * as THREE from 'three';
import {world, ground, shore, hash, ramp, onRoad, blocked, town, strand, steep, inPoly, inAny, boxOf, eye, clock, VALE} from './world.js';
import {MILLS} from './places/mills.js';
import {placeTop, cleared} from './places/index.js';
import {block, stone} from './rocks.js';
import {PLANTED, WOODS, OPEN} from './planted.js';
import {models, loadModels, isReady, drawFlat, flats, crowd, standing, SIGHT, LOWLAND, NEARBY, OUTER} from './foliage.js';
import {get} from './get.js';
import {CELL, dressShrubs, flatShapes, growing, russet, spare} from './shrubs.js';
import {arrive, bandEach, turnAt, turnEach} from './fade.js';
import {GONE, shown, turnTo} from './turns.js';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
const place = (m, i, x, y, z, a, sx, sy, sz) => { Q.setFromAxisAngle(UP, a); m.setMatrixAt(i, M4.compose(P.set(x, z, -y), Q, S.set(sx, sy, sz))); };
const loading = loadModels(flatShapes);
// Where no plant may stand: roads, lanes, quays, decks, houses, the grounds of a place.
export const barred = (x, y, z, pad = .5) => onRoad(x, y, pad) || placeTop(x, y) !== null || cleared(x, y) || blocked(x, y, z, pad);
// Whether the crown of a tree would hang over a road or a path, at the height of the walker's eyes.
export const overhangs = (x, y, r) => r > 1.2 && onRoad(x, y, .8 * r);

// Is a house within some hundred metres? Trees stand there; farther out the dark dots of the photo are scrub.
let farms;
function tame(x, y) {
  if (!farms) { farms = new Set(); for (const b of world.houses) { const i = Math.floor(b.x / 55), j = Math.floor(b.y / 55); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) farms.add((i + u) * 4096 + j + v); } }
  return farms.has(Math.floor(x / 55) * 4096 + Math.floor(y / 55));
}
// Around Chora and the Cave: olives and carobs, pines above; around Skala gardens and some pines: [x, y, radius].
const GROVE = [-1450, -1230, 480];
export function kindOf(x, y, z) {
  const h = hash(Math.round(x * 3), Math.round(y * 3)), s = shore(x, y), grove = Math.hypot(GROVE[0] - x, GROVE[1] - y) < GROVE[2], built = town(x, y);
  if (BARE.some(([a, b, r, low = 0]) => z > low && Math.hypot(a - x, b - y) < r)) return h < .3 ? 'mastic' : h < .75 ? 'spurge' : 'thyme'; if (!grove && !tame(x, y)) return h < .03 ? 'carob' : 'mastic';
  if (s < 75 && z < 7) return h < .05 && built > .2 ? 'palm' : h < .85 ? 'tamarisk' : 'olive';
  if (built > .3) return h < .05 && z < 25 ? 'palm' : h < .13 ? 'cypress' : h < .28 ? 'fig' : h < .5 ? 'pine' : h < .58 ? 'oleander' : 'olive';
  if (grove) return z > 95 ? (h < .2 ? 'pine' : h < .34 ? 'fig' : h < .7 ? 'carob' : 'olive') : h < .1 ? 'pine' : h < .17 ? 'fig' : h < .58 ? 'carob' : 'olive';
  return h < .04 ? 'cypress' : h < .1 ? 'fig' : h < .25 ? 'pine' : h < .48 ? 'carob' : 'olive';
}
// The terraces under Chora: scrub and low trees run together in patches along the slope, with clearings of straw between them.
const TERRACES = [[-1560, -1420], [-1180, -1420], [-1180, -1000], [-1540, -1000]];
// The north slope of Chora and the slope west of Lambi are dark olive green: pale species take a deeper shade there.
// A field south of Chora and the foot of the monastery's walls seen from it.
const SOUTH = [-1494.2, -1847.5], WALLS = [-1367, -1600];
const DARK = [[[-1600, -1600], [-1180, -1600], [-1180, -1000], [-1540, -1000]], [[640, 4900], [800, 4900], [800, 5040], [640, 5080]]], PALE = {olive: [.52, .58, .5], eucalyptus: [.88, .89, .79], fig: [.8, .56, .9], tamarisk: [.6, .66, .55]};
// The tamarisks behind the beach of Lambi are dark and bluish before the hill.
const LAMBI = [[760, 4740], [1260, 4740], [1260, 5000], [860, 5090], [760, 5090]], BLUISH = [.48, .6, .72];
const wave = (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), m = (a, b, t) => a + (b - a) * t; return m(m(hash(i, j, 41), hash(i + 1, j, 41), u), m(hash(i, j + 1, 41), hash(i + 1, j + 1, 41), u), v); };
// How thick the scrub is at a point of the terraces, 0 to 1; negative elsewhere.
export const thicket = (x, y) => inPoly(x, y, TERRACES) ? .65 * wave(x / 36, y / 19) + .35 * wave(x / 13 + 9, y / 8) : -1;
// A crown of the scrub: a rounded cushion down to the ground, of uneven height.
const scrub = (x, y, z, k) => { const h = hash(Math.round(x * 5), Math.round(y * 5), k), r = 1.5 + 1.5 * hash(Math.round(x * 5), Math.round(y * 5), k + 1), t = plant(h < .55 ? 'mastic' : h < .62 ? 'fig' : 'carob', x, y, z, r); t.tall = r * (1.35 + .9 * hash(Math.round(x * 5), Math.round(y * 5), k + 2)) / t.model.height; t.tint.multiplyScalar(.8); return t; };
// Summits and slopes without a tree: [x, y, radius, height above which they are bare].
const BARE = [[-2000, -2565, 160], [-1370, -4930, 170], [210, -1930, 230, 12], [240, -2170, 170, 20], [1270, 4680, 260, 14]];
// Shades of a species: a dusty or a fresh year, darker or lighter from one plant to the next.
const TONE = {olive: [1.98, 2, 1.4], carob: [1.7, 1.5, 1.9], palm: [1.8, 1.4, 1.15], mastic: [1.15, 1.2, 1.2], tamarisk: [1.75, 1.68, 1.5], tamariskTall: [1.45, 1.36, 1.25], tamariskRound: [1.5, 1.46, 1.2], pine: [.95, .98, 1.35], pineYoung: [.7, .72, .85], pineOld: [.66, .66, .92], pineLow: [1.3, 1.5, 1.05], cypress: [1.02, 1.12, .95], ficus: [1.6, 1.55, 1.5], eucalyptus: [1.05, 1.1, .95], fig: [.6, .63, .52], spurge: [1.95, 2, 1.5], twigs: [2.1, 2, 1.9], thyme: [2, 1.8, 1.4], grass: [1.18, 1.15, .98], oats: [1.2, 1.16, 1]};
const shade = (kind, h, q) => { const [r, g, b] = TONE[kind] || [1, 1, 1], l = .8 + .4 * h; return new THREE.Color(r * l * (.92 + .2 * q), g * l, b * l * (1.05 - .2 * q)); };
/* A plant of a species whose crown is `r` metres in radius. */
export function plant(kind, x, y, z, r, seed = 0) {
  // A cypress stays slim: a broad one would tower over the houses.
  if (kind === 'cypress') r = Math.min(r, .75 + .4 * hash(Math.round(x * 7), Math.round(y * 7), 9));
  const i = Math.round(x * 7), j = Math.round(y * 7), h = hash(i, j, seed + 1), q = hash(i, j, seed + 2), list = models[kind], model = list[Math.floor(h * 7919) % list.length], wide = r / model.radius;
  const tall = wide * (kind === 'cypress' ? .6 + .65 * hash(i, j, seed + 4) : .85 + .3 * hash(i, j, seed + 4));
  // The ragged foot of an olive trunk stays under the ground.
  return {x, y, z: z - .06 - (kind === 'olive' ? .13 * tall : 0), r, kind, model, turn: 6.2832 * hash(i, j, seed + 3), wide, tall, tint: shade(kind, h, q)};
}
// Usual breadth of a crown (m) where the photo gives only a dark spot.
const SPAN = {pine: [1.9, 3.4], cypress: [.7, 1.1], palm: [1.9, 2.5], eucalyptus: [2.6, 4.2], olive: [1.8, 3], carob: [2.1, 3.5], fig: [1.2, 2.1], tamarisk: [1.6, 3.4], oleander: [.8, 1.4], mastic: [.45, 1.05], spurge: [.5, .95], thyme: [.45, .85]};
const VALLEY = [[-1740, -995], [-1590, -995], [-1540, -700], [-1760, -700]], YELLOW = [1.55, 1.38, .55];
const blooms = [], tufts = [];
// Bougainvillea on the walls and geraniums in their pots: [x, y, z, radius, tone].
export function buildFlowers(list) { blooms.push(...list); return new THREE.Group(); }
// Tufts standing in the cracks of a rock: [x, y, z, radius, kind], thyme by default.
export function buildTufts(list) { tufts.push(...list); return new THREE.Group(); }

// A bloom high on a wall: a climber rooted at the foot of that wall, its crown at height z; above the crest of a wall, a plant
// rooted behind it that spills over. Nothing where no wall is near, nor in the joint of two walls.
function climb(x, y, z, r) {
  const g = ground(x, y);
  for (let d = .1; d < 1; d += .1) {
    // The wall lies along the mean of the directions that meet it.
    let u = 0, v = 0; for (let k = 0; k < 32; k++) { const a = k * .19635; if (blocked(x + Math.cos(a) * d, y + Math.sin(a) * d, g + 1, 0)) { u += Math.cos(a); v += Math.sin(a); } }
    const l = Math.hypot(u, v); if (l < .5) continue; u /= l; v /= l;
    const over = !blocked(x + u * (d + .1), y + v * (d + .1), z, 0), s = over ? d - .19 : Math.max(0, d - .16), X = x + u * s, Y = y + v * s;
    if (!blocked(X + .2 * u, Y + .2 * v, g + 1, 0)) return null;
    return Object.assign(plant(over ? 'spill' : 'climber', X, Y, g, r), {turn: over ? Math.atan2(u, -v) : Math.atan2(-u, v), wide: r / .8, tall: (z - g) / 2.2, ledge: true});
  }
  return null;
}
// Trees and shrubs of a chunk, `c.trees`, with their flat views for the distance.
export async function plantChunk(c, group) {
  const X0 = c.cx * world.chunk, Y0 = c.cy * world.chunk, mine = (x, y) => x >= X0 && x < X0 + world.chunk && y >= Y0 && y < Y0 + world.chunk;
  const [list] = await Promise.all([get(`world/chunks/${c.cx}_${c.cy}.json`).then(r => r.json()), loading]); if (!c.near) return;
  const taken = new Set(), out = [], key = (x, y, s) => Math.floor(x / s) * 8192 + Math.floor(y / s) + (s > 4 ? .5 : 0);
  const hold = (x, y, r) => { for (let a = -r; a <= r; a += 1.7) for (let b = -r; b <= r; b += 1.7) if (a * a + b * b <= r * r) taken.add(key(x + a, y + b, 3.4)); };
  // Tamarisks of places that are more than a bush have the dense round crown.
  // A place may give a tint, [r, g, b] factors, as the eighth value of a plant it asks for.
  for (const [x, y, r, kind, high, turned, way] of [...PLANTED, ...(world.planted || []).map(p => p[6] === 'tamarisk' && p[2] > 1.4 ? [p[0], p[1], .85 * p[2], 'tamariskRound', 1.6 * p[2], p[7]] : [p[0], p[1], p[2], p[6], p[8], p[7]])]) if (mine(x, y)) { const z = ground(x, y); if (z < .3 || blocked(x, y, z, .4) || onRoad(x, y, .3)) continue; const t = plant(kind || 'tamarisk', x, y, z, r); if (high) t.tall = high / t.model.height; if (turned) t.tint.multiply(new THREE.Color(...turned)); if (way !== undefined) t.turn = way; out.push(t); hold(x, y, r * .9); }
  for (const [pts, kinds, gap, lo, hi, {tints, patch, top, high} = {}] of WOODS) {
    // The part of the wood that lies in this chunk: a tree stands less than a gap above its cell.
    const [x0, x1, y0, y1] = boxOf(pts), I = Math.max(Math.floor(x0 / gap), Math.floor(X0 / gap) - 1), J = Math.max(Math.floor(y0 / gap), Math.floor(Y0 / gap) - 1), XX = Math.min(x1, X0 + world.chunk), YY = Math.min(y1, Y0 + world.chunk);
    for (let i = I; i * gap < XX; i++) for (let j = J; j * gap < YY; j++) { const x = (i + hash(i, j, 61)) * gap, y = (j + hash(i, j, 62)) * gap; if (!mine(x, y) || !inPoly(x, y, pts) || inAny(x, y, OPEN)) continue; const z = ground(x, y); if (z < 1.5 || shore(x, y) < 12 || barred(x, y, z, 1)) continue; const thick = patch ? (.7 * wave(x / patch[0], y / patch[0]) + .3 * wave(x / patch[0] * 3, y / patch[0] * 3) - patch[1]) / (1 - patch[1]) : 1; if (thick <= 0 || (high && hash(i, j, 67) < .09)) continue; const rise = high && high[0] + (high[1] - high[0]) * hash(i, j, 68), r = high ? Math.max(lo, Math.min(hi, rise * (.36 + .22 * hash(i, j, 63)))) : lo + (hi - lo) * hash(i, j, 63) * (patch ? Math.min(1, .35 + 1.6 * thick) : 1); if (overhangs(x, y, r)) continue; const t = plant(kinds[Math.floor(hash(i, j, 64) * kinds.length)], x, y, z, r); if (high) t.tall = rise / t.model.height; if (top) t.tall = Math.min(t.tall, top * (.7 + .3 * hash(i, j, 66)) / t.model.height); if (tints) t.tint.multiply(new THREE.Color(...tints[Math.floor(hash(i, j, 65) * tints.length)])); out.push(t); hold(x, y, Math.min(2.4, gap * .6)); }
  }
  for (const [u, v, r] of list) {
    const x = X0 + u, y = Y0 + v, k = key(x, y, 3.4); if (taken.has(k) || inAny(x, y, OPEN)) continue; taken.add(k); const z = ground(x, y); if (z < .8 || shore(x, y) < 6 || MILLS.some(([a, b]) => Math.hypot(x - a, y - b) < 22) || barred(x, y, z, .9) || Math.hypot(x, y + 2890) < 26) continue;
    const thick = thicket(x, y);
    if (thick >= 0) {
      const some = hash(Math.round(x * 5), Math.round(y * 5), 7); if (thick < .36 && some > .3) continue;
      if (some < .8) { out.push(scrub(x, y, z, 11)); for (let q = 0; q < Math.round(17 * (thick - .36)); q++) { const A = 2.4 * q + 6.28 * some, X = x + (3 + .75 * q) * Math.cos(A), Y = y + (2.4 + .35 * q) * Math.sin(A), Z = ground(X, Y), c = key(X, Y, 3.4); if (!mine(X, Y) || taken.has(c) || barred(X, Y, Z, .9) || inAny(X, Y, OPEN) || overhangs(X, Y, 3)) continue; taken.add(c); out.push(scrub(X, Y, Z, 21 + q)); } continue; }
    }
    const kind = kindOf(x, y, z), g = key(x, y, 4.4); if (kind !== 'mastic') { if (taken.has(g)) continue; taken.add(g); } const h = hash(Math.round(x * 5), Math.round(y * 5)), [lo, hi] = SPAN[kind], wide = Math.max(lo, Math.min(hi, r * (.75 + .45 * h))) * (inPoly(x, y, DARK[0]) ? .55 + .65 * hash(Math.round(x * 3), Math.round(y * 3), 31) : 1); if (overhangs(x, y, wide)) continue; const t = plant(kind, x, y, z, wide), wood = WOODS.find(w => w[5]?.top && inPoly(x, y, w[0])); if (wood && kind !== 'cypress') t.tall = Math.min(t.tall, wood[5].top * (.7 + .3 * h) / t.model.height); out.push(t);
  }
  for (const [x, y, z, r, k] of blooms) if (mine(x, y)) { const t = z - ground(x, y) < 1.5 ? plant('bougainvillea', x, y, z - r * .6, r * 1.05, Math.round(k * 99)) : climb(x, y, z, r); if (t) out.push(t); }
  for (const [x, y, z, r, kind = 'thyme', tint, high] of tufts) if (mine(x, y)) { const t = Object.assign(plant(kind, x, y, z - .1, r), {ledge: true}); if (high) t.tall = high / t.model.height; if (tint) t.tint.multiply(new THREE.Color(...tint)); out.push(t); }
  // Below Profitis Ilias the trees are dark, and darker and fuller where they stand in clumps.
  for (const t of out) if (/^(olive|carob|fig|mastic|pine)/.test(t.kind) && Math.hypot((t.x - VALE[0]) / VALE[2], (t.y - VALE[1]) / VALE[3]) < 1) {
    const clump = wave(t.x / 34 + 5, t.y / 34) > .52; t.tint.multiplyScalar(clump ? .48 : .66); const grow = clump ? 1.45 : 1.15; t.wide *= grow; t.tall *= grow; }
  // From the field south of Chora nothing planted rises before the walls of the monastery.
  const [sx, sy] = SOUTH, [wx, wy] = WALLS, way = Math.atan2(wy - sy, wx - sx), far = Math.hypot(wx - sx, wy - sy);
  for (const t of out) { const d = Math.hypot(t.x - sx, t.y - sy); if (d < 2 || d > 195 || Math.abs(Math.atan2(t.y - sy, t.x - sx) - way) > .11) continue;
    const eye = ground(sx, sy) + 1.7, room = eye + (ground(wx, wy) - eye) * d / far - t.z - .2, high = t.tall * t.model.height; if (high > room) { const f = Math.max(.15, room / high); t.tall *= f; t.wide *= Math.sqrt(f); } }
  // The orchard beside the cypress wood is olive-dark.
  for (const t of out) if (!/^(cypress|palm|bougainvillea|climber|spill)/.test(t.kind) && Math.hypot(t.x + 1345, t.y + 1725) < 160) { t.tint.r = Math.min(t.tint.r, .8 * t.tint.g); t.tint.multiply(new THREE.Color(.5, .5, .55)); }
  // Below the Cave, towards the harbour, one crown in three has the yellow green of a dry slope.
  for (const t of out) if (t.kind !== 'cypress' && inPoly(t.x, t.y, VALLEY) && hash(Math.round(t.x * 3), Math.round(t.y * 3), 93) < .35) t.tint.multiply(new THREE.Color(...YELLOW));
  for (const t of out) if (PALE[t.kind] && DARK.some(o => inPoly(t.x, t.y, o))) t.tint.multiply(new THREE.Color(...PALE[t.kind])); else if (/^tamarisk/.test(t.kind) && inPoly(t.x, t.y, LAMBI)) t.tint.multiply(new THREE.Color(...BLUISH));
  for (const t of out) if (russet(t.x, t.y)) t.tint.multiply(new THREE.Color(...russet(t.x, t.y)));
  if (!out.length) return; for (const t of out) if (COVER.includes(t.kind)) t.from = LOW; c.trees = out; c.wood = null; moved = at = null;
  for (const low of [false, true]) { const some = out.filter(t => COVER.includes(t.kind) === low); if (some.length) { const m = flats(some, low ? LOWLAND : null); m.castShadow = !low; if (!low) { c.wood = m; hem(m, some); } group.add(m); } }
}
// Trees stand near the eye as full models, then as light ones, then as flat views, each by its own distance; tufts of the ledges alike, over TUFT and LOWLAND.
const TUFT = [10, 15], STRIDE = 4, MOST = 700; let crowds, moved = null;
export const nearTrees = [];
const COVER = ['spurge', 'twigs', 'thyme', 'grass', 'oats'];
// Small leaves and dense cushions show their full model from nearer; a cypress, few triangles behind a hard outline, from farther.
// Among houses, which take most of the triangles, every band is shorter by the share `built`.
const SMALLER = {mastic: .55, oleander: .65, pine: .8, pineYoung: .8, cypress: 1.6};
export const shrink = {near: .42, far: .47};
const scaled = (band, k) => band.map(d => d * k);
/* Bands of a kind, [full to light, light to flat], `built` 0 to 1 by the houses around the tree. */
export const bands = (kind, built = 0) => COVER.includes(kind) ? [TUFT, LOWLAND] : [scaled(NEARBY, (SMALLER[kind] || 1) * (1 - built * (1 - shrink.near))), scaled(OUTER, 1 - built * (1 - shrink.far))];
// A crown several times its model is seen several times as far, so its fades stand that much farther out.
const SIZED = 1.3, LARGEST = 4;
export const size = t => Math.max(1, Math.min(LARGEST, (t.wide || 1) / SIZED));
// Where the frame has no triangles to spare, [x, y, radius]. Every tree seen from the stepped lane, on the open slope too,
// changes as among the houses, whatever its crown, and goes flat SOON times as far; those of the pine wood of the Cave change SHORT times as far as elsewhere.
const LANE = [-1405, -1712, 100], CAVE = [-1678, -1012, 130], SHORT = .8, SOON = .75;
const within = (t, [x, y, r]) => Math.hypot(t.x - x, t.y - y) < r;
export const reachOf = t => within(t, LANE) ? 1 : within(t, CAVE) ? SHORT : size(t);
// Else by the houses around the tree itself, so that its fades stand still while the walker moves.
const builtAt = t => within(t, LANE) ? 1 : t.x === undefined ? 0 : town(t.x, t.y);
export const bandsOf = t => bands(t.kind, t.built ??= builtAt(t)).map((b, i) => scaled(b, (t.reach ??= reachOf(t)) * (i && within(t, LANE) ? SOON : 1)));
// A tree changes where the middle of each band lies, then by the clock; a tuft of a ledge fades by its distance as the low plants do.
const edgesOf = t => t.edges ??= bandsOf(t).map(([a, b]) => (a + b) / 2);
// The flat views of the trees of a chunk, `t.flat` = [mesh, copy] of each; those not near the eye stand whole.
const hem = (m, list) => { turnEach(m, list.flatMap((t, i) => { t.flat = [m, i]; return [0, 0]; })); };
const flatten = t => { if (t.flat) turnAt(...t.flat, shown(t, 2) || GONE); };
const stands = (scene, k) => models[k].map(m => { const o = {near: crowd(m.near, MOST, true), far: crowd(m.far, k in SPAN && !COVER.includes(k) ? MOST : 2 * MOST, true)}; scene.add(o.near, o.far); return o; });
/* Plants of `list` for each model, [full, light]: a tree at the level it shows and, while it changes, at the one it leaves;
   a tuft in both where they fade into each other, and `more` metres beyond. */
export const shared = (list, more) => {
  const by = new Map(); for (const t of list) {
    const e = by.get(t.model) || by.set(t.model, [[], []]).get(t.model);
    if (COVER.includes(t.kind)) { const [a, b] = bandsOf(t); if (t.d < a[1] + more) e[0].push(t); if (t.d > a[0] - more && t.d < b[1] + more) e[1].push(t); } else for (const k of [0, 1]) if (shown(t, k)) e[k].push(t);
  }
  return by;
};
// Farther than this in one call, the eye has jumped: every tree takes its level at once.
const JUMP = 25; let seen = null;
/* Sets the models around the eye; the flat views stand everywhere else. */
export function dressTrees(scene, chunks) {
  if (!isReady()) return; if (globalThis.game && !drawFlat(globalThis.game.renderer)) return;
  if (!crowds) { crowds = {}; for (const k in models) if (!k.startsWith('low_')) crowds[k] = stands(scene, k); }
  const ex = eye.value.x, ey = -eye.value.z, step = moved ? Math.hypot(ex - moved[0], ey - moved[1]) : STRIDE, jump = !seen || Math.hypot(ex - seen[0], ey - seen[1]) > JUMP, fresh = jump || step >= STRIDE; seen = [ex, ey];
  const more = spare(step), far = t => Math.hypot(t.x - ex, t.y - ey, t.z - eye.value.y);
  if (fresh) {
    moved = [ex, ey]; const reach = OUTER[1] + more, s = world.chunk / 2, had = new Set(nearTrees); nearTrees.length = 0;
    for (const c of chunks.values()) if (c.trees && Math.hypot(Math.max(0, Math.abs(ex - c.x) - s), Math.max(0, Math.abs(ey - c.y) - s)) < LARGEST * reach) for (const t of c.trees) { t.d = far(t); if (t.d < OUTER[1] * size(t) + more) { nearTrees.push(t); had.delete(t); } }
    nearTrees.sort((a, b) => a.d - b.d);
    // Those left behind are flat views again.
    for (const t of had) if (!COVER.includes(t.kind)) { t.lv = t.was = 2; flatten(t); }
  }
  let changed = fresh; for (const t of nearTrees) if (!COVER.includes(t.kind) && turnTo(t, t.d = far(t), edgesOf(t), clock.value, jump)) { changed = true; flatten(t); }
  if (!changed) return; const by = shared(nearTrees, more);
  for (const k in crowds) models[k].forEach((m, i) => {
    const [near, light] = by.get(m) || [[], []], o = crowds[k][i];
    if (COVER.includes(k)) { bandEach(o.near, near.flatMap(t => [0, 0, ...bandsOf(t)[0]])); bandEach(o.far, light.flatMap(t => bandsOf(t).flat())); } else { turnEach(o.near, near.flatMap(t => shown(t, 0))); turnEach(o.far, light.flatMap(t => shown(t, 1))); }
    o.near.fill(near); o.far.fill(light);
  });
}

// --- Phrygana ----------------------------------------------------------------
// The hills wear low cushions in clumps, thorn, burnet, thyme, with dry grass at their hem and small stones between. Those of shrubs.js stand near the eye as models and farther as flat views, in squares of N of their cells, filled as the eye comes near.
const N = 33, SIDE = N * CELL, NEAR = 46, LOW = .5; let cover, at = null, filling = false;
/* May a low plant grow here? Not on a strand, a road or among houses. */
export const grows = (X, Y, z) => { const s = shore(X, Y); if (s < 6 || z < 1.2) return false; const wide = strand(X, Y); if (s < 95 && s < Math.max(12, wide * .5 + 3) && wide > 2) return false; return town(X, Y) < .45 && !barred(X, Y, z, .7); };
/* Low plants of the square (I, J), those that stand farthest first, and its stones; it yields after each row. */
export function* fillSquare(I, J) {
  const out = [], rocks = [];
  for (let j = J * N; j < (J + 1) * N; j++) {
    for (let i = I * N; i < (I + 1) * N; i++) {
      for (const t of growing(i, j, grows)) { const h = hash(Math.round(t.x * 9), Math.round(t.y * 9), 97), list = models['low_' + t.kind]; t.model = list[t.v % list.length]; t.from = LOW; t.order = t.kind === 'grass' ? .4 + .6 * h : .8 * h; out.push(t); }
      if (hash(i, j, 98) < .02) { const X = (i + hash(i, j, 99)) * CELL, Y = (j + hash(i, j, 100)) * CELL, z = ground(X, Y); if (grows(X, Y, z)) rocks.push([X, Y, z, .08 + .42 * hash(i, j, 101) ** 3, hash(i, j, 102)]); }
    }
    yield;
  }
  out.sort((a, b) => a.order - b.order); return {out, rocks};
}
// Squares of low plants that come into sight of (x, y): [distance, I, J], those not laid out yet.
function missing(x, y) {
  const R = Math.ceil(SIGHT / SIDE), I = Math.floor(x / SIDE), J = Math.floor(y / SIDE), out = [];
  for (let i = I - R; i <= I + R; i++) for (let j = J - R; j <= J + R; j++) { const d = Math.hypot((i + .5) * SIDE - x, (j + .5) * SIDE - y); if (d < SIGHT && !cover.has(i + '_' + j)) out.push([d, i, j]); }
  return out;
}
// Is every low plant in sight of the eye laid out and dressed?
export const full = () => !!cover && !filling && !!at && !missing(eye.value.x, -eye.value.z).length;
async function fillCover(scene, x, y) {
  if (filling) return; filling = true; const todo = missing(x, y);
  todo.sort((a, b) => a[0] - b[0]); let t = performance.now();
  for (const [d, i, j] of todo) {
    if (Math.hypot(eye.value.x - x, -eye.value.z - y) > SIDE) break; const g = fillSquare(i, j); let s; while (!(s = g.next()).done) if (performance.now() - t > 4) { await new Promise(r => setTimeout(r)); t = performance.now(); }
    const {out, rocks} = s.value, e = {i, j, rocks, order: Float64Array.from(out, t => t.order)}; if (out.length) { e.mesh = arrive(flats(out, LOWLAND)); scene.add(e.mesh); } cover.set(i + '_' + j, e); if (d < 2 * SIDE) at = null;
  }
  filling = false;
}
let stones;
export function dressGround(scene, x, y) {
  if (!isReady() || !crowds) return; cover ||= new Map(); const ex = eye.value.x, ey = -eye.value.z;
  stones ||= new THREE.InstancedMesh(block(5, 1), stone(), 1500);
  if (!stones.parent) { stones.setColorAt(0, C.set(1, 1, 1)); stones.count = 0; stones.frustumCulled = false; stones.castShadow = stones.receiveShadow = true; scene.add(stones); }
  dressShrubs(scene, grows);
  fillCover(scene, ex, ey); if (at && Math.hypot(ex - at[0], ey - at[1]) < 5) return; at = [ex, ey]; const loose = [];
  for (const [k, e] of cover) {
    const d = Math.hypot(Math.max(0, Math.abs((e.i + .5) * SIDE - ex) - SIDE / 2), Math.max(0, Math.abs((e.j + .5) * SIDE - ey) - SIDE / 2)); if (d > SIGHT + 2 * SIDE) { if (e.mesh) { scene.remove(e.mesh); e.mesh.geometry.dispose(); e.mesh.dispose(); } cover.delete(k); continue; }
    if (e.mesh) { const s = 1.08 * standing(Math.max(0, d - 6)), n = e.order.findIndex(o => o > s); e.mesh.count = n < 0 ? e.order.length : n; } if (d > NEAR + 6) continue; for (const r of e.rocks) if (Math.hypot(r[0] - ex, r[1] - ey) < 48) loose.push(r);
  }
  stones.count = Math.min(1500, loose.length); for (let i = 0; i < stones.count; i++) { const [X, Y, z, r, h] = loose[i]; place(stones, i, X, Y, z + .02, h * 40, r * 1.4, r, r); stones.setColorAt(i, C.setHSL(.07, .16, .72 + .2 * h)); }
  stones.instanceMatrix.needsUpdate = stones.instanceColor.needsUpdate = true;
}
