// Sea, sky, sun, moon and stars, driven by the hour.
import * as THREE from 'three';
import {world, NOISE, WATER, daylight, clock, ramp, lin} from './world.js';

const uSun = {value: new THREE.Vector3(0, 1, 0)}, uSunColor = {value: new THREE.Color()}, uZenith = {value: new THREE.Color()}, uHorizon = {value: new THREE.Color()}, uNight = {value: 0}, uDusk = {value: 0};
export const sun = new THREE.DirectionalLight(0xffffff, 3), hemi = new THREE.HemisphereLight(0xcfe4f5, 0x9a8765, 1.2);
export const light = {night: 0, sunset: 0};

export function buildSky(scene) {
  scene.fog = new THREE.Fog(0xc9d9e4, 900, 42000);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(60000, 48, 24), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false, uniforms: {uSun, uSunColor, uZenith, uHorizon, uNight, uDusk, uTime: clock},
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSun, uSunColor, uZenith, uHorizon; uniform float uNight, uDusk, uTime;` + NOISE + `
    void main() {
      vec3 d = normalize(vD); float up = max(d.y, 0.0), s = max(dot(d, uSun), 0.0);
      vec3 c = mix(uHorizon, uZenith, pow(up, 0.42));
      // Low sun: gold and peach on its side; opposite, a pink belt over the blue shadow of the earth, violet above.
      float side = smoothstep(0.1, 0.95, 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSun.xz + 1e-5)));
      vec3 warm = mix(mix(vec3(1.0, 0.6, 0.2), vec3(0.95, 0.56, 0.27), smoothstep(0.0, 0.3, up)), vec3(0.5, 0.42, 0.46), smoothstep(0.3, 1.0, up));
      vec3 cool = mix(mix(vec3(0.24, 0.36, 0.6), vec3(0.72, 0.4, 0.56), smoothstep(0.02, 0.13, up)), vec3(0.15, 0.16, 0.42), smoothstep(0.12, 0.55, up));
      c = mix(c, mix(cool, warm, side) * (0.35 + 0.65 * smoothstep(-0.2, 0.03, uSun.y)), uDusk);
      c += uSunColor * (0.2 * pow(s, 8.0) * (1.0 - up) + 0.5 * pow(s, 90.0) + 8.0 * smoothstep(0.99985, 0.99995, s));
      // Few high thin clouds, combed by the meltem.
      vec2 q = d.xz / (up + 0.18) * vec2(1.4, 3.6) + uTime * 0.004; float f = nn(q) * 0.5 + nn(q * 2.3) * 0.3 + nn(q * 5.1) * 0.2;
      c = mix(c, mix(mix(uHorizon, uSunColor, 0.6), mix(vec3(0.5, 0.3, 0.42), vec3(0.9, 0.5, 0.3), side), uDusk) * (1.0 - 0.9 * uNight), (0.22 + 0.3 * uDusk) * smoothstep(0.66 - 0.1 * uDusk, 0.9, f) * smoothstep(0.03, 0.3, up));
      vec2 g = floor(vec2(atan(d.z, d.x) * 300.0, d.y * 330.0)); float st = hh(g); c += uNight * step(0.997, st) * (0.65 + 0.35 * sin(uTime * 2.0 + st * 6000.0)) * smoothstep(0.02, 0.2, up) * 0.8;
      vec3 moon = normalize(vec3(0.35, 0.55, 0.5)); c += uNight * vec3(0.9, 0.93, 1.0) * (smoothstep(0.9997, 0.9998, dot(d, moon)) + 0.16 * pow(max(dot(d, moon), 0.0), 300.0));
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`}));
  dome.frustumCulled = false; dome.renderOrder = -10; dome.name = 'sky'; scene.add(dome);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 600}); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06;
  scene.add(sun, sun.target, hemi);
}
export function buildSea(scene) {
  const {nx, ny, step} = world, [x0, x1, y0, y1] = world.bounds, data = new Uint8Array(nx * ny * 4);
  // Red: distance to the shore; green: deep water at the foot of a quay.
  for (let k = 0; k < nx * ny; k++) { data[4 * k] = 128 - world.shore[k]; data[4 * k + 1] = world.quay ? 255 * world.quay[k] : 0; }
  const t = new THREE.DataTexture(data, nx, ny); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, fog: true, uniforms: {...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), tShore: {value: t}, box: {value: new THREE.Vector4(x0 - step / 2, y0 - step / 2, x1 - x0 + step, y1 - y0 + step)}, time: clock, daylight, uSun, uSunColor, uZenith, uHorizon},
    vertexShader: `#include <common>
    #include <fog_pars_vertex>
    #include <logdepthbuf_pars_vertex>
    varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
    #include <logdepthbuf_vertex>
    #include <fog_vertex>
    }`,
    fragmentShader: `#include <common>
    #include <fog_pars_fragment>
    #include <logdepthbuf_pars_fragment>
    uniform sampler2D tShore; uniform vec4 box; uniform float time, daylight; uniform vec3 uSun, uSunColor, uZenith, uHorizon; varying vec3 vW;` + NOISE + `
    vec2 waves(vec2 p, float px) {
      vec2 g = vec2(0.0); vec3 W[5]; W[0] = vec3(0.8, 0.6, 0.55); W[1] = vec3(-0.3, 0.95, 0.9); W[2] = vec3(0.95, -0.2, 1.6); W[3] = vec3(0.45, 0.9, 2.7); W[4] = vec3(-0.85, 0.5, 4.1);
      for (int i = 0; i < 5; i++) { vec2 d = normalize(W[i].xy); float k = W[i].z; g += d * cos(dot(d, p) * k + time * sqrt(9.8 * k)) * (k < 2.0 ? 0.014 : 0.035) * (1.0 - smoothstep(0.12, 0.7, px * k)); }
      float chop = 1.0 - smoothstep(0.1, 0.9, px);
      for (int i = 0; i < 2; i++) { float f = i == 0 ? 2.6 : 6.5; vec2 q = p * vec2(f, f * 0.6) + vec2(time * 0.4, -time * 0.3); float n0 = nn(q); g += vec2(nn(q + vec2(0.35, 0.0)) - n0, nn(q + vec2(0.0, 0.35)) - n0) * 0.16 * chop; }
      return g;
    }
    void main() {
      #include <logdepthbuf_fragment>
      vec2 p = vec2(vW.x, -vW.z), u = (p - box.xy) / box.zw; bool in0 = all(greaterThan(u, vec2(0.0))) && all(lessThan(u, vec2(1.0)));
      vec2 sh = in0 ? texture2D(tShore, u).rg * 255.0 : vec2(255.0, 0.0); float d = max(sh.x - 128.0, 0.0), quay = sh.y / 255.0, px = length(fwidth(p)); vec2 g = waves(p, px);
      vec3 N = normalize(vec3(-g.x, 1.0, g.y)), E = normalize(cameraPosition - vW), R = reflect(-E, N);
      // Bed seen through the water, bent by the waves: sand, patches of pebbles, then dark meadows of seagrass.
      float z = 0.2 * d + 0.004 * d * d + 7.0 * quay; vec3 bed = vec3(0.0), through = vec3(0.0);
      if (z < 14.0) { vec2 b = p + g * min(z, 3.0) * 4.0; float stony = smoothstep(0.35, 0.6, nn(b * 0.13)), grain = nn(b * 9.0), pd = 9.0, pw = 0.5;
      float close = 1.0 - smoothstep(0.05, 0.22, px);
      if (close > 0.0 && z < 3.0) { vec2 pq = b * 4.0, pi = floor(pq), pf = fract(pq); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 o = vec2(i, j); float h = hh(pi + o), e = length(o + 0.25 + 0.5 * vec2(h, hh(pi + o + 17.0)) - pf); if (e < pd) { pd = e; pw = h; } } }
      vec3 stones = mix(vec3(0.3, 0.24, 0.18), mix(vec3(0.16, 0.12, 0.09), vec3(0.62, 0.52, 0.38), pw) * (1.05 - 0.55 * smoothstep(0.3, 0.75, pd)), close); bed = mix(vec3(0.56, 0.45, 0.28) * (0.85 + 0.3 * grain), stones, 0.35 + 0.55 * stony);
      float net = nn(b * 3.1 + time * 0.5) - nn(b * 3.7 - time * 0.45); bed *= 0.85 + 0.16 * (1.0 - smoothstep(0.0, 0.09, abs(net))) * (1.0 - smoothstep(0.05, 0.3, px)) * smoothstep(0.1, 0.6, z);
      float weed = nn(p * 0.06) * 0.6 + nn(p * 0.17) * 0.3 + nn(p * 0.6) * 0.1; bed = mix(bed, vec3(0.012, 0.03, 0.02), smoothstep(0.42, 0.6, weed + 0.012 * d - 0.16) * smoothstep(9.0, 18.0, d));
      through = exp(-z * vec3(1.1, 0.27, 0.2)); }
      vec3 deep = mix(vec3(0.0, 0.085, 0.2), vec3(0.002, 0.042, 0.2), smoothstep(10.0, 50.0, d)); deep = mix(deep, vec3(0.002, 0.036, 0.165), smoothstep(50.0, 120.0, d));
      vec3 w = bed * through + deep * (1.0 - through);
      // Ripples and gusts of the meltem.
      w *= 1.0 + 0.8 * (nn(p * vec2(1.6, 3.4) + time * 0.35) - 0.5) * (1.0 - smoothstep(0.12, 0.6, px)) + 0.5 * (nn(p * vec2(0.3, 0.75) + time * 0.1) - 0.5) * (1.0 - smoothstep(0.7, 3.0, px)) + 0.35 * (nn(p * vec2(0.012, 0.03) + time * 0.01) - 0.5) * smoothstep(12.0, 60.0, d);
      float a = smoothstep(0.0, 1.1, d + 9.0 * quay), fres = min(0.02 + 0.98 * pow(1.0 - max(dot(N, E), 0.0), 5.0), 0.42);
      vec3 sky = mix(uHorizon, uZenith, clamp(0.4 + R.y * 1.6, 0.0, 1.0)), col = w * daylight * (0.4 + 0.6 * uSunColor) + sky * fres * 0.75;
      float rs = max(dot(reflect(-E, normalize(vec3(-g.x * 2.6, 1.0, g.y * 2.6))), uSun), 0.0), glint = (pow(rs, 420.0) * 1.2 + pow(rs, 18.0) * 0.12) * smoothstep(-0.02, 0.08, uSun.y); col += uSunColor * glint;
      a = clamp(a + glint * a, 0.0, 1.0);
      // A small wave breaks, runs up the beach and leaves lace behind.
      if (d < 9.0 && px < 5.0) { float beat = time * 0.55 + nn(p * 0.05) * 5.0, run = 1.5 + 1.1 * sin(beat), lace = nn(p * 3.4 + vec2(0.0, time * 0.12)) * 0.45 + nn(p * 8.0) * 0.35 + nn(p * 17.0) * 0.2, off = d - run + 0.5 * (nn(p * 0.6) - 0.5);
      float crest = (1.0 - smoothstep(0.0, 0.45, abs(off))) * smoothstep(0.25, 0.5, lace + 0.15), wake = smoothstep(0.0, 0.3, off) * (1.0 - smoothstep(0.4, 2.6, off)) * smoothstep(0.52, 0.66, lace), next = (1.0 - smoothstep(0.0, 0.35, abs(d - 5.5 - sin(beat + 2.0)))) * smoothstep(0.52, 0.7, nn(p * 0.35 + time * 0.05)) * smoothstep(0.3, 0.5, lace) * 0.7;
      float foam = max(crest, max(wake * 0.6, next)) * (1.0 - smoothstep(0.0, 0.2, quay)) * (1.0 - smoothstep(1.2, 5.0, px)); col = mix(col, vec3(0.9, 0.93, 0.95) * daylight, foam * 0.85); a = max(a, foam * 0.85); }
      gl_FragColor = vec4(col, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`});
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(120000, 120000).rotateX(-Math.PI / 2), m); sea.position.y = WATER; sea.renderOrder = 2; sea.name = 'sea'; scene.add(sea); return sea;
}
// Hour 0-24 -> sun, colours, fog; the shadow follows `at`.
export function setHour(scene, hour, at) {
  const a = (hour - 13.2) / 24 * 2 * Math.PI, dec = .36, lat = .651;
  const s = uSun.value.set(-Math.cos(dec) * Math.sin(a), Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(a), Math.cos(dec) * Math.cos(a) * Math.sin(lat) - Math.sin(dec) * Math.cos(lat));
  s.normalize();
  const el = s.y, day = ramp(-.1, .16, el), low = ramp(.42, .02, el) * ramp(-.2, -.02, el), night = 1 - ramp(-.2, -.02, el);
  Object.assign(light, {night, sunset: low});
  daylight.value = .035 + .965 * day; uNight.value = night; uDusk.value = ramp(.2, .02, el) * ramp(-.24, -.08, el);
  uSunColor.value.copy(lin(0xfff4e2)).lerp(lin(0xff9a4e), low).multiplyScalar(ramp(-.06, .06, el));
  uZenith.value.copy(lin(0x0a1226)).lerp(lin(0x3c5a86), ramp(-.2, .02, el)).lerp(lin(0x0058c6), ramp(0, .3, el));
  uHorizon.value.copy(lin(0x16233c)).lerp(lin(0x5a6688), ramp(-.24, -.1, el)).lerp(lin(0xe9a87c), ramp(-.12, .03, el)).lerp(lin(0x9fcdf2), ramp(.04, .34, el));
  sun.color.copy(lin(0xfff2dc)).lerp(lin(0xffa866), low); sun.intensity = 3.5 * ramp(-.03, .14, el) + (night > .5 ? .8 * night : 0); if (night > .5) sun.color.set(0x9db8e8);
  const dir = night > .5 ? new THREE.Vector3(.35, .55, .5).normalize() : s.y < .06 ? new THREE.Vector3(s.x, .06, s.z).normalize() : s;
  // The light moves by whole texels so still shadows do not crawl.
  const k = 140 / 2048 * 8, tx = Math.round(at.x / k) * k, tz = Math.round(at.z / k) * k; sun.target.position.set(tx, at.y, tz); sun.position.copy(dir).multiplyScalar(300).add(sun.target.position);
  // Lime walls catch the light bounced by pale ground: a luminous shade, while flat ground keeps deep shadows.
  hemi.intensity = .55 + 2.15 * day + 1.3 * uDusk.value * (1 - day); hemi.color.copy(lin(0x4a6190)).lerp(lin(0x8a90b4), ramp(-.24, -.08, el)).lerp(lin(0xf0c9a8), low * ramp(-.06, .06, el)).lerp(lin(0xadc6ee), ramp(.05, .35, el)); hemi.groundColor.copy(lin(0x1a2230)).lerp(lin(0x4c4a55), ramp(-.24, -.08, el)).lerp(lin(0xf2ebe2), ramp(-.04, .3, el));
  scene.fog.color.copy(uHorizon.value);
}
