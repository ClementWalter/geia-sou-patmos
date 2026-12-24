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
  p.things = {counter: [-.9, 1.2, 6, 6.55, 1.02], scooters: [-3.2, -1.4, 1.2, 5.2, 1.1], shelf: [1.4, 1.8, .9, 5.3, 2.3], pot: [.55, .95, -.7, -.3, .3]};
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
/* Where one stands in the street before the door of the room `name`, facing away from it. */
export function before(name, floor) { const p = PLANS[name], [x, y] = p.at(0, -2.6); return {x, y, z: floor(x, y), face: p.clerk[3]}; }
