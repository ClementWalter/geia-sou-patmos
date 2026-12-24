// A trip on the Laertis: Sarantis on the quay, aboard at his word, on foot or seated on the deck while he steers and tells each place, ashore at any time.
import {V, addSolid, clock, ready, WATER} from '../world.js';
import {Wake} from '../wake.js';
import {offer, deeds} from '../actions.js';
import {own} from '../language.js';
import {ways, take} from '../ways.js';
import {stand, people} from '../people.js';
import {get} from '../get.js';
import {dim} from '../veil.js';
import * as later from '../later.js';
import {ship} from './laertis.js';
import {BERTH, DECK, LONG, sailing, legAt, starts, moment, veil, pace, world} from './tour.js';

// Seconds the dark may last beyond its own, for the ground of the next stretch; seconds of the one that covers going ashore.
const HOLD = 4, COVER = 1;
// Where one sits: on the starboard edge of the cabin top, ahead of its cushion, feet on the deck, the coast before one and the boom well inboard. Metres ahead of the middle of the boat and to port; height of the deck there over the middle of the boat, and of the cabin top over that deck.
const SEAT = [.45, -.86], TREAD = .027, HIGH = .561;
// What the eye of a seated guest keeps out of: masts and the legs of the crutch at its height, as [ahead, to port], EYE metres round them, and all aft of the front of the wheelhouse.
const POSTS = [[1.6, 0], [-4.65, 0], [-1.65, .23], [-1.65, -.23]], EYE = .5, CABIN = -1.9;
// How the hull rides at t seconds, and all who are on it.
const bob = t => .04 * Math.sin(t * 1.3);
const trail = new Wake(1.9, 1.4, 90, 1), HALF = Math.PI / 2;
let walker = null, tell = () => {}, lift = () => {}, left = null, sitting = false, told = 0, landed = -1e9;
const since = () => left === null ? 0 : clock.value - left, name = () => own(people.get('sarantis').person.name);

// Places the boat, its wake, its captain and the dark for the time it is, and tells his word at each place.
export function sailLaertis() {
  const {boat, quay} = ship; if (!boat) return; if (left !== null && walker?.way !== 'laertis') left = null;
  const captain = people.get('sarantis'), t = since(), out = left !== null && t < LONG;
  const dark = Math.max(left === null ? 0 : veil(t), Math.min(1, 1 - (clock.value - landed) / COVER)); dim('laertis', Math.max(0, dark));
  if (out !== !!boat.userData.out) { boat.userData.out = out; quay.visible = !out; if (out) lift(ship.solid); else addSolid(ship.solid, ship.high); }
  if (left === null) { trail.fade(clock.value); if (boat.userData.sailed) { boat.userData.sailed = false; boat.position.copy(V(BERTH.x, BERTH.y, WATER)); boat.rotation.y = BERTH.a; if (captain) Object.assign(captain, captain.ashore, {busy: false}); } return; }
  const p = sailing(t); boat.userData.sailed = true; boat.position.copy(V(p.x, p.y, WATER + bob(t))); boat.rotation.y = p.a; trail.follow(...world(p, [-6, 0]), p.a, p.v, clock.value);
  if (!captain) return; const [x, y] = world(p, ship.wheel); Object.assign(captain, {x, y, z: WATER + bob(t) + ship.floor(ship.wheel[0]), a: p.a - HALF, busy: out});
  const words = captain.person.tour; if (told < words.length && t >= moment(words[told])) tell(name(), own(words[told++].line));
}

/* Stands Sarantis on the quay and lets `me` go with him; `ground(x, y)` is the height a walker stands at, `say(title, text)` shows a word, `lifts(pts)` takes a solid away, `settle(x, y)` builds at once what stands around a spot. */
export async function laertisTrips(me, ground, say, lifts, settle) {
  walker = me; tell = say; lift = lifts;
  const person = (await (await get('data/people.json')).json()).sarantis, p = stand(ship.boat.parent, 'sarantis', person, ship.look, person);
  if (p) Object.assign(p, {person, z: ship.shore, ashore: {x: p.x, y: p.y, z: ship.shore, a: p.a}});
  const foot = () => { const [x, y] = world(BERTH, [ship.foot[0] - .3, -ship.foot[1]]); return [x, y, ground(x, y)]; };
  let spot = DECK.start, bow = BERTH.a, leg = 0, held = 0;
  const place = () => { const s = sailing(since()); [me.x, me.y] = world(s, sitting ? SEAT : spot); me.z = WATER + bob(since()) + (sitting ? ship.floor(0) + TREAD : ship.floor(spot[0])); const d = Math.atan2(Math.sin(s.a - bow), Math.cos(s.a - bow)); me.yaw += d; me.face += d; bow = s.a; };
  // The next stretch is made ready beside the frames, and whole in the dark that opens it, which lasts until its ground is there.
  const prepare = dt => {
    const now = legAt(since()), next = starts[now + 1]; if (now !== leg) { leg = now; held = 0; place(); settle(me.x, me.y); }
    if (since() - starts[leg] < .1 && leg && held < HOLD && !ready(me.x, me.y)) { left += dt; held += dt; }
    if (next !== undefined) { const to = sailing(next); later.some(1, to.x, to.y); }
  };
  // Up from the seat, on the deck before it.
  const rise = () => { sitting = false; spot = [SEAT[0], -1.35]; me.vx = me.vy = 0; };
  ways.laertis = {
    bars(x, y) {
      if (!sitting) return false; const p = sailing(since()), c = Math.cos(p.a), s = Math.sin(p.a), u = (x - p.x) * c + (y - p.y) * s, v = (y - p.y) * c - (x - p.x) * s;
      return u < CABIN && Math.abs(v) < 1.3 || POSTS.some(([a, b]) => Math.hypot(u - a, v - b) < EYE);
    },
    // Seated, the eye comes close, ahead of the wheelhouse and its mast.
    high: HIGH, get eye() { return sitting ? 1.05 : 1.6; }, back: () => sitting ? 1.6 - me.dist : 0, get out() { return since() < LONG ? 'do_laertisOff' : 'do_boatOff'; }, get pose() { return sitting ? 'sit' : 'stand'; }, seat: [0, 0, 0],
    step(_, dt, {fw, sd, quick}) {
      if (sitting && (fw || sd)) rise();
      prepare(dt); sailLaertis(); place(); if (sitting) return 0;
      const k = 1 - Math.exp(-9 * dt), top = quick ? 2.4 : 1.3, wx = (-Math.sin(me.yaw) * fw + Math.cos(me.yaw) * sd) * top, wy = (Math.cos(me.yaw) * fw + Math.sin(me.yaw) * sd) * top; me.vx += (wx - me.vx) * k; me.vy += (wy - me.vy) * k;
      const c = Math.cos(bow), s = Math.sin(bow), was = spot; spot = pace(was, (me.vx * c + me.vy * s) * dt, (me.vy * c - me.vx * s) * dt); const v = Math.hypot(spot[0] - was[0], spot[1] - was[1]) / Math.max(dt, 1e-6);
      if (v > .15) { const want = Math.atan2(-me.vx, me.vy); me.face += Math.atan2(Math.sin(want - me.face), Math.cos(want - me.face)) * Math.min(1, 10 * dt); } me.phase += v * dt * 4.1; place(); return v;
    },
    // At any time: the trip is cut short and the walker stands on the quay again.
    leave() { const [x, y, z] = foot(), far = since() < LONG; left = null; sitting = false; take(me, null); Object.assign(me, {x, y, z, face: 0, yaw: 0}); if (far) { landed = clock.value; settle(x, y); } sailLaertis(); return true; },
    home: () => { const [x, y] = foot(); return {x, y, yaw: 0}; },
  };
  deeds.laertisAboard = () => { left = clock.value; told = leg = held = 0; sitting = false; spot = DECK.start; bow = BERTH.a; take(me, 'laertis'); me.face = me.yaw = BERTH.a - HALF; place(); };
  offer({at: () => sitting ? [me.x, me.y, me.z] : [...world(sailing(since()), SEAT), me.z], reach: 2.6, mark: true, in: ['laertis'], verb: () => sitting ? 'do_stand' : 'do_sit', act() { if (sitting) rise(); else { /* Seated one faces the coast, and looks ahead along it. */ sitting = true; me.face = bow - 2 * HALF; me.yaw = bow - HALF - .9; } place(); }});
}
