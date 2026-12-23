// The picture: tiers of quality, sun shadows in cascades, ambient occlusion, haze of the air, bloom, tone and smooth edges.
import * as THREE from 'three';
import {SKY, uLut, uMist, uDir, uHills, uGround, full, pass, bakeSky, buildSky} from './sky.js';

const {ShaderChunk: C, ShaderLib: L} = THREE;
// One sun, whose shadow comes from the narrowest cascade that holds the point.
const loop = C.lights_fragment_begin.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), rest = C.lights_fragment_begin.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
C.lights_fragment_begin = C.lights_fragment_begin.slice(0, loop) + `
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  getDirectionalLightInfo( directionalLights[ 0 ], directLight );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  // A face the sun only grazes leaves its light before the shadow map would streak it.
  { float graze = smoothstep( 0.02, 0.14, dot( nonPerturbedNormal, directLight.direction ) ); directLight.color *= receiveShadow && graze > 0.0 ? graze * sunShadow() : graze; }
  #endif
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
` + C.lights_fragment_begin.slice(rest);
const cascade = (i, next) => `{ vec4 c = vDirectionalShadowCoord[ ${i} ]; vec2 e = abs( c.xy - 0.5 ); float m = max( e.x, e.y );
    if ( m < 0.495 && c.z < 1.0 ) { DirectionalLightShadow s = directionalLightShadows[ ${i} ]; float v = getShadow( directionalShadowMap[ ${i} ], s.shadowMapSize, s.shadowIntensity, s.shadowBias, s.shadowRadius, c ); ${next} return v; } }`;
const fade = i => `if ( m > 0.44 ) { vec4 d = vDirectionalShadowCoord[ ${i} ]; DirectionalLightShadow t = directionalLightShadows[ ${i} ]; v = mix( v, getShadow( directionalShadowMap[ ${i} ], t.shadowMapSize, t.shadowIntensity, t.shadowBias, t.shadowRadius, d ), smoothstep( 0.44, 0.495, m ) ); }`;
const out = 'v = mix( v, 1.0, smoothstep( 0.42, 0.495, m ) );';
C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(/#endif\s*$/, `
  #if NUM_DIR_LIGHT_SHADOWS > 0
  float sunShadow() {
    ${cascade(0, `
      #if NUM_DIR_LIGHT_SHADOWS > 1
      ${fade(1)}
      #else
      ${out}
      #endif
    `)}
    #if NUM_DIR_LIGHT_SHADOWS > 1
    ${cascade(1, `
      #if NUM_DIR_LIGHT_SHADOWS > 2
      ${fade(2)}
      #else
      ${out}
      #endif
    `)}
    #endif
    #if NUM_DIR_LIGHT_SHADOWS > 2
    ${cascade(2, out)}
    #endif
    return 1.0;
  }
  #endif
#endif
`);
// Solid surfaces keep in alpha the share of their light that comes from all around: occlusion dims that share alone.
for (const k of ['physical', 'lambert']) L[k].fragmentShader = L[k].fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
#ifdef OPAQUE
  { const vec3 lw = vec3( 0.2126, 0.7152, 0.0722 ); gl_FragColor.a = clamp( dot( reflectedLight.indirectDiffuse + reflectedLight.indirectSpecular, lw ) / max( dot( outgoingLight, lw ), 1e-4 ), 0.0, 1.0 ); }
#endif`);
// Shadow depth grows away from the light whichever way the buffer runs.
L.depth.fragmentShader = L.depth.fragmentShader.replace('float fragCoordZ = 0.5 * vHighPrecisionZW[0] / vHighPrecisionZW[1] + 0.5;', `
#ifdef USE_REVERSEDEPTHBUF
  float fragCoordZ = 1.0 - vHighPrecisionZW[0] / vHighPrecisionZW[1];
#else
  float fragCoordZ = 0.5 * vHighPrecisionZW[0] / vHighPrecisionZW[1] + 0.5;
#endif`);

// Quality by machine: `?tier=` wins, then touch screens and software renderers get the light one.
export const TIERS = {high: {samples: 4, ratio: 1.5, ao: 14, bloom: 5}, mid: {samples: 2, ratio: 1, ao: 8, bloom: 4}, phone: {samples: 0, ratio: 1.25, ao: 0, bloom: 3}};
export function pickTier(search, coarse, gpu) {
  const asked = new URLSearchParams(search).get('tier'); if (Object.hasOwn(TIERS, asked ?? '')) return asked;
  return coarse || /swiftshader|llvmpipe|software/i.test(gpu) ? 'phone' : /intel/i.test(gpu) ? 'mid' : 'high';
}
// Sharpness to go on with after a stretch of frames of `ms` each, for a wish of 60 a second.
export const nextScale = (scale, ms) => ms > 24 ? Math.max(.75, scale * .9) : ms < 14 ? Math.min(1, scale * 1.08) : scale;

// What the water needs of the scene behind it: colour in linear light, depth, size of a pixel, and the way from a pixel to a point.
export const behind = {tScene: {value: null}, tDepth: {value: null}, uSpan: {value: new THREE.Vector2()}, uRange: {value: new THREE.Vector2()}, uPx: {value: new THREE.Vector2()}, uTurn: {value: new THREE.Matrix3()}, uEye: {value: new THREE.Vector3()}, uMist};
// Set to REVERSED in the materials that read depth, when the buffer runs that way.
export const depthDefines = {};
// far(uv): distance along the view axis in metres; at(uv, z): the point in view space.
export const DEPTH = `uniform sampler2D tDepth; uniform vec2 uSpan; uniform vec2 uRange;
  float far(vec2 uv) { float d = texture2D(tDepth, uv).r;
    #ifdef REVERSED
    return uRange.x * uRange.y / (d * (uRange.y - uRange.x) + uRange.x);
    #else
    return exp2(d * log2(uRange.y + 1.0)) - 1.0;
    #endif
  }
  vec3 at(vec2 uv, float z) { return vec3((uv * 2.0 - 1.0) * uSpan * z, -z); }
`;
// Air between the eye and a thing `m` metres away along `d`: it takes blue away first and gives back the light of the sky beside it.
export const HAZE = `
  uniform float uMist;
  // Past some seven kilometres the haze thickens and stays a little darker than the sky: far islands are blue-grey ranges.
  vec3 haze(vec3 c, vec3 eye, vec3 d, float m) { float h = max(eye.y + 0.5 * d.y * m, 0.0); vec3 k = 3.2e-5 * smoothstep(7.0e3, 3.0e4, m) + vec3(5.8e-6, 13.6e-6, 28.0e-6) * exp(-h / 8000.0) + uMist * exp(-h / 900.0), gone = exp(-k * m); return c * gone + skyAt(normalize(vec3(d.x, max(d.y, 0.0) + 0.035, d.z))) * (1.0 - gone) * (1.0 - 0.2 * smoothstep(7.0e3, 2.0e4, m)); }
`;
// Red: openness to the sky; green: depth; blue: sun let through by what stands close by.
const occlusion = (n, defines) => full(`varying vec2 vUv; uniform vec2 uPx; uniform vec3 uDir; uniform mat3 uTurn; ` + DEPTH + `
  // Middle of the pixel a place falls in, where its depth holds.
  vec2 mid(vec2 uv) { return (floor(uv / uPx) + 0.5) * uPx; }
  void main() {
    vec2 me = mid(vUv); float z = far(me); if (z > 1500.0) { gl_FragColor = vec4(1.0, z, 1.0, 1.0); return; }
    vec3 p = at(me, z); vec2 dx = vec2(uPx.x, 0.0), dy = vec2(0.0, uPx.y);
    float l = far(me - dx), r = far(me + dx), b = far(me - dy), t = far(me + dy);
    vec3 a = abs(l - z) < abs(r - z) ? p - at(me - dx, l) : at(me + dx, r) - p, c = abs(b - z) < abs(t - z) ? p - at(me - dy, b) : at(me + dy, t) - p, N = normalize(cross(a, c));
    // Corners are looked for within reach of an arm close by, of a house far away.
    float R = clamp(0.5 + z * 0.07, 0.6, 9.0), reach = min(R / (z * uSpan.y) * 0.5, 0.22), turn = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), sum = 0.0;
    for (int i = 0; i < ${n}; i++) { float f = pow((float(i) + 0.5) / ${n}.0, 1.6), w = turn + float(i) * 2.399963; vec2 uv = mid(vUv + vec2(cos(w) * uSpan.y / uSpan.x, sin(w)) * reach * f); float q = far(uv); vec3 v = at(uv, q) - p; float d2 = dot(v, v), near = 1.0 - smoothstep(0.4 * R * R, 2.2 * R * R, d2); sum += near * max(0.0, dot(v, N) - 0.012 * z * uSpan.y - 0.01) / (sqrt(d2) + 1e-3) * step(1e-6, d2); }
    // A short walk towards the sun finds the pebble, the sill or the stem that hides it.
    float sun = 1.0; vec3 L = uDir * uTurn; if (z < 60.0 && dot(N, L) > 0.05) { float arm = 0.12 + z * 0.02; vec3 o = p + N * (0.004 + z * 0.0012); for (int i = 0; i < 8; i++) { vec3 q = o + L * arm * (float(i) + fract(turn * 0.159155 + 0.5)) / 8.0; vec2 uv = q.xy / (-q.z * uSpan) * 0.5 + 0.5; float gap = -q.z - far(mid(uv)); if (gap > 0.002 + z * 0.0008 && gap < arm * 0.7) { sun = smoothstep(35.0, 60.0, z); break; } } }
    gl_FragColor = vec4(pow(clamp(1.0 - sum * 1.9 / ${n}.0, 0.0, 1.0), 1.5), z, sun, 1.0);
  }`, {...behind, uDir}, {defines});
const smooth = () => full(`varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx;
  void main() { vec2 c = texture2D(tMap, vUv).rg, s = vec2(0.0); float w = 0.0; for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) { vec3 q = texture2D(tMap, vUv + (vec2(x, y) + 0.5) * uPx).rgb; float k = max(0.0, 1.0 - abs(q.y - c.y) / (0.04 * c.y + 0.05)) + 1e-3; s += q.xz * k; w += k; } gl_FragColor = vec4(s.x / w, c.y, s.y / w, 1.0); }`, {tMap: {value: null}, uPx: {value: new THREE.Vector2()}});
const shrink = () => full(`varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx;
  void main() { vec3 c = 4.0 * texture2D(tMap, vUv).rgb; for (int x = -1; x <= 1; x += 2) for (int y = -1; y <= 1; y += 2) c += texture2D(tMap, vUv + vec2(x, y) * uPx).rgb; gl_FragColor = vec4(min(c / 8.0, vec3(24.0)), 1.0); }`, {tMap: {value: null}, uPx: {value: new THREE.Vector2()}});
const grow = () => full(`varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx;
  void main() { vec3 c = vec3(0.0); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(tMap, vUv + vec2(x, y) * uPx).rgb * (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0); gl_FragColor = vec4(c / 16.0, 1.0); }`, {tMap: {value: null}, uPx: {value: new THREE.Vector2()}}, {blending: THREE.AdditiveBlending, transparent: true});
// Occlusion on the share of light that comes from all around, then the air.
const lay = defines => full(`varying vec2 vUv; uniform sampler2D tScene, tAo, uHills; uniform mat3 uTurn; uniform vec3 uEye, uDir; uniform vec4 uGround; uniform vec2 uHalf;` + DEPTH + SKY + HAZE + `
  void main() {
    vec4 s = texture2D(tScene, vUv); vec3 c = s.rgb; float z = far(vUv), sun = 1.0, open = 1.0;
    #ifdef AO
    if (z < 1500.0) { vec2 g = vUv / uHalf - 0.5, f = fract(g); g = (floor(g) + 0.5) * uHalf; vec2 o = vec2(0.0); float w = 0.0; for (int i = 0; i < 4; i++) { vec2 k = vec2(i & 1, i >> 1); vec3 q = texture2D(tAo, g + k * uHalf).rgb; vec2 m = mix(1.0 - f, f, k); float t = m.x * m.y * max(1e-3, 1.0 - abs(q.y - z) / (0.05 * z + 0.05)); o += q.xz * t; w += t; } o /= w; open = mix(o.x, 1.0, smoothstep(700.0, 1500.0, z)); sun = o.y; }
    #endif
    if (z < uRange.y * 0.97) { vec3 ray = uTurn * at(vUv, 1.0); float len = length(ray); vec3 P = uEye + ray * z;
      // Hills keep the sun off all that stands under the line of light they cut.
      vec2 g = (vec2(P.x, -P.z) - uGround.xy) / uGround.zw; if (g == clamp(g, 0.0, 1.0)) { float soft = 1.5 + 0.004 * z; sun *= smoothstep(-soft, soft, P.y - texture2D(uHills, g).r - 1.0); }
      // Tight corners also lose a part of the direct light: grain and joints too fine for the shadow maps.
      c *= mix(sun * mix(1.0, open, 0.8), open, s.a); c = haze(c, uEye, ray / len, z * len); }
    gl_FragColor = vec4(c, 1.0);
  }`, {...behind, tAo: {value: null}, uHalf: {value: new THREE.Vector2()}, uLut, uDir, uHills, uGround}, {defines});
const develop = () => full(`varying vec2 vUv; uniform sampler2D tMap, tBloom; uniform float uExposure;
  // Film: a gentle toe, a long shoulder, colours that pale only near white.
  vec3 film(vec3 c) { c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c; c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081); return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0); }
  void main() {
    vec3 c = mix(texture2D(tMap, vUv).rgb, texture2D(tBloom, vUv).rgb, 0.022);
    c *= uExposure; c = min(film(max(mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.16), 0.0)) * 1.1, 1.0); c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(0.41666)) - 0.055, step(0.0031308, c));
    // A lens: corners a little darker, a trace of grain.
    c *= 1.0 - 0.07 * pow(length(vUv - 0.5) * 1.414, 3.0); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012;
    c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
    gl_FragColor = vec4(c, dot(c, vec3(0.299, 0.587, 0.114)));
  }`, {tMap: {value: null}, tBloom: {value: null}, uExposure: {value: 1.0}});
// Edges left jagged are smoothed along their own direction.
const edges = () => full(`varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx;
  void main() { vec4 m = texture2D(tMap, vUv); float a = texture2D(tMap, vUv + vec2(-0.5, -0.5) * uPx).a, b = texture2D(tMap, vUv + vec2(0.5, -0.5) * uPx).a, c = texture2D(tMap, vUv + vec2(-0.5, 0.5) * uPx).a, d = texture2D(tMap, vUv + vec2(0.5, 0.5) * uPx).a, lo = min(m.a, min(min(a, b), min(c, d))), hi = max(m.a, max(max(a, b), max(c, d)));
    // Flat parts keep their grain, a little firmer.
    if (hi - lo < max(0.07, hi * 0.2)) { gl_FragColor = vec4(m.rgb * (1.0 + 0.45 * (m.a - 0.25 * (a + b + c + d)) / max(m.a, 0.05)), 1.0); return; }
    vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); g = clamp(g / (min(abs(g.x), abs(g.y)) + max((a + b + c + d) * 0.03125, 0.0078125)), -8.0, 8.0) * uPx;
    vec4 p = 0.5 * (texture2D(tMap, vUv - g / 6.0) + texture2D(tMap, vUv + g / 6.0)), q = 0.5 * p + 0.25 * (texture2D(tMap, vUv - g * 0.5) + texture2D(tMap, vUv + g * 0.5)); gl_FragColor = vec4(q.a < lo || q.a > hi ? p.rgb : q.rgb, 1.0); }`, {tMap: {value: null}, uPx: {value: new THREE.Vector2()}});

export function createView(canvas, coarse) {
  const probe = document.createElement('canvas').getContext('webgl2'), info = probe?.getExtension('WEBGL_debug_renderer_info'), gpu = info ? probe.getParameter(info.UNMASKED_RENDERER_WEBGL) : '', turned = !!probe?.getExtension('EXT_clip_control'); probe?.getExtension('WEBGL_lose_context')?.loseContext();
  const tier = pickTier(location.search, coarse, gpu), T = TIERS[tier];
  const renderer = new THREE.WebGLRenderer({canvas, antialias: false, stencil: false, reverseDepthBuffer: turned, logarithmicDepthBuffer: !turned, powerPreference: 'high-performance'});
  // three 0.170 leaves the depth range and its clear value as for a buffer that is not reversed.
  if (turned) { const gl = renderer.getContext(), clip = gl.getExtension('EXT_clip_control'); clip.clipControlEXT(clip.LOWER_LEFT_EXT, clip.ZERO_TO_ONE_EXT); gl.clearDepth(0); }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = tier === 'phone' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false;
  const half = {type: THREE.HalfFloatType, depthBuffer: false}, hdr = new THREE.WebGLRenderTarget(4, 4, {type: THREE.HalfFloatType, samples: T.samples}); hdr.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType);
  const ao = T.ao ? [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, {...half, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter})) : [], glow = Array.from({length: T.bloom}, () => new THREE.WebGLRenderTarget(4, 4, half)), whole = new THREE.WebGLRenderTarget(4, 4, half), print = new THREE.WebGLRenderTarget(4, 4, {depthBuffer: false});
  if (turned) depthDefines.REVERSED = 1; const defines = {...depthDefines, ...(T.ao && {AO: 1})}, water = new THREE.Scene(), M = {ao: T.ao && occlusion(T.ao, defines), smooth: smooth(), shrink: shrink(), grow: grow(), lay: lay(defines), develop: develop(), edges: edges()};
  const forced = Object.hasOwn(TIERS, new URLSearchParams(location.search).get('tier') ?? ''); let scale = 1, spent = 0, count = 0;
  const px = (m, w, h) => m.uniforms.uPx.value.set(1 / w, 1 / h);
  const size = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, T.ratio) * scale); renderer.setSize(innerWidth, innerHeight, false);
    const {x: w, y: h} = renderer.getDrawingBufferSize(new THREE.Vector2()); hdr.setSize(w, h); whole.setSize(w, h); print.setSize(w, h); for (const t of ao) t.setSize(w + 1 >> 1, h + 1 >> 1); glow.forEach((t, i) => t.setSize(Math.max(1, w >> i + 1), Math.max(1, h >> i + 1)));
  };
  const view = {
    // Things drawn over the finished scene, reading it through `behind`.
    renderer, tier, water, size, exposure: M.develop.uniforms.uExposure, begin(scene) { buildSky(scene, tier).onBeforeRender = () => { view.shade = renderer.info.render.triangles; renderer.info.reset(); }; },
    // Triangles drawn into the shadow maps by the last frame; renderer.info counts the picture alone.
    shade: 0,
    // One frame of the scene.
    draw(scene, camera) {
      renderer.info.reset(); bakeSky(renderer, scene); renderer.setRenderTarget(hdr); renderer.render(scene, camera); renderer.setRenderTarget(null);
      const {width: w, height: h} = hdr, e = camera.projectionMatrix.elements;
      behind.tScene.value = hdr.texture; behind.tDepth.value = hdr.depthTexture; behind.uSpan.value.set(1 / e[0], 1 / e[5]); behind.uRange.value.set(camera.near, camera.far); behind.uPx.value.set(1 / w, 1 / h); behind.uTurn.value.setFromMatrix4(camera.matrixWorld); behind.uEye.value.setFromMatrixPosition(camera.matrixWorld);
      if (T.ao) { pass(renderer, M.ao, ao[0]); M.smooth.uniforms.tMap.value = ao[0].texture; px(M.smooth, ao[0].width, ao[0].height); pass(renderer, M.smooth, ao[1]); M.lay.uniforms.tAo.value = ao[1].texture; M.lay.uniforms.uHalf.value.set(1 / ao[1].width, 1 / ao[1].height); }
      pass(renderer, M.lay, whole); renderer.autoClear = false; renderer.setRenderTarget(whole); renderer.render(water, camera); renderer.setRenderTarget(null); renderer.autoClear = true;
      let from = whole; for (const t of glow) { M.shrink.uniforms.tMap.value = from.texture; px(M.shrink, from.width, from.height); pass(renderer, M.shrink, t); from = t; }
      renderer.autoClear = false; for (let i = glow.length - 1; i > 0; i--) { M.grow.uniforms.tMap.value = glow[i].texture; px(M.grow, glow[i].width, glow[i].height); pass(renderer, M.grow, glow[i - 1]); } renderer.autoClear = true;
      M.develop.uniforms.tMap.value = whole.texture; M.develop.uniforms.tBloom.value = glow[0].texture; pass(renderer, M.develop, print); M.edges.uniforms.tMap.value = print.texture; px(M.edges, w, h); pass(renderer, M.edges, null);
    },
    // A machine that cannot keep up gets a softer picture rather than a slower one; a tier asked for by name stays sharp.
    pace(dt) { if (forced) return; spent += dt; if (++count < 240) return; const next = nextScale(scale, spent / count * 1000); spent = count = 0; if (next !== scale) { scale = next; size(); } },
  };
  size(); addEventListener('resize', size); return view;
}
