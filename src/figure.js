// The walker: a dressed human body on a skeleton, that walks, runs, jumps, swims and rides; the scooter; other bodies from the same mould.
// Local axes: feet at the origin, y up, facing -z.
import * as THREE from 'three';
import {leg as gait} from './gait.js';
import {buildScooter} from './scooter.js';
import {get, texture} from './get.js';
import {arrived} from './world.js';

const HOME = new URL('../assets/models/life/', import.meta.url).href, X = new THREE.Vector3(1, 0, 0), DOWN = new THREE.Vector3(0, -1, 0);
const quat = () => new THREE.Quaternion(), turn = (x, y = 0, z = 0) => quat().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const empty = name => { const root = new THREE.Group(), tilt = new THREE.Group(); root.name = name; root.add(tilt); return {root, tilt, joints: {}, parts: {}, limbs: null}; };
export const avatar = empty('avatar'), scooter = buildScooter();
// What every body is made of, once loaded.
let mould = null;

function picture(name, color) { const t = texture(`${HOME}walker_${name}.webp`, arrived); t.flipY = false; t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; }
export async function loadFigure() {
  const [head, data] = await Promise.all([get(HOME + 'walker.json').then(r => r.json()), get(HOME + 'walker.bin').then(r => r.arrayBuffer())]);
  const kinds = {i2: Int16Array, u2: Uint16Array, i1: Int8Array, u1: Uint8Array}, block = Object.fromEntries(head.blocks.map(b => [b.name, new kinds[b.type](data, b.offset, b.size * b.count)]));
  const shared = {position: new THREE.BufferAttribute(Float32Array.from(block.position, v => v / 32767 * head.span), 3), normal: new THREE.BufferAttribute(Float32Array.from(block.normal, v => v / 127), 3),
    uv: new THREE.BufferAttribute(block.uv, 2, true), skinIndex: new THREE.BufferAttribute(block.skinIndex, 4), skinWeight: new THREE.BufferAttribute(block.skinWeight, 4, true)};
  // Bodies that come later are measured by them.
  for (const k in shared) shared[k].held = true;
  mould = {head, shared, index: block.index, cloth: new THREE.MeshStandardMaterial({map: picture('c', true), normalMap: picture('n'), roughnessMap: picture('m'), alphaTest: .4, side: THREE.DoubleSide})};
  assemble(avatar, mould.cloth);
}
function assemble(body, cloth, keep = () => true) {
  const {head, shared, index} = mould, {root, tilt} = body, rest = head.joints.map(j => new THREE.Vector3(...j.at)), bones = head.joints.map(j => Object.assign(new THREE.Bone(), {name: j.name}));
  head.joints.forEach((j, i) => { body.joints[j.name] = bones[i]; if (j.parent < 0) tilt.add(bones[i]); else { bones[j.parent].add(bones[i]); bones[i].position.subVectors(rest[i], rest[j.parent]); } });
  const skeleton = new THREE.Skeleton(bones, rest.map(p => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));
  for (const {name, start, count} of head.parts) {
    if (!keep(name)) continue;
    let of = index.subarray(start, start + count);
    // On a body with shoes and no hat, only the hair of the bare parts shows.
    const whole = of; if (body !== avatar && name === 'bare') { const y = shared.position; of = of.filter((_, k) => y.getY(of[k - k % 3]) > 1); }
    const g = new THREE.BufferGeometry(); for (const k in shared) g.setAttribute(k, shared[k]); g.setIndex(new THREE.BufferAttribute(of, 1));
    const m = body.parts[name] = new THREE.SkinnedMesh(g, cloth); m.name = (body === avatar ? 'walker-' : 'person-') + name; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.7); m.boundingBox = new THREE.Box3(new THREE.Vector3(-1.2, -.6, -1.4), new THREE.Vector3(1.2, 2.2, 1.4)); m.castShadow = m.receiveShadow = true; root.add(m); m.bind(skeleton, new THREE.Matrix4());
    // Shoes off: the whole of the bare parts, feet included, shows in their place.
    if (body !== avatar && name === 'bare') body.barefoot = () => { g.setIndex(new THREE.BufferAttribute(whole, 1)); if (body.parts.shoes) body.parts.shoes.visible = false; };
  }
  body.limbs = limbs(Object.fromEntries(head.joints.map((j, i) => [j.name, rest[i]]))); return body;
}
/* Head, neck and shoulders of the walker's body as it rests, facing -z, for a statue: what lies above `y0` and within `half` of the middle.
   Null while nothing is loaded. */
export function bustShape(y0 = 1.33, half = .23) {
  if (!mould) return null; const {head, shared, index} = mould, P = shared.position, pos = [], nor = [];
  for (const {name, start, count} of head.parts) {
    if (name !== 'body' && name !== 'bare') continue;
    for (let t = start; t < start + count; t += 3) { const tri = [index[t], index[t + 1], index[t + 2]]; if (tri.some(v => P.getY(v) <= y0 || Math.abs(P.getX(v)) >= half)) continue;
      for (const v of tri) { pos.push(P.getX(v), P.getY(v) - y0, P.getZ(v)); nor.push(shared.normal.getX(v), shared.normal.getY(v), shared.normal.getZ(v)); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
// Another body, bareheaded and shod, in the cloth that `dress` makes of the walker's; null while nothing is loaded.
export const newBody = dress => mould && assemble(empty('person'), dress(mould.cloth), name => name !== 'hat');
// What the rest pose tells of each side: rotations that hang the limb straight, lengths, points of the sole.
function limbs(at) {
  const hang = (a, b, to) => quat().setFromUnitVectors(b.clone().sub(a).normalize(), to.clone().normalize());
  return ['L', 'R'].map(side => {
    const p = k => at[`${k}.${side}`], s = side === 'L' ? -1 : 1, down = p('hand').clone().sub(p('forearm')), fingers = p('tips').clone().sub(p('fingers')).normalize();
    return {side, s, arm: hang(p('upperarm'), p('forearm'), new THREE.Vector3(s * .13, -1, .03)), fore: hang(p('forearm'), p('hand'), new THREE.Vector3(s * -.03, -1, 0)), curl: fingers.clone().cross(DOWN).normalize(), grip: down.normalize(),
      thigh: hang(p('thigh'), p('shin'), new THREE.Vector3(s * -.03, -1, 0)), shin: hang(p('shin'), p('foot'), new THREE.Vector3(s * -.02, -1, 0)),
      thighLength: p('thigh').distanceTo(p('shin')), shinLength: p('shin').distanceTo(p('foot')), sole: [[.075, -p('foot').y], [-.15, -p('foot').y], [-.215, -p('foot').y + .012]]};
  });
}

const mix = THREE.MathUtils.lerp, TAU = 2 * Math.PI;
// Metres of the clothed body as it sits: from the seat to the joints of the hips, from the soles to the ankles.
const UNDER = .086, ANKLE = .077;
/* How one sits on a surface `high` metres above the soles, shins upright: height of the hips, angle of the thighs from hanging. They rise a little where they slope down over an edge. */
export function perch(high, {thighLength, shinLength}) {
  const knee = shinLength + ANKLE; let up = high + UNDER, slope = 0; for (let k = 0; k < 6; k++) { slope = THREE.MathUtils.clamp((up - knee) / thighLength, -.2, .6); up = high + UNDER + .09 * Math.max(0, slope); }
  return {up, hip: Math.acos(slope)};
}
// Turn a joint, and those above it, given the orientation wanted in the frame of the trunk.
function chain(J, names, wanted) { let above = quat(); names.forEach((n, i) => { J[n].quaternion.copy(above.clone().invert().multiply(wanted[i])); above = wanted[i]; }); }
// Pose of the figure: strides from the distance covered (`phase`), `run` 0-1, `swim` 0-1, `air` while jumping.
// `show` 0-1 lifts the open right hand, as one who explains. `seated` is the height of the seat above the soles, 0 when on none.
export const poseAvatar = state => pose(avatar, state);
export function pose(body, {phase, pace, run, swim, stroke, air, time, ride = 0, seated = 0, show = 0, hands = null}) {
  if (!body.limbs) return;
  const {tilt} = body, sit = seated ? perch(seated, body.limbs[0]) : null, J = body.joints, walk = Math.min(1, pace / 1.3), crawl = swim * Math.min(1, pace / .5), t = phase / TAU, breath = Math.sin(time * 1.7), still = 1 - walk, rest = still * (1 - swim) * (air || ride ? 0 : 1) * THREE.MathUtils.clamp(2.2 * Math.sin(time * .19 + 1), -1, 1), roll = .075 * rest;
  let low = 0;
  for (const L of body.limbs) {
    const {s, side} = L, own = t + (s > 0 ? 0 : .5), g = gait(own, walk, run), kick = Math.sin(stroke * 3 + (s > 0 ? 0 : Math.PI)), tread = Math.sin(time * 2.6 + (s > 0 ? 0 : Math.PI));
    let hip = g.hip + .03 * still, knee = -g.knee - .05 * still, ankle = g.ankle + .02 * still, out = s * .035 * still;
    // At rest one leg carries the body, the other is bent and set a little aside.
    const ease = Math.max(0, -s * rest); hip += .2 * ease; knee -= .33 * ease; ankle += .13 * ease; out += s * .07 * ease - roll;
    if (air) { hip = s > 0 ? .75 : .1; knee = s > 0 ? -1.15 : -.55; ankle = -.35; }
    hip = mix(hip, mix(.35 + .35 * tread, .2 * kick, crawl), swim); knee = mix(knee, mix(-.7 + .3 * tread, -.16 + .14 * kick, crawl), swim); ankle = mix(ankle, -.9, swim);
    if (ride) { hip = 1.28; knee = -1.24; ankle = -.02; out = s * .13; }
    if (sit) { hip = sit.hip; knee = -hip; ankle = 0; }
    const foot = hip + knee + ankle, lift = Math.max(0, -foot) * (own % 1 > .35 && own % 1 < .66 ? .9 : .25) * (1 - swim);
    chain(J, ['thigh', 'shin', 'foot', 'toes'].map(k => `${k}.${side}`), [turn(hip, 0, out).multiply(L.thigh), turn(hip + knee, 0, out).multiply(L.shin), turn(foot, -s * .1, 0), turn(foot + lift, -s * .1, 0)]);
    // Lowest point of the sole under the hip.
    const y = L.thighLength * Math.cos(hip) + L.shinLength * Math.cos(hip + knee); for (const [z, h] of L.sole.slice(0, lift > .1 ? 2 : 3)) low = Math.max(low, y - h * Math.cos(foot) + z * Math.sin(foot));

    const back = own + .5, swing = mix(.36, .7, run) * walk * Math.cos(TAU * back) - .06 * run * walk, over = (((stroke + (s > 0 ? 0 : Math.PI)) % TAU) + TAU) % TAU, scull = Math.sin(time * 2.2 + (s > 0 ? 0 : .6));
    let arm = mix(mix(swing + .02 * breath * still, .5, .6 * air), mix(.75, -over, crawl), swim), side2 = mix(s * (.03 + .05 * run), s * mix(.75 + .25 * scull, .12, crawl), swim), elbow = mix(.2 + .16 * Math.max(0, s * rest) + walk * mix(.16, 1.3, run) + walk * .22 * Math.max(0, Math.cos(TAU * back)), mix(.35, over < Math.PI ? 1.1 * Math.sin(over) : .25, crawl), swim), inward = s * .22 * run * walk;
    // On a seat without a handlebar the hands rest on the thighs.
    if (sit) { arm = .32; elbow = 1.12 * sit.hip - .6; side2 = s * .08; inward = s * .12; }
    // A thing carried keeps its forearm up, a little out from the body so that it is seen from behind; higher on a chair, clear of the table.
    const holds = hands && (!ride || seated) && swim < .5 ? (s > 0 ? hands.r : hands.l) : 0;
    if (holds) { arm = mix(arm, .2, holds); elbow = mix(elbow, seated ? 1.75 : 1.3, holds); side2 = mix(side2, s * .24, holds); inward = mix(inward, 0, holds); }
    if (holds && s > 0 && hands.sip) { arm = mix(arm, .7, hands.sip); elbow = mix(elbow, 2.35, hands.sip); side2 = mix(side2, .02, hands.sip); inward = mix(inward, .25, hands.sip); }
    if (holds && s < 0 && hands.shown) { arm = mix(arm, 1.15, hands.shown); elbow = mix(elbow, .5, hands.shown); }
    if (show && s > 0) { arm = mix(arm, .42 + .05 * Math.sin(time * 2.3), show); elbow = mix(elbow, 1.25 + .16 * Math.sin(time * 3.1), show); side2 = mix(side2, .16, show); }
    if (ride && !seated) { arm = .88; elbow = .42; side2 = s * .2; inward = -s * .1; }
    chain(J, [`clavicle.${side}`, `upperarm.${side}`, `forearm.${side}`], [turn(0, -s * swing * .12, 0), turn(arm, 0, side2).multiply(L.arm), turn(arm, 0, side2).multiply(turn(elbow, inward)).multiply(L.fore)]);
    const close = ride && !seated ? 1.15 : mix(mix(.35, .75, run * walk), .05, swim); J[`fingers.${side}`].quaternion.setFromAxisAngle(L.curl, close); J[`tips.${side}`].quaternion.setFromAxisAngle(L.curl, close * 1.1); J[`hand.${side}`].quaternion.setFromAxisAngle(L.curl, ride && !seated ? -.35 : .08);
  }
  if (ride) low = sit ? sit.up : .5;
  // Pelvis and shoulders turn against each other; the pelvis drops on the side of the swinging leg; a runner leans forward.
  const sway = walk * (1 - swim) * (1 - ride), c = Math.cos(phase), n = Math.sin(phase), lean = sway * mix(.03, .17, run);
  J.hips.rotation.set(-lean * .4, sway * .11 * c, sway * .045 * n + .02 * still * Math.sin(time * .35) * (1 - swim)); J.hips.rotation.z += roll; J.hips.position.x = -sway * .02 * n + .035 * rest;
  J.spine.rotation.set(-lean * .4 - (ride ? .1 : 0), -sway * .09 * c, -sway * .03 * n - roll * .9); J.chest.rotation.set(-lean * .3 - .012 * breath, -sway * .14 * c, -sway * .02 * n - roll * .55);
  J.neck.rotation.set(lean * .5 + crawl * .3, sway * .06 * c, 0); J.head.rotation.set(lean * .5 + crawl * .35 + .03 * Math.sin(time * .5) * still, sway * .06 * c + still * .18 * Math.sin(time * .23) * (1 - swim) + crawl * .5 * Math.max(0, Math.sin(stroke)), roll * .45);
  // In the water the body lies along the surface when it moves, stands in it when it rests; a runner leaves the ground between strides.
  tilt.rotation.set(-mix(0, mix(.12, 1.42, crawl), swim), 0, crawl * .32 * Math.sin(stroke), 'YXZ');
  tilt.position.y = mix(low + sway * run * .07 * Math.max(0, Math.cos(2 * TAU * (t - .43))), mix(.86, 1.24, crawl) + .025 * Math.sin(time * 1.9), swim);
  // Hat and shoes stay on the beach.
  if (body !== avatar) return; const dry = swim < .5; avatar.parts.hat.visible = avatar.parts.shoes.visible = dry; avatar.parts.bare.visible = !dry;
}

// The walker gives way to an eye that comes inside the head.
export const yieldTo = eye => { avatar.root.visible &&= eye.distanceTo(HEAD.setFromMatrixPosition(avatar.joints.head.matrixWorld)) > .55; };
const HEAD = new THREE.Vector3();
