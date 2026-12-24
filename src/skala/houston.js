// The corner house east of the square of Skala: a low white café behind a loggia of round arches, turquoise joinery.
import * as THREE from 'three';
import {addSolid} from '../world.js';
import {wall, sash, door, box, tube, slabOf, gate, cut, LIME, OCHRE, IRON} from '../build.js';
import {lights} from '../parts.js';
import {write} from '../shops.js';

// South end of the front on the square, its direction northwards, and into the house.
const S = [-1776.5, -19.5], E = [.360, .933], IN = [.933, -.360];
// Length of the loggia, its depth, its height, its number of bays.
export const HOUSTON = {L: 11, D: 2.7, H: 3.85, bays: 3};
const DADO = 0x9a9c9a, TURQUOISE = 0x2f9c93, near = {fine: true};
const dot = (a, p) => a[0] * p[0] + a[1] * p[1];

// Parts of the corner block: north of the loggia, and behind it.
export function divide(P) {
  const end = dot(E, S) + HOUSTON.L;
  return {north: cut(P, [-E[0], -E[1]], -end), back: cut(cut(P, E, end), [-IN[0], -IN[1]], -(dot(IN, S) + HOUSTON.D))};
}

// Round arches on white piers along L, t thick, the walls above up to h.
function arches(k, L, n, h, t) {
  const bay = L / n, out = [[0, 0]];
  for (let i = 0; i < n; i++) out.push(...gate((i + .5) * bay, 0, bay - .45, 3.1, 'round'));
  out.push([L, 0], [L, h], [0, h]); k.add('plaster', slabOf(out, t), LIME, 0, 0, -t);
}

export function houston(k, back, base) {
  const {L, D, H, bays} = HOUSTON, bay = L / bays, a = Math.atan2(-E[1], -E[0]);
  // u runs southwards from the north end of the loggia, d out into the square.
  k.at(S[0] + L * E[0], S[1] + L * E[1], base, a, () => {
    arches(k, L, bays, H + .35, .4);
    for (let i = 0; i <= bays; i++) {
      const u = Math.min(L - .23, Math.max(.23, i * bay));
      k.add('concrete', box(.5, 1, .46), DADO, u, .5, -.2); k.solid(u - .23, u + .23, -.4, 0, undefined, H);
      // Cross arches between the bays.
      if (i && i < bays) k.sub(u + .13, 0, -D, -Math.PI / 2, () => arches(k, D - .4, 1, H - .1, .26));
      if (i && i < bays) { k.bar('paint', [u, 2.35, 0], [u, 2.55, .28], .018, IRON, near); k.add('paint', new THREE.ConeGeometry(.14, .12, 10), IRON, u, 2.55, .3, near); k.add('glass', tube(.05, .05, .08, 8), 0xf2e2bb, u, 2.46, .3, near); }
    }
    k.add('plaster', box(L, .22, D), LIME, L / 2, H - .02, -D / 2); k.add('concrete', box(L, .05, D), 0xbdbbb4, L / 2, .02, -D / 2);
    k.add('plaster', box(L + .2, .14, .56), OCHRE, L / 2, H + .4, -.2);
    // Back of the loggia: the double door under its fanlight, a window on each side, the dado.
    k.sub(0, 0, -D, 0, () => {
      const way = {u: L / 2, h: .02, w: 1.7, H: 2.95, arch: 'round'}, panes = [1.45, L - 1.45].map(u => ({u, h: 1.05, w: 1.35, H: 1.55}));
      wall(k, L, -.4, H, [way, ...panes]); door(k, way, {paint: TURQUOISE, stone: null}); panes.forEach(o => sash(k, o, {paint: TURQUOISE, stone: null}));
      for (const [u0, u1] of [[0, L / 2 - .85], [L / 2 + .85, L]]) k.add('concrete', box(u1 - u0, 1, .03), DADO, (u0 + u1) / 2, .5, .02);
      k.add('concrete', box(1.9, .12, .4), DADO, L / 2, .06, .2);
      k.add('wood_paint', box(2.3, .62, .05), 0xc58a86, L / 2, 3.3, .05); k.add('paint', box(2.12, .46, .02), 0xf0e6cf, L / 2, 3.3, .09);
      write(k, 'Καφεζαχαροπλαστείον', '#1d1a18', L / 2, 3.4, .11, .16); write(k, 'Houston', '#1d1a18', L / 2, 3.18, .11, .24);
      for (const x of [-4, -1.5, 2.6]) k.add('wood_paint', box(.34, .045, .34), 0xd9bd84, L / 2 + x, .47, .5, near);
      k.solid(0, L / 2 - .85, -.3, 0, undefined, H); k.solid(L / 2 + .85, L, -.3, 0, undefined, H); k.solid(L / 2 - .85, L / 2 + .85, -.3, -.2, undefined, H);
    });
    k.solid(0, L, -D, 0, 3.0, H + .35);
    // The striped parasol before the middle arch.
    for (let i = 0; i < 8; i++) k.add('cloth', new THREE.ConeGeometry(1.7, .6, 2, 1, true, i * Math.PI / 4, Math.PI / 4), i % 2 ? 0x6d5f4c : 0xece5d4, 3, 2.75, 2.3);
    k.bar('wood_paint', [3, 0, 2.3], [3, 3, 2.3], .03, 0x9a7648); k.solid(2.9, 3.1, 2.2, 2.4, undefined, 2.2);
    for (let i = 0; i < bays; i += 2) lights.push(k.spot((i + .5) * bay, 2.9, -D / 2));
  });
  // The rooms behind: plain walls round what is left of the block, under a flat roof.
  back.forEach((p, i) => {
    const q = back[(i + 1) % back.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), along = ((q[0] - p[0]) * E[0] + (q[1] - p[1]) * E[1]) / l;
    // The edge behind the loggia has its wall already.
    if (l < .3 || Math.abs(along) > .99 && Math.abs(dot(IN, p) - dot(IN, S) - D) < .05) return;
    k.at(p[0], p[1], base, Math.atan2(q[1] - p[1], q[0] - p[0]), () => {
      const o = l > 2.4 ? [{u: l / 2, h: 1, w: .95, H: 1.6, arch: 'round'}] : [];
      wall(k, l, -.6, H + .55, o); o.forEach(w => sash(k, w, {paint: TURQUOISE, stone: null}));
    });
  });
  k.at(0, 0, base, 0, () => k.add('plaster', new THREE.ExtrudeGeometry(new THREE.Shape(back.map(p => new THREE.Vector2(...p))), {depth: .2, bevelEnabled: false}).rotateX(-Math.PI / 2), 0xf2f3f4, 0, H - .2));
  addSolid(back, base + H + .55);
}
