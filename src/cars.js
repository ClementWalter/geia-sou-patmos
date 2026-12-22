// Vehicles of the streets and quays: small cars, taxis, pick-ups, vans, lorries, scooters. One instanced mesh per kind, painted per vehicle.
// Models face +x, wheels on the ground.
import * as THREE from 'three';
import {V, addSolid} from './world.js';
import {B3, CY} from './parts.js';
import {ball, block, cast, Crowd, loft, pipe, turned} from './solids.js';
import {scooterParts, wheelsInPlace, WHEELS} from './scooter.js';

const GLASS = 0x0d1316, TRIM = 0x17181a, WHITE = 0xffffff, HALF = Math.PI / 2;
const lerp = (a, b, t) => a + (b - a) * t, curve = pts => x => { let k = 1; while (k < pts.length - 1 && pts[k][0] < x) k++; const [a, b] = [pts[k - 1], pts[k]], t = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))); return lerp(a[1], b[1], t); };
const soft = pts => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal').getPoints(90).map(p => [p.x, p.y]); return curve(c); };
/* Pressed body from its lines. `top`: outline from tail to nose; `wide`: half width by x; `belt`: foot of the windows; `sill`: lower edge; `wheels`: [x, arch radius];
   `glass`: [[x at the belt, x at the roof], ...] pillar lines of the side windows, two per window; `screens`: x ranges of the rear and front screens on the outline; `gaps`: x of the joints across the lid. */
function shell({top, wide, belt, sill, wheels, glass, screens, tumble = .16, doors = [], gaps = []}) {
  const x0 = top[0][0], x1 = top.at(-1)[0], roof = soft(top), half = soft(wide), waist = curve(belt), stops = new Set([x0, x1]);
  // Above the belt the columns lean as the pillars do.
  const pillars = [[x0, x0], ...glass.flat(), [x1, x1]], lean = curve(pillars), upright = curve(pillars.map(([a, b]) => [b, a]));
  const bays = 36, bends = 10; for (let k = 0; k <= bays; k++) stops.add(x0 + (x1 - x0) * k / bays); for (const [x, r] of wheels) for (let k = 0; k <= bends; k++) stops.add(x - r * Math.cos(k * Math.PI / bends)); for (const g of [...glass.flat().map(p => p[0]), ...screens.flat().map(upright)]) stops.add(g); for (const [a, b] of glass) { stops.add(a[0] + .025); stops.add(b[0] - .025); } for (const [a, b] of screens) { stops.add(upright(a + .03)); stops.add(upright(b - .03)); } for (const d of [...doors, ...gaps]) { stops.add(d - .006); stops.add(d + .006); }
  const xs = [...stops].filter(x => x >= x0 && x <= x1).sort((a, b) => a - b).filter((x, i, a) => !i || x - a[i - 1] > .003 || [...doors, ...gaps].some(d => Math.abs(Math.abs(x - d) - .006) < 1e-6)), SIDE = 10, FOLD = [.26, .18, .11, .07, .035, 0], SEAL = [0, .07, .5, .92, 1], PANE = 4, LID = 5, rows = SIDE + PANE + LID, P = [], C = [];
  const low = x => { let z = sill + .1 * Math.max(0, 1 - Math.min(x - x0, x1 - x) / .35); for (const [w, r] of wheels) if (Math.abs(x - w) < r) z = Math.max(z, .3 + Math.sqrt(r * r - (x - w) ** 2)); return z; };
  xs.forEach(x => {
    const u = lean(x), z1 = Math.max(roof(u), .4), b = Math.min(waist(x), z1 - .012), z0 = Math.min(low(x), b - .02), w = half(x), above = Math.max(0, z1 - b);
    for (let r = 0; r <= rows; r++) {
      if (r <= SIDE) { const foot = Math.max(z0, b - FOLD[0]), z = r < 5 ? lerp(z0, foot, r / 5) : Math.max(z0, b - FOLD[r - 5]), h = (z - .3) / .6, fold = b - .11; P.push(x, z, w * (1 - .1 * Math.max(0, .35 - h) - .035 * Math.max(0, h - .55) ** 1.5 * 2) + (z > fold ? .014 * (1 - (z - fold) / .11) : .014 * Math.max(0, 1 - (fold - z) / .15)) + wheels.reduce((s, [c, q]) => s + .022 * Math.exp(-(((Math.hypot(x - c, z - .3) - q) / .05) ** 2)), 0)); }
      else if (r <= SIDE + PANE) { const v = SEAL[r - SIDE]; P.push(lerp(x, u, v), b + above * .9 * v, w * .97 - tumble * above / .55 * v - .02 * v * v); }
      else { const v = (r - SIDE - PANE) / LID, a = v * HALF, e = w * .97 - tumble * above / .55 - .02; P.push(u, b + above * (.9 + .1 * Math.sin(a) ** .7), e * Math.cos(a) ** .75); }
    }
  });
  const quad = (i, r) => {
    const x = (xs[i] + xs[i + 1]) / 2; if (r >= SIDE && r < SIDE + PANE) { for (const [a, b] of glass) if (x > a[0] + .025 && x < b[0] - .025 && r > SIDE && r < SIDE + PANE - 1) return 1; return x > glass[0][0][0] && x < glass.at(-1)[1][0] ? 2 : 0; }
    if (r >= SIDE + PANE) for (const [a, b] of screens) if (lean(x) > a && lean(x) < b) return lean(x) > a + .03 && lean(x) < b - .03 ? 1 : 2; if (r >= SIDE + PANE && gaps.some(d => Math.abs(x - d) < .006)) return 2; if (r < 2) return 2; return doors.some(d => Math.abs(x - d) < .006) && r > 1 && r < SIDE ? 2 : 0;
  };
  // Smooth normals over the whole body, then one mesh per matter.
  const all = [], sets = [[], [], []], n = rows + 1; for (let i = 0; i < xs.length - 1; i++) for (let r = 0; r < rows; r++) { const a = i * n + r, b = a + n, f = [a, a + 1, b, b, a + 1, b + 1]; all.push(...f); sets[quad(i, r)].push(...f); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(all); g.computeVertexNormals();
  // No crease along the spine of the car.
  const N = g.attributes.normal; for (let i = 0; i < xs.length; i++) { const k = i * n + rows; const v = new THREE.Vector3(N.getX(k), N.getY(k), 0).normalize(); N.setXYZ(k, v.x, v.y, 0); }
  const other = idx => { const m = idx.map(k => k); const h = new THREE.BufferGeometry(), p = Float32Array.from(g.attributes.position.array), q = Float32Array.from(N.array); for (let k = 2; k < p.length; k += 3) { p[k] *= -1; q[k] *= -1; } for (let k = 0; k < m.length; k += 3) [m[k], m[k + 1]] = [m[k + 1], m[k]]; h.setAttribute('position', new THREE.BufferAttribute(p, 3)); h.setAttribute('normal', new THREE.BufferAttribute(q, 3)); h.setIndex(m); return h; };
  const side = idx => { const h = new THREE.BufferGeometry(); h.setAttribute('position', g.attributes.position); h.setAttribute('normal', N); h.setIndex(idx); return h; };
  const look = [[WHITE, 'shell'], [0x3a464c, 'pane'], [TRIM, 'matte']];
  // Flat back of a cab or a van, cut to its first section.
  const back = () => { const o = new THREE.Shape(), ring = Array.from({length: n}, (_, k) => [P[3 * k + 2], P[3 * k + 1]]); [...ring, ...ring.slice(0, -1).reverse().map(([z, y]) => [-z, y])].forEach(([z, y], k) => k ? o.lineTo(z, y) : o.moveTo(z, y)); return [new THREE.ShapeGeometry(o).rotateY(-HALF).translate(x0, 0, 0), WHITE, 'shell']; };
  return {back, parts: sets.flatMap((s, k) => s.length ? [[trim(side(s)), ...look[k]], [trim(other(s)), ...look[k]]] : []), half, roof};
}
// Window with round corners in its rubber seal, facing the tail: centre x, y, z, width and height.
function light(x, y, z, w, h) {
  const pad = (w, h, r) => { const o = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; o.absarc(a, b, r, 0, HALF); o.absarc(-a, b, r, HALF, 2 * HALF); o.absarc(-a, -b, r, 2 * HALF, 3 * HALF); o.absarc(a, -b, r, 3 * HALF, 4 * HALF); return new THREE.ShapeGeometry(o, 5).rotateY(-HALF); };
  return [[pad(w + .06, h + .06, .1), TRIM, 'rubber', x - .006, y, z], [pad(w, h, .075), 0x3a464c, 'pane', x - .012, y, z]];
}
// A geometry without its unused vertices.
function trim(g) { const map = new Map(), P = [], N = [], i = Array.from(g.index.array, k => { if (!map.has(k)) { map.set(k, map.size); P.push(...[0, 1, 2].map(q => g.attributes.position.array[3 * k + q])); N.push(...[0, 1, 2].map(q => g.attributes.normal.array[3 * k + q])); } return map.get(k); }); const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); h.setIndex(i); return h; }

const rubber = (r, w) => turned([[r * .62, -w / 2], [r * .9, -w / 2], [r * .985, -w * .38], [r, -w * .2], [r, w * .2], [r * .985, w * .38], [r * .9, w / 2], [r * .62, w / 2]], 22).rotateY(HALF);
// Wheels in their arches: tyre, dished cover, spokes standing out of a dark well.
const wheels = (xs, r, w, z, cap = 0xb4b8bb) => xs.flatMap(x => [-1, 1].flatMap(s => [[new THREE.CylinderGeometry(r * 1.17, r * 1.17, w * .95, 20, 1, false, HALF, Math.PI), 0x0b0c0d, 'matte', x, r, s * (z - .02), HALF], [rubber(r, w), TRIM, 'rubber', x, r, s * z], [CY(r * .66, r * .66, w * .7, 20), 0x0b0c0d, 'matte', x, r, s * z, HALF], [new THREE.TorusGeometry(r * .63, r * .045, 5, 18), cap, 'steel', x, r, s * (z + w * .42)], [CY(r * .17, r * .2, .03, 12), cap, 'steel', x, r, s * (z + w * .4), HALF],
  ...Array.from({length: 7}, (_, k) => { const a = k * 2 * Math.PI / 7; return [B3(r * .15, r * .52, .02), cap, 'steel', x + r * .37 * Math.sin(a), r + r * .37 * Math.cos(a), s * (z + w * .39), 0, 0, -a]; })]));
// Bumper wrapped round an end of the body: its tip at x, half width w.
const bumper = (x, w, y, h, back = .42) => { const s = Math.sign(x), g = pipe([[x - s * back, 0, -w], [x - s * .14, 0, -w * .93], [x - s * .01, 0, -w * .55], [x + s * .02, 0, 0], [x - s * .01, 0, w * .55], [x - s * .14, 0, w * .93], [x - s * back, 0, w]], .1, 8, 16); return [[g.clone().scale(1, h / .1, 1), WHITE, 'shell', 0, y, 0], [g.scale(.99, .55, .97), TRIM, 'matte', 0, y - h, 0]]; };
const plate = (x, y, a = 0) => [B3(.012, .11, .46), 0xe9e8e2, 'enamel', x, y, 0, 0, 0, a];
// A tail lamp is a red lens; a headlamp a clear one over its mirror, flush with the wing.
const lamp = (x, y, z, s, color) => color === 0x7d0d0b ? [ball(1, 14, 10).scale(.07, .085, .12), color, 'glass', x, y, s * z, 0, s * .5] : [ball(1, 14, 10).scale(.17, .06, .165), 0xaab4b9, 'chrome', x + .004, y + .02, s * (z + .012), 0, s * .62, -.3];
const mirrors = (x, y, z) => [-1, 1].map(s => [ball(1, 12, 8).scale(.06, .065, .1), WHITE, 'shell', x, y, s * z]);
const handles = (xs, y, half) => xs.flatMap(x => [-1, 1].map(s => [B3(.15, .024, .024), WHITE, 'shell', x, y, s * (half(x) * .985)]));

// Five-door hatchback, 3.6 m.
function hatch() {
  const {parts, half} = shell({top: [[-1.78, .52], [-1.77, .8], [-1.72, 1.02], [-1.5, 1.36], [-1.25, 1.49], [-.6, 1.535], [.05, 1.5], [.42, 1.36], [.95, 1.03], [1.35, .93], [1.65, .8], [1.78, .62], [1.8, .46]], wide: [[-1.8, .62], [-1.72, .72], [-1.4, .785], [-.6, .8], [.6, .8], [1.3, .775], [1.6, .69], [1.8, .52]],
    belt: [[-1.8, .98], [-1.2, 1.0], [.9, .92], [1.8, .7]], sill: .2, wheels: [[-1.15, .335], [1.18, .335]], glass: [[[-1.42, -1.2], [-1.1, -1.06]], [[-1.02, -.98], [-.24, -.24]], [[-.14, -.14], [.86, .3]]], screens: [[-1.69, -1.4], [.3, .96]], doors: [-1.06, -.19, .8], gaps: [1.0, 1.6], tumble: .17});
  return [...parts, ...wheels([-1.15, 1.18], .29, .175, .69), ...bumper(1.76, .72, .45, .13, .27), ...bumper(-1.74, .74, .45, .13, .27), [B3(2.9, .16, 1.3), 0x0b0c0d, 'matte', 0, .3, 0], [ball(1, 16, 8).scale(.05, .075, .4), 0x0b0c0d, 'matte', 1.845, .37, 0], ...[-1, 1].flatMap(s => [lamp(1.57, .73, .55, s, 0xdfe5e8), lamp(-1.7, .86, .62, s, 0x7d0d0b)]), [B3(.03, .07, .8), TRIM, 'matte', 1.88, .5, 0], plate(1.89, .4), plate(-1.79, .72), ...mirrors(.66, .98, .88), ...handles([-.9, -.05], .86, half), [pipe([[.93, 1.02, -.5], [.72, 1.13, -.05]], .008, 4, 4), TRIM, 'matte'], [CY(.005, .005, .35, 4), TRIM, 'matte', -1.15, 1.63, 0, 0, 0, .6]];
}
// Four-door saloon, 4.5 m.
function saloon(extra = []) {
  const {parts, half} = shell({top: [[-2.2, .5], [-2.18, .85], [-2.05, 1.0], [-1.6, 1.04], [-1.05, 1.34], [-.6, 1.44], [0, 1.45], [.4, 1.36], [1.0, 1.03], [1.6, .93], [2.05, .8], [2.22, .6], [2.24, .45]], wide: [[-2.2, .66], [-2.1, .78], [-1.6, .86], [-.6, .88], [.8, .88], [1.6, .85], [2.0, .74], [2.24, .55]],
    belt: [[-2.2, .96], [-1.2, .98], [1.0, .92], [2.24, .7]], sill: .19, wheels: [[-1.32, .345], [1.4, .345]], glass: [[[-1.5, -1.05], [-1.1, -.86]], [[-1.02, -.78], [-.24, -.24]], [[-.14, -.14], [.94, .34]]], screens: [[-1.52, -.98], [.36, 1.02]], doors: [-1.06, -.19, .84], gaps: [-2.0, 1.06, 2.02], tumble: .18});
  return [...parts, ...wheels([-1.32, 1.4], .31, .19, .765), ...bumper(2.2, .8, .46, .13), ...bumper(-2.16, .82, .46, .13), [B3(3.6, .16, 1.45), 0x0b0c0d, 'matte', 0, .3, 0], ...[-1, 1].flatMap(s => [lamp(2.02, .74, .62, s, 0xdfe5e8), lamp(-2.12, .84, .66, s, 0x7d0d0b)]), [B3(.03, .08, .9), TRIM, 'matte', 2.32, .52, 0], plate(2.33, .42), plate(-2.21, .76), ...mirrors(.72, .97, .97), ...handles([-.9, -.02], .84, half), ...extra];
}
// Island pick-up with an open tray.
function pickup() {
  const {parts, half, back} = shell({top: [[-.55, 1.58], [-.42, 1.655], [.35, 1.68], [.62, 1.56], [1.12, 1.12], [1.7, 1.04], [2.2, .95], [2.32, .72], [2.34, .5]], wide: [[-.55, .82], [0, .84], [1.5, .82], [2.15, .76], [2.34, .62]], belt: [[-.55, 1.06], [1.1, 1.04], [2.34, .84]], sill: .36, wheels: [[1.62, .39]], glass: [[[-.36, -.36], [1.06, .52]]], screens: [[.56, 1.13]], doors: [-.42, 1.0], gaps: [1.18, 2.14], tumble: .13});
  const wall = [WHITE, 'shell']; return [...parts, back(), ...light(-.55, 1.33, 0, 1.0, .34), ...wheels([-1.45, 1.62], .345, .21, .72, 0xc9ccce), [B3(1.95, .06, 1.6), 0x4c4f50, 'matte', -1.55, .72, 0], ...[-1, 1].flatMap(s => [[B3(1.95, .42, .045), ...wall, -1.55, .92, s * .8], [B3(1.99, .045, .07), ...wall, -1.55, 1.14, s * .8], lamp(2.17, .82, .6, s, 0xdfe5e8), [B3(.05, .22, .1), 0x7d0d0b, 'glass', -2.55, .85, s * .72], [guardArch(.4), TRIM, 'matte', -1.45, .345, s * .83]]), [B3(.045, .42, 1.6), ...wall, -2.52, .92, 0], [B3(.045, .42, 1.56), ...wall, -.6, .92, 0], [B3(.02, .24, 1.2), TRIM, 'matte', -2.547, .93, 0], [B3(.02, .21, 1.17), ...wall, -2.555, .93, 0], ...[-1, 1].flatMap(s => [-2.2, -1.75, -1.3, -.85].map(x => [B3(.05, .36, .02), ...wall, x, .92, s * .83])), ...[-1, 1].map(s => [B3(.035, .3, .035), TRIM, 'matte', -.66, 1.3, s * .62]), [B3(.035, .035, 1.27), TRIM, 'matte', -.66, 1.45, 0], [B3(3.9, .16, .9), 0x0b0c0d, 'matte', -.2, .5, 0], ...bumper(2.3, .8, .58, .12, .3), plate(2.4, .56), plate(-2.56, .62), ...mirrors(.8, 1.12, .95), ...handles([-.2], .95, half), [B3(.5, .26, .36), 0x2f6fae, 'matte', -1.9, .88, .4], [B3(.5, .26, .36), 0xc9c5b8, 'matte', -1.35, .88, .42]];
}
const guardArch = r => new THREE.TorusGeometry(r, .035, 6, 16, Math.PI);
// Delivery van.
function van() {
  const {parts, half, back} = shell({top: [[-2.4, 1.9], [-2.3, 1.955], [-2.1, 1.98], [.6, 1.98], [1.05, 1.86], [1.75, 1.2], [2.2, 1.02], [2.4, .82], [2.44, .5]], wide: [[-2.4, .88], [-2, .93], [1.2, .93], [2, .88], [2.44, .68]], belt: [[-2.4, 1.12], [1.6, 1.12], [2.44, .9]], sill: .24, wheels: [[-1.45, .37], [1.6, .37]], glass: [[[.45, .45], [1.62, 1.0]]], screens: [[1.02, 1.76]], doors: [-.75, .38, 1.5], gaps: [1.84, 2.26], tumble: .12});
  return [...parts, back(), [B3(.012, 1.3, .014), TRIM, 'matte', -2.404, 1.15, 0], ...[-1, 1].flatMap(s => [...light(-2.4, 1.5, s * .38, .56, .46)]), ...wheels([-1.45, 1.6], .33, .2, .82, 0xc9ccce), ...bumper(2.38, .88, .5, .15), ...bumper(-2.34, .88, .48, .12), [B3(4, .2, 1.6), 0x0b0c0d, 'matte', 0, .36, 0], ...[-1, 1].flatMap(s => [lamp(2.22, .86, .66, s, 0xdfe5e8), [B3(.04, .4, .12), 0x7d0d0b, 'glass', -2.4, 1.0, s * .8], [B3(1.9, .02, .012), TRIM, 'matte', -.6, 1.3, s * .925]]), [B3(.03, .1, 1.0), TRIM, 'matte', 2.5, .56, 0], plate(2.51, .44), plate(-2.42, .74), ...mirrors(1.3, 1.24, 1.06), ...handles([.65, -.6], 1.02, half)];
}
// Two-axle box lorry, 7.4 m.
function lorry() {
  const {parts} = shell({top: [[2.05, .6], [2.06, 2.45], [2.2, 2.62], [2.9, 2.66], [3.4, 2.5], [3.72, 1.62], [3.82, 1.2], [3.84, .5]], wide: [[2.05, 1.05], [3.2, 1.06], [3.7, 1.0], [3.84, .86]], belt: [[2.05, 1.55], [3.84, 1.45]], sill: .42, wheels: [[2.95, .5]], glass: [[[2.35, 2.35], [3.68, 3.34]]], screens: [[3.38, 3.72]], doors: [2.25, 3.52], tumble: .06});
  return [...parts, ...wheels([-2.1, 2.95], .45, .28, .92, 0xc9ccce), ...wheels([-2.1], .45, .28, .6), [B3(5.6, 2.35, 2.3), 0xe6e4dc, 'enamel', -.85, 2.05, 0], ...[-1, 1].flatMap(s => [[B3(5.64, .07, .05), 0x9da2a5, 'steel', -.85, 3.22, s * 1.14], [B3(5.64, .1, .05), 0x9da2a5, 'steel', -.85, .9, s * 1.14], [B3(1.7, .5, .04), 0x9da2a5, 'steel', .2, .62, s * 1.0], lamp(3.76, .8, .74, s, 0xdfe5e8), [B3(.05, .14, .3), 0x7d0d0b, 'glass', -3.68, .72, s * .8], [B3(.06, .36, .2), TRIM, 'matte', 3.5, 1.95, s * 1.26]]), [B3(.05, 2.35, .05), 0x9da2a5, 'steel', -3.66, 2.05, 0], [B3(7, .22, .8), 0x1b1d1f, 'matte', 0, .72, 0], ...bumper(3.8, 1.02, .62, .17, .3), [CY(.28, .28, .9, 16), 0x9da2a5, 'steel', .9, .62, -.78, 0, 0, HALF], plate(3.9, .56), plate(-3.7, .55)];
}
// Scooters parked on their stand; the model of the rider's turned to +x.
const moped = () => cast([...scooterParts(WHITE, 'shell'), ...wheelsInPlace()]).rotateY(-HALF);
// The same scooter from across a square: its outline in a few hundred triangles.
const across = () => cast([...[.62, -.62].flatMap(x => [[new THREE.TorusGeometry(.19, .05, 5, 14), TRIM, 'rubber', x, .24, 0], [CY(.14, .14, .05, 10), 0xb4b8bb, 'steel', x, .24, 0, HALF]]), [new THREE.TorusGeometry(.25, .06, 5, 9, Math.PI * .9), WHITE, 'shell', .62, .26, 0, 0, 0, .15],
  [block([[.42, .3], [.5, .34], [.44, .95], [.36, .98]], .36), WHITE, 'shell'], [B3(.62, .05, .3), WHITE, 'shell', .14, .28, 0], [ball(1, 10, 7).scale(.4, .2, .19), WHITE, 'shell', -.5, .5, 0], [ball(1, 10, 6).scale(.36, .065, .14), 0x2a1c14, 'leather', -.36, .76, 0],
  [ball(1, 8, 6).scale(.12, .09, .1), WHITE, 'shell', .42, 1.02, 0], [CY(.07, .07, .03, 10), 0xe8e4d4, 'glass', .54, 1.02, 0, 0, 0, HALF], [B3(.04, .04, .66), TRIM, 'rubber', .36, 1.04, 0], ...[-1, 1].flatMap(s => [[B3(.012, .24, .012), 0xb4b8bb, 'steel', .36, 1.16, s * .24], [ball(1, 7, 5).scale(.02, .055, .05), TRIM, 'matte', .36, 1.3, s * .27]]), [ball(1, 6, 4).scale(.04, .04, .06), 0x7d0d0b, 'glass', -.9, .6, 0]]);
const sign = [[loft([[-.32, 0, .07, .06, .7], [-.28, 0, .1, .08, .7], [.28, 0, .1, .08, .7], [.32, 0, .07, .06, .7]], 14, 1), 0xf2c32e, 'gelcoat', -.05, 1.51, 0]];

// [geometry, half length, half width, height]; no footprint blocks the walker where the height is 0.
const KINDS = {car: [() => cast(hatch()), 1.85, .85, 1.5], saloon: [() => cast(saloon()), 2.25, .92, 1.45], taxi: [() => cast(saloon(sign)), 2.25, .92, 1.45], pickup: [() => cast(pickup()), 2.5, .9, 1.65], van: [() => cast(van()), 2.45, .97, 1.95], lorry: [() => cast(lorry()), 3.9, 1.2, 3.2], moped: [moped, .95, .35, 0]};
export const PAINT = [0xe9e8e3, 0xe9e8e3, 0xa7abae, 0x24282c, 0x7d1714, 0x2a5690, 0xcfcabb, 0x5e686e];
// Vehicles by kind, each [x, y, z, angle, paint].
export const stands = new Map();
const crowds = new Map(), O = new THREE.Object3D(), C = new THREE.Color(); let count = 0;
// Stand a vehicle on the ground z at x, y, its front at angle a. A plain `car` is a hatchback, now and then a saloon, a pick-up or a van.
export function park(kind, x, y, z, a, paint = 0xc4c8ca) {
  if (kind === 'car') kind = ['car', 'car', 'saloon', 'car', 'pickup', 'car', 'van', 'saloon'][count++ % 8];
  const [, l, w, h] = KINDS[kind], c = Math.cos(a), s = Math.sin(a);
  if (!stands.has(kind)) stands.set(kind, []); stands.get(kind).push([x, y, z, a, paint]);
  if (h) addSolid([[-l, -w], [l, -w], [l, w], [-l, w]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]), z + h);
}
const draw = kind => KINDS[kind][0]();
// Outline of each kind from afar: [body side, cabin side, half width, wheels, box of a load].
const SIDES = {
  car: [[[-1.78, .3], [1.8, .3], [1.75, .75], [.95, .98], [-1.72, 1.0]], [[-1.7, 1.0], [.9, .98], [.25, 1.47], [-1.3, 1.47]], .8, [-1.15, 1.18]],
  saloon: [[[-2.2, .3], [2.24, .3], [2.1, .78], [1, .98], [-2.1, 1.0]], [[-1.55, 1.0], [.95, .98], [.3, 1.42], [-.9, 1.42]], .87, [-1.32, 1.4]],
  pickup: [[[-2.55, .5], [2.34, .5], [2.25, .95], [1.1, 1.08], [-2.55, 1.12]], [[-.55, 1.08], [1.1, 1.08], [.5, 1.66], [-.5, 1.66]], .83, [-1.45, 1.62]],
  van: [[[-2.4, .35], [2.44, .35], [2.3, .95], [1.7, 1.2], [-2.4, 1.2]], [[-2.38, 1.2], [1.68, 1.2], [.9, 1.93], [-2.3, 1.93]], .9, [-1.45, 1.6]],
  lorry: [[[2.05, .5], [3.84, .5], [3.75, 1.5], [2.05, 1.5]], [[2.1, 1.5], [3.72, 1.5], [3.35, 2.6], [2.1, 2.6]], 1.05, [-2.1, 2.95]]};
SIDES.taxi = SIDES.saloon;
function far(kind) {
  if (kind === 'moped') return cast([[B3(.8, .36, .3), WHITE, 'shell', -.48, .54, 0], [B3(.05, .66, .4), WHITE, 'shell', .4, .58, 0], [B3(.7, .08, .24), 0x4a2f1f, 'leather', -.4, .78, 0], [B3(.05, .05, .7), TRIM, 'rubber', .38, 1.0, 0], ...[.66, -.56].map(x => [CY(.25, .25, .09, 7), TRIM, 'rubber', x, .25, 0, HALF])]);
  const [low, high, w, axles] = SIDES[kind], r = kind === 'lorry' ? .45 : .31, solid = kind === 'van' || kind === 'lorry', mid = high.reduce((s, p) => s + p[0], 0) / 4;
  return cast([[block(low, 2 * w), WHITE, 'shell'], [block(high, 2 * w - .2), solid ? WHITE : GLASS, solid ? 'shell' : 'glass'], [B3(high[2][0] - high[3][0], .05, 2 * w - .22), WHITE, 'shell', (high[2][0] + high[3][0]) / 2, high[2][1] + .02, 0], ...(solid ? [[B3(.7, .5, 2 * w - .17), GLASS, 'glass', kind === 'van' ? .75 : 2.95, kind === 'van' ? 1.5 : 1.95, 0]] : []), ...(kind === 'lorry' ? [[B3(5.6, 2.35, 2.3), 0xe6e4dc, 'enamel', -.85, 2.05, 0]] : []), ...(kind === 'taxi' ? [[B3(.2, .13, .6), 0xf2c32e, 'gelcoat', mid + .2, 1.52, 0]] : []), ...axles.map(x => [CY(r, r, 2 * w + .04, 8), TRIM, 'rubber', x, r, 0, HALF])]);
}
export function buildCars(scene) { for (const [kind, at] of stands) crowds.set(kind, new Crowd(scene, 'cars-' + kind, kind === 'moped' ? [[draw(kind), 14], [across(), 60], [far(kind), 400]] : [[draw(kind), 40], [far(kind), 400]], at.length, true)); }
// Vehicles in sight of x, y, sorted again when the eye has moved.
export function showCars(x, y) {
  for (const [kind, at] of stands) { const crowd = crowds.get(kind); if (!crowd) continue; crowd.begin(); for (const [px, py, z, a, paint] of at) { const d = Math.hypot(px - x, py - y); if (d > 400) continue; O.position.copy(V(px, py, z)); O.rotation.y = a; O.updateMatrix(); crowd.add(d, O.matrix, C.set(paint)); } crowd.end(); }
}
export const middle = across, models = KINDS, model = (kind, near) => near ? draw(kind) : far(kind);
