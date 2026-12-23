// The waterfront of Skala by the square: kerb, bollards, fence of the ship berth, palms in a white planter, tall lamps; the trim and pergola of Arion.
import {ground, hash} from '../world.js';
import {buildTufts} from '../plants.js';
import {box, tube, ball} from '../build.js';
import {lights} from '../parts.js';
import {DECK} from '../port.js';

const TIMBER = 0x4a3020, CANVAS = 0xd8ccaa, NAVY = 0x1f3566, BLACK = 0x17191b, STEEL = 0xc3c7c9, WHITE = 0xeceae3, near = {fine: true};
// Line of the kerb along the north side of the road, from the corner of the basin eastwards; the fence stands behind it.
export const EDGE = [[-1780.5, 49.6], [-1761, 46.1], [-1751, 40.5]];
// Way through the fence: metres along EDGE, from and to.
export const GATE = [9, 12.5];
// Planter of the two palms: middle and heading.
export const PLANTER = {x: -1777, y: 52.6, a: -.18};
const LAMPS = [[-1771, 49.6], [-1755, 44.4]];
const level = (x, y) => Math.max(DECK, ground(x, y) + .13);

// Calls f(x, y, heading, metres from the start) every `step` metres of the line.
function along(line, step, f) {
  let s = step / 2, done = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (; s < l; s += step) f(a[0] + t[0] * s, a[1] + t[1] * s, Math.atan2(t[1], t[0]), done + s);
    s -= l; done += l;
  }
}

// The house of Arion, as `rect` lays it: x, y, width, depth, height of its storey and of its parapet. Its front looks north-east.
export const ARION = [-1805, 34.2, 10, 16.5, 4.6, .8];
const FACE = 2.234, PERGOLA = 3.2;

// Trim of the yellow front: a blue tooth line under the cornice, four white blocks with blue balls; before it a timber pergola under beige canvas, tables and director chairs.
export function arion(k, base) {
  const [x, y, L, D, storey, par] = ARION, H = storey + .25 + par, c = Math.cos(FACE), s = Math.sin(FACE);
  k.at(x - L / 2 * c + D / 2 * s, y - L / 2 * s - D / 2 * c, base, FACE, () => {
    for (let u = .15; u < L; u += .28) k.add('paint', box(.12, .14, .08), NAVY, u, H - .2, .05, near);
    for (const u of [.4, 3.4, 6.6, 9.6]) { k.add('plaster', box(.5, .42, .5), 0xf4f1e8, u, H + .28, -.2); k.add('gloss', ball(.17, 14, 8), NAVY, u, H + .66, -.2); }
    for (const u of [.2, 3.4, 6.6, 9.8]) { k.add('wood_paint', box(.11, 2.9, .11), TIMBER, u, 1.45, PERGOLA); k.solid(u - .08, u + .08, PERGOLA - .08, PERGOLA + .08, undefined, 2.9); k.bar('wood_paint', [u, 2.95, .05], [u, 2.82, PERGOLA + .25], .05, TIMBER); }
    k.add('wood_paint', box(L - .2, .12, .1), TIMBER, L / 2, 2.84, PERGOLA); k.add('cloth', box(L - .3, .03, PERGOLA + .2), CANVAS, L / 2, 2.98, PERGOLA / 2, {rx: .04});
    for (const u of [1.4, 3.9, 6.1, 8.6]) for (const d of [1.1, 2.5]) {
      k.add('wood_paint', box(.62, .04, .62), 0xc9a878, u, .74, d, near); k.add('wood_paint', box(.07, .72, .07), TIMBER, u, .37, d, near);
      for (const side of [-1, 1]) { const at = u + side * .6; k.add('cloth', box(.4, .05, .42), 0x8d8f8a, at, .46, d, near); k.add('cloth', box(.05, .28, .44), 0x8d8f8a, at + side * .2, .78, d, near);
        for (const w of [-.2, .2]) { k.add('wood_paint', box(.45, .04, .045), TIMBER, at, .64, d + w, near); for (const v of [-.18, .18]) k.add('wood_paint', box(.045, .46, .045), TIMBER, at + v, .23, d + w, near); } }
      k.solid(u - .8, u + .8, d - .3, d + .3, undefined, .75);
    }
    lights.push(k.spot(L / 2, 2.6, 1.6));
  });
}

export function waterfront(k) {
  k.at(0, 0, 0, 0, () => {
    along(EDGE, 1, (x, y, a) => k.add('concrete', box(1.02, .14, .3), WHITE, x, level(x, y) + .05, -y, {ry: a}));
    along(EDGE, 2.4, (x, y, a) => { const bx = x + .7 * Math.sin(a), by = y - .7 * Math.cos(a), z = level(bx, by); k.add('metal', tube(.07, .09, .7, 10), BLACK, bx, z + .35, -by); k.add('metal', ball(.085, 10, 6), BLACK, bx, z + .72, -by); k.solid(bx - .1, bx + .1, -by - .1, -by + .1, z, z + .75); });
    // Fence of the berth, a metre behind the kerb: posts, two rails and upright wires, open at its gate.
    const back = EDGE.map(([x, y]) => [x + .25, y + 1]), shut = s => s < GATE[0] || s > GATE[1];
    along(back, .22, (x, y, a, s) => { if (shut(s)) { const z = level(x, y); k.add('metal', box(.018, 1.7, .018), STEEL, x, z + 1, -y, near); } });
    along(back, 1.1, (x, y, a, s) => { if (!shut(s)) return; const z = level(x, y); for (const h of [.28, 1.86]) k.add('metal', box(1.12, .05, .04), STEEL, x, z + h, -y, {ry: a}); k.solid(x - .5, x + .5, -y - .12, -y + .12, z, z + 1.9); });
    along(back, 2.2, (x, y, a, s) => { if (shut(s)) k.add('metal', tube(.035, .035, 2, 8), STEEL, x, level(x, y) + 1, -y); });
    for (const [x, y] of LAMPS) {
      const z = level(x, y);
      k.add('metal', tube(.07, .14, 8, 10), STEEL, x, z + 4, -y); k.add('metal', box(1.3, .08, .08), STEEL, x + .55, z + 7.96, -y); k.add('paint', box(.55, .12, .24), 0x55595c, x + 1.3, z + 7.9, -y);
      k.solid(x - .15, x + .15, -y - .15, -y + .15, z, z + 8); lights.push([x + 1.3, y, z + 7.7]);
    }
  });
  const {x, y, a} = PLANTER, z = level(x, y);
  k.at(x, y, z, a, () => {
    k.add('plaster', box(5, .5, 1.6), WHITE, 0, .25, 0); k.add('soil', box(4.7, .06, 1.3), 0xffffff, 0, .5, 0);
    for (let i = 0; i < 9; i++) k.add('cloth', ball(.2 + .1 * hash(i, 141), 8, 6).scale(1, .7, 1), 0x4c6b34, -2 + .5 * i, .6, .35 * (hash(i, 142) - .5), near);
    // The rim alone is solid: a plant is not set in a solid.
    for (const s of [-1, 1]) { k.solid(-2.5, 2.5, s * .75 - .05, s * .75 + .05, 0, .55); k.solid(s * 2.45 - .05, s * 2.45 + .05, -.8, .8, 0, .55); }
  });
  // As tufts, which take their own height: the ground under the deck lies below the sea.
  buildTufts([-1.3, 1.4].map(u => [x + u * Math.cos(a), y + u * Math.sin(a), z + .62, 1.7, 'palm']));
}
