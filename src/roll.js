// How a car gathers speed, brakes and turns: numbers alone, so that node can try them.
// Metres, seconds, radians. AXLES: between the axles; LOCK: front wheels at full lock; GRIP: sideways acceleration a bend may ask for.
const AXLES = 2.33, LOCK = .6, GRIP = 6.5, RIDE = 17, RUSH = 24, BACK = 4;
const ramp = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/* One step of a car {x, y, face, speed, wheel}: `wheel` is the angle of the front wheels, positive to the left; fw, sd in -1..1; slope along the way.
   Returns the new speed, wheel and the turn of the body. */
export function roll({speed, wheel}, dt, {fw, sd, quick}, slope = 0) {
  const v = Math.abs(speed), top = (quick ? RUSH : RIDE) * (1 - .45 * ramp(.1, .5, slope));
  let to = speed; if (fw > 0) to += (speed < 0 ? 9 : Math.max(-6, Math.min(4.5, (top * fw - speed) * .7))) * dt; else if (fw < 0) to = speed > .3 ? Math.max(0, speed - 9 * dt) : Math.max(-BACK, speed + 2.5 * fw * dt); else to = Math.sign(speed) * Math.max(0, v - (.6 + .12 * v) * dt);
  // At speed the wheels turn no further than the tyres hold.
  const lock = Math.min(LOCK, Math.atan(GRIP * AXLES / Math.max(.1, v * v))), turned = wheel + (-sd * lock - wheel) * Math.min(1, 7 * dt);
  return {speed: to, wheel: turned, turn: to * Math.tan(turned) / AXLES * dt};
}
