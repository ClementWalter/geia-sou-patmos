// Tables of the cafes: one sits on a chair, orders from it, and the waiter of that house walks over. One way of moving, `sit`, for them all.
import {ways, take} from './ways.js';
import {walkTo, people as villagers} from './people.js';
import {offer, talk, talking, pocket} from './actions.js';
import {get} from './get.js';
import {V, blocked} from './world.js';

// Metres from the floor to the seat of a chair; from its middle to where one stands up beside or behind it.
const CHAIR = .475, BESIDE = .75;
// Where one gets up to: where one came from, or else the nearest free place round the chair.
function up(me) {
  const c = Math.cos(me.face), s = Math.sin(me.face), round = [[1, 0], [-1, 0], [0, -1], [.8, -.8], [-.8, -.8]].map(([u, v]) => ({...from, x: me.x + BESIDE * (c * u - s * v), y: me.y + BESIDE * (s * u + c * v), yaw: me.yaw, face: me.face}));
  return [from, ...round].find(p => Math.hypot(p.x - me.x, p.y - me.y) > .5 && !blocked(p.x, p.y, me.z, .25)) ?? from;
}
// `house` is what the one sat at does when its guest leaves, `rest` what it does while they sit.
let from = null, house = null, rest = null, words = null;
// What stands before the guest: {id, left, show, root}, or null.
let plate = null;
export const plated = id => plate?.id === id && plate.left > 0;
// Takes a slice of the thing `id` off the plate; how many are left, 0 too when it is not served on one.
export function slice(id) { if (!plated(id)) return 0; plate.show(--plate.left); return plate.left; }

/* Gives a house its chairs and its waiter. `id` names the waiter among the people; `count` chairs;
   `plan()` is {seats: [x, y, z, heading of the sitter], waiter: [x, y, z, heading], round(k): the way to chair k} or null before the house stands.
   `dish`, if any: {id of the thing in the pocket, count of its slices, high: metres of the table top, far: metres from the guest, build: () => {root, show(n)}}, laid in the `scene`.
   A way of more than three points starts out of sight: the waiter is put at its third point and walks the rest. */
export function tables(me, {id, count, plan, dish}, scene) {
  words ??= get('data/people.json').then(r => r.json()).catch(e => (console.warn('no waiter', e.message), null));
  let people = null, chair = 0, served = null, to = -1, trip = 0, arrived = -1, spoken = false;
  words.then(all => { people = all; });
  ways.sit ??= {eye: 1.15, back: () => .6, pose: 'sit', high: CHAIR, seat: [0, 0, 0], out: 'do_stand', home: () => from, step() { rest?.(); return 0; }, leave() {
    Object.assign(me, up(me)); take(me, null); house?.(); house = rest = null; return true;
  }};
  // The waiter goes from point to point; a later order of the walk drops the rest of an earlier one.
  const walk = async (way, last) => {
    const mine = ++trip;
    for (const [i, [x, y]] of way.entries()) { if (mine !== trip) return; await walkTo(id, x, y, i < way.length - 1 ? plan().waiter[3] : last(x, y)); }
  };
  // Back to their place once they have spoken or the guest has left: nobody stands over the meal.
  const back = () => { if (!served) return; const [x, y, , a] = plan().waiter; walk([...served.slice(0, -1).reverse(), [x, y]], () => a); served = null; };
  // The dish stands on the table from the order until the guest leaves, who takes nothing of it along.
  let made = null;
  const lay = () => { made ??= dish.build(); if (!made.root.parent) scene.add(made.root); plate = {id: dish.id, left: dish.count, ...made}; plate.show(plate.left); made.root.position.copy(V(me.x - Math.sin(me.face) * dish.far, me.y + Math.cos(me.face) * dish.far, me.z + dish.high)); made.root.rotation.y = me.face; made.root.visible = true; };
  const clear = () => { if (!plate) return; plate.root.visible = false; if (plate.left) pocket.take(plate.id); plate = null; };
  const leaving = () => { clear(); back(); };
  const idle = () => { if (dish && pocket.has(dish.id) && !plated(dish.id)) lay(); if (spoken && !talking()) { spoken = false; back(); } };
  const face = (tx, ty) => (x, y) => Math.atan2(x - tx, ty - y);
  for (let k = 0; k < count; k++) offer({at: () => plan()?.seats[k]?.slice(0, 3) ?? null, reach: 1.3, high: 1.2, verb: 'do_sit', when: () => !me.air && me.swim < .3, act: () => {
    const [x, y, z, a] = plan().seats[k]; from = {x: me.x, y: me.y, z: me.z, yaw: me.yaw, face: me.face}; chair = k; house = leaving; rest = idle; spoken = false; take(me, 'sit'); Object.assign(me, {x, y, z, face: a, yaw: a});
  }});
  // The waiter speaks once at the table.
  const serve = async () => {
    if (!served || to !== chair) {
      to = chair; served = plan().round(chair); const out = served.length > 3, [x, y] = served[2];
      if (out) Object.assign(villagers.get(id) ?? {}, {x, y});
      await walk(out ? served.slice(3) : served, face(me.x, me.y)); arrived = trip;
    }
    if (me.way === 'sit' && house === leaving && arrived === trip) { talk(id, people[id]); spoken = true; }
  };
  offer({at: () => [me.x - Math.sin(me.face) * .5, me.y + Math.cos(me.face) * .5, me.z], reach: 1, mark: false, in: ['sit'], verb: 'do_talkWaiter', when: () => house === leaving && !!people, act: serve});
}
