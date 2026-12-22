// Houses, chapels, the monastery, the windmills, Kalikatsou, piers and boats.
import * as THREE from 'three';
import {world, V, ground, shore, addSolid, blocked, hash, inPoly, ramp, WATER, NOISE, roadTexture, town, rocky} from './world.js';
import {buildTufts} from './plants.js';
import {light} from './sky.js';
import {DECK, hull, quays, buildPort} from './port.js';
import {facades, fieldstone, masonry, tiles, relief, texture, CELL, COLS, ROWS, STOREY, PLAIN, LIT} from './textures.js';

const lam = (color, more) => new THREE.MeshLambertMaterial({color, ...more});
const [day, night] = facades(), coats = texture(relief(), false); coats.channel = 1;
export const wallMat = lam(0xffffff, {map: day, emissiveMap: night, emissive: 0xffffff, emissiveIntensity: 0, bumpMap: coats, bumpScale: .3, vertexColors: true});
// Limewash: faint stains, lumps lit by the sky from above even in the shade, and the light white walls throw at one another.
wallMat.onBeforeCompile = sh => {
  sh.fragmentShader = NOISE + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  // Lumpy on the old walls of Chora (upper half of the sheet), smoother elsewhere, none on joinery and stone frames.
  float wash = smoothstep(.55, .85, sampledDiffuseColor.b) * (vMapUv.y > .5 ? 1.0 : .3), lift = texture2D(bumpMap, vBumpMapUv).r - texture2D(bumpMap, vBumpMapUv + vec2(.0025, .0065)).r;
  diffuseColor.rgb *= mix(vec3(.93, .915, .885), vec3(1.0), smoothstep(.15, .6, nn(vBumpMapUv * vec2(4.1, 1.7)) * .6 + nn(vBumpMapUv * vec2(17.0, 6.0)) * .4));`)
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= vec3(1.04, 1.02, 1.0) * clamp(1.0 + 1.1 * lift * wash, .6, 1.25);')
    .replace('#include <normal_fragment_maps>', 'normal = perturbNormalArb(-vViewPosition, normal, dHdxy_fwd() * wash, faceDirection);');
};
const rubble = texture(masonry([[158, 142, 118], [128, 120, 110], [176, 158, 130], [112, 106, 100], [148, 130, 106], [138, 130, 118]], '#8d8170')), clay = texture(tiles());
const plaster = lam(0xfbfaf5, {side: THREE.DoubleSide}), stone = lam(0xffffff, {map: rubble, side: THREE.DoubleSide}), dark = lam(0x2a2a28), tile = lam(0xffffff, {map: clay, side: THREE.DoubleSide});
const lamps = [], glow = lam(0xffe2b0, {emissive: 0xffb45c, emissiveIntensity: 0});
export const nightWindows = () => { wallMat.emissiveIntensity = 1.4 * ramp(.25, .8, light.night); for (const m of lamps) m.emissiveIntensity = wallMat.emissiveIntensity; glow.emissiveIntensity = 3 * ramp(.1, .6, light.night); };

const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
const shade = g => g.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
// One mesh from coloured parts [geometry, colour, x, y, z, rotation about x, y, z].
function bake(parts) {
  const p = [], n = [], uv = [], c = [], i = [], o = new THREE.Object3D(), k = new THREE.Color(); o.rotation.order = 'YXZ';
  for (const [geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of parts) { const g = geo.clone(), at = p.length / 3; o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.updateMatrix(); g.applyMatrix4(o.matrix); k.set(color); p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); uv.push(...(g.attributes.uv?.array ?? new Float32Array(2 * g.attributes.position.count))); for (let q = 0; q < g.attributes.position.count; q++) c.push(k.r, k.g, k.b); if (g.index) g.index.array.forEach(v => i.push(at + v)); else for (let q = 0; q < g.attributes.position.count; q++) i.push(at + q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(i); return g;
}
const painted = lam(0xffffff, {vertexColors: true, side: THREE.DoubleSide}), B3 = (w, h, d) => new THREE.BoxGeometry(w, h, d), CY = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);

// Chapel dress over its nave, as parts for the chunk: a dome on its drum, tiled or limed, a cross and a bell under its arch on the west front.
function chapelTop(b, roof, bits, clayed) {
  const [dx, dy] = b.pts.reduce((best, p, i) => { const q = b.pts[(i + 1) % b.pts.length], v = [q[0] - p[0], q[1] - p[1]]; return Math.hypot(...v) > Math.hypot(...best) ? v : best; }, [0, 0]);
  const a = Math.atan2(dy, dx), L = Math.hypot(dx, dy), W = Math.min(L, area(b.pts) / L), r = Math.min(3, .36 * W), side = Math.cos(a) > 0 ? -1 : 1, clad = hash(b.x, b.y) < .45, h = r * (clad ? .9 : .5), lime = 0xfbfaf5, iron = 0x2a2a28;
  const put = (list, geo, color, x, y, z, ry = 0) => list.push([geo, color, b.x + x * Math.cos(a) + z * Math.sin(a), roof + y, -b.y - x * Math.sin(a) + z * Math.cos(a), 0, a + ry]);
  put(bits, CY(r, r, h, 24), lime, 0, h / 2, 0);
  if (clad) put(clayed, DOME.clone().scale(r, r, r), 0xffffff, 0, h, 0); else { put(bits, new THREE.SphereGeometry(r * 1.04, 18, 8, 0, 7, 0, Math.PI / 2), lime, 0, h, 0); for (let k = 0; k < 6; k++) { const t = k * Math.PI / 3; put(bits, B3(.3, h * .7, .06), iron, r * Math.sin(t), h / 2, r * Math.cos(t), t); } }
  const top = h + r * (clad ? .82 : 1.04), X = side * (L / 2 - .3), stone = clad ? 0x9a9184 : iron, k = clad ? .14 : .07;
  for (const [w, t, d, c, x, y, z] of [[k, .8, k, stone, 0, top + .35, 0], [.46, k, k, stone, 0, top + .48, 0], [.35, 1.5, .28, lime, X, .75, -.6], [.35, 1.5, .28, lime, X, .75, .6], [.4, .3, 1.7, lime, X, 1.6, 0]]) put(bits, B3(w, t, d), c, x, y, z);
  put(bits, CY(.1, .24, .36), 0x8a6a2c, X, 1.12, 0);
}
const DOME = new THREE.LatheGeometry([[1.16, 0], [1.02, .16], [.8, .4], [.5, .64], [.2, .78], [0, .82]].map(q => new THREE.Vector2(...q)), 28); { const u = DOME.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * 3, u.getY(k) * .7); }

const lantern = [[B3(.05, .05, .42), 0x1c1b19, 0, .3, .2], [B3(.05, .3, .05), 0x1c1b19, 0, .2, .02], [new THREE.ConeGeometry(.19, .13, 4), 0x1c1b19, 0, .23, .4, 0, Math.PI / 4], [B3(.2, .03, .2), 0x1c1b19, 0, -.14, .4]], bulb = [[CY(.1, .07, .28, 4), new THREE.Color(16, 13, 9), 0, 0, .4, 0, Math.PI / 4]];
const pot = [[CY(.24, .16, .42), 0xa8644a, 0, .21, 0], [CY(.27, .27, .06), 0xa8644a, 0, .42, 0]];
// Parts turned by a about the vertical, scaled by k, and moved to a spot.
const placed = (parts, x, y, z, a = 0, k = 1) => parts.map(([geo, c, u, v, w, , t = 0]) => [k === 1 ? geo : geo.clone().scale(k, k, k), c, x + k * (u * Math.cos(a) + w * Math.sin(a)), z + k * v, -y + k * (w * Math.cos(a) - u * Math.sin(a)), 0, a + t]);
export const lights = [];
const LIME = [[1, 1, 1], [1, .99, .95], [.97, .985, 1], [1, .97, .9]], STONES = [[.42, .34, .24], [.32, .28, .22], [.56, .42, .26]], ROOFS = [[.6, .57, .51], [.42, .41, .39], [.68, .64, .57], [.84, .83, .8], [.52, .49, .44], [.88, .87, .84]];
const IRON = [.02, .03, .035], WOOD = [.2, .13, .075], REED = [.42, .32, .19];
// Is this house of Chora, or of a village street built like it?
const old = b => Math.hypot(b.x + 1300, b.y + 1620) < 430;

// Merged houses of a chunk, with what hangs on their walls; `flowers` receives the climbing plants.
export function buildHouses(c) {
  // `fine`: joinery, lanterns and pots, drawn near the walker only.
  const sheet = () => ({p: [], n: [], uv: [], uv1: [], c: [], i: []}), wall = sheet(), fine = sheet(), tiled = {p: [], n: [], uv: [], i: []}, group = new THREE.Group(), hang = [], pots = [], bits = [], clayed = []; c.flowers = [];
  const quad = (B, pts, n, uvs, tint) => {
    const at = B.p.length / 3, up = Math.abs(n[2]) > .7;
    pts.forEach(([x, y, z], k) => { B.p.push(x, z, -y); B.n.push(n[0], n[2], -n[1]); B.uv.push(...uvs[k]); if (B.c) { B.c.push(...tint); B.uv1.push((up ? x : x * -n[1] + y * n[0]) / 3.4, (up ? y : z) / 3.4); } });
    B.i.push(at, at + 1, at + 2, at, at + 2, at + 3);
  };
  const rough = [.6, .6, .601, .601].map((v, k) => [PLAIN[k % 3 ? 1 : 0], v]), smooth = rough.map(([u, v]) => [u, v - .5]); let blank;
  // Upright block on four corners, counter-clockwise from above.
  const prism = (C, z0, z1, col) => { const B = z1 - z0 < 1.4 ? fine : wall; C.forEach((q, i) => { const r = C[(i + 1) % 4], l = Math.hypot(r[0] - q[0], r[1] - q[1]); quad(B, [[...q, z0], [...r, z0], [...r, z1], [...q, z1]], [(r[1] - q[1]) / l, (q[0] - r[0]) / l, 0], blank, col); }); quad(B, C.map(q => [...q, z1]), [0, 0, 1], blank, col); quad(B, [...C].reverse().map(q => [...q, z0]), [0, 0, -1], blank, col); };
  world.houses.forEach((b, s) => {
    if (Math.floor(b.x / world.chunk) !== c.cx || Math.floor(b.y / world.chunk) !== c.cy || b.skip) return;
    const {low, roof} = b, seed = b.of ?? s + 9000, chora = old(b), size = area(b.pts), hip = !b.church && !b.of && !b.arch && !b.part && b.pts.length === 4 && hash(seed, 60) < (chora ? .04 : .12), PAR = b.church || hip ? .1 : .3 + .6 * hash(seed, 61);
    blank = chora || b.church ? rough : smooth;
    const tint = b.church ? LIME[0] : !chora && hash(seed, 4) < .07 ? [[1, .88, .66], [.98, .8, .66], [.95, .93, .86]][Math.floor(hash(seed, 6) * 3)] : LIME[Math.floor(hash(seed, 5) * 4)];
    const rock = STONES[Math.floor(hash(seed, 7) * 3)], quoins = chora && !b.church && !b.arch && hash(seed, 8) < .16, course = chora && !b.church && hash(seed, 9) < .14, bare = chora && !b.church && !b.arch && hash(seed, 10) < .03, cornice = !b.church && hash(seed, 11) < (chora ? .08 : .3), coat = bare ? rock.map(v => v * 1.7) : tint;
    // One joinery for the whole house.
    const G = chora ? 0 : 2, pick = (r, door, k) => { const D = ROWS[r], q = hash(seed, 12 + r + (door ? 7 : 0)) * 97 + (hash(s, k, 13) < .16 ? 1 + Math.floor(hash(s, k, 14) * 5) : 0) | 0; return door ? q % D : D + q % (COLS - D); };
    const walls = b.pts.map((p, k) => { const q = b.pts[(k + 1) % b.pts.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); }), free = (x, y, z) => !blocked(x, y, z, .12, .6);
    // The front: the longest wall open to the street.
    const front = b.pts.reduce((m, p, k) => { const q = b.pts[(k + 1) % b.pts.length], L = walls[k], x = (p[0] + q[0]) / 2 + (q[1] - p[1]) / L * .7, y = (p[1] + q[1]) / 2 - (q[0] - p[0]) / L * .7; return L > m[1] && free(x, y, ground(x, y) + .5) ? [k, L] : m; }, [-1, 1.7])[0];
    b.pts.forEach((p, k) => {
      const q = b.pts[(k + 1) % b.pts.length], L = walls[k]; if (L < .2) return;
      const d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], n = [d[1], -d[0], 0], at = (t, o) => [p[0] + d[0] * t + n[0] * o, p[1] + d[1] * t + n[1] * o];
      const face = (t0, t1, z0, z1, o, col, uvs = blank) => z1 - z0 > .01 && t1 - t0 > .01 && quad(o > 0 ? fine : wall, [[...at(t0, o), z0], [...at(t1, o), z0], [...at(t1, o), z1], [...at(t0, o), z1]], n, uvs, col), plain = (z0, z1) => face(0, L, z0, z1, 0, coat);
      const slab = (t0, t1, o0, o1, z0, z1, col) => prism([at(t0, o1), at(t1, o1), at(t1, o0), at(t0, o0)], z0, z1, col);
      const cell = (r, col, t, w, z0, z1) => { const u = (col + .5) / COLS, h = w / CELL / COLS / 2, v = 1 - (r + 1) / 4 + .001, tall = Math.min(1, (z1 - z0) / STOREY) * .248; face(t - w / 2, t + w / 2, z0, z1, 0, coat, [[u - h, v], [u + h, v], [u + h, v + tall], [u - h, v + tall]]); };
      // The ground floor starts where this wall leaves the slope.
      const foot = Math.max(low, Math.min(ground(...p), ground(...q)));
      if (b.arch) plain(b.base, roof);
      else if (b.church || L < 1.7) plain(low - 1.5, roof);
      else {
        const lv = Math.max(1, Math.round((roof - foot) / STOREY - .2)), f = (roof - foot) / lv, N = Math.max(1, Math.floor(L / (chora ? 2.3 : 2.7))), pitch = L / N, w = Math.min(CELL, pitch), door = k === front || hash(s, k, 41) < .3 ? Math.floor(hash(s, k, 42) * N) : -1; plain(low - 1.5, foot);
        for (let e = 0; e < lv; e++) {
          const z0 = foot + e * f, z1 = z0 + f, mute = k !== front && hash(s, k, 50 + e) < (chora ? .3 : .15); let edge = 0;
          for (let m = 0; m < N; m++) {
            const t = (m + .5) * pitch, isDoor = !e && m === door, r = G + (e ? 1 : 0); if (!isDoor && (mute || hash(s, k * 31 + m, 60 + e) < (e ? .18 : chora ? .42 : .3))) continue;
            const o = at(t, .7), g = ground(...o); if (!free(...o, e ? z0 + .8 : g + .5)) continue;
            if (!e) {
              const z = isDoor ? Math.max(z0, g + .17) : z0; if (isDoor ? z1 - z < 2.35 : g > z0 + .85) continue;
              face(edge, t - w / 2, z0, z1, 0, coat); face(t - w / 2, t + w / 2, z0, z, 0, coat); cell(r, pick(r, isDoor, m), t, w, z, z1); edge = t + w / 2;
              if (!isDoor) continue;
              // Doorstep of worn stone, a second one where the lane lies low; sometimes a limed bench beside it.
              const deep = .32 + .12 * hash(s, k, 43), col = [.2, .18, .155]; slab(t - .72, t + .72, 0, deep, low - .5, z - .02, col); if (z - ground(...at(t, .8)) > .24) slab(t - .85, t + .85, deep, deep + .3, low - .5, z - .19, col);
              if (chora && L > 5 && hash(s, k, 44) < .3) { const B = t < L / 2 ? [t + .95, Math.min(L, t + 2.7)] : [Math.max(0, t - 2.7), t - .95], y = ground(...at((B[0] + B[1]) / 2, .3)); slab(...B, 0, .42, low - .5, y + .45, tint); }
            } else {
              // A door with its balcony, else a window.
              const out = !blocked(...at(t, 1.2), z0 - .3, .5, 1.5), deck = hash(s, k * 17 + m, 45) < (k === front ? chora ? .1 : .3 : chora ? .02 : .1), bal = deck && out && L > 2.6;
              face(edge, t - w / 2, z0, z1, 0, coat); cell(r, pick(r, bal, m), t, w, z0, z1); edge = t + w / 2; if (!bal) continue;
              const a = Math.max(0, t - 1.25), e2 = Math.min(L, t + 1.25), O = .95; slab(a, e2, 0, O, z0 - .14, z0, chora ? rock : tint);
              if (hash(seed, 46) < .3 && !chora) { slab(a, e2, O - .12, O, z0, z0 + .9, tint); slab(a, a + .12, 0, O - .12, z0, z0 + .9, tint); slab(e2 - .12, e2, 0, O - .12, z0, z0 + .9, tint); continue; }
              const rail = hash(seed, 47) < .5 ? IRON : [.08, .2, .3]; for (const h of [.08, .92]) { slab(a, e2, O - .05, O - .01, z0 + h, z0 + h + .04, rail); slab(a, a + .04, 0, O - .05, z0 + h, z0 + h + .04, rail); slab(e2 - .04, e2, 0, O - .05, z0 + h, z0 + h + .04, rail); }
              for (let x = a; x < e2; x += .19) face(x, x + .025, z0 + .1, z0 + .93, O - .02, rail); for (const x of [a, e2 - .04]) slab(x, x + .04, O - .05, O - .01, z0, z0 + .95, rail);
            }
          }
          face(edge, L, z0, z1, 0, coat);
          if (course && e < lv - 1) slab(0, L, 0, .06, z1 - .1, z1 + .04, rock);
        }
        if (quoins && L > 2.5) for (let z = foot, m = 0; z < roof - .3; z += .36, m++) { const w = m % 2 ? .48 : .28, col = rock.map(v => v * (.85 + .3 * hash(s, k, m))); face(0, w, z, z + .34, .015, col); face(L - (m % 2 ? .28 : .48), L, z, z + .34, .015, col); }
        // Lanterns and climbing plants where people pass.
        const mid = at(L * (.3 + .4 * hash(s, k, 30)), .02), T = L > 3.4 ? town(...mid) : 0, z = Math.max(ground(...at(L / 2, 1)), foot);
        if (T > .5 && hash(s, k, 31) < (chora ? .22 : .1)) { hang.push([...mid, z + 2.55, Math.atan2(n[1], n[0])]); lights.push([mid[0] + n[0] * .5, mid[1] + n[1] * .5, z + 2.5]); }
        if (T > .2 && hash(s, k, 32) < .07) c.flowers.push([...at(L * .7, .25), z + 2 + hash(s, k, 33), .8 + .7 * hash(s, k, 34), hash(s, k, 35)]);
        if (T > .4 && hash(s, k, 36) < .12) pots.push([...at(L * .85, .45), hash(s, k, 37)]);
      }
      // Limewash brushed from the foot of the wall onto the paving.
      if (chora && !b.arch && L > .6 && town(...at(L / 2, .3)) > .45) for (let t = 0, m = Math.ceil(L / 2); t < m; t++) {
        const [a, e] = [L * t / m, L * (t + 1) / m], g = [ground(...at(a, .1)), ground(...at(e, .1))], w = t => .09 + .08 * hash(s, k, t), o = [at(t ? a : -.04, w(t)), at(t < m - 1 ? e : L + .04, w(t + 1))]; if (blocked(...at((a + e) / 2, .35), Math.max(...g), .1, .5)) continue;
        quad(wall, [[...o[0], ground(...o[0]) + .115], [...o[1], ground(...o[1]) + .115], [...at(e, .01), g[1] + .26], [...at(a, .01), g[0] + .26]], n, blank, tint);
      }
      const cap = cornice ? chora ? rock : [.72, .5, .24] : tint; if (cornice) slab(0, L, 0, .07, roof + PAR - .2, roof + PAR + .01, cap);
      plain(roof, roof + PAR);
      const a = at(0, -.24), e = at(L, -.24);
      quad(wall, [[...p, roof + PAR], [...q, roof + PAR], [...e, roof + PAR], [...a, roof + PAR]], [0, 0, 1], blank, cap);
      quad(wall, [[...e, roof], [...a, roof], [...a, roof + PAR], [...e, roof + PAR]], [-n[0], -n[1], 0], blank, tint);
    });
    const flat = (z, up, col) => { const at = wall.p.length / 3; b.pts.forEach(([x, y]) => { wall.p.push(x, z, -y); wall.n.push(0, up, 0); wall.c.push(...col); wall.uv.push(PLAIN[0], .6); wall.uv1.push(x / 3.4, y / 3.4); }); THREE.ShapeUtils.triangulateShape(b.pts.map(p => new THREE.Vector2(...p)), []).forEach(t => wall.i.push(...(up > 0 ? t : [...t].reverse()).map(k => at + k))); };
    const cover = b.church ? [.85, .84, .8] : ROOFS[Math.floor(hash(seed, 62) * 6)]; flat(roof + .01, 1, cover); if (b.arch) flat(b.base, -1, [.5, .42, .32]);
    if (hip) {
      // Four slopes of clay tiles up to a ridge along the long side.
      const P = Math.hypot(b.pts[1][0] - b.pts[0][0], b.pts[1][1] - b.pts[0][1]) > Math.hypot(b.pts[2][0] - b.pts[1][0], b.pts[2][1] - b.pts[1][1]) ? b.pts : [...b.pts.slice(1), b.pts[0]], mid = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], A = mid(P[0], P[3]), Z = mid(P[1], P[2]), w = Math.hypot(P[3][0] - P[0][0], P[3][1] - P[0][1]) / 2, l = Math.hypot(Z[0] - A[0], Z[1] - A[1]), t = Math.min(.48, w / l), R0 = [A[0] + (Z[0] - A[0]) * t, A[1] + (Z[1] - A[1]) * t], R1 = [Z[0] - (Z[0] - A[0]) * t, Z[1] - (Z[1] - A[1]) * t], z = roof + .1, zr = z + w * .42;
      for (const [u, v, x, y] of [[P[0], P[1], R1, R0], [P[1], P[2], R1, R1], [P[2], P[3], R0, R1], [P[3], P[0], R0, R0]]) { const l2 = Math.hypot(v[0] - u[0], v[1] - u[1]), nn = [(v[1] - u[1]) / l2 * .4, -(v[0] - u[0]) / l2 * .4, .92], run = (q => ((q[0] - u[0]) * (v[0] - u[0]) + (q[1] - u[1]) * (v[1] - u[1])) / l2); quad(tiled, [[...u, z], [...v, z], [...x, zr], [...y, zr]], nn, [[0, 0], [l2 / 4, 0], [run(x) / 4, w / 3.4], [run(y) / 4, w / 3.4]]); }
    } else if (!b.church && !b.arch && b.pts.length > 3 && size > 22) {
      // On the terrace, square to the first wall: a stair head, a pergola of reeds, a water tank with its panel, a chimney.
      const e = [b.pts[1][0] - b.pts[0][0], b.pts[1][1] - b.pts[0][1]], l = Math.hypot(...e), u = [e[0] / l, e[1] / l], w = [-u[1], u[0]];
      const spot = (k, i, j) => { const v = b.pts[k % b.pts.length], x = b.x + (v[0] - b.x) * .45, y = b.y + (v[1] - b.y) * .45, C = [[-i, -j], [i, -j], [i, j], [-i, j]].map(([i, j]) => [x + u[0] * i + w[0] * j, y + u[1] * i + w[1] * j]); return C.every(q => inPoly(...q, b.pts)) ? C : null; }, use = (C, f) => C && f(C, (i, j) => [C[0][0] + (C[1][0] - C[0][0]) * i + (C[3][0] - C[0][0]) * j, C[0][1] + (C[1][1] - C[0][1]) * i + (C[3][1] - C[0][1]) * j]);
      const part = (P, i0, i1, j0, j1, z0, z1, col) => prism([P(i0, j0), P(i1, j0), P(i1, j1), P(i0, j1)], roof + z0, roof + z1, col), r = hash(seed + s, 63);
      if (r < (chora ? .3 : .42)) use(spot(0, 1.3, 1.5), (C, P) => { part(P, 0, 1, 0, 1, 0, 2.35, tint); part(P, .06, .94, .05, .95, 2.35, 2.36, cover); part(P, .25, .65, -.01, 0, .02, 2, [.12, .2, .26]); });
      if (hash(s, 64) < (chora ? .07 : .26) && size > 40) use(spot(2, 1.9, 1.5), (C, P) => { for (const i of [0, .96]) for (const j of [0, .96]) part(P, i, i + .04, j, j + .04, 0, 2.3, WOOD); for (const j of [0, .96]) part(P, -.06, 1.06, j, j + .04, 2.3, 2.42, WOOD); for (let i = 0; i < 9; i++) part(P, i * .115, i * .115 + .075, -.08, 1.08, 2.42, 2.47, REED); });
      if (hash(s, 65) < (chora ? .05 : .3)) use(spot(1, .7, .9), (C, P) => { part(P, .05, .95, .62, .95, .9, 1.4, [.8, .8, .8]); for (const i of [.05, .87]) part(P, i, i + .08, .7, .85, 0, .9, [.3, .3, .3]); const Q = [[...P(0, 0), roof + .15], [...P(1, 0), roof + .15], [...P(1, .6), roof + .9], [...P(0, .6), roof + .9]]; quad(wall, Q, [w[0] * -.5, w[1] * -.5, .8], blank, [.02, .035, .07]); });
      if (hash(s, 66) < .3) use(spot(3, .25, .25), (C, P) => { part(P, 0, 1, 0, 1, 0, PAR + .8, tint); part(P, -.2, 1.2, -.2, 1.2, PAR + .8, PAR + .88, tint); });
    }
    if (b.church) {
      chapelTop(b, roof, bits, clayed);
      // The door, on the front away from the slope.
      const k = b.pts.reduce((m, p, i) => { const q = b.pts[(i + 1) % b.pts.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]); return len > 1.6 && (q[1] - p[1]) / len < m[1] ? [i, (q[1] - p[1]) / len] : m; }, [0, 2])[0], p = b.pts[k], q = b.pts[(k + 1) % b.pts.length], x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2, a = Math.atan2(q[1] - p[1], q[0] - p[0]);
      for (const [w, h, d, col] of [[1.3, 2.3, .1, 0x8f7c62], [1, 2.1, .16, 0x7a3b22], [.03, 2.1, .18, 0x40200f]]) bits.push([B3(w, h, d), col, x, ground(x, y) + h / 2, -y, 0, a]);
    }
  });
  if (!wall.i.length) return group;
  const add = (B, list, [u, v] = [PLAIN[0], .6]) => { if (!list.length) return; const g = bake(list), at = B.p.length / 3, P = g.attributes.position; for (const [k, a] of [['p', P], ['n', g.attributes.normal], ['uv', B.c ? null : g.attributes.uv]]) if (a) for (const v of a.array) B[k].push(v); if (B.c) { for (const v of g.attributes.color.array) B.c.push(v); for (let k = 0; k < P.count; k++) { B.uv.push(u, v); B.uv1.push((P.getX(k) + P.getZ(k)) / 3.4, P.getY(k) / 3.4); } } for (const v of g.index.array) B.i.push(at + v); };
  add(wall, bits); bits.length = 0; for (const [x, y, z, a] of hang) bits.push(...placed(lantern, x, y, z, a + Math.PI / 2)); for (const [x, y, k] of pots) bits.push(...placed(pot, x, y, ground(x, y), 0, .8 + .5 * k));
  add(fine, bits); add(fine, hang.flatMap(([x, y, z, a]) => placed(bulb, x, y, z, a + Math.PI / 2)), LIT); add(tiled, clayed);
  const mesh = (B, mat) => {
    if (!B.i.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); if (B.c) { g.setAttribute('uv1', new THREE.Float32BufferAttribute(B.uv1, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3)); } g.setIndex(B.i);
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; group.add(m); return m;
  };
  mesh(wall, wallMat); c.fine = mesh(fine, wallMat); mesh(tiled, tile);
  for (const [x, y, k] of pots) c.flowers.push([x, y, ground(x, y) + .75 * (.8 + .5 * k), .33 + .2 * k, .6 + k * .4]);
  return group;
}

const signed = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2, area = P => Math.abs(signed(P));
// Part of a polygon where n.p <= c.
export const cut = (P, [a, b], c) => P.flatMap((p, i) => { const q = P[(i + 1) % P.length], u = a * p[0] + b * p[1] - c, v = a * q[0] + b * q[1] - c, x = u / (u - v); return [...(u <= 0 ? [p] : []), ...(u < 0 && v > 0 || u > 0 && v < 0 ? [[p[0] + (q[0] - p[0]) * x, p[1] + (q[1] - p[1]) * x]] : [])]; });
// A large footprint as attached volumes, some set back, along its longest wall: [{pts, h}].
export function volumes(b, seed, limit, size) {
  if (area(b.pts) < limit) return [b];
  const [x, y] = b.pts.reduce((m, p, i) => { const q = b.pts[(i + 1) % b.pts.length], v = [q[0] - p[0], q[1] - p[1]]; return Math.hypot(...v) > Math.hypot(...m) ? v : m; }, [0, 0]), l = Math.hypot(x, y), u = [x / l, y / l], w = [-u[1], u[0]], out = [];
  const span = d => { const t = b.pts.map(p => p[0] * d[0] + p[1] * d[1]); return [Math.min(...t), Math.max(...t)]; }, [u0, u1] = span(u), [w0, w1] = span(w), nu = Math.max(1, Math.round((u1 - u0) / size)), nw = Math.max(1, Math.round((w1 - w0) / size / 1.25)), neg = d => [-d[0], -d[1]];
  // Uneven cuts, shared by neighbours.
  const line = (a, z, n, k, i) => a + (z - a) * (i <= 0 ? 0 : i >= n ? 1 : (i + .45 * (hash(seed, k, i) - .5)) / n);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nw; j++) {
    const r = hash(seed, i * 13 + j, 72), back = (j === 0 || j === nw - 1) && nu > 1 && r < .4 ? 1 + 3 * r : 0;
    let P = cut(cut(b.pts, u, line(u0, u1, nu, 73, i + 1)), neg(u), -line(u0, u1, nu, 73, i));
    P = cut(cut(P, w, line(w0, w1, nw, 74, j + 1) - (j === nw - 1 && r < .2 ? back : 0)), neg(w), -line(w0, w1, nw, 74, j) - (j === 0 && r >= .2 ? back : 0));
    P = P.filter((p, k) => { const q = P[(k + 1) % P.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > .05; }); if (P.length < 3 || area(P) < 7) continue;
    const h = hash(seed, i * 13 + j, 75), tall = b.h > 5; out.push({...b, pts: P, part: 1, h: (h < (tall ? .3 : .6) ? 3.3 : h < .9 || !tall ? 6.3 : 9.2) + .7 * hash(seed, i, j + 76)});
  }
  return out.length ? out : [b];
}
// Levels and solids of every building; the mills stand on their own models.
export function settleHouses() {
  const roofs = new Map(), middle = b => { b.x = b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length; b.y = b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length; };
  const level = b => { const zs = b.pts.map(([x, y]) => ground(x, y)); b.low = Math.min(...zs); b.base = Math.max(...zs) + 2.5; b.roof = Math.max(b.low + b.h, b.base + .1); };
  world.houses.forEach((b, s) => {
    if (signed(b.pts) < 0) b.pts.reverse();
    // Chora climbs to two or three storeys.
    const r = hash(b.of ?? s, 77); if (old(b) && !b.church && area(b.pts) > 24) b.h = r < .1 ? 9.1 + 2 * r : r < .62 ? 6.2 + r : b.h;
    // Psili Ammos has low huts only.
    if (Math.hypot(b.x + 1470, b.y + 4965) < 250) b.h = Math.min(b.h, 3);
    level(b); if (b.of !== undefined) roofs.set(b.of, Math.max(roofs.get(b.of) ?? 0, b.roof));
  });
  world.houses = world.houses.flatMap((b, s) => {
    if (b.of !== undefined) b.roof = roofs.get(b.of); b.skip = MILLS.some(([x, y]) => Math.hypot(b.x - x, b.y - y) < 8) || b.arch && b.roof - b.base < 2;
    if (b.church || b.arch || b.skip) return [b]; const V = old(b) ? volumes(b, s, 100, 7) : volumes(b, s, 135, 8.5); if (V.length > 1 || V[0] !== b) V.forEach(q => { middle(q); level(q); }); return V;
  });
  for (const b of world.houses) if (!b.skip) addSolid(b.pts, b.roof, b.arch ? b.base : undefined);
}
export const ABBEY = [-1368, -1594];
export const MILLS = [[-1077.7, -1448], [-1086, -1462.5], [-1093, -1474]];

const abbeyStone = lam(0xe2dcd4, {map: rubble, vertexColors: true, side: THREE.DoubleSide});
abbeyStone.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= vec3(1.5, 1.42, 1.3);'); };
// Monastery of Saint John on its true outline: curtain walls, a taller west block, square and round towers on battered feet, battlements; white terraces, domes and the belfry inside.
function abbey(scene) {
  const g = new THREE.Group(), P = []; for (let k = 0; k < world.abbey.length; k += 2) P.push([world.abbey[k], world.abbey[k + 1]]);
  if (signed(P) < 0) P.reverse();
  const zs = P.map(p => ground(...p)), high = zs.reduce((a, b) => a + b) / zs.length + 2.5, S = {p: [], uv: [], c: [], i: []}, bits = [], clayed = [];
  const quad = (q, uv, col) => { const at = S.p.length / 3; q.forEach(([x, y, z], k) => { S.p.push(x, z, -y); S.uv.push(uv[k][0] / 7, uv[k][1] / 7); S.c.push(...col); }); S.i.push(at, at + 1, at + 2, at, at + 2, at + 3); };
  // Walls on a counter-clockwise outline up to `top`, leaning out by `lean` below the `knee`, with their merlons.
  const work = (Q, top, lean, knee, tone) => {
    const N = Q.length, dir = Q.map((p, i) => { const q = Q[(i + 1) % N], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l, l]; });
    const foot = Q.map((p, i) => { const a = dir[(i + N - 1) % N], b = dir[i], n = [a[1] + b[1], -a[0] - b[0]], k = lean * 2 / Math.max(1, n[0] ** 2 + n[1] ** 2); return [p[0] + n[0] * k, p[1] + n[1] * k]; }); let run = 0;
    Q.forEach((p, i) => {
      const j = (i + 1) % N, q = Q[j], [dx, dy, L] = dir[i], u0 = run, u1 = run + L, z0 = Math.min(ground(...foot[i]), ground(...foot[j])) - 1.5, south = Math.max(0, dx), v = (1.32 + .22 * hash(Math.round(p[0]), Math.round(p[1]), 71)) * tone; run += L;
      // Lichen warms the feet that face the sun.
      const col = [v * (.96 + .16 * south), v * (1 + .02 * south), v * (1.12 - .26 * south)], warm = [v * (1 + .3 * south), v * (1 + .05 * south), v * (1 - .34 * south)];
      if (lean) quad([[...foot[i], z0], [...foot[j], z0], [...q, knee], [...p, knee]], [[u0, z0], [u1, z0], [u1, knee], [u0, knee]], warm);
      quad([[...p, lean ? knee : z0], [...q, lean ? knee : z0], [...q, top], [...p, top]], [[u0, lean ? knee : z0], [u1, lean ? knee : z0], [u1, top], [u0, top]], col);
      const at = (t, o) => [p[0] + dx * t - dy * o, p[1] + dy * t + dx * o], M = Math.max(1, Math.round(L / 1.5)), w = L / M;
      for (let m = 0; m < M; m++) { const C = [at((m + .22) * w, 0), at((m + .78) * w, 0), at((m + .78) * w, .5), at((m + .22) * w, .5)], z = top + .82 + .12 * hash(m, i, 72); C.forEach((a, k) => { const b = C[(k + 1) % 4], l = k % 2 ? .5 : w * .56; quad([[...a, top - (k === 2 ? .9 : 0)], [...b, top - (k === 2 ? .9 : 0)], [...b, z], [...a, z]], [[u0, top], [u0 + l, top], [u0 + l, z], [u0, z]], col); }); quad(C.map(a => [...a, z]), [[0, 0], [1, 0], [1, .5], [0, .5]], col.map(c => c * 1.1)); }
      // Slits and small framed windows.
      if (L > 4.5) for (let t = 2.2; t < L - 1.4; t += 4.4) for (const h of [3.2, 6.8, 10]) if (hash(i, Math.round(t), h + Math.round(p[0])) < .4) { const [x, y] = at(t, 0), a = Math.atan2(dy, dx); bits.push([B3(.95, 1.35, .12), 0xa39884, x, top - h, -y, 0, a], [B3(.6, 1, .2), 0x1d1b19, x, top - h, -y, 0, a]); }
    });
  };
  const roof = (Q, z, col) => bits.push([new THREE.ExtrudeGeometry(new THREE.Shape(Q.map(p => new THREE.Vector2(...p))), {depth: .3, bevelEnabled: false}).rotateX(-Math.PI / 2), col, 0, z, 0]);
  const square = (x, y, w, d, a) => [[-w, -d], [w, -d], [w, d], [-w, d]].map(([i, j]) => [x + (i * Math.cos(a) - j * Math.sin(a)) / 2, y + (i * Math.sin(a) + j * Math.cos(a)) / 2]), round = (x, y, r) => Array.from({length: 20}, (_, k) => [x + r * Math.cos(k * Math.PI / 10), y + r * Math.sin(k * Math.PI / 10)]);
  work(P, high + 12.5, 1.6, high + 4.5, 1); roof(P, high + 11, 0xd8cfbd);
  const W = cut(P, [1, .12], -1381 - .12 * 1590).map(([x, y]) => [x + (x < -1392 ? -.12 : .12), y + (y > -1591 ? .12 : -.12)]); work(W, high + 19, 0, 0, .97); roof(W, high + 17.8, 0xf4f1e8);
  for (const [Q, h, lean, tone, col] of [
    [square(-1339.5, -1577.5, 7.5, 9, -.45), 14, 1.5, 1.06, 0xd8cfbd], [square(-1350.5, -1568.5, 9, 7, -.35), 15, 0, .95, 0xc97f58], [square(-1364.5, -1567, 7, 7, -.25), 13.8, 1.4, 1.04, 0xc97f58], [square(-1376.5, -1573.5, 8, 7, .25), 16.4, 1.6, .94, 0xf4f1e8],
    [square(-1393, -1580.5, 8, 6, .2), 20.6, 1.2, 1.04, 0xf4f1e8], [round(-1399.5, -1599.5, 3.7), 16.5, 1, 1.04, 0xd8cfbd], [square(-1390, -1604.5, 7, 6, .25), 20, 1.8, .96, 0xf4f1e8], [round(-1380.5, -1606, 4.3), 17.5, 1.8, 1.06, 0xd8cfbd],
    [square(-1369.5, -1608.5, 11, 6, .25), 15.2, 1.8, .97, 0xd8cfbd], [square(-1354.5, -1612.5, 8, 8.5, -.1), 16.4, 0, 1.05, 0xf4f1e8], [square(-1341.5, -1599, 7.5, 7.5, .5), 14.8, 1.4, .95, 0xf4f1e8]]) { work(Q, high + h, lean, high + h * .45, tone); roof(Q, high + h - 1.1, col); addSolid(Q, high + 21); }
  // White buildings of the court, their dark openings, domes and a tiled one.
  for (const [x, y, w, d, h] of [[-1371, -1589, 14, 11, 5.4], [-1359, -1598, 12, 8, 4.6], [-1346, -1590, 9, 9, 3.6], [-1364, -1575, 13, 4, 3.4], [-1388, -1590, 10, 12, 9.5]]) { bits.push([B3(w, h, d), 0xfbfaf5, x, high + 11 + h / 2, -y, 0, .25]); for (const s of [-1, 1]) for (let t = -w / 2 + 1.6; t < w / 2 - 1; t += 2.6) bits.push([B3(.7, 1.1, .1), 0x3a2c22, x + t * Math.cos(.25) + s * d / 2 * Math.sin(.25), high + 9.4 + h, -y - t * Math.sin(.25) + s * d / 2 * Math.cos(.25), 0, .25]); }
  for (const [x, y, r, z, clad] of [[-1371, -1589, 3, 5.4, 0], [-1359, -1598, 2.4, 4.6, 1], [-1349, -1579, 2, 1.6, 1]]) { bits.push([CY(r * .94, r * .94, 2, 22), 0xfbfaf5, x, high + 12 + z, -y]); if (clad) clayed.push([DOME.clone().scale(r, r, r), 0xffffff, x, high + 13 + z, -y]); else bits.push([new THREE.SphereGeometry(r, 22, 10, 0, 7, 0, Math.PI / 2), 0xfbfaf5, x, high + 13 + z, -y]); }
  // The belfry: a wall of dressed stone with three arches, two above, horned merlons.
  const bx = -1352.5, by = -1599, turn = .15, tier = (w, h, holes, y) => { const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h + .5], [w / 2 - .25, h + .2], [w / 2 - .5, h + .5], [w / 2 - .55, h], [-w / 2 + .55, h], [-w / 2 + .5, h + .5], [-w / 2 + .25, h + .2], [-w / 2, h + .5]].map(q => new THREE.Vector2(...q))); for (const [x, r, a, b] of holes) { const o = new THREE.Path(); o.moveTo(x - r, a); o.lineTo(x - r, b); o.absarc(x, b, r, Math.PI, 0, true); o.lineTo(x + r, a); o.closePath(); s.holes.push(o); const c = [bx + x * Math.cos(turn), -by - x * Math.sin(turn)]; bits.push([CY(r * .25, r * .75, r * 1.2), 0x5d6a52, c[0], y + b - r * .5, c[1]], [B3(r * 1.9, .14, .14), 0x5a2a1c, c[0], y + b + r * .2, c[1], 0, turn]); } bits.push([new THREE.ExtrudeGeometry(s, {depth: 1, bevelEnabled: false}).translate(0, 0, -.5), 0xb3a996, bx, y, -by, 0, turn]); };
  tier(5.8, 7, [[-1.85, .5, 2.2, 5], [0, .72, 2.2, 4.8], [1.85, .5, 2.2, 5]], high + 15.5); tier(3.6, 4, [[-.78, .46, .5, 2.4], [.78, .46, .5, 2.4]], high + 22.5);
  // The gate on the north-east, up its steps.
  const ga = -.48, gate = (w, h, d, c, o) => { const x = -1344.2 + .46 * o, y = -1571 + .89 * o, z = ground(-1343, -1568.6); bits.push([B3(w, h, d), c, x, z + h / 2, -y, 0, ga]); };
  gate(4.6, 5.6, 4, 0xa39884, 0); gate(2.6, 4, 4.2, 0x8a7f6c, 0); gate(2, 3.4, 4.3, 0x2b211a, 0); for (const k of [0, 1, 2]) gate(3.6 + k, .5 - .16 * k, 4.8 + k, 0x8b8378, 0);
  const wall = new THREE.BufferGeometry(); wall.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3)); wall.setAttribute('uv', new THREE.Float32BufferAttribute(S.uv, 2)); wall.setAttribute('color', new THREE.Float32BufferAttribute(S.c, 3)); wall.setIndex(S.i); wall.computeVertexNormals();
  g.add(new THREE.Mesh(wall, abbeyStone), new THREE.Mesh(bake(bits), painted), ...clayed.map(([d, , x, y, z]) => { const m = new THREE.Mesh(d, tile); m.position.set(x, y, z); return m; }));
  shade(g); scene.add(g); addSolid(P, high + 20);
}
const sails = [];
// Masonry of the mills: dark field stones deep in ochre mortar.
const millStone = lam(0xffffff, {map: texture(fieldstone([[92, 78, 62], [70, 64, 58], [138, 104, 66], [112, 94, 74], [156, 118, 74], [84, 66, 50]], [168, 132, 88], 768)), side: THREE.DoubleSide}); millStone.map.repeat.set(3, 1);
// Three stone mills: low cones of planks over the walls, ten bare spars braced by ropes on a red hub, turned to the north wind.
function mills(scene) {
  MILLS.forEach(([x, y], n) => {
    const k = [.96, 1, 1.12][n], g = new THREE.Group(), H = 7.4 * k, t = new THREE.Mesh(new THREE.CylinderGeometry(3 * k, 3.35 * k, H + 1.4, 40, 1, true), millStone), hub = new THREE.Group(), red = 0x9e2016, pale = 0xcdbb98; t.position.y = H / 2 - .7; g.add(t);
    // Planks, each its own brown, and the thick edge of the roof.
    const parts = [], N = 26, cone = [], R1 = 3.55 * k; for (let i = 0; i < N; i++) { const a = i * 2 * Math.PI / N, b = a + 2 * Math.PI / N, s = new THREE.BufferGeometry(), v = [R1 * Math.sin(a), 0, R1 * Math.cos(a), R1 * Math.sin(b), 0, R1 * Math.cos(b), 0, 2.5 * k, 0]; s.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); s.setIndex([0, 1, 2]); s.computeVertexNormals(); cone.push([s, [0x5e5248, 0x6e6156, 0x4f463e, 0x665a50][Math.floor(hash(i, n, 83) * 4)], 0, H + .12, 0]); }
    cone.push([CY(R1, R1 - .06, .08, 32), 0x3a332c, 0, H + .05, 0]);
    // Door to the south-west, a small window over it.
    const A = -.95, wallAt = (w, h, d, c, y, r, turn = A) => cone.push([B3(w, h, d), c, r * Math.sin(turn), y, r * Math.cos(turn), 0, turn]), o = 3.24 * k; wallAt(1.4, .16, .34, 0x8f7a58, 2.25, o); wallAt(1.05, 2.15, .3, 0xb0431a, 1.1, o + .02); wallAt(.85, 1.95, .34, 0xd05a22, 1.05, o + .02); wallAt(.5, .55, .36, 0xe08a35, 1.55, o + .03); wallAt(.06, .6, .38, 0x8a3515, 1.55, o + .03); wallAt(.8, 1, .3, 0xb0431a, 5.3 * k, 3.05 * k); wallAt(.56, .74, .34, 0x3b2a22, 5.3 * k, 3.06 * k); wallAt(.05, .74, .37, 0xb0431a, 5.3 * k, 3.06 * k);
    wallAt(1.7, .3, .9, 0x8b7c66, .1, o + .5); g.add(new THREE.Mesh(bake(cone), painted));
    const R = 5.6 * k, rope = [], tip = s => [Math.sin(s * Math.PI / 5) * R, Math.cos(s * Math.PI / 5) * R, 0]; parts.push([CY(.15, .2, 5.6, 8), red, 0, 0, .6, Math.PI / 2]);
    for (let s = 0; s < 10; s++) { const a = s * Math.PI / 5; parts.push([CY(.045, .075, R, 6), pale, Math.sin(a) * R / 2, Math.cos(a) * R / 2, 0, 0, 0, -a], [B3(.17, 2.3, .17), red, Math.sin(a) * 1.15, Math.cos(a) * 1.15, .1, 0, 0, -a]); rope.push(...tip(s), ...tip(s + 1), ...tip(s), 0, 0, 3.3); }
    hub.add(new THREE.Mesh(bake(parts), painted), new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rope, 3)), new THREE.LineBasicMaterial({color: 0x4a4038})));
    const arm = new THREE.Group(); arm.rotation.y = Math.PI + .95; hub.position.set(0, H + .35, 4.3 * k); hub.rotation.z = n * .21; arm.add(hub); g.add(arm);
    shade(g); g.position.copy(V(x, y, ground(x, y) - .2)); scene.add(g); sails.push(hub);
    addSolid(Array.from({length: 12}, (_, q) => [x + 3.4 * k * Math.cos(q * Math.PI / 6), y + 3.4 * k * Math.sin(q * Math.PI / 6)]), ground(x, y) + 9);
  });
}
export const turnMills = dt => sails.forEach(h => { h.rotation.z += dt * .22; });

// Kalikatsou: a pale mound under a great overhanging slab, a dark hollow between them.
// Kalikatsou: a long slab leaning out over a band of hollows, on a broad skirt that runs down to the sea in the east.
function kalikatsou(scene) {
  const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = ramp(0, 1, x - i), g = ramp(0, 1, y - j), h = ramp(0, 1, z - k), mix = (a, b, t) => a + (b - a) * t, face = l => mix(mix(hash(i, j, l), hash(i + 1, j, l), f), mix(hash(i, j + 1, l), hash(i + 1, j + 1, l), f), g); return mix(face(k), face(k + 1), h); };
  // Outline by height: [z, centre x, centre y, half width, half depth, squareness].
  const rings = [[-3, 1.5, -2895, 24, 30, .5], [.6, .5, -2895.5, 21, 28, .5], [3, -.8, -2895.5, 18.8, 25.5, .5], [6, -2.6, -2895, 16.4, 22.5, .5], [9, -4, -2894, 14.3, 19.5, .45], [11.6, -5, -2893, 13, 17, .42], [12.8, -5.4, -2892.6, 12.6, 16.2, .4], [14, -5.8, -2892.6, 14.8, 18.8, .4], [16, -6, -2892.6, 16, 20, .38], [19, -6, -2892.4, 15.7, 19.6, .38], [21.4, -6.4, -2892.2, 13.6, 17, .42], [22.8, -7.4, -2891.8, 9.6, 12.4, .46], [23.6, -8.4, -2891.5, 4.4, 6, .5], [23.8, -8.6, -2891.4, 0, 0, .5]];
  const N = 220, R = 130, pos = [], col = [], idx = [], c = new THREE.Color(), pale = new THREE.Color(0xffecd0), pink = new THREE.Color(0xf2cfae), ochre = new THREE.Color(0xd6ac78), grey = new THREE.Color(0x968a7c), white = new THREE.Color(0xf4ece0);
  const ring = z => { let k = 1; while (k < rings.length - 1 && rings[k][0] < z) k++; const a = rings[k - 1], b = rings[k], t = ramp(a[0], b[0], z) * .35 + .65 * (z - a[0]) / (b[0] - a[0]); return a.map((v, q) => v + (b[q] - v) * t); };
  // Point of an outline in a direction, before the weathering.
  const edge = (r, a) => { const C = Math.cos(a), S = Math.sin(a); return [r[1] + r[3] * Math.sign(C) * Math.abs(C) ** (2 * r[5]), r[2] + r[4] * Math.sign(S) * Math.abs(S) ** (2 * r[5])]; };
  // Hollows under the slab: [direction, height, width, height, depth].
  const caves = [[-1.75, 13.2, .5, 1.9, 4.2], [-1.05, 12.6, .3, 1.5, 2.6], [-2.6, 13, .45, 1.7, 3], [.4, 12.6, .4, 1.4, 2], [2.2, 12.8, .7, 1.8, 3], [-1.35, 19.2, .13, .7, 1], [-.7, 17.3, .16, .8, 1.1], [-2.2, 20, .12, .6, .9], [-1.95, 6, .16, 1.3, 1.2]];
  for (let j = 0; j <= R; j++) for (let i = 0; i <= N; i++) {
    const a = (i % N) / N * 2 * Math.PI, z = -3 + 26.8 * j / R, r = ring(z), [X, Y] = edge(r, a), top = ramp(20.5, 23.6, z);
    const big = noise(X / 8 + 3, Y / 8, z / 6) - .5, mid = noise(X / 3.4, Y / 3.4 + 7, z / 2.6) - .5, small = noise(X / 1.3 + 5, Y / 1.3, z / 1.1) - .5, gully = Math.abs(noise(X / 5, Y / 5 + 2, z / 14) - .5) * 2, slab = ramp(12.6, 14.5, z);
    let out = 3.6 * big + 1.5 * mid + .5 * small - 1.7 * (1 - slab) * ramp(.22, 0, gully), hollow = 0; for (const [b, h, w, t, d] of caves) { const e = Math.hypot(Math.atan2(Math.sin(a - b), Math.cos(a - b)) / w, (z - h) / t), s = 1 - ramp(.45, 1.1, e); hollow = Math.max(hollow, s * Math.min(1, d / 2.5)); out -= d * s; }
    const l = Math.hypot(X - r[1], Y - r[2]) || 1, k = Math.max(0, 1 + out * Math.min(1, l / 7) / l), x = r[1] + (X - r[1]) * k, y = r[2] + (Y - r[2]) * k, dip = slab * (-.11 * (x + 6) - .02 * (y + 2892)) + top * (1.6 * big + 1.1 * mid) + .5 * small;
    pos.push(x, z + (j ? dip : 0), -y); const u = noise(X / 4 + 9, Y / 4, z / 3), v = noise(X / 1.8, Y / 1.8 + 4, z / 1.4);
    c.copy(pale).lerp(pink, ramp(.3, .75, u)).lerp(ochre, .75 * ramp(.55, .85, noise(X / 6, Y / 6 + 11, z / 2.2)) + .2 * slab * v).lerp(grey, Math.max(.75 * hollow, .35 * (1 - slab) * ramp(.5, .8, v))).lerp(white, .8 * ramp(5.5, 1.5, z) * ramp(-4, 9, x)); c.multiplyScalar(1 - .45 * hollow); if (z < .5) c.multiplyScalar(.7); col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, d = a + N + 1; idx.push(a, a + 1, d, a + 1, d + 1, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  // One smooth surface across the seam of the outline.
  const n = g.attributes.normal; for (let j = 0; j <= R; j++) { const a = j * (N + 1), b = a + N, v = [n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)], l = Math.hypot(...v) || 1; for (const k of [a, b]) n.setXYZ(k, v[0] / l, v[1] / l, v[2] / l); }
  const m = new THREE.Mesh(g, rocky(lam(0xffffff, {vertexColors: true, side: THREE.DoubleSide}))); shade(m); scene.add(m);
  const spot = (a, z, r, k = 1) => { const [x, y] = edge(ring(z), a), q = ring(z); return [q[1] + (x - q[1]) * k, q[2] + (y - q[2]) * k, z, r]; };
  scene.add(buildTufts([spot(-1.45, 11.6, .9), spot(-1.3, 11.3, 1.1), spot(-1.9, 11.4, .7), spot(-1.15, 10.8, .6), spot(-.8, 5.2, 1), spot(-1, 4, .8), spot(-1.7, 3.2, 1.2), spot(-1.5, 7.5, .6), spot(-2.4, 11.5, .8), spot(-2.8, 6, .9), spot(-.4, 11.4, .8), spot(-.6, 8, .7), spot(-1.2, 1.6, .9)]));
  for (const z of [2, 5]) { const r = ring(z); addSolid(Array.from({length: 22}, (_, k) => edge(r, k * Math.PI / 11)), z + 9); }
}

function harbour(scene) {
  const slab = roadTexture('quay'); slab.repeat.set(.25, .25); const quay = lam(0xffffff, {map: slab});
  for (const p of world.piers) {
    const g = new THREE.Group();
    const pts = []; for (let k = 0; k < p.length; k += 2) pts.push([p[k], p[k + 1]]);
    const closed = pts.length > 3 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < .5;
    const deck = poly => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(poly.map(q => new THREE.Vector2(...q))), {depth: 3, bevelEnabled: false}).rotateX(-Math.PI / 2), quay); m.position.y = DECK - 3; g.add(m); decks.push(poly); };
    if (closed) deck(pts.slice(0, -1)); else for (let k = 1; k < pts.length; k++) { const [a, b] = [pts[k - 1], pts[k]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l * 1.4, (b[0] - a[0]) / l * 1.4]; deck([[a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]]); }
    shade(g); scene.add(g);
  }
  for (const {poly} of quays) decks.push(poly);
  buildPort({scene, painted, bake, glow, lights, slab: quay, tar: lam(0xffffff, {map: roadTexture('tar'), side: THREE.DoubleSide})});
}
const decks = [];
// Deck of a pier under a point, or null.
export const pierTop = (x, y) => decks.some(d => inPoly(x, y, d)) ? DECK : null;
// The ferry of the Piraeus line, at the quay of Skala: tall blue hull, white decks behind long windows, boats in their davits, a yellow funnel.
function ferry(scene) {
  const g = new THREE.Group(), L = 96, B = 15.6, W = 0xf8f7f3, navy = 0x163f86, dim = 0x1b2831, glass = new THREE.MeshLambertMaterial({color: 0x1f2d38, emissive: 0xffc06a, emissiveIntensity: 0}), cut = (h, z, x0, x1, w, nose) => new THREE.ExtrudeGeometry(new THREE.Shape([[x0, -w / 2], [x1 - nose, -w / 2], [x1, -w * .22], [x1, w * .22], [x1 - nose, w / 2], [x0, w / 2]].map(p => new THREE.Vector2(...p))), {depth: h, bevelEnabled: false}).rotateX(-Math.PI / 2).translate(0, z, 0);
  const parts = [[hull(L, B, 7.4, .97), navy], [hull(L * 1.003, B * 1.012, 7.4, .97).scale(1, .05, 1).translate(0, .35, 0), 0x9c2f26], [hull(L * 1.003, B * 1.012, 7.4, .97).scale(1, .06, 1).translate(0, 5.1, 0), W], [cut(3, 6.3, -46, 37, 15.2, 9), W], [cut(2.9, 9.3, -42, 31, 14.6, 8), W], [cut(2.8, 12.2, -30, 27, 14.2, 6), W], [cut(2.6, 15, 10, 25, 15.8, 4), W], [cut(.25, 12.1, -45, 28, 15, 7), 0x7d8b84], [cut(.25, 15, -31, 27.5, 14.6, 6), 0x7d8b84],
    [cut(5.6, 15, -20, -10, 4.6, 2), 0xf2c32e], [cut(1.3, 20.6, -20.2, -10.4, 4.7, 2), navy], [CY(.35, .35, 2, 8), dim, -16, 22.4, .9], [CY(.35, .35, 2, 8), dim, -16, 22.4, -.9], [CY(.14, .28, 8, 6), W, 16, 21.4, 0], [B3(.4, .3, 5), W, 16, 22.4, 0], [B3(.3, .3, 3), W, 16, 24, 0], [B3(.5, 5.4, 8), 0x3a4147, -L / 2 + .05, 3.4, 0], [B3(9, .3, 7), 0x5a6268, -L / 2 - 4, 1.3, 0, 0, 0, .03], [CY(.08, .08, 4, 5), W, 45, 9.4, 0]];
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) parts.push([new THREE.SphereGeometry(1, 10, 7).scale(3.4, 1.05, 1.1), 0xe8702a, -26 + k * 9, 13.7, s * 7.4], [B3(.25, 2.6, .5), W, -28.4 + k * 9, 14.2, s * 7.2], [B3(.25, 2.6, .5), W, -23.6 + k * 9, 14.2, s * 7.2]);
    for (const [x0, x1, y, z] of [[-45, 27, 13.3, 7.45], [-31, 21, 16.2, 7.25]]) { for (const h of [0, .45]) parts.push([B3(x1 - x0, .05, .05), W, (x0 + x1) / 2, y - .1 + h, s * z]); for (let x = x0; x <= x1; x += 4) parts.push([B3(.06, 1.1, .06), W, x, y - .2, s * z]); }
    for (let k = 0; k < 17; k++) parts.push([CY(.32, .32, .1, 10), dim, -34 + k * 3.9, 3.9, s * 7.72, Math.PI / 2]);
  }
  g.add(new THREE.Mesh(bake(parts), painted));
  const panes = []; for (const s of [-1, 1]) for (const [x0, x1, y, z] of [[-42, 26, 8, 7.62], [-38, 21, 10.9, 7.32], [-27, 6, 13.8, 7.12]]) for (let x = x0; x < x1; x += 2.6) panes.push([B3(2, 1.05, .1), 0xffffff, x, y, s * z]); panes.push([B3(.12, 1.2, 6.6), 0xffffff, 25.05, 16.4, 0], [B3(10, 1.1, 15.9), 0xffffff, 15.6, 16.4, 0]); g.add(new THREE.Mesh(bake(panes), glass));
  shade(g); g.position.copy(V(...FERRY, WATER)); g.rotation.y = FERRY_YAW; scene.add(g); g.name = 'ferry'; lamps.push(glass);
  const c = Math.cos(FERRY_YAW), s = Math.sin(FERRY_YAW); addSolid([[-L / 2, -B / 2], [L * .3, -B / 2], [L / 2, 0], [L * .3, B / 2], [-L / 2, B / 2]].map(([u, v]) => [FERRY[0] + u * c - v * s, FERRY[1] + u * s + v * c]), 14);
}
const FERRY = [-1617, 31], FERRY_YAW = 2.54;
export function buildMonuments(scene) { ferry(scene); abbey(scene); mills(scene); kalikatsou(scene); harbour(scene); }
