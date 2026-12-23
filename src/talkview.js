// While someone speaks, the camera steps aside over the walker's shoulder so that the walker does not hide them; it returns after.
import * as THREE from 'three';
import {V, blocked} from './world.js';
import {talker} from './actions.js';
import {people} from './people.js';
import {shoulder} from './shoulder.js';

// Metres above the feet: of the camera, and of the point of the other looked at, low enough to keep the face above the talk.
const UP = 1.75, CHEST = .95;
const AT = new THREE.Vector3(), TO = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
let share = 0, other = null, spot = null;
// Moves `camera`, already aimed at `me`, towards the view of the talk.
export function talkView(camera, me, dt) {
  const who = people.get(talker()), free = (x, y) => !blocked(x, y, me.z + UP, .2, .2), found = who && shoulder(me, who, free);
  // Where no shoulder is free the ordinary view stays.
  if (found) { other = who; spot = found; }
  share += ((found ? 1 : 0) - share) * Math.min(1, 4 * dt); if (!spot || share < 1e-3) return;
  const [x, y] = spot;
  camera.position.lerp(AT.copy(V(x, y, me.z + UP)), share);
  M.lookAt(camera.position, TO.copy(V(other.x, other.y, other.z + CHEST)), camera.up); camera.quaternion.slerp(Q.setFromRotationMatrix(M), share);
}
