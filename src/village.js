// Houses of every village: volumes, terraces, stairs and courts on the true footprints, in fine matter near the eye and as one light mesh per cell beyond.
import * as THREE from 'three';
import {cellKey, world, ground, addSolid, blocked, hash, inPoly, nearLine, segDist, ramp, town, onRoad, eye} from './world.js';
import {deck} from './roads.js';
import {Kit, Row, along, grow, rect, signed, facade, lit} from './kit.js';
import tex from '../assets/tex/index.js';
import {light} from './sky.js';
import {arrive, fading} from './fade.js';
import {buildFlowers} from './plants.js';
import covers from './roofs.js';
import {claimed} from './places/index.js';
import {cut, lights, lamps, glow} from './parts.js';

// Metres: height of a storey, side of a far cell and of a near one, range where near cells are built and where they are given back; clear ground between a road and a court wall.
const STOREY = 3.05, FAR = 250, KEEP = .6, CELL = 50, SHOW = 60, DROP = 100;
const area = P => Math.abs(signed(P)), pick = (list, h) => list[Math.floor(h * list.length)], lin = hex => new THREE.Color(hex).toArray();
// Is this house of Chora, or of a village street built like it?
const old = b => Math.hypot(b.x + 1300, b.y + 1620) < 430;

// --- Palette: colours multiply the photographed matter --------------------------
const LIME = [[1, 1, 1], [1, .99, .96], [.97, .985, 1], [1, .975, .93], [.93, .9, .85], [.86, .85, .83]], WASH = [[1, .86, .64], [.96, .78, .66], [.93, .92, .84]];
// A wanted colour as the factor on a matter's mean.
const toned = (name, c) => c.map((v, i) => v / tex[name].mean[i]);
// Dressed stone of doors, windows and corners: [matter, colour].
const FRAME = [['ashlar', [.27, .185, .105]], ['ashlar', [.215, .145, .085]], ['trachyte', [.2, .163, .108]], ['trachyte', [.15, .126, .09]], ['ashlar', [.31, .225, .135]], ['trachyte', [.235, .168, .1]]].map(([m, c]) => [m, toned(m, c.map(v => .6 * v))]);
// Grey worn stone of the carved doorcases, as a factor on the house's matter.
const DOORCASE = toned('ashlar', [.17, .125, .083]);
// Roofs by the letter read on the aerial photograph.
const ROOF = {w: [[.66, .65, .61], [.6, .59, .55]], p: [[.44, .41, .36], [.4, .38, .34], [.47, .43, .36]], c: [[.27, .245, .21], [.23, .215, .19], [.31, .275, .23]], t: [[.44, .2, .12], [.38, .19, .12]], '-': [[.4, .38, .34]]}; for (const k in ROOF) ROOF[k] = ROOF[k].map(c => toned('concrete', c));
// Clay faded by the sun.
const CLAY = [[.27, .155, .105], [.31, .19, .13], [.23, .14, .1]].map(c => toned('roof_tile', c));
const BARE = [[.3, .27, .23], [.24, .22, .2], [.36, .3, .22]].map(c => toned('rubble', c));
const JOIN = {chora: [0x4a2c1c, 0x57361f, 0x6b4628, 0x3f7f9c, 0x86a9b4, 0xb9c4b0, 0x3d2418, 0x7a5636, 0x7f9a94].map(lin), port: [0x2f6fa8, 0x3f86b8, 0x4a7fae, 0x7a5a3c, 0xe8e6de, 0x5f7a63, 0x86a9b4, 0x2b5f8c].map(lin), south: [0x3f7f9c, 0x4a7896, 0x5b8fae, 0x86a9b4, 0x5b3a26, 0xb9c4b0].map(lin)};
// Facades and frames of the mansions.
const FACADE = [[.66, .74, .78], [.95, .8, .58]], TRIM = [['ashlar', toned('ashlar', [.27, .19, .115])], ['ashlar', toned('ashlar', [.33, .24, .145])], ['trachyte', toned('trachyte', [.21, .175, .135])], ['trachyte', toned('trachyte', [.175, .155, .13])]], SASH = [0x4a7896, 0x6f97a8, 0xe6e3d8, 0x8fa9ae, 0x5b3a26, 0x6b4a2e].map(lin);
const BAND = [[1, .98, .92], [.95, .78, .5], [.82, .74, .6], [.55, .7, .8]];
const IRON = [.05, .052, .058];

// Houses read on photographs, by a point inside: height, stone, joinery and openings [x, y of the wall, metres above its foot, width, height, kind, arched]. `pts`: footprint as the photograph shows it; `upper`: storey carried on corbels, its outline, level and openings; `ledge`: thicker foot of a wall, [from, to, level of its crest, depth]; `cable`: along a wall, [from, to, level].
export const READ = [
  {in: [-1352, -1542.4], h: 6.6, stone: ['ashlar', toned('ashlar', [.218, .155, .092])], join: 0x422212, open: [[-1348.05, -1541.98, .34, .84, 1.82, 'door'], [-1354.1, -1541.6, 3.5, .7, 1.0, 'window']],
    upper: {pts: [[-1347.78, -1542.55], [-1347.78, -1541.3], [-1348.2, -1540.8], [-1349.9, -1540.93], [-1350.8, -1541.32], [-1350.8, -1542.55]], z: 220.36, open: [[-1349.1, -1540.87, 1.3, .6, .85]]}},
  {in: [-1341, -1543], h: 6.5, stone: 1, join: 0x4a2c1c, pts: [[-1344.3, -1541.36], [-1344.3, -1542.55], [-1348.03, -1542.55], [-1348, -1543.4], [-1343.9, -1543.4], [-1343.2, -1543.7], [-1342.5, -1544.4], [-1337.9, -1544.4], [-1337.8, -1541.8]], open: [[-1340.6, -1541.6, .12, 1, 2.1, 'door'], [-1342.8, -1541.46, 3.3, .75, 1.2, 'window'], [-1339.2, -1541.7, 3.3, .75, 1.2, 'window']]},
  {in: [-1356.5, -1539.2], h: 7.4, stone: 1, join: 0x4a2c1c, open: [[-1354.6, -1539.6, 3.3, .85, 1.45, 'window'], [-1357.6, -1540.1, 3.2, .85, 1.45, 'window'], [-1354.8, -1539.6, .95, .75, 1.35, 'window', true], [-1357.8, -1540.1, .9, .7, .75, 'window']]},
  {in: [-1365, -1539], h: 12.8, stone: 1, join: 0x4a2c1c, ledge: [[-1350.2, -1539.3], [-1348.7, -1536.5], 219.35, .2], cable: [[-1350.2, -1539.3], [-1348.7, -1536.5], 221.6], open: [[-1349.35, -1537.7, 3.6, .3, .24, 'slit'], [-1365.6, -1541.35, 3.1, .85, 1.4, 'window'], [-1365.4, -1541.35, .12, 1, 2.1, 'door'], [-1362, -1541, 3.2, .7, 1.1, 'window']]},
];
// Houses under the north-east front of the monastery, heights and roofs read on a photograph: long, low and white, one roof of tiles, one arcade.
export const FRONT = [{in: [-1326.4, -1557.8], h: 4}, {in: [-1321.2, -1558], h: 4.6}, {in: [-1299.3, -1549.9], h: 5.6, tiles: [[-1305, -1543], [-1307.5, -1550.4], [-1292.5, -1554.3], [-1290, -1547]]}, {in: [-1283.6, -1559.4], h: 5.4}, {in: [-1282.8, -1553.9], h: 4, arcade: [.78, .62]},
  // Those that `keep` their own height: a long house with a balcony at the east end, another over an arcade at the west end.
  {in: [-1320.8, -1543.3], keep: true, balcony: true}, {in: [-1476, -1470.7], keep: true, arcade: [.4, .9]},
  // Grey stone over two arches, low in the middle; two houses with a wide dark veranda.
  {in: [-1381.1, -1513.3], keep: true, bare: true, arcade: [.1, 1]}, {in: [-1436.8, -1525.4], keep: true, veranda: true}, {in: [-1392.3, -1546.5], keep: true, veranda: true}];
// --- Volumes --------------------------------------------------------------------
const tidy = P => P.filter((p, k) => { const q = P[(k + 1) % P.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > .05; });
// Direction of the longest wall.
const lengthwise = P => { const [x, y] = P.reduce((m, p, i) => { const q = P[(i + 1) % P.length], v = [q[0] - p[0], q[1] - p[1]]; return Math.hypot(...v) > Math.hypot(...m) ? v : m; }, [0, 0]), l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
const span = (P, d) => { const t = P.map(p => p[0] * d[0] + p[1] * d[1]); return [Math.min(...t), Math.max(...t)]; }, neg = d => [-d[0], -d[1]];
// A large footprint as attached volumes, some set back, along its longest wall: [{pts, h}].
export function volumes(b, seed, limit, size) {
  if (area(b.pts) < limit) return [b];
  const u = lengthwise(b.pts), w = [-u[1], u[0]], out = [], [u0, u1] = span(b.pts, u), [w0, w1] = span(b.pts, w), nu = Math.max(1, Math.round((u1 - u0) / size)), nw = Math.max(1, Math.round((w1 - w0) / size / 1.25));
  // Uneven cuts, shared by neighbours.
  const line = (a, z, n, k, i) => a + (z - a) * (i <= 0 ? 0 : i >= n ? 1 : (i + .45 * (hash(seed, k, i) - .5)) / n);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nw; j++) {
    const r = hash(seed, i * 13 + j, 72), back = (j === 0 || j === nw - 1) && nu > 1 && r < .4 ? 1 + 3 * r : 0;
    let P = cut(cut(b.pts, u, line(u0, u1, nu, 73, i + 1)), neg(u), -line(u0, u1, nu, 73, i));
    P = tidy(cut(cut(P, w, line(w0, w1, nw, 74, j + 1) - (j === nw - 1 && r < .2 ? back : 0)), neg(w), -line(w0, w1, nw, 74, j) - (j === 0 && r >= .2 ? back : 0)));
    if (P.length < 3 || area(P) < 7) continue;
    const h = hash(seed, i * 13 + j, 75), tall = b.h > 5; out.push({...b, pts: P, part: 1, h: (h < (tall ? .3 : .6) ? 3.3 : h < .9 || !tall ? 6.3 : 9.2) + .7 * hash(seed, i, j + 76)});
  }
  return out.length ? out : [b];
}
// A house of two storeys or more keeps its top floor on a part only: [upper block, block under the terrace], or itself.
export function terrace(b, seed, chance) {
  const n = Math.round(b.h / STOREY); if (n < 2 || area(b.pts) < 34 || hash(seed, 81) > chance) return [b];
  const u = lengthwise(b.pts), [a, z] = span(b.pts, u), end = p => ground(b.x + u[0] * p, b.y + u[1] * p), flip = (end((z - a) / 2) < end((a - z) / 2)) === hash(seed, 82) < .75, d = flip ? u : neg(u), [lo, hi] = span(b.pts, d), at = lo + (hi - lo) * (.45 + .25 * hash(seed, 83));
  const upper = tidy(cut(b.pts, d, at)), lower = tidy(cut(b.pts, neg(d), -at)); if (area(upper) < 14 || area(lower) < 9) return [b];
  return [{...b, pts: upper, part: 1}, {...b, pts: lower, part: 1, h: b.h - STOREY, under: 1}];
}
const middle = b => { b.x = b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length; b.y = b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length; };
const level = b => { const zs = b.pts.map(p => ground(...p)); b.low = Math.min(...zs); b.high = Math.max(...zs); b.base = b.high + 2.5; b.roof = Math.max(b.low + b.h, b.arch ? b.base + .1 : b.high + 2.65); };
let courts = [], stairs = []; const climbers = [];
// Mansions read on photographs: [x, y inside the footprint, height].
const KNOWN = [[-1514, -1507, 6.9]];
// Slope below the southern walls, whose tall houses hide the gardens.
const below = b => b.x > -1480 && b.x < -1180 && b.y > -1800 && b.y < -1636;
// Mansion: a large plain footprint of Chora kept whole, with rows of tall windows; `grand` is its height.
function grand(b) {
  const known = KNOWN.find(([x, y]) => inPoly(x, y, b.pts)); if (known) return known[2];
  const south = below(b), size = area(b.pts); if (!b.chora || b.church || b.arch || b.pts.length > 9 || size < (south ? 40 : 58) || size > 330 || hash(b.id, 70) > (south ? .8 : .55)) return 0;
  return hash(b.id, 71) < (south ? .5 : .28) ? 9.7 : 6.8;
}
// Levels and solids of every building; `claims` tells the houses a place builds itself.
// Neighbours of Chora sharing a wall on nearly level ground: one long front, one roof line, one look. Up to four houses in a row.
export function joinRows(list = world.houses) {
  const cells = new Map(), of = p => Math.round(p[0] / 4) + '_' + Math.round(p[1] / 4), fit = b => b.chora && !b.front && !b.church && !b.arch && !b.skip && !b.grand && !b.read && b.of === undefined && area(b.pts) > 24 && area(b.pts) < 190;
  for (const b of list) if (fit(b)) for (const p of b.pts) { const k = of(p); if (!cells.has(k)) cells.set(k, new Set()); cells.get(k).add(b); }
  const shared = (b, c) => b.pts.filter(p => c.pts.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < .35)).length;
  for (const b of list) {
    if (!fit(b) || b.row || hash(b.id, 64) > (below(b) ? .85 : .7)) continue; const R = [b];
    for (const c of R) { for (const p of c.pts) for (const o of cells.get(of(p)) || []) if (R.length < 4 && !R.includes(o) && !o.row && shared(c, o) > 1 && Math.abs(o.high - b.high) < 1.4 && Math.abs(o.low - b.low) < 2) R.push(o); }
    if (R.length < 2) continue; const roof = Math.max(...R.map(c => c.high)) + 5.6 + .5 * hash(b.id, 65); for (const c of R) { c.row = b.id; c.id = b.id; c.roof = roof; c.h = roof - c.low; }
  }
}
export function settleHouses(claims = claimed) {
  const tops = new Map(); courts = []; stairs = []; roofs.clear();
  world.houses.forEach((b, s) => {
    if (signed(b.pts) < 0) b.pts.reverse(); b.id = b.of ?? s + 9000; b.chora = old(b); b.cover = covers[s] ?? '-';
    b.skip = claims(b); b.read = READ.find(r => inPoly(...r.in, b.pts)); if (b.read) b.church = false; if (b.read?.pts) { b.pts = b.read.pts.map(p => [...p]); if (signed(b.pts) < 0) b.pts.reverse(); }
    // A corner on the middle of a lane draws back to leave the way open.
    if (!b.skip && !b.arch && !b.read) b.pts = b.pts.map(p => { if (!onRoad(...p, -.5)) return p; const l = Math.hypot(b.x - p[0], b.y - p[1]), at = t => [p[0] + (b.x - p[0]) * t / l, p[1] + (b.y - p[1]) * t / l]; let t = 0; while (t < Math.min(1.4, l / 2) && onRoad(...at(t), -.1)) t += .1; return at(t); });
    // Chora climbs to two or three storeys, highest around the monastery.
    const r = hash(b.of ?? s, 77), near = ramp(150, 60, Math.hypot(b.x + 1368, b.y + 1594)); if (b.chora && !b.church && area(b.pts) > 24) b.h = r < .1 + .22 * near ? 9.1 + r : r < .66 + .3 * near ? 6.1 + .6 * r : b.h;
    if (b.chora && !b.church && below(b) && area(b.pts) > 24) b.h = Math.max(b.h, 6.2); b.grand = grand(b); if (b.grand) b.h = b.grand;
    // Psili Ammos has low huts only.
    if (Math.hypot(b.x + 1470, b.y + 4965) < 250) b.h = Math.min(b.h, 3);
    if (b.read) b.h = b.read.h;
    // One or two storeys round the bay of Grikos.
    if (Math.hypot(b.x - 150, b.y + 2150) < 900) b.h = Math.min(b.h, 6.2);
    b.front = FRONT.find(f => Math.hypot(b.x - f.in[0], b.y - f.in[1]) < .5); if (b.front && !b.front.keep) Object.assign(b, {church: false, grand: 0, h: b.front.h});
    level(b); if (b.of !== undefined) tops.set(b.of, Math.max(tops.get(b.of) ?? 0, b.roof));
  });
  joinRows();
  world.houses = world.houses.flatMap(b => {
    if (b.arch) { b.roof = tops.get(b.of); b.skip ||= b.roof - b.base < 2; } if (b.church || b.arch || b.skip || b.grand || b.row || b.read || b.front) return [b];
    const V = b.chora ? volumes(b, b.id, below(b) ? 210 : 140, below(b) ? 11 : 9) : volumes(b, b.id, 135, 8.5);
    return V.flatMap((v, i) => { if (v !== b) { middle(v); level(v); } const T = terrace(v, b.id * 7 + i, b.chora ? .72 : .45); if (T.length < 2) return T; T.forEach(q => { middle(q); level(q); }); const [up, down] = T; if (up.roof - down.roof < 2.2) { v.roof = Math.max(up.roof, down.roof); return [v]; } down.low = up.low = Math.min(up.low, down.low); return T; });
  });
  // A front that keeps its height may be one part of a larger outline.
  for (const b of world.houses) b.front ??= FRONT.find(f => f.keep && Math.hypot(b.x - f.in[0], b.y - f.in[1]) < .5);
  // A passage rises to the highest roof that touches it.
  for (const b of world.houses) if (b.arch && !b.skip) { const near = world.houses.filter(c => c.of === b.of && !c.arch && !c.skip && c.pts.some((p, i) => { const e = c.pts[(i + 1) % c.pts.length]; return b.pts.some(t => segDist(...t, p, e) < .4) || b.pts.some((t, k) => segDist(...p, t, b.pts[(k + 1) % b.pts.length]) < .4); })); if (near.length) { b.roof = Math.min(b.roof, Math.max(...near.map(c => c.roof))); b.skip = b.roof - b.base < .3; } }
  for (const b of world.houses) if (!b.skip) { addRoof(b); addSolid(b.pts, b.roof, b.arch ? b.base : undefined); }
  for (const b of world.houses) if (b.church && !b.skip && (b.apse = apseOf(b))) addSolid(ring10(b.apse.at, b.apse.ra), b.roof);
  for (const b of world.houses) if (b.read?.ledge && !b.skip) { const [p, e, z, D] = b.read.ledge, {n} = along(p, e); addSolid([p, e, [e[0] + n[0] * D, e[1] + n[1] * D], [p[0] + n[0] * D, p[1] + n[1] * D]], z); }
  for (const b of world.houses) if (b.read?.upper && !b.skip) addSolid(b.read.upper.pts, b.roof, b.read.upper.z);
  world.houses.forEach((b, s) => { if (!b.skip && b.under && hash(s, 90) < .6) climb(b, s); });
  wallLanes();
}
// Top of what stands at a spot under `below`: a roof or the ground.
const roofs = new Map(), place = (x, y) => cellKey(Math.floor(x / 20), Math.floor(y / 20));
function addRoof(b) { const xs = b.pts.map(p => p[0]), ys = b.pts.map(p => p[1]); b.box = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; for (let x = Math.floor(Math.min(...xs) / 20); x <= Math.max(...xs) / 20; x++) for (let y = Math.floor(Math.min(...ys) / 20); y <= Math.max(...ys) / 20; y++) { const k = cellKey(x, y); if (!roofs.has(k)) roofs.set(k, []); roofs.get(k).push(b); } }
function floorAt(x, y, below, self) {
  let z = ground(x, y); const some = roofs.get(place(x, y)); if (some) for (const b of some) if (b.pts !== self && b.roof > z && (!b.arch || b.base < below) && x >= b.box[0] && x <= b.box[1] && y >= b.box[2] && y <= b.box[3] && inPoly(x, y, b.pts)) z = b.roof; return z;
}
// Outside stair to a terrace, along a wall with room before it.
function climb(b, s) {
  b.pts.some((p, k) => {
    const q = b.pts[(k + 1) % b.pts.length], {l, d, n} = along(p, q), at = (t, o) => [p[0] + d[0] * t + n[0] * o, p[1] + d[1] * t + n[1] * o]; if (l < 4.4) return false;
    const up = hash(s, k, 91) < .5, foot = up ? .3 : l - .3, z0 = ground(...at(foot, .5)), rise = b.roof - z0, N = Math.round(rise / .19), run = Math.min(.29, (l - 1.2) / N); if (rise < 2 || rise > 4.4 || run < .2) return false;
    for (let t = .2; t < l; t += .8) for (const o of [.25, 1, 1.9]) { const c = at(t, o); if (blocked(...c, ground(...c) + .1, .15, 1.6) || onRoad(...c, .15)) return false; }
    const steps = Array.from({length: N}, (_, i) => { const a = up ? foot + i * run : foot - (i + 1) * run; return {P: [at(a, .95), at(a + run, .95), at(a + run, 0), at(a, 0)], z: z0 + (i + 1) * rise / N}; }), t1 = foot + (up ? 1 : -1) * N * run;
    const S = {steps, z0: Math.min(z0, ground(...at(t1, .5))), landing: [at(Math.min(t1, t1 + (up ? .9 : -.9)), .95), at(Math.max(t1, t1 + (up ? .9 : -.9)), .95), at(Math.max(t1, t1 + (up ? .9 : -.9)), 0), at(Math.min(t1, t1 + (up ? .9 : -.9)), 0)], top: b.roof, b, x: p[0], y: p[1], gap: [k, (Math.min(t1, t1 + (up ? .9 : -.9))) / l, Math.max(t1, t1 + (up ? .9 : -.9)) / l]};
    b.gap = S.gap; stairs.push(S); addSolid([at(Math.min(foot, t1), .97), at(Math.max(foot, t1), .97), at(Math.max(foot, t1), 0), at(Math.min(foot, t1), 0)], b.roof); addSolid(S.landing, b.roof); return true;
  });
}
const LANE = new Set(['path', 'steps', 'footway', 'pedestrian', 'service']);
// Court walls along the lanes of Chora, wherever no house stands at their edge.
const THICK = .34;
// Inside a walk that closes on itself: a square.
let rings; const inSquare = (x, y) => (rings ||= world.roads.filter(r => r.k === 'pedestrian' && r.p.length > 7 && Math.hypot(r.p[0] - r.p.at(-2), r.p[1] - r.p.at(-1)) < .5).map(r => r.p.reduce((P, c, i) => (i % 2 ? P.at(-1).push(c) : P.push([c]), P), []))).some(P => inPoly(x, y, P));
const nearRoad = (a, b) => { const N = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .3); return Array.from({length: N + 1}, (_, i) => i / N).some(f => onRoad(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, KEEP)); };
function wallLanes() {
  world.roads.forEach((r, R) => {
    if (!LANE.has(r.k) || !old({x: r.p[0], y: r.p[1]})) return; const C = [];
    for (let k = 2; k < r.p.length; k += 2) { const a = r.p.slice(k - 2, k), b = r.p.slice(k, k + 2), {l, d, n} = along(a, b), N = Math.max(1, Math.round(l)); for (let i = 0; i < N; i++) C.push([a[0] + d[0] * l * i / N, a[1] + d[1] * l * i / N, n]); }
    for (const s of [-1, 1]) {
      const off = r.w / 2 + KEEP + .1, O = C.map(([x, y, n]) => [x + s * n[0] * off, y + s * n[1] * off, n]);
      const ok = O.map(([x, y, n]) => town(x, y) > .3 && !onRoad(x, y, KEEP) && !blocked(x, y, ground(x, y) + .3, .2, 1.2) && !blocked(x + s * n[0] * .8, y + s * n[1] * .8, ground(x, y) + .3, .2, 1.2) && Math.hypot(x + 1368, y + 1594) > 48 && !open(x, y) && !inSquare(x, y));
      for (let i = 0; i < O.length;) {
        if (!ok[i]) { i++; continue; } let j = i; while (j + 1 < O.length && ok[j + 1]) j++;
        const run = O.slice(i, j + 1), from = i; i = j + 1; if (run.length < 3 || hash(R, from, 92 + s) < .12) continue;
        const line = run.filter((_, k) => k % 3 === 0 || k === run.length - 1).map(p => [p[0], p[1]]), h = 1.75 + 1.1 * hash(R, from, 93 + s);
        // A short wall close before a front would mask it and enclose nothing.
        if (run.length < 9 && run.some(([x, y, n]) => [1.5, 2.5, 3.5].some(t => blocked(x + s * n[0] * t, y + s * n[1] * t, ground(x, y) + .5, .2, 1)))) continue;
        // Each end turns back to the nearest house, else after two metres.
        const tied = [false, false]; for (const [i, [e, put]] of [[run[0], 'unshift'], [run[run.length - 1], 'push']].entries()) { let t = .5; const go = t => [e[0] + s * e[2][0] * t, e[1] + s * e[2][1] * t]; while (t < 6 && !blocked(...go(t), ground(...go(t)) + .3, .05, 1)) t += .5; const q = go(t < 6 ? t + .1 : 2); if (!onRoad(...q, .3)) { line[put](q); tied[i] = t < 6; } }
        if (s < 0) { line.reverse(); tied.reverse(); }
        // Shift from the lane face to the back of the wall at each point, mitred so that stretches meet.
        const back = line.map((p, k) => { const N = [k && along(line[k - 1], p).n, k < line.length - 1 && along(p, line[k + 1]).n].filter(Boolean), m = N.length > 1 ? [N[0][0] + N[1][0], N[0][1] + N[1][1]] : [2 * N[0][0], 2 * N[0][1]], f = -2 * THICK / Math.max(1, m[0] * m[0] + m[1] * m[1]); return [m[0] * f, m[1] * f]; });
        // Unbroken stretches that lean on a house at one end or the other; none stands alone.
        const kept = line.map((p, k) => k > 0 && !nearRoad(line[k - 1], p)), stands = kept.map((_, k) => { if (!kept[k]) return false; let u = k, w = k; while (kept[u - 1]) u--; while (kept[w + 1]) w++; return u === 1 && tied[0] || w === line.length - 1 && tied[1]; });
        for (let k = 1; k < line.length; k++) { const [a, b] = [line[k - 1], line[k]], {l, n} = along(a, b); if (l < .15 || !stands[k]) continue; const gate = l > 2.2 && hash(R, from + k, 94 + s) < .16, P = [a, b, [b[0] + back[k][0], b[1] + back[k][1]], [a[0] + back[k - 1][0], a[1] + back[k - 1][1]]], za = ground(...a), zb = ground(...b); courts.push({run: `${R}_${from}_${s}`, tied: tied[0] || tied[1], a, b, P, h: gate ? 2.75 : h, za, zb, gate, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, id: R * 131 + from + k}); addSolid(P, Math.max(za, zb) + (gate ? 2.75 : h)); }
      }
    }
  });
}
// Squares and the foot of the monuments keep their open ground: [x, y, radius].
export const OPEN = [[-1529, -1496, 17], [-1295, -1571, 12], [-1244, -1656, 14]];
const open = (x, y) => OPEN.some(([a, b, r]) => Math.hypot(a - x, b - y) < r);

// --- Far meshes -----------------------------------------------------------------
const BASE = tex.plaster.mean, mean = name => tex[name]?.mean ?? BASE;
// All matters in one sheet of plaster, their mean colour carried by the vertices.
class FarKit extends Kit {
  constructor() { super(); this.views = new Map(); this.all = {p: new Row(), n: new Row(), c: new Row(), uv: new Row(), i: [], k: [1, 1, 1]}; this.sheets.set('plaster', this.all); this.marks = []; }
  // Triangles of one level of detail only: 0 for the middle distance, 1 for beyond.
  as(level, draw) { const from = this.all.i.length; draw(); this.marks.push([from, this.all.i.length, level]); }
  // Index of a stretch of the sheet as a level shows it.
  level(n, from, to) { const out = []; let at = from; for (const [a, z, only] of this.marks) { if (z <= from || a >= to) continue; for (; at < a; at++) out.push(this.all.i[at]); if (only === n) for (let k = a; k < z; k++) out.push(this.all.i[k]); at = z; } for (; at < to; at++) out.push(this.all.i[at]); return out; }
  sheet(name) { if (name === 'lit') return super.sheet(name); let v = this.views.get(name); if (!v) this.views.set(name, v = {...this.all, k: name === 'glass' ? [.075, .055, .04].map((c, i) => c / BASE[i]) : mean(name).map((c, i) => c / BASE[i])}); return v; }
  vertex(s, x, y, z, n, col) { const k = s.k; super.vertex(s, x, y, z, n, k ? [col[0] * k[0], col[1] * k[1], col[2] * k[2]] : col); }
}

// Walls of old Chora that look north and east over the slope: their windows stand in level rows, floor by floor.
export const brow = (b, n) => b.chora && !b.church && !b.arch && b.y > -1640 && (n[1] > .35 || n[0] > .6);
/* Lets the dark panes of limed walls tell the size of far houses: as built up to 600 m, twice as dark from 900 to 1200 m,
   then paler, so that a town seen from a height does not sparkle. */
function telling(m) {
  if (m.userData.tells) return m; m.userData.tells = true; const compile = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { compile(s, r); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  if (max(vColor.r, max(vColor.g, vColor.b)) < 0.2) { float far = length(vViewPosition);
    diffuseColor.rgb *= (1.0 - 0.5 * smoothstep(600.0, 900.0, far) * (1.0 - smoothstep(1200.0, 1600.0, far))) * (1.0 + 1.5 * smoothstep(1300.0, 2200.0, far)); }`); };
  m.customProgramCacheKey = () => key + ' tells'; return m;
}
// Whites of these fronts, from fresh lime to warm grey.
const FRESH = [[1, 1, 1], [1, .995, .98], [.93, .935, .95], [.9, .875, .82], [.76, .73, .68]];

// What only a nearer look shows, and what stands for it beyond.
const detail = (kit, draw) => kit.as ? kit.as(0, draw) : draw(), afar = (kit, draw) => kit.as?.(1, draw);

// Limewash tinted with cream, as on about one house in ten of Chora.
const CREAM = [0xd9cdb6, 0xe0d3ba, 0xd3c4ab].map(c => lin(c));
// Balconies and upper storeys carried over a lane, of the square being drawn: its own windows heed them, those of other squares do not,
// so that a house is the same in whatever order the squares come. They turn solid when the last square is drawn.
let loose = []; const hung = [];
function stands(x, y, z, r, tall) {
  if (blocked(x, y, z, r, tall)) return true;
  for (let k = 0; k < loose.length; k++) { const {pts, z: top, base, box: b} = loose[k]; if (x >= b[0] - r && x <= b[1] + r && y >= b[2] - r && y <= b[3] + r && z < top - .05 && z + tall > base && (inPoly(x, y, pts) || nearLine(x, y, pts, r))) return true; }
  return false;
}
// Light left at the foot of a wall seen from afar: little where another wall stands close before it.
export const shade = (at, l, z, top) => { const near = [1, 2.2, 3.6].find(o => [.25, .5, .75].filter(f => stands(...at(l * f, o), (z + top) / 2, .1, .3)).length > 1); return near ? .42 + .1 * near : 1; };

// Level just under the lowest ground beneath an outline.
export const sunk = P => Math.min(...P.map(p => ground(...p)), ...P.map((p, i) => { const q = P[(i + 1) % P.length]; return ground((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); })) - .3;
// Footing of field stone along a wall, its top following the ground; [a, b]: stretches taken by the doors.
function footing(kit, at, l, s, k, doors) {
  const m = Math.max(1, Math.round(l / .9)), c = [.95, .9, .82].map(x => x * (.85 + .3 * hash(s, 74))), O = .07, z = i => ground(...at(l * i / m, .15)) + .24 + .1 * hash(s, k, 130 + i);
  for (let i = 0; i < m; i++) {
    const [a, e] = [l * i / m, l * (i + 1) / m]; if (doors.some(([u, v]) => u < e && v > a) || blocked(...at((a + e) / 2, .4), ground(...at((a + e) / 2, .4)) + .1, .1, .3)) continue;
    const u = a - (i ? 0 : O), v = e + (i === m - 1 ? O : 0), low = sunk([at(u, O), at(v, O)]); kit.poly('fieldstone', [[...at(u, O), low], [...at(v, O), low], [...at(v, O), z(i + 1)], [...at(u, O), z(i)]], c); kit.poly('fieldstone', [[...at(u, O), z(i)], [...at(v, O), z(i + 1)], [...at(v, 0), z(i + 1) + .03], [...at(u, 0), z(i) + .03]], c);
  }
}

// --- One block --------------------------------------------------------------------
/* Draws a block in a kit. `fine`: openings cut in the walls, joinery, steps, rails, lanterns; else flat panes and frames.
   `found` receives the lanterns and climbing plants once, from the far pass. */
function drawBlock(kit, b, s, fine, found) {
  const {low, roof, id: seed, chora} = b, size = area(b.pts), style = chora ? 'chora' : 'port', far = !fine;
  const coatOf = hash(seed, 28), plain = b.church ? 'limewash' : chora ? 'limewash' : coatOf < .35 ? 'limewash' : 'plaster', bare = !!b.front?.bare || chora && !b.church && !b.arch && !b.part && hash(seed, 10) < .008, wall = bare ? 'rubble' : plain;
  const tint = b.church || b.front && !b.front.keep ? LIME[0] : b.grand && hash(seed, 72) < 1 / 15 ? pick(FACADE, hash(seed, 73)) : hash(seed, 4) < (chora ? .02 : .08) ? pick(chora ? FACADE : WASH, hash(seed, 6)) : chora && !b.read && hash(seed, 4) < .13 ? pick(CREAM, hash(seed, 6)) : chora && !b.read && b.y > -1600 ? pick(FRESH, hash(seed, 5)) : pick(LIME.slice(0, chora ? 5 : 4), hash(seed, 5)), coat = bare ? pick(BARE, hash(seed, 11)) : tint;
  const [dressed, rock] = b.read ? FRAME[b.read.stone] ?? b.read.stone : b.grand ? pick(TRIM, hash(seed, 7)) : chora ? pick(FRAME, hash(seed, 7)) : ['plaster', pick(BAND, hash(seed, 7))], south = chora && !b.church && below(b), join = b.read ? lin(b.read.join) : pick(b.grand ? SASH : JOIN[south ? 'south' : style], hash(seed, 12)), quoins = chora && !b.church && !b.arch && !b.read && hash(seed, 8) < .11, course = chora && !b.church && (b.grand ? hash(seed, 9) < .7 : hash(seed, 9) < .2);
  const hip = !!b.front?.tiles || !b.church && !(b.front && !b.front.keep) && !b.under && !b.arch && b.pts.length === 4 && size > 30 && b.cover === 't' && hash(seed, 60) < (b.grand ? 1 : .6), PAR = b.church || hip ? .12 : b.under ? .55 + .35 * hash(seed, 61) : (chora ? .22 : .4) + .5 * hash(seed, 61), top = roof + PAR, storeys = Math.max(1, Math.round((roof - low) / STOREY - .15)), H = (roof - low) / storeys;
  const N = b.pts.length, E = b.pts.map((p, k) => along(p, b.pts[(k + 1) % N])), at = (k, t, o = 0) => [b.pts[k][0] + E[k].d[0] * t + E[k].n[0] * o, b.pts[k][1] + E[k].d[1] * t + E[k].n[1] * o];
  // What each wall stands on at its lowest, sampled all along: ground, or the roof of a lower neighbour that carries the whole of it; walls hidden by a taller one are left out.
  const foot = E.map(({l}, k) => { const n = Math.max(3, Math.ceil(l / .4)); let low = Infinity; for (let i = 0; i <= n; i++) { const q = at(k, .05 + (l - .1) * i / n, .3); low = Math.min(low, floorAt(q[0], q[1], 1e9, b.pts)); } return low; }), hidden = foot.map(z => z > top - .05), zs = b.pts.map(p => ground(...p));
  const free = (x, y, z) => !stands(x, y, z, .1, .6), front = E.reduce((m, {l}, k) => { const q = at(k, l / 2, .6), v = l * (onRoad(...at(k, l / 2, 1.2), 1) ? 2 : 1); return !hidden[k] && l > 1.6 && v > m[1] && free(...q, ground(...q) + .5) ? [k, v] : m; }, [-1, 1.7])[0];
  // Convex corners in the open are rounded by hand and lime; one that a neighbour touches stays square, so that no slit opens.
  const touched = p => ring10(p, .12).some(q => floorAt(...q, 1e9, b.pts) > ground(...q) + .5);
  const round = b.pts.map((p, k) => { const j = (k + N - 1) % N, a = E[j], c = E[k], turn = Math.atan2(a.n[0] * c.n[1] - a.n[1] * c.n[0], a.n[0] * c.n[0] + a.n[1] * c.n[1]); return fine && !quoins && !b.arch && !hidden[k] && !hidden[j] && turn > .5 && turn < 2.2 && Math.min(a.l, c.l) > 1 && !touched(p) ? {turn, r: b.read ? .06 : (chora ? .1 + .16 * hash(seed, k, 62) : .04), cut: 0} : null; });
  if (fine) b.soft = round.map(Boolean);
  round.forEach(q => { if (q) q.cut = q.r * Math.tan(q.turn / 2); });
  const rim = [], inner = [], shrunk = grow(b.pts, -.24);
  b.pts.forEach((p, k) => { const q = round[k], j = (k + N - 1) % N; if (!q) { rim.push(p); inner.push(shrunk[k]); return; } const c = [p[0] - E[j].d[0] * q.cut - E[j].n[0] * q.r, p[1] - E[j].d[1] * q.cut - E[j].n[1] * q.r], a0 = Math.atan2(E[j].n[1], E[j].n[0]); for (let i = 0; i <= 3; i++) { rim.push([c[0] + q.r * Math.cos(a0 + q.turn * i / 3), c[1] + q.r * Math.sin(a0 + q.turn * i / 3)]); inner.push(shrunk[k]); } });
  E.forEach(({l, d, n}, k) => {
    if (hidden[k] || l < .1) return; const p = b.pts[k], j = (k + 1) % N, a = round[k] ? at(k, round[k].cut) : p, e = round[j] ? at(k, l - round[j].cut) : b.pts[j], from = round[k]?.cut ?? 0;
    const g = foot[k] > Math.max(zs[k], zs[j]) + .5 ? foot[k] - .1 : Math.min(zs[k], zs[j], foot[k]) - 1, base = b.arch ? b.base : g, O = [];
    const lane = chora && !b.arch && !b.church && onRoad(...at(k, l / 2, 1.2), .6), rows = brow(b, n) && !b.grand, make = hash(seed, 92), panes = make < .35 ? 'small' : make < .7 ? 'plain' : 'tall';
    // Openings are settled once: balconies and corbelled storeys are solid afterwards.
    const kept = b.walls?.[k]; if (kept) O.push(...kept.O);
    if (!kept && !b.arch && !b.church && l > 1.6) {
      const bays = Math.max(1, Math.floor(l / (b.grand ? 2.15 : rows ? 1.9 + 1.1 * hash(seed, 93) : chora ? 2.35 : 2.6))), pitch = l / bays, wide = b.grand ? 1 : rows ? {small: .58, plain: .78, tall: .92}[panes] : chora ? .72 + .14 * hash(seed, 13) : 1.05 + .2 * hash(seed, 13), tall = b.grand ? 1.75 : rows ? {small: .68, plain: 1.15, tall: 1.6}[panes] : chora ? 1.1 + .3 * hash(seed, 14) : 1.45, doorBay = k === front || hash(s, k, 41) < .22 ? Math.floor(hash(s, k, 42) * bays) : -1, quiet = hash(s, k, 94) < .2 ? .85 : .06, blind = !b.grand && !rows && !lane && k !== front && hash(s, k, 50) < (chora ? .32 : .1), gap = !b.grand && !rows && bays > 2 ? Math.floor(hash(s, k, 51) * bays) : -9, bare2 = bays > 4 && hash(s, k, 52) < .6 ? 1 : 0; let taken = [-1, 0];
      const add = o => O.push({col: join, stoneCol: rock, frame: b.grand ? .2 : chora ? .15 : hash(seed, 15) < .5 ? .1 : 0, ...o});
      for (let m = 0; m < bays; m++) {
        const t = (m + .5) * pitch + (chora && !b.grand && !rows ? .5 * (hash(s, k * 31 + m, 16) - .5) * Math.max(0, pitch - 1.7) : 0), f = floorAt(...at(k, t, .55), top, b.pts), roofed = f > ground(...at(k, t, .55)) + 1; if (t < .85 || t > l - .85) continue;
        if (m === doorBay || roofed && b.part && !b.under && hash(s, k, 17) < .8 && taken[0] < 0) {
          const z = roofed ? f + .06 : Math.max(f + .17, ...[-.8, -.4, 0, .4, .8].map(e => paved(...at(k, t + e, .05)) + .04)), h = Math.min(2.12, roof - z - .35), w = .95 + .2 * hash(s, k, 18); if (h > 1.8 && free(...at(k, t, .7), z + .2)) { add({t, z, w, h, kind: 'door', arch: chora && !roofed && hash(s, k, 19) < .16, cornice: chora && k === front && hash(seed, 20) < .45, main: !roofed}); taken = [m, z + h + .5]; }
        }
        // A front down the slope has windows below its ground floor too.
        for (let q = rows ? -Math.max(0, Math.floor((low - foot[k]) / H)) : 0; q < storeys; q++) {
          let z = low + q * H + (q ? .92 : 1.05), h = tall * (q ? 1 : .92) * (b.grand || rows ? 1 : .82 + .4 * hash(s, k, 53 + q)), w = wide * (b.grand || rows ? 1 : .88 + .28 * hash(s, k * 31 + m, 55 + q)); if (chora && m >= gap && m <= gap + bare2 && hash(s, k * 5 + q, 57) < .75) continue; const r = b.grand ? .9 : rows ? hash(s, k * 31 + m, 60 + (q & 7)) < quiet ? 0 : .5 : hash(s, k * 31 + m, 60 + q); if (blind || r < (q ? .16 : lane ? .24 : chora ? .4 : .22)) continue;
          if (m === taken[0] && z < taken[1]) continue; if (r > (b.grand ? .93 : .87) && chora) { h = .55; w = .5; z += .5; }
          const out = !chora && q && k === front && hash(s, k * 17 + m, 45) < .5 && l > 2.8 && !stands(...at(k, t, 1.2), low + q * H - .3, .5, 1.5); if (out) { z = low + q * H + .05; h = 2.1; w = 1; }
          if (z < f + (out ? 2 : .55) || z + h > roof - .14 || [-w / 2, 0, w / 2].some(e => stands(...at(k, t + e, .6), z, .1, h))) continue;
          add({t, z, w, h, kind: out ? 'door' : hash(seed, 21) < (b.grand ? .25 : rows ? (panes === 'tall' ? .6 : 0) : south ? .5 : chora ? .1 : .6) ? 'shutters' : 'window', arch: chora && q === storeys - 1 && hash(seed, 22) < .07, cornice: chora && q > 0 && hash(seed, 20) < (b.grand ? .7 : .2), bars: chora && !q && hash(seed, 23) < .35, lit: hash(s, k * 7 + m, 24 + q) < .42, balcony: out});
        }
      }
    }
    if (b.front?.balcony && !kept && l > 10 && n[1] > .9) { const o = O.filter(o => o.z > low + H && o.kind !== 'door').sort((p, q) => Math.abs(p.t - l / 2) - Math.abs(q.t - l / 2))[0]; if (o) Object.assign(o, {z: low + Math.floor((o.z - low) / H) * H + .05, h: 2.1, w: 1, kind: 'door', balcony: true}); }
    // Veranda: bays side by side between narrow piers, dark inside, in place of the top row of windows.
    if (b.front?.veranda && !kept && l > 7 && n[1] > .8) {
      const m = Math.round(l * .7 / 2), w = l * .7 / m - .25, z = low + (storeys - 1) * H + .5, h = Math.min(1.9, roof - z - .35);
      O.splice(0, O.length, ...O.filter(o => o.z + o.h < z - .15)); for (let i = 0; i < m; i++) O.push({t: l / 2 + (i + .5 - m / 2) * (w + .25), z, w, h, kind: 'slit', room: true, col: join, stoneCol: rock, frame: 0});
    }
    // Arcade of a front: dark round arches side by side along the wall that looks its way.
    if (b.front?.arcade && !kept && l > 4 && d[1] * b.front.arcade[0] - d[0] * b.front.arcade[1] > .8) {
      const n = Math.floor((l - .6) / 2.7), high = Math.max(...[.1, .3, .5, .7, .9].map(f => ground(...at(k, l * f, .05)))), h = Math.min(2.7, roof - high - .7);
      // Only the windows above the arches stay.
      O.splice(0, O.length, ...O.filter(o => b.front.keep && o.z > high + h + .4)); if (h > 1.6) for (let m = 0; m < n; m++) O.push({t: l * (m + .5) / n, z: high + .1, w: 2, h, kind: 'slit', arch: true, vault: true, room: true, col: join, stoneCol: rock, frame: .14});
    }
    // Openings and corbelled stretch of a house read on photographs.
    const reach = ([x, y]) => segDist(x, y, p, b.pts[j]) < .3 && l > 1.5 ? (x - p[0]) * d[0] + (y - p[1]) * d[1] : null;
    if (b.read && !kept && (!rows || b.read.open.some(o => reach(o) !== null))) {
      O.length = 0; for (const [x, y, up, w, h, kind, arch] of b.read.open) { const t = reach([x, y]); if (t !== null) O.push({t, z: ground(...at(k, t, .3)) + up, w, h, kind, arch, col: join, stoneCol: kind === 'door' ? DOORCASE : rock.map(v => .6 * v), frame: kind === 'slit' ? 0 : kind === 'door' ? .15 : .12, carved: kind === 'door', main: kind === 'door', cornice: kind === 'window' && !arch}); }
    }
    // Upper storey carried over the lane on corbels, with the windows of its stretch.
    const J = kept ? kept.J : b.read ? null : lane && storeys > 1 && l > 4.2 && !b.grand && !quoins && foot[k] < zs[k] + 1 && hash(seed, k, 66) < .5 ? jetty(b, at.bind(null, k), l, low + H - .12, roof, O, hash(seed, k, 67)) : null;
    if (!kept) {
      (b.walls ||= [])[k] = {O: [...O], J}; const block = (t0, t1, D, z, top) => { const pts = [at(k, t0, D), at(k, t1, D), at(k, t1, 0), at(k, t0, 0)], xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); loose.push({pts, z: top, base: z, box: [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]}); };
      if (J) block(J.t0, J.t1, J.D, J.z, J.top); for (const o of O) if (o.balcony) { const [t0, t1] = ledge(o, l); block(t0, t1, LEDGE, o.z - .2, o.z + .95); }
    }
    if (J) { const over = O.filter(J.holds); O.splice(0, O.length, ...O.filter(o => !J.holds(o))); drawJetty(kit, J, over, {wall, coat, tint, plain, dressed, rock, join, fine}); }
    // Sliding `t` along the shortened wall.
    const from0 = O.map(o => ({...o, t: o.t - from, kind: o.carved || o.room ? 'open' : o.kind}));
    if (fine) porch(kit, at.bind(null, k), O.filter(o => o.room), bare ? LIME[0] : coat, join);
    if (fine) facade(kit, kit, a, e, [base, base], top - .05, from0, {wall, col: coat, stone: dressed, stoneCol: rock, deep: chora ? .24 : .14, proud: chora ? .035 : .02, plain: true});
    else { const deep = coat.map(c => c * shade(at.bind(null, k), l, Math.max(foot[k], zs[k], zs[j]), top)); kit.poly(wall, [[...p, base], [...b.pts[j], base], [...b.pts[j], top], [...p, top]], [deep, deep, coat, coat]); for (const o of O) flatOpening(kit, (t, z, u) => [...at(k, t, u), z], o, dressed, join); }
    if (fine) for (const o of O) if (o.carved) wornStones(kit, (t, z, u) => [...at(k, t, u), z], o, dressed, coat, hash(s, k, 71) * 977 | 0);
    if (fine) for (const o of O) if (o.carved) carvedLeaf(kit, (t, z, u) => [...at(k, t, u), z], o, chora ? -.24 : -.14);
    if (fine) O.forEach((o, i) => { if (o.kind === 'window' && !o.lit) curtain(kit, (t, z, u) => [...at(k, t, u), z], o, chora ? -.225 : -.125, hash(s, k * 13 + i, 27)); });
    for (const o of O) {
      if (o.balcony) balcony(kit, at.bind(null, k), o, l, seed, fine, tint);
      // Low limed sill over the whole recess of a carved door.
          if (o.carved && fine) steps(kit, doorsteps(at.bind(null, k), Math.max(0, o.t - .78), o.t + o.w / 2 + .08, .4, o.z - .02, l), at.bind(null, k), 'limewash', tint); else if (o.main && fine) { const w = o.w / 2 + .3; steps(kit, doorsteps(at.bind(null, k), o.t - w, o.t + w, .42, o.z - .02, l), at.bind(null, k), dressed, rock); if (chora && l > 4.6 && hash(s, k, 44) < .35) { const [u, v] = o.t < l / 2 ? [o.t + w + .15, Math.min(l - .1, o.t + w + 1.9)] : [Math.max(.1, o.t - w - 1.9), o.t - w - .15], y = ground(...at(k, (u + v) / 2, .3)); if (v - u > .8 && !onRoad(...at(k, (u + v) / 2, .45), -.4)) kit.prism(plain, [at(k, u, .4), at(k, v, .4), at(k, v, 0), at(k, u, 0)], sunk([at(k, u, .4), at(k, v, .4), at(k, v, 0), at(k, u, 0)]), y + .44, tint); } }
    }
    if (rows && !hip && !b.read && (b.front?.balcony || hash(seed, 91) < .3)) kit.poly(dressed, [[...at(k, 0, .04), roof - .06], [...at(k, l, .04), roof - .06], [...at(k, l, .04), roof + .1], [...at(k, 0, .04), roof + .1]], rock);
    if (b.grand && !hip) kit.prism(dressed, [at(k, -.12, .14), at(k, l + .12, .14), at(k, l + .12, 0), at(k, -.12, 0)], roof - .05, roof + .13, rock, {bottom: true});
    if (course && (!far || b.grand)) for (let q = 1; q <= storeys; q++) { const z = low + q * H; if (z > foot[k] + 1 && !O.some(o => o.z < z + .1 && o.z + o.h > z - .2)) kit.prism(dressed, [at(k, 0, .06), at(k, l, .06), at(k, l, 0), at(k, 0, 0)], z - .06, z + .07, rock, {bottom: true}); }
    if (quoins && l > 2.2) for (const side of [0, 1]) { if (far) { detail(kit, () => { const [u, v] = side ? [l - .3, l] : [0, .3]; kit.poly(dressed, [[...at(k, u, .04), g], [...at(k, v, .04), g], [...at(k, v, .04), roof], [...at(k, u, .04), roof]], rock); }); continue; } let m = 0; for (let z = Math.max(foot[k], zs[k] - .5); z < roof - .3; m++) { const h = .17 + .15 * hash(s, k + 9 * side, m), w = (m + side) % 2 ? .2 + .1 * hash(s, m, k) : .34 + .16 * hash(s, m, k), c = rock.map((v, i) => v * (.62 + .55 * hash(s, m, 26 + side)) * (1 + (i - 1) * .16 * (hash(s, m, 29) - .5))), [u, v] = side ? [l - w, l + .015] : [-.015, w]; kit.poly(dressed, [[...at(k, u, .018), z], [...at(k, v, .018), z], [...at(k, v, .018), z + h], [...at(k, u, .018), z + h]], c); z += h + .02; } }
    const doors = O.filter(o => o.kind === 'door' && !o.balcony).map(o => [Math.max(0, o.t - o.w / 2 - .32), Math.min(l, o.t + o.w / 2 + (o.carved ? 9 : .32))]), limed = chora && [.2, .5, .8].some(f => onRoad(...at(k, l * f, .6), .8));
    (b.soles ||= [])[k] = base; if (fine && !limed && !b.arch && !b.read && foot[k] < Math.max(zs[k], zs[j]) + .5) footing(kit, at.bind(null, k), l, s, k, doors);
    if (limed && fine && !b.arch && !b.read && foot[k] < zs[k] + 1) skirt(kit, at.bind(null, k), l, tint, s, k, [(k + N - 1) % N, k].map((i, side) => { const u = E[side ? k : i], w = E[side ? (k + 1) % N : k]; return Math.max(-1, Math.min(1, Math.tan(Math.atan2(u.n[0] * w.n[1] - u.n[1] * w.n[0], u.n[0] * w.n[0] + u.n[1] * w.n[1]) / 2))); }), doors);
    // Black cables pinned along the walls of the lanes, above the doors and clear of the windows.
    if (fine && chora && !b.arch && !b.church && l > 2.5 && foot[k] < zs[k] + 1 && hash(seed, k, 38) < .45) { const z = Math.max(zs[k], zs[j]) + 2.7 + .5 * hash(seed, k, 39); if (z < roof - .3 && !O.some(o => o.z - .3 < z && o.z + o.h + .35 > z)) for (const u of [0, .06]) { const Q = [[0, .035], [l, .035]].map(([t, o]) => at(k, t, o)); kit.poly('metal', [[...Q[0], z + u], [...Q[1], z + u - .05], [...Q[1], z + u - .025], [...Q[0], z + u + .025]], IRON); } }
    if (found && l > 3.2 && !b.arch) {
      const t = l * (.3 + .4 * hash(s, k, 30)), mid = at(k, t, .02), T = town(...mid), z = ground(...at(k, t, .6)); if (foot[k] > z + 1) return;
      if (T > .5 && hash(s, k, 31) < (chora ? .34 : .1) && !O.some(o => Math.abs(o.t - t) < 1 && o.z + o.h > z + 2)) { found.lanterns.push([...mid, z + 2.7, Math.atan2(n[1], n[0])]); lights.push([mid[0] + n[0] * .5, mid[1] + n[1] * .5, z + 2.6]); }
      // Climbing plant, clear of the doors and windows, where the lane leaves it room.
      const R = .55 + .3 * hash(s, k, 34), up = z + 1.9 + .8 * hash(s, k, 33), m = [.7, .3, .5, .85, .15].map(f => f * l).find(m => m > R + .1 && m < l - R - .1 && O.every(o => Math.abs(o.t - m) > o.w / 2 + .55));
      if (m && T > .2 && hash(s, k, 32) < .12 && up < top && [-R, 0, R].every(e => !stands(...at(k, m + e, .4 + 2 * R), z + 1, .1, 1.5) && !stands(...at(k, m + e, .4 + R), z + 1, .1, 1.5))) { found.flowers.push([...at(k, m, .4), up, R, hash(s, k, 35)]); climbers.push(Math.min(9, ...O.map(o => Math.abs(o.t - m) - o.w / 2))); }
      if (T > .4 && !b.read && hash(s, k, 36) < .14 && !onRoad(...at(k, l * .88, .42), .1)) found.pots.push([...at(k, l * .88, .42), hash(s, k, 37)]);
    }
  });
  // Rounded corners, the soft rim of the parapet and its inner face, the roof.
  round.forEach((q, k) => { if (q) kit.corner(wall, b.pts[k], E[(k + N - 1) % N], E[k], q.cut, Math.min(foot[k], foot[(k + N - 1) % N], zs[k]) - 1, top - .05, coat, 6); });
  const cap = grow(rim, -.05);
  if (fine) { kit.skin(plain, rim, top - .05, cap, top, tint); ring(kit, plain, cap, inner, top, tint); } else detail(kit, () => ring(kit, plain, rim, inner, top, tint));
  if (!hip) { afar(kit, () => kit.flat('concrete', b.pts, top - .02, pick(ROOF[b.church ? 'w' : b.cover], hash(seed, 62)))); detail(kit, () => { shrunk.forEach((p, k) => { const q = shrunk[(k + 1) % N]; kit.poly(plain, [[...q, roof], [...p, roof], [...p, top], [...q, top]], tint); }); kit.flat('concrete', shrunk, roof + .01, pick(ROOF[b.church ? 'w' : b.cover], hash(seed, 62))); }); }
  if (b.read?.ledge) { const [p, e, z, D] = b.read.ledge, {l, d, n} = along(p, e), S = [[D, -9], [D, -.1], [D * .75, -.03], [0, .05]], to = (t, [o, h]) => [p[0] + d[0] * t + n[0] * o, p[1] + d[1] * t + n[1] * o, h === -9 ? sunk([p, e]) : z + h + .06 * Math.sin(2.1 * t)], M = 6; for (let i = 0; i < M; i++) for (let k = 1; k < 4; k++) kit.poly(wall, [to(l * i / M, S[k - 1]), to(l * (i + 1) / M, S[k - 1]), to(l * (i + 1) / M, S[k]), to(l * i / M, S[k])], coat); for (const t of [0, l]) { const Q = [[0, -9], ...S].map(s => to(t, s)); kit.poly(wall, t ? Q.reverse() : Q, coat); } }
  // Black cable sagging along a wall.
  if (b.read?.cable) { const [p, e, z] = b.read.cable, {l, d, n} = along(p, e), P = (t, u, o = .03) => [p[0] + d[0] * t + n[0] * o, p[1] + d[1] * t + n[1] * o, u], y = t => z - .25 * Math.sin(Math.PI * t / l) + .1 * t; for (let i = 0; i < 8; i++) { const t = l * i / 8, s = l * (i + 1) / 8; kit.poly('metal', [P(t, y(t)), P(s, y(s)), P(s, y(s) + .022), P(t, y(t) + .022)], IRON); } }
  if (b.read?.upper) upperStorey(kit, b, top + .22, {wall, coat, tint, plain, dressed, rock, join, fine});
  if (b.arch) vault(kit, b, E, at, hidden, tint, rock, fine, plain, dressed);
  if (hip) tiled(kit, b.front?.tiles ?? b.pts, roof + .1, pick(CLAY, hash(seed, 63)));
  else if (b.church) church(kit, b, roof, fine);
  else if (size > 20 && !b.arch) { stairHead(kit, b, s, roof, tint, plain, chora, fine); detail(kit, () => roofLife(kit, b, s, roof, PAR, tint, plain, style, fine)); }
}
const ring = (kit, name, P, Q, z, col) => P.forEach((p, i) => { const j = (i + 1) % P.length; kit.poly(name, [[...p, z], [...P[j], z], [...Q[j], z], [...Q[i], z]], col); });
// Behind the bars of some panes: white cotton, drawn whole or halfway.
const COTTON = [.62, .6, .55];
function curtain(kit, at, {t, z, w, h, arch}, u, k) { const top = arch ? z + h - w / 2 : z + h, a = t - w / 2, b = t + w / 2, m = k < .3 ? z : top - (top - z) * .55; if (k < .45) kit.poly('plaster', [at(a, m, u), at(b, m, u), at(b, top, u), at(a, top, u)], toned('plaster', COTTON)); }
// Blocks of a doorcase over its frame, each of its own tone, straight jambs with the lime of the wall lapping over their outer edge in soft bites.
function wornStones(kit, at, o, stone, coat, seed) {
  const [l, r, top, F] = [o.t - o.w / 2, o.t + o.w / 2, o.z + o.h, o.frame], tone = i => o.stoneCol.map(v => v * (.78 + .4 * hash(seed, i, 72)));
  const block = (i, ...P) => kit.poly(stone, P.map(([t, z]) => at(t, z, .045 + .006 * hash(seed, i, 74))), tone(i));
  for (const [side, t] of [[-1, l], [1, r]]) {
    for (let q = 0; q < 5; q++) { const i = 2 * q + (side > 0), a = o.z + o.h * q / 5, b = o.z + o.h * (q + 1) / 5 - .01, P = [[t, a], [t + side * F, a], [t + side * F, b], [t, b]]; block(i, ...(side < 0 ? P.reverse() : P)); }
    // Lime over the edge: straight for stretches, elsewhere a soft bite, none like the next.
    const smooth = (z, step, k) => { const i = Math.floor(z / step), f = z / step - i, u = f * f * (3 - 2 * f); return hash(seed + side, i, k) * (1 - u) + hash(seed + side, i + 1, k) * u; };
    const e = t + side * F, deep = z => .06 * Math.max(0, .65 * smooth(z, .27, 75) + .35 * smooth(z, .11, 77) - .42), n = Math.ceil((top + F - o.z) / .035);
    for (let q = 0; q < n; q++) { const [u, w] = [o.z + (top + F - o.z) * q / n, o.z + (top + F - o.z) * (q + 1) / n], P = [[e + side * .025, u], [e + side * .025, w], [e - side * deep(w), w], [e - side * deep(u), u]]; kit.poly('limewash', (side < 0 ? P.reverse() : P).map(([x, y]) => at(x, y, .056)), coat); }
  }
  const n = 3, x = q => l - F + (r - l + 2 * F) * q / n; for (let q = 0; q < n; q++) block(30 + q, [x(q), top], [x(q + 1) - .01, top], [x(q + 1) - .01, top + F], [x(q), top + F]);
}
// Relief of a door leaf: stiles and rails, a raised panel below, an iron grille in the upper one.
function carvedLeaf(kit, at, {t, z, w, h, col}, u) {
  const a = t - w / 2, bar = (x0, x1, y0, y1, d, c, name = 'plaster', e = .012) => { const Q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], o = Q.map(([x, y]) => at(a + w * x, z + h * y, u)), f = Q.map(([x, y], i) => at(a + w * x + (i === 1 || i === 2 ? -e : e), z + h * y + (i > 1 ? -e : e), u + d)); kit.poly(name, f, c); for (let i = 0; i < 4; i++) kit.poly(name, [o[i], o[(i + 1) % 4], f[(i + 1) % 4], f[i]], c); }, dark = col.map(c => c * .5), iron = [.022, .015, .011];
  bar(0, 1, 0, 1, .001, dark); for (const [x0, x1] of [[0, .16], [.84, 1]]) bar(x0, x1, 0, 1, .045, col); for (const [y0, y1] of [[0, .1], [.43, .53], [.93, 1]]) bar(.16, .84, y0, y1, .045, col);
  // Raised lower panel; the upper one behind a grille of bars and scrolls.
  bar(.22, .78, .14, .39, .035, col, 'plaster', .035); bar(.2, .8, .56, .9, .008, col.map(c => c * .3)); for (const x of [.32, .44, .56, .68]) bar(x - .009, x + .009, .56, .9, .04, iron, 'plaster', .002); for (const y of [.62, .84]) bar(.2, .8, y - .004, y + .004, .042, iron, 'plaster', .002);
  for (const [cx, cy, r] of [[.5, .73, .13], [.32, .73, .07], [.68, .73, .07]]) for (let k = 0; k < 14; k++) { const P = (q, R) => at(a + w * cx + w * R * Math.cos(q), z + h * cy + w * R * Math.sin(q), u + .044), p = k * Math.PI / 7, s = p + Math.PI / 7; kit.poly('plaster', [P(p, r), P(s, r), P(s, r - .02), P(p, r - .02)], iron); }
  bar(.86, .9, .46, .49, .09, [.3, .22, .12], 'metal');
}
// Gallery behind the bays of a veranda or an arcade: floor, ceiling, ends and a back wall with doors, darker inwards.
function porch(kit, at, bays, coat, join) {
  if (!bays.length) return; const R = 1.7, F = .24, a = Math.min(...bays.map(o => o.t - o.w / 2)) - .1, e = Math.max(...bays.map(o => o.t + o.w / 2)) + .1, {z, h} = bays[0], top = z + h + .08, p = (t, u, y) => [...at(t, -u), y], [near, far, low] = [.36, .08, .14].map(f => coat.map(c => c * f));
  kit.poly('plaster', [p(a, R, z), p(e, R, z), p(e, R, top), p(a, R, top)], [low, low, far, far]);
  kit.poly('concrete', [p(a, F, z), p(e, F, z), p(e, R, z), p(a, R, z)], [near, near, far, far]);
  kit.poly('plaster', [p(a, R, top), p(e, R, top), p(e, F, top), p(a, F, top)], far);
  kit.poly('plaster', [p(a, F, z), p(a, R, z), p(a, R, top), p(a, F, top)], [near, far, far, near]);
  kit.poly('plaster', [p(e, R, z), p(e, F, z), p(e, F, top), p(e, R, top)], [far, near, near, far]);
  for (const o of bays.filter((_, i) => i % 2 === 0)) kit.poly('wood_paint', [p(o.t - .45, R - .02, z), p(o.t + .45, R - .02, z), p(o.t + .45, R - .02, z + Math.min(h - .1, 2)), p(o.t - .45, R - .02, z + Math.min(h - .1, 2))], join.map(c => c * .35));
}
// Albedo of the inside of a room seen from outside.
const DARK = [.03, .03, .032];
// Opening seen from afar: frame, then pane or door, just proud of the wall.
function flatOpening(kit, at, o, stone, join) {
  const r = o.w / 2, F = o.frame, put = (name, e, u, col) => kit.poly(name, [at(o.t - r - e, o.z - (o.kind === 'door' ? 0 : e), u), at(o.t + r + e, o.z - (o.kind === 'door' ? 0 : e), u), at(o.t + r + e, o.z + o.h + e, u), at(o.t - r - e, o.z + o.h + e, u)], col);
  // Beyond: one quad in the mean colour of frame, joinery and pane.
  // An arcade is a row of dark round heads from any distance.
  if (o.vault) { const s = o.z + o.h - r, P = [at(o.t - r, o.z, .05), at(o.t + r, o.z, .05)]; for (let i = 0; i <= 8; i++) P.push(at(o.t + r * Math.cos(Math.PI * i / 8), s + r * Math.sin(Math.PI * i / 8), .05)); for (const [layer, f] of [[detail, 2], [afar, 1]]) layer(kit, () => kit.poly('plaster', P, DARK.map((g, i) => f * g / BASE[i]))); return; }
  if (o.kind === 'slit') { for (const [layer, f] of [[detail, 2], [afar, 1]]) layer(kit, () => put('plaster', 0, .05, DARK.map((g, i) => f * g / BASE[i]))); return; }
  // Beyond: one quad. A window is its dark pane with a little joinery, the frame left to the wall; a leaf keeps the mean of frame and joinery.
  afar(kit, () => { const pane = o.kind === 'window', e = pane ? 0 : F * .5, all = (o.w + 2 * e) * (o.h + 2 * e), leaf = o.w * o.h, S = mean(stone), J = mean('wood_paint'); put('plaster', e, .05, BASE.map((m, i) => (pane ? DARK[i] + .06 * join[i] * J[i] : ((all - leaf) * (o.stoneCol?.[i] ?? 1) * S[i] + leaf * join[i] * J[i]) / all) / m)); });
  detail(kit, () => { if (F) put(stone, F, .04, o.stoneCol); if (o.kind === 'window') { put('wood_paint', 0, .06, join); const m = .07; for (const [a, b] of [[-r + m, -m / 2], [m / 2, r - m]]) kit.poly(o.lit ? 'lit' : 'glass', [at(o.t + a, o.z + m, .08), at(o.t + b, o.z + m, .08), at(o.t + b, o.z + o.h - m, .08), at(o.t + a, o.z + o.h - m, .08)]); } else put('wood_paint', 0, .06, join); });
}
// Stretch of an upper storey that may lean over a lane: headroom below, no window cut by its ends, clear air before it.
export function jetty(b, at, l, z, roof, O, h) {
  const D = .5, wide = Math.min(l - .7, 2.6 + 2.2 * h), t0 = h < .5 ? .35 : l - wide - .35, t1 = t0 + wide, holds = o => o.z > z && o.t > t0 && o.t < t1;
  if (O.some(o => (o.z + o.h + .4 > z && o.z < z || o.z > z) && [t0, t1].some(t => Math.abs(o.t - t) < o.w / 2 + .3) || o.balcony)) return null;
  for (let t = t0; t <= t1 + .01; t += wide / 4) { const g = ground(...at(t, D)); if (z - g < 2.5 || stands(...at(t, D + .55), z, .1, roof - z - .3)) return null; }
  return {t0, t1, z, top: roof - .1, D, at, holds};
}
function drawJetty(kit, {t0, t1, z, top, D, at}, O, {wall, coat, tint, plain, dressed, rock, join, fine}) {
  const [a, e, i, j] = [at(t0, D), at(t1, D), at(t1, 0), at(t0, 0)], own = O.map(o => ({...o, t: o.t - t0}));
  if (fine) facade(kit, kit, a, e, [z, z], top, own, {wall, col: coat, stone: dressed, stoneCol: rock, deep: .24, proud: .035, plain: true});
  else { kit.poly(wall, [[...a, z], [...e, z], [...e, top], [...a, top]], coat); for (const o of O) flatOpening(kit, (t, y, u) => [...at(t, D + u), y], o, dressed, join); }
  kit.poly(wall, [[...e, z], [...i, z], [...i, top], [...e, top]], coat); kit.poly(wall, [[...j, z], [...a, z], [...a, top], [...j, top]], coat); kit.flat(plain, [a, e, i, j], top, tint); kit.poly(plain, [[...j, z], [...i, z], [...e, z], [...a, z]], tint);
  if (fine) corbels(kit, at, t0 + .1, t1 - .1, D, z, plain, tint);
}
// Height one walks on beside a house: the paving as it is drawn, a little over the ground until it is; `early` keeps a spot asked for before.
let early = null;
export const paved = (x, y) => { const g = ground(x, y), top = deck(x, y); if (top === null && onRoad(x, y, -.2)) early = [x, y]; return Math.max(g, top ?? (onRoad(x, y, 1.2) ? g + .13 : g)); };
// Level steps before a door, [from, to, depth, top]: a landing from `u` to `t` and, where the lane falls along the wall, up to three more down the slope, then the kerb above it.
export function doorsteps(at, u, t, D, z, l) {
  const low = s => Math.min(paved(...at(s, .05)), paved(...at(s, D))), fall = (low(u) - low(t)) / (t - u), way = fall > 0 ? 1 : -1, run = .3, high = s => Math.max(...[.05, D / 2, D].map(o => paved(...at(s, o)))); if (Math.abs(fall) < .1) return [[u, t, D, Math.max(z, ...[0, .25, .5, .75, 1].map(f => high(u + (t - u) * f) + .03))]];
  // Where the ground above rises past the landing, a kerb ends it squarely.
  const up = way > 0 ? u : t; let c = up; while (high(c) > z - .04 && Math.abs(c - up) < (t - u) / 2) c += way * .05;
  const S = [[way > 0 ? c : u, way > 0 ? t : c, D, Math.max(z, ...[0, .25, .5, .75, 1].map(f => high(c + ((way > 0 ? t : u) - c) * f) + .03))]], kerb = c === up ? [] : [[Math.min(c, up), Math.max(c, up), D, high(up) + .05]]; let e = way > 0 ? t : u;
  // Each step is as high as the drop left at its end, shared among those to come.
  for (let i = 0; i < 3; i++) { const f = e + way * run, drop = S[i][3] - low(f); if (drop < .1 || f < .02 || f > l - .02) break; S.push([Math.min(e, f), Math.max(e, f), D - .02 * (i + 1), S[i][3] - Math.max(.1, drop / (4 - i))]); e = f; }
  return [...S, ...kerb];
}
// Blocks with worn edges: the front and both ends curve into the top.
const steps = (kit, S, at, stuff, tint) => {
  for (const [u, t, D, z] of S) {
    const ring = e => [at(u + e, 0), at(u + e, D - e), at(t - e, D - e), at(t - e, 0)], C = [[0, sunk([at(u, D), at(t, D), at(t, 0), at(u, 0)])], [0, z - .05], [.015, z - .015], [.05, z]].map(([e, h]) => ring(e).map(p => [...p, h]));
    for (let c = 1; c < C.length; c++) for (let k = 0; k < 3; k++) kit.poly(stuff, [C[c - 1][k], C[c - 1][k + 1], C[c][k + 1], C[c][k]], tint); kit.poly(stuff, C.at(-1), tint);
  }
};
// Tapered corbels along a wall under what stands out by D; `clear(t)`: nothing below that they would mask.
const corbels = (kit, at, t0, t1, D, z, plain, tint, clear = () => true, apart = Math.max(.32, D)) => {
  const N = Math.max(1, Math.round((t1 - t0) / apart)), S = [[0, -.36], [D * .4, -.3], [D * .75, -.2], [D - .04, -.1], [D - .04, .005], [0, .005]].map(([o, h]) => [o, h * Math.min(1, D / .4)]), wide = Math.min(.16, D * .5);
  for (let c = 0; c <= N; c++) {
    const t = t0 + (t1 - t0 - wide) * c / N; if (!clear(t + wide / 2)) continue; const side = t => S.map(([o, h]) => [...at(t, o), z + h]), A = side(t), B = side(t + wide);
    kit.poly(plain, A, tint); kit.poly(plain, [...B].reverse(), tint); for (let k = 1; k < 5; k++) kit.poly(plain, [A[k - 1], B[k - 1], B[k], A[k]], tint);
  }
};
// Storey of its own outline over the foot of a house, corbels under what stands out.
function upperStorey(kit, b, top, {wall, coat, tint, plain, dressed, rock, join, fine}) {
  const {z, open} = b.read.upper, P = signed(b.read.upper.pts) < 0 ? [...b.read.upper.pts].reverse() : b.read.upper.pts;
  P.forEach((p, k) => {
    const e = P[(k + 1) % P.length], {l, d, n} = along(p, e), own = open.filter(([x, y]) => segDist(x, y, p, e) < .3).map(([x, y, up, w, h]) => ({t: (x - p[0]) * d[0] + (y - p[1]) * d[1], z: z + up, w, h, kind: 'window', col: join, stoneCol: rock, frame: .15})), at = (t, o) => [p[0] + d[0] * t + n[0] * o, p[1] + d[1] * t + n[1] * o];
    if (fine) facade(kit, kit, p, e, [z, z], top, own, {wall, col: coat, stone: dressed, stoneCol: rock, deep: .24, proud: .035, plain: true}); else { kit.poly(wall, [[...p, z], [...e, z], [...e, top], [...p, top]], coat); for (const o of own) flatOpening(kit, (t, y, u) => [...at(t, u), y], o, dressed, join); }
    const inward = inPoly(...at(l / 2, -.5), b.pts) && !inPoly(...at(l / 2, .05), b.pts); if (fine && inward && l > .8) corbels(kit, (t, o) => at(t, o - .3), l > 1 ? .1 : .3, l - .1, .18, z, plain, tint, t => b.read.open.every(([x, y, , w, , kind]) => kind !== 'door' || Math.hypot(x - at(t, -.3)[0], y - at(t, -.3)[1]) > w / 2 + .3), .55);
    // Dark line of tiles along the eaves, and the cable below.
    if (fine) { kit.prism('trachyte', [at(-.03, .07), at(l + .03, .07), at(l + .03, -.2), at(-.03, -.2)], top, top + .07, rock, {bottom: true}); kit.poly('metal', [[...at(0, .03), z + .14], [...at(l, .03), z + .14], [...at(l, .03), z + .175], [...at(0, .03), z + .175]], IRON); }
  });
  kit.flat('concrete', P, top + .02, pick(ROOF.w, .3)); kit.flat(plain, P, z, tint, true);
}
// Limewash brushed from the foot of the wall onto the paving.
function skirt(kit, at, l, tint, s, k, turn = [0, 0], doors = []) {
  if (town(...at(l / 2, .3)) < .45) return;
  // Stretches between the door steps, each cut in strips; the width is even at the corners, where two walls meet.
  const ends = [0, ...doors.flatMap(([a, b]) => [a, b]).sort((a, b) => a - b), l];
  for (let r = 0; r < ends.length; r += 2) {
    const u = ends[r], v = ends[r + 1], m = Math.ceil((v - u) / 1.1); if (v - u < .15) continue;
    const w = t => t === 0 || t === m ? .17 : .13 + .08 * hash(s, k + 11 * r, 100 + t), rise = t => t === 0 || t === m ? 1 : .8 + .4 * hash(s, k + 11 * r, 120 + t), slide = t => t === 0 && u === 0 ? Math.max(0, -turn[0]) : t === m && v === l ? Math.min(0, turn[1]) : 0, open = (a, e) => !stands(...at((a + e) / 2, .35), Math.max(ground(...at(a, .1)), ground(...at(e, .1))), .1, .5);
    // Hollow curve from the stones up the wall: [part of the width, height].
    const C = [[1, .06], [.55, .1], [.25, .18], [.08, .3], [.02, .46]], put = (row, M) => { for (let c = 1; c < C.length; c++) for (let i = 0; i < M; i++) kit.poly('limewash', [row(c - 1, i), row(c - 1, i + 1), row(c, i + 1), row(c, i)], tint); }, lay = (x, h, f) => [...x, ground(...x) + h * (h > .15 ? f : 1)];
    for (let t = 0; t < m; t++) { const a = u + (v - u) * t / m, e = u + (v - u) * (t + 1) / m; if (open(a, e)) put((c, i) => { const [f, h] = C[c], o = f * w(t + i); return lay(at((i ? e : a) + slide(t + i) * o, o), h, rise(t + i)); }, 1); }
    // Rounded ends: half of an outward corner, or a quarter turn beside a door.
    for (const [t, sign, half] of [[u, -1, u === 0 ? Math.atan(Math.max(0, turn[0])) : Math.PI / 2], [v, 1, v === l ? Math.atan(Math.max(0, turn[1])) : Math.PI / 2]]) if (half > .05 && open(t - sign * .1, t - sign * .3)) put((c, i) => { const q = half * (sign > 0 ? i : 2 - i) / 2, [f, h] = C[c], o = f * .17; return lay(at(t + sign * Math.sin(q) * o, Math.cos(q) * o), h, 1); }, 2);
  }
}
// Depth of a balcony, and its stretch of the wall.
const LEDGE = .95, ledge = (o, l) => [Math.max(.05, o.t - 1.3), Math.min(l - .05, o.t + 1.3)];
function balcony(kit, at, o, l, seed, fine, tint) {
  const [a, e] = ledge(o, l), D = LEDGE, z = o.z - .05, P = (t0, t1, o0, o1) => [at(t0, o1), at(t1, o1), at(t1, o0), at(t0, o0)]; kit.prism('plaster', P(a, e, 0, D), z - .15, z, tint, {bottom: true}); if (!fine) return;
  const rail = hash(seed, 47) < .5 ? IRON : lin(0x2f6fa8); for (const h of [.08, .95]) { kit.prism('metal', P(a, e, D - .06, D - .02), z + h, z + h + .035, rail, {bottom: true}); kit.prism('metal', P(a, a + .035, 0, D - .06), z + h, z + h + .035, rail, {bottom: true}); kit.prism('metal', P(e - .035, e, 0, D - .06), z + h, z + h + .035, rail, {bottom: true}); }
  for (let t = a + .02; t < e; t += .13) kit.prism('metal', P(t, t + .018, D - .05, D - .032), z, z + .95, rail, {top: false}); for (const t of [a + .01, e - .03]) for (let u = .1; u < D - .1; u += .13) kit.prism('metal', P(t, t + .018, u, u + .018), z, z + .95, rail, {top: false});
}
// Passage under a house: a round arch on each open face, beams under the floor.
function vault(kit, b, E, at, hidden, tint, rock, fine, plain, dressed) {
  kit.flat('wood', [...b.pts], b.base, [.8, .8, .8], true);
  E.forEach(({l}, k) => {
    const q = at(k, l / 2, .4), g = ground(...at(k, l / 2)); if (hidden[k] || stands(...q, g + .3, .1, 1) || l < 1.6) return;
    const r = l / 2 - .12, spring = Math.max(g + 1.2, b.base - .06 - Math.min(r, 1.25)), rise = b.base - .06 - spring, M = 10, arc = Array.from({length: M + 1}, (_, i) => [l / 2 - r * Math.cos(i * Math.PI / M), spring + rise * Math.sin(i * Math.PI / M)]);
    for (const [u, side] of [[0, 1], [-.4, -1]]) for (let i = 0; i < M; i++) { const Q = [[...at(k, arc[i][0], u), arc[i][1]], [...at(k, arc[i + 1][0], u), arc[i + 1][1]], [...at(k, arc[i + 1][0], u), b.base + .02], [...at(k, arc[i][0], u), b.base + .02]]; kit.poly(plain, side > 0 ? Q : Q.reverse(), tint); }
    for (let i = 0; i < M; i++) { const [p, q] = [arc[i], arc[i + 1]]; kit.poly(plain, [[...at(k, p[0], -.4), p[1]], [...at(k, q[0], -.4), q[1]], [...at(k, q[0]), q[1]], [...at(k, p[0]), p[1]]], tint); if (fine) { const o = f => [l / 2 + (p[0] - l / 2) * f, spring + (p[1] - spring) * f], w = f => [l / 2 + (q[0] - l / 2) * f, spring + (q[1] - spring) * f], [A, B] = [o(1), w(1)], C = [q[0] + (q[0] - l / 2) / r * .12, q[1] + Math.sin((i + 1) * Math.PI / M) * .22], F = [p[0] + (p[0] - l / 2) / r * .12, p[1] + Math.sin(i * Math.PI / M) * .22]; kit.poly(dressed, [[...at(k, ...[A[0]], .025), A[1]], [...at(k, B[0], .025), B[1]], [...at(k, C[0], .025), C[1]], [...at(k, F[0], .025), F[1]]], rock); } }
    // Jambs beside the arch, down to the paving.
    for (const [t0, t1] of [[0, .12], [l - .12, l]]) kit.prism(plain, [at(k, t0), at(k, t1), at(k, t1, -.4), at(k, t0, -.4)], g - .8, spring, tint);
  });
  if (fine) { const u = lengthwise(b.pts), w = [-u[1], u[0]], [a, z] = span(b.pts, u), [c, e] = span(b.pts, w); for (let t = a + .3; t < z; t += .55) { const m = [u[0] * t + w[0] * (c + e) / 2, u[1] * t + w[1] * (c + e) / 2]; if (inPoly(...m, b.pts)) kit.box('wood', ...m, b.base - .14, .13, (e - c) * .96, .14, Math.atan2(u[1], u[0]), [.55, .5, .45]); } }
}
// Four slopes of clay tiles up to a ridge along the long side.
function tiled(kit, pts, z, clay) {
  const O = grow(pts, .18), P = Math.hypot(O[1][0] - O[0][0], O[1][1] - O[0][1]) > Math.hypot(O[2][0] - O[1][0], O[2][1] - O[1][1]) ? O : [...O.slice(1), O[0]], mid = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], A = mid(P[0], P[3]), Z = mid(P[1], P[2]), w = Math.hypot(P[3][0] - P[0][0], P[3][1] - P[0][1]) / 2, t = Math.min(.48, w / Math.hypot(Z[0] - A[0], Z[1] - A[1])), mix = (u, v, k) => [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k], R0 = mix(A, Z, t), R1 = mix(Z, A, t), zr = z + w * .4;
  kit.poly('roof_tile', [[...P[0], z], [...P[1], z], [...R1, zr], [...R0, zr]], clay); kit.poly('roof_tile', [[...P[1], z], [...P[2], z], [...R1, zr]], clay); kit.poly('roof_tile', [[...P[2], z], [...P[3], z], [...R0, zr], [...R1, zr]], clay); kit.poly('roof_tile', [[...P[3], z], [...P[0], z], [...R0, zr]], clay); kit.flat('plaster', P, z - .02, [.9, .88, .85], true);
}
// On the terrace, square to the longest wall: a chimney, a pergola of reeds, a stair head, a water tank with its panel.
const CLOTH = [[.7, .7, .68], [.72, .7, .62], [.16, .3, .5], [.55, .16, .13], [.6, .5, .3], [.35, .5, .52]];
const roofSpots = b => {
  const u = lengthwise(b.pts), a = Math.atan2(u[1], u[0]), spot = (k, i, j) => { const v = k < 0 ? [b.x, b.y] : b.pts[k % b.pts.length], x = b.x + (v[0] - b.x) * .5, y = b.y + (v[1] - b.y) * .5; return rect(x, y, i * 2, j * 2, a).every(q => inPoly(...q, b.pts)) ? [x, y] : null; }, on = (x, y, i, j) => [x + u[0] * i - u[1] * j, y + u[1] * i + u[0] * j];
  return {a, spot, on, size: area(b.pts)};
};
function stairHead(kit, b, s, roof, tint, plain, chora, fine) {
  const {a, spot, on, size} = roofSpots(b);
  let c; const head = !b.under && size > 30 && hash(s, 63) < (chora ? .16 : .45) && (c = spot(0, 1.3, 1.5));
  if (head) { kit.prism(plain, rect(...c, 2.2, 2.6, a), roof, roof + 2.3, tint); if (fine) kit.prism('wood_paint', rect(...on(...c, 0, -1.31), .8, .06, a), roof + .02, roof + 1.95, [.2, .22, .25]); }
}
function roofLife(kit, b, s, roof, PAR, tint, plain, style, fine) {
  const {a, spot, on, size} = roofSpots(b), chora = style === 'chora'; let c;
  if (hash(s, 64) < (b.under ? chora ? .3 : .5 : chora ? .05 : .22) && (c = spot(2, 1.4, 1.2))) {
    const W = Math.min(3.4, Math.sqrt(size) * .6), D = 2.4; for (const i of [-1, 1]) for (const j of [-1, 1]) kit.box('wood', ...on(...c, i * W / 2, j * D / 2), roof, .11, .11, 2.25, a); if (fine) { for (const j of [-1, 1]) kit.box('wood', ...on(...c, 0, j * D / 2), roof + 2.25, W + .3, .11, .12, a); for (let i = -W / 2; i <= W / 2; i += .2) kit.box('wood', ...on(...c, i, 0), roof + 2.37, .1, D + .5, .04, a, [1.5, 1.35, 1.1]); } else kit.box('wood', ...c, roof + 2.3, W + .2, D + .4, .1, a, [1.2, 1.1, .9]);
  }
  // Solar heater facing south: its panel leans against the lying drum.
  if (hash(s, 65) < (chora ? .05 : .5) && !b.under && (c = spot(1, .9, .9))) { const p = (i, j) => [c[0] + i, c[1] + j], Q = [[-.9, -.8, .15], [.9, -.8, .15], [.9, .4, 1.05], [-.9, .4, 1.05]].map(([i, j, z]) => [...p(i, j), roof + z]); kit.box('metal', ...p(0, .5), roof + 1.05, 1.3, .5, .5, 0, [1.4, 1.4, 1.4]); kit.poly('glass', Q); kit.poly('metal', [...Q].reverse(), [.7, .7, .7]); for (const i of [-.6, .6]) kit.box('metal', ...p(i, .6), roof, .05, .05, 1.05, 0, [.7, .7, .7]); }
  // Water tank on its feet.
  if (!chora && hash(s, 67) < .32 && (c = spot(3, .6, .6))) { const col = hash(s, 68) < .4 ? toned('plaster', [.05, .05, .055]) : toned('plaster', [.62, .63, .62]); kit.box('metal', ...c, roof, 1, 1, .4, a, [.6, .6, .6]); if (fine) kit.drum('plaster', ...c, roof + .4, .52, .52, 1.15, col, 16); else kit.box('plaster', ...c, roof + .4, .95, .95, 1.15, a, col); }
  else if (hash(s, 66) < .34 && (c = spot(3, .3, .3))) { kit.prism(plain, rect(...c, .5, .5, a), roof, roof + PAR + .75, tint); kit.prism(plain, rect(...c, .66, .66, a), roof + PAR + .75, roof + PAR + .84, tint); if (fine) kit.prism(plain, rect(...c, .3, .3, a), roof + PAR + .84, roof + PAR + 1.1, tint); }
  // Washing line across the middle.
  if (!chora && hash(s, 69) < .3 && (c = spot(-1, 1.7, .35))) {
    for (const i of [-1.6, 1.6]) kit.box('metal', ...on(...c, i, 0), roof, .05, .05, 1.8, a, [.8, .8, .8]); if (fine) kit.box('metal', ...c, roof + 1.74, 3.2, .015, .015, a, [.8, .8, .8]);
    for (let i = -1.4, k = 0; i < 1.2; k++) { const w = .4 + .5 * hash(s, k, 86), h = .5 + .6 * hash(s, k, 87), Q = [[i, h], [i + w, h], [i + w, 0], [i, 0]].map(([t, d]) => [...on(...c, t, .03 * (k % 2)), roof + 1.74 - d]), col = toned('plaster', pick(CLOTH, hash(s, k, 88))); if (i + w < 1.55) { kit.poly('plaster', Q, col); kit.poly('plaster', [...Q].reverse(), col); } i += w + .08; }
  }
}
// Chapel: vaulted nave, dome on its drum, apse to the east, bell gable over the west door.
// Ten points round a spot.
const ring10 = ([x, y], r) => Array.from({length: 10}, (_, i) => [x + r * Math.cos(i * Math.PI / 5), y + r * Math.sin(i * Math.PI / 5)]);
// Apse at the east end, down to the ground there, where neighbours and lanes leave it room: {at, ra, foot}.
function apseOf(b) {
  const u = lengthwise(b.pts), e = u[0] >= 0 ? u : neg(u), [a, z] = span(b.pts, e), [p, q] = span(b.pts, [-e[1], e[0]]), W = Math.min(z - a, area(b.pts) / (z - a)), ra = Math.min(1.7, W * .24), mid = (p + q) / 2, on = i => [e[0] * i - e[1] * mid, e[1] * i + e[0] * mid], tip = on(z + ra + .3), at = on(z - .15);
  if (stands(...tip, ground(...tip) + .5, .2, 1) || ring10(at, ra).some(t => onRoad(...t, .1))) return null;
  return {at, ra, foot: Math.min(ground(...at), ground(...on(z + ra)), ground(at[0] - e[1] * ra, at[1] + e[0] * ra), ground(at[0] + e[1] * ra, at[1] - e[0] * ra)) - .6};
}
// Churches whose dome is tiled on photographs: a point inside each.
const TILED = [[-1255, -1653], [-1216, -1689]];
function church(kit, b, roof, fine) {
  // Centred on the extent of the footprint, whose points may crowd at one end.
  const u = lengthwise(b.pts), c = [u, [-u[1], u[0]]].map(d => span(b.pts, d).reduce((s, t) => s + t / 2, 0)); b = {...b, x: u[0] * c[0] - u[1] * c[1], y: u[1] * c[0] + u[0] * c[1]}; const a = Math.atan2(u[1], u[0]) + (Math.abs(u[0]) < .5 ? Math.PI / 2 * 0 : 0), size = area(b.pts), L = Math.hypot(...[0, 1].map(i => (span(b.pts, u)[1] - span(b.pts, u)[0]) * u[i])), W = Math.min(L, size / L), r = Math.min(3.1, .36 * W), ea = u[0] >= 0 ? 1 : -1, on = (i, j) => [b.x + u[0] * i * ea - u[1] * j, b.y + u[1] * i * ea + u[0] * j], WHITE = LIME[0], clad = hash(b.id, 27) < .5 || TILED.some(p => inPoly(...p, b.pts)), n = fine ? 28 : 16, PI = Math.PI;
  // Barrel over the nave, its corners within the walls.
  let fit = 1; while (fit > .5 && [-1, 1].some(i => [-1, 1].some(j => !inPoly(...on(i * L * .46 * fit, j * W * .4 * fit), b.pts)))) fit -= .04;
  const R = W * .4 * fit, len = L * .92 * fit, S = fine ? 12 : 7, arc = i => [R * Math.cos(i * PI / S), .75 * R * Math.sin(i * PI / S)]; for (let i = 0; i < S; i++) { const [p, z] = arc(i), [q, y] = arc(i + 1); const Q = [[...on(-len / 2, p), roof + z], [...on(len / 2, p), roof + z], [...on(len / 2, q), roof + y], [...on(-len / 2, q), roof + y]]; kit.poly('limewash', ea > 0 ? Q.reverse() : Q, WHITE); for (const e of [-1, 1]) { const T = [[...on(e * len / 2, 0), roof], [...on(e * len / 2, p), roof + z], [...on(e * len / 2, q), roof + y]]; kit.poly('limewash', e * ea > 0 ? T : T.reverse(), WHITE); } }
  const h = r * .95, z = roof + .55 * R; kit.drum('limewash', ...on(0, 0), z, r, r, h, WHITE, n); kit.drum('limewash', ...on(0, 0), z + h - .02, r * 1.07, r * 1.07, .16, WHITE, n, false);
  if (clad) kit.dome('roof_tile', ...on(0, 0), z + h + .12, r * 1.1, CLAY[0], .62, n); else kit.dome('limewash', ...on(0, 0), z + h + .12, r, WHITE, .85, n);
  detail(kit, () => { for (let k = 0; k < 8; k++) { const t = k * PI / 4 + a, x = on(0, 0), P = f => [x[0] + (r + f) * Math.cos(t), x[1] + (r + f) * Math.sin(t)]; kit.box('glass', ...P(-.02), z + h * .22, .1, .34, h * .5, t); if (fine) kit.box('plaster', ...P(0), z + h * .16, .08, .5, h * .06, t); } });
  const top = z + h + .12 + r * (clad ? .68 : .85), iron = clad ? [1.4, 1.4, 1.4] : IRON; for (const [w, d, zz, hh] of [[.1, .1, 0, .95], [.1, .5, .55, .1]]) kit.box(clad ? 'plaster' : 'metal', ...on(0, 0), top - .06 + zz, w, d, hh, a, iron);
  // Apse and bell gable.
  const x1 = span(b.pts, u)[1] - (b.x * u[0] + b.y * u[1]), x0 = span(b.pts, u)[0] - (b.x * u[0] + b.y * u[1]), east = ea > 0 ? x1 : -x0, west = ea > 0 ? x0 : -x1, g = ground(b.x, b.y), apse = b.apse; if (apse) { const {at, ra, foot} = apse; kit.drum('limewash', ...at, foot, ra, ra, roof - foot - .7, WHITE, fine ? 18 : 10); kit.dome('limewash', ...at, roof - .7, ra, WHITE, .6, fine ? 18 : 10); }
  const B = west + .3, wide = Math.min(2, W * .4), t = a; for (const j of [-1, 1]) kit.box('limewash', ...on(B, j * wide / 2), roof, .42, .36, 1.75, t, WHITE); kit.box('limewash', ...on(B, 0), roof + 1.75, .42, wide + .36, .34, t, WHITE); kit.box('limewash', ...on(B, 0), roof + 2.09, .42, wide * .55, .3, t, WHITE); kit.drum('metal', ...on(B, 0), roof + 1.15, .3, .12, .42, [.45, .33, .16], 12); kit.box('metal', ...on(B, 0), roof + 2.39, .05, .05, .6, t, IRON); kit.box('metal', ...on(B, 0), roof + 2.68, .05, .34, .05, t, IRON);
  // The door on the west front.
  const D = on(west - .02, 0), gz = Math.max(ground(...on(west - .4, 0)), g - 1) + .05; for (const [w, hh, d, name, col] of [[1.5, 2.35, .1, ...FRAME[0]], [1.02, 2.08, .16, 'wood_paint', lin(0x7a3b22)]]) kit.box(name, ...D, gz, d, w, hh, t, col);
}

// Court wall with a soft crest, or its gate.
function drawCourt(kit, c, fine) {
  const {l, d, n} = along(c.a, c.b), T = THICK, low = Math.min(...[0, 1, 2, 3].map(k => ground(...c.P[k])), ground(c.x, c.y)) - .8, bare = hash(c.id >> 4, 96) < .03, tint = bare ? pick(BARE, hash(c.id >> 4, 95)) : pick(LIME.slice(0, 4), hash(c.id >> 4, 95)), wall = bare ? 'rubble' : hash(c.id >> 4, 94) < .12 ? 'plaster_old' : 'limewash', at = (t, o) => { const f = t / l, k = -o / T, i = o > 0 || c.gate ? [n[0] * o, n[1] * o] : [0, 1].map(e => k * ((c.P[3][e] - c.a[e]) * (1 - f) + (c.P[2][e] - c.b[e]) * f)); return [c.a[0] + d[0] * t + i[0], c.a[1] + d[1] * t + i[1]]; }, za = c.za + c.h, zb = c.zb + c.h;
  if (c.gate) { const z = Math.max(c.za, c.zb), top = z + 2.72, [dressed, rock] = pick(FRAME, hash(c.id, 97)), o = {t: l / 2, z: z + .1, w: .98, h: 2.02, kind: 'door', frame: .17, col: pick(JOIN.chora, hash(c.id, 98)), cornice: true, arch: hash(c.id, 99) < .3}; if (fine) { facade(kit, kit, c.a, c.b, low, top, [o], {wall, col: tint, stone: dressed, stoneCol: rock, plain: true}); kit.prism(dressed, [at(l / 2 - .8, .36), at(l / 2 + .8, .36), at(l / 2 + .8, 0), at(l / 2 - .8, 0)], Math.min(c.za, c.zb) - .4, z + .08, rock); } else { kit.poly(wall, [[...c.a, low], [...c.b, low], [...c.b, top], [...c.a, top]], tint); flatOpening(kit, (t, z, u) => [...at(t, u), z], {...o, stoneCol: rock}, dressed, o.col); } kit.poly(wall, [[...c.P[2], low], [...c.P[3], low], [...c.P[3], top], [...c.P[2], top]], tint); for (const t of [0, l]) { const Q = [[...at(t, 0), low], [...at(t, -T), low], [...at(t, -T), top], [...at(t, 0), top]]; kit.poly(wall, t ? Q : Q.reverse(), tint); } kit.flat(wall, c.P, top, tint); return; }
  // Section of the wall: foot, shoulders, crest.
  const S = [[0, null], [0, -.12], [-.07, -.02], [-T / 2, .03], [-T + .07, -.02], [-T, -.12], [-T, null]], z = (h, u) => h === null ? low : u + h; for (let k = 1; k < S.length; k++) { if (!fine && k > 1 && k < 6 && k !== 3) continue; const [[o0, h0], [o1, h1]] = fine || k !== 3 ? [S[k - 1], S[k]] : [S[1], S[5]]; kit.poly(wall, [[...at(0, o0), z(h0, za)], [...at(l, o0), z(h0, zb)], [...at(l, o1), z(h1, zb)], [...at(0, o1), z(h1, za)]], tint); }
  for (const [t, u] of [[0, za], [l, zb]]) { const Q = [[...at(t, 0), low], [...at(t, -T), low], [...at(t, -T), u - .12], [...at(t, 0), u - .12]]; kit.poly(wall, t ? Q : Q.reverse(), tint); } if (fine) skirt(kit, at, l, tint, c.id, 7);
}
// Flight of worn steps between limed edges, and its landing.
function drawStair(kit, S, fine) {
  const tint = LIME[0]; for (const {P, z} of S.steps) { kit.prism('plaster_old', P, sunk(P), z - .02, tint); if (fine) kit.flat('concrete', grow(P, -.03), z - .01, [.95, .9, .82]); } kit.prism('plaster_old', S.landing, sunk(S.landing), S.top + .02, tint);
}
const lamp = (kit, [x, y, z, a]) => { const c = Math.cos(a), s = Math.sin(a), at = (o, w = 0) => [x + c * o - s * w, y + s * o + c * w], bar = (o, w, d, h, u) => kit.box('metal', ...at(o), z + u, w, d, h, a, IRON); bar(.02, .04, .1, .34, .05); bar(.22, .42, .025, .025, .3); bar(.4, .02, .02, .1, .2); kit.drum('metal', ...at(.4), z + .1, .17, .03, .13, IRON, 4, false); for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) kit.box('metal', ...at(.4 + i * .085, j * .085), z - .16, .014, .014, .27, a, IRON); kit.box('metal', ...at(.4), z - .19, .2, .2, .03, a, IRON); kit.box('lit', ...at(.4), z - .15, .09, .09, .2, a); };
const potted = (kit, [x, y, k]) => { const z = ground(x, y) + .1, s = .8 + .5 * k; kit.drum('terracotta', x, y, z, .17 * s, .25 * s, .44 * s, [1.1, 1, .95], 16); kit.drum('terracotta', x, y, z + .4 * s, .28 * s, .28 * s, .07 * s, [1.1, 1, .95], 16, false); };

// Matters that throw shadows; reveals, doors and panes close the openings to the sun.
const CAST = new Set(['plaster', 'plaster_old', 'limewash', 'rubble', 'wood', 'roof_tile', 'terracotta', 'fieldstone', 'glass', 'lit', 'wood_paint', 'ashlar', 'trachyte']);

// --- Cells ------------------------------------------------------------------------
const nearCells = new Map(), farCells = [], key = (x, y) => Math.floor(x / CELL) + '_' + Math.floor(y / CELL);
const cellOf = (x, y) => { const k = key(x, y); let c = nearCells.get(k); if (!c) nearCells.set(k, c = {x: (Math.floor(x / CELL) + .5) * CELL, y: (Math.floor(y / CELL) + .5) * CELL, blocks: [], courts: [], stairs: [], lanterns: [], pots: [], flowers: [], group: null}); return c; };
let sorted = false;
function sortCells() { if (sorted) return; sorted = true; world.houses.forEach((b, s) => { if (!b.skip) cellOf(b.x, b.y).blocks.push([b, s]); }); for (const c of courts) cellOf(c.x, c.y).courts.push(c); for (const s of stairs) cellOf(s.x, s.y).stairs.push(s); }
// Everything of a cell in a kit, a piece at a time.
function* drawing(kit, c, fine) {
  for (const [b, s] of c.blocks) { drawBlock(kit, b, s, fine, fine ? null : c); yield; } for (const w of c.courts) { drawCourt(kit, w, fine); yield; } for (const S of c.stairs) { drawStair(kit, S, fine); yield; }
  if (!fine) for (const w of c.courts) if (!w.gate && hash(w.id, 89) < .05) { const {n} = along(w.a, w.b); c.flowers.push([w.x + .22 * n[0], w.y + .22 * n[1], (w.za + w.zb) / 2 + w.h + .1, .75 + .35 * hash(w.id, 85), hash(w.id, 84)]); }
  if (fine) { for (const l of c.lanterns) lamp(kit, l); for (const p of c.pots) potted(kit, p); }
}
function drawCell(kit, c, fine) { for (const _ of drawing(kit, c, fine)); }
// Holds every house drawn.
export const houses = new THREE.Group();
let jobs;
/* The far squares still to draw, as jobs {x, y, reach, first, work}: centre and half side in metres; `first` where a roof is in sight over the bare ground from `eye` = [x, y, yaw], ahead of that heading when one is given; `soon` where Chora, the skyline of the island, is in sight on any side.
   work(late) yields after each small piece and shows its square whole at the end; `late` lets it come in softly. */
export function farJobs(eye) {
  if (!jobs) {
    sortCells(); const squares = new Map();
    for (const c of nearCells.values()) { const x = (Math.floor(c.x / FAR) + .5) * FAR, y = (Math.floor(c.y / FAR) + .5) * FAR, k = x + '_' + y; if (!squares.has(k)) squares.set(k, {x, y, reach: FAR / 2, first: false, cells: []}); squares.get(k).cells.push(c); }
    jobs = new Set(squares.values()); for (const q of jobs) { q.cells.sort((a, b) => a.x - b.x || a.y - b.y); q.work = late => square(q, late); }
  }
  if (eye) { const z = ground(...eye) + 4; for (const q of jobs) q.first = q.cells.some(c => c.blocks.some(([b]) => ahead(eye, b) && inSight(eye, z, b))); for (const q of jobs) q.soon = q.cells.some(c => c.blocks.some(([b]) => old(b) && inSight(eye, z, b))); }
  return [...jobs];
}
// Is this house before the camera of a walker heading `yaw`? 75 degrees each side cover the widest screen.
const ahead = ([x, y, yaw], b) => !Number.isFinite(yaw) || (b.y - y) * Math.cos(yaw) - (b.x - x) * Math.sin(yaw) > Math.cos(75 * Math.PI / 180) * Math.hypot(b.x - x, b.y - y);
// Does the top of a house rise over the ground between it and an eye at height z?
function inSight([x, y], z, b) { const l = Math.hypot(b.x - x, b.y - y), top = b.roof + .5; for (let s = 15; s < l - 15; s += 15) if (ground(x + (b.x - x) * s / l, y + (b.y - y) * s / l) > z + (top - z) * s / l) return false; return true; }
function* square(q, late) {
  const kit = new FarKit(), ranges = [], flowers = [], own = []; if (!jobs.has(q)) return;
  for (const c of q.cells) { const night = kit.sheet('lit').i, from = [kit.all.i.length, night.length]; c.flowers = []; c.pots = []; c.lanterns = []; loose = own; for (const _ of drawing(kit, c, false)) { yield; loose = own; } ranges.push([from, [kit.all.i.length, night.length]]); flowers.push(...c.flowers, ...c.pots.map(([a, b, k]) => [a, b, ground(a, b) + .85 * (.8 + .5 * k), .33 + .2 * k, .6 + k * .4])); }
  const levels = {plaster: [], lit: []}; for (const name of ['plaster', 'lit']) for (const n of [0, 1]) { const at = [], index = []; for (const [a, z] of ranges) { const from = index.length; for (const i of name === 'lit' ? kit.sheet(name).i.slice(a[1], z[1]) : kit.level(n, a[0], z[0])) index.push(i); at.push([from, index.length]); yield; } levels[name].push({index: new Uint32Array(index), at}); yield; }
  const g = new THREE.Group(); g.userData.houses = 'far'; kit.meshes(g); for (const m of g.children) m.geometry.index.setUsage(THREE.DynamicDrawUsage); yield;
  const f = {x: q.x, y: q.y, level: 0, cells: q.cells, parts: g.children.map(m => ({m, levels: levels[m.name]}))}; mask(f); farCells.push(f); for (const c of q.cells) c.far = f;
  for (const m of g.children) { if (m.name === 'plaster') telling(m.material); fading(m.material); if (late) arrive(m); } panes(f); houses.add(g); buildFlowers(flowers); hung.push(...own); loose = []; jobs.delete(q); if (!jobs.size) for (const s of hung.splice(0)) addSolid(s.pts, s.z, s.base);
}
// All far squares of a chunk at once.
export function buildHouses(c) { const X = c.cx * world.chunk, Y = c.cy * world.chunk; c.flowers = []; for (const q of farJobs()) if (q.x > X && q.x < X + world.chunk && q.y > Y && q.y < Y + world.chunk) for (const _ of q.work()); return houses; }
// Fills a far mesh with its level of detail, less the cells drawn in full.
function mask(f) { for (const {m, levels} of f.parts) { const I = m.geometry.index, {index, at} = levels[f.level]; let n = 0; f.cells.forEach((c, i) => { if (c.group) return; const [a, z] = at[i]; I.array.set(index.subarray(a, z), n); n += z - a; }); I.needsUpdate = true; m.geometry.setDrawRange(0, n); } }
// Metres beyond which a far mesh shows its lighter level, and under which it comes back.
export const LIGHT = [520, 460];
function setLevels(x, y) { for (const f of farCells) { const d = Math.hypot(Math.max(0, Math.abs(x - f.x) - FAR / 2), Math.max(0, Math.abs(y - f.y) - FAR / 2)), n = d > LIGHT[0] ? 1 : d < LIGHT[1] ? 0 : f.level; if (n !== f.level) { f.level = n; mask(f); panes(f); } } }
// Panes of the light level are under a pixel: by day their draw is spared, at night they shine from afar.
let dusk = false;
function panes(f) { for (const {m} of f.parts) if (m.name === 'lit') m.visible = dusk || f.level === 0; }
const gap = (c, x, y) => Math.hypot(Math.max(0, Math.abs(x - c.x) - CELL / 2), Math.max(0, Math.abs(y - c.y) - CELL / 2));
// Builds the nearest missing cell around a spot, gives back those left behind; true when something changed.
export function streamHouses(x, y, all = false) {
  setLevels(x, y); let best = null, d = SHOW, done = false;
  for (const c of nearCells.values()) { const g = gap(c, x, y); if (c.group && (g > DROP || c.early && deck(...c.early) !== null)) { c.group.traverse(m => m.geometry?.dispose()); houses.remove(c.group); c.group = null; mask(c.far); done = true; } else if (!c.group && c.far && g < d) { d = g; best = c; } }
  if (best) { const kit = new Kit(); early = null; drawCell(kit, best, true); best.early = early; best.group = kit.meshes(new THREE.Group()); for (const m of best.group.children) m.castShadow = CAST.has(m.name); houses.add(best.group); mask(best.far); if (all) streamHouses(x, y, true); return true; }
  return done;
}
let tick = 0;
// Per frame: lamps behind the panes at night, and the houses near the eye.
export function nightWindows() {
  const on = ramp(.25, .8, light.night); lit.emissiveIntensity = 1.6 * on; if (dusk !== on > 0) { dusk = on > 0; farCells.forEach(panes); } for (const m of lamps) m.emissiveIntensity = 1.4 * on; glow.emissiveIntensity = 3 * ramp(.1, .6, light.night);
  if (++tick % 3 === 0) streamHouses(eye.value.x, -eye.value.z);
}
// Distance of each climbing plant to the nearest opening of its wall.
export const climberGaps = () => climbers;
export const courtWalls = () => courts, outsideStairs = () => stairs;
export const houseStats = () => { const on = [...nearCells.values()].filter(c => c.group); return {near: on.length, triangles: on.reduce((s, c) => s + c.group.children.reduce((t, m) => t + m.geometry.index.count / 3, 0), 0), far: farCells.reduce((s, f) => s + f.cells.filter(c => !c.group).length, 0), levels: [0, 1].map(n => farCells.reduce((s, f) => s + f.parts[0].levels[n].index.length / 3, 0)), drawn: farCells.reduce((s, f) => s + f.parts[0].m.geometry.drawRange.count / 3, 0), panes: farCells.reduce((s, f) => s + (f.parts[1]?.m.geometry.drawRange.count ?? 0), 0), courts: courts.length, stairs: stairs.length, blocks: [...nearCells.values()].reduce((s, c) => s + c.blocks.length, 0)}; };
