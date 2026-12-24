// The wake of a boat: churned water behind the stern, two lines of foam that open from the bow, both dying out with time.
import * as THREE from 'three';
import {NOISE, WATER, clock} from './world.js';
import {behind, depthDefines, DEPTH, HAZE} from './render.js';
import {uSun, uSunLight, uLut, SKY} from './sky.js';

// Across the wake: places from port to starboard, as shares of its half width.
const ACROSS = [-1, -.5, 0, .5, 1], LIFE = 14, OPEN = .3;
export const wakes = [];
/* Wake of a hull `half` metres wide from its middle: `steps` marks, one each `every` metres of way.
   `calm` 0 is a motor hull's; 1 is a slow wooden boat's: a thin streak of small foam between two soft waves. */
export class Wake {
  constructor(half, every, steps = 90, calm = 0) {
    Object.assign(this, {half, every, steps, calm, marks: [], last: null}); const n = ACROSS.length, g = this.geometry = new THREE.BufferGeometry(), idx = []; for (const [name, size] of [['position', 3], ['cut', 4]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(steps * n * size), size).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < steps - 1; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } g.setIndex(idx); g.setDrawRange(0, 0); wakes.push(this); if (home) home.add(this.mesh = made(this));
  }
  // The hull at x, y, bow at angle a, with speed v over the water, at time t. A leap starts another wake.
  follow(x, y, a, v, t) {
    const M = this.marks, d = this.last ? Math.hypot(x - this.last[0], y - this.last[1]) : 1e9; if (d > 6 * this.every + 4) M.length = 0;
    const mark = {x, y, a, t, v: Math.max(0, v)}; if (d >= this.every || !M.length) { M.unshift(mark); this.last = [x, y]; if (M.length > this.steps) M.pop(); } else M[0] = {...mark, t};
    this.fade(t);
  }
  // What is left of it at time t.
  fade(t) { const M = this.marks; if (!M.length && !this.mesh?.visible) return; while (M.length && t - M.at(-1).t > LIFE) M.pop(); this.draw(t); }
  draw(t) {
    const {position: P, cut: C} = this.geometry.attributes, n = ACROSS.length; this.marks.forEach((m, i) => { const age = t - m.t, w = this.half + OPEN * Math.min(m.v, 6) * age * .5 + .25; ACROSS.forEach((s, k) => { const j = i * n + k; P.setXYZ(j, m.x - s * w * Math.sin(m.a), WATER, -(m.y + s * w * Math.cos(m.a))); C.setXYZW(j, s * w, w, age, m.v); }); });
    P.needsUpdate = C.needsUpdate = true; this.geometry.setDrawRange(0, Math.max(0, this.marks.length - 1) * (n - 1) * 6); if (this.mesh) this.mesh.visible = this.marks.length > 1;
  }
}
let home = null, uniforms = null;
function made(w) {
  const m = new THREE.Mesh(w.geometry, new THREE.ShaderMaterial({transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, defines: depthDefines, uniforms: {...uniforms, uHalf: {value: w.half}, uCalm: {value: w.calm}}, vertexShader: `attribute vec4 cut; varying vec4 vCut; varying vec3 vW; void main() { vCut = cut; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uSun, uSunLight; uniform vec2 uPx; uniform sampler2D tWaves; uniform float uTime, uHalf, uCalm; varying vec4 vCut; varying vec3 vW;` + NOISE + SKY + DEPTH + HAZE + `
void main() {
  if (far(gl_FragCoord.xy * uPx) < -(viewMatrix * vec4(vW, 1.0)).z) discard;
  vec2 p = vec2(vW.x, -vW.z); vec3 E = cameraPosition - vW; float dist = length(E), side = abs(vCut.x), age = vCut.z, power = smoothstep(0.6, 4.5, vCut.w), px = max(length(dFdx(p)), length(dFdy(p)));
  // Lace of bubbles, melted into its mean far off.
  float web = mix(texture2D(tWaves, p / 1.9 + 0.12 * vec2(nn(p * 1.3), nn(p * 1.3 + 7.0))).a * 0.5 + texture2D(tWaves, p.yx / 0.7).a * 0.3 + 0.3 * nn(p * 7.0), 0.55, smoothstep(0.05, 0.4, px));
  float core = uHalf * (1.0 - 0.5 * uCalm);
  float churn = (1.0 - smoothstep(core * 0.45, core * 1.05 + 0.12 * age * (1.0 - 0.6 * uCalm), side + 0.35 * core * (nn(p * 1.1) - 0.5))) * exp(-age * 0.42) * mix(0.6, 0.95, smoothstep(1.0, 6.0, uHalf));
  float line = (0.16 * uHalf + 0.05 * age) * (1.0 + 1.2 * uCalm), arm = exp(-pow((vCut.y - side - 1.6 * line) / line, 2.0)) * exp(-age * 0.3) * smoothstep(0.2, 0.55, nn(p * 0.8 + 3.0) + 0.45 * exp(-age));
  // It builds up from the stern on.
  float cover = clamp(power * (churn * (1.0 - 0.4 * uCalm) + 0.8 * arm * (1.0 - uCalm)) * smoothstep(-0.05, 0.5, age), 0.0, 1.0), foam = smoothstep(1.0 - cover, 1.3 - cover, web);
  vec3 light = uSunLight * max(uSun.y, 0.0) * 0.3 + skyAt(vec3(0.0, 1.0, 0.0)) * 1.1, col = vec3(0.86, 0.9, 0.92) * light * (0.75 + 0.35 * web);
  // Under the bubbles the water is paler and greener.
  // A calm boat's arms are smooth swells: a paler slope of water without foam.
  float milk = power * smoothstep(0.0, 0.5, age) * (0.3 * churn * (1.0 - 0.6 * uCalm) + 0.22 * uCalm * arm); float a = foam * 0.8 + milk * (1.0 - foam); if (a < 0.004) discard;
  gl_FragColor = vec4(haze(mix(vec3(0.3, 0.55, 0.56) * light, col, foam), cameraPosition, -E / dist, dist), a);
}`})); m.frustumCulled = false; m.renderOrder = 1; m.visible = false; m.name = 'wake'; return m;
}
// Wakes are drawn over the `scene` of the water, after the sea whose lace they share.
export function buildWakes(scene, tWaves) { uniforms = {...behind, uLut, uSun, uSunLight, uTime: clock, tWaves}; home = scene; for (const w of wakes) if (!w.mesh) home.add(w.mesh = made(w)); }
