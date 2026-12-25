// Plans of the rooms one walks into: outlines, levels, walls that stop the walker, places to stand. No drawing here.
// Local axes of a room: u along its front, v from the front inwards, metres; z is the height above the sea.

const axes = ([x, y], d) => { const w = [-d[1], d[0]]; return {at: (u, v) => [x + u * d[0] + v * w[0], y + u * d[1] + v * w[1]], of: (X, Y) => [(X - x) * d[0] + (Y - y) * d[1], (X - x) * w[0] + (Y - y) * w[1]], d, w}; };
const box = ({at}, u0, u1, v0, v1) => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
const within = ([u, v], [u0, u1, v0, v1]) => u >= u0 && u <= u1 && v >= v0 && v <= v1;
// Heading of a body as the walker counts it: 0 looks north, positive turns to the west.
const heading = (x, y) => Math.atan2(-x, y);

/* The scooter rental, Patmos Express: north end of map house 1198, under the big trees south of the port. Seen: the front, its door, step and ramp, scooters to the left inside, helmets to the right, the counter at the back.
   Where the door lies on that front, and all sizes, are judged by eye. The street there lies near 1.6 m, as src/port.js levels the low town. floor, head (top of the opening), ceiling, roof and crest in metres above the sea. */
export const RENTAL = (() => {
  const A = axes([-1677, -38.3], [-1, 0]), out = heading(-A.w[0], -A.w[1]);
  const F = 2, p = {...A, floor: F, head: F + 2.5, ceiling: F + 2.95, roof: F + 6.25, crest: F + 6.65, lowRoof: F + 3.05, lowCrest: F + 3.45, wall: .35, half: .95, shell: [-3.6, 2.2, 0, 8], room: [-3.2, 1.8, .35, 7.65], ramp: [-1.1, .45, -1.5, 0], court: [-7.3, 7.9, -4, 0]};
  // What stops the walker inside and at the door: [u0, u1, v0, v1, height above the floor].
  p.things = {counter: [-.9, 1.2, 6, 6.55, 1.02], scooters: [-3.2, -1.4, 1.2, 5.2, 1.1], shelf: [1.4, 1.8, .9, 5.3, 2.3], pot: [1.2, 1.6, -.7, -.3, .3]};
  // The neighbours under one roof line: low houses on both sides, one behind.
  p.low = {east: [-7.3, -3.6, .4, 7], west: [2.2, 7.9, .5, 7.5], back: [-7.2, -2.5, 9.2, 18.7]};
  const [U0, U1, V0, V1] = p.shell, [u0, u1, v0, v1] = p.room, h = p.half;
  // Outline, top, underside.
  p.solids = [[box(A, U0, -h, V0, v0), p.crest], [box(A, h, U1, V0, v0), p.crest], [box(A, -h, h, V0, v0), p.crest, p.head], [box(A, U0, u0, V0, V1), p.crest], [box(A, U0, U1, v1, V1), p.crest], [box(A, u1, U1, V0, V1), p.crest], [box(A, U0, U1, V0, V1), p.crest, p.ceiling],
    ...Object.values(p.low).map(q => [box(A, ...q), p.lowCrest]), ...Object.values(p.things).map(([a, b, c, d, z]) => [box(A, a, b, c, d), p.floor + z])];
  p.outline = box(A, -7.3, 7.9, 0, 18.7); p.yard = box(A, ...p.court);
  p.door = A.at(0, 0); p.clerk = [...A.at(.1, 7.05), p.floor, out]; p.wait = [2.6, 4, 5.4].map(u => [...A.at(u, -2.9), out]);
  return p;
})();

const inside = (p, x, y) => within(p.of(x, y), [p.room[0], p.room[1], 0, p.room[3]]);
// Paving of the port over the ground, as src/places/skala.js lays it.
const PAVED = .11;
/* Surface underfoot in and before the rental, or null: floor, ramp from the forecourt, the forecourt, its paving above the `ground`. */
export function footing(x, y, ground, p = RENTAL) {
  const q = p.of(x, y); if (within(q, [p.room[0], p.room[1], 0, p.room[3]])) return p.floor;
  const court = within(q, p.court) ? ground(x, y) + PAVED : null; if (!within(q, p.ramp)) return court;
  const foot = ground(...p.at(q[0], p.ramp[2])) + PAVED; return Math.max(court, foot + (p.floor - foot) * (q[1] - p.ramp[2]) / (p.ramp[3] - p.ramp[2]));
}
export const PLANS = {rental: RENTAL};
/* Name of the room a point is in, or null. */
export const roomAt = (x, y) => Object.keys(PLANS).find(k => inside(PLANS[k], x, y)) ?? null;

// Metres along u from the middle of the door to the openings of Petrino's front, as data/shops.json draws them: [from, to, sill, top].
const PETRINO_OPENINGS = [[-4.125, -3.075, .95, 2.7], [-2.4, -1.4, .02, 2.7], [-.65, .65, .02, 2.7]];
/* The bar room of the cafe Petrino behind its front, or null before the house stands. `open` is what opening('petrino') of src/shops.js gives.
   The room is as wide as the front and as deep as the house lets it, up to 8 m; its floor is at the door sill, or at `level` where the paving stands higher. */
export function petrino(open, level = -1e9) {
  if (!open?.house) return null;
  const {x, y, z, a, house: {pts}} = open, d = [Math.cos(a), Math.sin(a)], A = axes([x, y], d), local = pts.map(p => A.of(...p)), WALL = .32, F = Math.max(z - .02, level);
  // Where the outline of the house is crossed by the line u = c (axis 0) or v = c (axis 1): the other coordinate of each crossing.
  const cross = (axis, c) => local.flatMap((p, i) => { const q = local[(i + 1) % local.length]; return (p[axis] < c) === (q[axis] < c) ? [] : [p[1 - axis] + (q[1 - axis] - p[1 - axis]) * (c - p[axis]) / (q[axis] - p[axis])]; });
  const sides = cross(1, 1), u0 = Math.max(-4.65, Math.min(...sides) + WALL), u1 = Math.min(1.95, Math.max(...sides) - WALL);
  const depth = Math.min(8, ...[u0 + .05, (u0 + u1) / 2, u1 - .05].flatMap(u => cross(0, u).filter(v => v > 1).map(v => v - WALL)));
  const p = {...A, floor: F, ceiling: F + 3.05, wall: WALL, room: [u0, u1, WALL, depth], half: .65, openings: PETRINO_OPENINGS};
  // What stops the walker: [u0, u1, v0, v1, height above the floor].
  p.things = {bar: [u0, u0 + 3.2, depth - 1.75, depth - 1.1, 1.08], stairs: [-.25, u1, depth - .9, depth, 2.2],
    front: [u0, u0 + .9, 1.4, 2.6, .76], rear: [u0, u0 + .9, 3.4, 4.6, .76], far: [u1 - 1.25, u1, .9, depth - 1.15, .76]};
  const solid = (q, top, base) => [box(A, ...q), top, base];
  // The walls of the whole house, which has no solid of its own, open at the door alone.
  const walls = pts.flatMap((from, i) => {
    const to = pts[(i + 1) % pts.length], len = Math.hypot(to[0] - from[0], to[1] - from[1]); if (len < .05) return [];
    const e = [(to[0] - from[0]) / len, (to[1] - from[1]) / len], n = [-e[1] * WALL, e[0] * WALL], [fu, fv] = local[i], [tu, tv] = local[(i + 1) % local.length];
    const strip = (s, t) => [[from[0] + e[0] * s, from[1] + e[1] * s], [from[0] + e[0] * t, from[1] + e[1] * t], [from[0] + e[0] * t + n[0], from[1] + e[1] * t + n[1]], [from[0] + e[0] * s + n[0], from[1] + e[1] * s + n[1]]];
    // The front edge runs along u at v = 0.
    if (Math.abs(fv) < .2 && Math.abs(tv) < .2 && Math.min(fu, tu) < -p.half && Math.max(fu, tu) > p.half) { const at = u => (u - fu) / (tu - fu) * len, k = [at(-p.half), at(p.half)].sort((x, y) => x - y); return [[strip(0, k[0]), F + 7], [strip(k[1], len), F + 7]]; }
    return [[strip(0, len), F + 7]];
  });
  // What of the house lies beside and behind the room is solid: the shops that share it stay shut.
  const beside = [[0, -1, u0 - .15], [0, 1, u1 + .15], [1, 1, depth + .15]].map(([axis, side, at]) => {
    const keep = q => side * (q[axis] - at) >= 0;
    return local.flatMap((q, i) => { const r = local[(i + 1) % local.length], f = (at - q[axis]) / (r[axis] - q[axis]); return [...keep(q) ? [q] : [], ...keep(q) !== keep(r) ? [[q[0] + f * (r[0] - q[0]), q[1] + f * (r[1] - q[1])]] : []]; });
  }).filter(q => q.length > 2).map(q => [q.map(c => A.at(...c)), F + 7]);
  p.solids = [...walls, ...beside, solid([u0 - .15, u0, WALL, depth], F + 7), solid([u1, u1 + .15, WALL, depth], F + 7), solid([u0, u1, depth, depth + .15], F + 7), solid([u0, u1, 0, depth], F + 7, p.ceiling),
    ...Object.values(p.things).map(([a, b, c, e, h]) => solid([a, b, c, e], F + h))];
  p.door = A.at(0, 0); p.waiter = [...A.at(u0 + 1.5, depth - .6), F, heading(-A.w[0], -A.w[1])];
  // The one who serves faces the street: the way one faces coming out.
  p.clerk = p.waiter;
  // Chairs one can sit on: [x, y, z, heading of the sitter]; two inside, then on the terrace.
  const seat = (u, v, tu, tv, H) => { const [sx, sy] = A.at(u, v), [tx, ty] = A.at(tu, tv); return [sx, sy, H, heading(tx - sx, ty - sy)]; };
  // Terrace chairs: where each sits along the front, and where its table stands.
  const chairs = [-3.95, -2.55, 1, 2.4], tables = [-3.25, -3.25, 1.7, 1.7];
  p.seats = [seat(u0 + 1.35, 2, u0 + .45, 2, F), seat(u0 + 1.35, 4, u0 + .45, 4, F), ...chairs.map((u, i) => seat(u, -1.35, tables[i], -1.35, F))];
  // The waiter's way from their place to beside chair k: round the end of the bar, and by the door for the terrace.
  p.round = k => {
    const [x, y, , face] = p.seats[k], side = A.of(x, y)[1] < 0;
    return [A.at(u0 + 3.6, depth - .6), A.at(u0 + 3.6, depth - 2.3), ...side ? [A.at(0, 1), A.at(0, -.6), A.at(0, -2.4), A.at(tables[k - 2], -2.35)] : [[x + Math.cos(face) * .8, y + Math.sin(face) * .8]]];
  };
  p.outline = pts;
  return p;
}
/* Where one stands in the street before the door of the room `name`, facing away from it. */
export function before(name, floor) { const p = PLANS[name], [x, y] = p.at(0, -2.6); return {x, y, z: floor(x, y), face: p.clerk[3]}; }
