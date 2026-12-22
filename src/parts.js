// Shared building kit: solids, colours, outlines, lamps.
import * as THREE from 'three';
import {masonry, tiles, texture} from './textures.js';

export const lam = (color, more) => new THREE.MeshStandardMaterial({color, ...more});
export const rubble = texture(masonry([[158, 142, 118], [128, 120, 110], [176, 158, 130], [112, 106, 100], [148, 130, 106], [138, 130, 118]], '#8d8170')), clay = texture(tiles());
export const plaster = lam(0xfbfaf5, {side: THREE.DoubleSide}), stone = lam(0xffffff, {map: rubble, side: THREE.DoubleSide}), dark = lam(0x2a2a28), tile = lam(0xffffff, {map: clay, side: THREE.DoubleSide});
export const lamps = [], glow = lam(0xffe2b0, {emissive: 0xffb45c, emissiveIntensity: 0});

export const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
export const shade = g => g.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
// One mesh from coloured parts [geometry, colour, x, y, z, rotation about x, y, z].
export function bake(parts) {
  const p = [], n = [], uv = [], c = [], i = [], o = new THREE.Object3D(), k = new THREE.Color(); o.rotation.order = 'YXZ';
  for (const [geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of parts) { const g = geo.clone(), at = p.length / 3; o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.updateMatrix(); g.applyMatrix4(o.matrix); k.set(color); p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); uv.push(...(g.attributes.uv?.array ?? new Float32Array(2 * g.attributes.position.count))); for (let q = 0; q < g.attributes.position.count; q++) c.push(k.r, k.g, k.b); if (g.index) g.index.array.forEach(v => i.push(at + v)); else for (let q = 0; q < g.attributes.position.count; q++) i.push(at + q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(i); return g;
}
export const painted = lam(0xffffff, {vertexColors: true, side: THREE.DoubleSide}), B3 = (w, h, d) => new THREE.BoxGeometry(w, h, d), CY = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
export const DOME = new THREE.LatheGeometry([[1.16, 0], [1.02, .16], [.8, .4], [.5, .64], [.2, .78], [0, .82]].map(q => new THREE.Vector2(...q)), 28); { const u = DOME.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * 3, u.getY(k) * .7); }
export const lights = [];
export const signed = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2, area = P => Math.abs(signed(P));
// Part of a polygon where n.p <= c.
export const cut = (P, [a, b], c) => P.flatMap((p, i) => { const q = P[(i + 1) % P.length], u = a * p[0] + b * p[1] - c, v = a * q[0] + b * q[1] - c, x = u / (u - v); return [...(u <= 0 ? [p] : []), ...(u < 0 && v > 0 || u > 0 && v < 0 ? [[p[0] + (q[0] - p[0]) * x, p[1] + (q[1] - p[1]) * x]] : [])]; });
