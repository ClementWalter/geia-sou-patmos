// While someone speaks, the camera steps aside over the walker's shoulder so that the walker does not hide them; it returns after.
import * as THREE from 'three';
import {V, blocked} from './world.js';
import {talker} from './actions.js';
import {people} from './people.js';

// Metres: behind the walker, beside them, above their feet; height of the point of the other looked at, low enough to keep the face above the talk.
const BACK = 1.1, ASIDE = 1.25, UP = 1.75, CHEST = .95;
const AT = new THREE.Vector3(), TO = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
let share = 0, other = null;
// Moves `camera`, already aimed at `me`, towards the view of the talk.
export function talkView(camera, me, dt) {
  const who = people.get(talker()); if (who) other = who;
  share += ((who ? 1 : 0) - share) * Math.min(1, 4 * dt); if (!other || share < 1e-3) return;
  const d = Math.hypot(other.x - me.x, other.y - me.y) || 1, u = (other.x - me.x) / d, v = (other.y - me.y) / d;
  const at = side => [me.x - u * BACK + v * side * ASIDE, me.y - v * BACK - u * side * ASIDE];
  // The right shoulder, or the left where a wall is in the way.
  const [x, y] = blocked(...at(1), me.z + UP, .2, .2) ? at(-1) : at(1);
  camera.position.lerp(AT.copy(V(x, y, me.z + UP)), share);
  M.lookAt(camera.position, TO.copy(V(other.x, other.y, other.z + CHEST)), camera.up); camera.quaternion.slerp(Q.setFromRotationMatrix(M), share);
}
