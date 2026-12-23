// Hulls and superstructures drawn from their lines, and the boats made of them. Bow towards +x, waterline at y = 0, metres.
import * as THREE from 'three';
import {B3, CY} from './parts.js';
import {ball, block, cast, loft, pipe, turned} from './solids.js';

// Whether the model under construction is the one seen from near by.
let fine = true, crude = false;
const only = parts => fine ? parts : [], HALF = Math.PI / 2, lerp = (a, b, t) => a + (b - a) * t;
const WOOD = 0x7d5a3a, TEAK = 0xb08d62, STEEL = 0xc9ced2, ROPE = 0xc8b48a, WHITE = 0xf3f1ea, GLASS = 0x10181d, DARK = 0x1c1e20, ORANGE = 0xd9601e, FOUL = 0x7c2f22;
// Surface of n by m cells from its points.
export function sheet(n, m, at) {
  if (crude) { n = Math.min(n, 6); m = Math.min(m, 2); }
  const P = [], I = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) P.push(...at(i / n, j / m)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const line = (pts, r, color, finish = 'steel', n = 6) => crude && r < .05 ? null : [pipe(pts, r, fine ? n : 3, fine ? Math.max(1, (pts.length - 1) * (pts.length > 2 ? 5 : 1)) : pts.length - 1), color, finish];
const wire = (a, b, r = .008) => line([a, b], fine ? r : r * 1.6, 0x6f7478, 'steel', 4);

/* Lines of a hull. L length, B beam, draft; mid, bow, aft: height of the sheer amidships and at the ends; rake, tail: overhang of stem and stern;
   transom: width kept at the stern (0 pointed); full: exponent of the midship section, small for a round belly; c: place of the greatest beam. */
export function lines({L, B, draft = .5, mid, bow, aft, rake = .5, tail = .3, transom = 0, full = .42, c = .48, flare = 0}) {
  const away = u => u < c ? (c - u) / c : (u - c) / (1 - c), half = u => { const t = away(u); return B / 2 * (u < c && transom ? 1 - (1 - transom) * t ** 2.2 : Math.max(0, 1 - t ** 2.25)); }, sheer = u => mid + ((u < c ? aft : bow) - mid) * away(u) ** 2.1, keel = u => { const t = away(u); return -draft * (1 - (u < c ? transom ? .75 : .85 : .95) * t ** (u < c && transom ? 1.8 : 4)); };
  const point = (u, f, out = 0) => { const t = away(u), k = u < c && transom ? full : lerp(full, 1.15 + flare, t ** 1.6), z = half(u) * Math.max(0, f) ** k; return [(u - .5) * L - (u < c ? -tail : rake) * (1 - f) * t ** 3, lerp(keel(u), sheer(u), f), Math.max(0, z + out)]; };
  return {L, half, sheer, keel, point, transom, at: (u, y) => Math.max(0, Math.min(1, (y - keel(u)) / (sheer(u) - keel(u))))};
}
const station = i => { const k = .5 - .5 * Math.cos(Math.PI * i); return lerp(i, k, .55); };
// Skin of both sides between two heights given by station.
function skin(H, y0, y1, rows, color, finish, out = 0) { const n = fine ? 34 : 12, m = fine ? rows : Math.min(rows, 2), side = s => sheet(n, m, (i, j) => { const u = station(s > 0 ? i : 1 - i), [x, y, z] = H.point(u, H.at(u, lerp(y0(u), y1(u), j)), out); return [x, y, s * z]; }); return [[side(1), color, finish], [side(-1), color, finish]]; }
// Moulding of width w and height h along both sides, d below the sheer.
function rail(H, d, w, h, color, finish, out = .01) { if (crude) return []; const n = fine ? 34 : 12, m = fine ? 8 : 4, side = s => sheet(n, m, (i, j) => { const u = station(i), f = H.at(u, H.sheer(u) - d), [x, y, z] = H.point(u, f, out), a = s * (j * 2 * Math.PI + Math.PI / 4), p = Math.cos(a), q = Math.sin(a), r = Math.max(Math.abs(p), Math.abs(q)) ** .8; return [x, y + h / 2 * q / r, s * (z + w / 2 * p / r)]; }); return [[side(1), color, finish], [side(-1), color, finish]]; }
// Deck or floor at height y(u), from station a to b.
const deck = (H, y, color, finish = 'deck', a = .015, b = .985, inset = .05, camber = .03) => [sheet(fine ? 26 : 8, fine ? 8 : 2, (i, j) => { const u = lerp(a, b, i), h = y(u), [x, , z] = H.point(u, H.at(u, h)), k = 1 - 2 * j; return [x, h + camber * (1 - k * k), k * Math.max(0, z - inset)]; }), color, finish];
const stern = (H, y0, y1, color, finish) => [sheet(fine ? 8 : 2, fine ? 8 : 2, (i, j) => { const [x, y, z] = H.point(0, H.at(0, lerp(y0, y1, i))), k = 1 - 2 * j; return [x - .04 * (1 - k * k), y, k * z]; }), color, finish];
// Painted hull: antifouling, topsides, sheer strake, rubbing band, cap rail, inner side down to the floor.
function body(H, {paint, band = WHITE, strake = paint, foul = FOUL, inside = WHITE, cap = WOOD, floor, boot = .06, high = .16, finish = 'hull'}) {
  const s = H.sheer, water = () => boot, foot = u => Math.max(boot, s(u) - high);
  return [...skin(H, H.keel, water, 5, foul, 'matte'), ...skin(H, water, foot, 6, paint, finish === 'hull' ? 'strakes' : finish), ...skin(H, foot, s, 2, strake, finish), ...skin(H, floor, s, 3, inside, finish, -.05), ...rail(H, high, .05, .045, band, finish), ...rail(H, -.012, .1, .04, cap, cap === WOOD ? 'wood' : finish, -.025), ...(H.transom ? [stern(H, H.keel(0), boot, foul, 'matte'), stern(H, boot, s(0), paint, finish)] : [])];
}
/* Deckhouse: plan from x0 to x1, width w, with a rounded front `nose` long, height h on y; its front and back lean by `rake` and `back`, its sides by `lean`.
   panes: [low, high] share of the height, pane width, mullion width. */
function house({x0, x1, w, y, h, nose = .3, r = .12, rake = .2, back = 0, lean = .06, color = WHITE, finish = 'gelcoat', panes, roof = color, eave = 0, blind = 0}) {
  const plan = [[x0, 0], [x0, w / 2 - r]], n = fine ? 5 : crude ? 1 : 2; for (let k = 1; k <= n; k++) { const a = k / n * HALF; plan.push([x0 + r * (1 - Math.cos(a)), w / 2 - r + r * Math.sin(a)]); } for (let k = 0; k <= n * 2; k++) { const a = k / n / 2 * HALF; plan.push([x1 - nose + nose * Math.sin(a), w / 2 * Math.cos(a) ** (nose > w * .4 ? .8 : .28)]); } const S = [0]; plan.forEach((p, i) => { if (i) S.push(S[i - 1] + Math.hypot(p[0] - plan[i - 1][0], p[1] - plan[i - 1][1])); });
  const at = s => { let k = 1; while (k < S.length - 1 && S[k] < s) k++; const t = (s - S[k - 1]) / (S[k] - S[k - 1] || 1); return [lerp(plan[k - 1][0], plan[k][0], t), lerp(plan[k - 1][1], plan[k][1], t)]; }, total = S.at(-1), stops = new Set(S), lit = [];
  if (panes) { const [, , size, gap] = panes, count = crude ? 1 : Math.max(1, Math.round((total - blind) / (size + gap))), step = (total - blind) / count; for (let k = 0; k < count; k++) { const a = blind + k * step + gap / 2, b = blind + (k + 1) * step - gap / 2; stops.add(a); stops.add(b); lit.push([a, b]); } }
  const ss = [...stops].sort((a, b) => a - b), vs = panes ? [0, panes[0], panes[1], 1] : [0, 1], out = [], cell = (a, b, v0, v1, z) => { const p = (s, v) => { const [x, q] = at(s), t = (x - x0) / (x1 - x0); return [x + h * v * (back * (1 - t) - rake * t), y + h * v, z * (q - lean * h * v)]; }; return sheet(1, 1, (i, j) => p(z > 0 ? lerp(a, b, i) : lerp(b, a, i), lerp(v0, v1, j))); };
  for (const z of [1, -1]) for (let i = 0; i < ss.length - 1; i++) { if (ss[i + 1] - ss[i] < 1e-6) continue; for (let v = 0; v < vs.length - 1; v++) { const m = (ss[i] + ss[i + 1]) / 2, pane = v === 1 && lit.some(([a, b]) => m > a && m < b); out.push([cell(ss[i], ss[i + 1], vs[v], vs[v + 1], z), pane ? GLASS : color, pane ? 'glass' : finish]); } }
  const top = e => sheet(Math.max(4, plan.length * 2 - 2), 2, (i, j) => { const k = i * 2 - 1, [x, q] = at(Math.abs(k) * total), t = (x - x0) / (x1 - x0), px = x + h * (back * (1 - t) - rake * t), mid = (x0 + x1) / 2, f = j; return [lerp(mid, px + Math.sign(px - mid) * e, f), y + h + .05 * (1 - f * f) + (e ? .04 : 0), Math.sign(k || 1) * (Math.max(0, q - lean * h) + e) * f]; });
  out.push([top(eave), roof, finish]); if (eave) out.push([top(eave).translate(0, -.05, 0), roof, finish]); return out;
}
const buoy = (x, y, z, rx = 0, ry = 0) => crude ? [] : [[new THREE.TorusGeometry(.27, .065, fine ? 8 : 4, fine ? 22 : 8), ORANGE, 'gelcoat', x, y, z, rx, ry]];
const fender = (x, y, z) => crude ? [] : [[turned([[.02, -.34], [.1, -.27], [.12, -.15], [.12, .15], [.1, .27], [.02, .34]], fine ? 12 : 5).rotateZ(HALF), 0xe9e9e4, 'rubber', x, y, z], ...only([line([[x, y + .3, z], [x, y + .75, z * .985]], .007, ROPE, 'cloth', 4)])];
// Heap of nets with its cork line.
function heap(x, y, z, r, h, color, floats = 0xe0a63a) {
  if (crude) return [];
  const n = fine ? 26 : 9, bump = (a, d) => 1 + .13 * Math.sin(a * 5 + d * 9 + r * 7) + .09 * Math.sin(a * 11 - d * 17 + x) + .05 * Math.sin(a * 23 + d * 31), g = sheet(n, fine ? 10 : 4, (i, j) => { const a = i * 2 * Math.PI, d = 1 - j; return [r * d * Math.cos(a) * bump(a, 0), h * (1 - d ** 2.4) * bump(a, d), r * d * Math.sin(a) * bump(a, 0) * .85]; });
  return [[g, color, 'cloth', x, y, z], ...only(Array.from({length: 11}, (_, k) => { const a = k * 1.13, d = .35 + .055 * k; return [ball(.035, 7, 5).scale(1.5, 1, 1), floats, 'matte', x + r * d * Math.cos(a), y + h * (1 - d ** 2.4) * 1.04 + .01, z + r * d * .85 * Math.sin(a), 0, a]; }))];
}
// Seat pad with rounded edges.
const cushion = (w, h, d) => loft([[-d / 2, 0, w * .43, h * .34, .5], [-d * .44, 0, w * .5, h * .5, .34], [d * .44, 0, w * .5, h * .5, .34], [d / 2, 0, w * .43, h * .34, .5]], fine ? 20 : 8, fine ? 3 : 1);
const coil = (x, y, z, r) => only([0, 1, 2].map(k => [new THREE.TorusGeometry(r * (1 - k * .16), .018, 5, 20), ROPE, 'cloth', x, y + .02 + k * .03, z, HALF]));
const outboard = (x, y, z = 0) => [[turned([[.03, -.3], [.13, -.27], [.17, -.05], [.16, .12], [.1, .22], [.02, .24]], fine ? 14 : 6).rotateZ(HALF).scale(1.25, 1, 1), DARK, 'gelcoat', x, y + .3, z], [B3(.16, .75, .12), 0x2b2e30, 'gelcoat', x + .02, y - .28, z], ...only([[B3(.42, .03, .18), 0x2b2e30, 'gelcoat', x, y - .5, z], line([[x + .1, y + .2, z], [x + .55, y + .3, z]], .02, DARK, 'rubber')])];

// Open double-ended boat of the shore fishermen, 5.4 m.
function open({paint, band, inside = 0xd5d9d6, strake = paint, load = 0}) {
  const H = lines({L: 5.4, B: 2, draft: .34, mid: .56, bow: 1.02, aft: .86, rake: .42, tail: .3}), floor = () => .12, tw = (u, w = .26) => { const [x, , z] = H.point(u, H.at(u, H.sheer(u) - .2), -.05); return [B3(w, .035, 2 * z), WOOD, 'wood', x, H.sheer(u) - .2, 0]; };
  return [...body(H, {paint, band, strake, inside, floor, high: .13, boot: .05}), deck(H, floor, 0x9a8468, 'deck', .12, .88), deck(H, u => H.sheer(u) - .07, paint, 'hull', .8, .985), deck(H, u => H.sheer(u) - .07, paint, 'hull', .015, .14),
    line([[2.16, -.1, 0], [2.52, .5, 0], [2.72, 1.18, 0]], .045, WOOD, 'wood'), line([[-2.32, -.1, 0], [-2.58, .45, 0], [-2.72, 1.0, 0]], .045, WOOD, 'wood'), tw(.3), tw(.52), tw(.72),
    ...only([.18, .25, .32, .39, .46, .53, .6, .67, .74, .81].flatMap(u => [-1, 1].map(s => line([.99, .7, .4, .18].map(f => { const [x, y, z] = H.point(u, f, -.065); return [x, y, s * z]; }), .02, inside, 'hull', 4)))),
    // Engine box, tiller and rudder, hauler over the bow.
    [B3(.7, .4, .5), inside, 'hull', -.65, .34, 0], ...only([line([[-2.5, 1.0, 0], [-1.7, .95, .08]], .022, WOOD, 'wood')]), [block([[-2.3, -.25], [-2.44, .2], [-2.6, .6], [-2.68, .9], [-2.8, .92], [-2.84, .5], [-2.8, .1], [-2.66, -.25]], .04), WOOD, 'wood'],
    [turned([[.06, -.09], [.22, -.08], [.17, -.02], [.17, .02], [.22, .08], [.06, .09]], fine ? 20 : 8).rotateY(HALF), 0x2456b8, 'hull', 1.95, 1.2, .18], [B3(.1, .34, .1), STEEL, 'steel', 1.95, 1.02, .02],
    ...[-1, 1].map(s => line([[-1.75, .72, s * .6], [1.35, .74, s * .74]], .022, 0xc79c63, 'wood')), ...only([-1, 1].map(s => [B3(.62, .015, .14), 0xc79c63, 'wood', 1.6, .75, s * .755, 0, 0, .01])),
    ...heap(.35, .14, .05, .52, .4, [0xcbbd9c, 0xc58b2c, 0x3f7f6d][load % 3]), ...only([[CY(.15, .12, .27, 16), [0x2a6fc0, 0xe6e2d6, 0xb23a26][load % 3], 'gelcoat', 1.15, .28, -.4], [CY(.13, .09, .22, 14), 0xb5613a, 'matte', -1.35, .26, .35], ...coil(2.0, .84, -.12, .2), [ball(.13, 12, 8), 0xf0ede2, 'gelcoat', -1.5, .62, -.5], [ball(.13, 12, 8), ORANGE, 'gelcoat', -1.68, .6, -.3]])];
}
// Trechantiri: decked caique with high ends, wheelhouse aft, derrick mast, 9.6 m.
function caique({paint, band, strake = paint, deckhouse = WHITE, trim = band, inside = 0xe9e4d4, cap = WOOD, mast = 0x86602f, awning = 0xe6e0cf}) {
  const H = lines({L: 9.6, B: 3.3, draft: .8, mid: .92, bow: 2.0, aft: 1.6, rake: .7, tail: .5, full: .36}), D = u => H.sheer(u) - .34, dy = .6, e = 2.35;
  return [...body(H, {paint, band, strake, inside, floor: D, cap, high: .24, boot: .12}), deck(H, D, 0xa58a63, 'deck'), line([[3.9, 0, 0], [4.55, 1.1, 0], [4.86, 2.42, 0]], .085, cap, 'wood'), line([[-4.2, 0, 0], [-4.62, .9, 0], [-4.86, 1.95, 0]], .08, cap, 'wood'), [block([[-4.12, -.6], [-4.25, .12], [-4.72, .12], [-4.62, -.6]], .06), FOUL, 'matte'], [block([[-4.25, .12], [-4.48, .6], [-4.66, 1.1], [-4.86, 1.12], [-4.84, .6], [-4.72, .12]], .06), paint, 'hull'],
    // Wheelhouse with its brow, visor and exhaust.
    ...house({x0: -2.75, x1: -1.05, w: 1.62, y: dy, h: 1.85, nose: .14, r: .06, rake: -.03, lean: .015, color: deckhouse, finish: 'hull', panes: [.52, .84, .46, .13], roof: trim, eave: .16}), [B3(2.0, .06, 1.9), trim, 'hull', -1.9, dy + 1.83, 0], [B3(.02, 1.45, .55), WOOD, 'wood', -2.77, dy + .78, .25],
    // Mast, boom, shrouds with ratlines, lamps.
    line([[1.3, dy, 0], [1.22, 6.1, 0]], .075, mast, 'wood', 8), line([[1.24, 1.7, 0], [-2.2, 3.7, 0]], .05, mast, 'wood'), wire([1.22, 5.9, 0], [4.7, 2.3, 0]), wire([1.22, 5.9, 0], [-4.7, 1.9, 0]), wire([1.22, 5.6, 0], [-2.2, 3.7, 0]), ...[-1, 1].flatMap(s => [wire([1.6, .95, s * 1.6], [1.24, 5.2, 0]), wire([.9, .95, s * 1.6], [1.22, 5.2, 0])]),
    ...only([-1, 1].flatMap(s => Array.from({length: 8}, (_, k) => { const t = .08 + k * .1, z = s * 1.6 * (1 - t), y = lerp(.95, 5.2, t); return line([[lerp(1.62, 1.24, t), y, z], [lerp(.88, 1.22, t), y, z]], .014, ROPE, 'wood', 4); }))),
    // Awning on posts over the stern.
    [sheet(6, 6, (i, j) => [lerp(-4.35, -2.7, i), e + .1 * (1 - (2 * j - 1) ** 2) - .03 * Math.sin(i * Math.PI), (j - .5) * 2.1]), awning, 'cloth'], ...[-1, 1].map(s => line([[-4.25, 1.4, s * .92], [-4.25, e, s * .98]], .022, STEEL)), ...[-1, 1].flatMap(s => buoy(-1.95, 1.3, s * .86)),
    // Winch, hauler, nets, crates, fenders of old tyres.
    [CY(.16, .16, .9, fine ? 14 : 6), 0x4a6f8a, 'steel', 2.05, dy + .32, 0, HALF], ...[-1, 1].map(s => [CY(.27, .27, .05, fine ? 18 : 8), 0x4a6f8a, 'steel', 2.05, dy + .32, s * .45, HALF]), [B3(.4, .22, .8), 0x3b4b52, 'steel', 2.05, dy + .08, 0], [turned([[.07, -.12], [.3, -.1], [.22, -.02], [.22, .02], [.3, .1], [.07, .12]], fine ? 22 : 8).rotateY(HALF), 0x2456b8, 'hull', 3.1, 1.6, -.95],
    ...heap(.35, dy, -.45, .72, .55, 0xc98a2a, 0xe8e2d0), ...heap(-.35, dy, .6, .6, .5, 0x9c4a2a), ...heap(-3.65, 1.05, .1, .5, .35, 0xcbbd9c), ...only([[0, 0x2f6fae], [.24, 0xc7502c], [.48, 0x2f6fae]].map(([h, c]) => [B3(.6, .22, .4), c, 'gelcoat', 2.95, dy + .28 + h, .35])), ...coil(3.7, 1.18, 0, .28), ...(fine ? [-2.6, -.6, 1.4] : [-.6]).map(x => [new THREE.TorusGeometry(.24, .085, fine ? 7 : 4, fine ? 18 : 8), DARK, 'rubber', x, .62, 1.7]), ...only([[ball(.09, 10, 8), 0xeee8c8, 'glass', 1.15, 6.15, 0], [CY(.035, .035, 1.1, 8), 0x55595c, 'steel', -2.5, 3.0, .55]])];
}
// Sailing yacht with a coach roof, teak decks and furled sails.
function yacht({L = 12, paint = 0xf6f6f3, band = 0x1d3f66, cover = 0x24487a, second = false}) {
  const k = L / 12, B = 3.8 * k, H = lines({L, B, draft: .55 * k, mid: 1.02 * k, bow: 1.38 * k, aft: 1.05 * k, rake: 1.05 * k, tail: -.35 * k, transom: .74, full: .34, c: .42}), D = u => H.sheer(u) - .06, dy = 1.0 * k, m = 1.32 * L, mx = .8 * k, U = x => x / L + .5, edge = (x, y = 0) => { const u = U(x); return [x, H.sheer(u) + y, H.point(u, 1)[2] - .09]; };
  const mast = (x, top) => [[CY(.075 * k, .095 * k, top - dy, fine ? 12 : 5), 0xe9eaea, 'gelcoat', x, (top + dy) / 2, 0], ...[.42, .7].flatMap(f => [-1, 1].map(s => line([[x, dy + (top - dy) * f, 0], [x - .15, dy + (top - dy) * f + .05, s * .85 * k * (1.15 - f * .5)]], .022, STEEL))), ...[-1, 1].flatMap(s => { const a = dy + (top - dy) * .42, b = dy + (top - dy) * .7, za = s * .85 * k * .94, zb = s * .85 * k * .8; return [wire([x - .1, dy, s * B * .46], [x - .15, a, za]), wire([x - .15, a, za], [x - .15, b, zb]), wire([x - .15, b, zb], [x, top, 0])]; })];
  const boom = (x, len, y) => [line([[x, y, 0], [x - len, y + .12, 0]], .065 * k, 0xe9eaea, 'gelcoat'), [sheet(fine ? 14 : 4, fine ? 10 : 5, (i, j) => { const a = j * 2 * Math.PI, r = .2 * k * (1.1 - .5 * i) * (1 + .07 * Math.sin(i * 34)); return [x - .08 - i * (len - .2), y + .17 * k + .12 * i + r * 1.25 * Math.sin(a), r * .62 * Math.cos(a)]; }), cover, 'cloth']];
  return [...body(H, {paint, band, strake: paint, foul: 0x22344a, inside: WHITE, floor: D, cap: TEAK, high: .13 * k, boot: .09, finish: 'gelcoat'}), deck(H, D, TEAK, 'deck', .02, .985, .06, .06), ...skin(H, () => .13, () => .2, 1, band, 'gelcoat', .004),
    ...house({x0: -1.7 * k, x1: 3.3 * k, w: 2.15 * k, y: dy, h: .5 * k, nose: 1.4 * k, r: .15, rake: .5, back: .2, lean: .25, panes: [.38, .8, .95 * k, .4 * k], blind: 1.1 * k}), ...only([[B3(.5, .05, .5), 0x2a3338, 'glass', 1.9 * k, dy + .5 * k, 0], [B3(.45, .05, .5), 0x2a3338, 'glass', 4.2 * k, dy + .13, 0]]),
    // Cockpit, wheel, spray hood, awning.
    ...[-1, 1].map(s => [B3(2.7 * k, .34, .16), WHITE, 'gelcoat', -3.2 * k, dy + .2, s * 1.0 * k]), [B3(2.5 * k, .02, 1.75 * k), 0x59616a, 'matte', -3.2 * k, dy + .07, 0], ...[-1, 1].map(s => [B3(2.5 * k, .1, .42 * k), 0x2f4c6d, 'cloth', -3.2 * k, dy + .2, s * .68 * k]), ...only([[new THREE.TorusGeometry(.46, .018, 6, 28), STEEL, 'chrome', -4.05 * k, dy + .78, 0, 0, HALF], [CY(.06, .09, .8, 10), WHITE, 'gelcoat', -3.95 * k, dy + .4, 0]]),
    [sheet(fine ? 8 : 3, fine ? 10 : 4, (i, j) => { const a = (j - .5) * Math.PI, r = 1.0 * k; return [-1.85 * k + i * 1.15 * k, dy + .45 * k + .8 * k * Math.cos(a) * Math.cos(i * 1.45) ** .55, r * Math.sin(a)]; }), cover, 'cloth'], [sheet(6, 8, (i, j) => [lerp(-4.7, -2.4, i) * k, 3.05 * k + .14 * Math.cos((j - .5) * Math.PI) + .04 * Math.cos((i - .5) * Math.PI), (j - .5) * 2.5 * k]), cover, 'cloth'], ...[-1, 1].flatMap(s => [-4.6, -2.5].map(x => line([[-3.6 * k, dy + .3, s * 1.25 * k], [x * k, 3.08 * k, s * 1.22 * k]], .014, STEEL))),
    ...mast(mx, m), ...boom(mx - .1, 4.5 * k, 2.45 * k), line([[5.7 * k, 1.5 * k, 0], [mx + .1, m * .96, 0]], .06 * k, 0xeeece4, 'cloth'), wire([-5.7 * k, 1.15 * k, 0], [mx, m, 0]), ...(second ? [...mast(-4.4 * k, m * .7), ...boom(-4.5 * k, 2.2 * k, 2.7 * k)] : []),
    // Pulpit, stanchions, life lines, fenders, passerelle, anchor.
    ...[-1, 1].flatMap(s => { const xs = fine ? [-5.4, -4, -2.6, -1.2, .2, 1.6, 3, 4.3] : [-5.4, -1.2, 4.3], p = (x, y) => { const [a, b, z] = edge(x * k, y); return [a, b, s * z]; }; return [...xs.map(x => line([p(x, 0), p(x, .62)], .013, STEEL, 'steel', 4)), line(xs.map(x => p(x, .62)), .006, STEEL, 'steel', 3), ...only([line(xs.map(x => p(x, .33)), .005, STEEL, 'steel', 3)]), line([p(4.3, .62), p(5.2, .66), [5.95 * k, H.sheer(1) + .66, 0]], .014, STEEL), ...(fine ? [-3.4, -.6, 2] : [-.6]).flatMap(x => { const q = edge(x * k); return fender(x * k, .55 * k, s * (q[2] + .2)); })]; }),
    [B3(2.1, .04, .42), TEAK, 'wood', -L / 2 - .75, 1.12 * k, .4 * k, 0, 0, -.06], ...only([line([[5.5 * k, 1.42 * k, 0], [6.05 * k, 1.36 * k, 0], [6.1 * k, 1.0 * k, 0]], .03, STEEL), ...buoy(-5.35 * k, 1.55 * k, .8 * k, 0, HALF)])];
}
// Motor yacht of three levels behind dark glass.
function launch({L = 18, paint = 0xf7f6f2, band = 0xb9bfc3}) {
  const k = L / 18, H = lines({L, B: 4.9 * k, draft: .8 * k, mid: 1.75 * k, bow: 2.6 * k, aft: 1.5 * k, rake: 2.2 * k, tail: -.2 * k, transom: .9, full: .3, c: .36, flare: .35}), D = u => H.sheer(u) - .3 * k, y = 1.45 * k, top = y + 1.95 * k, U = x => x / L + .5, r = (x, h, s) => { const u = U(x * k), [, , z] = H.point(u, 1); return [x * k, H.sheer(u) + h, s * Math.max(0, z - .1)]; };
  return [...body(H, {paint, band, strake: paint, foul: 0x1d2730, floor: D, cap: 0xf7f6f2, high: .42 * k, boot: .1, finish: 'gelcoat'}), deck(H, D, TEAK, 'deck', .02, .985, .06, .05), ...skin(H, u => .8 * k + .35 * k * u, u => 1.12 * k + .38 * k * u, 1, paint, 'gelcoat', .001),
    ...only([-1, 1].flatMap(s => [-3, -1, 1, 3].map(x => { const u = U(x * k), [px, py, z] = H.point(u, H.at(u, 1.0 * k + .3 * k * u)); return [ball(1, 14, 8).scale(.55 * k, .13 * k, .03), GLASS, 'glass', px, py, s * z]; }))),
    ...house({x0: -5.6 * k, x1: 4.6 * k, w: 3.9 * k, y, h: 1.95 * k, nose: 3.4 * k, r: .2, rake: 1.25, back: .1, lean: .1, panes: [.36, .84, 1.7 * k, .12 * k], blind: .4 * k}), [B3(3.2 * k, .1 * k, 4.4 * k), 0xf7f6f2, 'gelcoat', -5.9 * k, top + .02, 0],
    ...house({x0: -4.2 * k, x1: 1.3 * k, w: 3.5 * k, y: top, h: .75 * k, nose: 1.6 * k, r: .3, rake: .7, back: -.1, lean: .12}), ...house({x0: .1 * k, x1: 1.35 * k, w: 2.7 * k, y: top + .7 * k, h: .42 * k, nose: .9 * k, r: .1, rake: .9, lean: .2, color: GLASS, finish: 'glass'}),
    ...[-1, 1].flatMap(s => [line([[-3.9 * k, top + .5 * k, s * 1.6 * k], [-3.3 * k, top + 2.2 * k, s * 1.35 * k]], .11 * k, 0xf7f6f2, 'gelcoat', 8), line([[-.4 * k, top + .7 * k, s * 1.45 * k], [-.8 * k, top + 2.2 * k, s * 1.35 * k]], .05 * k, 0xf7f6f2, 'gelcoat')]), [new THREE.SphereGeometry(1, fine ? 20 : 8, fine ? 8 : 4).scale(2.6 * k, .1 * k, 1.75 * k), 0xf7f6f2, 'gelcoat', -2.3 * k, top + 2.25 * k, 0], [ball(.3 * k, 14, 10), 0xf7f6f2, 'gelcoat', -3 * k, top + 2.6 * k, .7 * k], [B3(.16, .1, 1.3 * k), 0xf7f6f2, 'gelcoat', -2.3 * k, top + 2.62 * k, 0], line([[-3.4 * k, top + 2.2 * k, -.7 * k], [-3.8 * k, top + 4.2 * k, -.7 * k]], .015, WHITE, 'gelcoat', 4),
    ...[-1, 1].flatMap(s => { const xs = fine ? [-1, .5, 2, 3.5, 5, 6.5, 7.8] : [-1, 3.5, 7.8]; return [...xs.map(x => line([r(x, 0, s), r(x, .7 * k, s)], .016, STEEL, 'steel', 4)), line(xs.map(x => r(x, .7 * k, s)), .018, STEEL, 'steel', 5), ...(fine ? [-5, -1.5, 2] : [-1.5]).flatMap(x => { const q = r(x, 0, s); return fender(x * k, .75 * k, q[2] + s * .28); })]; }),
    [B3(1.3 * k, .1, 4 * k), TEAK, 'deck', -L / 2 - .5 * k, .42 * k, 0], [B3(.9 * k, .45 * k, 2.6 * k), 0xdcd6c8, 'cloth', -7.6 * k, y + .22 * k, 0], ...only([[B3(1 * k, .06, 1.2 * k), TEAK, 'wood', -6.5 * k, y + .7 * k, 0], [B3(2.2 * k, .16, 1.9 * k), 0xdcd6c8, 'cloth', 5 * k, y + .75 * k, 0]]), line([[-L / 2, 1.5 * k, 1.3 * k], [-L / 2 - 2.6, 1.35, 1.3 * k]], .05, TEAK, 'wood')];
}
// Gulet: varnished two-masted schooner with a high bow and an awning over the after deck.
function gulet() {
  const H = lines({L: 23, B: 6.2, draft: 1.3, mid: 1.9, bow: 3.5, aft: 2.9, rake: 2.4, tail: -.6, transom: .55, full: .36}), D = u => H.sheer(u) - .55, dy = 1.5, U = x => x / 23 + .5, e = (x, h, s) => { const u = U(x), [, , z] = H.point(u, 1); return [x, H.sheer(u) + h, s * Math.max(0, z - .08)]; };
  const mast = (x, top) => [[CY(.1, .17, top - dy, fine ? 14 : 6), 0xa36b35, 'wood', x, (top + dy) / 2, 0], ...[-1, 1].flatMap(s => [-.7, 0, .7].map(o => wire(e(x + o, 0, s), [x, top * .82, 0], .012)))];
  const sail = (x, y, len) => [line([[x, y, 0], [x - len, y + .25, 0]], .1, 0xa36b35, 'wood', 8), [sheet(fine ? 16 : 5, fine ? 10 : 5, (i, j) => { const a = j * 2 * Math.PI, q = .3 * (1.1 - .4 * i) * (1 + .08 * Math.sin(i * 41)); return [x - .1 - i * (len - .3), y + .32 + .25 * i + q * 1.1 * Math.sin(a), q * .7 * Math.cos(a)]; }), 0xe9e2d0, 'cloth']];
  return [...body(H, {paint: 0x6b3b1c, band: 0xe9e1cc, strake: 0x7d4823, foul: 0x23323f, inside: 0xe9e1cc, floor: D, cap: 0xa36b35, high: .5, boot: .16, finish: 'leather'}), deck(H, D, TEAK, 'deck', .02, .985, .08, .08), ...house({x0: -4.5, x1: 3.2, w: 3.3, y: dy, h: 1.35, nose: .7, r: .25, rake: .15, lean: .04, color: 0x8a5227, finish: 'leather', panes: [.38, .78, .75, .4], roof: 0xefe9da, eave: .12}),
    ...mast(4.6, 21.5), ...mast(-4.9, 17.5), ...sail(4.4, 3.7, 7.6), ...sail(-5.1, 5.1, 5.2), line([[10.6, 3.35, 0], [15.6, 4.6, 0]], .13, 0xa36b35, 'wood', 8), line([[15.3, 4.6, 0], [4.7, 20.6, 0]], .075, 0xe9e2d0, 'cloth'), line([[11.6, 3.7, 0], [4.7, 15.5, 0]], .07, 0xe9e2d0, 'cloth'), wire([15.5, 4.5, 0], [11.2, .5, 0], .014), wire([4.6, 21, 0], [-4.9, 17, 0], .012), wire([-4.9, 17.2, 0], [-11.4, 3.1, 0], .012),
    [sheet(8, 8, (i, j) => [lerp(-11, -5.2, i), 4.55 + .22 * Math.cos((j - .5) * Math.PI) - .05 * Math.sin(i * Math.PI * 3), (j - .5) * 4.6]), 0xe9e2d0, 'cloth'], ...[-1, 1].flatMap(s => [-10.7, -8, -5.4].map(x => line([e(x, -.3, s * .9), [x, 4.6, s * 2.2]], .035, 0xa36b35, 'wood'))), [B3(2.6, .08, 1.3), TEAK, 'wood', -8, dy + 1.35, 0], ...[-1, 1].map(s => [B3(3.4, .45, .6), 0x2f4c6d, 'cloth', -8, dy + .85, s * 1.45]),
    ...[-1, 1].flatMap(s => { const xs = fine ? [-10.8, -8.5, -6, -3.5, -1, 1.5, 4, 6.5, 9] : [-10.8, -1, 9]; return [...xs.map(x => line([e(x, 0, s), e(x, .55, s)], .03, 0xa36b35, 'wood', 5)), line(xs.map(x => e(x, .56, s)), .035, 0xa36b35, 'wood', 5), ...fender(-3, 1.0, s * 3.35), ...fender(1.5, 1.0, s * 3.35), ...only(buoy(-6, dy + 1.0, s * 2.8))]; }), [B3(3.6, .07, .6), TEAK, 'wood', -12.9, 2.2, 0, 0, 0, .14]];
}
// Inflatable with a console.
function rib() {
  const ring = [[-2.6, .42, -.86], [-1, .42, -.9], [.8, .46, -.84], [2, .58, -.5], [2.5, .66, 0], [2, .58, .5], [.8, .46, .84], [-1, .42, .9], [-2.6, .42, .86]], H = lines({L: 5, B: 1.6, draft: .28, mid: .34, bow: .55, aft: .34, rake: .7, tail: 0, transom: .9, full: .5});
  return [...skin(H, H.keel, H.sheer, 5, 0xe9e9e4, 'gelcoat'), stern(H, H.keel(0), .5, 0xe9e9e4, 'gelcoat'), deck(H, () => .24, 0xb7bab6, 'matte'), [pipe(ring, .24, fine ? 14 : 6, fine ? 44 : 14), 0x565e64, 'leather'], ...only([[pipe(ring.map(([x, y, z]) => [x * 1.06, y + .02, z * 1.26]), .025, 6, 40), DARK, 'rubber']]), ...house({x0: -.6, x1: .25, w: .75, y: .24, h: .75, nose: .3, r: .08, rake: .25}), ...house({x0: -.1, x1: .2, w: .7, y: .98, h: .35, nose: .2, r: .04, rake: .4, color: GLASS, finish: 'glass'}), [cushion(.55, .5, .7), 0x35506e, 'cloth', -1.15, .5, 0], ...outboard(-2.75, .62)];
}
// Small day boat with a windscreen and a sun awning.
function speed() {
  const H = lines({L: 6, B: 2.25, draft: .38, mid: .72, bow: .98, aft: .7, rake: .95, tail: 0, transom: .92, full: .34, c: .36, flare: .3});
  return [...body(H, {paint: 0xf6f6f3, band: 0x24487a, strake: 0xf6f6f3, foul: 0x22344a, floor: () => .22, cap: 0xf6f6f3, high: .14, boot: .06, finish: 'gelcoat'}), deck(H, () => .24, 0xd8d2c2, 'matte', .03, .7), deck(H, u => H.sheer(u) - .03, 0xf6f6f3, 'gelcoat', .56, .985, .05, .09), ...house({x0: .1, x1: 1.0, w: 1.75, y: .84, h: .42, nose: .55, r: .05, rake: 1.2, lean: .15, color: GLASS, finish: 'glass'}), [cushion(.5, .6, .6), 0xf6f6f3, 'gelcoat', .1, .52, .45], ...only([[new THREE.TorusGeometry(.17, .016, 6, 20), DARK, 'rubber', -.2, .78, .45, 0, HALF]]), [B3(.5, .3, 1.7), 0xf6f6f3, 'gelcoat', -1.95, .38, 0], [cushion(.52, .13, 1.7), 0x35506e, 'cloth', -1.95, .59, 0], [cushion(.12, .4, 1.7), 0x35506e, 'cloth', -2.25, .78, 0], ...[-1, 1].flatMap(s => [[CY(.05, .09, .28, 12), STEEL, 'steel', -.6, .38, s * .47], [cushion(.44, .13, .46), 0x35506e, 'cloth', -.6, .58, s * .47], [cushion(.12, .46, .46), 0x35506e, 'cloth', -.84, .84, s * .47, 0, 0, .12]]),
    [sheet(5, 6, (i, j) => [lerp(-1.7, .2, i), 2.0 + .1 * Math.cos((j - .5) * Math.PI), (j - .5) * 1.8]), 0x2b4f78, 'cloth'], ...[-1, 1].flatMap(s => [line([[-.8, .72, s * 1.0], [-1.65, 2.0, s * .88]], .014, STEEL), line([[-.8, .72, s * 1.0], [.15, 2.0, s * .88]], .014, STEEL), line([[1.0, .82, s * .82], [1.7, 1.12, s * .62], [2.75, 1.22, s * .1]], .014, STEEL)]), ...outboard(-3.1, .85)];
}

// A skiff keel up on the sand, resting on stem and stern; its planks take the colour of the copy.
function upturned() {
  const H = lines({L: 4.6, B: 1.75, draft: .3, mid: .5, bow: .66, aft: .62, rake: .32, tail: .24}), ends = s => [-.27, 0, .3, .64].map((y, i) => [s * (i < 1 ? 1.72 : 2.02 + .1 * i), y, 0]);
  return [...skin(H, H.keel, H.sheer, 12, WHITE, 'planks'), ...skin(H, u => .06 + H.keel(u) * .2, H.sheer, 3, 0x8f8a7c, 'hull', -.04), ...rail(H, .02, .07, .05, WOOD, 'wood'),
    line(Array.from({length: 9}, (_, k) => { const u = .1 + .1 * k; return [H.point(u, 0)[0], H.keel(u) - .02, 0]; }), .035, WOOD, 'wood'), line(ends(1), .04, WOOD, 'wood'), line(ends(-1), .04, WOOD, 'wood'),
    ...[-1, 1].map(s => line([.22, .36, .5, .64, .78].map(u => { const [x, y, z] = H.point(u, H.at(u, -.1), .015); return [x, y, s * z]; }), .02, WOOD, 'wood'))]
    .filter(Boolean).map(([g, ...rest]) => [g.rotateX(Math.PI).translate(0, .6, 0), ...rest]);
}
export const skiff = upturned;
// name: [model, half length, half width].
export const FLEET = {
  blue: [() => open({paint: 0x17509c, band: 0xd9b13a}), 2.9, 1], white: [() => open({paint: 0xefece2, band: 0x2f76a8, strake: 0x2f76a8, inside: 0xaec6cf, load: 1}), 2.9, 1], aqua: [() => open({paint: 0x2f8fb0, band: 0xf0ede2, inside: 0xe0dccb, load: 2}), 2.9, 1], yellow: [() => open({paint: 0xe2b136, band: 0x1f4bb0, load: 1}), 2.9, 1],
  trawler: [() => caique({paint: 0xf0ede3, band: 0x1b579e, strake: 0x2867a6}), 5.1, 1.7], navy: [() => caique({paint: 0x1d3a6e, band: 0xe2b136, strake: 0xb03a26}), 5.1, 1.7], red: [() => caique({paint: 0xa8301f, band: 0xe2b136, strake: 0xf0ede3, trim: 0xa8301f, inside: 0xe2c05a}), 5.1, 1.7],
  sloop: [() => yacht({}), 6.4, 1.9], ketch: [() => yacht({L: 15, paint: 0x1b2b45, band: 0xf0ede3, cover: 0xe6dfcd, second: true}), 7.6, 2.3], cutter: [() => yacht({L: 13.6, band: 0x7d2430, cover: 0xe0d7c0}), 7, 2.1],
  launch: [() => launch({L: 18}), 9.6, 2.5], excursion: [() => launch({L: 27, band: 0x1b579e}), 14, 3.7], tender: [() => launch({L: 9, band: 0x1b579e}), 4.8, 1.3], superyacht: [() => launch({L: 33, paint: 0x16243c, band: 0xd9dcdd}), 17, 4.6], gulet: [gulet, 12.5, 3.2], rib: [rib, 2.9, 1.1], speed: [speed, 3.4, 1.2]};
// Geometry of a model at level 0 (at hand), 1 (across the harbour) or 2 (from the hills).
export function draw(model, level = 0) { fine = !level; crude = level > 1; try { return cast(model().filter(p => p && !(crude && slight(p[0])))); } finally { fine = true; crude = false; } }
// Parts too small to be made out from the hills.
function slight(g) { g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3()); return Math.max(s.x, s.y, s.z) < .9; }
export {house, body, skin, deck, stern, rail, line};
