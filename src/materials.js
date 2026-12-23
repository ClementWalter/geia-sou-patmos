// Photographed matter: physical materials by name, sized in metres, loaded when first drawn.
import * as THREE from 'three';
import index from '../assets/tex/index.js';

const BASE = new URL('../assets/tex/', import.meta.url).href, SMALL = matchMedia('(pointer: coarse)').matches;
// Matter without courses or joints: neighbouring projections may melt into one another.
const LOOSE = new Set(['cliff', 'coast_rock', 'boulder', 'soil', 'gravel', 'dry_grass', 'sand', 'pebbles', 'bark', 'plaster', 'limewash', 'trachyte', 'concrete']);
export const matters = Object.keys(index);
const sheets = new Map(), cache = new Map(), image = new THREE.ImageLoader();
export const pending = {n: 0};

// One pixel standing for a picture until it is there.
const pixel = rgb => { const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.fillStyle = `rgb(${rgb.join(',')})`; g.fillRect(0, 0, 1, 1); return c; };
// The three pictures of a matter: colour, normal, and occlusion, roughness, metal.
export function sheet(name) {
  if (!index[name]) throw Error('no matter named ' + name);
  if (sheets.has(name)) return sheets.get(name);
  const mean = new THREE.Color(...index[name].mean).getRGB({}, THREE.SRGBColorSpace), first = {c: [mean.r, mean.g, mean.b].map(v => Math.round(255 * v)), n: [128, 128, 255], m: [255, 220, 0]}, s = {size: index[name].size, asked: false};
  for (const k of ['c', 'n', 'm']) { const t = s[k] = new THREE.Texture(pixel(first[k])); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = SMALL ? 2 : 8; if (k === 'c') t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; }
  s.load = () => {
    if (s.asked) return; s.asked = true;
    for (const k of ['c', 'n', 'm']) { pending.n++; image.load(`${BASE}${SMALL ? 's/' : ''}${name}_${k}.webp`, im => { pending.n--; s[k].dispose(); s[k].image = im; s[k].needsUpdate = true; }, undefined, () => { pending.n--; console.warn('missing matter', name, k); }); }
  };
  sheets.set(name, s); return s;
}
// Several matters in two array textures, for a surface that blends them: `c` colour, `n` normal x and y, roughness, occlusion.
export function layers(names) {
  const px = SMALL ? 512 : 1024, first = names.map(n => sheet(n).c.image.getContext('2d').getImageData(0, 0, 1, 1).data), make = (data, color) => {
    const t = new THREE.DataArrayTexture(data, 1, 1, names.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = SMALL ? 2 : 8; if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  const L = {c: make(new Uint8Array(first.flatMap(d => [...d])), true), n: make(new Uint8Array(names.flatMap(() => [128, 128, 220, 255]))), size: names.map(n => index[n].size), mean: names.map(n => index[n].mean), asked: false};
  const pixels = async (name, k) => { const im = await image.loadAsync(`${BASE}${SMALL ? 's/' : ''}${name}_${k}.webp`), c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(im, 0, 0, px, px); return g.getImageData(0, 0, px, px).data; };
  L.load = async () => {
    if (L.asked) return; L.asked = true; pending.n++; const one = 4 * px * px, C = new Uint8Array(one * names.length), N = new Uint8Array(one * names.length);
    try {
      await Promise.all(names.map(async (name, i) => { const [c, n, m] = await Promise.all(['c', 'n', 'm'].map(k => pixels(name, k))); C.set(c, i * one); for (let q = 0, o = i * one; q < one; q += 4) { N[o + q] = n[q]; N[o + q + 1] = n[q + 1]; N[o + q + 2] = m[q + 1]; N[o + q + 3] = m[q]; } }));
      for (const [t, data] of [[L.c, C], [L.n, N]]) { t.dispose(); t.image = {data, width: px, height: px, depth: names.length}; t.onUpdate = () => { t.image.data = null; }; t.needsUpdate = true; }
    } finally { pending.n--; }
  };
  return L;
}

// Sampling without visible repeats: two shifted copies melt along slow noise (after I. Quilez).
export const MATTER = `
float mhash(vec2 p) { vec3 r = fract(vec3(p.xyx) * 0.1031); r += dot(r, r.yzx + 33.33); return fract((r.x + r.y) * r.z); }
float mnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mhash(i), mhash(i + vec2(1, 0)), f.x), mix(mhash(i + vec2(0, 1)), mhash(i + 1.0), f.x), f.y); }
struct Matter { vec3 c; vec3 n; vec3 m; };
Matter matterAt(sampler2D tc, sampler2D tn, sampler2D tm, vec2 uv, vec2 dx, vec2 dy) {
  float k = mnoise(uv * 0.31) * 8.0, i = floor(k), f = smoothstep(0.3, 0.7, k - i); vec2 a = sin(vec2(3.0, 7.0) * i) * 0.5, b = sin(vec2(3.0, 7.0) * (i + 1.0)) * 0.5; Matter r = Matter(vec3(0.0), vec3(0.0), vec3(0.0));
  if (f < 0.999) { r.c += (1.0 - f) * textureGrad(tc, uv + a, dx, dy).rgb; r.n += (1.0 - f) * textureGrad(tn, uv + a, dx, dy).xyz; r.m += (1.0 - f) * textureGrad(tm, uv + a, dx, dy).rgb; }
  if (f > 0.001) { r.c += f * textureGrad(tc, uv + b, dx, dy).rgb; r.n += f * textureGrad(tn, uv + b, dx, dy).xyz; r.m += f * textureGrad(tm, uv + b, dx, dy).rgb; }
  r.n = r.n * 2.0 - 1.0; return r;
}
// Matter laid on a surface by its place in the world: along the wall on upright faces, from above on flat ones.
Matter matterWorld(sampler2D tc, sampler2D tn, sampler2D tm, vec3 p, vec3 n, float size, bool loose) {
  vec3 q = p / size, qx = dFdx(q), qy = dFdy(q); float flatness = smoothstep(0.62, 0.78, abs(n.y)), turn = atan(n.z, n.x) / 0.3926991 + 0.13, sector = floor(turn + 0.5), off = turn - sector;
  Matter r = Matter(vec3(0.0), vec3(0.0), vec3(0.0));
  if (flatness > 0.001) { Matter t = matterAt(tc, tn, tm, vec2(q.x, -q.z), vec2(qx.x, -qx.z), vec2(qy.x, -qy.z)); r.c += flatness * t.c; r.m += flatness * t.m; r.n += flatness * (vec3(t.n.x, 0.0, -t.n.y) + n * max(t.n.z, 0.05)); }
  if (flatness < 0.999) {
    float side = loose ? 0.5 * smoothstep(0.3, 0.5, abs(off)) : 0.0;
    for (int k = 0; k < 2; k++) { float w = (1.0 - flatness) * (k == 0 ? 1.0 - side : side); if (w < 0.001) continue; float a = (sector - 0.13 + (k == 0 ? 0.0 : sign(off))) * 0.3926991; vec3 T = vec3(sin(a), 0.0, -cos(a));
      Matter t = matterAt(tc, tn, tm, vec2(dot(q, T), q.y), vec2(dot(qx, T), qx.y), vec2(dot(qy, T), qy.y)); r.c += w * t.c; r.m += w * t.m; r.n += w * (T * t.n.x + vec3(0.0, t.n.y, 0.0) + n * max(t.n.z, 0.05)); }
  }
  r.n = normalize(r.n); return r;
}
// Slow changes of tone over metres, so that a large surface is never one flat colour.
float patina(vec3 p, float amount) { vec2 a = p.xz * 0.23 + p.y * vec2(0.17, -0.29); return 1.0 + amount * (mnoise(a) * 0.6 + mnoise(a * 3.7 + 11.0) * 0.4 - 0.5); }
// Value noise with its slope: (height, d/dx, d/dy).
vec3 mslope(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f), d = 6.0 * f * (1.0 - f); float a = mhash(i), b = mhash(i + vec2(1, 0)), c = mhash(i + vec2(0, 1)), k = a - b - c + mhash(i + 1.0); return vec3(a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y, d * vec2(b - a + k * u.y, c - a + k * u.x)); }
// One size of relief, f to the metre, gone before it is finer than the pixels (w metres wide).
vec3 coat(vec2 q, vec2 f, float w) { return (mslope(q * f) - vec3(0.5, 0.0, 0.0)) * vec3(1.0, f) * (1.0 - smoothstep(0.25, 0.7, w * f.y)); }
/* A wall limed coat upon coat over rubble: lumps, then trowel marks and grit that read from 2 to 10 m.
   Slope along the wall and upwards, and shade: the hollows keep some grey even out of the sun. */
vec3 lumps(vec3 p, vec3 n) {
  vec3 g = fwidth(p); float upright = 1.0 - smoothstep(0.3, 0.6, abs(n.y)), w = max(length(g.xz), g.y); if (upright < 0.001) return vec3(0.0);
  vec2 q = vec2(dot(p, normalize(vec3(-n.z, 0.0, n.x) + 1e-5)), p.y);
  vec3 big = 0.045 * coat(q + 4.0, vec2(0.9), w) + 0.056 * coat(q, vec2(2.6, 3.4), w) + 0.023 * coat(q + 9.0, vec2(6.1, 7.3), w);
  vec3 trowel = coat(q + 2.0, vec2(11.0, 19.0), w), grit = coat(q + 7.0, vec2(43.0, 47.0), w);
  return upright * vec3(big.yz + 0.0075 * trowel.yz + 0.0028 * grit.yz, 0.8 * big.x + 0.07 * trowel.x + 0.06 * grit.x);
}
// Rain marks down a pale wall: narrow, fading, warm grey.
vec3 streaks(vec3 p, vec3 n) { float a = dot(p, vec3(-n.z, 0.0, n.x)), s = mnoise(vec2(a * 5.0, p.y * 0.35)) * mnoise(vec2(a * 1.1 + 5.0, p.y * 0.5)); return mix(vec3(1.0), vec3(0.86, 0.845, 0.815), smoothstep(0.22, 0.7, s) * (1.0 - smoothstep(0.4, 0.8, abs(n.y)))); }
`;
// The same sampling in the arrays of `layers`: uv in tiles, `layer` the rank of the matter.
export const LAYERS = `
Matter layerAt(sampler2DArray tc, sampler2DArray tn, float layer, vec2 uv, vec2 dx, vec2 dy) {
  float k = mnoise(uv * 0.31) * 8.0, i = floor(k), f = smoothstep(0.3, 0.7, k - i); vec2 a = sin(vec2(3.0, 7.0) * i) * 0.5, b = sin(vec2(3.0, 7.0) * (i + 1.0)) * 0.5; vec3 c = vec3(0.0); vec4 n = vec4(0.0);
  if (f < 0.999) { c += (1.0 - f) * textureGrad(tc, vec3(uv + a, layer), dx, dy).rgb; n += (1.0 - f) * textureGrad(tn, vec3(uv + a, layer), dx, dy); }
  if (f > 0.001) { c += f * textureGrad(tc, vec3(uv + b, layer), dx, dy).rgb; n += f * textureGrad(tn, vec3(uv + b, layer), dx, dy); }
  vec2 t = n.xy * 2.0 - 1.0; return Matter(c, vec3(t, sqrt(max(0.0, 1.0 - dot(t, t)))), vec3(n.w, n.z, 0.0));
}
`;
// World place and normal of a fragment, for `matterWorld`.
export const PLACE = '#include <project_vertex>\n{ vec4 mp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nmp = instanceMatrix * mp;\n#endif\nvPlace = (modelMatrix * mp).xyz; }';
// Matters nearly flat to the eye: share of their photographed relief shown unless asked otherwise.
const CALM = {concrete: .22};
const PALE = new Set(['plaster', 'plaster_old', 'limewash']);
// Trodden and built edges of a road: attribute `worn` = metres left to the rim, lime 0..1, width of the ragged rim; past the rim nothing is drawn.
const WORN = `
  { float wn = mnoise(vPlace.xz * 0.9) * 0.5 + mnoise(vPlace.xz * 3.7) * 0.3 + mnoise(vPlace.xz * 13.0) * 0.2, rim = vWorn.x + vWorn.z * (wn - 0.62); if (rim < 0.0) discard;
  float dust = (1.0 - smoothstep(0.0, 0.12 + vWorn.z, rim)) * step(0.02, vWorn.z); dust = smoothstep(0.0, 0.35, dust + (wn - 0.5) * 1.5 - 0.4); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.31, 0.23, 0.15) * (0.75 + 0.5 * wn), dust * 0.75);
  float lime = smoothstep(0.45, 0.62, vWorn.y * (0.75 + 0.5 * wn)); lime = max(lime, smoothstep(0.1, 0.4, vWorn.y) * (1.0 - smoothstep(0.35, 0.6, mt.m.r)) * 0.8); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.73, 0.7), lime); }`;
/* Years on a tarred road, told by the metres to its rim: wheel tracks, drips of oil down the lane, repairs with a sealed seam, cracks,
   and sand with grit blown over the rim. `px`: metres to a pixel; what is finer fades out. */
const TARRED = `
  { vec2 p = vPlace.xz; float rim = vWorn.x, px = max(sqrt(length(dFdx(p)) * length(dFdy(p))), 0.001), a = mnoise(p * 0.21), b = mnoise(p * 0.83 + 7.0), c = mnoise(p * 3.3 + 3.0), fine = mnoise(p * 15.0);
    #define TOLD(m) (1.0 - smoothstep(0.4, 1.2, px / (m)))
    float track = max(1.0 - smoothstep(0.1, 0.42, abs(rim - 0.95)), 1.0 - smoothstep(0.1, 0.42, abs(rim - 2.4))) * smoothstep(0.1, 0.4, 0.6 * a + 0.4 * b), oil = (1.0 - smoothstep(0.05, 0.4, abs(rim - 1.68))) * smoothstep(0.35, 0.7, b * 0.6 + c * 0.4);
    vec3 tar = diffuseColor.rgb * (0.74 + 0.52 * a) * (0.88 + 0.24 * c); tar *= (1.0 - 0.2 * track) * (1.0 - 0.16 * oil); mt.m.g *= 1.0 - 0.06 * track;
    vec2 q = mat2(0.94, 0.34, -0.34, 0.94) * p / vec2(6.5, 9.0), i = floor(q), f = (fract(q) - 0.5) * vec2(6.5, 9.0); float h = mhash(i + 41.0);
    if (h > 0.5) { vec2 half2 = vec2(0.5 + 1.6 * mhash(i + 5.0), 0.7 + 2.6 * mhash(i + 9.0)), o = abs(f - (vec2(mhash(i + 13.0), mhash(i + 17.0)) - 0.5) * 1.8) - half2 + 0.05 * (c - 0.5); float e = max(o.x, o.y), in2 = 1.0 - smoothstep(-px, px, e), seam = (1.0 - smoothstep(0.03, 0.05 + px, abs(e))) * TOLD(0.09);
      tar = mix(tar, tar * (h > 0.8 ? vec3(0.8, 0.8, 0.81) : vec3(1.09, 1.08, 1.05)) * (0.92 + 0.16 * fine), in2); tar *= 1.0 - 0.18 * seam; }
    // Cracks a centimetre wide, mostly along the rims; seen from afar a line pales instead of widening.
    float where2 = smoothstep(0.42, 0.62, mnoise(p * 0.17 + 21.0)) * (1.0 - 0.85 * smoothstep(0.7, 1.5, rim)), v = mnoise(p * 0.31 + 31.0) - 0.5 + 0.05 * (c - 0.5) + 0.012 * (fine - 0.5), g = max(length(vec2(dFdx(v), dFdy(v))), 1e-6), line = max(0.5, 0.005 / px);
    float crack = (1.0 - smoothstep(line, line + 1.0, abs(v) / g)) * min(1.0, 0.012 / px) * smoothstep(0.08, 0.2, g / px) * where2; tar *= 1.0 - 0.3 * crack;
    float drift = 1.0 - smoothstep(0.0, 0.25 + 0.95 * a * b + 0.35 * c, rim), grit = step(0.9, mhash(floor(p * 55.0))) * (1.0 - smoothstep(0.1, 1.5, rim)) * smoothstep(0.35, 0.6, c) * TOLD(0.03);
    tar = mix(tar, vec3(0.36, 0.275, 0.185) * (0.78 + 0.3 * c + 0.2 * fine), 0.85 * smoothstep(0.15, 0.75, drift + 0.4 * (fine - 0.5))); tar = mix(tar, vec3(0.42, 0.36, 0.29) * (0.5 + 0.8 * mhash(floor(p * 55.0) + 3.0)), 0.4 * grit);
    diffuseColor.rgb = tar; }`;
// Limewash years old: beside the eye (`beside` 1) tones above `KNEE` are drawn in, so that the sun leaves their grain, and a lighter wall stays the lighter one. Far off all is clean and bright.
const KNEE = .55, HOLD = .3;
export const limed = t => t > KNEE ? KNEE + HOLD * (t - KNEE) : t;
const LIMED = ` { float tone = min(diffuse.r, min(diffuse.g, diffuse.b));
#ifdef USE_COLOR
  tone *= min(vColor.r, min(vColor.g, vColor.b));
#endif
  diffuseColor.rgb *= mix(1.0, tone > ${KNEE} ? (${KNEE} + ${HOLD} * (tone - ${KNEE})) / tone : 1.0, beside); }`;
function byPlace(m, size, loose, pale, worn, pull = 0, tarred = false) {
  m.onBeforeCompile = s => {
    s.uniforms.uSize = {value: size};
    s.vertexShader = `varying vec3 vPlace;${worn ? 'attribute vec3 worn; varying vec3 vWorn;' : ''}\n` + s.vertexShader.replace('#include <project_vertex>', PLACE + (worn ? '\nvWorn = worn;' : '') + (pull ? `\nmvPosition.xyz *= ${(1 - pull).toFixed(4)}; gl_Position = projectionMatrix * mvPosition;` : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPlace; uniform float uSize;${worn ? 'varying vec3 vWorn;' : ''}\n` + MATTER)
      .replace('#include <map_fragment>', `vec3 worldN = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1.0 : FACE_BACK), viewMatrix); Matter mt = matterWorld(map, normalMap, roughnessMap, vPlace, worldN, uSize, ${loose}); ${pale ? 'float beside = 1.0 - smoothstep(12.0, 32.0, length(vViewPosition)); ' : ''}diffuseColor.rgb *= mt.c * patina(vPlace, ${pale ? '0.08 * beside' : '0.3'})${pale ? ' * mix(vec3(1.0), streaks(vPlace, worldN), 0.5 * beside)' : ''};${pale ? ` if (beside > 0.0) { vec3 lu = lumps(vPlace, worldN); lu *= beside * vec3(1.5, 1.5, 1.7); mt.n = normalize(mt.n - lu.x * normalize(vec3(-worldN.z, 0.0, worldN.x) + 1e-5) - vec3(0.0, lu.y, 0.0)); diffuseColor.rgb *= 1.0 + lu.z; }${LIMED}` : ''}${worn && tarred ? TARRED : ''}${worn ? WORN : ''}`.replace('FACE_BACK', m.side === THREE.DoubleSide ? '-1.0' : '1.0'))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * mt.m.g;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * mt.m.b;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(mix(normal, (viewMatrix * vec4(mt.n, 0.0)).xyz, normalScale.x));')
      .replace('#include <aomap_fragment>', THREE.ShaderChunk.aomap_fragment.replace(/texture2D\( aoMap, vAoMapUv \)\.r/, 'mt.m.r'));
  };
  m.customProgramCacheKey = () => `place${loose}${pale}${worn}${m.side}${tarred}${pull}`;
}
/* A cached material of real matter.
   tint: colour multiplied in; scale: metres per tile; vertexColors: colours of the geometry multiplied in;
   world: laid by place, no uv needed, else the uv are read as metres; side, relief (strength of the normals) and rough as in three; worn: laid by place and cut along the rim given by the attribute `worn`; pull: share of the distance by which it is drawn nearer the eye, in place on the screen, to stay over coarser ground. */
export function matter(name, {tint = 0xffffff, scale = 0, world = false, vertexColors = false, side = THREE.FrontSide, relief = CALM[name] ?? 1, rough = 1, worn = false, pull = 0} = {}) {
  const s = sheet(name), size = scale || s.size, key = [name, new THREE.Color(tint).getHex(), size, world, vertexColors, side, relief, rough, worn, pull].join();
  if (cache.has(key)) return cache.get(key);
  const m = new THREE.MeshStandardMaterial({color: tint, map: s.c, normalMap: s.n, roughnessMap: s.m, metalnessMap: s.m, aoMap: s.m, roughness: rough, metalness: 1, vertexColors, side}); m.normalScale.set(relief, relief); m.name = name; m.userData.matter = {name, size, world};
  if (world) byPlace(m, size, LOOSE.has(name), PALE.has(name), worn, pull, name === 'asphalt');
  else m.onBeforeCompile = sh => { sh.uniforms.uSize = {value: size}; sh.vertexShader = 'uniform float uSize;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv /= uSize; vNormalMapUv /= uSize; vRoughnessMapUv /= uSize; vMetalnessMapUv /= uSize; vAoMapUv /= uSize;'); };
  m.onBeforeRender = s.load; cache.set(key, m); return m;
}
