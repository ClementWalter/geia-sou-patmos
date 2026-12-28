// Patmos on foot: game loop, walker, scooter, camera, discoveries.
import {open} from './halves.js';
import * as THREE from 'three';
import {PHONE} from './spare.js';
import {world, loadWorld, arrived as relief, ground, shore, blocked, buildTerrain, buildHorizon, buildRoads, streamChunks, mouldOn, pour, chunks, onRoad, V, WATER, clock, eye, ramp} from './world.js';
import {createView} from './render.js';
import {lean, killed, watch} from './lean.js';
import {setHour, light} from './sky.js';
import {hideBehindHills} from './skyline.js';
import {arrive} from './fade.js';
import {buildSea} from './sea.js';
import {dressShingle} from './shingle.js';
import {dressLitter} from './litter.js';
import {settleHouses, farJobs, houses, nightWindows} from './village.js';
import {loadShops, shopStep} from './shops.js';
import {lights} from './parts.js';
import {buildPlaces, placeTop} from './places/index.js';
import {stepTop, deck, dressRoads} from './roads.js';
import {levelQuays} from './port.js';
import {rockBoats, embark} from './boats.js';
import {CAFE} from './rooms.js';
import {buildLife, live} from './life.js';
import {refresh} from './build.js';
import {layStones, dressRocks} from './rocks.js';
import {plantChunk, dressTrees, dressGround, nearTrees} from './plants.js';
import {avatar, poseAvatar, loadFigure, scooter, yieldTo} from './figure.js';
import {t, own, greek, onLanguage, loadLanguage} from './language.js';
import * as sound from './sound.js';
import {get, send, picture as imageOf} from './get.js';
import * as later from './later.js';
import {work as makeAhead} from './ahead.js';
import {admit, admitAll} from './stage.js';
import {minimap, speed, commands, startCommands} from './hud.js';
import {offer, look as lookAround, next, act, pointOut, talk, talking, talkKey, endTalk, deeds, pocket, guide, guided, arrived, nearby, crowd} from './actions.js';
import {ways, wayOf, steering, take} from './ways.js';
import {roomAt, before} from './roomplan.js';
import {glide, slide} from './glide.js';
import {everyFinger, grip} from './fingers.js';
import {buildPeople, livePeople} from './people.js';
import {buildHeld, bite, biting, carry, drawHeld} from './held.js';
import {buildRent, engine, hired, giveBack, restore} from './rent.js';
import {buildDrive, driven, sendBack} from './drive.js';
import {talkView} from './talkview.js';
import {tables, plated, slice} from './table.js';
import {SERVICE} from './grikos/diogenis.js';
import {visitFoil, foilFrame, foilHere} from './foil/gate.js';

const $ = q => document.querySelector(q), TAU = 2 * Math.PI, touch = matchMedia('(pointer: coarse)').matches;
const EYE = 1.6, SWIM = 1.3, WALK = 2.1, RUN = 6.2, SAVE = 'patmos-a-pied';
const picture = createView($('#view'), touch, lean), {renderer} = picture;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, .15, 90000), town = new THREE.Group(); scene.add(town);
const resize = () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();

let places, saved = {}; try { saved = JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { /* a blocked storage starts a new walk */ }
const me = {x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, air: false, yaw: 0, pitch: -.12, face: 0, dist: 4.2, phase: 0, stroke: 0, run: 0, swim: 0, way: null, held: false, get scooter() { return me.way === 'scooter'; }, set scooter(on) { me.way = on ? 'scooter' : null; }, parked: null, speed: 0, hour: 9, seen: new Set(), rung: new Set(), playing: false};
const keys = new Set(), stick = {x: 0, y: 0};

// Surface under a body whose feet are at z: ground, covering of a road, pier deck, or the sea bed held at swimming depth.
export function floor(x, y) {
  const d = -shore(x, y), g = Math.max(ground(x, y), deck(x, y) ?? -1e3), s = shopStep(x, y), p = placeTop(x, y) ?? stepTop(x, y) ?? s; if (p !== null) return Math.max(p, g, s ?? g);
  return d > 0 ? WATER - Math.min(SWIM, .1 + d * .16) : Math.max(g, WATER - .05);
}
const inside = (x, y) => x > world.bounds[0] + 60 && x < world.bounds[1] - 60 && y > world.bounds[2] + 60 && y < world.bounds[3] - 60;
// Rooms are walked into, never ridden into.
const free = (x, y, z) => inside(x, y) && !(me.scooter && roomAt(x, y)) && !blocked(x, y, z, me.scooter ? .5 : .3) && floor(x, y) - z < (me.scooter ? .6 : .75);
function step(dx, dy) {
  if (!me.scooter) {
    if (free(me.x + dx, me.y + dy, me.z)) { me.x += dx; me.y += dy; return true; }
    const go = slide(dx, dy, (x, y) => free(me.x + x, me.y + y, me.z)), l = Math.hypot(dx, dy); if (go && l) { const v = Math.hypot(me.vx, me.vy) / l; me.x += go[0]; me.y += go[1]; me.vx = go[0] * v; me.vy = go[1] * v; return true; }
  }
  let ok = true; if (free(me.x + dx, me.y, me.z)) me.x += dx; else { ok = false; me.vx = 0; } if (free(me.x, me.y + dy, me.z)) me.y += dy; else { ok = false; me.vy = 0; } return ok; }
// Open length ahead of a spot in a direction, up to 40 m.
const reach = (x, y, a) => { let d = 1; while (d < 40 && !blocked(x - Math.sin(a) * d, y + Math.cos(a) * d, floor(x, y), .4)) d += 1; return d; };
// Set by a jump: what is dressed around the eye is then all filled in the next frame, not turn by turn.
let jumped = false;
// Nearest open spot to a wished one, on a road when there is one, facing the open side unless told where to look.
function land(x, y, yaw, near, roads = [true, false]) {
  const berth = wayOf(me)?.berth?.(x, y); if (berth) { later.finish(berth.x, berth.y, near); jumped = true; Object.assign(me, berth, {yaw: berth.face, vx: 0, vy: 0, vz: 0, speed: 0, air: false, swim: 0}); return; }
  later.finish(x, y, near); jumped = true;
  for (const road of roads) for (let r = 0; r < 60; r += 1.5) for (let k = 0; k < 12; k++) {
    const X = x + r * Math.cos(k * TAU / 12), Y = y + r * Math.sin(k * TAU / 12), z = floor(X, Y); if (shore(X, Y) < 2 || blocked(X, Y, z, .8) || road && (!onRoad(X, Y, -.3) || r > 40)) continue;
    const dirs = Array.from({length: 16}, (_, q) => q * TAU / 16), a = yaw ?? dirs.sort((p, q) => reach(X, Y, q) + reach(X, Y, q + Math.PI) / 3 - reach(X, Y, p) - reach(X, Y, p + Math.PI) / 3)[0];
    Object.assign(me, {x: X, y: Y, z, vx: 0, vy: 0, vz: 0, speed: 0, air: false, swim: 0, yaw: a, face: a}); return;
  }
}

// The scooter waits a few steps ahead of a new walk.
function parkNear() { for (const r of [5, 7, 9]) for (const a of [-.5, .5, -1, 1, 0, 2, -2, 3]) { const x = me.x - Math.sin(me.face + a) * r, y = me.y + Math.cos(me.face + a) * r, z = floor(x, y); if (shore(x, y) > 2 && !blocked(x, y, z, .8) && Math.abs(z - me.z) < .5) { me.parked = {x, y, z, face: me.face + 1.2}; return; } } }

function move(dt) {
  let fw = keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0, sd = keys.has('KeyD') ? 1 : 0; if (keys.has('KeyS') || keys.has('ArrowDown')) fw--; if (keys.has('KeyA')) sd--;
  if (steering(me)) { if (keys.has('ArrowRight')) sd++; if (keys.has('ArrowLeft')) sd--; } else { if (keys.has('ArrowRight')) me.yaw -= 1.9 * dt; if (keys.has('ArrowLeft')) me.yaw += 1.9 * dt; }
  fw += stick.y; sd += stick.x; if (talking() || me.held) fw = sd = 0; const m = Math.hypot(fw, sd); if (m > 1) { fw /= m; sd /= m; }
  const here = floor(me.x, me.y), depth = WATER - here, afloat = depth > SWIM - .25 && me.z < WATER; me.swim += ((afloat ? 1 : 0) - me.swim) * Math.min(1, 5 * dt);
  const way = wayOf(me); if (way && !me.scooter) { me.swim = me.run = 0; return way.step?.(me, dt, {fw, sd, quick: keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(stick.x, stick.y) > .97}) ?? 0; }
  if (me.scooter && depth > .35) { const p = dryNear(me.x, me.y); if (p) Object.assign(me, p); leaveScooter(); say(t('dry'), ''); }
  let pace;
  if (me.scooter) {
    const ahead = floor(me.x - Math.sin(me.face) * 3, me.y + Math.cos(me.face) * 3), slope = (ahead - here) / 3, quick = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(stick.x, stick.y) > .97, top = (quick ? engine().rush : engine().ride) * (1 - .45 * ramp(.1, .5, slope));
    me.speed += (fw > 0 ? Math.max(-14, Math.min(10, (top * fw - me.speed) * .9)) : fw < 0 ? -(me.speed > .3 ? 14 : 2.5) : -me.speed * .5) * dt; me.speed = Math.max(-2.5, me.speed);
    /* Pushed with the feet it turns on the spot too, so that nothing ahead holds one. */ const bite = Math.max(Math.min(1, Math.abs(me.speed) / 2), fw ? .5 : 0), turn = -sd * Math.min(1.7, 13 / (Math.abs(me.speed) + 2.2)) * bite * (me.speed < -.2 ? -1 : 1) * dt; me.face += turn; me.yaw += turn; me.lean = (me.lean || 0) + (sd * Math.min(1, me.speed / 12) * .3 - (me.lean || 0)) * 6 * dt;
    const n = Math.max(1, Math.ceil(Math.abs(me.speed) * dt / .4)); for (let k = 0; k < n; k++) {
      const d = me.speed * dt / n, dx = -Math.sin(me.face) * d, dy = Math.cos(me.face) * d; if (free(me.x + dx, me.y + dy, me.z)) { me.x += dx; me.y += dy; continue; }
      // A wall that is only brushed draws the nose along it, as a car's; one met squarely brakes.
      const c = d > 0 ? glide({x: me.x, y: me.y, face: me.face, speed: me.speed}, d, dt / n, (x, y) => free(x, y, me.z)) : null; if (c?.speed) { me.yaw += c.face - me.face; Object.assign(me, c); } else if (!step(dx, dy)) me.speed *= .82;
    }
    pace = 0;
  } else {
    const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(stick.x, stick.y) > .97, slope = Math.max(0, (floor(me.x + me.vx * .2, me.y + me.vy * .2) - here)), top = me.swim > .5 ? (run ? 2.2 : 1.3) : (run ? RUN : WALK) * (1 - .5 * ramp(.2, 1.1, slope)) * (depth > .2 ? .6 : 1);
    const wx = (-Math.sin(me.yaw) * fw + Math.cos(me.yaw) * sd) * top, wy = (Math.cos(me.yaw) * fw + Math.sin(me.yaw) * sd) * top, k = 1 - Math.exp(-dt * (me.air ? 2 : 9)); me.vx += (wx - me.vx) * k; me.vy += (wy - me.vy) * k;
    step(me.vx * dt, me.vy * dt); pace = Math.hypot(me.vx, me.vy);
    if (pace > .15) { const want = Math.atan2(-me.vx, me.vy); me.face += Math.atan2(Math.sin(want - me.face), Math.cos(want - me.face)) * Math.min(1, 10 * dt); }
    me.run += ((run && pace > 3 ? 1 : 0) - me.run) * Math.min(1, 6 * dt);
    const before = Math.floor(me.phase / Math.PI); me.phase += pace * dt * (me.run > .5 ? 2.55 : 4.1); me.stroke += dt * (1 + 1.6 * Math.min(1, pace)); if (!me.air && pace > .5 && me.swim < .3 && Math.floor(me.phase / Math.PI) > before) sound.step(depth > 0);
  }
  const z = floor(me.x, me.y);
  if (me.air) { me.vz -= 15 * dt; me.z += me.vz * dt; if (me.z <= z) { me.z = z; me.vz = 0; me.air = false; } } else if (me.z - z > .9) { me.air = true; me.vz = 0; } else me.z += (z - me.z) * Math.min(1, 16 * dt);
  return pace;
}

// Nearest dry spot with room for the scooter, a few metres off at most; undefined when there is none.
function dryNear(x, y) { for (let r = .5; r < 14; r += .5) for (let k = 0; k < 16; k++) { const X = x + r * Math.cos(k * TAU / 16), Y = y + r * Math.sin(k * TAU / 16), z = floor(X, Y); if (shore(X, Y) > 1.2 && z > WATER && !blocked(X, Y, z, .6)) return {x: X, y: Y, z}; } }
// The scooter waits where it was left; the walker gets off on its free side.
function leaveScooter() { me.parked = {x: me.x, y: me.y, z: me.z, face: me.face}; take(me, null); for (const s of [-.8, .8]) { const x = me.x + s * Math.cos(me.face), y = me.y + s * Math.sin(me.face); if (free(x, y, me.z)) { me.x = x; me.y = y; break; } } }
// Called from a room, it is mounted where it stands nearby, or else in the street before the door.
function rideScooter() { const room = roomAt(me.x, me.y), near = me.parked && Math.hypot(me.parked.x - me.x, me.parked.y - me.y) < (room ? 20 : 4), p = near ? me.parked : room && before(room, floor); if (!p && WATER - floor(me.x, me.y) > .3) return say(t('dry'), ''); if (p) { me.x = p.x; me.y = p.y; me.z = p.z; me.face = p.face; } take(me, 'scooter'); me.parked = null; me.yaw = me.face; }
ways.scooter = {eye: 1.35, back: () => 1.6 + me.speed * .07, pose: 'ride', seat: [0, .27, .33], steer: true, leave() { leaveScooter(); return true; }};
// Getting off is offered once slow enough; after what there is to do on board, where one does not drive.
offer({at: () => [me.x, me.y, me.z], mark: false, in: null, last: () => !steering(me), verb: () => wayOf(me).out ?? 'do_scooterOff', when: () => wayOf(me)?.leave && Math.abs(me.speed) < (wayOf(me).slow ?? 3), act: () => wayOf(me).leave(me)});
offer({at: () => me.parked && [me.parked.x, me.parked.y, me.parked.z], reach: 2.6, high: 1.35, verb: 'do_scooterOn', when: () => me.swim < .3 && !me.air, act: rideScooter});

// Metres behind the head the eye comes to when one's back is to a wall; nearer than LOOK it keeps the direction it has from there.
const NEAREST = .08, LOOK = .7;
const cam = {x: 0, y: 0, z: 0, d: 4};
function aim(dt) {
  const way = wayOf(me), h = (me.z + (way?.eye ?? EYE - .1)) * (1 - me.swim) + (WATER + .5) * me.swim, want = me.dist + (way?.back?.(me) ?? 0), cp = Math.cos(me.pitch), dx = Math.sin(me.yaw) * cp, dy = -Math.cos(me.yaw) * cp, dz = -Math.sin(me.pitch); let d = want;
  for (let t = .4; t <= want; t += .25) { const x = me.x + dx * t, y = me.y + dy * t, z = h + dz * t; if (z < Math.max(ground(x, y), WATER) + .3 || blocked(x, y, z, .25, .25) || way?.bars?.(x, y)) { d = Math.max(NEAREST, t - .35); break; } }
  cam.d += (d - cam.d) * (d < cam.d ? 1 : Math.min(1, 3 * dt)); const X = me.x + dx * cam.d, Y = me.y + dy * cam.d, Z = Math.max(h + dz * cam.d, Math.max(ground(X, Y), WATER) + .28);
  const on = Math.max(0, LOOK - cam.d); camera.position.copy(V(X, Y, Z)); camera.lookAt(V(me.x - dx * on, me.y - dy * on, h - dz * on + .15 - .06 * (4 - Math.min(4, Math.max(LOOK, cam.d))))); talkView(camera, me, dt); eye.value.copy(camera.position); avatar.root.visible = cam.d > .95 && way?.pose !== 'hidden';
}

// --- Discoveries -------------------------------------------------------------
let cardTimer;
function say(title, text) { const c = $('#card'); c.replaceChildren(Object.assign(document.createElement('b'), {textContent: title}), text || ''); c.classList.add('on'); crowd(); clearTimeout(cardTimer); cardTimer = setTimeout(() => c.classList.remove('on'), 3500 + 45 * (text || '').length); }
const goal = () => guided() ?? stage(), stage = () => places.story.map(id => places.places.find(p => p.id === id)).find(p => !me.seen.has(p.id));
const store = () => { try { localStorage.setItem(SAVE, JSON.stringify({x: me.x, y: me.y, hour: me.hour, yaw: me.yaw, ...wayOf(me)?.home?.(me), seen: [...me.seen], rung: [...me.rung], scooter: me.scooter, way: me.way, car: driven(), at: [me.x, me.y, me.face], parked: me.parked, rent: hired(), pocket: pocket.all()})); } catch { /* the walk goes on without a memory */ } };
// A phone short of memory takes the graphics context away: the walk starts again where it was, on the lightest tier, once. Other machines still hold all that was on the card, and three.js sends it anew.
if (PHONE) renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); if (picture.tier === 'low') return; if (me.playing) store(); const url = new URL(location.href); url.searchParams.set('tier', 'low'); location.replace(url); });
// Back at the wheel, where a page killed by the phone left it; from a boat one starts again on the shore.
function remount({way, car, at: [x, y, face] = []}) { if (way === 'scooter') rideScooter(); else if (way === 'car' && Number.isFinite(x)) ways.car.again(me, x, y, face, car); }
function score() { $('#score').textContent = ''; $('#score').append(t('places', {a: me.seen.size, b: places.places.length}), document.createElement('br'), t('bells', {a: me.rung.size, b: world.chapels.length}), document.createElement('br'), t('clock', {h: String(Math.floor(me.hour)).padStart(2, '0'), m: String(Math.floor(me.hour % 1 * 6) * 10).padStart(2, '0')})); }
// Greek names in Latin letters.
const PAIRS = {ου: 'ou', αι: 'ai', ει: 'ei', οι: 'oi', γγ: 'ng', μπ: 'b', ντ: 'd', θ: 'th', χ: 'ch', ψ: 'ps', ξ: 'x', α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', ω: 'o'};
export const latin = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(new RegExp(Object.keys(PAIRS).join('|'), 'gi'), m => { const t = PAIRS[m.toLowerCase()]; return m[0] === m[0].toLowerCase() ? t : t[0].toUpperCase() + t.slice(1); });
const chapelName = i => { const n = world.chapels[i].n; return n === 'Chapelle' ? t('chapel') : greek() ? n : latin(n); };
const distance = d => d < 1000 ? `${Math.round(d / 10) * 10} ${t('m')}` : `${(d / 1000).toFixed(1).replace('.', t('decimal'))} ${t('km')}`;
let chapel = null;
// Marks the place of an id on the small map, as people do when they show the way.
deeds.mark = id => { const p = places.places.find(q => q.id === id); if (p) guide(p); };
function discover() {
  for (const p of places.places) if (!me.seen.has(p.id) && Math.hypot(p.x - me.x, p.y - me.y) < p.r) { me.seen.add(p.id); say(own(p.n), own(p.t)); sound.bell(.2); store(); if (!stage() && places.story.includes(p.id)) setTimeout(() => say(t('done'), t('doneText')), 9000); break; }
  chapel = null; let best = 16; world.chapels.forEach((c, i) => { const d = Math.hypot(c.x - me.x, c.y - me.y); if (d < best) { best = d; chapel = i; } });
  const there = arrived(me); if (there) { say(own(there.n), ''); sound.bell(.2); }
  const g = goal(); $('#goal').textContent = g ? t('away', {n: own(g.n), d: distance(Math.hypot(g.x - me.x, g.y - me.y))}) : ''; score();
}
function ring() { if (chapel === null) return; sound.bell(.4 + (chapel * 7 % 10) / 10); if (!me.rung.has(chapel)) { me.rung.add(chapel); say(chapelName(chapel), t(me.rung.size > 1 ? 'rung' : 'rungOne', {a: me.rung.size, b: world.chapels.length})); store(); discover(); } }
for (const [id, verb] of [['gyros', 'do_eat'], ['pizza', 'do_eatPizza'], ['coffee', 'do_drink']]) pocket.uses[id] = {verb, act: () => { if (plated(id) && biting()) return; bite(id); if (!slice(id)) pocket.take(id); }};
offer({at: () => chapel === null ? null : [world.chapels[chapel].x, world.chapels[chapel].y, me.z], reach: 16, mark: false, verb: 'do_ringBell', name: () => chapelName(chapel), in: [null, 'scooter'], act: ring});
function compass() {
  const box = $('#ticks'), w = box.parentNode.clientWidth, put = (el, bearing) => { const a = Math.atan2(Math.sin(bearing + me.yaw), Math.cos(bearing + me.yaw)); el.style.left = `${w / 2 + a / 1.15 * w / 2}px`; el.hidden = Math.abs(a) > 1.15; };
  if (!box.children.length) for (const w of [...t('compass').split(' '), '◆']) box.append(Object.assign(document.createElement('span'), {textContent: w, className: w === '◆' ? 'goal' : ''}));
  [...box.children].forEach((el, i) => { if (i < 8) put(el, i * TAU / 8); else { const g = goal(); if (g) put(el, Math.atan2(g.x - me.x, g.y - me.y)); else el.hidden = true; } });
}

// Places on the small map: those already seen and the next one.
const marks = () => { const g = goal(); return [...places.places.filter(p => p !== g && me.seen.has(p.id)), ...(g ? [g] : [])].map(p => ({x: p.x, y: p.y, next: p === g})); };

// --- Map ---------------------------------------------------------------------
let sheet = new Image(); relief.then(() => imageOf('world/island.jpg')).then(im => { sheet = im; }, e => console.warn(e.message)); // Part of the island on the sheet (west, north, metres per unit), on 1000 x 1600 units.
const WEST = -3500, NORTH = 6300, SPOT = 8;
const toMap = (x, y) => [(x - WEST) / SPOT, (NORTH - y) / SPOT];
function drawMap() {
  const c = $('#map canvas'), g = c.getContext('2d'), k = 2; c.width = 1000 * k; c.height = 1600 * k; g.scale(k, k); g.drawImage(sheet, (WEST - world.bounds[0]) / 5, (world.bounds[3] - NORTH) / 5, 200 * SPOT, 320 * SPOT, 0, 0, 1000, 1600); g.strokeStyle = 'rgba(255,244,214,.55)';
  for (const r of world.roads) { g.lineWidth = r.w > 4 ? 1.8 : .8; g.beginPath(); for (let q = 0; q < r.p.length; q += 2) g.lineTo(...toMap(r.p[q], r.p[q + 1])); g.stroke(); }
  me.rung.forEach(i => { g.fillStyle = '#fff'; g.beginPath(); g.arc(...toMap(world.chapels[i].x, world.chapels[i].y), 3, 0, 7); g.fill(); });
  g.font = '500 30px "Alegreya Sans"'; g.lineWidth = 6; g.strokeStyle = 'rgba(15,40,52,.85)';
  const taken = [];
  for (const p of [...places.places].sort((a, b) => b.y - a.y)) {
    const [x, y] = toMap(p.x, p.y), next = goal() === p, seen = me.seen.has(p.id);
    // A ring for a place still to be discovered, a dot for the others.
    g.beginPath(); g.arc(x, y, 8, 0, 7); g.fillStyle = seen || next ? next ? '#ffd27d' : '#f7f3e8' : 'rgba(15,40,52,.85)'; g.fill(); if (!seen && !next) { g.save(); g.strokeStyle = '#f7f3e8'; g.lineWidth = 3; g.stroke(); g.restore(); } g.fillStyle = next ? '#ffd27d' : '#f7f3e8';
    // Labels too close to one another step down.
    let v = y + 10; while (taken.some(([a, b]) => Math.abs(a - x) < 260 && Math.abs(b - v) < 30)) v += 4; taken.push([x, v]);
    const right = x > 700; g.textAlign = right ? 'right' : 'left'; g.strokeText(own(p.n), x + (right ? -14 : 14), v); g.fillText(own(p.n), x + (right ? -14 : 14), v);
  }
  const [x, y] = toMap(me.x, me.y); g.save(); g.translate(x, y); g.rotate(-me.face); g.fillStyle = '#e4572e'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -22); g.lineTo(15, 16); g.lineTo(0, 8); g.lineTo(-15, 16); g.closePath(); g.fill(); g.stroke(); g.restore();
}
// A boat stays behind when its passenger goes elsewhere by the map; what has wheels comes along.
function disembark() { if (!me.way || ['scooter', 'car'].includes(me.way)) return; if (me.way === 'sit') return wayOf(me).leave(me); wayOf(me).moor?.(); take(me, null); }
// To a place at once, on its road; to a shop or a person, face to face.
function travel(p) {
  disembark(); if (p.look) land(p.x, p.y, Math.atan2(p.x - p.look[0], p.look[1] - p.y), undefined, [false]); else land(p.x, p.y);
  openMap(false); say(own(p.n), ''); store();
}
// Every place by its name beside the map, for a finger that would miss a dot.
function listTrips() {
  const list = (title, all) => [Object.assign(document.createElement('h2'), {textContent: t(title)}), ...all.map(p => { const b = Object.assign(document.createElement('button'), {textContent: own(p.n)}); b.addEventListener('click', () => travel(p)); return b; })];
  $('#trips').replaceChildren(...list('tripSpots', places.spots), ...list('tripPlaces', places.places));
}
function openMap(on = $('#map').hidden) { $('#map').hidden = !on; keys.clear(); if (on) { document.exitPointerLock?.(); drawMap(); listTrips(); } }
$('#map').addEventListener('click', ev => {
  const c = $('#map canvas'); if (ev.target.closest('#trips')) return; if (ev.target !== c) return openMap(false); const r = c.getBoundingClientRect(), x = WEST + (ev.clientX - r.left) / r.width * 1000 * SPOT, y = NORTH - (ev.clientY - r.top) / r.height * 1600 * SPOT;
  const p = [...places.places].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (p && Math.hypot(p.x - x, p.y - y) < 260) travel(p);
});

// --- Controls ----------------------------------------------------------------
const acts = {jump() { if (wayOf(me)?.hop) return wayOf(me).hop(); if (!me.air && !me.way && !me.held && me.swim < .3) { me.air = true; me.vz = 5.2; } }, scooter() { if (me.swim > .3 || me.air || talking() || me.held) return; const way = wayOf(me); if (way) (way.leave ?? way.stuck)?.(me); else rideScooter(); }, use: act, next, hand: () => pocket.use(), map: () => openMap(), help: () => commands(), hour() { me.hour = (me.hour + 1) % 24; score(); }};
const BIND = {Space: 'jump', KeyF: 'scooter', KeyE: 'use', Tab: 'next', KeyG: 'hand', KeyM: 'map', Semicolon: 'map', KeyT: 'hour', KeyH: 'help'};
addEventListener('keydown', ev => { if (!me.playing || ev.ctrlKey || ev.metaKey || ev.altKey) return; if (talking() && $('#map').hidden) { ev.preventDefault(); if (!ev.repeat) talkKey(ev.code); return; } if (ev.code === 'Escape') return openMap(false); const letter = ev.key.toLowerCase(), act = letter === 'm' || letter === 'μ' ? 'map' : BIND[ev.code]; if (act && !(act === 'map' && !'mμ'.includes(letter))) { ev.preventDefault(); if (!ev.repeat || act === 'hour') acts[act](); return; } if (!$('#map').hidden) return; if (/^(Key[WASD]|Arrow|Shift)/.test(ev.code)) { ev.preventDefault(); keys.add(ev.code); } });
addEventListener('keyup', ev => keys.delete(ev.code)); addEventListener('blur', () => keys.clear());
const look = (dx, dy) => { me.yaw -= dx * .0032; me.pitch = Math.max(-1.2, Math.min(.55, me.pitch - dy * .0026)); };
const nearer = k => { me.dist = Math.max(1.6, Math.min(14, me.dist * k)); };
const view = $('#view'), drag = grip({turn: (dx, dy) => look(dx * 1.5, dy * 1.5), spread: k => nearer(1 / k)});
view.addEventListener('pointerdown', ev => { if (!me.playing) return; if (ev.pointerType === 'mouse') { try { view.requestPointerLock?.()?.catch?.(() => {}); } catch { /* dragging still turns the view */ } } drag.down(ev.pointerId, ev.clientX, ev.clientY); try { view.setPointerCapture(ev.pointerId); } catch { /* the pointer is gone */ } });
view.addEventListener('pointermove', ev => { if (document.pointerLockElement === view) look(ev.movementX, ev.movementY); else drag.move(ev.pointerId, ev.clientX, ev.clientY); });
for (const e of ['pointerup', 'pointercancel']) view.addEventListener(e, ev => drag.up(ev.pointerId));
view.addEventListener('wheel', ev => { ev.preventDefault(); nearer(Math.exp(ev.deltaY * .0012)); }, {passive: false});
const pad = $('#stick'), knob = pad.firstElementChild, tilt = ev => { const r = pad.getBoundingClientRect(); let x = (ev.clientX - r.left - 62) / 46, y = -(ev.clientY - r.top - 62) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; knob.style.transform = `translate(${x * 38}px,${-y * 38}px)`; };
pad.addEventListener('pointerdown', ev => { pad.setPointerCapture(ev.pointerId); tilt(ev); }); pad.addEventListener('pointermove', ev => { if (pad.hasPointerCapture(ev.pointerId)) tilt(ev); }); for (const e of ['pointerup', 'pointercancel']) pad.addEventListener(e, () => { stick.x = stick.y = 0; knob.style.transform = ''; });
for (const q of ['#pads', '#commands']) $(q).addEventListener('click', ev => { const a = ev.target.closest('[data-act]')?.dataset.act; if (a) acts[a](); });
everyFinger($('#hud')); $('#card').addEventListener('click', () => $('#card').classList.remove('on'));
// A button keeps no focus, so that the space bar goes on jumping.
for (const [q, a] of [['#help', 'help'], ['#mini', 'map']]) $(q).addEventListener('click', ev => { ev.currentTarget.blur(); acts[a](); });

// --- Loop --------------------------------------------------------------------
// The four wall lanterns nearest the walker light the lane at night.
const lamps = Array.from({length: 4}, () => new THREE.PointLight(0xffb566, 0, 14, 1.6));
function lightLamps() { const near = light.night > .05 ? lights.map(p => [Math.hypot(p[0] - me.x, p[1] - me.y), p]).filter(q => q[0] < 45).sort((a, b) => a[0] - b[0]) : []; lamps.forEach((l, i) => { l.intensity = near[i] ? 14 * light.night * ramp(45, 32, near[i][0]) : 0; if (near[i]) l.position.copy(V(...near[i][1])); }); }
let last = 0, tick = 0; const facing = new THREE.Vector3();
// Chunks around the walker, then what is dressed around the eye: each part in a frame of its own while walking, all at once by `stream`.
function streamNear() { refresh(); for (const c of chunks.values()) if (c.fine) c.fine.visible = Math.hypot(Math.max(0, Math.abs(me.x - c.x) - 500), Math.max(0, Math.abs(me.y - c.y) - 500)) < 300; streamChunks(me.x, me.y, c => { c.parts = new THREE.Group(); for (const m of buildRoads(c)) c.parts.add(m); town.add(c.parts); const p = c.parts; /* Walls and plants join later, softly. */ p.addEventListener('childadded', e => arrive(e.child)); later.settled(c.x, c.y, 500).then(() => c.parts === p && layStones(c, p)).then(() => c.parts === p && plantChunk(c, p)).then(() => dressTrees(scene, chunks)).catch(e => console.warn(e)); }, c => { /* Each has a geometry of its own, the copies' buffers besides. */ c.parts.traverse(m => { if (m.isInstancedMesh) m.dispose(); m.geometry?.dispose(); }); town.remove(c.parts); c.parts = c.wood = c.trees = c.rocks = c.walls = c.wallsFar = null; }); }
// What stands around a spot, at once.
const settle = (x, y) => { later.finish(x, y); streamNear(); };
const visit = () => visitFoil(me, {scene, floor, say, settle});
const DRESS = [() => dressRoads(town, chunks, me.x, me.y), () => dressTrees(scene, chunks, me.x, me.y), () => dressRocks(scene, chunks, me.x, me.y), () => dressGround(scene, me.x, me.y), () => dressShingle(scene), () => dressLitter(scene)];
function stream() { later.finish(0, 0, Infinity); admitAll(); streamNear(); for (const f of DRESS) f(); }
export function frame(dt) {
  clock.value += dt; let pace = 0; const open = $('#map').hidden;
  if (me.playing && open) { me.hour = (me.hour + dt / 90) % 24; pace = move(dt); }
  const A = avatar.root; A.position.copy(V(me.x, me.y, me.swim > .5 ? WATER - SWIM + .06 : me.z)); A.rotation.set(0, me.face, 0); poseAvatar({phase: me.phase, pace, run: me.run, swim: me.swim, stroke: me.stroke, air: me.air ? 1 : 0, time: clock.value, ride: ['ride', 'sit'].includes(wayOf(me)?.pose) ? 1 : 0, seated: wayOf(me)?.pose === 'sit' ? wayOf(me).high : 0, hands: carry(me, dt)});
  const way = wayOf(me); if (way && !me.scooter) { if (way.seat) { A.translateX(way.seat[0]); A.translateY(way.seat[1]); A.translateZ(way.seat[2]); } way.draw?.(me, dt); }
  foilFrame(dt); livePeople(clock.value, dt, me); drawHeld(me);
  const stood = !me.scooter && me.parked; scooter.visible = me.scooter || !!stood && Math.hypot(stood.x - me.x, stood.y - me.y) < 250;
  if (stood && scooter.visible) { scooter.position.copy(V(stood.x, stood.y, stood.z)); scooter.rotation.order = 'YXZ'; scooter.rotation.set(0, stood.face, .12); }
  if (me.scooter) { scooter.position.copy(A.position); const f = [-Math.sin(me.face), Math.cos(me.face)], tilt = Math.atan2(floor(me.x + f[0] * .7, me.y + f[1] * .7) - floor(me.x - f[0] * .7, me.y - f[1] * .7), 1.4); for (const o of [scooter, A]) { o.rotation.order = 'YXZ'; o.rotation.set(tilt, me.face, -(me.lean || 0)); } A.translateZ(.33); A.translateY(.27); scooter.wheels.forEach(w => { w.rotation.x -= me.speed * dt / .25; }); }
  scooter.beam.position.copy(scooter.position); scooter.beam.quaternion.copy(scooter.quaternion); scooter.lamp.intensity = me.scooter ? 60 * light.night : 0;
  if (game.view) { const {at, to, fov} = game.view; camera.position.copy(V(...at)); camera.lookAt(V(...to)); camera.fov = fov; camera.updateProjectionMatrix(); eye.value.copy(camera.position); avatar.root.visible = way?.pose !== 'hidden'; }
  else aim(dt);
  setHour(scene, me.hour, game.view ? camera.position : A.position, camera.getWorldDirection(facing)); nightWindows(); rockBoats(clock.value, camera.position.x, -camera.position.z, camera); yieldTo(camera.position); live(clock.value, camera.position.x, -camera.position.z, light.night);
  // Behind the film the ground is shaped in larger slices, and one picture in ten is drawn.
  if (jumped) { jumped = false; visit(); streamNear(); for (const f of DRESS) f(); }
  mouldOn(me.playing ? .8 : 12); later.some(me.playing ? 4 : 12, me.x, me.y); admit(renderer, camera, clock.value); pour(renderer); send(renderer, me.playing ? 4 : 12); const turn = ++tick % 12; if (turn === 0) streamNear(); else DRESS[[2, 4, 6, 8, 10, 11].indexOf(turn)]?.(); if (turn === 0) { lightLamps(); if (me.playing) { discover(); visit(); const s = shore(me.x, me.y); sound.mix({sea: .5 * Math.exp(-Math.max(0, s - 5) / 45) + .03 + (wayOf(me)?.wash?.() ?? 0), wind: .1 + .35 * ramp(60, 240, me.z) + .012 * Math.abs(me.speed), cicada: .5 * (1 - light.night) * ramp(8, 11, me.hour) * Math.min(1, nearTrees.length / 160) * ramp(.9, .1, light.sunset), engine: steering(me) ? wayOf(me).engine ?? .07 : 0, rev: wayOf(me)?.rev?.(me) ?? 48 + 4.5 * Math.abs(me.speed)}); } } if (tick % 180 === 0 && me.playing) store();
  if (me.playing) { if (tick % 6 === 0) lookAround(me); pointOut(camera); compass(); speed(me); minimap(me, marks()); } hideBehindHills(scene, ground, camera.position); if (me.playing || game.view || tick % 10 === 0) picture.draw(scene, camera);
}
function loop(t) { requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000); last = t; if (game.paused) return; frame(dt); if (dt < .05) picture.pace(dt); }

// Words of the start button, kept as a key for the next change of language.
const label = key => { $('#play').dataset.t = key; $('#play').textContent = t(key); };
onLanguage(() => { $('#ticks').replaceChildren(); $('#card').classList.remove('on'); if (!me.playing) return; discover(); if (!$('#map').hidden) { drawMap(); listTrips(); } });
async function boot() {
  const island = loadWorld(); makeAhead(island);
  const [p] = await Promise.all([get('data/places.json').then(r => r.json()), island, loadShops(), loadLanguage(), loadFigure().catch(e => console.error(e))]); places = p; const rolling = roll(); if (!thin) await rolling; levelQuays();
  const old = Number.isFinite(saved.x), here = old ? [saved.x, saved.y, saved.yaw] : places.start;
  picture.begin(scene); buildTerrain(scene); buildHorizon(scene); buildSea(picture.water); settleHouses(); later.add(...buildPlaces(scene), ...farJobs(here).map(j => ({...j, rank: 1}))); town.add(houses); buildLife(scene, floor); buildRent(me, floor); buildDrive(me, floor); buildPeople(scene, floor); buildHeld(scene); embark(me, floor, say, settle); tables(me, SERVICE, scene); tables(me, CAFE, scene); scene.add(avatar.root, scooter, scooter.beam, ...lamps); avatar.root.visible = true;
  later.complete(here[0], here[1], later.PLANTED, world.chunk); land(here[0], here[1], here[2], later.AT_BUTTON); if (old) { me.hour = saved.hour; me.seen = new Set(saved.seen); me.rung = new Set(saved.rung); me.parked = saved.parked ?? null; pocket.fill(saved.pocket); restore(saved.rent); if (killed) remount(saved); }
  if (!me.parked) parkNear();
  $('#play').disabled = false; open(); label(old ? 'resume' : 'start'); $('#reset').hidden = !old; requestAnimationFrame(loop);
}
// The flight over the island behind the title, given back when the walk starts. Once running it moves by itself, so the long work of the start waits for it, a second at most; on a thin line, where it cannot be running in time, not at all.
const film = $('#film'), still = matchMedia('(prefers-reduced-motion: reduce)').matches; let rolling;
const roll = () => rolling ??= new Promise(r => { if (still) return r(); film.addEventListener('playing', () => setTimeout(r, 50), {once: true}); setTimeout(r, 1000); film.play().catch(r); });
// On a thin line, told by the time three.js took, the still picture holds until the island has arrived.
const lib = performance.getEntriesByType('resource').find(e => e.name.includes('three.module')), thin = lib && lib.transferSize > 0 && lib.responseEnd - lib.responseStart > 60; if (!thin) roll();
function endFilm() { film.classList.add('off'); setTimeout(() => { film.pause(); film.replaceChildren(); film.load(); film.hidden = true; }, 1300); }
function play() { watch(); sound.startSound(); me.playing = true; endFilm(); $('#title').classList.add('off'); $('#hud').hidden = false; view.focus?.(); score(); startCommands(touch); if (!me.seen.size) say(t('title'), t('arrive')); }
$('#play').addEventListener('click', play);
$('#reset').addEventListener('click', () => { me.seen.clear(); me.rung.clear(); me.hour = 9; take(me, null); giveBack(); sendBack(); me.parked = null; pocket.fill([]); guide(null); land(...places.start); parkNear(); store(); play(); });
export const game = {me, keys, stick, camera, scene, renderer, picture, world, chunks, get places() { return places; }, land, frame, floor, shore, blocked, acts, foilHere, stream, later, ground, discover, goal, openMap, offer, talk, talking, endTalk, deeds, pocket, guide, guided, nearby, ways, remount, take: id => take(me, id), paused: false,
  // A fixed camera {at, to, fov} in place of the walker's, to frame a view.
  view: null}; window.game = game;
boot().catch(e => { console.error(e); label('failed'); });
