// Physics of a boat under way: thrust, rudder, drift, shores that stop it, waves that rock it. Metres, seconds, radians; no scene, no map.
// `sea` tells the boat its world: open(x, y): may a hull be there; stand(x, y): height a walker would stand at, or null.

// Open fishing boat: half length, half beam, top speed ahead (m/s), thrust (m/s2), share of both astern, tightest turn (m).
export const SKIFF = {l: 2.7, w: 1, top: 6, push: 1.5, astern: .35, turn: 7};
// `a`: heading of the bow, from east to north; vx, vy: way over the ground; spin: rad/s; gas and helm follow the hand with a delay.
export const launch = (make, x, y, a) => ({make, x, y, a, vx: 0, vy: 0, spin: 0, gas: 0, helm: 0, lean: 0, squat: 0});

// Points of the outline, bow first: [ahead, to port], as shares of half length and half beam.
const RIM = [[1, 0], [.6, .75], [.6, -.75], [0, 1], [0, -1], [-.6, .9], [-.6, -.9], [-1, 0]];
export const rim = ({make: {l, w}}, x, y, a) => RIM.map(([u, v]) => [x + u * l * Math.cos(a) - v * w * Math.sin(a), y + u * l * Math.sin(a) + v * w * Math.cos(a)]);
export const fits = (b, sea, x = b.x, y = b.y, a = b.a) => rim(b, x, y, a).every(([p, q]) => sea.open(p, q));
// Speed ahead, negative astern.
export const way = b => b.vx * Math.cos(b.a) + b.vy * Math.sin(b.a);

const TICK = 1 / 60, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function tick(b, gas, helm, dt, sea) {
  const {top, push, astern, turn} = b.make, c = Math.cos(b.a), s = Math.sin(b.a); let ahead = way(b), side = b.vy * c - b.vx * s;
  b.gas += (gas - b.gas) * Math.min(1, 2.5 * dt); b.helm += (helm - b.helm) * Math.min(1, 4 * dt);
  // Drag grows with the square of the speed, with a little at rest so that the boat comes to a stop.
  const force = b.gas * push * (b.gas < 0 ? astern : 1), before = ahead; ahead += (force - push * ahead * Math.abs(ahead) / (top * top) * (ahead < 0 ? 1 / astern : 1) - .12 * ahead * (1 - Math.abs(b.gas))) * dt;
  // The keel holds the hull to its course, slipping a little in a turn.
  side *= Math.exp(-1.6 * dt);
  // A rudder needs water flowing past it: way, or the wash of the propeller.
  const flow = ahead + .9 * Math.max(0, b.gas), want = -b.helm * clamp(flow / turn, -.75, .75); b.spin += (want - b.spin) * Math.min(1, 2.2 * dt);
  b.vx = ahead * c - side * s; b.vy = ahead * s + side * c;
  // Whole step, else along the obstacle, else the turn alone; what is stopped gives a little back.
  const X = b.x + b.vx * dt, Y = b.y + b.vy * dt, A = b.a + b.spin * dt; let hit = false;
  if (fits(b, sea, X, Y, A)) { b.x = X; b.y = Y; b.a = A; } else {
    hit = true;
    if (fits(b, sea, b.x, b.y, A)) b.a = A; else b.spin *= -.2;
    if (!fits(b, sea, X, Y, b.a)) { if (fits(b, sea, X, b.y, b.a)) { b.x = X; b.vy *= -.15; b.vx *= .985; } else if (fits(b, sea, b.x, Y, b.a)) { b.y = Y; b.vx *= -.15; b.vy *= .985; } else { b.vx *= -.15; b.vy *= -.15; } } else { b.x = X; b.y = Y; }
  }
  b.a = Math.atan2(Math.sin(b.a), Math.cos(b.a));
  // Heels out of the turn, lifts its bow under thrust.
  b.lean += (clamp(.035 * b.spin * Math.abs(ahead), -.16, .16) - b.lean) * Math.min(1, 3 * dt); b.squat += (.055 * clamp((ahead - before) / dt / push, -1, 1) + .035 * ahead / top - b.squat) * Math.min(1, 3 * dt);
  return hit;
}
/* Moves the boat for `dt` seconds, whatever the frame rate. gas: -1 to 1, helm: -1 (port) to 1 (starboard). Returns the speed at which it struck something, or 0. */
export function sail(b, {gas = 0, helm = 0}, dt, sea) {
  let blow = 0, left = Math.min(dt, .25); b.rest = (b.rest || 0) + left;
  while (b.rest >= TICK) { const speed = Math.hypot(b.vx, b.vy); if (tick(b, clamp(gas, -1, 1), clamp(helm, -1, 1), TICK, sea)) blow = Math.max(blow, speed); b.rest -= TICK; }
  return blow;
}

// Trains of waves: direction, length (m), height (m) at full swell, speed (m/s).
const TRAINS = [[-1.45, 17, .22, 5.2], [-1.1, 9, .1, 3.7], [-2, 5.3, .05, 2.9]];
export const wave = (x, y, t, swell) => TRAINS.reduce((z, [a, long, high, fast]) => z + (.12 + .88 * swell) * high * Math.sin(2 * Math.PI * ((x * Math.cos(a) + y * Math.sin(a) - fast * t) / long)), 0);
// How the hull lies on the waves: height over still water, bow up, and roll to port up, in radians.
export function float(b, t, swell) {
  const {l, w} = b.make, c = Math.cos(b.a), s = Math.sin(b.a), at = (u, v) => wave(b.x + u * c - v * s, b.y + u * s + v * c, t, swell), bow = at(.7 * l, 0), aft = at(-.7 * l, 0), port = at(0, w), starboard = at(0, -w);
  return {z: (bow + aft + port + starboard) / 4, pitch: Math.atan2(bow - aft, 1.4 * l) + b.squat, roll: Math.atan2(port - starboard, 2 * w) + b.lean};
}

// Directions round the hull, those abeam first, the ends last.
const ROUND = Array.from({length: 24}, (_, k) => k * Math.PI / 12).sort((p, q) => Math.abs(Math.cos(p)) - Math.abs(Math.cos(q)));
// Least metres between the hull and where one steps ashore: more than half the width of a walker.
const CLEAR = .45;
/* Where one steps ashore: the nearest firm spot within `reach` metres of the side, clear of `box`, the half length and half beam that stop a walker, or null while the boat has way on, or lies in the open. */
export function ashore(b, sea, box = b.make, reach = 1.8) {
  if (Math.hypot(b.vx, b.vy) > .9) return null;
  for (let r = .5; r <= reach; r += .3) for (const q of ROUND) {
    const u = (b.make.l + r) * Math.cos(q), v = (b.make.w + r) * Math.sin(q);
    // The hull stops a walker as a box, whose corners stand out of this round.
    if (Math.hypot(Math.max(0, Math.abs(u) - box.l), Math.max(0, Math.abs(v) - box.w)) < CLEAR) continue;
    const x = b.x + u * Math.cos(b.a) - v * Math.sin(b.a), y = b.y + u * Math.sin(b.a) + v * Math.cos(b.a), z = sea.stand(x, y); if (z !== null) return [x, y, z];
  }
  return null;
}
