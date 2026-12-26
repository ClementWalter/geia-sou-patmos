// The bar room of the cafe Petrino, seen on photographs: white plastered walls where single stones show, a bar with its bottles, stairs to a mezzanine, two iron chandeliers, director's chairs. The floor was not seen: plain warm stone slabs.
import * as THREE from 'three';
import {hash, V} from './world.js';
import {cast, coat} from './solids.js';
import {B3, CY} from './parts.js';
import {fading} from './fade.js';
import {Kit} from './build.js';
import {light} from './sky.js';
import {indoors} from './indoors.js';
import {rubble} from './shops.js';
import index from '../assets/tex/index.js';

const soft = coat.clone(); soft.onBeforeCompile = coat.onBeforeCompile; soft.name = 'cafe'; fading(soft);
const WOOD = 0x593321, DARK = 0x2c1a11, IRON = 0x3a3b3d, GLASS = [0x5a2c0e, 0x6b3410, 0x23482a, 0x2f5d3a, 0xc4d6d8, 0xd5e2e2];
// Shapes of bottle: [radius, height of the body, of the neck, sides]: wine, a square spirit, a squat one, a tall slim one.
const SHAPES = [[.034, .16, .08, 9], [.041, .15, .04, 4], [.046, .11, .045, 10], [.026, .18, .08, 8]];
const SMALL = .8;
// Over the bar: the cages' places from its left end, and their height.
const CAGES = [.55, 1.65, 2.75], HUNG = 2.3;
const CANVAS = 0xe6dcc3, LIMEWASH = 0xece8de, ARCH = '#55534f', BOARDS = 0x6b4b36, BEAM = 0x2a1a11, SLABS = [0xb29c7e, 0xae9879], JOINT = 0x8e7a60;
// Tint that brings the grain of sandstone to a colour on the whole.
const sand = s => { const c = new THREE.Color(s), m = index.sandstone.mean; return new THREE.Color(c.r / m[0], c.g / m[1], c.b / m[2]); };

// What shines of itself: candle flames, the strips under the shelves and the glow behind the bottles.
const glow = fading(new THREE.MeshBasicMaterial({vertexColors: true})); glow.color.setScalar(1.5);
// The opening of the ceiling over the landing: from, to along the front, and how far it comes out of the back wall.
const WELL = [-1.55, .15, .95];

// The splashback's tiles, sixteen centimetres each: a cream star of eight points on brown, drawn here.
function tiles(wide, high) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const star = (r, col) => { g.fillStyle = col; for (const t of [0, Math.PI / 4]) { g.save(); g.translate(64, 64); g.rotate(t); g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); } };
  g.fillStyle = '#3f2617'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#d9c9a4'; for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128]]) { g.beginPath(); g.arc(x, y, 24, 0, 7); g.fill(); }
  star(44, '#f1e7cc'); star(24, '#1b1512'); star(9, '#d39b45');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(wide / .16, high / .16);
  return new THREE.Mesh(new THREE.PlaneGeometry(wide, high), fading(new THREE.MeshStandardMaterial({map: t, roughness: .35})));
}

// Warm light thrown on what lies behind: a sheet that only adds, shaded from vertex to vertex, fainter by day.
const veil = fading(new THREE.MeshBasicMaterial({vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false})), AMBER = new THREE.Color(0xffb060);
function thrown(geo, share) {
  const p = geo.attributes.position, c = [];
  for (let i = 0; i < p.count; i++) { const k = share(p.getX(i), p.getY(i)); c.push(AMBER.r * k, AMBER.g * k, AMBER.b * k); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); const m = new THREE.Mesh(geo, veil); m.onBeforeRender = () => veil.color.setScalar(.45 + .55 * Math.max(light.night, light.sunset)); return m;
}
// A round pool of radius r, brightest in its middle; a band w by h, brightest along its upper edge.
const pool = (r, strength) => thrown(new THREE.RingGeometry(0, r, 40, 10), (x, y) => strength * Math.max(0, 1 - (x * x + y * y) / (r * r)) ** 2);
const band = (w, h, strength) => thrown(new THREE.PlaneGeometry(w, h, 1, 8), (x, y) => strength * ((y + h / 2) / h) ** 2);

// A director's chair of reddish wood and cream canvas, its sitter looking towards -z.
function chair(put, x, z, turn) {
  const c = Math.cos(turn), s = Math.sin(turn), at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  const add = (g, col, kind, u, y, v) => { const [X, Z] = at(u, v); put(g, col, kind, X, y, Z, 0, turn); };
  for (const t of [-.25, .25]) { for (const [v, H] of [[-.2, .62], [.2, .86]]) add(B3(.035, H, .035), 0x7c4b31, 'wood', t, H / 2, v); add(B3(.055, .03, .5), 0x7c4b31, 'wood', t, .63, 0); }
  add(B3(.5, .02, .4), CANVAS, 'cloth', 0, .43, 0); add(B3(.52, .22, .02), CANVAS, 'cloth', 0, .76, .2);
}

/* The room as a group on the axes of its front: x along it, y up from the floor, z out to the street. `P` is the plan of roomplan.petrino. */
export function furnishCafe(P, tints) {
  const g = new THREE.Group(), parts = [], put = (...p) => parts.push(p), warm = {at: [], warm: {value: 0}, made: new Map()}, lit = [], shine = (geo, col, x, y, z) => lit.push([geo, col, 'matte', x, y, z]), [u0, u1, w, depth] = P.room, C = P.ceiling - P.floor, mid = (u0 + u1) / 2, W = u1 - u0, D = depth - w;
  // Shell: textured as the front outside, in the frame of the door.
  const shell = new THREE.Group(), k = new Kit(), add = (name, geo, tint, x, y, z, o) => k.add(name, geo, tint, x, y, z, o), box3 = (name, W2, H, D2, tint, x, y, z) => add(name, new THREE.BoxGeometry(W2, H, D2), tint, x, y, z);
  k.at(...P.door, P.floor, Math.atan2(P.d[1], P.d[0]), () => {
    // Grey stone slabs in rows of uneven lengths over their darker joints.
    box3('plaster', W, .03, D, JOINT, mid, -.025, -(w + depth) / 2);
    for (let row = 0, v = w; v < depth - .05; row++) { const d = Math.min(depth - v, .5 + .2 * hash(row, 1, 57)); for (let n = 0, u = u0; u < u1 - .05; n++) { const long = Math.min(u1 - u, .55 + .5 * hash(row, n, 58)); box3('plaster', long - .014, .03, d - .014, SLABS[Math.floor(hash(row, n, 59) * SLABS.length)], u + long / 2, -.015, -(v + d / 2)); u += long; } v += d; }
    // Boards and beams, open over the stair's landing into a dark well.
    const [h0, h1, out] = WELL, back = depth - out;
    for (const [a, b, far] of [[u0, h0, depth], [h0, h1, back], [h1, u1, depth]]) box3('wood_paint', b - a, .06, far - w, BOARDS, (a + b) / 2, C + .03, -(w + far) / 2);
    for (let v = w + .5; v < depth; v += 1.1) for (const [a, b] of v > back - .1 ? [[u0, h0], [h1, u1]] : [[u0, u1]]) box3('wood_paint', b - a, .13, .15, BEAM, (a + b) / 2, C - .06, -v);
    for (const x of [h0, h1]) box3('wood_paint', .05, .8, out, DARK, x, C + .4, -(back + depth) / 2);
    for (const v of [back, depth]) box3('wood_paint', h1 - h0, .8, .05, DARK, (h0 + h1) / 2, C + .4, -v);
    box3('wood_paint', h1 - h0, .05, out, DARK, (h0 + h1) / 2, C + .8, -(back + depth) / 2);
    // Walls as the front outside, each in a frame turned into the room.
    // The sizes a little smaller than outside.
        const lay = (x, z, turn, width, seed, holes = []) => k.sub(x, 0, z, turn, () => { const old = k.frame; k.frame = old.clone().multiply(new THREE.Matrix4().makeScale(SMALL, SMALL, SMALL)); rubble(k, {width: width / SMALL, tall: C / SMALL, holes: holes.map(h => h.map(v => v / SMALL)), tints, seed, apart: true}); k.frame = old; });
    lay(u0, -depth, 0, W, 37); lay(u0, -w, Math.PI / 2, D, 11); lay(u1, -depth, -Math.PI / 2, D, 23);
    lay(u1, -w, Math.PI, W, 53, P.openings.filter(([a, b]) => b > u0 && a < u1).map(([a, b, sill, top]) => [u1 - b, u1 - a, sill, top]));
    // Cheeks and thresholds of the openings.
    for (const [a, b, sill, top] of P.openings) { for (const x of [a, b]) box3('plaster', .02, top - sill, w, LIMEWASH, x, (sill + top) / 2, -w / 2); box3('plaster', b - a, .03, w, SLABS[0], (a + b) / 2, sill - .015, -w / 2); }
    // A dark grey stone arch on each side wall: dressed stones that touch, on two jambs.
    const R = 1.3, K = .85, N = 13, arc = Math.PI / N;
    for (const x of [u0 + .11, u1 - .11]) { const z = -(w + D * .45), tint = sand(ARCH);
      for (let q = 0; q < N; q++) { const t = (q + .5) * arc, len = Math.hypot(R * Math.sin(t), R * K * Math.cos(t)) * arc; add('sandstone', new THREE.BoxGeometry(.13, .3, len * .98), tint, x, 1.15 + R * K * Math.sin(t), z - R * Math.cos(t), {rx: Math.atan2(-K * Math.cos(t), Math.sin(t))}); }
      for (const e of [-R, R]) for (let q = 0; q < 3; q++) box3('sandstone', .13, .375, .3, tint, x, .19 + q * .383, z + e); }
    { const [a, b] = P.things.bar, x = (a + b) / 2, half = (b - a) / 2 + .08, up = 1.1, n = 17, tint = sand(ARCH);
      for (let q = 0; q < n; q++) { const t = (q + .5) * Math.PI / n, long = Math.hypot(half * Math.sin(t), up * Math.cos(t)) * Math.PI / n; add('sandstone', new THREE.BoxGeometry(long * .98, .2, .1), tint, x - half * Math.cos(t), 1.82 + up * Math.sin(t), -depth + .07, {rz: Math.atan2(up * Math.cos(t), half * Math.sin(t))}); } }
  });
  k.build(shell, 'cafe');
  // The bar: thick dark top over small carved panels, a warm strip under its lip.
  { const [a, b, v0, v1, H] = P.things.bar, x = (a + b) / 2, z = -(v0 + v1) / 2; put(B3(b - a, H - .1, v1 - v0 - .1), WOOD, 'wood', x, (H - .1) / 2, z); put(B3(b - a + .1, .1, v1 - v0 + .1), DARK, 'wood', x, H - .05, z);
    for (let k = 0; k < 8; k++) for (let j = 0; j < 3; j++) put(B3((b - a) / 8 - .08, .24, .02), 0x6e4128, 'wood', a + (k + .5) * (b - a) / 8, .2 + j * .27, -v0 + .06);
    shine(B3(b - a - .1, .012, .015), 0xe8b275, x, H - .106, -v0 + .075);
    { const m = band(b - a - .1, .42, .68); m.position.set(x, H - .32, -v0 + .073); g.add(m); }
    // Patterned splashback; shelves of bottles up the wall under a stone arch, each lit from beneath, a small window in their middle.
    const splash = tiles(b - a, .46); splash.position.set(x, 1.3, -depth + .05); g.add(splash);
    for (let r = 0; r < 4; r++) { const y = 1.53 + r * .33, half = (b - a) / 2 - [0, 0, .2, .55][r];
      for (const [from, to] of r === 1 || r === 2 ? [[x - half, x - .4], [x + .4, x + half]] : [[x - half, x + half]]) { const long = to - from, mid = (from + to) / 2, n = Math.round(long / .105);
        put(B3(long, .03, .22), DARK, 'wood', mid, y, -depth + .14); shine(B3(long - .04, .012, .012), 0xe8b275, mid, y - .02, -depth + .245); const m = band(long - .04, .27, .83); m.position.set(mid, y - .15, -depth + .065); g.add(m);
        for (let k = 0; k < n; k++) if (hash(k, r, 91) < .92) { const [rad, body, neck, sides] = SHAPES[Math.floor(hash(k, r, 92) * SHAPES.length)], X = from + (k + .5) * long / n, Z = -depth + .15, top = y + .015 + body;
          put(CY(rad, rad, body, sides), GLASS[Math.floor(hash(k, r, 93) * GLASS.length)], 'glass', X, y + .015 + body / 2, Z, 0, sides === 4 ? Math.PI / 4 : 0); put(CY(.011, rad * .8, .025, sides), 0x2a2018, 'glass', X, top + .012, Z); put(CY(.011, .012, neck, 6), 0x221c18, 'matte', X, top + .024 + neck / 2, Z);
          if (hash(k, r, 94) < .5) put(CY(rad + .002, rad + .002, body * .4, sides), 0xe8dfc8, 'matte', X, y + .015 + body * .45, Z, 0, sides === 4 ? Math.PI / 4 : 0); } } }
    { const y = 2.18, Z = -depth + .1; shine(B3(.6, .6, .01), 0xbcd4e6, x, y, Z - .03); for (const o of [-.31, 0, .31]) put(B3(.05, .66, .05), DARK, 'wood', x + o, y, Z); for (const o of [-.31, 0, .31]) put(B3(.67, .05, .05), DARK, 'wood', x, y + o, Z); }
    // The espresso machine at the left end, its working face to the room: two heads with their handles over a drip tray.
    { const m = a + .46, steel = 0xcfd2d4; put(B3(.68, .42, .2), steel, 'steel', m, H + .21, z - .11); for (const o of [-.32, .32]) put(B3(.04, .42, .22), steel, 'steel', m + o, H + .21, z + .09);
      put(B3(.68, .1, .22), steel, 'steel', m, H + .37, z + .09); put(B3(.6, .28, .01), 0x55595e, 'steel', m, H + .18, z - .005); put(B3(.68, .05, .24), steel, 'steel', m, H + .025, z + .1); put(B3(.56, .008, .18), IRON, 'steel', m, H + .054, z + .12);
      for (const o of [-.15, .15]) { put(CY(.058, .052, .07, 12), 0xeef0f2, 'enamel', m + o, H + .285, z + .13); put(CY(.05, .042, .03, 12), 0x8a8f94, 'steel', m + o, H + .235, z + .13); put(B3(.035, .035, .16), 0x14120f, 'matte', m + o, H + .235, z + .25); put(CY(.042, .032, .075, 10), 0xfbf8f0, 'enamel', m + o, H + .096, z + .15); }
      put(CY(.008, .008, .2, 5), 0xeef0f2, 'enamel', m + .26, H + .2, z + .13); for (let k = 0; k < 5; k++) put(CY(.048, .036, .085, 10), 0xfbf8f0, 'enamel', m - .24 + k * .12, H + .463, z + .1);
      for (const o of [-.06, .06]) put(CY(.022, .022, .012, 10), 0xf3ede0, 'matte', m + o, H + .37, z + .205, Math.PI / 2); }
    for (let k = 0; k < 3; k++) put(CY(.05, .08, .14, 10), 0xb5683a, 'steel', b - .25 - k * .2, H + .07, z); for (let k = 0; k < 5; k++) { const x2 = a + .55 + k * .55; put(B3(.05, .66, .05), IRON, 'steel', x2, .34, -v0 + .45); put(B3(.34, .05, .34), 0xb08250, 'leather', x2, .69, -v0 + .45); put(B3(.34, .22, .04), 0xb08250, 'leather', x2, .86, -v0 + .62); }
  }
  // An open wooden flight against the back wall, rising over the end of the bar to a landing under the ceiling's opening.
  { const n = 10, foot = u1 - .2, head = -.72, rise = .24, run = (foot - head) / n, z = -depth + .43, front = -depth + .84, slope = Math.atan2(n * rise, foot - head), len = Math.hypot(n * rise, foot - head), mid = (foot + head) / 2;
    for (let k = 0; k < n; k++) { const x = foot - (k + .5) * run, y = rise * (k + 1); put(B3(run + .05, .05, .8), WOOD, 'wood', x, y - .025, z); put(CY(.02, .02, .74, 6), WOOD, 'wood', x, y + .37, front); }
    for (const v of [front, -depth + .05]) put(B3(len, .16, .05), DARK, 'wood', mid, n * rise / 2, v, 0, 0, -slope);
    put(B3(len, .06, .07), DARK, 'wood', mid, n * rise / 2 + .76, front, 0, 0, -slope);
    put(B3(.7, .08, .84), WOOD, 'wood', head - .35, n * rise - .04, z); for (const x of [head - .06, head - .36, head - .66]) put(CY(.02, .02, .62, 6), WOOD, 'wood', x, n * rise + .31, front); put(B3(.72, .06, .07), DARK, 'wood', head - .35, n * rise + .62, front); }
  // Three large birdcage chandeliers, lit, over the bar; the light they throw on the ceiling and on the counter.
  { const [a, , v0, v1, H] = P.things.bar, z = -(v0 + v1) / 2 + .15, iron = 0x8d877b, y = HUNG;
    for (const o of CAGES) { const x = a + o; put(CY(.009, .009, C - y - .36, 5), iron, 'steel', x, (C + y + .36) / 2, z); for (const h of [-.36, .1, .36]) put(new THREE.TorusGeometry(h > .2 ? .22 : .34, .016, 4, 18).rotateX(Math.PI / 2), iron, 'steel', x, y + h, z);
      for (let k = 0; k < 8; k++) { const q = k * Math.PI / 4; put(CY(.011, .011, .48, 4), iron, 'steel', x + .34 * Math.cos(q), y - .13, z + .34 * Math.sin(q)); put(CY(.011, .011, .29, 4), iron, 'steel', x + .28 * Math.cos(q), y + .23, z + .28 * Math.sin(q), .42 * Math.sin(q), 0, -.42 * -Math.cos(q)); }
      for (let k = 0; k < 7; k++) { const q = k * Math.PI / 3, r = k < 6 ? .19 : 0, X = x + r * Math.cos(q), Z = z + r * Math.sin(q), Y = y - .1 + (k < 6 ? 0 : .14); put(CY(.016, .016, .17, 6), 0xf6efdd, 'enamel', X, Y - .08, Z); shine(new THREE.SphereGeometry(.023, 8, 6).scale(1, 1.8, 1), 0xffb948, X, Y + .04, Z); }
      const down = pool(.55, .3); down.rotation.x = -Math.PI / 2; down.position.set(x, H + .012, z - .1); g.add(down); warm.at.push(V(...P.at(a + o, (v0 + v1) / 2 - .15), P.floor + y)); } }
  // The mirror in its dark frame and the rusty star sign, on the back wall above the stair's rail.
  { const B = -depth + .09, X = u1 - .7; put(B3(.7, .95, .06), DARK, 'wood', X, 2.25, B); put(B3(.54, .79, .03), 0x8fa0a8, 'chrome', X, 2.25, B + .035);
    const x = u1 - 1.5; put(CY(.24, .24, .03, 24), 0x8d3b22, 'matte', x, 2.52, B, Math.PI / 2); for (let k = 0; k < 5; k++) put(B3(.04, .32, .012), 0xd9c9b0, 'matte', x, 2.52, B + .025, 0, 0, k * Math.PI / 5); }
  // Low round tables inside, a chair on each side.
  for (const [a, b, v0, v1] of [P.things.front, P.things.rear]) { const x = a + .45, z = -(v0 + v1) / 2; put(CY(.34, .34, .05, 20), 0x6e4a2c, 'wood', x, .72, z); put(CY(.03, .03, .7, 8), IRON, 'steel', x, .36, z); put(CY(.2, .2, .03, 14), IRON, 'steel', x, .03, z); chair(put, x + .9, z, -Math.PI / 2); chair(put, x, z + .6, 0); }
    // Four small round tables along the far wall, a chair at each.
  { const [, b, v0, v1] = P.things.far; for (let k = 0; k < 4; k++) { const x = b - .32, z = -(v0 + .3 + k * (v1 - v0 - .6) / 3); put(CY(.27, .27, .04, 18), 0x8a4a26, 'wood', x, .72, z); put(CY(.025, .025, .7, 8), IRON, 'steel', x, .36, z); put(CY(.17, .17, .03, 14), IRON, 'steel', x, .03, z); chair(put, x - .66, z, Math.PI / 2); if ((v1 - v0 - .6) / 3 > 1.2) chair(put, x, z + .6, 0); } }
  const solid = new THREE.Mesh(cast(parts), soft); solid.receiveShadow = true; g.add(solid);
  g.position.copy(V(...P.door, P.floor)); g.rotation.y = Math.atan2(P.d[1], P.d[0]); shell.add(g);
  // Warmer as it gets dark: the strength follows the night.
  solid.onBeforeRender = () => { warm.warm.value = .15 + 1.2 * Math.max(light.night, light.sunset); };
  indoors(shell, warm); g.add(new THREE.Mesh(cast(lit), glow)); return shell;
}
