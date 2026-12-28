// What only the card reads is not held by the page as well: an iPhone kills a page whose own memory grows too large.
import * as THREE from 'three';

export const PHONE = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false, LEAST = 16384, empty = new Map();
const nothing = T => empty.get(T) ?? empty.set(T, new T(0)).get(T);
// Whether an attribute has given its array up.
export const given = a => !!a && a.count > 0 && a.array.length === 0;
/* Gives up the array of an attribute the card has just received. Those rewritten later say so by their usage, those measured again by `held`, small ones are parts others may copy. What differs from copy to copy stays, unless `laid` once for all. */
export function give(a) {
  if (given(a)) return console.warn('a geometry given up is drawn again'); if (a.held || a.isInstancedBufferAttribute && !a.laid || a.usage !== THREE.StaticDrawUsage || a.array.byteLength < LEAST) return;
  if (a.place) a.bounds ??= measure(a); a.array = nothing(a.array.constructor);
}
// Box and sphere round the points of an attribute.
function measure(a) { const g = new THREE.BufferGeometry(); g.attributes.position = a; box.call(g); sphere.call(g); return {boundingBox: g.boundingBox, boundingSphere: g.boundingSphere}; }
const P = THREE.BufferGeometry.prototype, {computeBoundingBox: box, computeBoundingSphere: sphere, setAttribute} = P;
if (PHONE) {
  THREE.BufferAttribute.prototype.onUploadCallback = function () { give(this); };
  // Points given up keep their bounds, for every geometry that shares them.
  P.setAttribute = function (name, a) { if (name === 'position') a.place = true; return setAttribute.call(this, name, a); };
  for (const [name, real, key] of [['computeBoundingBox', box, 'boundingBox'], ['computeBoundingSphere', sphere, 'boundingSphere']]) P[name] = function () { const a = this.attributes.position; if (given(a) && a.bounds) this[key] = a.bounds[key].clone(); else real.call(this); };
}
// A photograph for a texture, decoded once: on a phone it goes when the card has it.
export function show(t, image) { t.image = image; t.userData.there = true; if (PHONE) t.onUpdate = () => { t.source.data?.close?.(); t.source.data = null; }; t.needsUpdate = true; }
// A picture made of numbers, given up by a phone once on the card.
export const once = t => { if (PHONE) t.onUpdate = () => { t.image.data = null; }; return t; };
// The renderer's count of what it holds; `counted` tells it.
let memory = null;
export const counted = held => { memory = held; };
/* A new index for a geometry already drawn. three.js frees the buffer of an index with its geometry only: the old one goes by a disposal that finds no other attribute.
   After that three.js no longer listens to the geometry until it is drawn again: disposed of before, it takes its listeners back, or its buffers would stay on the card. */
export function reindex(g, index) {
  const kept = g.attributes, heard = []; g.attributes = {}; g.removeEventListener = (type, f) => { heard.push(f); P.removeEventListener.call(g, type, f); };
  P.dispose.call(g); delete g.removeEventListener; g.attributes = kept; g.setIndex(index);
  if (heard.length) g.dispose = () => { if (memory && !g.hasEventListener('dispose', heard[0])) { memory.geometries++; for (const f of heard) g.addEventListener('dispose', f); } P.dispose.call(g); };
}
