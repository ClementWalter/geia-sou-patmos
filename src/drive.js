// The cars one can drive: where each waits, how it goes, getting in and out. Each is one of the vehicles of src/cars.js, whose row moves with the driver.
import * as THREE from 'three';
import {addSolid, blocked, shore, world, WATER} from './world.js';
import {onRoad} from './roads.js';
import {roll} from './roll.js';
import {glide, turned} from './glide.js';
import {avatar} from './figure.js';
import {stands} from './cars.js';
import {offer, deeds, guide, guided, pocket} from './actions.js';
import {MINT, SIZE} from './grikos/moke.js';
import {MOKE} from './grikos/plan.js';
import {ways, take} from './ways.js';

// Metres, radians. CLIMB: the highest step a car takes.
const CLIMB = .35;
// Place of the driver from the middle of the car: right, up, back.
const SEAT = [-.36, -.04, .1];
// What a car seat adds to the riding pose, radians about the hips' axis: thighs nearly level, shins reaching forward, soles down.
const STRETCH = Object.entries({thigh: .25, shin: 1.1, foot: -1.3}).map(([bone, a]) => [bone, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a)]);
/* Each car: its kind among the vehicles, where it waits at first as [x, y, angle of the front, 0 east], its paint, half length and width,
   and `body`: the circles that stand for it, metres ahead of its middle, all of radius `round`; `key`: what the pocket must hold to drive it, if anything. */
export const HIRE = {kind: 'car', at: [-1679, -28.5, .1], paint: 0xdedcd5, half: [1.85, .85], body: [-1.05, 0, 1.05], round: .86};
export const RUNABOUT = {kind: 'moke', at: MOKE, paint: MINT, half: SIZE, body: [-.8, 0, .8], round: .76, key: 'moke'};
const CARS = [HIRE, RUNABOUT];

// The car at the wheel, or the last one driven.
let car = HIRE, wheel = 0, lean = [0, 0], floorAt = () => 0;
// Its footprint stops the walker while it stands.
function settle(c) { const [x, y, z, a] = c.row, co = Math.cos(a), si = Math.sin(a), [l, w] = c.half; c.footprint = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + i * l * co - j * w * si, y + i * l * si + j * w * co]); addSolid(c.footprint, z + 1.5); }
function lift(c) { if (c.footprint) for (const cell of world.solids.values()) { const k = cell.findIndex(s => s.pts === c.footprint); if (k >= 0) cell.splice(k, 1); } c.footprint = null; }
const spot = (x, y, a, d) => [x - Math.sin(a) * d, y + Math.cos(a) * d];
// Whether the car has room at x, y, facing `a`, coming from height z: dry ground, no wall, no step.
const room = (x, y, z, a) => car.body.every(d => { const [u, v] = spot(x, y, a, d), h = floorAt(u, v); return !blocked(u, v, z, car.round) && Math.abs(h - z) < CLIMB + .45 * Math.abs(d) && h > WATER + .15; }) && Math.abs(floorAt(x, y) - z) < CLIMB;

function step(me, dt, wish) {
  const here = floorAt(me.x, me.y), slope = (floorAt(...spot(me.x, me.y, me.face, 3)) - here) / 3, next = roll({speed: me.speed, wheel}, dt, wish, slope); wheel = next.wheel; me.speed = next.speed;
  // Farther off the ground may have risen or sunk with the lane, at most by CLIMB a metre.
  const fits = (x, y, a) => { const h = floorAt(x, y); return Math.abs(h - me.z) < CLIMB * (1 + Math.hypot(x - me.x, y - me.y)) && room(x, y, h, a); }, put = c => { me.yaw += c.face - me.face; Object.assign(me, c); me.z = floorAt(me.x, me.y); }, now = () => ({x: me.x, y: me.y, face: me.face, speed: me.speed});
  put(turned(now(), next.turn, fits));
  const n = Math.max(1, Math.ceil(Math.abs(me.speed) * dt / .3)), d = me.speed * dt / n; for (let k = 0; k < n; k++) { const [x, y] = spot(me.x, me.y, me.face, d); if (!room(x, y, me.z, me.face)) { if (d <= 0) { me.speed = 0; break; } put(glide(now(), d, dt / n, fits)); if (!me.speed) break; continue; } me.x = x; me.y = y; me.z = floorAt(x, y); }
  return 0;
}
// The body lies along the ground under its wheels; the driver with it.
function draw(me, dt) {
  const side = (a, d) => floorAt(...spot(me.x, me.y, a, d)), long = Math.atan2(side(me.face, 1.2) - side(me.face, -1.2), 2.4), across = Math.atan2(side(me.face + Math.PI / 2, .72) - side(me.face - Math.PI / 2, .72), 1.44), k = Math.min(1, 9 * dt);
  lean = [lean[0] + (long - lean[0]) * k, lean[1] + (across - lean[1]) * k];
  Object.assign(car.row, [me.x, me.y, me.z, me.face + Math.PI / 2, car.paint, lean[0], lean[1]]);
  const A = avatar.root; A.rotation.order = 'YXZ'; A.rotation.set(lean[0], me.face, -lean[1]);
  // Set anew by each pose, so this does not add up.
  if (avatar.limbs) for (const [bone, q] of STRETCH) for (const {side} of avatar.limbs) avatar.joints[`${bone}.${side}`].quaternion.premultiply(q);
}
// The side with room to step out: the driver's, then the other, then behind.
const beside = me => [[Math.PI / 2, 1.5], [-Math.PI / 2, 1.5], [Math.PI, 2.5]].map(([a, d]) => spot(me.x, me.y, me.face + a, d)).find(([x, y]) => !blocked(x, y, me.z, .3) && Math.abs(floorAt(x, y) - me.z) < .6 && shore(x, y) > .3);
function leave(me) { const to = beside(me); if (!to) return false; settle(car); take(me, null); [me.x, me.y] = to; me.z = floorAt(...to); return true; }
function enter(me, c) { car = c; lift(c); const [x, y, , a] = c.row; take(me, 'car'); Object.assign(me, {x, y, z: floorAt(x, y), face: a - Math.PI / 2, yaw: a - Math.PI / 2}); wheel = 0; lean = [0, 0]; }

// Metres a car must be able to get away from a spot for it to be set down there, and how far off such a spot is looked for.
const AWAY = 60, SEEK = 260;
// Whether the car gets AWAY from a spot, by ground wide enough for it; `shut` keeps the metres already known to lead nowhere.
function leads(x, y, shut) {
  const X = Math.round(x), Y = Math.round(y), key = (u, v) => u * 1e5 + v, seen = new Set([key(X, Y)]), next = [[X, Y, floorAt(X, Y)]];
  while (next.length) {
    const [u, v, z] = next.pop(); if (shut.has(key(u, v))) break; if (Math.hypot(u - X, v - Y) > AWAY) return true;
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = u + i, b = v + j, k = key(a, b); if (seen.has(k)) continue; const h = floorAt(a, b); if (Math.abs(h - z) < CLIMB && h > WATER + .15 && !blocked(a, b, h, car.round + .15)) { seen.add(k); next.push([a, b, h]); } }
  }
  for (const k of seen) shut.add(k); return false;
}
// Metres the car goes straight on from a spot, up to 25.
const run = (x, y, a) => { let d = 0, z = floorAt(x, y); while (d < 25) { const [u, v] = spot(x, y, a, d); if (!room(u, v, z, a)) break; z = floorAt(u, v); d += .5; } return d; };
// Nearest place of a road where the car stands free and can be driven off, facing the longer way; undefined when there is none.
function berth(x, y) {
  const shut = new Set();
  for (let r = 0; r < SEEK; r += 3) for (let k = 0, n = Math.max(1, Math.round(r * 2)); k < n; k++) {
    const X = x + r * Math.cos(k * 2 * Math.PI / n), Y = y + r * Math.sin(k * 2 * Math.PI / n); if (shore(X, Y) < 2 || !onRoad(X, Y, -.3) || blocked(X, Y, floorAt(X, Y), 1)) continue;
    const [far, face] = Array.from({length: 16}, (_, q) => q * Math.PI / 8).map(a => [run(X, Y, a), a]).reduce((p, q) => q[0] > p[0] ? q : p); if (far >= 10 && leads(X, Y, shut)) return {x: X, y: Y, z: floorAt(X, Y), face};
  }
}

ways.car = {step, berth, eye: 1.55, back: me => 2.6 + Math.max(0, me.speed) * .1, pose: 'ride', seat: SEAT, steer: true, leave, out: 'do_carOut', slow: 2, draw, rev: me => 42 + 3.2 * Math.abs(me.speed), home: me => { const [x, y] = beside(me) ?? [me.x, me.y]; return {x, y, yaw: me.yaw}; },
  // At the wheel again of the car of that kind, at a place where it was driven.
  again(me, x, y, face, kind) { const c = CARS.find(c => c.kind === kind) ?? HIRE; Object.assign(c.row, [x, y, floorAt(x, y), face + Math.PI / 2]); enter(me, c); }};
// Kind of the car at the wheel, or of the last one driven.
export const driven = () => car.kind;
const rowAt = ({at: [x, y, a], paint}) => [x, y, floorAt(x, y), a, paint, 0, 0];
// The mark on the runabout once it is hired.
const MARK = {n: {fr: 'La voiture ouverte', en: 'The open car', el: 'Το ανοιχτό αυτοκίνητο'}, r: -1, done: walker => walker.way === 'car'};
// Sets the cars out; to be called before the cars are built.
export function buildDrive(me, floor) {
  floorAt = floor;
  for (const c of CARS) {
    c.row = rowAt(c); if (!stands.has(c.kind)) stands.set(c.kind, []); stands.get(c.kind).push(c.row); settle(c);
    offer({at: () => me.way === 'car' ? null : [c.row[0], c.row[1], c.row[2]], reach: 2.9, high: 1.7, verb: 'do_carIn', when: () => (!c.key || pocket.has(c.key)) && me.swim < .3 && !me.air, act: () => enter(me, c)});
  }
  deeds.takeMoke = () => { if (!pocket.has('moke')) pocket.add('moke'); guide(Object.assign(MARK, {x: RUNABOUT.row[0], y: RUNABOUT.row[1]})); };
  deeds.returnMoke = () => { if (guided() === MARK) guide(null); pocket.take('moke'); reset(RUNABOUT); };
}
export const parked = (c = HIRE) => c.row;
// Puts the cars back where they wait at first.
const reset = c => { lift(c); Object.assign(c.row, rowAt(c)); settle(c); };
export function sendBack() { CARS.forEach(reset); }
