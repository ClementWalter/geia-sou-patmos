// The small wing foil stand on the shingle of Petra: a board that says what it is, two boards and two wings laid out.
import * as THREE from 'three';
import {V, ground, addSolid} from '../world.js';
import {buildBoard, buildWing, DECK} from './model.js';

// Middle of the stand, the way it faces (the sea), and where the instructor stands: x east, y north; `face` as src/people.js reads it.
export const SPOT = {x: -88, y: -3040}, INSTRUCTOR = {x: -86.1, y: -3040.1, face: -2.2};

function lettering(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 200; const g = c.getContext('2d');
  g.fillStyle = '#f4efe2'; g.fillRect(0, 0, 512, 200); g.fillStyle = '#138a8a'; g.fillRect(0, 168, 512, 14); g.fillStyle = '#e8634a'; g.fillRect(0, 182, 512, 18);
  g.fillStyle = '#1d2430'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 84px "Trebuchet MS", sans-serif'; g.fillText(text, 256, 90, 480);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function dressFoil(scene) {
  const stand = new THREE.Group(); stand.name = 'foil-stand';
  // Turned so that the sign faces whoever comes along the beach from the sea side.
  const yaw = Math.PI + INSTRUCTOR.face, put = (thing, x, y, up, ry = 0, rz = 0, rx = 0) => { thing.position.copy(V(x, y, ground(x, y) + up)); thing.rotation.set(rx, ry, rz, 'YXZ'); stand.add(thing); return thing; };
  const wood = new THREE.MeshStandardMaterial({color: 0x6a533c, roughness: .9}), sign = new THREE.Group();
  for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.035, .045, 1.7, 8), wood); post.position.set(s * .62, .8, 0); post.castShadow = true; sign.add(post); }
  const panel = new THREE.Mesh(new THREE.BoxGeometry(1.2, .47, .05), wood); panel.position.y = 1.4; panel.castShadow = true;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.14, .44), new THREE.MeshStandardMaterial({map: lettering('Wing foil'), roughness: .8})); face.position.set(0, 1.4, .027); sign.add(panel, face);
  put(sign, SPOT.x, SPOT.y, 0, yaw);
  addSolid([[-.7, -.15], [.7, -.15], [.7, .15], [-.7, .15]].map(([u, v]) => [SPOT.x + u * Math.cos(yaw) - v * Math.sin(yaw), SPOT.y + u * Math.sin(yaw) + v * Math.cos(yaw)]), ground(SPOT.x, SPOT.y) + 1.6);
  // Boards lie deck down on the stones, foils up; wings rest on their leading edge and one tip.
  for (const [x, y, a] of [[-90.2, -3042.6, .5], [-91.4, -3040.4, .2]]) { const b = put(buildBoard(), x, y, DECK + .08, a, Math.PI); b.name = 'board-laid'; }
  for (const [x, y, a] of [[-84.6, -3036.2, 2.4], [-92.5, -3046.5, .9]]) { const w = put(buildWing(), x, y, .4, a); w.name = 'wing-laid'; }
  scene.add(stand); return stand;
}
