// Wing foil: wind, speed, the board that rises on its foil, turns, jumps and falls. Metres, seconds, radians; no scene, no map.
// `sea.open(x, y)` tells whether the board may be there. Headings go from east to north.

// The wind of the island in summer: from the north, a little west; m/s.
export const WIND = {from: 1.75, force: 8};
// Within CLOSE of the wind nothing pulls; the pull is whole across it, and least right before it.
const CLOSE = Math.PI / 4;
// Top speed with the board in the water and on its foil; speeds at which it rises, comes down and lets the rider stand.
const PLOUGH = 6.4, FLIGHT = 12, RISE = 5, SINK = 3.8, STAND = 1.6;
// Height of the flight, seconds in the water after a fall, seconds the wing takes from hand to hand.
export const HIGH = .6, SPLASH = 2, PASS = .8;
const PUMP = {gain: 1.3, rest: .7}, HOP = 3.4, FALLING = 7;
// Seconds of a full turn at speed before the board skids, longer than a gybe; how fast a skid eats the speed (m/s2), and the seconds of it that throw a rider who began the turn faster than FAST (m/s); seconds of a turn in the air that spoil a landing.
const EDGE = 3.2, SCRUB = 2.4, LATE = 1.2, FAST = 11, TWIST = .6;
// Seconds too close to the wind, the wing open and slower than SLACK (m/s), before the board bears away by itself; how fast it turns (rad/s), and the pull it turns to.
const LUFF = .5, AWAY = .7, DRAWS = .9, SLACK = 2.6;
const TICK = 1 / 60, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), bend = a => Math.atan2(Math.sin(a), Math.cos(a));

// Angle of a heading to the eye of the wind: 0 straight into it, positive with the wind coming over the right side.
export const toWind = (a, wind = WIND) => bend(a - wind.from);
// Share of the full pull for an angle to the wind.
export function pull(off) {
  const d = Math.abs(off); if (d <= CLOSE) return 0; const s = clamp((d - CLOSE) / (Math.PI / 2 - CLOSE), 0, 1);
  return d < Math.PI / 2 ? s * (2 - s) : 1 - .4 * ((d - Math.PI / 2) / (Math.PI / 2)) ** 2;
}
export const launch = (x, y, a) => { const side = toWind(a) > 0 ? -1 : 1; return {x, y, a: bend(a), v: 0, sheet: 0, lean: 0, high: 0, hop: 0, rise: 0, flying: false, side, from: side, pass: 1, down: 0, tired: 0, carve: 0, twist: 0, back: null, rest: 0, luff: 0, bear: false, skid: false, entry: 0, why: null}; };
// What the rider is doing: 'fall', 'fly', 'stand' or 'kneel'.
export const stance = b => b.down > 0 ? 'fall' : b.flying || b.hop > 0 ? 'fly' : b.v > STAND ? 'stand' : 'kneel';
// Side of the wing, -1 left to 1 right of the way, moving over while it passes from hand to hand.
export const wingAt = b => b.from + (b.side - b.from) * b.pass * b.pass * (3 - 2 * b.pass);
// `why`: what threw the rider: 'turn', 'landing' or 'struck'.
const fall = (b, why) => { Object.assign(b, {why, luff: 0, bear: false, skid: false, down: SPLASH, v: 0, hop: 0, rise: 0, flying: false, carve: 0, twist: 0, back: null}); };
// Metres of water the board and its wing need on every side, and how fast one is thrown back (m/s).
const ROOM = 2.5, THROWN = 7, ROUND = Array.from({length: 24}, (_, k) => k * Math.PI / 12);
const roomy = (sea, x, y) => sea.open(x, y) && ROUND.every(a => sea.open(x + ROOM * Math.cos(a), y + ROOM * Math.sin(a)));
// Where one who ran into something comes up again: a few metres back, facing the most open water where the wind lifts the board again; null when there is none.
function clear(b, sea, wind) {
  for (const d of [5, 7, 9, 12, 3]) for (const q of [...ROUND].sort((p, q) => Math.abs(bend(p)) - Math.abs(bend(q)))) {
    const x = b.x - d * Math.cos(b.a + q), y = b.y - d * Math.sin(b.a + q); if (!roomy(sea, x, y)) continue;
    const far = a => { let m = 0; while (m < 90 && sea.open(x + m * Math.cos(a), y + m * Math.sin(a))) m += 3; return m; }, worth = a => (pull(toWind(a, wind)) < .9 ? -200 : 0) + far(a) - 5 * Math.abs(bend(a - b.a));
    return {x, y, a: ROUND.map(a => bend(b.a + a)).reduce((p, q) => worth(q) > worth(p) ? q : p)};
  }
  return null;
}
const strike = (b, sea, wind) => { const to = clear(b, sea, wind); fall(b, 'struck'); b.back = to; };

/* The key of the hands: a pump in the water, a jump on the foil. Returns 'pump', 'jump' or null. */
export function heave(b) {
  if (b.down > 0 || b.hop > 0 || b.tired > 0) return null; b.tired = PUMP.rest;
  if (b.flying) { b.rise = HOP; b.hop = 1e-3; return 'jump'; }
  if (b.v < STAND) return null; b.v = Math.min(RISE + .6, b.v + PUMP.gain); return 'pump';
}

function drift(b, dt) {
  const {x, y, a} = b.back, dx = x - b.x, dy = y - b.y, left = Math.hypot(dx, dy), k = left > THROWN * dt ? THROWN * dt / left : 1; b.x += dx * k; b.y += dy * k; b.a = bend(b.a + bend(a - b.a) * Math.min(1, 3.5 * dt));
  if (b.down === 0) Object.assign(b, {x, y, a, back: null});
}
// With the wing open, no hand on the turn and hardly any way on, the board turns from the wind until the wing draws.
function luff(b, open, helm, off, dt) {
  const weak = open > .3 && Math.abs(helm) < .1 && !b.flying && !b.hop; if (!weak || Math.abs(off) > Math.PI / 2 || pull(off) >= DRAWS) { b.luff = 0; b.bear = false; return; }
  b.luff = b.v < SLACK ? b.luff + dt : 0; if (b.luff > LUFF) b.bear = true; if (b.bear) b.a = bend(b.a + (off < 0 ? -1 : 1) * AWAY * dt);
}
function tick(b, open, helm, sea, wind) {
  const dt = TICK; b.tired = Math.max(0, b.tired - dt);
  if (b.down > 0) { b.down = Math.max(0, b.down - dt); b.high = Math.max(0, b.high - 3 * dt); b.lean *= 1 - 5 * dt; b.sheet = 0; if (b.back) drift(b, dt); return; }
  const off = toWind(b.a, wind), up = b.hop > 0; b.sheet += (open - b.sheet) * Math.min(1, 3.5 * dt);
  // The wing lies on the lee side; it passes over once the nose is well through the wind, or the stern.
  const side = off > 0 ? -1 : 1, sure = Math.min(Math.abs(off), Math.PI - Math.abs(off)) > .14; b.pass = Math.min(1, b.pass + dt / PASS); if (side !== b.side && sure && b.pass === 1) Object.assign(b, {from: b.side, side, pass: 0});
  if (!up) {
    const force = wind.force / WIND.force, want = Math.max(0, b.sheet) * pull(off) * (b.flying ? FLIGHT : PLOUGH) * force * (b.pass < 1 ? .75 : 1), brake = open < 0 ? 2.2 : 0;
    // It gathers way faster than it loses it: a turn through the wind is made on what is left.
    b.v += ((want - b.v) * (want > b.v ? .55 : b.flying ? .3 : .6) - (b.v > 0 ? brake : 0)) * dt; b.v = Math.max(0, b.v);
    if (b.skid) b.v = Math.max(Math.min(b.v, PLOUGH / 2), b.v - SCRUB * dt);
    if (!b.flying && b.v > RISE) b.flying = true; else if (b.flying && b.v < SINK) b.flying = false;
  }
  // Even at rest the wing turns the board, so that one always gets out of the wind.
  const rate = up ? .5 : b.flying ? 1.15 : .9; b.a = bend(b.a - helm * rate * dt); luff(b, open, helm, off, dt); b.lean += (helm * (b.flying ? .42 : .16) * clamp(b.v / 6, .2, 1) - b.lean) * Math.min(1, 4 * dt);
  // Leant over for too long the board skids, until the hand lets go: it slows down to the water and turns on there. Thrown is only who holds on at the highest speed, or turns hard through most of a jump.
  const hard = !up && Math.abs(helm) > .9; b.carve = hard && (b.skid || b.flying && b.v > 8) ? b.carve + dt : 0; b.skid = b.carve > EDGE; if (b.carve <= dt) b.entry = b.v; if (b.carve > EDGE + LATE && b.entry > FAST) return fall(b, 'turn');
  b.twist = up && Math.abs(helm) > .9 ? b.twist + dt : up ? b.twist : 0;
  if (up) { b.hop += b.rise * dt; b.rise -= FALLING * dt; if (b.hop <= 0) { b.hop = 0; if (b.twist > TWIST) return fall(b, 'landing'); } }
  b.high += ((b.flying ? HIGH : 0) - b.high) * Math.min(1, (b.flying ? 1.8 : 1.3) * dt);
  const c = Math.cos(b.a) * b.v * dt, s = Math.sin(b.a) * b.v * dt;
  if (sea.open(b.x + c, b.y + s)) { b.x += c; b.y += s; return; }
  // A shore stops the board; at speed it throws the rider.
  if (b.v > SINK) return strike(b, sea, wind); if (sea.open(b.x + c, b.y)) b.x += c; else if (sea.open(b.x, b.y + s)) b.y += s; b.v *= .9;
}
/* Moves the board for `dt` seconds, whatever the frame rate. open: 1 sheets in, 0 lets the wing go, -1 brakes; helm: -1 left to 1 right. Returns true when the rider has just fallen. */
export function sail(b, {open = 0, helm = 0}, dt, sea, wind = WIND) {
  const was = b.down; b.rest += Math.min(dt, .25); while (b.rest >= TICK) { tick(b, clamp(open, -1, 1), clamp(helm, -1, 1), sea, wind); b.rest -= TICK; } return b.down > was;
}
