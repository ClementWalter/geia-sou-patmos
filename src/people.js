// The staff of the shops: invented people who stand at their place, breathe, turn to whoever comes near and speak with a hand.
import * as THREE from 'three';
import {V, addSolid} from './world.js';
import {newBody, pose} from './figure.js';
import {fading, band} from './fade.js';
import {get} from './get.js';
import {offer, talk, talking} from './actions.js';

// Metres: where a body begins to fade and is gone, where it turns to the walker, where it casts a shadow.
const FADE = [52, 62], HEED = 5, SHADOW = 35;
/* Looks by id of data/people.json, which tells where each stands and what they say; `verb` names the talk in the prompt. shirt, shorts, hair, skin: factors on the walker's own colours; tall: share of the walker's height. */
export const LOOKS = {
  clerk: {verb: 'do_talkClerk', shirt: [.16, .27, .42], shorts: [.55, .62, .78], hair: [1.5, 1.25, 1.05], skin: [.9, .86, .84], tall: .97},
  waiter: {verb: 'do_talkWaiter', shirt: [1, .98, .95], shorts: [.14, .14, .17], hair: [.45, .4, .38], skin: [.95, .9, .86], tall: 1.02},
  seller: {verb: 'do_talkSeller', shirt: [.5, .09, .06], shorts: [.3, .3, .32], hair: [.7, .6, .5], skin: [.82, .74, .7], tall: .94},
  agent: {verb: 'do_talkAgent', shirt: [.55, .7, .9], shorts: [.18, .2, .3], hair: [1.9, 1.8, 1.75], skin: [.98, .93, .9], tall: .99},
  sailor: {verb: 'do_talkSailor', shirt: [.07, .09, .17], shorts: [.12, .13, .18], hair: [.9, .7, .5], skin: [.75, .66, .6], tall: 1.04},
};
// The cloth with each region of the picture in a colour of its own.
function dress({shirt, shorts, hair, skin}) {
  return cloth => {
    const m = cloth.clone(), own = {uShirt: shirt, uShorts: shorts, uHair: hair, uSkin: skin};
    m.onBeforeCompile = s => { for (const k in own) s.uniforms[k] = {value: new THREE.Vector3(...own[k])};
      s.fragmentShader = `uniform vec3 ${Object.keys(own).join(', ')};\n` + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  { vec2 p = vMapUv; if (p.y < .5) diffuseColor.rgb *= p.x < .5 ? uSkin : uShorts; else if (p.x < .25 && p.y > .75) diffuseColor.rgb *= uShirt; else if (p.x > .5 && p.x < .875 && p.y < .875) diffuseColor.rgb *= uHair; }`); };
    m.customProgramCacheKey = () => 'staff'; return fading(m);
  };
}
export const people = new Map();
let floorAt = () => 0, speaker = null;
// Stands a person at a spot, facing `face`: 0 north, positive to the west.
export function stand(scene, id, {x, y, face: a}, {tall = 1, verb, ...look} = LOOKS[id], person = null) {
  const body = newBody(dress(look)); if (!body) return null;
  const z = floorAt(x, y), p = {id, x, y, z, a, face: a, show: 0, slow: 1 + .13 * people.size, body}; body.root.position.copy(V(x, y, z)); body.root.scale.setScalar(tall); body.root.visible = false;
  for (const m of Object.values(body.parts)) band(m, [0, 0], FADE);
  addSolid([[-.24, -.24], [.24, -.24], [.24, .24], [-.24, .24]].map(([u, v]) => [x + u, y + v]), z + 1.8, z - .5); scene.add(body.root); people.set(id, p);
  if (person) offer({at: () => [p.x, p.y, p.z], reach: 3, verb, act: () => { speaker = id; talk(id, person); }}); return p;
}
export async function buildPeople(scene, floor) { floorAt = floor; const all = await (await get('data/people.json')).json(); for (const id in all) if (LOOKS[id] && all[id].x !== undefined) stand(scene, id, all[id], LOOKS[id], all[id]); }
const turnTo = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
// Moves the people within sight of `near`, the walker.
export function livePeople(t, dt, near) {
  const who = talking() ? speaker : null;
  for (const p of people.values()) {
    const away = Math.hypot(p.x - near.x, p.y - near.y), {root, parts} = p.body; root.visible = away < FADE[1]; if (!root.visible) continue;
    const dx = near.x - p.x, dy = near.y - p.y, heed = who === p.id || Math.hypot(dx, dy) < HEED;
    p.face = turnTo(p.face, heed ? Math.atan2(-dx, dy) : p.a, Math.min(1, 3 * dt)); p.show += ((who === p.id ? 1 : 0) - p.show) * Math.min(1, 4 * dt); root.rotation.y = p.face;
    pose(p.body, {phase: 0, pace: 0, run: 0, swim: 0, stroke: 0, air: 0, time: t * p.slow + 7 * p.slow, show: p.show}); for (const m of Object.values(parts)) m.castShadow = away < SHADOW;
  }
}
