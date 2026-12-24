// Sky, sun, moon and stars, driven by the hour: light scattered by the air, the light it sends to every surface, and the sun's shadows.
import * as THREE from 'three';
import {world, NOISE, daylight, clock, ramp} from './world.js';
import {once} from './spare.js';

export const light = {night: 0, sunset: 0};
// Direction and colour of the sun, sky luminance by direction, colour bounced by the ground.
export const uSun = {value: new THREE.Vector3(0, 1, 0)}, uSunLight = {value: new THREE.Color()}, uLut = {value: null}, uNight = {value: 0}, uWisps = {value: 0}, uBounce = {value: new THREE.Color()};
// Droplets and dust per metre at sea level.
export const uMist = {value: 1.3e-5};
// Way to the light that casts shadows, sun or moon; height under which the hills keep it off, and the ground it covers.
export const uDir = {value: new THREE.Vector3(0, 1, 0)}, uHills = {value: null}, uGround = {value: new THREE.Vector4(0, 0, 1, 1)};
const uTo = {value: new THREE.Vector3(0, 1, 0)}, uPower = {value: 1}, uGlow = {value: 0}, ambient = {value: 1};
// Irradiance of the sun above the air, in the units of the lights.
const SOLAR = [6.9, 6.6, 6.6];
// Scattering per metre at sea level: air, haze; absorption of ozone; their heights.
const AIR = [5.802e-6, 13.558e-6, 33.1e-6], HAZE = 6e-6, OZONE = [.65e-6, 1.881e-6, .085e-6], RADIUS = 6.36e6, TOP = 6.46e6;

// Sky luminance from a direction: azimuth across, square root of the elevation up.
export const SKY = `
uniform sampler2D uLut;
vec3 skyAt(vec3 d) { return texture2D(uLut, vec2(atan(d.z, d.x) * 0.15915494 + 0.5, sqrt(asin(clamp(d.y, 0.0, 1.0)) * 0.63661977) * 0.9921875 + 0.00390625)).rgb; }
`;
const FULL = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.5, 1.0); }';
export const triangle = new THREE.BufferGeometry(); triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); triangle.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
export const full = (fragmentShader, uniforms, more = {}) => new THREE.ShaderMaterial({vertexShader: FULL, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...more});

const vec = a => `vec3(${a.map(v => v.toExponential(4)).join(', ')})`;
const scatter = () => full(`varying vec2 vUv; uniform vec3 uTo; uniform float uPower, uGlow, uNight;
  const float R = ${RADIUS.toExponential(6)}, T = ${TOP.toExponential(6)}; const vec3 AIR = ${vec(AIR)}, OZONE = ${vec(OZONE)}; const float HAZE = ${HAZE.toExponential(4)};
  float far(vec3 p, vec3 d, float r) { float b = dot(p, d), c = dot(p, p) - r * r; return -b + sqrt(max(b * b - c, 0.0)); }
  vec3 dens(vec3 p) { float h = max(length(p) - R, 0.0); return vec3(exp(-h / 8000.0), exp(-h / 1200.0), max(0.0, 1.0 - abs(h - 25000.0) / 15000.0)); }
  vec3 through(vec3 o) { return exp(-(AIR * o.x + HAZE * 1.11 * o.y + OZONE * o.z)); }
  vec3 toSun(vec3 p) { float b = dot(p, uTo), c = dot(p, p) - R * R, g = b < 0.0 ? b * b - c : -1.0; float shade = smoothstep(2.0e10, -2.0e10, g); if (shade <= 0.0) return vec3(0.0); float l = far(p, uTo, T) / 8.0; vec3 o = vec3(0.0); for (int i = 0; i < 8; i++) o += dens(p + uTo * l * (float(i) + 0.5)) * l; return through(o) * shade; }
  void main() {
    float el = vUv.y * vUv.y * 1.5707963, az = (vUv.x - 0.5) * 6.2831853; vec3 d = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az)), p = vec3(0.0, R + 60.0, 0.0);
    float l = far(p, d, T), mu = dot(d, uTo), ray = 0.0596831 * (1.0 + mu * mu), g = 0.78, mie = 0.0795775 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5), last = 0.0; vec3 o = vec3(0.0), c = vec3(0.0);
    for (int i = 0; i < 32; i++) { float t = (float(i) + 1.0) / 32.0; t *= t * l; float s = t - last; vec3 q = p + d * (last + 0.5 * s), e = dens(q) * s; o += 0.5 * e; vec3 sun = toSun(q); vec3 more = 0.0795775 * mix(vec3(dot(sun, vec3(0.333))), sun, 0.6) * 0.8;
      c += through(o) * (AIR * e.x * (sun * ray + more) + HAZE * e.y * (sun * mie + more)); o += 0.5 * e; last = t; }
    // High sun: deep blue above, pale and luminous blue at the horizon.
    c *= mix(vec3(1.0), mix(vec3(1.02, 1.27, 2.2), vec3(1.05, 0.98, 1.42), smoothstep(0.0, 0.6, vUv.y)), smoothstep(0.12, 0.45, uTo.y));
    // Low sun: peach and orange all around, gold on its side.
    c *= mix(vec3(1.0), mix(vec3(1.95, 0.98, 0.82), vec3(1.35, 0.92, 1.08), smoothstep(0.1, 0.8, vUv.y)), smoothstep(0.3, 0.06, uTo.y) * smoothstep(-0.12, 0.0, uTo.y));
    // Shadow of the earth: a blue band that climbs opposite the sunset, rose above it.
    float away = smoothstep(0.0, 0.8, -dot(normalize(d.xz), normalize(uTo.xz))) * smoothstep(0.06, -0.02, uTo.y) * smoothstep(-0.18, -0.08, uTo.y), brim = 0.07 + max(0.0, -uTo.y);
    c = mix(c, dot(c, vec3(0.2126, 0.7152, 0.0722)) * mix(vec3(0.5, 0.95, 1.7), vec3(1.5, 0.82, 1.3), smoothstep(brim - 0.05, brim + 0.05, el)), away * smoothstep(brim + 0.55, brim + 0.1, el) * 0.8);
    c = c * ${`vec3(${SOLAR.map(v => v.toFixed(2)).join(', ')})`} * uPower * 1.9 * (1.0 + 0.15 * smoothstep(0.1, 0.45, uTo.y)) + uGlow * mix(mix(vec3(0.085, 0.15, 0.31), vec3(0.022, 0.045, 0.14), sqrt(vUv.y)), mix(vec3(0.028, 0.05, 0.105), vec3(0.005, 0.01, 0.032), sqrt(vUv.y)), uNight);
    gl_FragColor = vec4(c, 1.0);
  }`, {uTo, uPower, uGlow, uNight});
// Height of the hills' shadow over each point of the relief: the highest line of light cut on the way to the sun.
const hills = () => full(`varying vec2 vUv; uniform sampler2D tRelief; uniform vec3 uDir; uniform vec4 uGround;
  void main() { float flat_ = max(length(uDir.xz), 1e-3), rise = uDir.y / flat_, top = -100.0; vec2 d = vec2(uDir.x, -uDir.z) / flat_, p = vUv * uGround.zw; float reach = min(5000.0, 290.0 / max(rise, 0.02));
    for (int i = 0; i < 80; i++) { float t = 26.0 + pow((float(i) + 0.5) / 80.0, 1.7) * reach; vec2 uv = (p + d * t) / uGround.zw; if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) break; top = max(top, texture2D(tRelief, uv).r - t * rise); }
    gl_FragColor = vec4(top, 0.0, 0.0, 1.0); }`, {tRelief: {value: null}, uDir, uGround});
// Light left to the sun after its way through the air, on each colour.
export function sunlight(el) {
  const s = Math.sin(el), c = Math.cos(el), y0 = RADIUS + 60, b = y0 * s, l = -b + Math.sqrt(b * b - y0 * y0 + TOP * TOP), o = [0, 0, 0];
  for (let i = 0; i < 24; i++) { const a = (i / 24) ** 2 * l, e = ((i + 1) / 24) ** 2 * l, t = (a + e) / 2, h = Math.max(0, Math.hypot(c * t, y0 + s * t) - RADIUS), w = e - a; o[0] += Math.exp(-h / 8000) * w; o[1] += Math.exp(-h / 1200) * w; o[2] += Math.max(0, 1 - Math.abs(h - 25000) / 15000) * w; }
  return AIR.map((a, k) => Math.exp(-(a * o[0] + HAZE * 1.11 * o[1] + OZONE[k] * o[2])));
}

const DOME = `varying vec3 vD; uniform vec3 uSun, uSunLight, uBounce; uniform float uNight, uTime, uWisps;` + NOISE + SKY + `
  vec3 dome(vec3 d) { return skyAt(d) * (1.0 + 0.4 * max(d.y, 0.0)); }`;
let relief, shaded, lut, scattering, pmrem, baked, envScene, stamp = 9;
const quad = new THREE.Mesh(triangle), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
export function pass(renderer, material, target) { quad.material = material; const old = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.render(quad, flat); renderer.setRenderTarget(old); }

// Cascades of the sun's shadow: half width in metres, frames between two drawings, reach along the light.
export const CASCADES = {high: [[20, 2, 260], [95, 5, 500], [620, 60, 1600]], mid: [[24, 2, 260], [150, 12, 700]], phone: [[32, 3, 260]]};
let suns = [], sizes = [];
export function buildSky(scene, tier) {
  lut = new THREE.WebGLRenderTarget(256, 128, {type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping}); uLut.value = lut.texture; scattering = scatter();
  const uniforms = {uSun, uSunLight, uLut, uNight, uWisps, uBounce, uTime: clock};
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); }',
    fragmentShader: DOME + `
    void main() {
      vec3 d = normalize(vD), c = dome(d); float up = max(d.y, 0.0), s = dot(d, uSun);
      c += uSunLight * (70.0 * smoothstep(0.99996, 0.999985, s) + 0.05 * pow(max(s, 0.0), 900.0));
      // Wisps of high cirrus, broken and thin, fading overhead; they leave the light on the ground alone.
      if (up > 0.004 && uWisps > 0.0) {
        vec2 a = d.xz / (up + 0.3) * 2.2 + uTime * vec2(0.0012, 0.0004), w = a + 0.5 * vec2(nn(a * 1.7), nn(a * 1.7 + 7.0)), v = vec2(dot(w, vec2(0.86, 0.5)) * 1.1, dot(w, vec2(-0.5, 0.86)) * 2.2);
        float veil = nn(v) * 0.42 + nn(v * 2.3 + 3.0) * 0.28 + nn(v * 5.1) * 0.18 + nn(v * 11.0) * 0.12, l = dot(uSunLight, vec3(0.2126, 0.7152, 0.0722));
        c += (mix(uSunLight, vec3(l) * vec3(0.92, 1.0, 1.1), smoothstep(0.1, 0.4, uSun.y)) * 0.13 - c * 0.3) * 0.26 * uWisps * smoothstep(0.52, 0.85, veil) * smoothstep(0.45, 0.7, nn(a * 0.7 + 2.0)) * smoothstep(0.01, 0.12, up) * smoothstep(0.55, 0.25, up);
      }
      vec2 g = vec2(atan(d.z, d.x) * 300.0 * max(0.2, sqrt(1.0 - up * up)), d.y * 330.0); float st = hh(floor(g)); c += uNight * step(0.9965, st) * smoothstep(0.2, 0.04, length(fract(g) - 0.5)) * (0.8 + 0.4 * sin(uTime * 2.0 + st * 6000.0)) * smoothstep(0.02, 0.2, up);
      // Faint band of the galaxy, with its dark lanes.
      if (uNight > 0.0) { vec3 n = normalize(vec3(0.62, 0.42, -0.66)); float off = dot(d, n) + 0.05 * (nn(d.xz * 5.0) - 0.5), cloud = nn(d.xz * 7.0 + d.y * 5.0) * 0.55 + nn(d.zx * 17.0 - d.y * 9.0) * 0.3 + nn(d.xz * 41.0) * 0.15; c += uNight * smoothstep(0.03, 0.35, up) * exp(-off * off * 38.0) * smoothstep(0.22, 0.85, cloud) * vec3(0.062, 0.066, 0.085);
        vec2 f = vec2(atan(d.z, d.x) * 620.0 * max(0.2, sqrt(1.0 - up * up)), d.y * 640.0); float dust = hh(floor(f)); c += uNight * step(0.985 - 0.025 * exp(-off * off * 38.0), dust) * smoothstep(0.4, 0.1, length(fract(f) - 0.5)) * 0.1 * smoothstep(0.03, 0.3, up); }
      vec3 moon = normalize(vec3(0.35, 0.55, 0.5)); float m = dot(d, moon); c += uNight * vec3(0.9, 0.93, 1.0) * (1.6 * smoothstep(0.99985, 0.9999, m) + 0.1 * pow(max(m, 0.0), 300.0));
      // Under the horizon, the tone of the open sea: it shows in the smoothed edge of a hill that stands before the water.
      if (d.y < 0.0) c = mix(c, skyAt(vec3(0.0, 1.0, 0.0)) * vec3(0.3, 0.55, 0.85), smoothstep(0.0, -0.02, d.y));
      gl_FragColor = vec4(c, 1.0);
    }`}));
  sky.frustumCulled = false; sky.renderOrder = -10; sky.name = 'sky'; scene.add(sky);
  envScene = new THREE.Scene(); const all = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // Light that reaches a surface has met walls and soil on its way: paler than the sky, and warmer.
    fragmentShader: DOME + 'void main() { vec3 d = normalize(vD); vec3 c = min(dome(d), vec3(6.0)); c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.6) + uBounce * 0.3; c = mix(uBounce, c, smoothstep(-0.04, 0.02, d.y)); /* More light comes from the side of the sun: shaded walls differ by their bearing, and those turned away keep most of theirs. */ float s = dot(d.xz, uSun.xz) / max(length(uSun.xz), 0.05); gl_FragColor = vec4(c * (1.0 + (s > 0.0 ? 0.95 : 0.2) * s), 1.0); }'})); envScene.add(all);
  const {nx, ny, step, bounds: [x0, , y0]} = world, half = new Uint16Array(nx * ny); for (let k = 0; k < half.length; k++) half[k] = THREE.DataUtils.toHalfFloat(world.h[k] / 100);
  const heights = once(new THREE.DataTexture(half, nx, ny, THREE.RedFormat, THREE.HalfFloatType)); heights.minFilter = heights.magFilter = THREE.LinearFilter; heights.needsUpdate = true;
  relief = hills(); relief.uniforms.tRelief.value = heights; uGround.value.set(x0 - step / 2, y0 - step / 2, nx * step, ny * step); shaded = new THREE.WebGLRenderTarget(nx >> 1, ny >> 1, {type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false}); uHills.value = shaded.texture;
  sizes = CASCADES[tier === 'low' ? 'phone' : tier]; const map = tier === 'low' ? 512 : tier === 'phone' ? 1024 : 2048;
  suns = sizes.map(([r, , reach], i) => { const l = new THREE.DirectionalLight(0xffffff, 1); l.castShadow = true; l.shadow.mapSize.set(map, map); Object.assign(l.shadow.camera, {left: -r, right: r, top: r, bottom: -r, near: 1, far: 2 * reach}); l.shadow.autoUpdate = false; l.shadow.bias = -.05 / reach * (1 + 3 * i); l.shadow.normalBias = r / map * 5; l.name = 'sun' + i; scene.add(l, l.target); return l; }); return sky;
}
// Hour 0-24 -> sun, colours of the air; the shadows follow `at`.
const dir = new THREE.Vector3(), side = new THREE.Vector3(), over = new THREE.Vector3(), moon = new THREE.Vector3(.35, .55, .5).normalize(), spot = new THREE.Vector3(); let turn = 0;
// Share of the wisps in the sky: early morning, a while after noon and evening; clear the rest of the day.
export const wisps = hour => Math.max(ramp(8.5, 7.5, hour), .7 * ramp(12.5, 13.2, hour) * ramp(15, 14.3, hour), ramp(18, 19, hour));
export function setHour(scene, hour, at, ahead) {
  const a = (hour - 13.2) / 24 * 2 * Math.PI, dec = .36, lat = .651;
  const s = uSun.value.set(-Math.cos(dec) * Math.sin(a), Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(a), Math.cos(dec) * Math.cos(a) * Math.sin(lat) - Math.sin(dec) * Math.cos(lat)).normalize();
  const el = s.y, day = ramp(-.1, .16, el), night = 1 - ramp(-.2, -.02, el); Object.assign(light, {night, sunset: ramp(.42, .02, el) * ramp(-.2, -.02, el)});
  daylight.value = .035 + .965 * day; uNight.value = night; uTo.value.copy(s);
  uWisps.value = wisps(hour) * (1 - night);
  // Blue of the evening, there before the stars.
  uGlow.value = 1 - ramp(-.11, .05, el);
  uMist.value = 1.3e-5 + 6e-5 * ramp(.35, .05, el) * (1 - night);
  // The eye opens as the sun goes down, and shade opens with it.
  ambient.value = 1.8 - .45 * night + .9 * ramp(.4, .05, el) * ramp(-.12, .02, el) + 1.35 * night;
  uPower.value = 1 + 1.1 * ramp(.35, 0, el) + 4.5 * ramp(.03, -.12, el);
  const T = sunlight(Math.max(.002, Math.asin(el))), up = uPower.value * ramp(-.012, .012, el); uSunLight.value.setRGB(...T.map((v, k) => v * SOLAR[k] * up));
  dir.copy(night > .5 ? moon : s); if (dir.y < .05) dir.setY(.05).normalize(); uDir.value.copy(dir);
  const main = suns[0]; main.color.setRGB(...T.map((v, k) => v ** .5 * SOLAR[k] * .8 * up * (1 - .3 * ramp(.35, .05, el)))); main.intensity = 1; if (night > .5) main.color.setRGB(.24, .31, .46).multiplyScalar(ramp(.5, 1, night) * 2.4);
  // Dry ground sends back a warm part of what it gets.
  const flat = Math.max(0, dir.y), lit = [.53, .53, .465]; uBounce.value.setRGB(...['r', 'g', 'b'].map((k, i) => lit[i] / Math.PI * (main.color[k] * flat * .75 + 1.1 * uPower.value * day + .03)));
  turn++;
  suns.forEach((l, i) => {
    const [r, every, reach] = sizes[i]; if (i) { l.color.setRGB(0, 0, 0); }
    if (l.shadow.map && turn % every !== (i * 2) % every) return;
    // A wide shadow is drawn again only after a walk or a turn of the sun that shows.
    if (i === 2 && l.shadow.map && l.at?.distanceToSquared(at) < 1600 && l.dir.dot(dir) > .99998 && turn < l.turn + 600) return; l.at = (l.at || new THREE.Vector3()).copy(at); l.dir = (l.dir || new THREE.Vector3()).copy(dir); l.turn = turn;
    // The middle lies ahead of the eye and moves by whole texels, so still shadows do not crawl.
    spot.copy(at); if (ahead && i < 2) spot.addScaledVector(ahead, r * .55); const k = 2 * r / l.shadow.mapSize.x * 4; side.set(dir.z, 0, -dir.x).normalize(); over.crossVectors(dir, side);
    const u = spot.dot(side), v = spot.dot(over); spot.addScaledVector(side, Math.round(u / k) * k - u).addScaledVector(over, Math.round(v / k) * k - v);
    l.target.position.copy(spot); l.position.copy(dir).multiplyScalar(reach).add(spot); l.shadow.needsUpdate = true;
  });
}
// Draws the air again when the sun has moved enough to show, and the light it gives.
// Has the sun moved a quarter of a degree, or the moon taken over? Each place: [x, y, z, night].
export const turned = (a, b) => a[3] !== b[3] || Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > .0045;
export function bakeSky(renderer, scene) {
  scene.environmentIntensity = ambient.value;
  const now = [...uSun.value, light.night > .5]; if (baked && !turned(stamp, now)) return; stamp = now;
  pass(renderer, scattering, lut); pass(renderer, relief, shaded); pmrem ||= new THREE.PMREMGenerator(renderer); const next = pmrem.fromScene(envScene, 0, 1, 100); scene.environment = next.texture;  baked?.dispose(); baked = next;
}
