// How the player moves: on foot (`me.way` null), or by one of the ways registered here. Walk, camera, keys, prompt and saved game all ask this one place.
//
// A way is {
//   step(me, dt, {fw, sd, quick}) -> pace: moves the player and sets me.z itself; without it the player stays where they are,
//   eye: height the camera looks at, back: (me) => metres added behind,
//   pose: 'ride' | 'sit' | 'stand' | 'hidden', seat: [right, up, back] of the body from me.x, me.y, me.z,
//   bars(x, y): whether something it carries along, a mast or a cabin, stands in the way of the eye there,
//   steer: true when it has a speed to show and is driven,
//   leave(me): gets off, true when done; out: key of the words of the prompt, slow: speed under which one may get off,
//   berth(x, y): the nearest place it can be set down at by the map, when not every place will do,
//   stuck(): says why one cannot get off here, when `leave` is not there,
//   high: height of the seat above the floor at me.z, for the pose 'sit',
//   draw(me, dt): places its own model, home(me) -> {x, y, yaw}: where a saved game starts again on foot
// }
export const ways = {};
export const wayOf = me => ways[me.way] ?? null;
export const steering = me => !!wayOf(me)?.steer;
// Takes a way, or goes back on foot with null.
export function take(me, id) { me.way = id; me.speed = me.vx = me.vy = me.vz = me.lean = 0; me.air = false; }
