// Boxes by the thousand: three.js's own, copied from one instead of worked out side by side.
import * as THREE from 'three';

const ONE = new THREE.BoxGeometry(2, 2, 2), SIGN = ONE.attributes.position.array;
export function brick(w, h, d) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(72); w /= 2; h /= 2; d /= 2; for (let k = 0; k < 72; k += 3) { p[k] = SIGN[k] * w; p[k + 1] = SIGN[k + 1] * h; p[k + 2] = SIGN[k + 2] * d; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(ONE.attributes.normal.array.slice(), 3)); g.setAttribute('uv', new THREE.BufferAttribute(ONE.attributes.uv.array.slice(), 2)); g.setIndex(new THREE.BufferAttribute(ONE.index.array.slice(), 1)); return g;
}
