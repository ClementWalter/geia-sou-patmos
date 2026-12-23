// Where the camera of a talk stands: over a shoulder of the walker that no wall is in the way of.

// Metres [aside, behind] tried in turn: right, left, shorter ones, and in a lane too narrow for those, beside the head.
const STEPS = [[1.25, 1.1], [-1.25, 1.1], [.7, 1.1], [-.7, 1.1], [.7, .3], [-.7, .3]];
// Points tried on the way from the walker to the camera, as shares of it.
const WAY = [.25, .5, .75, 1];
/* `me` and `other`: {x, y}; `free(x, y)`: whether the camera may pass there. [x, y] of the camera, or null where no step is free. */
export function shoulder(me, other, free) {
  const d = Math.hypot(other.x - me.x, other.y - me.y) || 1, u = (other.x - me.x) / d, v = (other.y - me.y) / d;
  for (const [side, back] of STEPS) {
    const x = me.x - u * back + v * side, y = me.y - v * back - u * side;
    if (WAY.every(t => free(me.x + (x - me.x) * t, me.y + (y - me.y) * t))) return [x, y];
  }
  return null;
}
