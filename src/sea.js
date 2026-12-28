// The sea: wind waves by bay, water that takes red away first, a bed of sand, stones and seagrass, reflections, surf.
import {halved} from './halves.js';
import * as THREE from 'three';
import {texture} from './get.js';
import {world, NOISE, WATER, clock, beach, shore} from './world.js';
import {uSun, uSunLight, uNight, uLut, SKY} from './sky.js';
import {behind, depthDefines, DEPTH, HAZE} from './render.js';
import {buildWakes} from './wake.js';
import {once} from './spare.js';
import {plan, take} from './ahead.js';
import {waveTile, swell, broad, lined, MEADOW, FIELDS, FALL} from './waves.js';

const CELL = 50;
// Coast by grid node: distance out from the shore and height of the ground, metres.
function coast() {
  const {nx, ny, step} = world, [x0, x1, y0, y1] = world.bounds, data = new Uint16Array(nx * ny * 2), half = THREE.DataUtils.toHalfFloat, open = half(127), low = half(-3);
  // Six million nodes of whole numbers, decimetres and centimetres: their halves are looked up. Deep water and dry land have no detail to carry.
  const away = new Uint16Array(65536), high = new Uint16Array(65536); for (let v = -32768; v < 32768; v++) { away[v & 65535] = half(-v / 10); high[v & 65535] = half(Math.max(-6, Math.min(12, v / 100))); }
  const {shore: S, h} = world; for (let k = 0; k < nx * ny; k++) { const s = S[k]; if (s <= -1270) { data[2 * k] = open; data[2 * k + 1] = low; } else { data[2 * k] = away[s & 65535]; data[2 * k + 1] = high[h[k] & 65535]; } }
  const map = once(new THREE.DataTexture(data, nx, ny, THREE.RGFormat, THREE.HalfFloatType)); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  return {map, box: new THREE.Vector4(x0 - step / 2, y0 - step / 2, x1 - x0 + step, y1 - y0 + step)};
}
// What the nearest coast is like, by cells: wind and swell let in, sand, pebbles, broad sands that go on under the water.
function coves() {
  const [x0, x1, y0, y1] = world.bounds, nx = Math.ceil((x1 - x0) / CELL) + 1, ny = Math.ceil((y1 - y0) / CELL) + 1, data = new Uint8Array(4 * nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let x = x0 + i * CELL, y = y0 + j * CELL; const k = 4 * (j * nx + i), s = shore(x, y); data[k] = 255; if (s <= -127 || s > 60) continue;
    data[k] = 255 * swell(shore, x, y);
    // Down the distance to the land.
    for (let n = 0; n < 5; n++) { const d = shore(x, y) - 4, gx = shore(x + 8, y) - shore(x - 8, y), gy = shore(x, y + 8) - shore(x, y - 8), l = Math.hypot(gx, gy) || 1; x -= gx / l * d; y -= gy / l * d; }
    const [wide, pebbles] = lined(x, y) ? [14, 1] : beach(x, y), strand = Math.max(0, Math.min(1, (wide - 6) / 8)); data[k + 1] = 255 * strand; data[k + 2] = 255 * pebbles; data[k + 3] = broad(x, y) ? 255 : 0;
  }
  const map = new THREE.DataTexture(data, nx, ny); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  return {map, box: new THREE.Vector4(x0 - CELL / 2, y0 - CELL / 2, nx * CELL, ny * CELL)};
}
// Rings around the eye, tight near it, out past the horizon.
function rings(sectors = 96) {
  const pos = [0, 0, 0], idx = []; let n = 0; for (let r = .6; r < 80000; r *= r < 60 ? 1.16 : 1.4) { n++; for (let k = 0; k < sectors; k++) { const a = 2 * Math.PI * (k + .5 * (n % 2)) / sectors; pos.push(r * Math.cos(a), 0, r * Math.sin(a)); } }
  for (let k = 0; k < sectors; k++) idx.push(0, 1 + (k + 1) % sectors, 1 + k);
  for (let j = 1; j < n; j++) for (let k = 0; k < sectors; k++) { const q = (k + 1) % sectors, a = 1 + (j - 1) * sectors + k, b = 1 + (j - 1) * sectors + q, c = a + sectors, d = b + sectors; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const photo = name => { const t = texture(`assets/tex/${name}_c.webp`, undefined, halved.bed ? [512, 512] : undefined); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };

const PLACE = `
uniform sampler2D tCoast, tCove; uniform vec4 uCoast, uCove; uniform float uTime;
// Distance out from the shore, metres, evened out so that depths follow no grid.
float shoreAt(vec2 p) {
  vec2 u = (p - uCoast.xy) / uCoast.zw; if (any(lessThan(u, vec2(0.0))) || any(greaterThan(u, vec2(1.0)))) return 127.0; vec2 e = 6.0 / uCoast.zw;
  return max(0.0, 0.25 * (texture2D(tCoast, u + e).r + texture2D(tCoast, u - e).r + texture2D(tCoast, u + vec2(e.x, -e.y)).r + texture2D(tCoast, u + vec2(-e.x, e.y)).r));
}
// Wind, sand, pebbles, broad sands.
vec4 coveAt(vec2 p) { vec2 u = (p - uCove.xy) / uCove.zw; if (any(lessThan(u, vec2(0.0))) || any(greaterThan(u, vec2(1.0)))) return vec4(1.0, 0.0, 0.0, 0.0); return texture2D(tCove, u); }
// Waves reach the shore one after the other, not everywhere at once: share of the way to the next one.
float beat(vec2 p) { return uTime * 0.17 + nn(p * 0.021) * 1.7 + nn(p * 0.09) * 0.35; }
float surf(vec4 cove) { return smoothstep(0.2, 0.58, cove.x) * (0.55 + 0.45 * cove.y); }
`;
const VERTEX = `varying vec3 vW;` + NOISE + PLACE + `
void main() {
  vW = vec3(position.x + cameraPosition.x, ${WATER.toFixed(3)}, position.z + cameraPosition.z); vec2 p = vec2(vW.x, -vW.z); float r = length(position.xz);
  // Swash: the water climbs the strand as each wave comes in.
  if (r < 150.0) vW.y += (0.012 + 0.05 * surf(coveAt(p))) * sin(6.2831853 * (beat(p) + 0.8)) * (1.0 - smoothstep(60.0, 150.0, r)) * (1.0 - smoothstep(12.0, 40.0, shoreAt(p)));
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const FRAGMENT = `
uniform sampler2D tScene, tWaves, tSand, tPebbles, tRock; uniform vec3 uSun, uSunLight; uniform float uNight; uniform vec2 uPx; uniform mat3 uTurn; varying vec3 vW;` + NOISE + SKY + DEPTH + HAZE + PLACE + `
// Height of the ground on the triangles of the relief.
float bedAt(vec2 p) {
  vec2 q = (p - uCoast.xy) / uCoast.zw * vec2(textureSize(tCoast, 0)) - 0.5, f = fract(q); ivec2 i = ivec2(floor(q)); if (any(lessThan(i, ivec2(0))) || any(greaterThanEqual(i, textureSize(tCoast, 0) - 1))) return -3.0;
  float b = texelFetch(tCoast, i + ivec2(1, 0), 0).g, c = texelFetch(tCoast, i + ivec2(0, 1), 0).g, h;
  if (f.x + f.y <= 1.0) { float a = texelFetch(tCoast, i, 0).g; h = a + (b - a) * f.x + (c - a) * f.y; } else { float d = texelFetch(tCoast, i + ivec2(1, 1), 0).g; h = d + (c - d) * (1.0 - f.x) + (b - d) * (1.0 - f.y); }
  return h;
}
// One layer of waves, L metres a tile, run by the wind: slopes and, in z, their mean square.
vec3 layer(vec2 p, vec2 w, float L, float speed) { vec2 v = vec2(-w.y, w.x); vec4 s = texture2D(tWaves, vec2(dot(p, w) - speed * uTime, dot(p, v)) / L); return vec3(w * s.x + v * s.y, s.z); }
vec3 waves(vec2 p, float wind) {
  vec3 a = layer(p, vec2(0.342, -0.940), 71.0, 2.6), b = layer(p, vec2(0.669, -0.743), 19.0, 1.35), c = layer(p + 0.06 * a.xy, vec2(0.0, -1.0), 5.3, 0.62), d = layer(p, vec2(0.545, -0.839), 1.9, 0.31);
  vec4 k = vec4(0.25 + 0.75 * wind, 0.4 + 0.6 * wind, 1.0, 0.9) * vec4(0.055, 0.06, 0.062, 0.06) * (0.5 + 1.15 * wind);
  vec2 g = a.xy * k.x + b.xy * k.y + c.xy * k.z + d.xy * k.w;
  // What the pixel cannot show stays as roughness.
  vec4 lost = max(vec4(a.z - dot(a.xy, a.xy), b.z - dot(b.xy, b.xy), c.z - dot(c.xy, c.xy), d.z - dot(d.xy, d.xy)), 0.0); return vec3(g, dot(lost, k * k));
}
// Share of a light sent to the eye by the facets of the waves.
float sparkle(vec3 to, vec3 E, vec3 s) {
  vec3 H = normalize(to + E); vec2 h = -vec2(H.x, -H.z) / H.y - s.xy; float v = s.z * 0.5 + 0.0006;
  return min(exp(-dot(h, h) / (2.0 * v)) / (6.2831853 * v) * (0.02 + 0.98 * pow(1.0 - max(dot(H, E), 0.0), 5.0)) / (4.0 * max(E.y, 0.05) * pow(H.y, 4.0)), 30.0);
}
// Colour of the scene met by a ray from the water, in x y z; w tells whether it met any.
vec4 mirrored(vec3 from, vec3 dir) {
  // The same count of strides reaches the far shore from anywhere: longer first ones on far water keep the last from leaping a hill.
  float t = 0.35 + 0.035 * max(-from.z - 8.0, 0.0), last = 0.0, grow = pow(max(700.0, 4.0 * t) / t, 1.0 / 19.0);
  for (int i = 0; i < 20; i++) {
    vec3 q = from + dir * t; if (q.z > -0.2) break; vec2 uv = q.xy / (-q.z * uSpan) * 0.5 + 0.5; if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) break;
    float gap = -q.z - far(uv);
    if (gap > 0.0) {
      if (gap > 1.5 * (t - last) + 0.5) { last = t; t *= grow; continue; } // behind something near
      for (int k = 0; k < 5; k++) { float m = 0.5 * (last + t); q = from + dir * m; uv = q.xy / (-q.z * uSpan) * 0.5 + 0.5; if (-q.z - far(uv) > 0.0) t = m; else last = m; }
      vec2 e = smoothstep(vec2(0.0), vec2(0.08), uv) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - uv); vec2 o = vec2(0.0, 3.0 * uPx.y); return vec4((texture2D(tScene, uv).rgb * 2.0 + texture2D(tScene, uv + o).rgb + texture2D(tScene, uv - o).rgb) * 0.25, e.x * e.y * mix(1.0, 0.6, smoothstep(40.0, 250.0, t)));
    }
    last = t; t *= grow;
  }
  return vec4(0.0);
}
void main() {
  vec2 uv = gl_FragCoord.xy * uPx; vec3 here = (viewMatrix * vec4(vW, 1.0)).xyz; float self = -here.z; if (far(uv) < self) discard;
  vec2 p = vec2(vW.x, -vW.z); vec4 cove = coveAt(p); vec3 E = cameraPosition - vW; float dist = length(E), d = shoreAt(p), px = max(length(dFdx(p)), length(dFdy(p))); E /= dist;
  // Gusts darken the water in patches and streaks; far off, those finer than a pixel melt into their mean.
  float gust = mix(nn(p * vec2(0.011, 0.0045)), 0.5, smoothstep(12.0, 60.0, px)) * 0.6 + mix(nn(p * vec2(0.05, 0.02) + uTime * vec2(0.01, 0.03)), 0.5, smoothstep(3.0, 15.0, px)) * 0.4, wind = cove.x * smoothstep(-20.0, 90.0, d) * (0.45 + 1.1 * gust);
  // The cove of Grikos lies calm and mirrors its hill.
  float cala = 1.0 - smoothstep(200.0, 320.0, distance(p, vec2(-110.0, -2235.0))); wind *= 1.0 - 0.95 * cala;
  vec3 s = waves(p, wind); float swell = surf(cove);
  // A quay drops straight into deep water.
  float depth = max(vW.y - bedAt(p), 0.0), quay = smoothstep(1.8, 2.8, depth) * (1.0 - smoothstep(3.0, 9.0, d)), off = mix(depth * 4.0, d, smoothstep(4.0, 12.0, d)), way = beat(p);
  // Low waves turn to face the shore.
  float roll = fract(off / 7.5 + way), near = (1.0 - smoothstep(9.0, 34.0, off)) * smoothstep(0.0, 1.0, off) * (1.0 - quay);
  if (near > 0.0 && px < 3.0) { vec2 n = vec2(shoreAt(p + vec2(6.0, 0.0)) - shoreAt(p - vec2(6.0, 0.0)), shoreAt(p + vec2(0.0, 6.0)) - shoreAt(p - vec2(0.0, 6.0))); s.xy += n / (length(n) + 0.5) * near * (0.02 + 0.13 * swell) * (pow(1.0 - roll, 5.0) - 0.17 + 0.3 * nn(p * 0.8) * (1.0 - roll)); }
  float rough = sqrt(s.z + 0.0002); vec3 N = normalize(vec3(-s.x, 1.0, s.y));
  // Seen from low, the sides of the waves that face the eye hide the others.
  vec3 M = normalize(N + vec3(E.x, 0.0, E.z) * rough * 0.9 / (1.0 + max(E.y, 0.0) / (rough + 0.01))); float cosE = clamp(dot(M, E), 0.02, 1.0);
  float fres = 0.02 + 0.98 * pow(1.0 - cosE, 5.0 * exp(-2.69 * rough)) / (1.0 + 22.7 * pow(rough, 1.5));
  vec3 light = uSunLight * max(uSun.y, 0.0) * 0.3 + skyAt(vec3(0.0, 1.0, 0.0)) * 1.1;

  // The bed: slope by coast, sand and pebbles off the strands, rocks elsewhere, seagrass from three metres down.
  // Shingle in still water lies on a flat shelf.
  float field = 1.0 - smoothstep(0.75, 1.0, distance(p, vec2(${FIELDS[0]}, ${FIELDS[1]})) / float(${FIELDS[2]})), wide = max(cove.w, field), fall = 1.0 - smoothstep(0.75, 1.0, distance(p, vec2(${FALL[0]}, ${FALL[1]})) / float(${FALL[2]}));
  float shelf = cove.y * smoothstep(0.7, 0.95, cove.z) * (1.0 - smoothstep(0.12, 0.25, cove.x)); float z = min(depth, 0.35) + max(d - 1.0, 0.0) * mix(1.0, mix(0.35, 0.1, shelf), cove.y * (1.0 - wide) * (1.0 - smoothstep(mix(mix(3.0, 7.0, cove.z), 11.0, shelf), mix(mix(12.0, 24.0, cove.z), 40.0, shelf), d))) * mix(mix(0.2, mix(0.125, 0.17, cove.z), cove.y), mix(0.036, 0.026, field), wide) + d * d * mix(mix(0.0011, 0.0004, cove.w), 0.0003, field) + 7.0 * quay * (1.0 - shelf) + fall * 0.2 * clamp(d - 2.0, 0.0, 30.0); // Off the beach of Petra: a band of turquoise, then round dark beds of sea grass.
  float petra = 1.0 - smoothstep(150.0, 260.0, distance(p, vec2(-110.0, -3060.0))), teal = max(wide, 0.85 * petra); vec3 body = mix(mix(vec3(0.001, 0.062, 0.155), vec3(0.001, 0.15, 0.19), teal), vec3(0.001, 0.04, 0.132), smoothstep(mix(2.0, 5.0, teal), 16.0, z)), col = body * light;
  vec3 into = refract(-E, N, 0.75); float bay = max(cove.w * (1.0 - smoothstep(70.0, 110.0, d)), field * (1.0 - smoothstep(35.0, 70.0, d)));
  float beds = 0.0;
  if (z < 26.0) {
    vec2 b = p + vec2(into.x, -into.z) / max(-into.y, 0.4) * z; float n1 = nn(b * 0.07), n2 = nn(b * 0.31 + 5.0), stony = clamp(max(1.0 - cove.y, cove.z * cove.y) + 0.9 * (n1 * 0.6 + n2 * 0.4 - 0.62), 0.0, 1.0);
    vec3 sand = texture2D(tSand, b / 2.2).rgb * (0.85 + 0.3 * n2) * 1.05, stones = mix(texture2D(tPebbles, b / 1.7, 1.8 * smoothstep(0.03, 0.09, px)).rgb * 1.25, texture2D(tRock, b / 6.0).rgb * mix(vec3(0.75, 0.72, 0.6), vec3(0.28, 0.27, 0.18), smoothstep(0.35, 0.65, nn(b * 0.21 + 3.0))), (1.0 - cove.y) * smoothstep(0.3, 1.5, z));
    vec3 bed = mix(sand, stones, smoothstep(0.35, 0.6, stony));
    // The red-brown pebbles south of Petra go on under a hand of water.
    bed *= mix(vec3(1.0), vec3(1.0, 0.82, 0.64), (1.0 - smoothstep(90.0, 100.0, distance(p, vec2(-215.0, -3290.0)))) * (1.0 - smoothstep(0.08, 0.2, z)));
    // The first 80 m off Psili are bare sand, lit through.
    float lush = 1.0 - smoothstep(0.8, 1.0, distance(p, vec2(${MEADOW[0]}, ${MEADOW[1]})) / float(${MEADOW[2]})), grass = smoothstep(0.47, 0.6, nn(b * 0.022 + 8.0) * 0.55 + n1 * 0.25 + n2 * 0.2 + 0.1 * smoothstep(5.0, 11.0, z) + 0.2 * lush - 0.2 * bay + field * (1.7 * (0.75 * nn(p * 0.014 + 3.0) + 0.25 * nn(p * 0.05)) - 0.72)) * smoothstep(mix(mix(2.2, 1.5, field), 0.55, lush), mix(mix(4.0, 2.4, field), 1.1, lush), z + mix(n2, 0.5 * n1, lush)); // The beds off Petra: large dark patches with sharp edges, close in.
    beds = petra * smoothstep(0.555, 0.575, 0.72 * nn(p * 0.045 + 11.0) + 0.28 * nn(p * 0.13)) * smoothstep(9.0, 15.0, d) * (1.0 - smoothstep(70.0, 110.0, d)); grass = max(grass, beds); vec2 lean = b + 0.12 * sin(0.7 * uTime + b.yx * 1.3); float fine = 1.0 - smoothstep(0.02, 0.12, px), blade = mix(0.35, smoothstep(0.3, 0.85, nn(lean * vec2(16.0, 2.6)) * 0.55 + nn(vec2(lean.x * 9.0 + lean.y * 4.0, lean.y * 2.2 - lean.x)) * 0.45), fine); bed = mix(bed, mix(vec3(0.022, 0.04, 0.022), vec3(0.075, 0.095, 0.03), blade) * (0.45 + 1.1 * blade), 0.94 * grass);
    // Over a large field the water itself looks dark.
    col *= mix(vec3(1.0), vec3(0.6, 0.28, 0.5), field * grass);
    // Sunlight gathered in moving nets, uneven, lost among the blades.
    vec2 m = b + 0.9 * vec2(nn(b * 0.6), nn(b * 0.6 + 7.0)); float net = min(texture2D(tWaves, m / 2.6 + uTime * vec2(0.021, 0.013)).a, texture2D(tWaves, m.yx / 1.9 - uTime * vec2(0.017, 0.022) + 0.37).a); bed *= 1.0 + (1.2 * net * net * net * net - 0.18) * (0.5 + n2) * (1.0 - 0.7 * grass) * smoothstep(0.05, 0.5, z) * exp(-z * 0.25) * smoothstep(0.0, 0.3, uSun.y);
    vec3 seen = bed * light * mix(0.72, mix(0.5, mix(0.75, 1.05, max(bay, field)), wide), smoothstep(0.1, 1.2, z));
    // The ground itself at the very edge; hulls, chains and walls at any depth.
    vec2 ruv = uv + (viewMatrix * vec4(into.x + E.x * 0.75, 0.0, into.z + E.z * 0.75, 0.0)).xy * min(depth, 1.5) / (self * uSpan) * 0.5; float rz = far(ruv); if (rz < self) { ruv = uv; rz = far(uv); }
    vec3 q = cameraPosition + uTurn * at(ruv, rz); float bare = 1.0 - smoothstep(0.08, 0.5, depth), thing = rz < 400.0 ? smoothstep(0.35, 0.6, q.y - bedAt(vec2(q.x, -q.z))) : 0.0, sunk = max(vW.y - q.y, 0.0);
    // Sand under a hand of water loses its pink; at Meloi a strip of it looks violet-brown.
    vec3 sole = texture2D(tScene, ruv).rgb * mix(vec3(1.0), vec3(0.92, 0.97, 0.92), smoothstep(0.0, 0.12, depth) * (1.0 - thing)); seen = mix(seen, sole, max(bare, thing)); seen *= mix(vec3(1.0), vec3(0.93, 0.98, 1.2), fall * (1.0 - thing) * smoothstep(0.02, 0.12, depth) * (1.0 - smoothstep(1.5, 5.0, d))); float path = mix(z, min(z, sunk), thing) * (1.0 + 1.0 / max(-into.y, 0.6));
    vec3 through = exp(-path * mix(vec3(0.42, 0.115, 0.066), vec3(0.42, 0.08, 0.062), teal)); col = seen * through + col * (1.0 - through);
  }
  // Off Petra alone: green shallows, a band of turquoise, and beds that stay near black on it.
  if (petra > 0.0) { float green = petra * smoothstep(1.0, 6.0, d) * (1.0 - smoothstep(14.0, 28.0, d)), band = petra * smoothstep(12.0, 24.0, d) * (1.0 - smoothstep(42.0, 75.0, d));
    col = mix(col, col * vec3(0.8, 1.12, 0.82), green); col = mix(col, vec3(0.002, 0.2, 0.19) * light, 0.45 * band); col = mix(col, vec3(0.003, 0.022, 0.045) * light, 0.8 * beds); }
  // The cove of Vagia is a deep, full blue a few strokes from its pebbles.
  float vagia = (1.0 - smoothstep(220.0, 380.0, distance(p, vec2(900.0, 2960.0)))) * smoothstep(3.0, 16.0, d); if (vagia > 0.0) col = mix(col, vec3(0.001, 0.075, 0.17) * light, 0.7 * vagia);
  // Turquoise where Vagia's deep water meets the sand.
  float ford = (1.0 - smoothstep(220.0, 380.0, distance(p, vec2(900.0, 2960.0)))) * smoothstep(1.5, 5.0, d) * (1.0 - smoothstep(12.0, 30.0, d)); if (ford > 0.0) col = mix(col, vec3(0.002, 0.2, 0.25) * light, 0.4 * ford);
  // The bay of Psili Ammos: a broad, bright turquoise before the deep blue.
  float psili = (1.0 - smoothstep(240.0, 340.0, distance(p, vec2(-1470.0, -4965.0)))) * smoothstep(8.0, 22.0, d) * (1.0 - smoothstep(130.0, 200.0, d)); if (psili > 0.0) col = mix(col, vec3(0.003, 0.25, 0.25) * light, 0.4 * psili);
  // The bay of Meloi is a deeper blue a few strokes from the sand.
  float meloi = (1.0 - smoothstep(220.0, 340.0, distance(p, vec2(-735.0, 935.0)))) * smoothstep(3.0, 18.0, d); if (meloi > 0.0) col = mix(col, vec3(0.001, 0.072, 0.17) * light, 0.6 * meloi);
  // And the bay of Agriolivado.
  float agrio = (1.0 - smoothstep(230.0, 330.0, distance(p, vec2(-640.0, 2120.0)))) * smoothstep(6.0, 26.0, d); if (agrio > 0.0) col = mix(col, vec3(0.001, 0.07, 0.17) * light, 0.45 * agrio);
  // Its shallows are a strong turquoise.
  float shoal = (1.0 - smoothstep(230.0, 330.0, distance(p, vec2(-640.0, 2120.0)))) * smoothstep(1.5, 7.0, d) * (1.0 - smoothstep(18.0, 45.0, d)); if (shoal > 0.0) col = mix(col, vec3(0.002, 0.23, 0.33) * light, 0.5 * shoal);
  // Sky and coast in the mirror of the waves; the sky a little deeper in tint, as src/render.js shows it.
  vec3 R = reflect(-E, M); R.y = abs(R.y); vec3 mirror = skyAt(normalize(R + vec3(0.0, 0.01, 0.0))); mirror = max(mix(vec3(dot(mirror, vec3(0.2126, 0.7152, 0.0722))), mirror, 1.12), 0.0);
  // Its water is dark and warm near the strand.
  mirror = mix(mirror, vec3(0.035, 0.031, 0.015), cala * 0.7 * (1.0 - smoothstep(0.06, 0.3, R.y))); col = mix(col, col * vec3(0.66, 0.64, 0.45), cala * (1.0 - smoothstep(25.0, 90.0, d)));
  if (fres > 0.03 && dist < 1200.0) { vec4 m = mirrored(here, normalize((viewMatrix * vec4(R, 0.0)).xyz)); mirror = mix(mirror, m.rgb, m.a); }
  // Over a bed a hand deep the eye sees the ground, not the sky; at Meloi the blue of the water outweighs the hills in it.
  col = mix(col, mirror, fres * (1.0 - max(0.4 * max(bay, field), 0.55 * fall)) * mix(0.2, 1.0, smoothstep(0.1, 1.0, mix(depth, 0.6 * z, shelf))));
  col *= mix(vec3(1.0), vec3(0.78, 0.72, 0.52), cala);
  // Sun, then moon, on the facets that send them to the eye.
  if (uSun.y > -0.02) col += uSunLight * sparkle(uSun, E, s) * smoothstep(-0.02, 0.05, uSun.y);
  if (uNight > 0.5) col += vec3(0.1, 0.14, 0.2) * sparkle(normalize(vec3(0.35, 0.55, 0.5)), E, s) * (2.0 * uNight - 1.0);
  // Surf: each wave breaks, runs in, and leaves lace that thins out behind it.
  if (off < 34.0 && px < 8.0) {
    float power = swell * (0.65 + 0.7 * nn(p * 0.045 + 0.02 * uTime)), reach = mix(1.5, 8.0, power), inside = 1.0 - smoothstep(reach * 0.5, reach, off + 2.0 * (nn(p * 0.4) - 0.5));
    // Only the lip of the wave is solid white; it frays to landward, tears open behind, and further out breaks in pieces along the shore.
    float turn = off / 7.5 + way + 0.16 * (nn(p * 0.7 + 9.0) - 0.5) + 0.06 * (nn(p * 2.6) - 0.5), after = fract(turn), front = smoothstep(0.86, 1.0, after), piece = mix(smoothstep(0.38, 0.8, nn(p * 0.085 + 5.3 * floor(turn + 0.5))) * mix(1.0, 0.4, smoothstep(2.0, 7.0, off)), 1.0, cove.w);
    float torn = 0.55 + 0.9 * nn(p * 0.55 + vec2(0.1 * uTime, 0.0)), rim = exp(-off * 1.1) * mix(smoothstep(0.35, 0.75, nn(p * 0.3 + 0.1 * uTime)), 0.7, cove.y), lip = max(exp(-after * 22.0), front * front) * inside * power * piece, cover = clamp(min((0.75 * max(exp(-after * 3.0), front) * inside * piece + rim) * torn * (0.05 + 0.85 * power), 0.36) + 0.5 * lip * torn, 0.0, 1.0) * (1.0 - quay);
    // The last of every wave: a thin broken line that creeps up and down the strand, broad where the sea is up.
    // From afar it joins into one line.
    // The beach of Lambi has a narrow surf.
    float thin = 1.0 - smoothstep(300.0, 450.0, distance(p, vec2(900.0, 4950.0)));
    float afar = smoothstep(0.03, 0.09, px), run = mix(nn(p * 0.21 + 0.03 * uTime) * 0.65 + nn(p * 0.9 + 5.0) * 0.35, 0.75, cove.w), edge = (off - 0.25 - 0.9 * power * (run - 0.5) - 0.15 * sin(6.2832 * way) - 0.12 * nn(p * 0.9)) / (0.05 + (0.2 + mix(min(1.4 * px, 1.0), min(0.6 * px, 1.4), cove.w)) * power * (mix(0.3, 0.8, afar) + 1.4 * smoothstep(0.25, 0.75, run)) * (1.0 - 0.65 * thin)); cover = max(cover, exp(-edge * edge) * mix(0.62 * smoothstep(0.35, 0.55, nn(p * 0.6)), mix(0.5 + 0.4 * nn(p * 0.7 + 3.0), mix(mix(0.3, 0.75, afar) + mix(0.7, 0.25, afar) * smoothstep(0.3, 0.65, run), 1.0, cove.w), smoothstep(0.1, 0.8, px)), smoothstep(0.05, 0.35, power)) * max(cove.y, swell) * (1.0 - quay));
    cover *= 1.0 - thin * (0.25 + 0.7 * smoothstep(0.6, 2.0, d));
    cover *= 1.0 - cala;
    // On the broad shallows of Psili the lace is thin near the eye, and thinnest where it runs out on the sand.
    cover *= 1.0 - cove.w * (1.0 - smoothstep(0.1, 0.5, px)) * mix(0.42, 0.2, smoothstep(0.1, 1.3, off));
    vec2 f = p + vec2(0.0, 0.05 * uTime); float web = mix(texture2D(tWaves, f / 2.3 + 0.12 * vec2(nn(f * 1.3), nn(f * 1.3 + 7.0))).a * 0.45 + texture2D(tWaves, f.yx / 0.83 + 0.15 * nn(f * 2.9)).a * 0.35 + 0.25 * nn(f * 11.0), 0.62, 0.6 * smoothstep(0.05, 0.4, px)), foam = smoothstep(1.0 - cover, 1.25 - cover, web) * smoothstep(0.0, 0.06, cover);
    col = mix(col, mix(vec3(0.77, 0.79, 0.77), vec3(0.86, 0.9, 0.92), (1.0 - cove.w) * smoothstep(0.1, 0.55, cover)) * light * (0.75 + 0.35 * web), (0.35 + 0.57 * smoothstep(0.03, 0.3, power)) * foam);
  }
  gl_FragColor = vec4(haze(col, cameraPosition, -E, dist), smoothstep(0.0, 0.035, depth));
}`;

const waves = () => Uint16Array.from(waveTile(256), THREE.DataUtils.toHalfFloat); plan('waves', waves);
export function buildSea(scene) {
  const c = coast(), v = coves(), n = 256, half = take('waves', waves), tWaves = new THREE.DataTexture(half, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
  Object.assign(tWaves, {wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true});
  const uniforms = {...behind, tCoast: {value: c.map}, uCoast: {value: c.box}, tCove: {value: v.map}, uCove: {value: v.box}, tWaves: {value: tWaves}, tSand: {value: photo('sand')}, tPebbles: {value: photo('pebbles')}, tRock: {value: photo('coast_rock')}, uTime: clock, uSun, uSunLight, uNight, uLut};
  const sea = new THREE.Mesh(rings(), new THREE.ShaderMaterial({transparent: true, depthTest: false, depthWrite: false, defines: depthDefines, uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT})); sea.frustumCulled = false; sea.name = 'sea'; scene.add(sea); buildWakes(scene, uniforms.tWaves); return sea;
}
