// The staff of the shops: invented people who stand at their place, breathe, turn to whoever comes near and speak with a hand.
import * as THREE from 'three';
import {V, addSolid, world} from './world.js';
import {newBody, pose} from './figure.js';
import {fading, band} from './fade.js';
import {get} from './get.js';
import {offer, talk, talking} from './actions.js';

// Metres: where a body begins to fade and is gone, where it turns to the walker, where it casts a shadow.
const FADE = [52, 62], HEED = 5, SHADOW = 35;
/* Looks by id of data/people.json, which tells where each stands and what they say; `verb` names the talk in the prompt. shirt, shorts, hair, skin: factors on the walker's own colours; tall: share of the walker's height. */
export const LOOKS = {
  clerk: {verb: 'do_talkClerk', shirt: [.16, .27, .42], shorts: [.55, .62, .78], hair: [1.5, 1.25, 1.05], skin: [.9, .86, .84], tall: .97},
  camel: {verb: 'do_talkClerk', shirt: [.85, .62, .28], shorts: [.3, .28, .24], hair: [.5, .42, .36], skin: [.82, .72, .66], tall: 1},
  waiter: {verb: 'do_talkWaiter', shirt: [1, .98, .95], shorts: [.14, .14, .17], hair: [.45, .4, .38], skin: [.95, .9, .86], tall: 1.02},
  seller: {verb: 'do_talkSeller', shirt: [.5, .09, .06], shorts: [.3, .3, .32], hair: [.7, .6, .5], skin: [.82, .74, .7], tall: .94},
  agent: {verb: 'do_talkAgent', shirt: [.55, .7, .9], shorts: [.18, .2, .3], hair: [1.9, 1.8, 1.75], skin: [.98, .93, .9], tall: .99},
  sailor: {verb: 'do_talkSailor', shirt: [.07, .09, .17], shorts: [.12, .13, .18], hair: [.9, .7, .5], skin: [.75, .66, .6], tall: 1.04},
  instructor: {verb: 'do_talkInstructor', shirt: [.12, .45, .48], shorts: [.9, .4, .3], hair: [1.6, 1.4, 1], skin: [.8, .68, .6], tall: 1},
  server: {verb: 'do_talkWaiter', shirt: [.12, .13, .15], shorts: [.62, .6, .55], hair: [.6, .45, .35], skin: [.86, .78, .72], tall: .98},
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
// Metres a second of one who walks.
const STRIDE = 1.2;
// What of a person stops the walker: there while they stand at their own place.
const hold = p => { p.solid = [[-.24, -.24], [.24, -.24], [.24, .24], [-.24, .24]].map(([u, v]) => [p.home[0] + u, p.home[1] + v]); addSolid(p.solid, p.z + 1.8, p.z - .5); };
function release(p) { if (!p.solid) return; for (const cell of world.solids.values()) { const k = cell.findIndex(s => s.pts === p.solid); if (k >= 0) cell.splice(k, 1); } p.solid = null; }
// Stands a person at a spot, facing `face`: 0 north, positive to the west.
export function stand(scene, id, {x, y, face: a}, {tall = 1, verb, ...look} = LOOKS[id], person = null) {
  const body = newBody(dress(look)); if (!body) return null;
  const z = floorAt(x, y), p = {id, x, y, z, a, face: a, home: [x, y], way: null, phase: 0, show: 0, slow: 1 + .13 * people.size, body}; body.root.position.copy(V(x, y, z)); body.root.scale.setScalar(tall); body.root.visible = false;
  for (const m of Object.values(body.parts)) band(m, [0, 0], FADE);
  hold(p); scene.add(body.root); people.set(id, p);
  if (person) offer({at: () => [p.x, p.y, p.z], reach: 3, verb, act: () => { speaker = id; talk(id, person); }}); return p;
}
export async function buildPeople(scene, floor) { floorAt = floor; const all = await (await get('data/people.json')).json(); for (const id in all) if (LOOKS[id] && all[id].x !== undefined) stand(scene, id, all[id], LOOKS[id], all[id]); }
const turnTo = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
/* Walks somebody straight to x, y, to face `face` there; resolves once arrived. A new walk ends the one under way, which then resolves too.
   They stop nobody until they are back at their own place. */
export function walkTo(id, x, y, face) {
  const p = people.get(id); if (!p) return Promise.resolve();
  p.way?.done(); release(p);
  return new Promise(done => { p.way = {x, y, face, done}; });
}
// A step of a walk; the pace it is made at.
function stride(p, dt) {
  const {x, y, face, done} = p.way, dx = x - p.x, dy = y - p.y, left = Math.hypot(dx, dy), step = STRIDE * dt;
  if (left <= step) { Object.assign(p, {x, y, a: face, way: null}); if (Math.hypot(x - p.home[0], y - p.home[1]) < .05) hold(p); done(); return 0; }
  p.x += dx / left * step; p.y += dy / left * step; p.face = turnTo(p.face, Math.atan2(-dx, dy), Math.min(1, 10 * dt)); p.phase += step * 4.1; return STRIDE;
}
// Moves the people within sight of `near`, the walker; one who is `busy` keeps to their work.
export function livePeople(t, dt, near) {
  const who = talking() ? speaker : null;
  for (const p of people.values()) {
    const pace = p.way ? stride(p, dt) : 0, away = Math.hypot(p.x - near.x, p.y - near.y), {root, parts} = p.body; root.visible = away < FADE[1]; if (!root.visible) continue;
    const dx = near.x - p.x, dy = near.y - p.y, heed = !p.busy && (who === p.id || Math.hypot(dx, dy) < HEED);
    root.position.copy(V(p.x, p.y, p.z)); if (!pace) p.face = turnTo(p.face, heed ? Math.atan2(-dx, dy) : p.a, Math.min(1, 3 * dt)); p.show += ((who === p.id ? 1 : 0) - p.show) * Math.min(1, 4 * dt); root.rotation.y = p.face;
    pose(p.body, {phase: p.phase, pace, run: 0, swim: 0, stroke: 0, air: 0, time: t * p.slow + 7 * p.slow, show: p.show}); for (const m of Object.values(parts)) m.castShadow = away < SHADOW;
  }
}
