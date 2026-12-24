// A trip on the ferry: aboard by the gangway with a ticket, on foot on the open deck while it goes round the bay, ashore again at the quay.
import {blocked, addSolid, clock, V, WATER} from './world.js';
import {offer, pocket, deeds} from './actions.js';
import {ways, take} from './ways.js';
import {Wake} from './wake.js';
import {t} from './language.js';
import {dim} from './veil.js';
import {BERTH, DECK, LONG, sailing, pace, world} from './voyage.js';

// Seconds at the quay once the passenger is aboard, and of the dark that covers a trip cut short.
const WAIT = 12, COVER = 1, HULL = [[-48, -7.8], [28.8, -7.8], [48, 0], [28.8, 7.8], [-48, 7.8]];
// Foot of the gangway on the pier, metres ahead of the middle of the ferry and to port.
export const FOOT = [-14, 12.2];
let ship = null, gangway = null, left = null, landed = -1e9, solid = null, gone = () => false;
const since = () => left === null ? 0 : clock.value - left - WAIT, home = () => since() <= 0 || since() >= LONG;
// A solid of the quay, none while at sea.
function berth(on) { if (on && !solid) { solid = HULL.map(p => world(BERTH, p)); addSolid(solid, 14); } else if (!on && solid) { lift(solid); solid = null; } }
let lift = () => {}; const trail = new Wake(7.4, 3, 60);
// Places the ferry for the time it is.
export function sailFerry() {
  dim('ferry', Math.max(0, Math.min(1, 1 - (clock.value - landed) / COVER)));
  if (!ship || left === null) return trail.fade(clock.value); if (gone()) left = null; const p = sailing(since()); ship.position.copy(V(p.x, p.y, WATER)); ship.rotation.y = p.a; berth(home()); gangway.visible = home(); trail.follow(...world(p, [-44, 0]), p.a, p.v, clock.value); if (since() >= LONG) left = null;
}
/* `group`: the ferry as built; `lifts(pts)` takes a solid away; `say(title, text)` shows a word to the player; `settle(x, y)` builds at once what stands around a spot. */
export function ferryTrips(me, floor, group, lifts, say, settle) {
  ship = group; gangway = group.getObjectByName('gangway'); lift = lifts; gone = () => me.way !== 'ferry'; berth(true); const seat = {at: DECK.start, a: BERTH.a, spot: null};
  // Firm ground at the foot of the gangway.
  const quay = () => { if (seat.spot) return seat.spot; for (let r = 0; r < 5; r += .5) for (const s of [0, 1, -1, 2, -2]) { const [x, y] = world(BERTH, [FOOT[0] + s, FOOT[1] + .6 + r]), z = floor(x, y); if (z > WATER + .6 && z < 2.4 && !blocked(x, y, z, .5)) return seat.spot = [x, y, z]; } return null; };
  const place = () => { const p = sailing(since()); [me.x, me.y] = world(p, seat.at); me.z = WATER + DECK.z; const d = Math.atan2(Math.sin(p.a - seat.a), Math.cos(p.a - seat.a)); me.yaw += d; me.face += d; seat.a = p.a; };
  ways.ferry = {
    eye: 1.6, pose: 'stand', get out() { return home() ? 'do_ferryOff' : 'do_laertisOff'; },
    step(_, dt, {fw, sd, quick}) {
      sailFerry(); place(); const k = 1 - Math.exp(-9 * dt), top = quick ? 3.4 : 1.5, wx = (-Math.sin(me.yaw) * fw + Math.cos(me.yaw) * sd) * top, wy = (Math.cos(me.yaw) * fw + Math.sin(me.yaw) * sd) * top; me.vx += (wx - me.vx) * k; me.vy += (wy - me.vy) * k;
      const c = Math.cos(seat.a), s = Math.sin(seat.a), was = seat.at; seat.at = pace(was, (me.vx * c + me.vy * s) * dt, (me.vy * c - me.vx * s) * dt); const v = Math.hypot(seat.at[0] - was[0], seat.at[1] - was[1]) / Math.max(dt, 1e-6);
      if (v > .15) { const want = Math.atan2(-me.vx, me.vy); me.face += Math.atan2(Math.sin(want - me.face), Math.cos(want - me.face)) * Math.min(1, 10 * dt); } me.phase += v * dt * 4.1; place(); return v;
    },
    // At any time: under way the trip is cut short, and one stands on the quay again.
    get leave() { return quay() ? () => { const [x, y, z] = quay(), far = !home(); if (left !== null && since() <= 0) { left = null; pocket.add('ticket'); } take(me, null); Object.assign(me, {x, y, z, face: BERTH.a, yaw: BERTH.a}); if (far) { landed = clock.value; settle(x, y); } return true; } : undefined; },
    home: () => { const q = quay(); return q && {x: q[0], y: q[1], yaw: BERTH.a}; },
  };
  function board() {
    if (!pocket.take('ticket')) return say(t('needTicket'), ''); left = clock.value; seat.at = DECK.start; seat.a = BERTH.a; take(me, 'ferry'); me.face = me.yaw = BERTH.a - Math.PI / 2; place();
  }
  // The sailor lets one aboard at the end of their words.
  deeds.boardFerry = () => { if (home()) board(); };
  offer({at: () => home() ? quay() : null, reach: 5, verb: 'do_ferryOn', when: () => me.swim < .3 && !me.air, act: board});
}
