// Sea, sky, sun, moon and stars, driven by the hour.
import * as THREE from 'three';
import {world, NOISE, WATER, daylight, clock, ramp, lin} from './world.js';

const uSun = {value: new THREE.Vector3(0, 1, 0)}, uSunColor = {value: new THREE.Color()}, uZenith = {value: new THREE.Color()}, uHorizon = {value: new THREE.Color()}, uNight = {value: 0};
export const sun = new THREE.DirectionalLight(0xffffff, 3), hemi = new THREE.HemisphereLight(0xcfe4f5, 0x9a8765, 1.2);
export const light = {night: 0, sunset: 0};

export function buildSky(scene) {
  scene.fog = new THREE.Fog(0xc9d9e4, 900, 42000);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(60000, 48, 24), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false, uniforms: {uSun, uSunColor, uZenith, uHorizon, uNight, uTime: clock},
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSun, uSunColor, uZenith, uHorizon; uniform float uNight, uTime;` + NOISE + `
    void main() {
      vec3 d = normalize(vD); float up = max(d.y, 0.0), s = max(dot(d, uSun), 0.0);
      vec3 c = mix(uHorizon, uZenith, pow(up, 0.52));
      c += uSunColor * (0.28 * pow(s, 8.0) * (1.0 - up) + 0.5 * pow(s, 90.0) + 8.0 * smoothstep(0.99985, 0.99995, s));
      // High thin clouds, combed by the meltem.
      vec2 q = d.xz / (up + 0.18) * vec2(1.4, 3.6) + uTime * 0.004; float f = nn(q) * 0.5 + nn(q * 2.3) * 0.3 + nn(q * 5.1) * 0.2;
      c = mix(c, mix(uHorizon, uSunColor, 0.6) * (1.0 - 0.85 * uNight), 0.5 * smoothstep(0.55, 0.85, f) * smoothstep(0.03, 0.3, up));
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
  for (let k = 0; k < nx * ny; k++) data[4 * k] = 128 - world.shore[k];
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
      float d = in0 ? texture2D(tShore, u).r * 255.0 - 128.0 : 127.0; d = max(d, 0.0); float px = length(fwidth(p)); vec2 g = waves(p, px);
      vec3 N = normalize(vec3(-g.x, 1.0, g.y)), E = normalize(cameraPosition - vW), R = reflect(-E, N); float s = d * (0.75 + 0.5 * nn(p * 0.11));
      vec3 w = mix(vec3(0.16, 0.30, 0.22), vec3(0.02, 0.24, 0.24), smoothstep(1.0, 8.0, s));
      w = mix(w, vec3(0.0, 0.13, 0.22), smoothstep(8.0, 26.0, s)); w = mix(w, vec3(0.0, 0.075, 0.26), smoothstep(24.0, 80.0, d)); w = mix(w, vec3(0.0, 0.055, 0.21), smoothstep(80.0, 127.0, d));
      float bed = nn(p * 0.06) * 0.6 + nn(p * 0.17) * 0.3 + nn(p * 0.6) * 0.1; w *= 1.0 - 0.35 * smoothstep(0.46, 0.72, bed) * smoothstep(7.0, 16.0, d) * (1.0 - smoothstep(100.0, 127.0, d));
      w *= 1.0 + 0.7 * (nn(p * vec2(1.6, 3.4) + time * 0.35) - 0.5) * (1.0 - smoothstep(0.12, 0.6, px));
      float a = smoothstep(0.1, 1.6, d) * mix(0.6, 0.97, smoothstep(1.0, 9.0, d)), fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, E), 0.0), 5.0);
      vec3 sky = mix(uHorizon, uZenith, clamp(R.y * 1.6, 0.0, 1.0)), col = w * daylight * (0.4 + 0.6 * uSunColor) + sky * fres * 0.75;
      float rs = max(dot(reflect(-E, normalize(vec3(-g.x * 2.6, 1.0, g.y * 2.6))), uSun), 0.0), glint = (pow(rs, 420.0) * 1.8 + pow(rs, 18.0) * 0.12) * smoothstep(-0.02, 0.08, uSun.y); col += uSunColor * glint;
      a = clamp(a + fres * 0.6 * smoothstep(0.3, 2.5, d) + glint, 0.0, 1.0);
      float lap = 0.5 + 0.5 * sin(d * 2.2 - time * 1.3 + nn(p * 0.35) * 4.0), foam = (1.0 - smoothstep(0.4, 2.2, d)) * smoothstep(0.05, 0.6, d) * smoothstep(0.35, 0.8, nn(p * 2.3 + vec2(time * 0.15, 0.0)) * 0.6 + lap * 0.6) * (1.0 - smoothstep(0.5, 2.0, px));
      col = mix(col, vec3(0.93, 0.95, 0.95) * daylight, foam * 0.6); a = max(a, foam * 0.6); gl_FragColor = vec4(col, a);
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
  daylight.value = .035 + .965 * day; uNight.value = night;
  uSunColor.value.copy(lin(0xfff4e2)).lerp(lin(0xff9a4e), low).multiplyScalar(ramp(-.06, .06, el));
  uZenith.value.copy(lin(0x0a1226)).lerp(lin(0x3c5a86), ramp(-.2, .02, el)).lerp(lin(0x2866ad), ramp(0, .3, el));
  uHorizon.value.copy(lin(0x16233c)).lerp(lin(0x5a6688), ramp(-.24, -.1, el)).lerp(lin(0xe9a87c), ramp(-.12, .03, el)).lerp(lin(0xbdd6e6), ramp(.04, .34, el));
  sun.color.copy(lin(0xfff2dc)).lerp(lin(0xff9550), low); sun.intensity = 3.3 * ramp(-.03, .14, el) + (night > .5 ? .8 * night : 0); if (night > .5) sun.color.set(0x9db8e8);
  const dir = night > .5 ? new THREE.Vector3(.35, .55, .5).normalize() : s.y < .06 ? new THREE.Vector3(s.x, .06, s.z).normalize() : s;
  // The light moves by whole texels so still shadows do not crawl.
  const k = 140 / 2048 * 8, tx = Math.round(at.x / k) * k, tz = Math.round(at.z / k) * k; sun.target.position.set(tx, at.y, tz); sun.position.copy(dir).multiplyScalar(300).add(sun.target.position);
  hemi.intensity = .55 + .96 * day; hemi.color.copy(lin(0x4a6190)).lerp(lin(0x8a90b4), ramp(-.24, -.08, el)).lerp(lin(0xf0c9a8), low * ramp(-.06, .06, el)).lerp(lin(0xcfe4f5), ramp(.05, .35, el)); hemi.groundColor.copy(lin(0x1a2230)).lerp(lin(0x4c4a55), ramp(-.24, -.08, el)).lerp(lin(0xa08d6b), ramp(-.04, .16, el));
  scene.fog.color.copy(uHorizon.value);
}
