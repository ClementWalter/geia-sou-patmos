// Monastery of Saint John on its true outline: battered curtain walls, bastions, round towers, battlements, white courts, domes, belfry.
import * as THREE from 'three';
import {world, ground, addSolid, hash, ramp, onRoad, inPoly} from '../world.js';
import {Kit, facade, nearby, grow, ccw, rect, round, along} from '../kit.js';

export const ABBEY = [-1368, -1594];
const DRESSED = [1, 1.12, 1.42], BELFRY = [.29, .32, .39], EDGE = [.6, .6, .58];
const LIME = [.8, .79, .76], ROOF = [.72, .7, .66], IRON = [.03, .03, .03], DARK = [.24, .15, .1], RAIL = [.34, .09, .06];
// Honey stone, warmer where lichen grows on the sides that face the morning sun, greyer to the north.
const stoneAt = (n, seed, tone = 1) => { const s = Math.max(0, n[0] * .8 - n[1] * .4), N = ramp(-.1, .8, n[1]), v = (.86 + .12 * hash(seed, 71)) * tone * (1 - .16 * Math.min(1, s)); return [v * (1 + .06 * s) * (1 - .04 * N), v * (.95 - .02 * s) * (1 + .06 * N), v * (.88 - .13 * s) * (1 + .13 * N)]; };

// Rubble and dressed blocks brought to one family of tones.
const TONE = {rubble: [1.12, 1.28, 1.75], sandstone: [1.24, 1.6, 2.3]}, toned = (name, c) => TONE[name] ? c.map((v, k) => v * TONE[name][k]) : c;
// Battlements along the edges of an outline: small, close, two-horned, some of those that look south and west limed.
function merlons(kit, P, z, {step = 1.5, wide = .98, high = 1.1, deep = .45, limed = 0, tone = 1, bare = () => false} = {}) {
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length], {l, d, n} = along(p, q), N = Math.max(1, Math.round(l / step)), w = l / N; if (l < .7) return;
    for (let k = 0; k < N; k++) {
      const t = (k + .5) * w, white = n[1] < -.2 && n[0] < .5 && hash(i, k, 73) < limed, h = high * (.68 + .6 * hash(i, k, Math.round(p[0]))), name = white ? 'plaster_old' : 'sandstone', c = white ? LIME : weathered(toned('sandstone', stoneAt(n, i * 31 + k, tone))).map(v => v * 1.12), at = (u, o) => [p[0] + d[0] * (t + u) - n[0] * o, p[1] + d[1] * (t + u) - n[1] * o], m = Math.max(wide * w / step, .6 * h) / 2; if (bare(...at(0, .2))) continue;
      for (const g of [-1, 1]) { const [a, b] = g < 0 ? [-m, 0] : [0, m], C = [at(a, 0), at(b, 0), at(b, deep), at(a, deep)], H = g < 0 ? [h, h * .66, h * .66, h] : [h * .66, h, h, h * .66]; kit.skin(name, C, z, C, H.map(v => z + v), c); kit.poly(name, C.map((v, f) => [...v, z + H[f]]), c); }
    }
  });
}
const smooth = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = ramp(0, 1, x - i), g = ramp(0, 1, y - j), m = (a, b, t) => a + (b - a) * t; return m(m(hash(i, j, 91), hash(i + 1, j, 91), f), m(hash(i, j + 1, 91), hash(i + 1, j + 1, 91), f), g); };
// Height of the ground at the walls, where damp darkens the stone.
const HEEL = 222;
// Colour of the masonry at a point: brown, grey and buff stones side by side; `ochre` is the share of lichen.
const mason = (base, ochre = 0) => p => {
  const k0 = .6 + .2 * Math.min(1, ochre * 2);
  const u = p[0] - p[1] * .63, z = p[2], fine = smooth(u / .8, z / .55), brown = ramp(.5, .72, fine), grey = ramp(.5, .75, smooth(u / 1.2 + 20, z / .8 + 7)), m = ramp(.28, .62, .7 * smooth(u / 3.1, z / 2.3) + .3 * fine) * ochre, v = (.5 + .88 * smooth(u / 4.5 + 5, z / 5.5)) * (.66 + .34 * ramp(HEEL, HEEL + 11, z + 3 * smooth(u / 3 + 9, 2)));
  return base.map((c, k) => c * v * (1 - k0 * brown * [.2, .29, .36][k]) * (1 + k0 * grey * [-.05, .02, .14][k]) * (1 + m * [.25, .05, -.4][k]));
};
/* Lichen on a foot from A to B under a ledge that goes from height a to b: honey ochre in mottled patches, strongest under the ledge, some of them beginning lower, broken towards the ground at `low`; within reach of a passer-by the stone is bare but for single patches.
   `honey(f)` and `rust(f)` are its shares at the fraction f of the way from A to B; rust keeps to the upper part. */
const lichen = (base, A, B, a, b, low, honey, rust = () => 0) => { const stone = mason(base), L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], seed = Math.round(A[0] * 3 + A[1]); return p => {
  const t = (p[0] - A[0]) * d[0] + (p[1] - A[1]) * d[1], f = Math.min(1, Math.max(0, t / L)), top = a + (b - a) * f, u = top - p[2], deep = u / Math.max(1, top - low), fine = smooth(t / .8 + seed, u / .7);
  const head = ramp(0, 1.4, u + .5 - 5 * ramp(.6, .9, smooth(t / 1.7 + seed, 7))), patch = ramp(.3, .62, .7 * smooth(t / 2 + seed, u / 2.6) + .3 * fine), bare = Math.max(ramp(4.5, 8.5, p[2] - low - 1.2), .75 * ramp(.66, .8, smooth(t / 1.4 + seed + 9, p[2] / 1.3))), h = honey(f) * head * bare * (.5 + .5 * patch) * (1 - .6 * ramp(.35, 1, deep) * (1 - .6 * patch)) * (.75 + .25 * fine);
  const m = rust(f) * head * ramp(.38, .68, .6 * smooth(t / 1.5 + seed + 5, u / 3) + .4 * fine) * (1 - ramp(.25, .7, deep));
  return stone(p).map((v, k) => v * (1 + h * [.14, .06, -.12][k]) * (1 + m * bare * [.12, -.03, -.15][k])); }; };
const sunny = n => ramp(.1, .8, .92 * n[0] - .38 * n[1]);
// Grey-brown weathering of the walls, warmer on the feet that lean south.
const weathered = base => base.map((v, k) => v * [.45, .48, .54][k]), warmed = base => base.map((v, k) => v * [.48, .5, .545][k]);
// Smaller stones on the last `n` coordinates laid in a sheet.
const finer = (s, n) => { for (let k = s.uv.length - n; k < s.uv.length; k++) s.uv[k] *= 1.45; };
// Leaning foot between two level lines, laid as a net whose corners carry the colour that `stain` gives.
function slope(kit, A, B, C, D, n, base, stain) {
  const mix = (p, q, t) => p.map((v, k) => v + (q[k] - v) * t), W = Math.max(1, Math.round(Math.hypot(B[0] - A[0], B[1] - A[1]) / .9)), H = Math.max(2, Math.round(Math.hypot(...D.map((v, k) => v - A[k])) / .8)), tint = stain ?? mason((n[1] < -.5 ? warmed : weathered)(base), .06 * sunny(n));
  const at = (i, j) => mix(mix(A, B, i / W), mix(D, C, i / W), j / H);
  for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) { const Q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; kit.poly('sandstone', Q, Q.map(tint)); finer(kit.sheet('sandstone'), 8); }
}
// Round wall between two outlines, smooth, with its stones mixed.
function drum(kit, name, P, z0, Q, z1, base, small = false) {
  const N = P.length, H = Math.max(2, Math.round((z1 - Math.min(...z0)) / .9)), s = kit.sheet(name), at = s.p.length / 3;
  for (let i = 0; i <= N; i++) { const k = i % N, a = along(P[(k + N - 1) % N], P[(k + 1) % N]).n, east = small ? .8 * ramp(.1, .8, a[0]) : 0, tint = east ? lichen(weathered(base), [P[k][0] - a[1] * .1, P[k][1] + a[0] * .1], P[k], z1, z1, z0[k], () => east) : mason(weathered(base), .06 * sunny(a)), out = (P[k][0] - Q[k][0]) * a[0] + (P[k][1] - Q[k][1]) * a[1], rise = z1 - z0[k], l = Math.hypot(rise, out), n = [a[0] * rise / l, a[1] * rise / l, out / l];
    for (let j = 0; j <= H; j++) { const f = j / H, p = [P[k][0] + (Q[k][0] - P[k][0]) * f, P[k][1] + (Q[k][1] - P[k][1]) * f, z0[k] + rise * f]; kit.vertex(s, ...p, n, tint(p)); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < H; j++) { const k = at + i * (H + 1) + j, q = k + H + 1; s.i.push(k, q, q + 1, k, q + 1, k + 1); }
  if (small) finer(s, 2 * (N + 1) * (H + 1));
}
/* Great sloping foot of the north-east corner: one plane against the east wall, rising towards the round tower, one against the north-east wall, closed to the south, with narrow slits. Returns its foot. */
function talus(kit, z, top, base) {
  const S = [-1335, -1589.6], E = [-1334.6, -1573.7], N = [-1345.7, -1567.1], up = (p, h) => [...p, h], s = up([-1338.6, -1581.6], top + 2.6), e = up([-1336.9, -1575.2], top), n = up([-1346.7, -1570], top);
  slope(kit, up(S, z), up(E, z), e, s, along(S, E).n, base, lichen(weathered(base), S, E, s[2], e[2], z, () => 1, f => .35 * f)); slope(kit, up(E, z), up(N, z), n, e, along(E, N).n, base, lichen(weathered(base), E, N, e[2], n[2], z, f => .85 - .7 * f, f => 1 - ramp(.3, .75, f)));
  const slit = (A, B, C, D, u, v) => { const m = (p, q, t) => p.map((c, k) => c + (q[k] - c) * t), q = m(m(A, B, u), m(D, C, u), v); kit.box('wood', q[0], q[1], q[2], .16, .5, .95, Math.atan2(B[1] - A[1], B[0] - A[0]), [.05, .05, .05]); };
  for (const [u, v] of [[.42, .62], [.8, .5]]) slit(up(S, z), up(E, z), e, s, u, v); for (const [u, v] of [[.2, .72], [.5, .6], [.82, .74]]) slit(up(E, z), up(N, z), n, e, u, v);
  slope(kit, up([-1341, -1589.6], z), up(S, z), s, up([-1341, -1584], top + 2.6), [0, -1], base); return [[-1341, -1589.6], S, E, N, [-1347, -1571]];
}
/* Buttress leaning on a wall at c, whose outward side is n: `w` wide, standing `deep` before the wall at its foot, dying into it at `top` under a coping of red tiles, three small windows below. Returns its foot. */
function buttress(kit, c, n, w, deep, top, base) {
  const d = [-n[1], n[0]], turn = Math.atan2(d[1], d[0]), at = (t, o) => [c[0] + d[0] * t + n[0] * o, c[1] + d[1] * t + n[1] * o], z = Math.min(...[-w, w].map(t => ground(...at(t / 2, deep)))) - 1.2, W = w / 2, V = W - .7, high = top - .9;
  const wall = t => [...at(t, -1), z], foot = t => [...at(t, deep), z], head = t => [...at(t, 1), high], back = t => [...at(t, -.2), top], e = v => v.map(k => -k);
  slope(kit, foot(-W), foot(W), head(V), head(-V), n, base); kit.poly('rubble', [head(-V), head(V), back(V), back(-V)], [.55, .3, .23]);
  slope(kit, wall(-W), foot(-W), head(-V), back(-V), e(d), base); slope(kit, foot(W), wall(W), back(V), head(V), d, base);
  const f = .72; for (const t of [-.55, 0, .55]) kit.box('wood', ...at(t * W, deep + (1 - deep) * f - .1), z + (high - z) * f, .55, .5, .7, turn, DARK);
  return [at(-W, -1), at(-W, deep), at(W, deep), at(W, -1)];
}
/* Fortified volume on outline P up to `top`: foot leaning out by `lean` below `knee`, a string course there, windows above, parapet and battlements.
   `soft` smooths round towers; `win(i, l)` gives the openings of side i, heights counted down from the top. */
function bastion(kit, near, P, top, {lean = 0, knee = 0, course = false, soft = false, tone = 1, limed = 0, win = () => [], roof = 'plaster_old', roofCol = ROOF, walk = 1.1, stone = 'sandstone', bare} = {}) {
  const F = lean ? grow(P, lean) : P, foot = F.map(p => ground(...p) - 1.5), K = lean ? P.map((p, i) => Math.max(knee, foot[i] + 2)) : foot;
  // Each volume has its own age: lighter or darker, warmer or greyer.
  const own = hash(Math.round(P[0][0] * 7), Math.round(P[0][1] * 7), 77), cast = hash(Math.round(P[0][0] * 7), Math.round(P[0][1] * 7), 78) - .5, aged = c => c.map((v, k) => v * (.84 + .3 * own) * (1 + cast * [.1, 0, -.16][k]));
  const colour = i => aged(stoneAt(along(P[i], P[(i + 1) % P.length]).n, Math.round(P[i][0] * 3 + P[i][1]), tone));
  if (soft) { const c = aged([.86 * tone, .79 * tone, .67 * tone]); if (lean) drum(kit, 'sandstone', F, foot, P, Math.max(...K), toned('sandstone', c), true); drum(kit, stone, P, K, P, top, toned(stone, c)); }
  else P.forEach((p, i) => {
    const j = (i + 1) % P.length, q = P[j], c = colour(i), l = along(p, q).l; if (l < .05) return;
    if (lean) {
      // The batter in two leaning courses, the lower one flatter.
      const mid = k => [(F[k][0] * .42 + P[k][0] * .58), (F[k][1] * .42 + P[k][1] * .58), foot[k] + (K[k] - foot[k]) * .5], n = along(p, q).n, tone0 = toned('sandstone', c), east = ramp(.15, .75, n[0]), stain = east ? lichen(weathered(tone0), p, q, K[i], K[j], Math.min(foot[i], foot[j]), () => .95 * east, () => n[1] > .2 ? .7 * east : 0) : undefined;
      slope(kit, [...F[i], foot[i]], [...F[j], foot[j]], mid(j), mid(i), n, tone0, stain); slope(kit, mid(i), mid(j), [...q, K[j]], [...p, K[i]], n, tone0, stain);
    }
    const holes = win(i, l).filter(o => top - o.down - .3 > Math.max(K[i], K[j]) && o.t > o.w / 2 + .35 && o.t < l - o.w / 2 - .35).map(o => ({kind: 'window', frame: .15, stoneCol: BELFRY, col: DARK, deep: .35, ...o, z: top - o.down}));
    facade(kit, near, p, q, [K[i], K[j]], top, holes, {wall: stone, col: mason(weathered(toned(stone, c)), .1 * sunny(along(p, q).n)), stone: 'ashlar', stoneCol: DRESSED});
  });
  if (course) { const G = grow(P, .16), c = BELFRY; const z = Math.max(...K); kit.skin('ashlar', G, z - .14, G, z + .14, c, soft); kit.skin('ashlar', G, z + .14, P, z + .26, c, soft); kit.skin('ashlar', P, z - .3, G, z - .14, c, soft); }
  // Inner face of the parapet and the roof behind it.
  const I = grow(P, -.5), r = top - walk; P.forEach((p, i) => { const j = (i + 1) % P.length; kit.poly('plaster_old', [[...I[j], r], [...I[i], r], [...I[i], top], [...I[j], top]], LIME); kit.poly('sandstone', [[...p, top], [...P[j], top], [...I[j], top], [...I[i], top]], weathered(toned('sandstone', colour(i)))); });
  kit.flat(roof, P, r, roofCol); merlons(kit, P, top, {limed, tone, bare});
}

// Upright slab of dressed stone pierced by arches: centre, turn, levels [half width, z0, z1, [[x, radius, sill, spring]]].
function pierced(kit, x, y, turn, w, z0, h, holes, deep, col, name = 'ashlar') {
  const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(q => new THREE.Vector2(...q)));
  for (const [t, r, a, b] of holes) { const o = new THREE.Path(); o.moveTo(t - r, a); o.lineTo(t - r, b); o.absarc(t, b, r, Math.PI, 0, true); o.lineTo(t + r, a); o.closePath(); s.holes.push(o); }
  kit.geo(name, new THREE.ExtrudeGeometry(s, {depth: deep, bevelEnabled: false, curveSegments: 14}).translate(0, 0, -deep / 2), col, x, y, z0, {ry: turn});
}
const BELL = new THREE.LatheGeometry([[0, .5], [.12, .49], [.2, .42], [.25, .25], [.3, .08], [.42, -.06], [.4, -.08], [.34, -.02]].map(q => new THREE.Vector2(...q)).reverse(), 18);
export function belfry(kit, near, x, y, z, turn, k = 1, col = DRESSED) {
  const at = (t, o = 0) => [x + t * Math.cos(turn) - o * Math.sin(turn), y + t * Math.sin(turn) + o * Math.cos(turn)], deep = .72 * k;
  const tier = (w, z0, h, holes) => {
    pierced(kit, x, y, turn, w * k, z0, h * k, holes.map(q => q.map(v => v * k)), deep, col);
    // Imposts under the arches, a cornice, horned merlons.
    const edge = [-w / 2, ...holes.flatMap(([t, r]) => [t - r, t + r]), w / 2]; for (let i = 0; i < edge.length; i += 2) { const a = (edge[i] + edge[i + 1]) / 2 * k, b = (edge[i + 1] - edge[i]) * k; kit.box('ashlar', ...at(a), z0 + holes[0][3] * k - .1 * k, b + .14 * k, deep + .16 * k, .18 * k, turn, col); }
    kit.box('ashlar', ...at(0), z0 + h * k - .04, w * k + .12 * k, deep + .14 * k, .12 * k, turn, col);
    const N = Math.round(w / .95), s = w * k / N; for (let i = 0; i < N; i++) for (const g of [-1, 1]) { const m = (i + .5) * s - w * k / 2, a = at(m + g * s * .38, -.17 * k), b = at(m, -.17 * k), c = at(m, .17 * k), e = at(m + g * s * .38, .17 * k), u = z0 + h * k + .08 * k, P = g > 0 ? [b, a, e, c] : [a, b, c, e], H = g > 0 ? [.18, .52, .52, .18] : [.52, .18, .18, .52]; kit.skin('ashlar', P, u, P, H.map(v => u + v * k), col); kit.poly('ashlar', P.map((p, q) => [...p, u + H[q] * k]), col); }
    for (const [t, r, , b] of holes) { const p = at(t * k); kit.geo('metal', BELL, [.32, .42, .34], ...p, z0 + (b - .55 * r) * k, {s: r * 1.45 * k}); (near ?? kit).box('wood', ...p, z0 + (b + .15 * r) * k, 2 * r * k, .13 * k, .13 * k, turn, DARK); near?.box('metal', ...p, z0 + (b - 1.05 * r) * k, .06 * k, .06 * k, .5 * r * k, turn, IRON); }
  };
  tier(5.4, z, 5, [[-1.74, .64, .7, 3.35], [0, .78, .7, 3.25], [1.74, .64, .7, 3.35]]); tier(3.6, z + 5.1 * k, 2.6, [[-.84, .56, .2, 1.45], [.84, .56, .2, 1.45]]);
  return {ends: [at(-2.7 * k), at(2.7 * k)], top: z + 8.2 * k};
}

const outer = () => { const P = []; for (let k = 0; k < world.abbey.length; k += 2) P.push([world.abbey[k], world.abbey[k + 1]]); return ccw(P); };
// Place contract: the chapel of the Holy Apostles replaces the generated one; nothing grows within the walls nor on their feet.
export const claims = b => !!b.church && Math.hypot(b.x - HOLY[0], b.y - HOLY[1]) < 3;
export const clear = [];
export function build(scene) {
  const kit = new Kit({great: true}), near = new Kit(), Q = outer(), base = Q.reduce((s, p) => s + ground(...p), 0) / Q.length, WALL = base + 17.2, KEEP = WALL + 6, feet = []; clear.push(grow(Q, 6));
  // Small windows scattered over the sides, two rows under the battlements.
  const some = (seed, share = .22, rows = [3.1, 6.6], pitch = 3.2) => (i, l) => rows.flatMap((down, r) => { const N = Math.floor(l / pitch), out = []; for (let k = 0; k < N; k++) if (hash(seed + i, k, r + 5) < share) { const slit = hash(seed + i, k, r + 9) < .3; const odd = hash(seed + i, k, r + 13) - .5; out.push({t: (k + .5 + odd * .5) * l / N, w: slit ? .28 : .52 + .16 * Math.abs(odd), h: slit ? .8 : .7 + .2 * hash(seed + i, k, r + 17), down: down + odd * .7, kind: slit ? 'slit' : 'window', lit: hash(seed, i, k) < .3}); } return out; });
  const LOW = WALL - 2.2, SOUTH = [[-1390, -1605.2], [-1356.8, -1613.9]], volumes = [
    // [outline, height, dress].
    // The west block, highest of all, white on its roofs.
    [ccw([[-1403, -1595.5], [-1400.6, -1587.6], [-1402.2, -1587], [-1403.8, -1582.5], [-1400, -1580.9], [-1396.8, -1577.6], [-1388.6, -1579.2], [-1383, -1577], [-1390.5, -1599.8], [-1398.4, -1597.6]]), KEEP, {win: some(200, .62, [3, 6.6, 10]), limed: .95}],
    // The middle step of the skyline, set back behind the northern bastions.
    [[[-1379, -1586], [-1366, -1586], [-1366, -1571], [-1379, -1574]], WALL + 1.6, {win: some(1200, .3), limed: .7}],
    // The east front, from the south: round tower, square tower on its sloping base, second round tower, then the corner above the great foot.
    [round(-1339.1, -1597.3, 2.98), WALL + .4, {lean: 3.2, knee: base + 9, soft: true, tone: 1}],
    [ccw([[-1336.7, -1588.5], [-1339.5, -1594.7], [-1346, -1591.8], [-1343.2, -1585.6]]), WALL + .2, {lean: 2.6, knee: WALL - 5.2, win: some(400, .5, [2.6], 2.2), tone: 1.02}],
    [round(-1339.3, -1582.1, 3.38), WALL + 1.4, {soft: true, tone: 1.03}],
    [ccw([[-1339.6, -1587], [-1338.5, -1578.8], [-1336.6, -1574.9], [-1346.8, -1569.6], [-1349, -1574], [-1345, -1586]]), WALL, {win: some(300, .6, [2.5], 2.4), tone: 1.05}],
    // The square pier beside the entrance, and the block on its other side.
    [ccw([[-1345.5, -1566.9], [-1347.6, -1571.3], [-1354.1, -1568.6], [-1352, -1564.3]]), WALL - .5, {win: some(500, .3, [6]), roof: 'roof_tile', tone: .98}],
    [ccw([[-1358, -1565.2], [-1357.6, -1564], [-1362.9, -1562.4], [-1366, -1567.9], [-1360.2, -1570.6]]), WALL - 1.7, {win: some(600, .4, [4.4, 8]), roof: 'roof_tile', limed: .3, tone: .95}],
    // Sloping feet along the north.
    [rect(-1366.2, -1570.2, 5.6, 5, -.25), WALL - 1.2, {lean: 3.0, knee: WALL - 5, win: some(900, .3), limed: .5, tone: .93}],
    [rect(-1377, -1574, 7.6, 7, .25), WALL + 1, {lean: 3, knee: base + 10, win: some(1000, .34, [3, 6.6]), limed: .5, tone: .93}],
    [rect(-1392.6, -1581.6, 7.6, 6, .2), KEEP + .5, {limed: .8, lean: .5, knee: base + 8, win: some(1100, .34, [3, 6.6, 10]), tone: .95}],
    // The south front: a square upright block before the high one, a square tower at the far corner.
    [ccw([[-1399.7, -1602.3], [-1392.8, -1604.3], [-1393.4, -1607.4], [-1391.4, -1608.8], [-1385.4, -1607.4], [-1384.4, -1602], [-1397.6, -1597]]), WALL + 1, {win: some(700, .5, [2.6, 5.8]), limed: .8, tone: .98}],
    [ccw([[-1358.3, -1613.6], [-1356.8, -1617], [-1353.4, -1617], [-1351.2, -1615.9], [-1346.6, -1611.2], [-1350, -1608]]), WALL - 1, {lean: .05, knee: WALL - 6.6, course: true, win: some(800, .4, [2.6]), limed: .35, tone: .97}]];
  // Outer wall, without battlements where a volume stands and along the south, where white storeys rise above it.
  const south = along(...SOUTH), bySouth = (x, y) => (x - SOUTH[0][0]) * south.n[0] + (y - SOUTH[0][1]) * south.n[1] > -.6 && x < -1357;
  bastion(kit, near, Q, LOW, {win: (i, l) => l > 25 ? some(100, .5, [1.8, 5, 8.6], 2.8)(i, l) : some(100)(i, l), limed: .3, roof: 'paving', bare: (x, y) => bySouth(x, y) || volumes.some(([O]) => inPoly(x, y, grow(O, .5)))});
  addSolid(Q, KEEP);
  for (const [O, h, o] of volumes) { bastion(kit, near, O, h, o); const F = grow(O, o.lean ?? 0); feet.push(F); addSolid(O, h); addSolid(grow(F, -Math.min(.35, (o.lean ?? 0) * .3)), Math.max(...F.map(p => ground(...p))) + 2.2); }
  { const F = buttress(kit, [-1376.8, -1608.7], south.n, 12.4, 3, WALL - 4.9, toned('sandstone', stoneAt(south.n, 9))); feet.push(F); addSolid(grow(F, -.3), ground(-1378, -1611) + 3); }
  { const F = talus(kit, Math.min(...[[-1335, -1589.6], [-1334.6, -1573.7], [-1345.7, -1567.1]].map(p => ground(...p))) - 1.2, WALL - 4.4, toned('sandstone', stoneAt([1, 0], 5, 1.03))); feet.push(F); addSolid(grow(F, -.3), Math.max(...F.map(p => ground(...p))) + 3); }
  // Wide ramp of stone leaning on the east front, between its round towers.
  { const F = [[-1334.3, -1594], [-1335.1, -1581]], H = [[-1337.3, -1593.5], [-1337.8, -1583.5]], z = Math.min(...F.map(p => ground(...p))) - 1.2, high = WALL - 5, stone = toned('sandstone', stoneAt([1, 0], 11)), up = (p, h) => [...p, h], back = p => [p[0] - 2, p[1]];
    slope(kit, up(F[0], z), up(F[1], z), up(H[1], high), up(H[0], high), [1, 0], stone);
    slope(kit, up(back(F[0]), z), up(F[0], z), up(H[0], high), up(back(H[0]), high), [0, -1], stone); slope(kit, up(F[1], z), up(back(F[1]), z), up(back(H[1]), high), up(H[1], high), [0, 1], stone);
    const G = [back(F[0]), F[0], F[1], back(F[1])]; feet.push(G); addSolid(grow(G, -.3), Math.max(...F.map(p => ground(...p))) + 3); }
  // The belfry stands over the entrance and lies along the north wall.
  const [[bx, by], T] = [BELLS[0](0, 0), BELLS[1]]; court(kit, near, LOW - 1.1); kit.box('sandstone', bx, by, LOW - 1.3, 5, 1.5, 3.8, T, CHAPEL()); const bell = belfry(kit, near, bx, by, WALL + .2, T, .95, [.39, .43, .52]);
  apostles(kit, near);
  gate(kit, near, LOW); garden(kit);
  const far = kit.meshes(), detail = nearby(near, ...ABBEY, base + 8, 220); scene.add(far, detail); return {far, detail, base, wall: WALL, keep: KEEP, feet, bell, triangles: kit.triangles + near.triangles};
}
// White houses of the courts over the walks, tiled roofs to the east, domes of the main church.
// Place of the belfry: point `t` along it and `o` out of the wall, and its turn.
const BELLS = [(t, o) => [-1355 + t * Math.cos(-.38) - o * Math.sin(-.38), -1566.4 + t * Math.sin(-.38) + o * Math.cos(-.38)], -.38];
// Half ring of stones around an arch.
function ring(r0, r1, deep) { const s = new THREE.Shape(); s.absarc(0, 0, r1, 0, Math.PI, false); s.lineTo(-r0, 0); s.absarc(0, 0, r0, Math.PI, 0, true); s.closePath(); return new THREE.ExtrudeGeometry(s, {depth: deep, bevelEnabled: false, curveSegments: 14}).translate(0, 0, -deep / 2); }
function court(kit, near, z) {
  const T = -.26, wins = (l, h) => { const N = Math.floor(l / 3.6), out = []; for (let k = 0; k < N; k++) { const odd = hash(Math.round(l * 31), k, 14) - .5; if (Math.abs(odd) < .43) out.push({t: (k + .5 + odd * .6) * l / N, z: z + h - 2.4 + odd * .4, w: .6, h: .8 + .3 * Math.abs(odd), kind: 'window', col: DARK, frame: .14, lit: k % 3 === 0}); } return out; };
  for (const [x, y, w, d, h, tiled] of [[-1372, -1589, 15, 11, 4.6], [-1386, -1590, 7, 20, 2.4], [-1378.5, -1602.2, 11, 6, 4.5], [-1366, -1605.6, 13.5, 6.4, 5.2], [-1354.6, -1607.4, 8.5, 7.5, 5.6], [-1356, -1599.6, 11, 5, 3.2, 1], [-1345.5, -1590, 8, 12, 2.8, 1], [-1344.5, -1577.5, 5, 5, 2.2, 1]]) {
    const R = rect(x, y, w, d, T); R.forEach((p, i) => { const q = R[(i + 1) % 4], l = along(p, q).l; facade(kit, near, p, q, z - .3, z + h, wins(l, h), {wall: 'plaster_old', col: LIME}); });
    if (!tiled) { kit.flat('plaster_old', R, z + h - .02, ROOF); merlons(kit, R, z + h, {limed: 1, high: .6, step: 1.3, wide: .8, deep: .35}); continue; }
    const G = grow(R, .35), a = [(G[0][0] + G[3][0]) / 2, (G[0][1] + G[3][1]) / 2], b = [(G[1][0] + G[2][0]) / 2, (G[1][1] + G[2][1]) / 2], u = Math.min(.45, d / 2 / w), A = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, z + h + d * .2], B = [b[0] - (b[0] - a[0]) * u, b[1] - (b[1] - a[1]) * u, z + h + d * .2], e = z + h;
    for (const F of [[[...G[0], e], [...G[1], e], B, A], [[...G[1], e], [...G[2], e], B], [[...G[2], e], [...G[3], e], A, B], [[...G[3], e], [...G[0], e], A]]) kit.poly('roof_tile', F, [.62, .66, .7]); kit.flat('wood', G, e, DARK, true);
  }
  for (const [x, y, r, h] of [[-1373.4, -1598, 2, 4.7], [-1364, -1602.6, 2.2, 5.2]]) {
    kit.drum('plaster_old', x, y, z + h - .4, r * 1.06, r * 1.06, .7, LIME); kit.dome('roof_tile', x, y, z + h + .3, r, [.3, .36, .42], .72);
    const q = z + h + .3 + r * .72; near.box('metal', x, y, q, .07, .07, 1.1, 0, IRON); near.box('metal', x, y, q + .7, .55, .07, .07, 0, IRON);
  }
  domed(kit, -1350, -1579, z, 5.4, 5, 2, .25);
  pierced(kit, -1376.5, -1601, .25, 3, z + 3.2, 2.7, [[-.68, .5, 0, 1.6], [.68, .5, 0, 1.6]], .5, DRESSED); for (const t of [-.68, .68]) kit.geo('metal', BELL, [.32, .42, .34], -1376.5 + t * .97, -1601 + t * .25, z + 4.7, {s: .7});
  // The narrow court under the belfry: low white walls on arches across it, a white front below the bells, a stair with a red rail on its right along a white house.
  const [at, a] = BELLS, white = [.8, .79, .76];
  for (const o of [-5.2, -8.2, -11.2]) { pierced(kit, ...at(-1, o), a, 8, z, 2.4, [[0, 1.5, 0, .35]], .45, white, 'plaster_old'); kit.geo('ashlar', ring(1.48, 1.78, .52), BELFRY, ...at(-1, o), z + .35, {ry: a}); }
  for (const [t, o, w, d, h] of [[-1.2, -1.75, 9, 1.8, 2.4], [6, -5, 3.2, 8, 3.1], [0, -.8, 5.1, .2, 3.5]]) { const R = rect(...at(t, o), w, d, a); R.forEach((p, i) => { const q = R[(i + 1) % 4], l = along(p, q).l; facade(kit, near, p, q, z - .3, z + h, h < 3.3 ? wins(l, h) : [], {wall: 'plaster_old', col: LIME}); }); kit.flat('plaster_old', R, z + h - .02, ROOF); }
  for (let k = 0; k < 10; k++) kit.box('paving', ...at(3.75, -6.4 + k * .4), z - .2, 1.1, .42, .2 + (k + 1) * .24, a, [.62, .58, .54]);
  for (let k = 0; k < 9; k++) near.box('metal', ...at(3.24, -6.4 + k * .45), z + .1 + k * .27, .04, .04, 1, a, RAIL); for (const h of [.55, .98]) { const F = [[...at(3.24, -6.4), z + .1 + h], [...at(3.24, -2.8), z + 2.26 + h], [...at(3.24, -2.8), z + 2.32 + h], [...at(3.24, -6.4), z + .16 + h]]; near.poly('metal', F, RAIL); near.poly('metal', F.reverse(), RAIL); }
  // Poles of the aerials on the high block and on the far tower.
  for (const [x, y, u, h] of [[-1401, -1586, 9.2, 7], [-1397, -1595, 9.2, 5.5], [-1388, -1590, 9.2, 5.5], [-1353, -1612, 2.3, 7]]) { near.box('metal', x, y, z + u, .09, .09, h, 0, IRON); near.box('metal', x, y, z + u + h * .8, 1, .05, .05, .6, IRON); }
}
// Chapel of bare stone: walls, an octagonal drum under a low dome of tiles laid in rings.
const CHAPEL = () => toned('sandstone', [.62, .62, .6]);
function domed(kit, cx, cy, cz, w, d, h, turn, foot = cz - 1) {
  const stone = CHAPEL(), k0 = w / 6.4, O = round(cx, cy, 2.4 * k0, 8), t = cz + h; kit.box('sandstone', cx, cy, foot, w, d, t - foot, turn, stone);
  O.forEach((p, k) => { const q = O[(k + 1) % 8], l = along(p, q).l; facade(kit, null, p, q, t, t + 1.7, k % 2 ? [{t: l / 2, z: t + .5, w: .36, h: .85, arch: true, kind: 'slit', frame: 0, deep: .3}] : [], {wall: 'sandstone', col: stone}); });
  for (let k = 0; k < 6; k++) { const R = 2.52 * k0, a = r => Math.cos(r / (R * 1.08) * Math.PI / 2) ** .8 * 1.6 * k0, r0 = R * (1 - k / 6), r1 = R * (1 - (k + 1) / 6); kit.skin('roof_tile', round(cx, cy, r0, 24), t + 1.7 + a(r0) - .02, round(cx, cy, Math.max(.02, r1), 24), t + 1.74 + a(r1), [.3, .37, .43], true); }
  { const E = round(cx, cy, 2.52 * k0, 24), v = t + 1.72; kit.skin('roof_tile', E, v - .06, E, v + .24 * k0, [.3, .37, .43], true); kit.flat('sandstone', E, v - .06, stone, true); }
  kit.box('metal', cx, cy, t + 2.9, .07, .07, 1, 0, IRON); kit.box('metal', cx, cy, t + 3.5, .5, .07, .07, 0, IRON); return t;
}
// Chapel of the Holy Apostles at the foot of the entrance, its small apse to the east.
const HOLY = [-1352.3, -1559.2];
function apostles(kit, near) {
  const [x, y] = HOLY, a = .3, z = ground(x, y), R = rect(x, y, 5.4, 3.4, a), e = [x + Math.cos(a) * 2.7, y + Math.sin(a) * 2.7], stone = CHAPEL(), foot = Math.min(...[...R, ...round(...e, 1, 8)].map(p => ground(...p))) - .4; domed(kit, x, y, z, 5.4, 3.4, 3.3, a, foot); kit.flat('roof_tile', R, z + 3.34, [.3, .37, .43]);
  const A = round(...e, 1, 16); kit.prism('sandstone', A, foot, z + 2.5, stone); kit.skin('roof_tile', grow(A, .1), z + 2.5, round(...e, .05, 16), z + 3.2, [.3, .37, .43], true); addSolid(R, z + 5); addSolid(A, z + 3);
  // A narrow framed window in each long side.
  for (const g of [-1, 1]) { const q = [x - Math.sin(a) * 1.7 * g, y + Math.cos(a) * 1.7 * g]; kit.box('ashlar', ...q, z + 1.7, .62, .1, 1.15, a, BELFRY); kit.box('wood', ...q, z + 1.82, .3, .14, .9, a, [.05, .05, .05]); }
  const w = [x - Math.cos(a) * 2.72, y - Math.sin(a) * 2.72]; kit.box('wood', ...w, ground(...w), .12, 1, 2, a, DARK); kit.box('ashlar', ...w, ground(...w) + 2, .2, 1.4, .25, a, DRESSED);
}
// The entrance on the north, deep between the pier and its neighbour: a stone frame and an arch in a projecting block, up its steps.
// Grey-pink field stones and grey marble of the entrance.
const STONES = () => toned('sandstone', [.98, 1.04, 1.1]), MARBLE = [.62, .74, 1];
function gate(kit, near, head) {
  const a = -.335, n = [-Math.sin(a), Math.cos(a)], c = [-1355.5, -1565.43], on = (t, o) => [c[0] + Math.cos(a) * t + n[0] * o, c[1] + Math.sin(a) * t + n[1] * o], z = ground(...on(0, 1.6)) + .3, R = rect(...on(0, -.3), 4.7, 1, a), top = z + 6.6;
  R.forEach((p, i) => { const q = R[(i + 1) % 4], l = along(p, q).l; facade(kit, near, p, q, z - 3, top, i === 2 ? [{t: l / 2, z, w: 1.6, h: 2.95, arch: true, kind: 'door', col: [.1, .06, .045], frame: .26, deep: .6}] : [], {wall: 'sandstone', col: STONES(), stone: 'ashlar', stoneCol: MARBLE}); });
  // Tall arch thrown across the recess up to the parapet.
  { const h = head - z + 1, r = 1.45; pierced(kit, ...on(0, .7), a, 4.95, z - 1, h, [[0, r, .06, h - 1.6 - r]], .9, STONES(), 'sandstone'); kit.geo('ashlar', ring(r, r + .3, .96), BELFRY, ...on(0, .7), z - 1 + h - 1.6 - r, {ry: a}); kit.flat('paving', rect(...on(0, 0), 4.95, 1.8, a), head - .02, ROOF); for (const g of [-1, 1]) addSolid(rect(...on(g * 1.98, .7), 1, .9, a), head); }
  // Over the door: marble lintel, mosaic of the saint in its half round, a black lantern.
  const at = (t, o, u) => [...on(t, o - 2.3), u]; kit.box('ashlar', ...at(0, 2.35, z + 2.02), 1.9, .5, .22, a, MARBLE);
  // Worn painting of a seated figure in dark violet under a halo, on dull gold.
  { const flat = pts => new THREE.ShapeGeometry(new THREE.Shape(new THREE.SplineCurve(pts.map(q => new THREE.Vector2(...q))).getPoints(40))), disc = (x, y, r) => new THREE.CircleGeometry(r, 24).translate(x, y, 0);
    const parts = [[new THREE.CircleGeometry(.74, 28, 0, Math.PI), [.86, .62, .28]], [new THREE.RingGeometry(.66, .72, 28, 1, 0, Math.PI), [.24, .12, .08]], [disc(.06, .53, .15), [1, .7, .26]], [disc(.06, .53, .125), [.9, .6, .22]],
      [flat([[-.42, .02], [-.4, .13], [-.22, .24], [-.09, .4], [.02, .46], [.16, .44], [.27, .3], [.34, .1], [.36, .02], [0, .015]]), [.1, .07, .1]], [flat([[-.3, .03], [-.2, .17], [-.05, .27], [-.1, .13], [-.16, .03]]), [.18, .12, .16]], [flat([[.1, .05], [.17, .22], [.14, .38], [.23, .25], [.23, .05]]), [.17, .115, .15]],
      [disc(.05, .52, .075), [.5, .31, .19]], [flat([[-.01, .5], [.05, .41], [.11, .5], [.05, .475]]), [.42, .38, .31]], [flat([[-.36, .2], [-.18, .28], [-.13, .22], [-.3, .13]]), [.9, .8, .58]]];
    // Gold gone dull in patches, and flakes of bare plaster over all.
    const spots = (n, seed, size, tones) => [...Array(n).keys()].map(k => { const w = Math.PI * (.08 + .84 * hash(k, seed, 1)), d = .6 * Math.sqrt(hash(k, seed, 2)), q = size * (.5 + hash(k, seed, 3)); return [new THREE.CircleGeometry(q, 7).scale(1, .6, 1).translate(Math.cos(w) * d, Math.max(q, Math.sin(w) * d), 0), tones[k % tones.length]]; });
    parts.splice(1, 0, ...spots(26, 7, .07, [[.5, .35, .15], [.7, .5, .24], [.42, .31, .16]])); parts.push(...spots(16, 8, .016, [[.6, .52, .4], [.36, .27, .18]]));
    const s = kit.sheet('wood_paint'); parts.forEach(([g, col], k) => { const from = s.uv.length; kit.geo('wood_paint', g, col, ...at(0, 2.2 + .003 * k, z + 2.24), {ry: a + Math.PI}); s.uv.fill(.31, from); }); }
  near.box('metal', ...at(1.24, 2.75, z + 2.4), .04, .4, .04, a, IRON); near.box('metal', ...at(1.24, 2.92, z + 1.98), .2, .2, .36, a, IRON); near.box('lit', ...at(1.24, 2.92, z + 2.08), .21, .13, .15, a); near.box('lit', ...at(1.24, 2.92, z + 2.08), .13, .21, .15, a);
  kit.flat('plaster_old', R, top - .05, ROOF); addSolid(rect(...on(0, -.7), 4.7, 1, a), top);
  for (let k = 0; k < 3; k++) { kit.box('paving', ...on(0, .4 + k * .4), z - 1.6, 2.8, .4, 1.6 - .16 * (k + 0), a, [.95, .92, .86]); }
}
// Terraces under the southern walls: dry stone along the slope, one low wall limed. [points, height, limed]
export const TERRACES = [
  [[[-1398, -1614.4], [-1388, -1616.4], [-1376, -1620], [-1364.5, -1623], [-1357.5, -1625.4], [-1349, -1620.2]], 1.9],
  [[[-1405, -1619.6], [-1394, -1621.2], [-1381, -1624.2], [-1368, -1626.4], [-1356, -1628.4], [-1345, -1627]], 1.8],
  [[[-1404, -1625], [-1390, -1626.8], [-1377, -1628.6], [-1362, -1629.4]], 1.7],
  [[[-1396, -1629], [-1386.2, -1631.1], [-1362, -1631.6], [-1348, -1631.2]], 1.3],
  [[[-1425, -1626], [-1413, -1630.4], [-1402, -1635], [-1391, -1637.6]], 1, true]];
const TREES = [[-1395.5, -1612.4, 3, 'pine'], [-1401, -1613.4, 2.6, 'pine'], [-1383.4, -1617.4, 1.5, 'cypress'], [-1364.4, -1617.6, 1.7, 'cypress'], [-1352.6, -1621.6, 2.8, 'pine'], [-1346, -1621.6, 2.8, 'pine'], [-1343.4, -1617.6, 2.4, 'carob'], [-1376, -1622.4, 1.2, 'cypress'], [-1386, -1625.2, 1.3, 'cypress'], [-1359.5, -1627, 1.9, 'pine'], [-1370, -1628.2, 1.2, 'cypress'], [-1350, -1629.4, 1.4, 'cypress'], [-1374.5, -1633.8, 2, 'carob'], [-1400, -1622.6, 1.5, 'fig'], [-1411, -1624.2, 1.7, 'olive'],
  // Dark trees at the foot of the north walls, between the towers.
  [-1384, -1571.5, 3.8, 'pine'], [-1388, -1572.6, 3.4, 'carob'], [-1393.4, -1575, 3.8, 'pine'], [-1380, -1568, 3.2, 'carob'], [-1372, -1567.8, 2.8, 'carob'], [-1384, -1560, 2.6, 'pine'], [-1378, -1559.6, 2.2, 'carob'], [-1390, -1561, 2.4, 'carob'], [-1390.6, -1573.6, 1.4, 'mastic'], [-1382, -1569.8, 1.3, 'mastic']];
function garden(kit) {
  world.planted ||= [];
  for (const [P, high, white] of TERRACES) for (let i = 1; i < P.length; i++) {
    const {l, d} = along(P[i - 1], P[i]), N = Math.round(l / 1.6), at = t => [P[i - 1][0] + d[0] * t, P[i - 1][1] + d[1] * t];
    for (let k = 0; k < N; k++) {
      // Open where a lane passes; each length steps with the ground.
      const a = at(k * l / N), b = at((k + 1) * l / N), m = at((k + .5) * l / N); if ([a, m, b].some(q => onRoad(...q, .75))) continue;
      const z = ground(...m), h = hash(Math.round(m[0] * 9), Math.round(m[1] * 9), 83), R = rect(...m, l / N + .04, .5, Math.atan2(d[1], d[0])), top = z + high * (.92 + .16 * h);
      if (white) { kit.prism('plaster_old', R, z - 1, top, LIME); } else kit.prism('fieldstone', R, z - 1, top, [.5 + .2 * h, .49 + .19 * h, .47 + .18 * h]);
      addSolid(R, top);
    }
    // Rows of vegetables and shrubs above each wall.
    for (let t = 1.5; t < l; t += 2.3) { const q = at(t), h = hash(Math.round(q[0] * 5), Math.round(q[1] * 5), 84); if (h < .4) world.planted.push([q[0] - d[1] * (1 + h), q[1] + d[0] * (1 + h), .45 + .5 * h, 0, 0, 0, h < .2 ? 'mastic' : 'thyme']); }
  }
  for (const [x, y, r, kind] of TREES) world.planted.push([x, y, r, 0, 0, 0, kind]);
}
