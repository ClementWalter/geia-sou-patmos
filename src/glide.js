// How a car or a scooter that brushes a wall goes on along it: numbers alone, so that node can try them.
// `room(x, y, face)` tells whether the car fits there. Metres, seconds, radians.

// SHALLOW: the widest turn that must open the way, which is that of a wall met at some 33 degrees; ASIDE: the widest angle at which the car slips to the side meanwhile; AHEAD: metres that must be free along it; DRAW: how fast the nose is drawn along (rad/s);
// RUB: share of the speed lost each second; TAIL: metres from the middle to the farthest part that swings out in a turn.
const SHALLOW = .36, ASIDE = .7, AHEAD = 1.5, DRAW = 1.6, RUB = 1.2, TAIL = 1.1, FINE = .04;
const spot = (x, y, a, d) => [x - Math.sin(a) * d, y + Math.cos(a) * d];

/* The car turned by `turn`: where it stands, else pushed aside by what its tail swings out, so that it can steer off a wall it lies along; as it was when neither fits. */
export function turned(c, turn, room) {
  if (!turn) return c; const face = c.face + turn; if (room(c.x, c.y, face)) return {...c, face};
  const out = Math.abs(Math.sin(turn)) * TAIL + .004;
  for (const side of [Math.PI / 2, -Math.PI / 2]) { const [x, y] = spot(c.x, c.y, face + side, out); if (room(x, y, face)) return {...c, x, y, face}; }
  return c;
}
// The least turn, to either side, that opens a free way ahead; null when only a wide one would.
function least(c, room) {
  const free = a => { const to = turned(c, a, room); if (to === c) return false; for (let d = .25; d <= AHEAD; d += .25) if (!room(...spot(to.x, to.y, to.face, d), to.face)) return false; return true; };
  for (let a = FINE / 4; a <= SHALLOW + 1e-6; a += a < FINE ? FINE / 4 : FINE) for (const s of [1, -1]) if (free(s * a)) return s * a;
  return null;
}
/* A car {x, y, face, speed} whose next `d` metres ahead are taken: along the wall when it is met at a shallow angle, else at rest. */
export function glide(c, d, dt, room) {
  // Up to the wall first: its angle is judged from there.
  for (let k = 0, part = d / 2; k < 6; k++, part /= 2) { const [x, y] = spot(c.x, c.y, c.face, part); if (room(x, y, c.face)) { c = {...c, x, y}; d -= part; } }
  const way = least(c, room); if (way === null) return {...c, speed: 0};
  const side = Math.sign(way), to = turned(c, side * Math.min(Math.abs(way), DRAW * dt), room), speed = c.speed * Math.exp(-RUB * dt);
  for (let a = Math.abs(way); a <= ASIDE; a += FINE / 2) { const [x, y] = spot(to.x, to.y, c.face + side * a, d * Math.cos(a)); if (room(x, y, to.face)) return {...to, x, y, speed}; }
  // Held for this step, but for the turn of its nose.
  return to === c ? {...c, speed: 0} : {...to, speed};
}
/* The way along a slanted wall for one on foot who pushes dx, dy into it: the nearest direction that is free, shortened as it turns; null square to the wall. */
export function slide(dx, dy, free) {
  for (const a of [.2, .4, .6, .8, 1, 1.15]) for (const t of [a, -a]) { const c = Math.cos(t), s = Math.sin(t), x = (dx * c - dy * s) * c, y = (dx * s + dy * c) * c; if (free(x, y)) return [x, y]; }
  return null;
}
