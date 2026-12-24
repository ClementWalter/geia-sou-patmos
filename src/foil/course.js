// The round of buoys off Petra: which comes next, and the time it takes. Metres, seconds; no scene.
// The last buoy is the first again; every stretch can be sailed without a tack.
export const BUOYS = [[10, -3100], [115, -3085], [25, -3165], [112, -3150]], NEAR = 9;
// Metres to sail away from the last buoy before it counts as the first of another round.
const AGAIN = 30;
// Middle of the water's edge where one sets off, and metres round it, and off the line of the round, that no hull may lie in.
export const EDGE = [-75, -3042], FREE = 250, ASIDE = 40;
const toLine = (x, y, [a, b], [c, d]) => { const t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); return Math.hypot(x - a - t * (c - a), y - b - t * (d - b)); };
// Metres a hull at x, y lies beyond that water; negative inside it.
export const clearOf = (x, y) => Math.min(Math.hypot(x - EDGE[0], y - EDGE[1]) - FREE, ...BUOYS.map((p, k) => toLine(x, y, p, BUOYS[(k + 1) % BUOYS.length]) - ASIDE));
export const fresh = () => ({next: 0, since: null, time: null, here: false});
/* Follows a board at x, y at time t. Returns 'start', 'buoy', 'end' as it rounds one, else null. */
export function follow(r, x, y, t) {
  const [bx, by] = BUOYS[r.next % BUOYS.length], off = Math.hypot(x - bx, y - by); if (off > AGAIN) r.here = false; if (off > NEAR || r.here) return null;
  if (r.next === 0) { r.since = t; r.next = 1; r.time = null; return 'start'; }
  if (r.next === BUOYS.length) { r.time = t - r.since; r.next = 0; r.since = null; r.here = true; return 'end'; }
  r.next++; return 'buoy';
}
