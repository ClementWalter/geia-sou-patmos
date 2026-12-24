// The wing foil in the game: the instructor of Petra, the wing one takes, the ride from the water's edge, the wind one sees, the round of buoys.
import * as THREE from 'three';
import {V, blocked, clock, shore, WATER} from '../world.js';
import {newBody} from '../figure.js';
import {offer, deeds, pocket, guide, guided} from '../actions.js';
import {stand} from '../people.js';
import {Wake} from '../wake.js';
import {ways, take} from '../ways.js';
import {dim} from '../veil.js';
import {get} from '../get.js';
import {own, t} from '../language.js';
import {buildFoil, splash} from './model.js';
import {dressFoil, INSTRUCTOR, SPOT} from './stand.js';
import {WIND, SPLASH, launch, sail, heave, stance} from './sail.js';
import {BUOYS, follow, fresh} from './course.js';

const HALF = Math.PI / 2, LOOK = {verb: 'do_talkInstructor', shirt: [.12, .45, .48], shorts: [.9, .4, .3], hair: [1.6, 1.4, 1], skin: [.8, .68, .6], tall: 1};
// Metres off the beach where the instructor calls, and where the sea ends for a board; seconds between two calls, and of the dark on the way back.
const FAR = 800, END = 1400, CALL = 20, COVER = 1;
// Metres off the shore a board needs; off a hull, its wing's reach.
const SHALLOW = 4;
// The word for each way of falling; seconds between two words on the wind.
const FELL = {turn: 'foilTurn', landing: 'foilLanding', struck: 'foilStruck'}, AGAIN = 3;
const away = (x, y) => Math.hypot(x - SPOT.x, y - SPOT.y);
const sea = {open: (x, y) => shore(x, y) < -SHALLOW && away(x, y) < END && !blocked(x, y, WATER, 1.6, 1.2)};

// Streaks the wind draws on the water round the rider, none nearer than CLEAR metres.
const STREAKS = 60, SPREAD = 34, CLEAR = 5;
function buildStreaks(scene) {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, .035).rotateX(-HALF), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: .28}), STREAKS), o = new THREE.Object3D(), to = WIND.from + Math.PI, c = Math.cos(to), s = Math.sin(to), wrap = v => ((v + SPREAD) % (2 * SPREAD) + 2 * SPREAD) % (2 * SPREAD) - SPREAD;
  m.name = 'foil-wind'; m.frustumCulled = false; m.visible = false; scene.add(m);
  return {mesh: m, at(x, y, now) {
    for (let k = 0; k < STREAKS; k++) {
      const gone = now * (4 + k % 5 * .5), u = wrap(k * 17.3 + gone * c - x), v = wrap(k * 29.7 + gone * s - y), edge = Math.min(1 - Math.max(Math.abs(u), Math.abs(v)) / SPREAD, (Math.hypot(u, v) - CLEAR) / 12);
      o.position.copy(V(x + u, y + v, WATER + .1)); o.rotation.y = to; o.scale.set((1 + k % 4 * .5) * Math.max(0, Math.min(1, 3 * edge)) + .001, 1, 1); o.updateMatrix(); m.setMatrixAt(k, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }};
}
// The buoys, the next one to round in yellow.
function buildBuoys(scene) {
  const ball = new THREE.SphereGeometry(.6, 16, 12), next = new THREE.MeshStandardMaterial({color: 0xffc83a, emissive: 0x6a4a00, roughness: .5}), other = new THREE.MeshStandardMaterial({color: 0xe0601c, roughness: .5});
  const all = BUOYS.map(([x, y]) => { const m = new THREE.Mesh(ball, other); m.name = 'foil-buoy'; m.position.copy(V(x, y, WATER + .2)); m.castShadow = true; scene.add(m); return m; });
  return (which, now) => all.forEach((m, k) => { m.material = k === which % BUOYS.length ? next : other; m.position.y = WATER + .2 + .08 * Math.sin(now * 1.4 + k); });
}

/* Builds the stand and its play for `me`; returns what each frame asks of it. */
export async function buildRide(me, {scene, floor, say, settle}) {
  const {instructor} = await (await get('data/people.json')).json(); dressFoil(scene); stand(scene, 'instructor', INSTRUCTOR, LOOK, instructor);
  const foil = buildFoil(), body = newBody(cloth => cloth), spray = splash(scene), streaks = buildStreaks(scene), buoys = buildBuoys(scene), wakes = [new Wake(.38, .5, 80), new Wake(.1, .5, 80)], sign = document.querySelector('#wind');
  if (body) foil.mount(body); foil.root.visible = false; scene.add(foil.root);
  let b = null, round = fresh(), called = -1e9, left = -1e9, fell = null, bore = false, told = -1e9;
  const mark = {n: null, r: -1}, voice = line => say(own(instructor.who), own(line));
  const aim = () => { const [x, y] = BUOYS[round.next % BUOYS.length]; guide(Object.assign(mark, {x, y, n: Object.fromEntries(['fr', 'en', 'el'].map(l => [l, instructor.buoy[l]]))})); };
  // On the shingle before the instructor.
  const beach = () => ({x: INSTRUCTOR.x - 1.7 * Math.sin(INSTRUCTOR.face), y: INSTRUCTOR.y + 1.7 * Math.cos(INSTRUCTOR.face), yaw: INSTRUCTOR.face + Math.PI});
  deeds.takeWing = () => { if (!pocket.has('wing')) pocket.add('wing'); }; deeds.returnWing = () => pocket.take('wing');
  ways.foil = {
    // Nearly the same at any speed, so that a fall does not bring the eye against the wing.
    eye: 1.5, back: () => 3 + .05 * me.speed, pose: 'hidden', steer: true, out: 'do_foilBack', slow: 99, engine: 0,
    // Water against the board, silent on the foil.
    wash: () => b && stance(b) !== 'fly' ? .06 * Math.min(6, b.v) : 0,
    step(_, dt, {fw, sd}) {
      // Two keys at once each count whole, as a stick pushed into its corner.
      const a = b.a, whole = Math.hypot(fw, sd) / Math.max(Math.abs(fw), Math.abs(sd), 1e-6); if (sail(b, {open: fw * whole, helm: sd * whole}, dt, sea)) { fell = {x: b.x, y: b.y, t: clock.value}; say(t('foilFell'), t(FELL[b.why])); }
      // Said as the board begins to turn away from the wind by itself.
      if (b.bear && !bore && clock.value - told > AGAIN) { told = clock.value; say(t('foilWind'), t('foilBear')); } bore = b.bear;
      const d = Math.atan2(Math.sin(b.a - a), Math.cos(b.a - a)); me.yaw += d; me.face = b.a - HALF; Object.assign(me, {x: b.x, y: b.y, z: WATER + .7 * b.high + .5 * b.hop, speed: b.v});
      const done = follow(round, b.x, b.y, clock.value);
      if (done === 'start') say(t('foilStart'), t('foilRound')); if (done === 'end') say(t('foilEnd', {s: round.time.toFixed(1).replace('.', t('decimal'))}), ''); if (done === 'end') guide(null); else if (done) aim();
      if (away(b.x, b.y) > FAR && clock.value - called > CALL) { called = clock.value; voice(instructor.call); } return 0;
    },
    // The key of the jump: a pump in the water, a jump on the foil.
    hop: () => heave(b),
    leave() { const {x, y, yaw} = beach(), far = away(me.x, me.y) > 60; take(me, null); Object.assign(me, {x, y, yaw, face: yaw, swim: 0, vx: 0, vy: 0}); left = clock.value; if (far) settle(x, y); me.z = floor(x, y); return true; },
    home: beach,
  };
  // Off across the wind, on the side with more water.
  const off = (x, y) => { const free = a => { let d = 0; while (d < 200 && sea.open(x + d * Math.cos(a), y + d * Math.sin(a))) d += 4; return d; }; return [WIND.from + HALF, WIND.from - HALF].sort((p, q) => free(q) - free(p))[0]; };
  offer({at: () => pocket.has('wing') && sea.open(me.x, me.y) ? [me.x, me.y, me.z] : null, reach: 1, mark: false, verb: 'do_foilOn', when: () => !me.air && away(me.x, me.y) < FAR, act() {
    b = launch(me.x, me.y, off(me.x, me.y)); round = fresh(); fell = null; take(me, 'foil'); me.yaw = me.face = b.a - HALF; me.z = WATER; say(t('do_foilOn'), t('foilHow'));
  }});
  return () => {
    const on = me.way === 'foil', now = clock.value; dim('foil', Math.min(1, Math.max(0, 1 - (now - left) / COVER)));
    foil.root.visible = streaks.mesh.visible = on; sign.hidden = !on; buoys(round.next, now); spray.at(fell?.x ?? 0, fell?.y ?? 0, fell ? now - fell.t : 9);
    if (!on) { if (b) { b = null; round = fresh(); if (guided() === mark) guide(null); } for (const w of wakes) w.fade(now); return; }
    const what = stance(b), up = what === 'fly'; foil.root.position.copy(V(b.x, b.y, WATER)); foil.root.rotation.y = b.a - HALF; foil.board.position.y = b.high + b.hop + (up ? 0 : .03 * Math.sin(now * 2.1)); foil.board.rotation.set(up ? 0 : -.02 * Math.min(5, b.v), 0, -b.lean);
    const passing = b.pass < 1; foil.pose({stance: what, wingSide: passing ? b.from : b.side, pass: passing ? b.pass * b.pass * (3 - 2 * b.pass) : 0, sheet: b.sheet > 0 ? b.sheet : 0, crouch: b.hop > 0 ? .5 : 0, fall: Math.min(1, (SPLASH - b.down) / .5), t: now});
    // Behind the board while it floats, behind the mast once it flies.
    wakes[up ? 1 : 0].follow(b.x - .7 * Math.cos(b.a), b.y - .7 * Math.sin(b.a), b.a, b.hop > 0 ? 0 : b.v, now); wakes[up ? 0 : 1].fade(now); streaks.at(b.x, b.y, now);
    sign.querySelector('i').style.transform = `rotate(${me.yaw + HALF - WIND.from + Math.PI}rad)`; const words = t('wind', {v: Math.round(WIND.force * 3.6)}), said = sign.querySelector('span'); if (said.textContent !== words) said.textContent = words;
  };
}
