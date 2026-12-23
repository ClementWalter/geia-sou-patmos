// Photographed matter: physical materials by name, sized in metres, loaded when first drawn.
import * as THREE from 'three';
import index from '../assets/tex/index.js';

const BASE = new URL('../assets/tex/', import.meta.url).href, SMALL = matchMedia('(pointer: coarse)').matches;
// Matter without courses or joints: neighbouring projections may melt into one another.
const LOOSE = new Set(['cliff', 'coast_rock', 'boulder', 'soil', 'gravel', 'dry_grass', 'sand', 'pebbles', 'bark', 'plaster', 'limewash', 'trachyte', 'concrete']);
// Limed rubble: the blue of the normal picture is the height, 0 to 1 over `RISE` metres (`LIMED` in tools/fetch_assets.py).
const STONES = new Set(['limewash']), RISE = .12;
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
  r.n = r.n * 2.0 - 1.0;
#ifdef LIMED_STONES
  r.n.z = sqrt(max(0.1, 1.0 - dot(r.n.xy, r.n.xy)));
#endif
  return r;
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
// Metres along an upright wall, by sixteenths of a turn: the wall's own angle, on a round one, would draw the noise out into stripes.
float alongWall(vec3 p, vec3 n) { float a = (floor(atan(n.z, n.x) / 0.3926991 + 0.63) - 0.13) * 0.3926991; return dot(p, vec3(-sin(a), 0.0, cos(a))); }
// Slow changes of tone over metres, so that a large surface is never one flat colour.
float patina(vec3 p, float amount) { vec2 a = p.xz * 0.23 + p.y * vec2(0.17, -0.29); return 1.0 + amount * (mnoise(a) * 0.6 + mnoise(a * 3.7 + 11.0) * 0.4 - 0.5); }
// Value noise with its slope: (height, d/dx, d/dy).
vec3 mslope(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f), d = 6.0 * f * (1.0 - f); float a = mhash(i), b = mhash(i + vec2(1, 0)), c = mhash(i + vec2(0, 1)), k = a - b - c + mhash(i + 1.0); return vec3(a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y, d * vec2(b - a + k * u.y, c - a + k * u.x)); }
// One size of relief, f to the metre, gone before it is finer than the pixels (w metres wide).
vec3 coat(vec2 q, vec2 f, float w) { return (mslope(q * f) - vec3(0.5, 0.0, 0.0)) * vec3(1.0, f) * (1.0 - smoothstep(0.25, 0.7, w * f.y)); }
/* A wall limed coat upon coat over rubble: lumps, then trowel marks and grit that read from 2 to 10 m.
   coarse: share of the lumps kept with the grain. Slope along the wall and upwards, and shade: the hollows keep some grey even out of the sun. */
vec3 lumps(vec3 p, vec3 n, float coarse) {
  vec3 g = fwidth(p); float upright = 1.0 - smoothstep(0.3, 0.6, abs(n.y)), w = max(length(g.xz), g.y); if (upright < 0.001) return vec3(0.0);
  vec2 q = vec2(alongWall(p, n), p.y);
  vec3 wave = coat(q + 4.0, vec2(0.9), w), lump = coat(q, vec2(2.6, 3.4), w), knob = coat(q + 9.0, vec2(6.1, 7.3), w), big = 0.045 * wave + 0.056 * lump + 0.023 * knob;
  vec3 trowel = coat(q + 2.0, vec2(11.0, 19.0), w), grit = coat(q + 7.0, vec2(43.0, 47.0), w);
  return upright * vec3(0.45 * coarse * big.yz + 0.0075 * trowel.yz + 0.0028 * grit.yz, coarse * (0.04 * wave.x + 0.1 * lump.x + 0.12 * knob.x) + 0.08 * trowel.x + 0.06 * grit.x);
}
// Rain marks down a pale wall: some broad and faint, some a few centimetres wide; fading, warm grey.
vec3 streaks(vec3 p, vec3 n) { float a = alongWall(p, n), thin = smoothstep(0.62, 0.85, mnoise(vec2(a * 9.0 + 0.5 * mnoise(p.yy * 2.0), p.y * 0.3))) * mnoise(vec2(a * 0.9 + 17.0, p.y * 0.7)), s = 0.45 * thin + mnoise(vec2(a * 2.1 + 0.8 * mnoise(p.yy * 1.3 + a * 0.4), p.y * 0.45)) * mnoise(vec2(a * 1.1 + 5.0, p.y * 0.8)); return mix(vec3(1.0), vec3(0.86, 0.845, 0.815), smoothstep(0.22, 0.7, s) * (1.0 - smoothstep(0.4, 0.8, abs(n.y)))); }
`;
/* Share of the sun that reaches a point of a limed wall between its own stones: from the height kept in the blue of `tn`,
   along the ray to the sun, on the same copy of the picture as `matterAt`. */
const SHADED = `
// Where walls are of limed rubble: old Chora, and the Cave with its yard. Elsewhere the same lime lies on smooth plaster.
float stony(vec3 p) { return max(1.0 - smoothstep(400.0, 430.0, distance(p.xz, vec2(-1300.0, 1620.0))), 1.0 - smoothstep(60.0, 75.0, distance(p.xz, vec2(-1647.0, 1008.0)))); }
float sunOver(sampler2D tn, vec3 p, vec3 n, float size, vec3 sun) {
  float facing = dot(sun, n), turn = atan(n.z, n.x) / 0.3926991 + 0.13, a = (floor(turn + 0.5) - 0.13) * 0.3926991; if (sun.y <= 0.0 || facing <= 0.0 || abs(n.y) > 0.6) return 1.0;
  vec3 T = vec3(sin(a), 0.0, -cos(a)), q = p / size, qx = dFdx(q), qy = dFdy(q); vec2 uv = vec2(dot(q, T), q.y), dx = vec2(dot(qx, T), qx.y), dy = vec2(dot(qy, T), qy.y), way = vec2(dot(sun, T), sun.y);
  float k = mnoise(uv * 0.31) * 8.0, i = floor(k) + step(0.5, k - floor(k)), along = max(length(way), 1e-3), hid = 0.0, reach = 0.005; uv += sin(vec2(3.0, 7.0) * i) * 0.5; way /= along * size;
  float from = textureGrad(tn, uv, dx, dy).b * ${RISE};
  for (int s = 0; s < 6; s++) { hid = max(hid, (textureGrad(tn, uv + way * reach, dx, dy).b * ${RISE} - from - reach * facing / along) / (0.008 + 0.45 * reach)); reach *= 1.8; }
  return 1.0 - clamp(hid, 0.0, 1.0);
}`;
// Limewash years old: beside the eye (`beside` 1) tones above `KNEE` are drawn in, so that the sun leaves their grain, and a lighter wall stays the lighter one. Far off all is clean and bright. `drawn`: what is left of the tone; where the sun does not reach, light from around gives `GIVEN` of the loss back.
const KNEE = .55, HOLD = .2, GIVEN = .35;
// Share of the light from around that reaches a hollow which its own stones keep from the sun or, on a shaded wall, from the bright sky above; there faces turned upwards get `UPWARD` more.
const HOLLOW = .6, UPWARD = .4;
export const limed = t => t > KNEE ? KNEE + HOLD * (t - KNEE) : t;
const LIMED = ` float drawn = 1.0; { float tone = min(diffuse.r, min(diffuse.g, diffuse.b));
#ifdef USE_COLOR
  tone *= min(vColor.r, min(vColor.g, vColor.b));
#endif
  drawn = mix(1.0, tone > ${KNEE} ? (${KNEE} + ${HOLD} * (tone - ${KNEE})) / tone : 1.0, beside); diffuseColor.rgb *= drawn; }`;
/* Light from all around on a pale wall. The sky tells half as much of the relief as the sun does, and reaches
   the wall a cool white. Only the light is made neutral, never the colour of the wall. */
const AROUND = THREE.ShaderChunk.lights_fragment_maps.replace('getIBLIrradiance( geometryNormal )', 'getIBLIrradiance( normalize( nonPerturbedNormal + geometryNormal ) )') + `
float unlit = 1.0;
#if NUM_DIR_LIGHTS > 0
unlit = 1.0 - clamp(dot(directLight.color, vec3(0.2126, 0.7152, 0.0722)) / max(dot(directionalLights[ 0 ].color, vec3(0.2126, 0.7152, 0.0722)), 1e-4), 0.0, 1.0);
#endif
#define NEUTRAL(c) c = mix(dot(c, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.96, 1.0, 1.09), c, 0.15) * mix(1.0, 1.0 / drawn, ${GIVEN} * unlit);
NEUTRAL(irradiance)
#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
NEUTRAL(iblIrradiance)
#endif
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
  { float wn = mnoise(vPlace.xz * 0.9) * 0.5 + mnoise(vPlace.xz * 3.7) * 0.3 + mnoise(vPlace.xz * 13.0) * 0.2, wide = smoothstep(0.7, 1.0, vWorn.z), rim = vWorn.x + vWorn.z * (mix(wn, mnoise(vPlace.xz * 0.9) * 0.82 + mnoise(vPlace.xz * 3.7) * 0.15 + mnoise(vPlace.xz * 13.0) * 0.03, wide) - 0.62); if (rim < 0.0) discard;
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
    float drift = 1.0 - smoothstep(0.0, 0.12 + 0.5 * a * b + 0.2 * c, rim), grit = step(0.9, mhash(floor(p * 55.0))) * (1.0 - smoothstep(0.1, 1.5, rim)) * smoothstep(0.35, 0.6, c) * TOLD(0.03);
    tar = mix(tar, vec3(0.36, 0.275, 0.185) * (0.78 + 0.3 * c + 0.2 * fine), 0.85 * smoothstep(0.15, 0.75, drift + 0.4 * (fine - 0.5))); tar = mix(tar, vec3(0.42, 0.36, 0.29) * (0.5 + 0.8 * mhash(floor(p * 55.0) + 3.0)), 0.4 * grit);
    diffuseColor.rgb = tar; }`;
// Old thin coats, a little darker, among fresh ones, in patches of one to three metres.
const COATS = ` { vec2 at = vec2(alongWall(vPlace, worldN), vPlace.y); float old = 0.6 * mnoise(at * vec2(0.32, 0.43) + 3.0) + 0.4 * mnoise(at * vec2(0.9, 0.77) + 8.0);
  diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.8, 0.795, 0.78), vec3(0.95), smoothstep(0.25, 0.6, old)), beside); }`;
function byPlace(m, size, loose, pale, worn, pull = 0, tarred = false, stones = false, clean = false) {
  m.onBeforeCompile = s => {
    s.uniforms.uSize = {value: size};
    s.vertexShader = `varying vec3 vPlace;${worn ? 'attribute vec3 worn; varying vec3 vWorn;' : ''}\n` + s.vertexShader.replace('#include <project_vertex>', PLACE + (worn ? '\nvWorn = worn;' : '') + (pull ? `\nmvPosition.xyz *= ${(1 - pull).toFixed(4)}; gl_Position = projectionMatrix * mvPosition;` : ''));
    // Small stones melt together with distance: `lumpy` is what stays of their relief.
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPlace; uniform float uSize;${worn ? 'varying vec3 vWorn;' : ''}\n${stones ? '#define LIMED_STONES\n' : ''}` + MATTER + (stones ? SHADED : ''))
      .replace('#include <map_fragment>', `vec3 worldN = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1.0 : FACE_BACK), viewMatrix); Matter mt = matterWorld(map, normalMap, roughnessMap, vPlace, worldN, uSize, ${loose}); ${pale ? 'float beside = 1.0 - smoothstep(22.0, 42.0, length(vViewPosition)); ' : ''}${stones ? `float stone = ${clean ? '0.0' : 'stony(vPlace)'}, lumpy = stone * (1.0 - 0.7 * smoothstep(6.0, 28.0, length(vViewPosition)) - 0.3 * smoothstep(28.0, 70.0, length(vViewPosition))); mt.n = normalize(mix(worldN, mt.n, lumpy)); mt.m.r = mix(1.0, mt.m.r, 0.5 * lumpy); ` : ''}diffuseColor.rgb *= mt.c * patina(vPlace, ${pale ? '0.08 * beside' : '0.3'})${pale ? ' * mix(vec3(1.0), streaks(vPlace, worldN), ' + (clean ? '0.0' : stones ? 'mix(0.5, 0.25, stone)' : '0.5') + ' * beside)' : ''};${pale ? ` if (beside > 0.0) { vec3 lu = lumps(vPlace, worldN, 0.35); lu *= beside * ${clean ? '0.15' : stones ? 'mix(vec3(1.5), vec3(0.5), stone)' : '1.5'}; mt.n = normalize(mt.n - lu.x * normalize(vec3(-worldN.z, 0.0, worldN.x) + 1e-5) - vec3(0.0, lu.y, 0.0)); diffuseColor.rgb *= 1.0 + lu.z; }${LIMED}${stones && !clean ? COATS : ''}` : ''}${worn && tarred ? TARRED : ''}${worn ? WORN : ''}`.replace('FACE_BACK', m.side === THREE.DoubleSide ? '-1.0' : '1.0'))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * mt.m.g;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * mt.m.b;')
      .replace('#include <normal_fragment_maps>', `normal = normalize(mix(normal, (viewMatrix * vec4(mt.n, 0.0)).xyz, normalScale.x));`)
      .replace('#include <lights_fragment_maps>', pale ? AROUND : '#include <lights_fragment_maps>')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + (stones && !SMALL ? `\n#if NUM_DIR_LIGHTS > 0\nif (lumpy > 0.0) { vec3 from = unlit < 0.5 ? inverseTransformDirection(directionalLights[ 0 ].direction, viewMatrix) : normalize(worldN + vec3(0.0, 1.3, 0.0)); float open = mix(1.0, sunOver(normalMap, vPlace, worldN, uSize, from), lumpy); reflectedLight.directDiffuse *= open; reflectedLight.directSpecular *= open; reflectedLight.indirectDiffuse *= mix(mix(${HOLLOW}, 0.75, unlit), 1.0, open) * (1.0 + ${UPWARD} * lumpy * unlit * (mt.n.y - worldN.y)); }\n#endif` : ''))
      .replace('#include <aomap_fragment>', THREE.ShaderChunk.aomap_fragment.replace(/texture2D\( aoMap, vAoMapUv \)\.r/, 'mt.m.r'));
  };
  m.customProgramCacheKey = () => `place${loose}${pale}${worn}${m.side}${stones}${tarred}${clean}${pull}`;
}
/* A cached material of real matter.
   tint: colour multiplied in; scale: metres per tile; vertexColors: colours of the geometry multiplied in;
   world: laid by place, no uv needed, else the uv are read as metres; side, relief (strength of the normals) and rough as in three; worn: laid by place and cut along the rim given by the attribute `worn`; pull: share of the distance by which it is drawn nearer the eye, in place on the screen, to stay over coarser ground;
   clean: lime freshly painted on smooth plaster, without rain marks, old coats or lumps. */
export function matter(name, {tint = 0xffffff, scale = 0, world = false, vertexColors = false, side = THREE.FrontSide, relief = CALM[name] ?? 1, rough = 1, worn = false, pull = 0, clean = false} = {}) {
  const s = sheet(name), size = scale || s.size, key = [name, new THREE.Color(tint).getHex(), size, world, vertexColors, side, relief, rough, worn, pull, clean].join();
  if (cache.has(key)) return cache.get(key);
  const m = new THREE.MeshStandardMaterial({color: tint, map: s.c, normalMap: s.n, roughnessMap: s.m, metalnessMap: s.m, aoMap: s.m, roughness: rough, metalness: 1, vertexColors, side}); m.normalScale.set(relief, relief); m.name = name; m.userData.matter = {name, size, world};
  if (world) byPlace(m, size, LOOSE.has(name), PALE.has(name), worn, pull, name === 'asphalt', STONES.has(name), clean);
  else m.onBeforeCompile = sh => { sh.uniforms.uSize = {value: size}; sh.vertexShader = 'uniform float uSize;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv /= uSize; vNormalMapUv /= uSize; vRoughnessMapUv /= uSize; vMetalnessMapUv /= uSize; vAoMapUv /= uSize;'); };
  m.onBeforeRender = s.load; cache.set(key, m); return m;
}
