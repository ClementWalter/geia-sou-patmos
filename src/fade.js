// The common fade: a thing comes and goes by a share of its pixels, over a band of distance from the eye or, when it arrives late, over a moment; never at once.
import * as THREE from 'three';
import {eye, clock} from './world.js';

// The noise all fades share, 0 to 1 by pixel of the picture: a second share taken off with it falls within the first.
export const GRAIN = '(0.002 + 0.996 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))))';
/* Lets a material fade. Its meshes fade once `band` is called on them, the others stay whole. Give the same to the material of their shadows. */
export function fading(m) {
  if (m.userData.fades) return m; m.userData.fades = true; const compile = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    compile(s, r); s.uniforms.uFadeEye = eye; s.uniforms.uFadeNow = clock;
    // Copies fade each as a whole, by the place they stand on; a single thing by the place of each point, so that two drawings of one wall agree.
    s.vertexShader = 'attribute vec4 band; attribute vec2 born; varying float vCome, vGo; uniform vec3 uFadeEye; uniform float uFadeNow;\n' + s.vertexShader.replace(/}\s*$/, `
  #ifdef USE_INSTANCING
    float away = distance(uFadeEye, (modelMatrix * instanceMatrix[3]).xyz);
  #else
    float away = distance(uFadeEye, (modelMatrix * vec4(position, 1.0)).xyz);
  #endif
  vCome = band.y > 0.0 ? clamp((away - band.x) / (band.y - band.x), 0.0, 1.0) : 1.0; vGo = band.w > 1.0 ? clamp((band.w - away) / (band.w - band.z), 0.0, 1.0) : 1.0;
  if (born.x > 0.0) vCome = min(vCome, clamp((uFadeNow - born.x) / born.y, 0.0, 1.0));
  #ifdef USE_INSTANCING
    if (vCome <= 0.0 || vGo <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #endif
}`);
    // What comes takes the very pixels that what goes leaves free.
    s.fragmentShader = 'varying float vCome, vGo;\n' + s.fragmentShader.replace('void main() {', `void main() {
  if (vCome < 1.0 || vGo < 1.0) { float grain = ${GRAIN}; if (grain >= vGo || grain < 1.0 - vCome) discard; }`);
  };
  m.customProgramCacheKey = () => key + ' fades'; return m;
}
// One value for all copies and all corners of a mesh.
function one(mesh, name, v) {
  const old = mesh.geometry.attributes[name]; if (old) { old.array.set(v); old.needsUpdate = true; return mesh; }
  const a = new THREE.InstancedBufferAttribute(new Float32Array(v), v.length); a.meshPerAttribute = 1e6; mesh.geometry.setAttribute(name, a); return mesh;
}
/* Lets a mesh that has just been added come in over `seconds`. */
export const arrive = (mesh, seconds = 1) => one(mesh, 'born', [Math.max(1e-3, clock.value), seconds]);
/* Sets where a mesh comes in, over `come` = [from, to] metres, and goes out, over `go`. A near and a far version that share one band, `go` of one and `come` of the other, fill each other's pixels exactly. */
export const band = (mesh, come = [0, 0], go = [0, 0]) => one(mesh, 'band', [...come, ...go]);
