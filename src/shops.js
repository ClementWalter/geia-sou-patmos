// Shop fronts of Skala, all drawn by one builder from data/shops.json: each gives its openings to the wall of the house it belongs to.
import * as THREE from 'three';
import index from '../assets/tex/index.js';
import {get} from './get.js';
import {ground, hash} from './world.js';
import {lights} from './parts.js';
import {fronts, merge, pleats, box, tube, sash, door, shop, rim, cut, area, OCHRE, BROWN, IRON} from './build.js';

// Thickness of the flagstones over the ground.
const PAVED = .13;
const near = {fine: true}, hex = (s, or) => s ? parseInt(s.slice(1), 16) : or;
// Tint that brings the grain of sandstone to a colour on the whole.
const sand = s => { const c = new THREE.Color(s), m = index.sandstone.mean; return new THREE.Color(c.r / m[0], c.g / m[1], c.b / m[2]); };
let list = []; const doors = new Map(), words = [], flights = new Map();
/* Reads the shops; without them the houses keep their plain ground floors. */
export async function loadShops() { try { list = (await (await get('data/shops.json')).json()).shops; } catch (e) { console.warn('no shops', e.message); } }

/* Where a shop meets a wall from `p` along the heading `a` for `l` metres: the distance of its middle from p, or null. */
export function meets(s, p, l, a) {
  const x = s.at[0] - p[0], y = s.at[1] - p[1], u = x * Math.cos(a) + y * Math.sin(a), off = Math.abs(y * Math.cos(a) - x * Math.sin(a)), turn = Math.cos((180 - s.bearing) * Math.PI / 180 - a);
  return turn > .94 && off < 1.5 && u > 0 && u < l ? u : null;
}
/* Doorway of a shop, once its house stands: its middle on the outer face at the pavement, heading of the wall, clear width and height, the house {pts, base} it opens into
   and, for a serving counter, {x, y, z, h, w}: its middle on the wall at the pavement, its sill and width. */
export const opening = id => doors.get(id) ?? null;
// Metres of a tread, of its riser, and by which a body stands on the edge of a step: the wall keeps its middle off the highest one.
const TREAD = .3, RISER = .15, EDGE = .12;
/* Height of the step before a shop underfoot, or null away from them. */
export function shopStep(x, y) {
  for (const {at, c, s, w, n} of flights.values()) {
    const X = x - at[0], Y = y - at[1]; if (Math.abs(X) > 9 || Math.abs(Y) > 9) continue; const u = X * c + Y * s, d = X * s - Y * c;
    if (Math.abs(u) < w / 2 + EDGE && d > -TREAD && d < n * TREAD + EDGE) return at[2] + RISER * (n - Math.max(0, Math.floor((d - EDGE) / TREAD)));
  }
  return null;
}
const doorway = s => s.openings.find(o => o.kind === 'door') ?? s.openings.find(o => o.h < .3) ?? s.openings[0];
/* Capitals as signs have them: Greek ones without accents. */
export const capitals = s => s.toLocaleUpperCase('el').normalize('NFD').replace(/\u0301/g, '').normalize('NFC');

// A shop stands where its data say; the wall is its own from the pavement to the top of its storeys.
fronts.push((p, l, a, base) => list.flatMap(s => {
  const mid = meets(s, p, l, a); if (mid === null) return []; const u0 = Math.max(0, Math.min(l - s.width, mid - s.width / 2));
  // The front stands on the pavement at its door, whatever the level of the house.
  const way = u0 + doorway(s).u, foot = ground(p[0] + way * Math.cos(a) + .4 * Math.sin(a), p[1] + way * Math.sin(a) - .4 * Math.cos(a)) + (s.flags ?? PAVED) - base;
  return [{u0, u1: u0 + s.width, top: s.levels > 1 ? 99 : 3, holes: s.openings.map(o => ({...o, u: u0 + o.u, h: o.h + foot})), room: s.room, draw: (k, pts, level) => k.sub(u0, foot, 0, 0, () => front(k, s, a, {pts, base: level}))}];
}));

// Words of the signs, one line each on a common sheet; write() puts one in the frame of a kit, `high` its letter line in metres.
const LINE = 96, WIDE = 768;
export function write(k, text, ink, u, h, d, high) { words.push({key: capitals(text) + '|' + ink, m: k.frame.clone().multiply(new THREE.Matrix4().setPosition(u, h, d)), high}); }
/* The signs of all the fronts drawn so far, in one mesh. The letters stand a centimetre off their boards:
   no polygon offset, whose sense turns with a reversed depth buffer. */
export function buildSigns(scene) {
  if (!words.length) return;
  const keys = [...new Set(words.map(w => w.key))], c = document.createElement('canvas'); c.width = WIDE; c.height = LINE * keys.length; const g = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const draw = () => { g.clearRect(0, 0, c.width, c.height); g.textAlign = 'center'; g.textBaseline = 'middle'; keys.forEach((key, i) => { const [text, ink] = key.split('|'); g.fillStyle = ink; g.font = `400 ${LINE * .66}px "GFS Didot", serif`; g.fillText(text, WIDE / 2, LINE * (i + .5), WIDE - 20); }); map.needsUpdate = true; };
  // Drawn again once the letters are there.
  draw(); document.fonts?.load(`400 ${LINE}px "GFS Didot"`, keys.join('')).then(draw, () => {});
  const plates = words.map(({key, m, high}) => { const p = new THREE.PlaneGeometry(high * WIDE / LINE, high), t = p.attributes.uv, i = keys.indexOf(key); for (let q = 0; q < t.count; q++) t.setY(q, 1 - (i + 1 - t.getY(q)) / keys.length); return [p, m, 0xffffff]; });
  const o = new THREE.Mesh(merge(plates), new THREE.MeshStandardMaterial({map, transparent: true, depthWrite: false, roughness: .9})); o.name = 'signs'; o.receiveShadow = true; scene.add(o); words.length = 0;
}

// The front of a shop in the frame of its wall: u along it, h up, d out into the street.
function front(k, s, a, house) {
  const paint = hex(s.joinery, BROWN), stone = sand(s.stone ?? OCHRE), way = doorway(s), [x, y, z] = k.spot(way.u, 0, 0), over = s.openings.find(o => o.kind === 'goods' && o.h > .5);
  doors.set(s.id, {x, y, z, a, w: way.w, h: way.H, house, counter: over && {...Object.fromEntries(['x', 'y', 'z'].map((key, i) => [key, k.spot(over.u, 0, 0)[i]])), h: over.h, w: over.w}});
  // Rubble to the cornice, clear of the frames about the openings.
  if (s.stones) rubble(k, {width: s.width, tall: 7.5, tints: s.stones, apart: s.apart, holes: s.openings.map(o => { const foot = o.kind === 'hatch' ? 0 : o.h; return [o.u - o.w / 2 - .24, o.u + o.w / 2 + .24, foot, o.h + o.H + .24]; })});
  s.openings.forEach((o, i) => {
    const {u, h, w, H, kind} = o;
    // An arch is a ring of dressed stone about what it holds: goods, glazing or a shut door.
    if (o.arch) k.add('sandstone', rim(w, H, o.arch, o.ring ?? .3, .14), stone, u, h, -.06);
    if (kind === 'goods') return shop(k, o, {paint, stone: o.arch ? null : hex(s.stone, OCHRE), seed: 700 + i, goods: s.goods?.map(c => hex(c)), stock: o.stock ?? s.stock});
    if (kind === 'shut') return door(k, o, {paint: hex(o.tint, paint), stone: null});
    if (o.arch) return sash(k, o, {paint, stone: null});
    // A glazed door: panes over a wooden foot, a brass handle on each leaf.
    if (o.glass) { surround(k, u, h, w, H, hex(s.stone, OCHRE)); sash(k, o, {paint, stone: null}); k.add('wood_paint', box(w, .72, .06), paint, u, h + .36, -.16); for (const t of [-1, 1]) k.add('chrome', box(.03, .28, .04), 0xc9a45a, u + t * .1, h + 1.1, -.1, near); return; }
    // The hatch is a window over a panel and a counter; its stone runs to the ground like that of a door.
    const foot = kind === 'hatch' ? 0 : h; surround(k, u, foot, w, h + H - foot, hex(s.stone, OCHRE));
    if (kind === 'door') k.add('plaster', box(w + .5, .07, .34), hex(s.stone, OCHRE), u, h + .02, .17);
    if (kind === 'door') { if (!s.room) dusk(k, o, paint); return; }
    sash(k, o, {paint, stone: null}); if (kind !== 'hatch') return;
    k.add('wood_paint', box(w, h, .1), paint, u, h / 2, .02); k.add('wood_paint', box(w + .1, .06, .34), paint, u, h, .13); for (const t of [-1, 1]) k.add('wood_paint', box(w * .36, h * .6, .03), paint, u + t * w * .24, h * .48, .08, near);
  });
  if (s.balcony) gallery(k, s.balcony, stone);
  for (const [u, h, w, H, deep, tint] of s.panels ?? []) k.add('paint', box(w, H, deep), hex(tint), u, h, deep / 2 - .025);
  // Steps up to a raised doorway: [u, width, how many].
  if (s.steps) { const [u, w, n] = s.steps; flights.set(s.id, {at: k.spot(u, 0, 0), c: Math.cos(a), s: Math.sin(a), w, n}); for (let i = 0; i < n; i++) k.add('concrete', box(w, RISER * (n - i), TREAD), hex(s.stepTint, 0x8f99a4), u, RISER / 2 * (n - i), TREAD * (i + .5)); }
  // Letters stand before the deepest panel they are written on: [u, h, size, text, ink, out].
  for (const [u, h, high, text, ink, out] of s.letters ?? []) write(k, text, ink ?? s.ink, u, h, out ?? .035, high);
  for (const [u, w, text] of s.awning?.spans ?? []) { awning(k, u, w, s.awning); if (text) write(k, text, s.ink, u, s.awning.h - s.awning.drop - .11, s.awning.deep + .03, .2); }
  if (s.plate) { const {u, h, w, high, tint, ink, lines} = s.plate; for (const [q, d, c] of [[1, .1, ink], [.93, .13, tint]]) k.add('paint', tube(.5, .5, d, 40).rotateX(Math.PI / 2).scale(w * q, high * q, 1), hex(c), u, h, d / 2); lines.forEach((t, i) => write(k, t, ink, u, h + high * ((lines.length - 1) / 2 - i) * .3, .14, .34)); }
  if (s.blade) blade(k, s.blade);
  (s.wares ?? []).forEach(([kind, u, h, tint, out], i) => ware(k, kind, u, h, hex(tint), i, out));
  if (s.scarves) scarves(k, ...s.scarves);
  if (s.poles) poles(k, ...s.poles);
  for (const [u, h] of s.lanterns ?? []) lantern(k, u, h);
  for (const [u, h, chalk = []] of s.boards ?? []) {
    chalk.forEach((t, i) => write(k, t, '#e8e6df', u, h + ((chalk.length - 1) / 2 - i) * .12, .078, i ? .085 : .11)); k.add('wood_paint', box(.5, .95, .04), 0x553826, u, h, .04); k.add('paint', box(.42, .85, .02), 0x121516, u, h, .06); k.add('wood_paint', tube(.2, .2, .03, 16).rotateX(Math.PI / 2).scale(1, .6, 1), 0x553826, u, h + .5, .05, near); }
  if (s.terrace) terrace(k, s.terrace, s.name.split(' ').at(-1));
  if (s.spit) spit(k, ...s.spit);
}
// A board hung out over the street, lettered on both faces for who comes along it: lines [text, size, ink].
function blade(k, {u, h, w, high, tint, ink, lines}) {
  const d = .14 + w / 2, tall = lines.reduce((sum, [, size]) => sum + size, 0);
  k.add('paint', box(.04, high, w), hex(tint), u, h, d); k.bar('paint', [u, h + high / 2 + .03, 0], [u, h + high / 2 + .03, d + w / 2], .015, IRON);
  for (const t of [-1, 1]) k.sub(u + t * .02, h, d, t * Math.PI / 2, () => lines.reduce((top, [text, size, own]) => { write(k, text, own ?? ink, 0, top - size / 2, .01, size); return top - size; }, tall / 2));
}
// A dress on its hanger: eight pleats from the sloped shoulders to an uneven hem, the folds that turn in darker, a printed band low down.
function dress(k, u, h, d, tint, i) {
  const N = 8, rows = [[-.075, .19], [-.27, .14], [-.5, .12], [-.8, .18], [-.86, .19], [-1.06, .24], [-1.13, .255]];
  const at = (c, r) => { const t = 2 * c / N - 1, [y, half] = rows[r], fold = (c % 2 ? 1 : -1) * (.006 + .04 * Math.max(0, -y - .1));
    return [t * half, r ? y + (r === rows.length - 1 ? .07 * (hash(i, c, 61) - .5) : 0) : -.005 - .085 * Math.abs(t) - (c === N / 2 ? .045 : 0), fold]; };
  const sheet = (points, idx, c, shade) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3)); g.setIndex(idx); g.computeVertexNormals(); k.add('cloth', g, new THREE.Color(c).multiplyScalar(shade).getHex(), u, h - .08, d); };
  // Rows [first, last] of one pleat in one colour: the printed band between two of the dress.
  for (let c = 0; c < N; c++) for (const [first, last, colour] of [[0, 3, tint], [3, 4, 0xf1ebdd], [4, 5, tint], [5, 6, 0xf1ebdd]]) {
    const points = [], idx = [];
    for (let r = first; r <= last; r++) points.push(at(c, r), at(c + 1, r));
    for (let r = 0; r < last - first; r++) { const q = 2 * r; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    sheet(points, idx, colour, c % 2 ? .72 : 1);
  }
  // Sleeves hang from the shoulders, a little behind; the shade inside shows at the neck.
  for (const s of [-1, 1]) sheet([[s * .19, -.09, -.008], [s * .12, -.2, -.012], [s * .25, -.3, -.02], [s * .175, -.33, -.012], [s * .27, -.52, -.006], [s * .2, -.54, .012]], s < 0 ? [0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5] : [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4], tint, .86);
  sheet([[-.05, -.03, -.015], [.05, -.03, -.015], [0, -.13, -.012]], [0, 2, 1], tint, .4);
  for (const s of [-1, 1]) k.add('paint', box(.2, .018, .018), IRON, u + s * .09, h - .115, d - .012, {rz: -s * .42, fine: true}); k.add('paint', box(.015, .1, .015), IRON, u, h - .03, d - .012, near);
}
// White rail of two bars before the door: printed scarves hung close over the front one, falling in soft folds to a ragged hem, large soft knots along the back one.
const WHITE = 0xf1efe8, STRIP = 1.36;
function scarves(k, u, d, w = 1.2) {
  for (const e of [-1, 1]) for (const [z, H] of [[.09, .96], [-.09, 1.14]]) k.bar('paint', [u + e * w / 2, 0, d + z * 1.6], [u + e * w / 2, H, d + z], .018, WHITE);
  k.bar('paint', [u - w / 2 - .06, .95, d + .09], [u + w / 2 + .06, .95, d + .09], .018, WHITE); k.bar('paint', [u - w / 2 - .06, 1.13, d - .09], [u + w / 2 + .06, 1.13, d - .09], .018, WHITE);
  // A soft knot: a squashed ball wound in the print of one strip.
  const knot = (s, x, h, z, a, b, c, turn) => { const g = new THREE.SphereGeometry(1, turn, 4), t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, (s + .04 + .92 * t.getX(i)) / 8, .14 * t.getY(i)); k.add('scarf', g.scale(a, b, c), 0xffffff, x, h, z, {rz: .5 * (hash(s, x * 9, 74) - .5), fine: true}); };
  for (let q = 0; q < 7; q++) { const x = u - w / 2 + (q + .5) * w / 7, z = d + .128 + .014 * (q % 2), low = .14 + .14 * hash(q, 71), pos = [], uv = [], idx = [];
    for (const [r, [y, half]] of [[.95, .07], [.8, .086], [.48, .082], [low, .09]].entries()) for (let c = 0; c <= 3; c++) { const h = y + (r === 3 ? .045 * (hash(q, c, 75) - .5) : 0); pos.push((2 * c / 3 - 1) * half, h, r ? .016 * Math.sin(2.4 * c + q + r) : 0); uv.push((q % 6 + .03 + .94 * c / 3) / 8, h / STRIP); }
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const i = 4 * r + c; idx.push(i, i + 4, i + 1, i + 1, i + 4, i + 5); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); k.add('scarf', g, 0xffffff, x, 0, z, {fine: true});
    knot(q % 6, x, .945, d + .11, .078, .05, .062, 6); }
  for (let q = 0; q < 5; q++) knot([6, 3, 7, 1, 5][q], u - w / 2 + (q + .5) * w / 5, 1.15, d - .09, .122, .075, .085, 8);
  k.solid(u - w / 2 - .05, u + w / 2 + .05, d - .15, d + .2, undefined, 1.2);
}
// Sheaf of long pale poles leaning together, none quite straight, under a small white lace parasol.
function poles(k, u, d, h0 = 0, H = 1.95) {
  for (let q = 0; q < 14; q++) { const at = (i, spread) => (hash(q, i, 73) - .5) * spread, foot = [u + at(1, .42), h0, d + at(2, .24)], mid = [u + at(3, .26), h0 + H * (.42 + .2 * hash(q, 74)), d + at(4, .16)], head = [u + at(5, .34), h0 + H - .12 * hash(q, 75), d + at(6, .12)], tint = [0xd9c7a3, 0xc8b087, 0xe4d6b8][q % 3];
    k.bar('wood_paint', foot, mid, .014, tint, {sides: 4, fine: true}); k.bar('wood_paint', mid, head, .012, tint, {sides: 4, fine: true}); }
  k.add('cloth', new THREE.ConeGeometry(.34, .16, 10, 1, true), 0xf6f4ee, u, h0 + H + .02, d);
}
// Goods hung out on the wall about a door, `h` the peg they hang from: a dress on its hanger, a straw hat, a woven bag.
function ware(k, kind, u, h, tint, i, out = 0) {
  const d = .16 + .012 * (i % 3) + out;
  if (kind === 'dress') { dress(k, u, h, d, tint, i);
  } else if (kind === 'hat') { for (const [r, deep, out, c] of [[.19, .018, 0, tint], [.1, .09, .05, tint], [.104, .025, .02, 0x5a3b26]]) k.add('cloth', tube(r, r, deep, 16).rotateX(Math.PI / 2), c, u, h - .2, d + out, out ? near : {}); }
  else { k.add('cloth', box(.34, .3, .1), tint, u, h - .28, d); k.add('cloth', new THREE.TorusGeometry(.1, .012, 5, 12, Math.PI), 0x6b4a2e, u, h - .13, d); for (let q = 0; q < 4; q++) k.add('cloth', box(.345, .012, .005), 0x8a6a42, u, h - .4 + .07 * q, d + .053, near); }
}
// Upright roasting spit behind a counter: meat stacked on a rod, narrow at the foot, before its glowing elements.
function spit(k, u, h, d) {
  k.add('paint', box(.62, .8, .05), 0x2a2420, u, h + .4, d - .18); for (let i = 0; i < 4; i++) k.add('room', box(.48, .05, .02), 0xc2451f, u, h + .14 + .18 * i, d - .14);
  k.add('chrome', tube(.012, .012, .82, 8), 0xd5d8da, u, h + .4, d); k.add('chrome', tube(.24, .24, .03, 20), 0xb9bdc0, u, h, d);
  for (let i = 0; i < 9; i++) { const r = .09 + .009 * i; k.add('gloss', tube(r + .012, r - .008, .062, 14), [0x8a4522, 0xa35a2a, 0x6f3418][i % 3], u + .008 * (hash(i, 1, 81) - .5), h + .07 + .062 * i, d); }
}
// Smooth stone about an opening.
function surround(k, u, h, w, H, stone, b = .24) { for (const t of [-1, 1]) k.add('plaster', box(b, H, .13), stone, u + t * (w + b) / 2, h + H / 2, .005); k.add('plaster', box(w + 2 * b, b, .13), stone, u, h + H + b / 2, .005); }
// Dim room seen through an open door, a light over the lintel's bar.
function dusk(k, {u, h, w, H}, paint) {
  for (const [W, T, D, x, y, d] of [[w + .4, H + .2, .05, 0, H / 2, -2.4], [.05, H + .2, 2.1, -w / 2 - .18, H / 2, -1.35], [.05, H + .2, 2.1, w / 2 + .18, H / 2, -1.35], [w + .4, .05, 2.1, 0, H + .08, -1.35]]) k.add('room', box(W, T, D), 0x3b2a1e, u + x, h + y, d);
  k.add('terracotta', box(w + .4, .05, 2.4), 0x9a8a80, u, h - .01, -1.2); k.add('paint', box(w, .09, .1), paint, u, h + H - .5, -.2); k.add('glass', box(w, .42, .02), 0x1b2226, u, h + H - .24, -.22); for (const t of [-1, 1]) k.add('paint', box(.08, H, .1), paint, u + t * (w / 2 - .04), h + H / 2, -.2); lights.push(k.spot(u, h + H - .4, .5));
  // The room behind is not walked into.
  k.solid(u - w / 2, u + w / 2, -.3, -.2, undefined, H);
}
// Warm off-white of the mortar between the stones.
const MORTAR = 0xdbcfb6, LIMEWASH = 0xece8de;
/* Rubble in mortar on a wall of the frame, u from 0 to `width`, h from 0 to `tall`: angular stones from a fist to half a metre, close set, none in a row.
   `holes`: [u0, u1, h0, h1] left clear. `tints`: colours of the stones.
   `apart`: single stones set wide apart in white plaster instead. */
export function rubble(k, {width, tall, holes = [], tints, seed = 71, apart = false}) {
  // Laid out in a space taller than the wall, so that stones come out longer than high.
  const GAP = .036, FLAT = 1.35, H = tall * FLAT, gaps = holes.map(([a, b, c, d]) => [a, b, c * FLAT, d * FLAT]), stones = [], cell = new Map(), key = (u, h) => Math.floor(u * 2) + '_' + Math.floor(h * 2);
  const around = (u, h) => { const out = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push(...cell.get((Math.floor(u * 2) + i) + '_' + (Math.floor(h * 2) + j)) ?? []); return out; };
  const inside = (u, h) => gaps.some(([a, b, c, d]) => u > a - .04 && u < b + .04 && h > c - .04 && h < d + .04);
  // A pier too narrow for rubble is one dressed stone, as wide as what the frames leave.
  const sides = gaps.filter(g => g[2] < 1.2 * FLAT).sort((a, b) => a[0] - b[0]);
  sides.slice(1).forEach((g, i) => { const from = sides[i][1], wide = g[0] - from, top = Math.min(g[3], sides[i][3]) / FLAT; if (wide <= 0 || wide > .6) return;
    k.add('sandstone', box(wide, top, .03), sand(tints[0]), from + wide / 2, top / 2, .015); gaps.push([from, g[0], 0, top * FLAT]); });
  // Centres thrown large first, the small ones fill what is left.
  if (!apart) [.29, .18, .115, .075].forEach((r, pass) => { for (let n = 0, tries = Math.ceil(width * H / (r * r) * [.5, 1.2, 2, 3][pass]); n < tries; n++) {
    const u = width * hash(n, pass, seed), h = H * hash(n, pass + 9, seed), size = r * (.75 + .5 * hash(n, pass + 17, seed));
    if (inside(u, h) || around(u, h).some(q => Math.hypot(q.u - u, q.h - h) < .82 * (q.r + size))) continue;
    const q = {u, h, r: size}, at = key(u, h); stones.push(q); (cell.get(at) ?? cell.set(at, []).get(at)).push(q);
  } });
  stones.forEach((q, i) => {
    // The stone takes what lies nearer to it than to its neighbours, a joint apart, within the wall and clear of the openings.
    let P = Array.from({length: 7}, (_, v) => { const t = (v + .5 * hash(i, v, seed + 1)) * 2 * Math.PI / 7, R = q.r * (1.35 + .3 * hash(i, v, seed + 2)); return [q.u + R * Math.cos(t), q.h + R * Math.sin(t)]; });
    P = cut(cut(cut(cut(P, [-1, 0], 0), [1, 0], width), [0, -1], 0), [0, 1], H);
    for (const o of around(q.u, q.h)) { if (o === q) continue; const a = o.u - q.u, b = o.h - q.h, l = Math.hypot(a, b); if (l < 1) P = cut(P, [a, b], (o.u * o.u + o.h * o.h - q.u * q.u - q.h * q.h + q.r * q.r - o.r * o.r) / 2 - GAP * l / 2); }
    for (const [a, b, c, d] of gaps) { const off = [a - q.u, q.u - b, c - q.h, q.h - d], side = off.indexOf(Math.max(...off)); if (off[side] < q.r * 1.7) P = cut(P, ...[[[1, 0], a], [[-1, 0], -b], [[0, 1], c], [[0, -1], -d]][side]); }
    if (P.length < 3 || Math.abs(area(P)) < .003) return; P = P.map(([u, h]) => [u, h / FLAT]);
    // A broken face: the rim lies in the mortar, the face stands out unevenly.
    const c = P.reduce((m, p) => [m[0] + p[0] / P.length, m[1] + p[1] / P.length], [0, 0]), N = P.length, out = .016 + .02 * hash(i, 3, seed), pos = [], idx = [];
    for (const [f, d] of [[1, .004], [.86, out]]) P.forEach((p, v) => pos.push(c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f, d + (f < 1 ? .012 * (hash(i, v, seed + 3) - .5) : 0)));
    pos.push(c[0], c[1], out + .008);
    for (let v = 0; v < N; v++) { const a = v, b = (v + 1) % N; idx.push(a, b, a + N, b, b + N, a + N, a + N, b + N, 2 * N); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const flat = g.toNonIndexed(); flat.computeVertexNormals(); flat.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(flat.attributes.position.count * 2), 2));
    k.add('sandstone', flat, sand(tints[Math.floor(hash(i, 4, seed) * tints.length)]));
  });
  if (apart) bedded(k, {width, tall, gaps: holes, tints, seed});
  // The mortar behind them, open where the openings are.
  const sheet = new THREE.Shape([[0, 0], [width, 0], [width, tall], [0, tall]].map(p => new THREE.Vector2(...p)));
  for (const [a, b, c, d] of holes) sheet.holes.push(new THREE.Path([[a, c], [a, d], [b, d], [b, c]].map(([u, h]) => new THREE.Vector2(Math.min(width - .01, Math.max(.01, u)), Math.min(tall - .01, Math.max(.01, h))))));
  k.add('plaster', new THREE.ShapeGeometry(sheet), apart ? LIMEWASH : MORTAR, 0, 0, .004);
}
// Stones bedded in white plaster, in rough courses: wider than high, of uneven sizes, close together, some thinly limed over,
// the plaster drawn over their edges.
function bedded(k, {width, tall, gaps, tints, seed}) {
  const white = new THREE.Color(LIMEWASH), mesh = (pos, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const flat = g.toNonIndexed(); flat.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(flat.attributes.position.count * 2), 2)); return flat; };
  let i = 0;
  for (let row = 0, base = .02; base < tall - .08; row++) {
    const course = .15 + .17 * hash(row, 1, seed);
    for (let u = .14 * hash(row, 2, seed); u < width - .08; i++) {
      const wide = Math.min(width - u, .1 + .42 * hash(i, 3, seed) ** 1.4), joint = .01 + .05 * hash(i, 4, seed), high = course * (.55 + .75 * hash(i, 5, seed)), cu = u + wide / 2, ch = base + course / 2 + .13 * (hash(i, 6, seed) - .5); u += wide + joint;
      if (hash(i, 7, seed) < .08) continue;
      const small = wide < .2, corners = small ? 7 : 9;
      let P = Array.from({length: corners}, (_, v) => { const t = (v + .5 * hash(i, v, seed + 1)) * 2 * Math.PI / corners, c = Math.cos(t), e = Math.sin(t), R = .72 + .48 * hash(i, v, seed + 2), round = .65 + .35 * hash(i, 13, seed);
        return [cu + wide / 2 * R * Math.sign(c) * Math.abs(c) ** round, ch + high / 2 * R * Math.sign(e) * Math.abs(e) ** round]; });
      P = cut(cut(cut(cut(P, [-1, 0], 0), [1, 0], width), [0, -1], 0), [0, 1], tall);
      for (const [x0, x1, y0, y1] of gaps) { if (cu + wide / 2 < x0 || cu - wide / 2 > x1 || ch + high / 2 < y0 || ch - high / 2 > y1) continue; const off = [x0 - cu, cu - x1, y0 - ch, ch - y1], side = off.indexOf(Math.max(...off)); P = cut(P, ...[[[1, 0], x0], [[-1, 0], -x1], [[0, 1], y0], [[0, -1], -y1]][side]); }
      if (P.length < 3 || Math.abs(area(P)) < .004) continue;
      const c = P.reduce((m, p) => [m[0] + p[0] / P.length, m[1] + p[1] / P.length], [0, 0]), N = P.length, at = (p, f, d) => [c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f, d];
      const face = P.flatMap(p => at(p, .9, .009)), rim = [...P.flatMap(p => at(p, 1.04, .0045)), ...P.flatMap((p, v) => at(p, .68 + .24 * hash(i, v, seed + 8), .0115))];
      const limed = hash(i, 9, seed) < .3 ? .2 + .3 * hash(i, 10, seed) : 0;
      k.add('sandstone', mesh([...face, ...at(c, 1, .011)], P.flatMap((_, v) => [v, (v + 1) % N, N])), sand(new THREE.Color(tints[Math.floor(hash(i, 11, seed) * tints.length)]).lerp(white, limed)));
      if (!small) k.add('plaster', mesh(rim, P.flatMap((_, v) => { const w = (v + 1) % N; return [v, w, v + N, w, w + N, v + N]; })), LIMEWASH);
    }
    // Chips of stone lie between this course and the next.
    for (let u = .1 * hash(row, 14, seed), j = 0; u < width - .1; u += .14 + .3 * hash(row, j, seed + 3), j++) {
      const r = .022 + .03 * hash(row, j, seed + 4), cu = u + r, ch = base + course + .02;
      if (ch + r > tall || gaps.some(([x0, x1, y0, y1]) => cu + r > x0 && cu - r < x1 && ch + r > y0 && ch - r < y1)) continue;
      const chip = Array.from({length: 6}, (_, v) => { const t = (v + .6 * hash(row * 31 + j, v, seed + 5)) * Math.PI / 3, R = r * (.7 + .6 * hash(row * 31 + j, v, seed + 6)); return [cu + 1.3 * R * Math.cos(t), ch + R * Math.sin(t), .013]; });
      k.add('sandstone', mesh([...chip.flat(), cu, ch, .015], chip.flatMap((_, v) => [v, (v + 1) % 6, 6])), sand(new THREE.Color(tints[(row + j) % tints.length])));
    }
    base += course + .02 + .03 * hash(row, 12, seed);
  }
}
// Wooden gallery: a white slab on stone brackets, turned posts, a board with a zigzag along its foot.
function gallery(k, {u, h, w, deep, tint}, stone) {
  const wood = hex(tint, BROWN), side = (L, n) => { k.add('wood_paint', box(L, .08, .09), wood, L / 2, 1, 0); k.add('wood_paint', box(L, .24, .05), wood, L / 2, .16, 0); for (let i = 0; i < Math.round(L / .2); i++) k.add('wood_paint', box(.15, .02, .02), 0x4a2414, (i + .5) * .2, .17, .03, {rz: i % 2 ? .7 : -.7, fine: true}); const m = Math.round(L / .15); for (let i = 1; i < m; i++) { k.add('wood_paint', tube(.022, .022, .7, 6), wood, i * L / m, .63, 0); k.add('wood_paint', tube(.036, .036, .22, 6), wood, i * L / m, .6, 0, near); } for (let i = 0; i <= n; i++) k.add('wood_paint', box(.15, 1.1, .15), wood, i * L / n, .55, 0); };
  k.add('plaster', box(w + .1, .14, deep + .06), 0xffffff, u, h - .07, deep / 2); for (let i = 0; i < 5; i++) { const x = u - w / 2 + .3 + i * (w - .6) / 4; k.add('sandstone', box(.24, .16, deep * .8), stone, x, h - .22, deep * .4); k.add('sandstone', box(.24, .16, deep * .5), stone, x, h - .37, deep * .25); }
  k.sub(u - w / 2, h, deep - .06, 0, () => side(w, 2)); k.sub(u + w / 2, h, deep - .06, Math.PI / 2, () => side(deep - .06, 1)); k.sub(u - w / 2, h, 0, -Math.PI / 2, () => side(deep - .06, 1));
}
// Awning in one length: a slope of cloth, its hem cut in waves, the roller's arms below.
function awning(k, u, w, {h, deep, drop, tint}) {
  const cloth = hex(tint), a = Math.atan2(drop, deep), n = Math.round(w / .26), s = new THREE.Shape(); s.moveTo(-w / 2, .22); for (let i = 0; i <= 6 * n; i++) s.lineTo(-w / 2 + i * w / (6 * n), -.07 * Math.sin((i % 6) / 6 * Math.PI)); s.lineTo(w / 2, .22);
  k.add('cloth', box(w, .02, Math.hypot(deep, drop)), cloth, u, h - drop / 2, deep / 2, {rx: a}); k.add('cloth', new THREE.ShapeGeometry(s), cloth, u, h - drop - .2, deep); k.add('paint', tube(.05, .05, w, 8).rotateZ(Math.PI / 2), 0xf1efe8, u, h, .06); k.bar('paint', [u - w / 2, h - drop, deep], [u + w / 2, h - drop, deep], .025, 0xf1efe8);
  for (const t of [-1, 1]) k.bar('paint', [u + t * (w / 2 - .3), h - .1, .05], [u + t * (w / 2 - .3), h - drop - .03, deep - .04], .02, 0xe9e7e0, near);
}
// Lantern on an iron bracket.
function lantern(k, u, h) { k.add('paint', box(.07, .3, .03), IRON, u, h - .05, .02, near); k.bar('paint', [u, h - .1, .02], [u, h - .16, .22], .013, IRON, near); k.add('glass', tube(.085, .055, .24, 6), 0xf2e2bb, u, h, .22); k.add('paint', new THREE.ConeGeometry(.12, .1, 6), IRON, u, h + .17, .22); k.add('paint', tube(.06, .04, .04, 6), IRON, u, h - .14, .22, near); lights.push(k.spot(u, h, .35)); }
// Folding chair of slats and canvas; it looks towards -d.
function chair(k, wood, canvas) {
  for (const t of [-1, 1]) { const x = .27 * t; for (const [d, H] of [[-.21, .62], [.21, .86]]) k.add('wood_paint', box(.035, H, .035), wood, x, H / 2, d); k.add('wood_paint', box(.06, .03, .52), wood, x, .64, 0); k.add('wood_paint', box(.035, .035, .46), wood, x, .06, 0, near); k.add('wood_paint', box(.035, .035, .46), wood, x, .43, 0, near); for (const d of [-.17, .17]) k.add('wood_paint', box(.65, .035, .025), wood, 0, .25, d + .015 * t, {rz: .62 * t, fine: true}); }
  k.add('cloth', box(.52, .02, .4), canvas, 0, .43, 0); k.add('cloth', box(.56, .24, .025), canvas, 0, .78, .22);
}
// Ground under a point of the frame, over its level.
const rise = (k, u, d) => { const [x, y, z] = k.spot(u, 0, d); return ground(x, y) + PAVED - z; };
// Tables, chairs on all sides or on two, square parasols with the name on their hem.
function terrace(k, {tables = [], parasols = [], tint, wood, canvas, top}, name) {
  const [frame, seat, board, sail] = [hex(wood), hex(canvas), hex(top), hex(tint)];
  tables.forEach(([u, d, sides], i) => k.sub(u, rise(k, u, d), d, sides ? 0 : .3 * (hash(i, 7, 62) - .5), () => {
    k.add('wood_paint', box(.76, .035, .76), board, 0, .74, 0); k.add('paint', tube(.03, .03, .7, 8), IRON, 0, .37, 0); k.add('paint', box(.5, .03, .06), IRON, 0, .03, 0, near); k.add('paint', box(.06, .03, .5), IRON, 0, .03, 0, near); k.solid(-.36, .36, -.36, .36, undefined, .8);
    for (const q of sides ? [1, 3] : [0, 1, 2, 3]) if (sides || hash(i, q, 63) < .88) k.sub(0, 0, 0, q * Math.PI / 2 + .3 * (hash(i, q, 64) - .5), () => k.sub(0, 0, .7, 0, () => chair(k, frame, seat)));
  }));
  for (const [u, d] of parasols) k.sub(u, rise(k, u, d), d, 0, () => {
    const w = 3.1, r = w * Math.SQRT1_2; k.bar('paint', [0, 0, 0], [0, 2.95, 0], .035, 0xd9d6cc, {sides: 8}); k.add('cloth', new THREE.ConeGeometry(r, .6, 4, 1, true).rotateY(Math.PI / 4), sail, 0, 2.8, 0); k.add('cloth', new THREE.CylinderGeometry(r, r, .24, 4, 1, true).rotateY(Math.PI / 4), sail, 0, 2.38, 0); k.add('concrete', box(.6, .1, .6), 0xffffff, 0, .05, 0); k.solid(-.08, .08, -.08, .08, undefined, 2.2);
    for (let q = 0; q < 4; q++) { k.bar('paint', [0, 3.05, 0], [r * Math.sin(q * Math.PI / 2 + Math.PI / 4), 2.5, r * Math.cos(q * Math.PI / 2 + Math.PI / 4)], .012, 0xd9d6cc, near); k.sub(0, 0, 0, q * Math.PI / 2, () => write(k, name, '#5b554a', 0, 2.38, w / 2 + .01, .24)); }
  });
}
