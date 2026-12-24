// What the walker carries, seen in the hands while on foot: a gyros or a freddo in the right one, the ferry ticket or a second thing in the left; the arm goes up to eat, and shows the ticket at the gangway.
import * as THREE from 'three';
import {avatar} from './figure.js';
import {pocket} from './actions.js';
import {plated} from './table.js';
import {sliceParts} from './grikos/pizza.js';
import {ball, cast, coat} from './solids.js';
import {B3, CY} from './parts.js';
import {BERTH, world} from './voyage.js';
import {FOOT} from './ferry.js';

// Models stand upright, their middle where the fingers close; metres. Parts: [geometry, color, finish, x, y, z].
const MODELS = {
  gyros: [[CY(.047, .018, .12), 0xf1ece0, 'matte', 0, -.01, 0], [CY(.052, .047, .035), 0xd6a65c, 'matte', 0, .06, 0], [ball(.022), 0xb8321f, 'matte', .018, .082, 0], [ball(.022), 0x5f8a2c, 'matte', -.018, .08, .012],
    [B3(.012, .065, .012), 0xe8c04a, 'matte', 0, .095, -.018], [B3(.012, .055, .012), 0xe8c04a, 'matte', .008, .09, .02]],
  pizza: sliceParts(1, true).map(([g, c, f, x, y, z, ...turn]) => [g, c, f, x, y + .025, z, ...turn]),
  coffee: [[CY(.04, .03, .12), 0x5a3418, 'gelcoat', 0, .02, 0], [CY(.041, .04, .025), 0xd9bd93, 'gelcoat', 0, .09, 0], [CY(.043, .043, .008), 0xf4f2ec, 'gelcoat', 0, .107, 0], [B3(.007, .09, .007), 0x17181a, 'matte', .012, .15, 0]],
  ticket: [[B3(.15, .075, .004), 0xf3ead2, 'matte', 0, .045, 0], [B3(.15, .018, .006), 0x2f5876, 'matte', 0, .068, 0]],
};
// Seconds the arm stays at the mouth; metres from the foot of the gangway within which the ticket is held out.
const BITE = 1.4, NEAR = 4.5;
const GANGWAY = world(BERTH, [FOOT[0], FOOT[1] + 1]), AT = new THREE.Vector3();
const things = {}, pose = {r: 0, l: 0, sip: 0, shown: 0};
let bitten = null, left = 0, held = {right: null, left: null};
export function buildHeld(scene) {
  for (const [id, parts] of Object.entries(MODELS)) { const m = things[id] = new THREE.Mesh(cast(parts), coat); m.name = 'held-' + id; m.castShadow = true; m.visible = false; scene.add(m); }
}
/* One is eating or drinking the thing `id`. */
export function bite(id) { bitten = id; left = BITE; }
export const biting = () => left > 0;
const free = me => !me.scooter && [null, undefined, 'sit', 'ferry'].includes(me.way) && me.swim < .3;
// What each hand holds and how the arms stand, for the pose of this frame.
export function carry(me, dt) {
  left = Math.max(0, left - dt); if (!left) bitten = null;
  const has = id => pocket.has(id), on = free(me), shown = on && has('ticket') && Math.hypot(me.x - GANGWAY[0], me.y - GANGWAY[1]) < NEAR;
  const food = bitten ?? ['gyros', 'pizza', 'coffee'].find(id => has(id) && !plated(id)) ?? null;
  const other = shown ? 'ticket' : food !== 'coffee' && has('coffee') ? 'coffee' : has('ticket') ? 'ticket' : null;
  held = on ? {right: food, left: other} : {right: null, left: null};
  const to = (key, want) => { pose[key] += (want - pose[key]) * Math.min(1, 7 * dt); };
  to('r', held.right ? 1 : 0); to('l', held.left ? 1 : 0); to('sip', on && bitten ? 1 : 0); to('shown', shown ? 1 : 0);
  return pose;
}
// Sets the things in the hands, once the body stands where it is drawn.
export function drawHeld(me) {
  for (const m of Object.values(things)) m.visible = false;
  if (!avatar.limbs || !avatar.root.visible) return;
  for (const [hand, id] of [['R', held.right], ['L', held.left]]) {
    const m = things[id]; if (!m) continue;
    m.position.copy(avatar.joints[`fingers.${hand}`].getWorldPosition(AT)); m.rotation.y = me.face; m.visible = true;
  }
}
