// The car one can drive: where it waits, how it goes, getting in and out. It is one of the vehicles of src/cars.js, whose row moves with the driver.
import * as THREE from 'three';
import {addSolid, blocked, shore, world, WATER} from './world.js';
import {roll} from './roll.js';
import {avatar} from './figure.js';
import {stands} from './cars.js';
import {offer} from './actions.js';
import {ways, take} from './ways.js';

// Metres, radians. HALF: half length and width; CLIMB: the highest step it takes.
const HALF = [1.85, .85], CLIMB = .35;
// The circles that stand for the body: metres ahead of its middle, all of one radius.
const BODY = [-1.05, 0, 1.05], ROUND = .86;
// Place of the driver from the middle of the car: right, up, back.
const SEAT = [-.36, -.04, .1];
// What a car seat adds to the riding pose, radians about the hips' axis: thighs nearly level, shins reaching forward, soles down.
const STRETCH = Object.entries({thigh: .25, shin: 1.1, foot: -1.3}).map(([bone, a]) => [bone, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a)]);
// Where the car waits at first: [x, y, angle of the front, 0 east].
export const HIRE = {at: [-1679, -28.5, .1], paint: 0xdedcd5};

let row = null, footprint = null, wheel = 0, lean = [0, 0], floorAt = () => 0;
// Its footprint stops the walker while it stands.
function settle() { const [x, y, z, a] = row, c = Math.cos(a), s = Math.sin(a); footprint = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + i * HALF[0] * c - j * HALF[1] * s, y + i * HALF[0] * s + j * HALF[1] * c]); addSolid(footprint, z + 1.5); }
function lift() { if (footprint) for (const cell of world.solids.values()) { const k = cell.findIndex(s => s.pts === footprint); if (k >= 0) cell.splice(k, 1); } footprint = null; }
const spot = (x, y, a, d) => [x - Math.sin(a) * d, y + Math.cos(a) * d];
// Whether the car has room at x, y, facing `a`, coming from height z: dry ground, no wall, no step.
const room = (x, y, z, a) => BODY.every(d => { const [u, v] = spot(x, y, a, d), h = floorAt(u, v); return !blocked(u, v, z, ROUND) && Math.abs(h - z) < CLIMB + .45 * Math.abs(d) && h > WATER + .15; }) && Math.abs(floorAt(x, y) - z) < CLIMB;

function step(me, dt, wish) {
  const here = floorAt(me.x, me.y), slope = (floorAt(...spot(me.x, me.y, me.face, 3)) - here) / 3, next = roll({speed: me.speed, wheel}, dt, wish, slope); wheel = next.wheel; me.speed = next.speed;
  if (room(me.x, me.y, me.z, me.face + next.turn)) { me.face += next.turn; me.yaw += next.turn; }
  const n = Math.max(1, Math.ceil(Math.abs(me.speed) * dt / .3)), d = me.speed * dt / n; for (let k = 0; k < n; k++) { const [x, y] = spot(me.x, me.y, me.face, d); if (!room(x, y, me.z, me.face)) { me.speed = 0; break; } me.x = x; me.y = y; me.z = floorAt(x, y); }
  return 0;
}
// The body lies along the ground under its wheels; the driver with it.
function draw(me, dt) {
  const side = (a, d) => floorAt(...spot(me.x, me.y, a, d)), long = Math.atan2(side(me.face, 1.2) - side(me.face, -1.2), 2.4), across = Math.atan2(side(me.face + Math.PI / 2, .72) - side(me.face - Math.PI / 2, .72), 1.44), k = Math.min(1, 9 * dt);
  lean = [lean[0] + (long - lean[0]) * k, lean[1] + (across - lean[1]) * k];
  Object.assign(row, [me.x, me.y, me.z, me.face + Math.PI / 2, HIRE.paint, lean[0], lean[1]]);
  const A = avatar.root; A.rotation.order = 'YXZ'; A.rotation.set(lean[0], me.face, -lean[1]);
  // Set anew by each pose, so this does not add up.
  if (avatar.limbs) for (const [bone, q] of STRETCH) for (const {side} of avatar.limbs) avatar.joints[`${bone}.${side}`].quaternion.premultiply(q);
}
// The side with room to step out: the driver's, then the other, then behind.
const beside = me => [[Math.PI / 2, 1.5], [-Math.PI / 2, 1.5], [Math.PI, 2.5]].map(([a, d]) => spot(me.x, me.y, me.face + a, d)).find(([x, y]) => !blocked(x, y, me.z, .3) && Math.abs(floorAt(x, y) - me.z) < .6 && shore(x, y) > .3);
function leave(me) { const to = beside(me); if (!to) return false; settle(); take(me, null); [me.x, me.y] = to; me.z = floorAt(...to); return true; }
function enter(me) { lift(); const [x, y, , a] = row; take(me, 'car'); Object.assign(me, {x, y, z: floorAt(x, y), face: a - Math.PI / 2, yaw: a - Math.PI / 2}); wheel = 0; }

ways.car = {step, eye: 1.55, back: me => 2.6 + Math.max(0, me.speed) * .1, pose: 'ride', seat: SEAT, steer: true, leave, out: 'do_carOut', slow: 2, draw, rev: me => 42 + 3.2 * Math.abs(me.speed), home: me => { const [x, y] = beside(me) ?? [me.x, me.y]; return {x, y, yaw: me.yaw}; },
  // At the wheel again at a place where it was driven.
  again(me, x, y, face) { Object.assign(row, [x, y, floorAt(x, y), face + Math.PI / 2]); enter(me); }};
// Sets the car out; to be called before the cars are built.
export function buildDrive(me, floor) {
  floorAt = floor; const [x, y, a] = HIRE.at; row = [x, y, floorAt(x, y), a, HIRE.paint, 0, 0]; if (!stands.has('car')) stands.set('car', []); stands.get('car').push(row); settle();
  offer({at: () => me.way === 'car' ? null : [row[0], row[1], row[2]], reach: 2.9, high: 1.7, verb: 'do_carIn', when: () => me.swim < .3 && !me.air, act: () => enter(me)});
}
export const parked = () => row;
// Puts the car back where it waits at first.
export function sendBack() { lift(); const [x, y, a] = HIRE.at; Object.assign(row, [x, y, floorAt(x, y), a, HIRE.paint, 0, 0]); settle(); }
