// Houses, chapels, the monastery, the windmills, Kalikatsou, piers and boats.
import * as THREE from 'three';
import {world, V, ground, shore, addSolid, hash, inPoly, ramp, WATER, roadTexture} from './world.js';
import {light} from './sky.js';

const STOREY = 3.1, M = 32;
// One storey of whitewash, 32 m wide, and the same with only its lit panes for the night.
function facade() {
  const make = () => { const c = document.createElement('canvas'); c.width = 2048; c.height = 256; return [c, c.getContext('2d')]; };
  const [c, g] = make(), [e, n] = make(), K = 64;
  g.fillStyle = '#f6f2e9'; g.fillRect(0, 0, 2048, 256); n.fillStyle = '#000'; n.fillRect(0, 0, 2048, 256);
  for (let k = 0; k < 500; k++) { g.fillStyle = `rgba(150,140,120,${.012 + .03 * hash(k, 1)})`; g.fillRect(hash(k, 2) * 2048, hash(k, 3) * 200, 2 + 9 * hash(k, 4), 30 + 120 * hash(k, 5)); }
  // The foot of the wall, splashed by the rain.
  const f = g.createLinearGradient(0, 200, 0, 256); f.addColorStop(0, 'rgba(150,125,90,0)'); f.addColorStop(1, 'rgba(150,125,90,.1)'); g.fillStyle = f; g.fillRect(0, 200, 2048, 56);
  const hole = (x, w, sill, h, frame, shutter, lit) => {
    const X = x * K, W = w * K, H = h / STOREY * 256, Y = 256 - (sill + h) / STOREY * 256;
    g.fillStyle = '#e4ddcd'; g.fillRect(X - 9, Y - 9, W + 18, H + (sill ? 18 : 9));
    if (shutter) { g.fillStyle = frame; g.fillRect(X - W * .52, Y, W * 2.04, H); g.fillStyle = 'rgba(0,0,0,.16)'; for (let y = Y + 4; y < Y + H - 3; y += 6) { g.fillRect(X - W * .48, y, W * .42, 2); g.fillRect(X + W * 1.06, y, W * .42, 2); } }
    if (!sill) { g.fillStyle = frame; g.fillRect(X, Y, W, H); g.fillStyle = 'rgba(0,0,0,.2)'; for (let q = 1; q < 5; q++) g.fillRect(X + W * q / 5, Y, 2, H); g.fillRect(X, Y + H * .55, W, 3); return; }
    g.fillStyle = frame; g.fillRect(X - 3, Y - 3, W + 6, H + 6); g.fillStyle = '#2a353d'; g.fillRect(X, Y, W, H);
    const s = g.createLinearGradient(X, Y, X + W, Y + H); s.addColorStop(0, 'rgba(170,205,225,.5)'); s.addColorStop(.6, 'rgba(170,205,225,0)'); g.fillStyle = s; g.fillRect(X, Y, W, H);
    if (lit) { n.fillStyle = '#ffb85e'; n.fillRect(X, Y, W, H); }
    for (const q of [g, n]) { q.fillStyle = q === g ? frame : '#000'; q.fillRect(X + W / 2 - 2, Y, 4, H); q.fillRect(X, Y + H / 2 - 2, W, 4); }
  };
  const blue = '#4d7f9f', wood = '#7a6248', grey = '#8a8d86', green = '#5f7a63';
  hole(1.2, .8, .95, 1.15, blue, true, 1); hole(5.1, 1, 0, 2.15, blue); hole(7, .75, .95, 1.15, blue, false, 1); hole(12.8, .8, .95, 1.15, grey, true, 0); hole(15.6, .8, .95, 1.15, grey, true, 1);
  hole(19.4, 1.1, 0, 2.2, wood); hole(21.6, .8, .95, 1.15, wood, true, 1); hole(25.3, .5, 1.3, .6, green, false, 0); hole(27.5, 1, 0, 2.15, green); hole(29.7, .8, .95, 1.15, green, true, 1);
  return [c, e].map(q => { const t = new THREE.CanvasTexture(q); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; });
}
const [day, night] = facade();
export const wallMat = new THREE.MeshLambertMaterial({map: day, emissiveMap: night, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true});
const plaster = new THREE.MeshLambertMaterial({color: 0xf4f0e6, side: THREE.DoubleSide}), roofMat = new THREE.MeshLambertMaterial({color: 0xddd5c4}), stone = new THREE.MeshLambertMaterial({color: 0x6f665b}), dark = new THREE.MeshLambertMaterial({color: 0x2a2a28}), wood = new THREE.MeshLambertMaterial({color: 0x6b5440}), blue = new THREE.MeshLambertMaterial({color: 0x3f7ea6});
export const nightWindows = () => { wallMat.emissiveIntensity = 1.5 * ramp(.25, .8, light.night); for (const m of lamps) m.emissiveIntensity = wallMat.emissiveIntensity; };

const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
const shade = g => g.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });

// Chapel dress over its nave: a small dome, a cross and a bell under its arch on the west front.
function chapelTop(b, roof) {
  const g = new THREE.Group(), [dx, dy] = b.pts.reduce((best, p, i) => { const q = b.pts[(i + 1) % b.pts.length], v = [q[0] - p[0], q[1] - p[1]]; return Math.hypot(...v) > Math.hypot(...best) ? v : best; }, [0, 0]);
  const a = Math.atan2(dy, dx), L = Math.hypot(dx, dy), area = Math.abs(b.pts.reduce((s, p, i) => { const q = b.pts[(i + 1) % b.pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2, W = Math.min(L, area / L), r = Math.min(3, .36 * W), side = Math.cos(a) > 0 ? -1 : 1;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * .5, 20), plaster); drum.position.y = r * .25;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 1.04, 22, 12, 0, 7, 0, Math.PI / 2), hash(b.x, b.y) < .3 ? blue : plaster); dome.position.y = r * .5;
  const top = r * 1.54; g.add(drum, dome, box(.07, .7, .07, dark, 0, top + .3, 0), box(.38, .07, .07, dark, 0, top + .42, 0));
  const X = side * (L / 2 - .3); g.add(box(.35, 1.5, .28, plaster, X, .75, -.6), box(.35, 1.5, .28, plaster, X, .75, .6), box(.4, .3, 1.7, plaster, X, 1.6, 0));
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(.1, .24, .36, 12), new THREE.MeshLambertMaterial({color: 0x8a6a2c})); bell.position.set(X, 1.12, 0); g.add(bell);
  g.position.copy(V(b.x, b.y, roof)); g.rotation.y = a; shade(g); return g;
}

// Merged houses of a chunk.
export function buildHouses(c) {
  const wall = {p: [], n: [], uv: [], c: [], i: []}, top = {p: [], n: [], i: []}, group = new THREE.Group();
  const quad = (B, pts, n, uvs, tint) => {
    const at = B.p.length / 3;
    pts.forEach(([x, y, z], k) => { B.p.push(x, z, -y); B.n.push(n[0], n[2], -n[1]); if (uvs) { B.uv.push(...uvs[k]); B.c.push(...tint); } });
    B.i.push(at, at + 1, at + 2, at, at + 2, at + 3);
  };
  world.houses.forEach((b, s) => {
    if (Math.floor(b.x / world.chunk) !== c.cx || Math.floor(b.y / world.chunk) !== c.cy || b.skip) return;
    const {low, roof} = b, PAR = b.church ? .12 : .4;
    const v = .9 + .1 * hash(s, 3), tint = b.church ? [1, 1, 1] : hash(s, 4) < .1 ? [v, v * .93, v * .8] : [v, v, v * .985];
    b.pts.forEach((p, k) => {
      const q = b.pts[(k + 1) % b.pts.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < .2) return;
      const n = [(q[1] - p[1]) / L, -(q[0] - p[0]) / L, 0], P0 = [.29, .295];
      const plain = (z0, z1) => quad(wall, [[...p, z0], [...q, z0], [...q, z1], [...p, z1]], n, [[P0[0], .3], [P0[1], .3], [P0[1], .9], [P0[0], .9]], tint);
      // The ground floor starts where this wall leaves the slope; openings change from one storey to the next.
      const foot = Math.max(low, Math.min(ground(...p), ground(...q)));
      if (b.church || L < 2.2) plain(low - 1.5, roof);
      else {
        const lv = Math.max(1, Math.round((roof - foot) / STOREY - .2)), f = (roof - foot) / lv; plain(low - 1.5, foot);
        for (let e = 0; e < lv; e++) { const z0 = foot + e * f, z1 = z0 + f, u = Math.floor(hash(s, k, 5 + e) * 32) / 32; if (hash(s, k, 40 + e) < (L < 5 ? .55 : .25)) plain(z0, z1); else quad(wall, [[...p, z0], [...q, z0], [...q, z1], [...p, z1]], n, [[u, 0], [u + L / M, 0], [u + L / M, 1], [u, 1]], tint); }
      }
      quad(wall, [[...p, roof], [...q, roof], [...q, roof + PAR], [...p, roof + PAR]], n, [[.29, .8], [.295, .8], [.295, .9], [.29, .9]], tint);
      const a = [p[0] - n[0] * .22, p[1] - n[1] * .22], d = [q[0] - n[0] * .22, q[1] - n[1] * .22];
      quad(wall, [[...p, roof + PAR], [...q, roof + PAR], [...d, roof + PAR], [...a, roof + PAR]], [0, 0, 1], [[.29, .8], [.295, .8], [.295, .9], [.29, .9]], tint);
      quad(wall, [[...d, roof], [...a, roof], [...a, roof + PAR], [...d, roof + PAR]], [-n[0], -n[1], 0], [[.29, .8], [.295, .8], [.295, .9], [.29, .9]], tint);
    });
    const at = top.p.length / 3; b.pts.forEach(([x, y]) => { top.p.push(x, roof + .01, -y); top.n.push(0, 1, 0); });
    THREE.ShapeUtils.triangulateShape(b.pts.map(p => new THREE.Vector2(...p)), []).forEach(t => top.i.push(...t.map(k => at + k)));
    if (b.church) {
      group.add(chapelTop(b, roof));
      // The door, on the front away from the slope.
      const k = b.pts.reduce((m, p, i) => { const q = b.pts[(i + 1) % b.pts.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]); return len > 1.6 && (q[1] - p[1]) / len < m[1] ? [i, (q[1] - p[1]) / len] : m; }, [0, 2])[0], p = b.pts[k], q = b.pts[(k + 1) % b.pts.length], x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2, door = box(1, 2.1, .12, blue, 0, 0, 0);
      door.position.copy(V(x, y, ground(x, y) + 1)); door.rotation.y = Math.atan2(q[1] - p[1], q[0] - p[0]); group.add(door);
    }
  });
  if (!wall.i.length) return group;
  const mesh = (B, mat) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
    if (B.uv) { g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3)); } g.setIndex(B.i);
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; group.add(m);
  };
  mesh(wall, wallMat); mesh(top, roofMat); return group;
}

// Levels and solids of every building; the monastery and the mills stand on their own models.
export function settleHouses() {
  for (const b of world.houses) {
    const area = b.pts.reduce((s, p, i) => { const q = b.pts[(i + 1) % b.pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
    if (area < 0) b.pts.reverse();
    const zs = b.pts.map(([x, y]) => ground(x, y)); b.low = Math.min(...zs); b.roof = Math.max(b.low + b.h, Math.max(...zs) + 2.3);
    b.skip = Math.hypot(b.x - ABBEY[0], b.y - ABBEY[1]) < 40 || MILLS.some(([x, y]) => Math.hypot(b.x - x, b.y - y) < 8);
    if (!b.skip) addSolid(b.pts, b.roof);
  }
}
export const ABBEY = [-1350, -1607];
export const MILLS = [[-1187, -1377], [-1197, -1405], [-1207, -1433]];

// Monastery of Saint John: a fortress of grey stone with battlements, white chapels, domes and a belfry inside.
function abbey(scene) {
  const g = new THREE.Group(), H = 15, poly = [[-34, -6], [-27, -22], [-6, -27], [18, -25], [32, -13], [34, 7], [22, 23], [-4, 27], [-25, 20]], base = Math.min(...poly.map(([x, y]) => ground(ABBEY[0] + x, ABBEY[1] + y)));
  const wall = new THREE.Shape(poly.map(p => new THREE.Vector2(...p))); wall.holes.push(new THREE.Path(poly.map(([x, y]) => new THREE.Vector2(x * .82, y * .78)).reverse()));
  const up = (s, h, mat) => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, {depth: h, bevelEnabled: false}).rotateX(-Math.PI / 2), mat); g.add(m); };
  up(wall, H, stone); up(new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x * .84, y * .8))), H - 6, stone);
  for (const [x, y, w, d, h] of [[-13, 4, 15, 11, H + 3], [7, -9, 13, 9, H + 2], [13, 11, 9, 8, H + 1], [-18, -11, 8, 7, H + 2]]) g.add(box(w, h, d, plaster, x, h / 2, -y));
  for (const [x, y, r, h] of [[-13, 4, 4.2, H + 3], [7, -9, 3, H + 2], [-4, 9, 2.5, H]]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(r * .9, r * .9, 2.2, 18), plaster), o = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 10, 0, 7, 0, Math.PI / 2), plaster); d.position.set(x, h + 1.1, -y); o.position.set(x, h + 2.2, -y); g.add(d, o); }
  g.add(box(6, 1.2, 1.2, plaster, 0, H + 6.5, 24)); for (const x of [-2.6, -.9, .9, 2.6]) g.add(box(.6, 5, 1.2, plaster, x, H + 3.8, 24));
  poly.forEach(([x, y], i) => { if (i % 2 === 0) g.add(box(7, H + 3, 7, stone, x, (H + 3) / 2, -y)); });
  const crenel = [];
  poly.forEach(([ax, ay], i) => { const [bx, by] = poly[(i + 1) % poly.length], L = Math.hypot(bx - ax, by - ay); for (let s = 1.2; s < L; s += 2.6) crenel.push([ax + (bx - ax) * s / L, ay + (by - ay) * s / L, Math.atan2(by - ay, bx - ax)]); });
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 1.3, 1.1), stone, crenel.length), o = new THREE.Object3D(); crenel.forEach(([x, y, a], i) => { o.position.set(x, H + .65, -y); o.rotation.y = a; o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); g.add(im);
  g.add(box(3, 4, 1, dark, 2, 3 + .5, -27.6)); shade(g); g.position.copy(V(...ABBEY, base - .5)); scene.add(g); addSolid(poly.map(([x, y]) => [ABBEY[0] + x, ABBEY[1] + y]), base + H);
}
const sails = [];
function mills(scene) {
  for (const [x, y] of MILLS) {
    const g = new THREE.Group(), t = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 3.6, 11.5, 26), plaster), cap = new THREE.Mesh(new THREE.ConeGeometry(3.3, 2.4, 26), wood), hub = new THREE.Group();
    t.position.y = 1.7; cap.position.y = 8.6; hub.position.set(0, 7.6, 3.7); g.add(t, cap, hub, box(1, 2, .3, wood, 0, 1.1, 3.35));
    for (let s = 0; s < 10; s++) { const a = s * Math.PI / 5, spar = box(.09, 4.6, .09, wood, Math.sin(a) * 2.3, Math.cos(a) * 2.3, 0); spar.rotation.z = -a; hub.add(spar); const w = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([.1 * Math.sin(a), .8 * Math.cos(a), .05, Math.sin(a) * 4.4, Math.cos(a) * 4.4, .05, Math.sin(a + .45) * 3.4, Math.cos(a + .45) * 3.4, .3], 3)), plaster); w.geometry.computeVertexNormals(); hub.add(w); }
    shade(g); g.position.copy(V(x, y, ground(x, y) - .3)); g.rotation.y = 2.6; scene.add(g); sails.push(hub);
    addSolid(Array.from({length: 12}, (_, k) => [x + 3.4 * Math.cos(k * Math.PI / 6), y + 3.4 * Math.sin(k * Math.PI / 6)]), ground(x, y) + 7);
  }
}
export const turnMills = dt => sails.forEach(h => { h.rotation.z += dt * .5; });

// Kalikatsou: an ochre cone of rubble under an overhanging block.
function kalikatsou(scene) {
  const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = ramp(0, 1, x - i), g = ramp(0, 1, y - j), h = ramp(0, 1, z - k), mix = (a, b, t) => a + (b - a) * t, face = l => mix(mix(hash(i, j, l), hash(i + 1, j, l), f), mix(hash(i, j + 1, l), hash(i + 1, j + 1, l), f), g); return mix(face(k), face(k + 1), h); };
  const profile = [[-2, 28], [0, 26], [3, 22], [6, 18], [8.5, 14.5], [10.5, 11.6], [12.5, 13], [15, 13.8], [17.5, 12.4], [19.3, 9], [20.2, 4.5], [20.5, 0]], N = 130, R = 84, pos = [], col = [], idx = [], c = new THREE.Color(), pale = new THREE.Color(0xc4ab86), ochre = new THREE.Color(0xa07f57), deep = new THREE.Color(0x54473a);
  const at = z => { let k = 1; while (k < profile.length - 1 && profile[k][0] < z) k++; const [za, ra] = profile[k - 1], [zb, rb] = profile[k]; return ra + (rb - ra) * (z - za) / (zb - za); };
  for (let j = 0; j <= R; j++) for (let i = 0; i <= N; i++) {
    const a = (i % N) / N * 2 * Math.PI, z = -2 + 22.5 * j / R, b = at(z), X = b * Math.cos(a), Y = b * Math.sin(a), q = noise(X / 9, Y / 9, z / 6) * .46 + noise(X / 4 + 7, Y / 4, z / 3) * .28 + noise(X / 1.6, Y / 1.6 + 3, z / 1.2) * .17 + noise(X / .7, Y / .7, z / .6) * .09, r = b * (.72 + .56 * q), lean = z > 9 ? (z - 9) * .22 : 0;
    pos.push(1.15 * r * Math.cos(a) - lean, z + 2.2 * (q - .5) * (j < R ? 1 : 0), -.9 * r * Math.sin(a) + lean * .6);
    c.copy(ochre).lerp(pale, noise(X / 2 + 9, Y / 2, z / 2)).lerp(deep, Math.max(z > 9 && z < 12 ? .5 : 0, ramp(.42, .26, q) * .7, z < .8 ? .6 : 0)); col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, d = a + N + 1; idx.push(a, a + 1, d, a + 1, d + 1, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide})), [x, y] = [-3, -2889]; m.position.copy(V(x, y, 1)); m.rotation.y = .35; shade(m); scene.add(m);
  addSolid(Array.from({length: 16}, (_, k) => [x + 24 * Math.cos(k * Math.PI / 8), y + 19 * Math.sin(k * Math.PI / 8)]), 12);
}

// Hull of a double-ended boat, bow towards +x.
function hull(L, B, D) {
  const pos = [], idx = [], N = 22, R = 7;
  for (const s of [1, -1]) { const at = pos.length / 3; for (let i = 0; i <= N; i++) for (let r = 0; r <= R; r++) { const u = i / N, w = B / 2 * Math.pow(Math.sin(Math.PI * (.03 + .94 * u)), .6), v = r / R; pos.push((u - .5) * L, -.45 * D + v * D * 1.35 + .35 * D * Math.pow(2 * Math.abs(u - .5), 3) * v, s * w * Math.pow(v, .5)); } for (let i = 0; i < N; i++) for (let r = 0; r < R; r++) { const a = at + i * (R + 1) + r, b = a + R + 1; s > 0 ? idx.push(a, b, a + 1, b, b + 1, a + 1) : idx.push(a, a + 1, b, b, a + 1, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const boats = [];
function harbour(scene) {
  const slab = roadTexture('quay'); slab.repeat.set(.25, .25); const quay = new THREE.MeshLambertMaterial({map: slab});
  for (const p of world.piers) {
    const g = new THREE.Group();
    const pts = []; for (let k = 0; k < p.length; k += 2) pts.push([p[k], p[k + 1]]);
    const closed = pts.length > 3 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < .5;
    const deck = poly => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(poly.map(q => new THREE.Vector2(...q))), {depth: 3, bevelEnabled: false}).rotateX(-Math.PI / 2), quay); m.position.y = DECK - 3; g.add(m); decks.push(poly); };
    if (closed) deck(pts.slice(0, -1)); else for (let k = 1; k < pts.length; k++) { const [a, b] = [pts[k - 1], pts[k]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l * 1.4, (b[0] - a[0]) / l * 1.4]; deck([[a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]]); }
    shade(g); scene.add(g);
  }
  // Caiques at anchor in the bays, where the water is 30 to 90 m from the shore.
  const tints = [0xf4f1ea, 0x2f76a8, 0xf4f1ea, 0x3f9a9a, 0xf4f1ea, 0xa83d32], small = hull(5.6, 2, .8), big = hull(10, 3.3, 1.3); let n = 0;
  for (const [bx, by, count, rad] of [[-1560, 90, 26, 330], [-130, -2330, 16, 230], [-640, 900, 14, 190], [-620, 2100, 8, 150], [-1390, -4960, 3, 130], [-610, 3000, 8, 260], [-60, -3130, 4, 130]]) for (let k = 0, got = 0; k < 300 && got < count; k++) {
    const x = bx + (hash(k, bx) - .5) * 2 * rad, y = by + (hash(k, by, 2) - .5) * 2 * rad, d = -shore(x, y); if (d < 22 || d > 95 || Math.hypot(x - FERRY[0], y - FERRY[1]) < 75 || boats.some(b => Math.hypot(b.x - x, b.y - y) < 16)) continue; got++;
    const L = hash(k, 3) < .4, g = new THREE.Group(), body = new THREE.Mesh(L ? big : small, new THREE.MeshLambertMaterial({color: tints[n++ % tints.length], side: THREE.DoubleSide})); g.add(body, box(L ? 7 : 3.6, .05, L ? 2.2 : 1.3, wood, 0, L ? .55 : .3, 0));
    if (L) g.add(box(1.9, 1.7, 1.7, plaster, -1.9, 1.4, 0), box(1.95, .4, 1.75, dark, -1.9, 1.75, 0), box(.12, 5.5, .12, wood, 1.4, 3, 0)); else g.add(box(.35, .7, .3, dark, -2.5, .8, 0));
    shade(g); g.position.copy(V(x, y, WATER)); g.rotation.y = 1.2 + (hash(k, 6) - .5) * .7; scene.add(g); boats.push({x, y, g, s: hash(k, 7) * 6}); const a = g.rotation.y, l = L ? 5 : 2.8, w = L ? 1.6 : 1;
    addSolid([[-l, -w], [l, -w], [l, w], [-l, w]].map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]), 1);
  }
}
export const rockBoats = t => boats.forEach(({g, s}) => { g.position.y = WATER + .06 * Math.sin(t * 1.1 + s); g.rotation.z = .035 * Math.sin(t * .9 + s * 2); g.rotation.x = .05 * Math.sin(t * 1.3 + s); });
const decks = [], DECK = 1.3;
// Deck of a pier under a point, or null.
export const pierTop = (x, y) => decks.some(d => inPoly(x, y, d)) ? DECK : null;
// The ferry of the Piraeus line, at the quay of Skala.
function ferry(scene) {
  const g = new THREE.Group(), L = 92, B = 15, navy = new THREE.MeshLambertMaterial({color: 0x1d3f66}), red = new THREE.MeshLambertMaterial({color: 0xb5352c}), glass = new THREE.MeshLambertMaterial({color: 0x1f2d38, emissive: 0xffc06a, emissiveIntensity: 0});
  const plan = new THREE.Shape([[-L / 2, -B / 2], [L * .28, -B / 2], [L * .42, -B * .3], [L / 2, 0], [L * .42, B * .3], [L * .28, B / 2], [-L / 2, B / 2]].map(p => new THREE.Vector2(...p)));
  const deck = (h, z, k, x, mat) => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(plan, {depth: h, bevelEnabled: false}).rotateX(-Math.PI / 2), mat); m.scale.set(k, 1, k > .9 ? 1 : .9); m.position.set(x, z, 0); g.add(m); };
  deck(6.5, -1.5, 1, 0, navy); deck(3, 5, .97, -1, plaster); deck(3, 8, .8, -7, plaster); deck(2.8, 11, .55, -4, plaster);
  for (const [z, l, x, b] of [[6.5, 66, -9, 15.1], [9.6, 54, -14, 13.6], [12.4, 36, -10, 13.6]]) g.add(box(l, .9, b, glass, x, z, 0));
  g.add(box(6, 6, 4, red, -24, 14, 0), box(6.1, 1.2, 4.1, navy, -24, 16.4, 0), box(.3, 8, .3, plaster, 12, 17, 0), box(.4, 5, 9, dark, -L / 2 + .1, 3, 0));
  shade(g); g.position.copy(V(...FERRY, WATER)); g.rotation.y = FERRY_YAW; scene.add(g); g.name = 'ferry'; lamps.push(glass);
  const c = Math.cos(FERRY_YAW), s = Math.sin(FERRY_YAW); addSolid([[-L / 2, -B / 2], [L * .3, -B / 2], [L / 2, 0], [L * .3, B / 2], [-L / 2, B / 2]].map(([u, v]) => [FERRY[0] + u * c - v * s, FERRY[1] + u * s + v * c]), 14);
}
const lamps = [], FERRY = [-1617, 31], FERRY_YAW = 2.54;
export function buildMonuments(scene) { ferry(scene); abbey(scene); mills(scene); kalikatsou(scene); harbour(scene); }
