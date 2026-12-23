// Monastery of Saint John on its true outline: battered curtain walls, bastions, round towers, battlements, white courts, domes, belfry.
import * as THREE from 'three';
import {world, ground, addSolid, hash, ramp, onRoad} from '../world.js';
import {Kit, facade, nearby, grow, ccw, rect, round, along} from '../kit.js';

export const ABBEY = [-1368, -1594];
const DRESSED = [1, 1.12, 1.42], BELFRY = [.56, .68, .94], EDGE = [.6, .6, .58];
const LIME = [.8, .79, .76], ROOF = [.72, .7, .66], IRON = [.03, .03, .03], DARK = [.24, .15, .1];
// Honey stone, warmer where lichen grows on the sides that face the sun, greyer to the north.
const stoneAt = (n, seed, tone = 1) => { const s = Math.max(0, -n[1] * .85 - n[0] * .3), N = ramp(-.1, .8, n[1]), v = (.86 + .12 * hash(seed, 71)) * tone * (1 - .16 * Math.min(1, s)); return [v * (1 + .06 * s) * (1 - .04 * N), v * (.95 - .02 * s) * (1 + .13 * N), v * (.88 - .13 * s) * (1 + .3 * N)]; };

// Rubble and dressed blocks brought to one family of tones.
const TONE = {rubble: [1.12, 1.28, 1.75], sandstone: [1.24, 1.6, 2.3]}, toned = (name, c) => TONE[name] ? c.map((v, k) => v * TONE[name][k]) : c;
// Battlements along the edges of an outline: small, close, two-horned, some of them limed.
function merlons(kit, P, z, {step = 1.5, wide = .98, high = 1.1, deep = .45, limed = 0, tone = 1} = {}) {
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length], {l, d, n} = along(p, q), N = Math.max(1, Math.round(l / step)), w = l / N; if (l < .7) return;
    for (let k = 0; k < N; k++) {
      const t = (k + .5) * w, white = hash(i, k, 73) < limed, h = high * (.92 + .16 * hash(i, k, Math.round(p[0]))), name = white ? 'plaster_old' : 'sandstone', c = white ? LIME : toned('sandstone', stoneAt(n, i * 31 + k, tone)), at = (u, o) => [p[0] + d[0] * (t + u) - n[0] * o, p[1] + d[1] * (t + u) - n[1] * o], m = wide * w / step / 2;
      for (const g of [-1, 1]) { const [a, b] = g < 0 ? [-m, 0] : [0, m], C = [at(a, 0), at(b, 0), at(b, deep), at(a, deep)], H = g < 0 ? [h, h * .66, h * .66, h] : [h * .66, h, h, h * .66]; kit.skin(name, C, z, C, H.map(v => z + v), c); kit.poly(name, C.map((v, f) => [...v, z + H[f]]), c); }
    }
  });
}
// Leaning foot between two level lines, laid as a net whose corners carry the lichen: ochre patches where the sun falls.
const smooth = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = ramp(0, 1, x - i), g = ramp(0, 1, y - j), m = (a, b, t) => a + (b - a) * t; return m(m(hash(i, j, 91), hash(i + 1, j, 91), f), m(hash(i, j + 1, 91), hash(i + 1, j + 1, 91), f), g); };
// Height of the ground at the walls, where damp darkens the stone.
const HEEL = 222;
// Colour of the masonry at a point: brown, grey and buff stones side by side; `ochre` is the share of lichen.
const mason = (base, ochre = 0) => p => {
  const k0 = .42 + .25 * Math.min(1, ochre * 2);
  const u = p[0] - p[1] * .63, z = p[2], fine = smooth(u / .8, z / .55), brown = ramp(.5, .72, fine), grey = ramp(.5, .75, smooth(u / 1.2 + 20, z / .8 + 7)), m = ramp(.28, .62, .7 * smooth(u / 3.1, z / 2.3) + .3 * fine) * ochre, v = (.66 + .56 * smooth(u / 4.5 + 5, z / 5.5)) * (.66 + .34 * ramp(HEEL, HEEL + 11, z + 3 * smooth(u / 3 + 9, 2)));
  return base.map((c, k) => c * v * (1 - k0 * brown * [.2, .29, .36][k]) * (1 + k0 * grey * [-.05, .02, .14][k]) * (1 + m * [.25, .05, -.4][k]));
};
const sunny = n => ramp(.1, .8, -n[1]);
// Grey-brown weathering of the upright walls, deepest on the faces in full sun; ochre lichen on the leaning ones.
const weathered = (base, n) => base.map((v, k) => v * (1 - sunny(n) * [.36, .31, .16][k])), gilded = (base, n) => base.map((v, k) => v * (1 - sunny(n) * [.27, .29, .33][k]));
function slope(kit, A, B, C, D, n, base) {
  const mix = (p, q, t) => p.map((v, k) => v + (q[k] - v) * t), W = Math.max(1, Math.round(Math.hypot(B[0] - A[0], B[1] - A[1]) / .9)), H = Math.max(2, Math.round(Math.hypot(...D.map((v, k) => v - A[k])) / .8)), tint = mason(gilded(base, n), .75 * sunny(n));
  const at = (i, j) => mix(mix(A, B, i / W), mix(D, C, i / W), j / H);
  for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) { const Q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; kit.poly('sandstone', Q, Q.map(tint)); }
}
// Round wall between two outlines, smooth, with its stones mixed.
function drum(kit, name, P, z0, Q, z1, base) {
  const N = P.length, H = Math.max(2, Math.round((z1 - Math.min(...z0)) / .9)), s = kit.sheet(name), at = s.p.length / 3;
  for (let i = 0; i <= N; i++) { const k = i % N, a = along(P[(k + N - 1) % N], P[(k + 1) % N]).n, tint = mason(weathered(base, a), .35 * sunny(a)), out = (P[k][0] - Q[k][0]) * a[0] + (P[k][1] - Q[k][1]) * a[1], rise = z1 - z0[k], l = Math.hypot(rise, out), n = [a[0] * rise / l, a[1] * rise / l, out / l];
    for (let j = 0; j <= H; j++) { const f = j / H, p = [P[k][0] + (Q[k][0] - P[k][0]) * f, P[k][1] + (Q[k][1] - P[k][1]) * f, z0[k] + rise * f]; kit.vertex(s, ...p, n, tint(p)); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < H; j++) { const k = at + i * (H + 1) + j, q = k + H + 1; s.i.push(k, q, q + 1, k, q + 1, k + 1); }
}
/* Buttress leaning on a wall at c, whose outward side is n: `w` wide, standing `deep` before the wall at its foot, dying into it at `top`. Returns its foot. */
function buttress(kit, c, n, w, deep, top, base) {
  const d = [-n[1], n[0]], at = (t, o) => [c[0] + d[0] * t + n[0] * o, c[1] + d[1] * t + n[1] * o], z = Math.min(...[-w, w].map(t => ground(...at(t / 2, deep)))) - 1.2, W = w / 2, V = W - .9, high = top - 1.1;
  const wall = t => [...at(t, -1), z], foot = t => [...at(t, deep), z], head = t => [...at(t, 1.5), high], back = t => [...at(t, -1), top + .5], e = v => v.map(k => -k);
  slope(kit, foot(-W), foot(W), head(V), head(-V), n, base); slope(kit, head(-V), head(V), back(V), back(-V), n, base);
  // Dressed stones, long and short, up both edges.
  for (const g of [-1, 1]) for (let k = 0, N = Math.round((high - z) / .55); k < N; k++) {
    const q = (f, i) => { const t = W + (V - W) * f, o = deep + (1.5 - deep) * f + .05; return [...at(g * (t - i), o), z + (high - z) * f]; }, f0 = k / N, f1 = (k + .94) / N, i = k % 2 ? .45 : .85, P = [q(f0, 0), q(f1, 0), q(f1, i), q(f0, i)], tone = EDGE.map(v => v * (.86 + .22 * hash(k, Math.round(c[0] * 3), g + 5)));
    kit.poly('ashlar', g > 0 ? P : P.reverse(), tone);
  }
  slope(kit, wall(-W), foot(-W), head(-V), back(-V), e(d), base); slope(kit, foot(W), wall(W), back(V), head(V), d, base); return [at(-W, -1), at(-W, deep), at(W, deep), at(W, -1)];
}
/* Fortified volume on outline P up to `top`: foot leaning out by `lean` below `knee`, a string course there, windows above, parapet and battlements.
   `soft` smooths round towers; `win(i, l)` gives the openings of side i, heights counted down from the top. */
function bastion(kit, near, P, top, {lean = 0, knee = 0, course = false, soft = false, tone = 1, limed = 0, win = () => [], roof = 'plaster_old', roofCol = ROOF, walk = 1.1, foot: sole = null, stone = 'sandstone'} = {}) {
  const F = sole ?? (lean ? grow(P, lean) : P), foot = F.map(p => ground(...p) - 1.5), K = lean ? P.map((p, i) => Math.max(knee, foot[i] + 2)) : foot;
  // Each volume has its own age: lighter or darker, warmer or greyer.
  const own = hash(Math.round(P[0][0] * 7), Math.round(P[0][1] * 7), 77), cast = hash(Math.round(P[0][0] * 7), Math.round(P[0][1] * 7), 78) - .5, aged = c => c.map((v, k) => v * (.84 + .3 * own) * (1 + cast * [.1, 0, -.16][k]));
  const colour = i => aged(stoneAt(along(P[i], P[(i + 1) % P.length]).n, Math.round(P[i][0] * 3 + P[i][1]), tone));
  if (soft) { const c = aged([.86 * tone, .79 * tone, .67 * tone]); if (lean) drum(kit, 'sandstone', F, foot, P, Math.max(...K), toned('sandstone', c)); drum(kit, stone, P, K, P, top, toned(stone, c)); }
  else P.forEach((p, i) => {
    const j = (i + 1) % P.length, q = P[j], c = colour(i), l = along(p, q).l; if (l < .05) return;
    if (lean) {
      // The batter in two leaning courses, the lower one flatter.
      const mid = k => [(F[k][0] * .42 + P[k][0] * .58), (F[k][1] * .42 + P[k][1] * .58), foot[k] + (K[k] - foot[k]) * .5], n = along(p, q).n, tone0 = toned('sandstone', c);
      slope(kit, [...F[i], foot[i]], [...F[j], foot[j]], mid(j), mid(i), n, tone0); slope(kit, mid(i), mid(j), [...q, K[j]], [...p, K[i]], n, tone0);
    }
    const holes = win(i, l).filter(o => top - o.down - .3 > Math.max(K[i], K[j]) && o.t > o.w / 2 + .35 && o.t < l - o.w / 2 - .35).map(o => ({kind: 'window', frame: .15, stoneCol: DRESSED, col: DARK, deep: .35, ...o, z: top - o.down}));
    facade(kit, near, p, q, [K[i], K[j]], top, holes, {wall: stone, col: mason(weathered(toned(stone, c), along(p, q).n), .1 * sunny(along(p, q).n)), stone: 'ashlar', stoneCol: DRESSED});
  });
  if (course) { const G = grow(P, .16), c = DRESSED; const z = Math.max(...K); kit.skin('ashlar', G, z - .14, G, z + .14, c, soft); kit.skin('ashlar', G, z + .14, P, z + .26, c, soft); kit.skin('ashlar', P, z - .3, G, z - .14, c, soft); }
  // Inner face of the parapet and the roof behind it.
  const I = grow(P, -.5), r = top - walk; P.forEach((p, i) => { const j = (i + 1) % P.length; kit.poly('plaster_old', [[...I[j], r], [...I[i], r], [...I[i], top], [...I[j], top]], LIME); kit.poly('sandstone', [[...p, top], [...P[j], top], [...I[j], top], [...I[i], top]], toned('sandstone', colour(i))); });
  kit.flat(roof, P, r, roofCol); merlons(kit, P, top, {limed, tone});
}

// Upright slab of dressed stone pierced by arches: centre, turn, levels [half width, z0, z1, [[x, radius, sill, spring]]].
function pierced(kit, x, y, turn, w, z0, h, holes, deep, col) {
  const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(q => new THREE.Vector2(...q)));
  for (const [t, r, a, b] of holes) { const o = new THREE.Path(); o.moveTo(t - r, a); o.lineTo(t - r, b); o.absarc(t, b, r, Math.PI, 0, true); o.lineTo(t + r, a); o.closePath(); s.holes.push(o); }
  kit.geo('ashlar', new THREE.ExtrudeGeometry(s, {depth: deep, bevelEnabled: false, curveSegments: 14}).translate(0, 0, -deep / 2), col, x, y, z0, {ry: turn});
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
// Place contract: no generated house is replaced; nothing grows within the walls nor on their feet.
export const claims = () => false;
export const clear = [];
export function build(scene) {
  const kit = new Kit({great: true}), near = new Kit(), Q = outer(), base = Q.reduce((s, p) => s + ground(...p), 0) / Q.length, WALL = base + 17.2, KEEP = WALL + 8, feet = []; clear.push(grow(Q, 6));
  // Small windows scattered over the sides, two rows under the battlements.
  const some = (seed, share = .22, rows = [3.1, 6.6], pitch = 3.2) => (i, l) => rows.flatMap((down, r) => { const N = Math.floor(l / pitch), out = []; for (let k = 0; k < N; k++) if (hash(seed + i, k, r + 5) < share) { const slit = hash(seed + i, k, r + 9) < .3; out.push({t: (k + .5) * l / N, w: slit ? .32 : .66, h: slit ? .8 : .88, down, kind: slit ? 'slit' : 'window', lit: hash(seed, i, k) < .3}); } return out; });
  bastion(kit, near, Q, WALL, {win: some(100), limed: .12, roof: 'paving'});
  // Volumes on the wall: [outline, height over the base, dress].
  const south = [[-1380.5, -1608], [-1371.8, -1610.4], [-1357.2, -1614.3], [-1356.6, -1606], [-1378, -1600]];
  for (const [O, h, o] of [
    // The west block, highest of all, white on its roofs.
    [ccw([[-1403, -1595.5], [-1400.6, -1587.6], [-1402.2, -1587], [-1403.8, -1582.5], [-1400, -1580.9], [-1396.8, -1577.6], [-1388.6, -1579.2], [-1383, -1577], [-1390.5, -1599.8], [-1398.4, -1597.6]]), KEEP - base, {win: some(200, .32, [3, 6.6, 10]), limed: .85}],
    // The middle step of the skyline, set back behind the northern bastions.
    [[[-1379, -1586], [-1361, -1586], [-1361, -1569.5], [-1379, -1574]], WALL - base + 2.2, {win: some(1200, .3), limed: .4}],
    // The great sloping bastion of the south, between the round tower and the square one.
    [ccw(south), WALL - base + .6, {lean: 6.5, foot: [[-1381, -1609.2], [-1372.1, -1611.6], [-1357.4, -1615.4], [-1355.5, -1606], [-1378, -1600]], knee: base + 12, stone: 'sandstone', win: some(300, .32, [2.6]), tone: 1.05}],
    [round(-1382.2, -1605.4, 3.9), WALL - base + 2.4, {lean: .9, knee: base + 5, soft: true, tone: 1.02}],
    [rect(-1391.2, -1604.5, 8.4, 6.4, -.26), WALL - base + 1.8, {lean: 3, knee: base + 11, course: true, win: some(400, .34, [2.8, 5.2], 2.8), tone: .97}],
    [round(-1398.4, -1599.7, 3.9), WALL - base + 1.6, {lean: .9, knee: base + 5, soft: true, tone: .96}],
    [ccw([[-1358.1, -1608], [-1358.1, -1616.4], [-1353.4, -1617.1], [-1350.8, -1615.5], [-1346.5, -1611.3], [-1349, -1608]]), WALL - base + 1.1, {lean: .5, knee: base + 9, win: some(500, .32, [3, 7])}],
    [rect(-1342.2, -1600.4, 8, 7.6, .52), WALL - base + 1.2, {lean: 2.6, knee: base + 9.5, win: some(600, .32, [3, 6]), limed: .8, tone: .95}],
    [rect(-1339.6, -1580, 6.8, 9.5, -.45), WALL - base + 1.4, {lean: 2, knee: base + 7.5, win: some(700), limed: .3}],
    [rect(-1350.2, -1570.4, 9, 7, -.38), WALL - base + 1.9, {lean: .8, knee: base + 6, win: some(800, .3), tone: .94}],
    [rect(-1364.8, -1569.5, 6.8, 5, -.25), WALL - base + 1, {lean: 1.8, knee: base + 11, win: some(900, .3), tone: .93}],
    [rect(-1377, -1574, 7.6, 7, .25), WALL - base + 2.8, {lean: 1.6, knee: base + 8, win: some(1000, .34, [3, 6.6]), tone: .93}],
    [rect(-1393.6, -1580.8, 7.6, 6, .2), KEEP - base + .5, {limed: .8, lean: 1.4, knee: base + 8, win: some(1100, .34, [3, 6.6, 10]), tone: .95}]]) { bastion(kit, near, O, base + h, o); const F = o.foot ?? grow(O, o.lean ?? 0); feet.push(F); addSolid(O, base + h); addSolid(grow(F, -Math.min(.35, (o.lean ?? 0) * .3)), Math.max(...F.map(p => ground(...p))) + 2.2); }
  addSolid(Q, KEEP);
  // The broad batter of the southern front, well before the upright wall.
  for (const [x, y, w, top] of [[-1368.6, -1611.3, 14, 14.4]]) { const F = buttress(kit, [x, y], [-.26, -.966], w, 4.9, base + top, toned('sandstone', stoneAt([-.26, -.966], x))); feet.push(F); addSolid(grow(F, -.3), ground(x, y) + 3); }
  court(kit, near, WALL - 1.1); kit.box('rubble', -1353, -1599, WALL - 1.3, 6.8, 2.8, 7.6, .15, toned('rubble', [.8, .8, .8])); const bell = belfry(kit, near, -1353, -1599, WALL + 6.3, .15, 1.16, BELFRY);
  gate(kit, near); garden(kit);
  const far = kit.meshes(), detail = nearby(near, ...ABBEY, base + 8, 220); scene.add(far, detail); return {far, detail, base, wall: WALL, keep: KEEP, feet, bell, triangles: kit.triangles + near.triangles};
}
// White houses of the courts over the walks, tiled roofs to the east, domes of the main church.
function court(kit, near, z) {
  const T = .27, wins = (l, h) => { const N = Math.floor(l / 2.7), out = []; for (let k = 0; k < N; k++) out.push({t: (k + .5) * l / N, z: z + h - 2.2, w: .75, h: 1.15, kind: 'window', col: DARK, frame: .14, lit: k % 3 === 0}); return out; };
  for (const [x, y, w, d, h, tiled] of [[-1372, -1589, 15, 11, 4.6], [-1386, -1590, 7, 20, 2.4], [-1358, -1602, 13, 6, 3.4, 1], [-1345.5, -1590, 8, 12, 2.8, 1], [-1358, -1569.5, 9, 4.5, 2.6, 1], [-1345, -1576, 6, 6, 2.8, 1], [-1368, -1602, 10, 5, 3]]) {
    const R = rect(x, y, w, d, T); R.forEach((p, i) => { const q = R[(i + 1) % 4], l = along(p, q).l; facade(kit, near, p, q, z - .3, z + h, wins(l, h), {wall: 'plaster_old', col: LIME}); });
    if (!tiled) { kit.flat('plaster_old', R, z + h - .02, ROOF); merlons(kit, R, z + h, {limed: 1, high: .6, step: 1.3, wide: .8, deep: .35}); continue; }
    const G = grow(R, .35), a = [(G[0][0] + G[3][0]) / 2, (G[0][1] + G[3][1]) / 2], b = [(G[1][0] + G[2][0]) / 2, (G[1][1] + G[2][1]) / 2], u = Math.min(.45, d / 2 / w), A = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, z + h + d * .2], B = [b[0] - (b[0] - a[0]) * u, b[1] - (b[1] - a[1]) * u, z + h + d * .2], e = z + h;
    for (const F of [[[...G[0], e], [...G[1], e], B, A], [[...G[1], e], [...G[2], e], B], [[...G[2], e], [...G[3], e], A, B], [[...G[3], e], [...G[0], e], A]]) kit.poly('roof_tile', F); kit.flat('wood', G, e, DARK, true);
  }
  for (const [x, y, r, h] of [[-1372, -1589, 2.7, 4.6], [-1377.5, -1590.5, 1.7, 4.6], [-1365, -1597, 1.9, .6]]) {
    kit.drum('plaster_old', x, y, z + h - .1, r, r, 1.9, LIME); kit.dome('plaster_old', x, y, z + h + 1.8, r * 1.03, LIME, .85);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; kit.box('glass', x + r * Math.cos(a), y + r * Math.sin(a), z + h + .7, .06, .24, .7, a, [1, 1, 1]); }
    const q = z + h + 1.8 + r * .87; near.box('metal', x, y, q, .07, .07, 1.1, 0, IRON); near.box('metal', x, y, q + .7, .55, .07, .07, 0, IRON);
  }
  // The chapel of bare stone: an octagonal drum under a low dome of tiles laid in rings. A small bell frame beside it.
  const cx = -1349, cy = -1581.5, cz = z, stone = toned('rubble', [.95, .95, .95]), O = round(cx, cy, 2.7, 8); kit.box('rubble', cx, cy, cz, 6.4, 6, 3, .25, stone); O.forEach((p, k) => { const q = O[(k + 1) % 8], l = along(p, q).l; facade(kit, null, p, q, cz + 3, cz + 5, k % 2 ? [{t: l / 2, z: cz + 3.6, w: .4, h: .95, arch: true, kind: 'slit', frame: 0, deep: .3}] : [], {wall: 'rubble', col: stone}); });
  for (let k = 0; k < 6; k++) { const a = r => Math.cos(r / 3.3 * Math.PI / 2) ** .8 * 1.5, r0 = 3.05 * (1 - k / 6), r1 = 3.05 * (1 - (k + 1) / 6); kit.skin('roof_tile', round(cx, cy, r0, 24), cz + 5 + a(r0) - .02, round(cx, cy, Math.max(.02, r1), 24), cz + 5.04 + a(r1), [1, .95, .9], true); }
  kit.box('metal', cx, cy, cz + 6.4, .08, .08, 1.2, 0, IRON); kit.box('metal', cx, cy, cz + 7.2, .6, .08, .08, 0, IRON);
  pierced(kit, -1376.5, -1601, .25, 3, z + 3.2, 2.7, [[-.68, .5, 0, 1.6], [.68, .5, 0, 1.6]], .5, DRESSED); for (const t of [-.68, .68]) kit.geo('metal', BELL, [.32, .42, .34], -1376.5 + t * .97, -1601 + t * .25, z + 4.7, {s: .7});
  // Arches thrown across the narrow court.
  for (let k = 0; k < 4; k++) { const x = -1370 + 3 * k, y = -1579.5 + 2.4 * k; pierced(kit, x, y, -.62, 6, z - 2.5, 3.6, [[0, 2.2, 0, .9]], .55, [.85, .82, .76]); }
}
// The gate on the north-east: a stone frame and an arch in a projecting block, up its steps.
function gate(kit, near) {
  const a = -.48, n = [Math.sin(a) * -1, Math.cos(a)], c = [-1343.8, -1570.2], z = ground(c[0] + n[0] * 3.4, c[1] + n[1] * 3.4) + .3, R = rect(c[0], c[1], 5.4, 5, a), top = z + 6.6;
  R.forEach((p, i) => { const q = R[(i + 1) % 4], l = along(p, q).l; facade(kit, near, p, q, z - 3, top, i === 2 ? [{t: l / 2, z, w: 1.9, h: 3.1, arch: true, kind: 'door', col: [.2, .13, .09], frame: .34, deep: .6}, {t: l / 2, z: z + 4.4, w: .8, h: 1.1, arch: true, kind: 'slit', frame: .15}] : [], {wall: 'sandstone', col: toned('sandstone', [.95, .93, .9]), stone: 'ashlar', stoneCol: DRESSED}); });
  // Over the door: marble lintel, mosaic of the saint in its half round, a black lantern.
  const at = (t, o, u) => [c[0] + Math.cos(a) * t + n[0] * o, c[1] + Math.sin(a) * t + n[1] * o, u]; kit.box('ashlar', ...at(0, 2.35, z + 2.02), 2.1, .5, .22, a, [1.1, 1.1, 1.12]);
  const half = new THREE.CircleGeometry(.86, 20, 0, Math.PI), halo = new THREE.CircleGeometry(.3, 20); kit.geo('wood_paint', half, [.75, .52, .16], ...at(0, 2.2, z + 2.26), {ry: a + Math.PI}); for (const [g, col, u, s, o] of [[half, [.12, .2, .42], .02, .5, 2.215], [halo, [.85, .66, .25], .56, .85, 2.225], [halo, [.5, .3, .2], .55, .5, 2.235]]) kit.geo('wood_paint', g, col, ...at(0, o, z + 2.26 + u), {ry: a + Math.PI, s});
  near.box('metal', ...at(1.75, 2.75, z + 2.5), .05, .5, .05, a, IRON); near.box('metal', ...at(1.75, 2.95, z + 2.02), .24, .24, .42, a, IRON); near.box('lit', ...at(1.75, 2.95, z + 2.08), .26, .16, .28, a); near.box('lit', ...at(1.75, 2.95, z + 2.08), .16, .26, .28, a);
  kit.flat('plaster_old', R, top - .05, ROOF); merlons(kit, R, top, {limed: .6}); addSolid(R, top);
  for (let k = 0; k < 3; k++) { const o = 2.5 + .2 + k * .4; kit.box('paving', c[0] + n[0] * o, c[1] + n[1] * o, z - 1.6, 3.4 + k * .8, .4, 1.6 - .16 * (k + 0), a, [.95, .92, .86]); }
}
// Terraces of the garden under the southern walls: dry-stone walls along the slope, the lowest ones whitewashed. [points, height, whitewashed]
export const TERRACES = [
  [[[-1398, -1614.4], [-1388, -1616.4], [-1376, -1620], [-1367, -1622.2]], 1.3],
  [[[-1405, -1619.6], [-1394, -1621.2], [-1381, -1624.2], [-1368, -1626.4]], 1.4],
  [[[-1404, -1625], [-1390, -1626.8], [-1377, -1628.6], [-1362, -1629.4]], 1.3],
  [[[-1396, -1629], [-1386.2, -1631.1], [-1362, -1631.6], [-1348, -1631.2]], .9, true],
  [[[-1425, -1626], [-1413, -1630.4], [-1402, -1635], [-1391, -1637.6]], 1, true],
  [[[-1364.5, -1623], [-1357.5, -1625.4], [-1349, -1620.2]], 1.1, true]];
const TREES = [[-1384, -1617.8, 2.1, 'olive'], [-1371, -1624.2, 2.3, 'pine'], [-1362, -1627.4, 2, 'olive'], [-1352, -1626, 2.6, 'pine'], [-1346, -1624, 2.8, 'pine'], [-1343.4, -1618.6, 2.4, 'carob'], [-1350, -1628.6, 1.8, 'cypress'], [-1374.5, -1633.8, 2, 'carob'], [-1400, -1622.6, 1.5, 'fig'], [-1411, -1624.2, 1.7, 'olive']];
function garden(kit) {
  world.planted ||= [];
  for (const [P, high, white] of TERRACES) for (let i = 1; i < P.length; i++) {
    const {l, d} = along(P[i - 1], P[i]), N = Math.round(l / 1.6), at = t => [P[i - 1][0] + d[0] * t, P[i - 1][1] + d[1] * t];
    for (let k = 0; k < N; k++) {
      // Open where a lane passes; each length steps with the ground.
      const a = at(k * l / N), b = at((k + 1) * l / N), m = at((k + .5) * l / N); if ([a, m, b].some(q => onRoad(...q, .75))) continue;
      const z = ground(...m), h = hash(Math.round(m[0] * 9), Math.round(m[1] * 9), 83), R = rect(...m, l / N + .04, .5, Math.atan2(d[1], d[0])), top = z + high * (.92 + .16 * h);
      if (white) { kit.prism('plaster_old', R, z - 1, top, LIME); } else kit.prism('fieldstone', R, z - 1, top, [.95 + .25 * h, .92 + .24 * h, .84 + .22 * h]);
      addSolid(R, top);
    }
    // Rows of vegetables and shrubs above each wall.
    for (let t = 1.5; t < l; t += 2.3) { const q = at(t), h = hash(Math.round(q[0] * 5), Math.round(q[1] * 5), 84); if (h < .72) world.planted.push([q[0] - d[1] * (1 + h), q[1] + d[0] * (1 + h), .45 + .5 * h, 0, 0, 0, h < .3 ? 'mastic' : h < .5 ? 'thyme' : 'oleander']); }
  }
  for (const [x, y, r, kind] of TREES) world.planted.push([x, y, r, 0, 0, 0, kind]);
}
