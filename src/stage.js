// How things built after the start button come into the picture: shaders made ready beside the frames, then one thing a frame, softly.
import * as THREE from 'three';
import {arrive, fading} from './fade.js';

const SECONDS = 1, coming = [], fresh = [], twins = new Map(); let busy = false;
// The same material, able to fade: worn only while its mesh arrives, so that all the rest is drawn without the test.
function twin(m) {
  if (twins.has(m)) return twins.get(m); const keep = m.userData; m.userData = {}; const t = m.clone(); m.userData = keep; t.userData = {...keep, fades: false, twin: true};
  t.onBeforeCompile = m.onBeforeCompile; t.onBeforeRender = m.onBeforeRender; const key = m.customProgramCacheKey(); t.customProgramCacheKey = () => key; fading(t); twins.set(m, t); return t;
}
const meshes = o => { const out = []; o.traverse(m => { if (m.isMesh) out.push(m); }); return out; };
// A thing made ready joins its scene at once or, when `late`, through `admit`.
export const enter = (o, scene, late) => { if (late) coming.push([o, scene]); else scene.add(o); };
/* Runs `build(scene)`, a generator, on a scene aside; what it made joins the true one at its end, at once or, when `late`, through `admit`. */
export function* staged(scene, build, late) {
  const aside = new THREE.Group(); yield* build(aside);
  for (const o of [...aside.children]) enter(o, scene, late);
}
// Per frame: lets in the next thing whose shaders are ready; gives their own material back to those that have come.
export function admit(renderer, camera, now) {
  while (fresh.length && now > fresh[0].until) for (const [m, own] of fresh.shift().list) m.material = own;
  if (busy || !coming.length) return; const [o, scene] = coming.shift(), list = meshes(o).filter(m => !Array.isArray(m.material) && !m.material.userData.fades).map(m => [m, m.material]); busy = true;
  // Both shaders are made ready: that of its arrival, and its own, worn from then on.
  const worn = list.length ? renderer.compileAsync(o, camera, scene) : null; for (const [m, own] of list) m.material = twin(own);
  const enter = () => { busy = false; for (const [m] of list) arrive(m, SECONDS); fresh.push({until: now + SECONDS + 1, list}); scene.add(o); };
  Promise.all([worn, renderer.compileAsync(o, camera, scene)]).then(enter, e => { console.warn(e); enter(); });
}
// Everything still on its way joins its scene at once.
export function admitAll() { for (const [o, scene] of coming.splice(0)) scene.add(o); }
