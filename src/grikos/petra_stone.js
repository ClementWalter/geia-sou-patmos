// The weathered stone of Petra: ochre and orange, veined with cream, cracked, holed, dark red at the foot; the low rocks of its shore.
import * as THREE from 'three';
import {V, ground, hash, addSolid} from '../world.js';
import {matter} from '../materials.js';

// Noise in space, and the height (m) of the grain of the stone: ledges, cracks and pits. `px`: metres to a pixel, what is finer is left out.
const GRAIN = `
float pHash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.37, 0.73)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float pNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(pHash(i), pHash(i + vec3(1, 0, 0)), f.x), mix(pHash(i + vec3(0, 1, 0)), pHash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(pHash(i + vec3(0, 0, 1)), pHash(i + vec3(1, 0, 1)), f.x), mix(pHash(i + vec3(0, 1, 1)), pHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
// Distance to the nearest edge between the cells of scattered points, in cells.
float pBreak(vec3 p) { vec3 i = floor(p - 0.5); float a = 9.0, b = 9.0;
  for (int k = 0; k < 8; k++) { vec3 c = i + vec3(float(k & 1), float((k >> 1) & 1), float(k >> 2)), q = c + 0.2 + 0.6 * vec3(pHash(c), pHash(c + 19.0), pHash(c + 43.0)); float d = distance(p, q); if (d < a) { b = a; a = d; } else b = min(b, d); }
  return b - a; }
struct Grain { float h; float crack; float hole; float vein; float patchy; float fleck; };
Grain grainAt(vec3 p, float px) {
  vec3 w = p + 0.55 * vec3(pNoise(p * 0.9), pNoise(p * 0.9 + 7.0), pNoise(p * 0.9 + 13.0));
  vec3 bed = vec3(w.x, w.y * 2.6 + 0.35 * w.x, w.z);
  float fine = 1.0 - smoothstep(0.015, 0.09, px), mid = 1.0 - smoothstep(0.08, 0.45, px);
  // Breaks between blocks: straight edges of cells, open in places only.
  float crack = (1.0 - smoothstep(0.012, 0.06, pBreak(vec3(w.x, w.y * 1.6 + 0.3 * w.x, w.z) * 0.9))) * smoothstep(0.42, 0.64, pNoise(p * 0.9 + 41.0)) * mid;
  crack = max(crack, (1.0 - smoothstep(0.01, 0.05, pBreak(w * 3.3 + 7.0))) * smoothstep(0.56, 0.72, pNoise(p * 2.0)) * fine * 0.7);
  float hole = smoothstep(0.68, 0.76, pNoise(w * 4.2 + 5.0)) * smoothstep(0.42, 0.62, pNoise(p * 0.7 + 17.0)) * mid;
  hole = max(hole, smoothstep(0.7, 0.8, pNoise(w * 13.0)) * fine * 0.7);
  float vein = max(1.0 - smoothstep(0.02, 0.07, abs(pNoise(bed * 0.62 + 11.0 + 0.25 * pNoise(p * 5.0)) - 0.5)) * smoothstep(0.35, 0.6, pNoise(p * 1.1 + 53.0)), smoothstep(0.71, 0.8, pNoise(w * 0.85 + 29.0)));
  float h = 0.09 * pNoise(w * 2.3) + mid * 0.05 * pNoise(bed * 3.0) + fine * 0.018 * pNoise(w * 11.0) - 0.07 * crack - 0.09 * hole;
  return Grain(h, crack, hole, vein, pNoise(w * 0.45 + 23.0), mix(0.5, pNoise(w * 27.0), fine));
}`;

// Lays the grain on a material of `matter` laid by place (its shader gives `vPlace`). `foot`: how far up the dark red reaches (m).
export function weathered(m, foot = 1.1, warm = .5) {
  const compile = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    compile(s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GRAIN).replace('#include <lights_physical_fragment>', `
  { float px = length(fwidth(vPlace)); Grain g = grainAt(vPlace, px);
    float tone = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
    // Ochre and orange in wide patches, cream where the veins run, dust in the holes.
    vec3 c = mix(diffuseColor.rgb, vec3(0.46, 0.17, 0.035) * (0.5 + tone), ${warm.toFixed(2)} * smoothstep(0.32, 0.6, g.patchy));
    c = mix(c, vec3(0.30, 0.10, 0.035) * (0.6 + tone), ${warm.toFixed(2)} * 0.7 * smoothstep(0.55, 0.75, pNoise(vPlace * 1.7 + 61.0)));
    c = mix(c, vec3(0.62, 0.48, 0.28) * (0.6 + 0.8 * tone), 0.65 * g.vein);
    c *= (0.78 + 0.44 * g.fleck) * (1.0 - 0.62 * g.crack) * (1.0 - 0.6 * g.hole);
    float low = 1.0 - smoothstep(0.35 * ${foot.toFixed(2)}, ${foot.toFixed(2)}, vPlace.y + 0.7 * (pNoise(vPlace * 1.3) - 0.5));
    c = mix(c, vec3(0.17, 0.052, 0.033) * (0.7 + 1.3 * g.fleck), 0.85 * low * (1.0 - 0.55 * g.vein));
    c *= mix(1.0, 0.55, 1.0 - smoothstep(0.02, 0.2, vPlace.y));
    diffuseColor.rgb = c; roughnessFactor = max(roughnessFactor, 0.93);
    vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition), r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
    normal = normalize(abs(det) * normal - sign(det) * (dFdx(g.h) * r1 + dFdy(g.h) * r2)); }
#include <lights_physical_fragment>`);
  };
  m.customProgramCacheKey = () => `${key}-petra${foot}-${warm}`;
  return m;
}

let shoreStone;
function stoneOfShore() {
  if (shoreStone) return shoreStone;
  const base = matter('boulder', {world: true, vertexColors: true, scale: 2.2}), m = base.clone(); m.onBeforeCompile = base.onBeforeCompile; m.customProgramCacheKey = base.customProgramCacheKey; m.onBeforeRender = base.onBeforeRender; m.color.setRGB(1.75, 1.2, .72);
  return shoreStone = weathered(m, 1.25, .95);
}

// A broken block of unit size: a ball cut by random faces, roughened, its faces flat.
function block(seed, detail) {
  const g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position, v = new THREE.Vector3();
  const cuts = Array.from({length: 9}, (_, k) => [new THREE.Vector3(hash(seed, k, 1) - .5, hash(seed, k, 2) - .35, hash(seed, k, 3) - .5).normalize(), .62 + .33 * hash(seed, k, 4)]);
  const rough = (x, y, z) => .13 * Math.sin(5.1 * x + 3.7 * z + seed) * Math.sin(4.3 * y - 2.9 * x + 2 * seed) + .07 * Math.sin(11 * x - 9 * y + seed) * Math.sin(10 * z + 7 * y);
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).normalize(); let r = 1.15;
    for (const [n, d] of cuts) { const c = v.dot(n); if (c > .05) r = Math.min(r, d / c); }
    v.multiplyScalar(r * (1 + rough(v.x, v.y, v.z))); P.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(3 * P.count).fill(1), 3)); return g;
}

/* The blocks of the shore as [x, y, half width, height share, turn]: the tumble at the foot of the rock, the outcrop that
   closes the north end of the beach, a few in the water. */
export const BLOCKS = [
  [-18, -2928, 1.7, .75, .4], [-12.5, -2923, 1.2, .8, 2.1], [-9, -2920, 1.9, .65, 4.2], [-4.5, -2919.5, 1.0, .7, 1.3], [0, -2917, 1.5, .8, 5.1], [5, -2918.5, .8, .6, .9],
  [-29, -2949, 1.6, .9, 2.7], [-27, -2945.5, 2.3, 1.0, .2], [-24.5, -2942, 1.7, .8, 3.5], [-24, -2938, 2.0, .7, 5.6], [-30, -2945, 1.0, .65, 1.8], [-22, -2934, 1.1, .7, 4.8],
  [-41, -2983, 2.3, 1.35, 3.1], [-43, -2979.5, 1.6, 1.0, .7], [-38.5, -2979, 1.7, .9, 2.3], [-43.5, -2986, 1.0, .9, 5.0], [-39.5, -2987, .8, .6, 1.1],
];
// The loose stones about the blocks: [x, y, half width, turn].
export function rubble() {
  return BLOCKS.flatMap(([x, y, r], k) => Array.from({length: 4}, (_, i) => { const a = 6.28 * hash(k, i, 51), q = r * (.9 + .8 * hash(k, i, 52)); return [x + q * Math.cos(a), y + q * Math.sin(a), .12 + .28 * hash(k, i, 53) ** 2, 6.28 * hash(k, i, 54)]; }));
}

export function shoreRocks() {
  const group = new THREE.Group(), mat = stoneOfShore(), forms = [0, 1, 2, 3].map(k => block(k + 1, 4)), small = [5, 6, 7].map(k => block(k, 1));
  group.name = 'petra-rocks';
  const loose = rubble(), o = new THREE.Object3D();
  forms.forEach((g, n) => {
    const list = BLOCKS.map((b, k) => [...b, k]).filter(b => b[5] % 4 === n), m = new THREE.InstancedMesh(g, mat, list.length);
    list.forEach(([x, y, r, tall, turn, k], i) => {
      const z = ground(x, y); o.position.copy(V(x, y, z + r * tall * .28)); o.rotation.set(0, turn, 0); o.scale.set(r, r * tall, r * (.75 + .25 * hash(k, 55))); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      if (r > .9) addSolid(Array.from({length: 7}, (_, i) => [x + .75 * r * Math.cos(i * .9), y + .75 * r * Math.sin(i * .9)]), z + r * tall * .9);
    });
    m.castShadow = m.receiveShadow = true; m.name = 'petra-block'; m.computeBoundingSphere(); group.add(m);
  });
  small.forEach((g, n) => {
    const list = loose.filter((_, i) => i % 3 === n), m = new THREE.InstancedMesh(g, mat, list.length);
    list.forEach(([x, y, r, turn], i) => { o.position.copy(V(x, y, ground(x, y) + .2 * r)); o.rotation.set(0, turn, 0); o.scale.set(r, .65 * r, r); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.receiveShadow = true; m.name = 'petra-rubble'; m.computeBoundingSphere(); group.add(m);
  });
  return group;
}
