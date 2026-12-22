// The island: relief, shore, photo chunks, roads. Local metres, x east, y north, z up.
import * as THREE from 'three';

export const V = (x, y, z) => new THREE.Vector3(x, z, -y);
export const lin = hex => new THREE.Color(hex);
export const ramp = (a, b, t) => { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
export const hash = (i, j, k = 0) => { let h = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(k | 0, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// Level of the sea, and range (m) within which a chunk shows its own photo.
export const WATER = .12, NEAR = 1500;
export const daylight = {value: 1}, eye = {value: new THREE.Vector3()}, clock = {value: 0};

export const world = {};
export async function loadWorld() {
  const get = async f => { const r = await fetch('world/' + f); if (!r.ok) throw Error(f + ' ' + r.status); return r; };
  const [doc, bin, around] = await Promise.all([get('world.json').then(r => r.json()), get('island.bin').then(r => r.arrayBuffer()), get('around.bin').then(r => r.arrayBuffer())]);
  const n = doc.nx * doc.ny;
  Object.assign(world, doc, {h: new Int16Array(bin, 0, n), shore: new Int8Array(bin, 2 * n, n), far: new Int16Array(around)});
  world.has = new Set(doc.chunks.map(c => c.join('_')));
  world.solids = new Map();
  doc.houses.forEach((b, i) => {
    b.pts = []; for (let k = 0; k < b.p.length; k += 2) b.pts.push([b.p[k], b.p[k + 1]]);
    b.x = b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length; b.y = b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length;
  });
  return world;
}
// Heights at the nodes, metres.
const node = (i, j) => world.h[Math.max(0, Math.min(world.ny - 1, j)) * world.nx + Math.max(0, Math.min(world.nx - 1, i))] / 10;
// Ground height at a point, on the very triangles the terrain draws.
export function ground(x, y) {
  const fx = (x - world.bounds[0]) / world.step, fy = (y - world.bounds[2]) / world.step, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
  const b = node(i + 1, j), c = node(i, j + 1);
  if (u + v <= 1) { const a = node(i, j); return a + (b - a) * u + (c - a) * v; }
  const d = node(i + 1, j + 1); return d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
// Signed distance to the shore (m), positive on land, capped at 127.
export function shore(x, y) {
  const fx = Math.max(0, Math.min(world.nx - 1.001, (x - world.bounds[0]) / world.step)), fy = Math.max(0, Math.min(world.ny - 1.001, (y - world.bounds[2]) / world.step));
  const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, k = j * world.nx + i, s = world.shore;
  return (s[k] * (1 - u) + s[k + 1] * u) * (1 - v) + (s[k + world.nx] * (1 - u) + s[k + world.nx + 1] * u) * v;
}
export function inPoly(x, y, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [d, e] = pts[j]; if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c; }
  return c;
}
export function segDist(x, y, a, b) {
  const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / l));
  return Math.hypot(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - y);
}
// How built-up a place is, 0 to 1: houses whose centre lies within 26 m.
let homes;
export function town(x, y) {
  if (!homes) { homes = new Map(); for (const b of world.houses) { const k = Math.floor(b.x / 26) + '_' + Math.floor(b.y / 26); if (!homes.has(k)) homes.set(k, []); homes.get(k).push(b); } }
  const i = Math.floor(x / 26), j = Math.floor(y / 26); let n = 0;
  for (let u = i - 1; u <= i + 1; u++) for (let v = j - 1; v <= j + 1; v++) for (const b of homes.get(u + '_' + v) || []) n += 1 - ramp(16, 26, Math.hypot(b.x - x, b.y - y));
  return ramp(1.2, 4, n);
}
// Solids the walker meets: {pts, z, base} polygons with their top and underside, in 20 m cells.
export function addSolid(pts, z, base = -1e9) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), s = {pts, z, base};
  for (let i = Math.floor((Math.min(...xs) - 1) / 20); i <= Math.floor((Math.max(...xs) + 1) / 20); i++) for (let j = Math.floor((Math.min(...ys) - 1) / 20); j <= Math.floor((Math.max(...ys) + 1) / 20); j++) {
    const k = i + '_' + j; if (!world.solids.has(k)) world.solids.set(k, []); world.solids.get(k).push(s);
  }
}
// Is a body of radius r and height `tall`, feet at z, stopped here?
export function blocked(x, y, z, r = .3, tall = 1.75) {
  for (const s of world.solids.get(Math.floor(x / 20) + '_' + Math.floor(y / 20)) || []) {
    if (z >= s.z - .05 || z + tall <= s.base) continue;
    if (inPoly(x, y, s.pts) || s.pts.some((p, i) => segDist(x, y, p, s.pts[(i + 1) % s.pts.length]) < r)) return true;
  }
  return false;
}

export const NOISE = `
float hh(vec2 p) { vec3 r = fract(vec3(p.xyx) * 0.1031); r += dot(r, r.yzx + 33.33); return fract((r.x + r.y) * r.z); }
float nn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + 1.0), f.x), f.y); }
`;
// Grain, stains and joints of bare rock on a Lambert material, by place in the world.
export function rocky(m) {
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vR;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 rp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nrp = instanceMatrix * rp;\n#endif\nvR = (modelMatrix * rp).xyz;');
    s.fragmentShader = 'varying vec3 vR;\n' + NOISE + s.fragmentShader.replace('#include <map_fragment>', `
  vec2 ra = vR.xz + vR.y * vec2(0.63, -0.41), rb = vec2(vR.x + vR.z * 0.7, vR.y * 1.6 - vR.z * 0.2); float rpx = length(fwidth(vR));
  float r1 = nn(ra * 0.55) * 0.5 + nn(rb * 0.8) * 0.5, r2 = mix(0.5, nn(ra * 2.7) * 0.5 + nn(rb * 3.1) * 0.5, 1.0 - smoothstep(0.1, 0.5, rpx)), r3 = mix(0.5, nn(ra * 13.0) * 0.5 + nn(rb * 15.0) * 0.5, 1.0 - smoothstep(0.03, 0.1, rpx)), rj = abs(nn(rb * 0.62 + r2 * 0.5) - 0.5);
  diffuseColor.rgb *= (0.62 + 0.3 * r1 + 0.3 * r2 + 0.22 * r3) * mix(vec3(1.06, 0.97, 0.86), vec3(0.97, 1.0, 1.04), smoothstep(0.35, 0.65, r1)) * mix(0.55, 1.0, smoothstep(0.0, 0.035 + rpx, rj));`).replace('#include <normal_fragment_maps>', `
  { float rh = 0.32 * r1 + 0.16 * r2 + 0.035 * r3 + 0.1 * smoothstep(0.0, 0.06, rj); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, normal), b = cross(normal, sx); float det = dot(sx, a); normal = normalize(abs(det) * normal - (1.0 - smoothstep(0.12, 0.6, rpx)) * sign(det) * (dFdx(rh) * a + dFdy(rh) * b)); }`);
  };
  return m;
}
// Beaches by their middle: [x, y, radius, width of the strand, pebbles 0 to 1].
const BEACHES = [[960, 4900, 330, 24, 1], [-115, -3045, 190, 26, .9], [-40, -2935, 60, 26, .9], [-2235, -290, 170, 24, 1], [-262, 5180, 220, 16, 1], [820, 3030, 130, 18, .7], [-1470, -4965, 260, 230, 0], [-690, 1050, 230, 24, 0], [-720, 2110, 300, 24, 0], [180, 3060, 240, 20, 1], [-125, -2115, 420, 14, .2], [-2157, 3483, 260, 24, .7], [3058, 3201, 200, 16, 1], [3260, 1950, 230, 20, .1], [-563, -4058, 300, 16, .2], [-203, -1278, 220, 12, .8], [-694, 405, 200, 14, .6]];
export const steep = (x, y) => Math.hypot(ground(x + 7, y) - ground(x - 7, y), ground(x, y + 7) - ground(x, y - 7)) / 14;
// Strand at a point: [width in metres, pebbles 0 to 1]; none under a steep shore.
export function beach(x, y) {
  if (shore(x, y) > 250) return [0, 0]; const flat = 1 - ramp(.15, .32, steep(x, y));
  for (const [a, b, r, w, p] of BEACHES) if (Math.hypot(a - x, b - y) < r) return [w * flat, p];
  return [7 * (1 - ramp(.08, .2, steep(x, y))), .6];
}
// Old terraces: where hills carry them (above zero), and their level; a dry-stone wall stands at each whole level.
export const terraced = (x, y) => Math.min(Math.sin(x * .0091 + 1.3 * Math.sin(y * .0047)) + Math.sin(y * .0083 + 1.1 * Math.sin(x * .0053) + 2), .55 + Math.sin(x * .043 + 1.6 * Math.sin(y * .029)) + Math.sin(y * .037 + 1.4 * Math.sin(x * .023)));
export const RISE = 3.4, level = (x, y, z) => z / RISE + .18 * Math.sin(x * .05) + .16 * Math.sin(y * .061);
let pave;
// Ground material: the photo placed by position, turned to the dry season, with scrub, stones, terrace walls, rock and strands.
function groundMaterial(map, box) {
  const m = new THREE.MeshLambertMaterial({color: 0xffffff});
  m.userData.u = {uMap: {value: map}, uBox: {value: box}, uEye: eye, uPave: {value: pave ||= roadTexture('stone')}};
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = 'attribute vec4 town; varying vec4 vTown; varying vec3 vP, vN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vTown = town; vN = normal;');
    sh.fragmentShader = 'varying vec4 vTown; varying vec3 vP, vN;\nuniform sampler2D uMap, uPave; uniform vec4 uBox; uniform vec3 uEye;\n' + NOISE + `
  // Scattered discs on a grid of side s: cover, height from rim to top, and a number for each.
  vec3 discs(vec2 p, float s, float full) { p /= s; vec2 i = floor(p), f = fract(p) - 0.5; float h = hh(i + 3.0); f -= 0.36 * (vec2(hh(i + 7.0), hh(i + 13.0)) - 0.5); float r = 0.2 + 0.26 * hh(i + 19.0), e = length(f * vec2(1.0, 0.8 + 0.5 * h)) / r * (0.7 + 0.7 * nn(p * 5.0)); return step(hh(i + 29.0), full) * vec3(1.0 - smoothstep(0.75, 1.05, e), 1.0 - min(e, 1.0), 0.0) + vec3(0.0, 0.0, h); }
  // Rounded stones side by side: distance to the nearest middle, and its number.
  vec2 cobbles(vec2 p) { vec2 i = floor(p), f = fract(p), b = vec2(9.0, 0.0); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec2 o = vec2(x, y); float h = hh(i + o), e = length((o + 0.08 + 0.84 * vec2(hh(i + o + 5.0), hh(i + o + 17.0)) - f) * vec2(1.0, 0.75 + 0.6 * h)); if (e < b.x) b = vec2(e, h); } return b; }
  float bump = 0.0;
` + sh.fragmentShader.replace('#include <map_fragment>', `
  vec2 q = vec2(vP.x, -vP.z); vec3 c = texture2D(uMap, (q - uBox.xy) / uBox.zw).rgb;
  float d = distance(uEye, vP), px = length(fwidth(q)), slope = length(vN.xz) / max(vN.y, 0.05);
  #define SEEN(m) (1.0 - smoothstep(0.3, 1.0, px / (m)))
  mat2 turn = mat2(0.8, 0.6, -0.6, 0.8); vec2 q1 = turn * q, q2 = turn * q1, q3 = turn * q2;
  float n0 = nn(q1 * 0.045), n1 = nn(q1 * 0.31), n2 = mix(0.5, nn(q2 * 1.3), SEEN(0.8)), n3 = mix(0.5, nn(q3 * 5.0), SEEN(0.2)), n4 = mix(0.5, nn(q1 * 23.0), SEEN(0.045));
  float lum = dot(c, vec3(0.3, 0.59, 0.11)), green = smoothstep(0.0, 0.035, c.g - c.r) * (1.0 - vTown.x), open = 1.0 - vTown.x;
  // Hills of the dry season: brown scrub, pinkish earth, pale gold grass.
  vec3 dry = mix(vec3(0.082, 0.064, 0.042), vec3(0.235, 0.175, 0.125), smoothstep(0.025, 0.13, lum)); dry = mix(dry, vec3(0.46, 0.365, 0.27), smoothstep(0.12, 0.36, lum)) * mix(vec3(1.05, 0.97, 0.95), vec3(1.05, 1.0, 0.82), nn(q * 0.007) * 0.6 + n0 * 0.4);
  c = mix(c, dry, (0.86 - 0.3 * smoothstep(0.35, 0.6, lum)) * open);
  c *= 0.62 + 0.3 * n1 + 0.2 * n2 + 0.22 * n3 + 0.16 * n4; bump += 0.12 * n2 * SEEN(1.0) + 0.05 * n3 * SEEN(0.25) + 0.012 * n4;
  float hill = open * smoothstep(8.0, 22.0, vTown.y);
  // Cushions of scrub seen from afar, thicker where the photo is dark.
  float thick = clamp(0.2 + 0.75 * smoothstep(0.2, 0.05, lum) + 0.5 * (n0 - 0.5), 0.05, 0.9) * (1.0 - 0.55 * smoothstep(0.55, 1.0, slope));
  for (int k = 0; k < 2; k++) { float s = k == 0 ? 2.3 : 5.2, a = SEEN(s * 0.5) * (k == 0 ? smoothstep(26.0, 58.0, d) : 0.8 * smoothstep(40.0, 90.0, d)); if (a * hill < 0.01) continue;
    vec3 b = discs(k == 0 ? q1 : q2, s, thick); vec3 t = b.z < 0.35 ? vec3(0.2, 0.135, 0.045) : b.z < 0.6 ? vec3(0.17, 0.09, 0.04) : b.z < 0.75 ? vec3(0.15, 0.13, 0.105) : vec3(0.085, 0.085, 0.032);
    c = mix(c, t * (0.35 + 1.0 * b.y) * (0.7 + 0.6 * n2), a * hill * b.x); }
  // Stones and gravel between them.
  if (d < 45.0) { vec2 g = cobbles(q2 * 9.0 + 0.7 * n3); float a = (1.0 - smoothstep(14.0, 32.0, d)) * hill * step(0.52 + 0.3 * n1, g.y) * (1.0 - smoothstep(0.22, 0.38, g.x + 0.2 * (n4 - 0.5))); c = mix(c, c * (0.75 + 0.9 * fract(g.y * 17.0)) + 0.015, 0.8 * a); bump += 0.04 * a * (0.4 - g.x); }
  { vec3 b = discs(q3, 3.4, 0.12 + 0.5 * smoothstep(0.25, 0.7, slope)); c = mix(c, vec3(0.4, 0.32, 0.26) * (0.55 + 0.7 * b.y), hill * b.x * SEEN(1.6) * smoothstep(30.0, 60.0, d) * step(0.4, b.z) * 0.8); }
  // Dry-stone walls along the contours.
  float zone = min(sin(q.x * 0.0091 + 1.3 * sin(q.y * 0.0047)) + sin(q.y * 0.0083 + 1.1 * sin(q.x * 0.0053) + 2.0), 0.55 + sin(q.x * 0.043 + 1.6 * sin(q.y * 0.029)) + sin(q.y * 0.037 + 1.4 * sin(q.x * 0.023))), lv = vP.y / ${RISE.toFixed(1)} + 0.18 * sin(q.x * 0.05) + 0.16 * sin(q.y * 0.061), off = (fract(lv + 0.5) - 0.5) * ${RISE.toFixed(1)} / max(slope, 0.05);
  float held = smoothstep(0.0, 0.25, zone) * smoothstep(0.1, 0.16, slope) * (1.0 - smoothstep(0.42, 0.55, slope)) * hill * (1.0 - smoothstep(900.0, 2600.0, d)), wide = max(0.42, px * 0.55);
  c *= 1.0 - 0.36 * held * smoothstep(-2.6, -0.3, off) * (1.0 - smoothstep(-0.3, 0.2, off)) * min(1.0, 1.4 / max(px, 0.01)); c *= 1.0 + 0.22 * held * smoothstep(0.0, 0.6, off) * (1.0 - smoothstep(1.5, 5.0, off));
  c = mix(c, vec3(0.3, 0.25, 0.2) * (0.6 + 0.9 * n2 * n3 * 2.0), held * smoothstep(20.0, 60.0, d) * (1.0 - smoothstep(wide * 0.6, wide, abs(off))) * min(1.0, 0.75 / max(px, 0.01)));
  // Bare rock on steep ground: ochre by the sea, grey-pink above, split by joints.
  float sea = 1.0 - smoothstep(25.0, 80.0, vTown.y + 40.0 * (n0 - 0.5)), rocky = open * max(smoothstep(0.62, 0.8, slope + 0.35 * (n1 - 0.5)), sea * smoothstep(0.13, 0.27, slope + 0.25 * (n1 - 0.5)));
  rocky = max(rocky, open * (1.0 - smoothstep(3.0, 9.0, vTown.y + 5.0 * n1)) * (1.0 - smoothstep(2.0, 5.0, vTown.w)));
  vec2 w = vec2(q1.x * 0.24 + q1.y * 0.1, vP.y * 0.5 + q1.y * 0.17) + 1.2 * vec2(n1, n0); float j1 = abs(nn(w) - 0.5), j2 = abs(nn(w * 3.3 + 9.0) - 0.5), crack = mix(1.0, smoothstep(0.0, 0.05, j1 + 0.12 * n2), SEEN(1.5)) * mix(1.0, 0.6 + 0.4 * smoothstep(0.0, 0.07, j2 + 0.1 * n3), SEEN(0.5));
  vec3 stone = mix(vec3(0.38, 0.31, 0.255), mix(vec3(0.76, 0.52, 0.26), vec3(0.5, 0.26, 0.14), smoothstep(0.55, 0.75, n0 * 0.6 + n1 * 0.4)), sea * 0.85) * (0.6 + 0.5 * nn(w * 1.7) + 0.35 * n3); stone = mix(stone, vec3(0.5, 0.45, 0.39), sea * (1.0 - smoothstep(0.8, 3.0, vP.y))) * (0.35 + 0.65 * crack);
  c = mix(c, stone, 0.88 * rocky); bump += rocky * (0.5 * crack * SEEN(1.5) + 0.5 * nn(w * 1.7));
  // Strand: pale trodden sand, or pebbles of every colour, with the line of dry seaweed.
  float strand = (vTown.w > 1.0 ? 1.0 - smoothstep(vTown.w * 0.6, vTown.w, vTown.y + 3.0 * (n1 - 0.5)) : 0.0) * smoothstep(0.1, 0.2, lum + (vTown.w > 9.0 ? 1.0 : 0.4) * (1.0 - smoothstep(4.0, 12.0, vTown.y))) * open * (1.0 - rocky); if (vTown.w > 60.0) strand = max(strand, smoothstep(0.27, 0.34, lum) * open * (1.0 - smoothstep(150.0, 230.0, vTown.y)));
  if (strand > 0.01) {
    float tread = nn(q1 * 2.3) * 0.6 + nn(q2 * 4.7) * 0.4; vec3 sand = vec3(0.62, 0.49, 0.335) * (0.84 + 0.2 * mix(0.5, tread, SEEN(0.4)) + 0.12 * n4), shingle = mix(vec3(0.62, 0.48, 0.37), mix(vec3(0.34, 0.24, 0.18), vec3(0.42, 0.31, 0.235), n1), smoothstep(0.85, 1.0, vTown.z)) * (0.75 + 0.5 * n3);
    float fine = 1.0 - smoothstep(14.0, 34.0, d);
    if (vTown.z > 0.05 && fine > 0.0) { vec2 g = cobbles(q * 13.0); float h = g.y, v = fract(h * 23.0); vec3 t = h < 0.3 ? vec3(0.5, 0.4, 0.3) : h < 0.5 ? vec3(0.33, 0.17, 0.11) : h < 0.68 ? vec3(0.22, 0.21, 0.21) : h < 0.85 ? vec3(0.4, 0.29, 0.22) : vec3(0.66, 0.62, 0.56); t = mix(t * 0.45 + vec3(0.4, 0.31, 0.235), t * 0.62 + vec3(0.145, 0.105, 0.08), smoothstep(0.85, 1.0, vTown.z)); shingle = mix(shingle, t * (0.75 + 0.55 * v) * (1.2 - 0.95 * smoothstep(0.2, 0.65, g.x)), fine); bump = mix(bump, 0.05 * (0.6 - g.x), fine * strand * vTown.z); }
    float line = vTown.y - 4.6 - 1.6 * n0 - 1.2 * n1, weed = (1.0 - smoothstep(0.1, 0.5, abs(line))) * smoothstep(0.46, 0.62, nn(q2 * 0.9) * 0.6 + n3 * 0.4);
    c = mix(c, mix(mix(sand, shingle, vTown.z), vec3(0.085, 0.055, 0.03), 0.7 * weed), 0.93 * strand); bump = mix(bump, mix(0.07 * tread * SEEN(0.4), bump, vTown.z), strand);
  }
  // Worn paving between the houses of a village.
  c = mix(c, texture2D(uPave, q / 3.0).rgb * (0.78 + 0.44 * nn(q1 * 0.35)), vTown.x * (1.0 - smoothstep(60.0, 260.0, d)) * smoothstep(0.35, 0.55, vTown.x * 0.7 + 0.3 * n1));
  // Wet sand at the edge of the water.
  c *= mix(0.6, 1.0, smoothstep(0.14, 0.42, vP.y));
  diffuseColor.rgb = c;`).replace('#include <normal_fragment_maps>', `
  { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); bump *= 1.0 - smoothstep(60.0, 260.0, d); vec3 slant = sign(det) * (dFdx(bump) * r1 + dFdy(bump) * r2); normal = normalize(abs(det) * normal - slant); }`);
  };
  return m;
}

export const chunks = new Map(); const loader = new THREE.TextureLoader();
let overview, wholeBox;
// Phones hold the photos at half size.
const SMALL = matchMedia('(pointer: coarse)').matches;
const N = () => world.chunk / world.step;
export function buildTerrain(scene) {
  overview = loader.load('world/island.jpg'); overview.colorSpace = THREE.SRGBColorSpace; overview.anisotropy = 8;
  const [x0, x1, y0, y1] = world.bounds; wholeBox = new THREE.Vector4(x0, y0, x1 - x0, y1 - y0);
  const n = N(), fine = [], coarse = [], W = n + 1;
  const grid = (out, s) => { for (let j = 0; j < n; j += s) for (let i = 0; i < n; i += s) { const a = j * W + i, b = a + s, c = a + s * W, d = c + s; out.push(a, b, c, b, d, c); } };
  grid(fine, 1); grid(coarse, 4);
  const iFine = new THREE.BufferAttribute(new Uint16Array(fine), 1), iCoarse = new THREE.BufferAttribute(new Uint16Array(coarse), 1);
  for (const [cx, cy] of world.chunks) {
    const X = cx * world.chunk, Y = cy * world.chunk, i0 = (X - x0) / world.step, j0 = (Y - y0) / world.step, pos = new Float32Array(3 * W * W), nor = new Float32Array(3 * W * W), tw = new Float32Array(4 * W * W);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = 3 * (j * W + i), I = i0 + i, J = j0 + j, dx = (node(I - 1, J) - node(I + 1, J)) / (2 * world.step), dy = (node(I, J - 1) - node(I, J + 1)) / (2 * world.step), l = Math.hypot(dx, dy, 1);
      const gx = X + i * world.step, gy = Y + j * world.step; const [wide, pebbles] = beach(gx, gy); tw.set([town(gx, gy), shore(gx, gy), pebbles, wide], 4 * (j * W + i));
      pos.set([X + i * world.step, node(I, J), -(Y + j * world.step)], k); nor.set([dx / l, 1 / l, -dy / l], k);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('town', new THREE.BufferAttribute(tw, 4)); g.setIndex(iCoarse);
    const m = new THREE.Mesh(g, groundMaterial(overview, wholeBox)); m.receiveShadow = true; m.name = 'ground'; scene.add(m);
    chunks.set(cx + '_' + cy, {cx, cy, m, near: false, x: X + world.chunk / 2, y: Y + world.chunk / 2, parts: null, iFine, iCoarse});
  }
}
// Distance from a point to the square of a chunk.
const chunkDist = (c, x, y) => { const s = world.chunk / 2; return Math.hypot(Math.max(0, Math.abs(x - c.x) - s), Math.max(0, Math.abs(y - c.y) - s)); };
// Chunks coming near get their photo and `fill` adds their trees and roads; those left behind give them back.
export function streamChunks(x, y, fill, drop) {
  for (const c of chunks.values()) {
    const d = chunkDist(c, x, y);
    if (d < NEAR && !c.near) {
      c.near = true; c.m.geometry.setIndex(c.iFine);
      loader.load(`world/chunks/${c.cx}_${c.cy}.jpg`, t => {
        if (!c.near) return t.dispose();
        if (SMALL) { const k = document.createElement('canvas'); k.width = k.height = 1024; k.getContext('2d').drawImage(t.image, 0, 0, 1024, 1024); t.image = k; }
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; c.photo = t;
        const u = c.m.material.userData.u; u.uMap.value = t; u.uBox.value = new THREE.Vector4(c.cx * world.chunk, c.cy * world.chunk, world.chunk, world.chunk);
      });
      fill(c);
    } else if (d > NEAR + 500 && c.near) {
      c.near = false; c.m.geometry.setIndex(c.iCoarse); const u = c.m.material.userData.u; u.uMap.value = overview; u.uBox.value = wholeBox;
      if (c.photo) { c.photo.dispose(); c.photo = null; }
      drop(c);
    }
  }
}
// Neighbouring islands on the horizon, hazy.
export function buildHorizon(scene) {
  const A = world.around, pos = [], idx = [];
  for (let j = 0; j < A.ny; j++) for (let i = 0; i < A.nx; i++) pos.push(A.x0 + i * A.step, world.far[j * A.nx + i] > 1 ? world.far[j * A.nx + i] : -30, -(A.y0 + j * A.step));
  for (let j = 0; j < A.ny - 1; j++) for (let i = 0; i < A.nx - 1; i++) {
    const a = j * A.nx + i, b = a + 1, c = a + A.nx, d = c + 1; if (Math.max(world.far[a], world.far[b], world.far[c], world.far[d]) < 2) continue; idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({color: 0x9a8a68})); m.name = 'horizon'; scene.add(m);
}

// Roads as ribbons laid on the ground, by chunk of their first point's square.
const PAVED = new Set(['steps', 'pedestrian', 'footway']), TAR = new Set(['secondary', 'tertiary', 'unclassified', 'residential']);
export function roadTexture(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = {tar: '#77746e', stone: '#a59a89', quay: '#b3aa9a', earth: '#a8977a'}[kind]; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 2600; k++) { const v = hash(k, 1); g.fillStyle = `rgba(${v < .5 ? '40,34,26' : '255,248,230'},${.05 + .1 * hash(k, 2)})`; g.fillRect(hash(k, 3) * 256, hash(k, 4) * 256, 1 + 3 * hash(k, 5), 1 + 3 * hash(k, 6)); }
  if (kind === 'stone') {
    // Small worn stones of uneven size, dark, close-set, their faces polished by steps.
    const n = 512, M = 16, u = n / M; c.width = c.height = n; const im = g.createImageData(n, n), P = (i, j, k) => (k ? j : i) * u + u * (.5 + .98 * (hash((i + M) % M, (j + M) % M, 7 + k) - .5));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let a = 1e9, b = 1e9, w = 0; const I = Math.floor(x / u), J = Math.floor(y / u), wx = x + 3 * Math.sin(y * .16), wy = y + 3 * Math.sin(x * .13);
      for (let j = J - 1; j <= J + 1; j++) for (let i = I - 1; i <= I + 1; i++) { const q = hash((i + M) % M, (j + M) % M, 12), d = Math.abs(P(i, j, 0) - wx) * (.6 + .5 * q) + Math.abs(P(i, j, 1) - wy) * (1.1 - .5 * q) - 6 * q; if (d < a) { b = a; a = d; w = (i + M) % M * 31 + (j + M) % M; } else if (d < b) b = d; }
      const k = 4 * (y * n + x), e = Math.min(1, Math.max(0, b - a - 3 * hash(x >> 3, y >> 3, 8)) / 3), t = (.84 + .16 * e) * (.9 + .18 * hash(w, 9)) * (.84 + .3 * hash(x, y, 5)) * (.9 + .2 * hash(x >> 2, y >> 2, 6)) * (.93 + .14 * hash(x >> 4, y >> 4, 10)), warm = hash(w, 11);
      im.data[k] = (140 + 10 * warm) * t; im.data[k + 1] = (131 + 5 * warm) * t; im.data[k + 2] = (119 - 4 * warm) * t; im.data[k + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let roadMats;
export function buildRoads(c) {
  roadMats ||= Object.fromEntries(['tar', 'stone', 'earth'].map((k, i) => [k, new THREE.MeshLambertMaterial({map: roadTexture(k), polygonOffset: true, polygonOffsetFactor: -2 - i, polygonOffsetUnits: -6 - i})]));
  if (!world.roadsOf) {
    world.roadsOf = new Map();
    for (const r of world.roads) { const k = Math.floor(r.p[0] / world.chunk) + '_' + Math.floor(r.p[1] / world.chunk); if (!world.roadsOf.has(k)) world.roadsOf.set(k, []); world.roadsOf.get(k).push(r); }
  }
  const B = {tar: {p: [], uv: [], i: []}, stone: {p: [], uv: [], i: []}, earth: {p: [], uv: [], i: []}};
  for (const r of world.roadsOf.get(c.cx + '_' + c.cy) || []) {
    const b = B[TAR.has(r.k) ? 'tar' : PAVED.has(r.k) || r.w < 4 && town(...r.p.slice(0, 2)) > .5 ? 'stone' : 'earth'], pts = [];
    for (let k = 2; k < r.p.length; k += 2) { const [x0, y0, x1, y1] = r.p.slice(k - 2, k + 2), n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2.5)); for (let q = k > 2 ? 1 : 0; q <= n; q++) pts.push([x0 + (x1 - x0) * q / n, y0 + (y1 - y0) * q / n]); }
    let s = 0; const base = b.p.length / 3, across = 4;
    pts.forEach(([x, y], k) => {
      const [ax, ay] = pts[Math.max(0, k - 1)], [bx, by] = pts[Math.min(pts.length - 1, k + 1)], l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l;
      if (k) s += Math.hypot(x - ax, y - ay);
      for (let q = 0; q <= across; q++) { const t = (q / across - .5) * r.w, X = x + nx * t, Y = y + ny * t; b.p.push(X, ground(X, Y) + .1, -Y); b.uv.push(t / 3, s / 3); }
      if (k) for (let q = 0; q < across; q++) { const a = base + (k - 1) * (across + 1) + q, d = a + across + 1; b.i.push(a, d, a + 1, a + 1, d, d + 1); }
    });
  }
  return Object.entries(B).filter(([, b]) => b.i.length).map(([k, b]) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); g.setIndex(b.i); g.computeVertexNormals();
    const m = new THREE.Mesh(g, roadMats[k]); m.receiveShadow = true; m.name = 'road'; return m;
  });
}
// Distance to the nearest road edge within its 20 m cell, for the scrub to keep off.
let roadCells;
export function onRoad(x, y, pad = .6) {
  if (!roadCells) {
    roadCells = new Map();
    for (const r of world.roads) for (let k = 2; k < r.p.length; k += 2) {
      const a = [r.p[k - 2], r.p[k - 1]], b = [r.p[k], r.p[k + 1]], w = r.w / 2 + 2;
      for (let i = Math.floor((Math.min(a[0], b[0]) - w) / 20); i <= Math.floor((Math.max(a[0], b[0]) + w) / 20); i++) for (let j = Math.floor((Math.min(a[1], b[1]) - w) / 20); j <= Math.floor((Math.max(a[1], b[1]) + w) / 20); j++) {
        const q = i + '_' + j; if (!roadCells.has(q)) roadCells.set(q, []); roadCells.get(q).push([a, b, r.w / 2]);
      }
    }
  }
  return (roadCells.get(Math.floor(x / 20) + '_' + Math.floor(y / 20)) || []).some(([a, b, w]) => segDist(x, y, a, b) < w + pad);
}
