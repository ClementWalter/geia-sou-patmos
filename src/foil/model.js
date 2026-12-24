// The wing foil as it is seen: an inflatable wing of about four metres, a board on a mast with two foils, and the hands and feet of its rider.
// Frame of `root`: origin on the water under the middle of the board, nose towards -z, +x to the right, y up.
import * as THREE from 'three';
import {WATER} from '../world.js';

// Deck above the water when the board floats; mast below the deck; highest rise on the foil (m).
export const DECK = .12, MAST = .75, RISE = .6;
// Own colours, no brand.
const INK = 0x1d2430, TEAL = 0x138a8a, CORAL = 0xe8634a, FOAM = 0xf1ede2, BLACK = 0x17181a, CARBON = 0x23262c;

const paint = (color, o = {}) => new THREE.MeshStandardMaterial({color, roughness: .5, metalness: 0, ...o});
const mesh = (g, m, name) => { const q = new THREE.Mesh(g, m); q.name = name; q.castShadow = true; return q; };
const UP = new THREE.Vector3(0, 1, 0);
// A round bar from a to b.
function bar(a, b, r, m, name) {
  const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, d.length(), 8), q = mesh(g, m, name);
  q.position.copy(a).addScaledVector(d, .5); q.quaternion.setFromUnitVectors(UP, d.normalize()); return q;
}

// --- Wing ---------------------------------------------------------------------
// Wing frame: origin at the front handle, x along the span, the strut running aft along +z, the canopy arching towards +y.
const SPAN = 2;
// Leading edge at a share of the half span, -1 to 1: swept back and dropped at the tips.
const lead = s => new THREE.Vector3(SPAN * s * (1 - .06 * s * s), .1 - .36 * s * s, -.18 + .85 * s * s);
// Trailing edge: hollow between the strut and the tips.
const trail = s => new THREE.Vector3(SPAN * s, .02 - .4 * s * s, 1.2 - .1 * s * s - .12 * Math.sin(Math.PI * Math.abs(s)));
// Point of the canopy at (s, t), t from the leading to the trailing edge, billowed by `full`.
function cloth(s, t, full, out = new THREE.Vector3()) {
  const a = lead(s), b = trail(s), k = Math.pow(Math.abs(s), 3); out.lerpVectors(a, b, t * (1 - .75 * k));
  out.y += full * .2 * Math.sin(Math.PI * t) * (1 - s * s) + full * .12 * Math.sin(Math.PI * Math.abs(s)) * (1 - t); return out;
}
// A share of the canopy, s0 to s1 along the span and t0 to t1 across it, as a grid that `billow` moves.
function panel(s0, s1, t0, t1, ns, nt, material, name) {
  const g = new THREE.BufferGeometry(), idx = [], st = [];
  for (let i = 0; i <= ns; i++) for (let j = 0; j <= nt; j++) st.push(s0 + (s1 - s0) * i / ns, t0 + (t1 - t0) * j / nt);
  for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) { const a = i * (nt + 1) + j, b = a + nt + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(st.length / 2 * 3), 3)); g.setIndex(idx);
  const q = mesh(g, material, name); q.userData.st = st; return q;
}
function billow(panels, full) {
  const p = new THREE.Vector3();
  for (const q of panels) {
    const P = q.geometry.attributes.position, st = q.userData.st;
    for (let i = 0; i < P.count; i++) { cloth(st[2 * i], st[2 * i + 1], full, p); P.setXYZ(i, p.x, p.y, p.z); }
    P.needsUpdate = true; q.geometry.computeVertexNormals(); q.geometry.computeBoundingSphere();
  }
}
// Places of the handles in the wing frame: the front one on the leading edge, the others along the strut.
export const HANDLES = {front: new THREE.Vector3(0, -.08, -.02), back: new THREE.Vector3(0, -.12, .55), aft: new THREE.Vector3(0, -.12, .82)};
export function buildWing() {
  const wing = new THREE.Group(); wing.name = 'wing';
  const teal = paint(TEAL, {side: THREE.DoubleSide}), coral = paint(CORAL, {side: THREE.DoubleSide}), foam = paint(FOAM, {side: THREE.DoubleSide}), tube = paint(INK), black = paint(BLACK);
  const window = paint(0xbfe6ea, {transparent: true, opacity: .22, side: THREE.DoubleSide, roughness: .15, depthWrite: false});
  // Canopy: coral by the leading edge, teal behind, pale tips, a window on each side of the strut.
  const panels = [];
  for (const q of [-1, 1]) {
    const [a, b] = q < 0 ? [-.74, 0] : [0, .74];
    panels.push(panel(a, b, 0, .24, 14, 3, coral, 'canopy'), panel(a, b, .78, 1, 14, 3, teal, 'canopy'), panel(q * .1, q * .6, .24, .78, 7, 5, window, 'window'),
      panel(0, q * .1, .24, .78, 2, 5, teal, 'canopy'), panel(q * .6, q * .74, .24, .78, 2, 5, teal, 'canopy'), panel(q * .74, q, 0, 1, 6, 6, foam, 'canopy'));
  }
  billow(panels, 1); wing.add(...panels);
  // Inflated leading edge, thinner at the tips, and the strut from its middle.
  const N = 40, curve = new THREE.CatmullRomCurve3(Array.from({length: 21}, (_, i) => lead(i / 10 - 1)));
  const le = new THREE.TubeGeometry(curve, N, .1, 10), P = le.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= N; i++) { curve.getPointAt(i / N, c); const thin = 1 - .65 * Math.abs(2 * i / N - 1) ** 2; for (let j = 0; j <= 10; j++) { const k = i * 11 + j; v.fromBufferAttribute(P, k).sub(c).multiplyScalar(thin).add(c); P.setXYZ(k, v.x, v.y, v.z); } }
  le.computeVertexNormals(); wing.add(mesh(le, tube, 'leading-edge'));
  const strut = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, .25, .5, .75, 1].map(t => cloth(0, t, 1).add(new THREE.Vector3(0, -.05, 0)))), 16, .065, 8);
  wing.add(mesh(strut, tube, 'strut'));
  for (const [name, at] of Object.entries(HANDLES)) { const loop = mesh(new THREE.TorusGeometry(.075, .014, 6, 12, Math.PI), black, 'handle-' + name); loop.position.copy(at).y += .05; loop.rotation.set(Math.PI, Math.PI / 2, 0); wing.add(loop); }
  // A boom under the strut carries the two after handles; posts tie it, and the front handle, to the strut.
  const under = t => cloth(0, t, 1).add(new THREE.Vector3(0, -.1, 0)), along = z => (z - lead(0).z) / (trail(0).z - lead(0).z), high = HANDLES.back.y + .05;
  const boom = [new THREE.Vector3(0, high, HANDLES.back.z - .12), new THREE.Vector3(0, high, HANDLES.aft.z + .12)];
  wing.add(bar(boom[0], boom[1], .018, black, 'handle-boom'));
  for (const at of boom) wing.add(bar(at, under(along(at.z)), .018, black, 'handle-post'));
  wing.add(bar(new THREE.Vector3(0, HANDLES.front.y + .05, HANDLES.front.z), under(along(HANDLES.front.z)), .018, black, 'handle-post'));
  wing.userData.billow = full => { if (Math.abs(full - wing.userData.full) < .02) return; wing.userData.full = full; billow(panels, full); }; wing.userData.full = 1;
  return wing;
}

// --- Board and foil -----------------------------------------------------------
// Outline of the board seen from above: half width along the length, nose at -.75, tail at .75.
function deck() {
  const s = new THREE.Shape(); s.moveTo(0, .75);
  s.bezierCurveTo(.24, .72, .31, .35, .3, 0); s.bezierCurveTo(.3, -.45, .26, -.66, .2, -.69); s.lineTo(-.2, -.69); s.bezierCurveTo(-.26, -.66, -.3, -.45, -.3, 0); s.bezierCurveTo(-.31, .35, -.24, .72, 0, .75);
  // Drawn with the nose at +y of the shape, which lies at -z of the board; the nose rises.
  const g = new THREE.ExtrudeGeometry(s, {depth: .06, bevelEnabled: true, bevelThickness: .03, bevelSize: .035, bevelOffset: -.035, bevelSegments: 3, curveSegments: 16}).rotateX(-Math.PI / 2);
  const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const z = P.getZ(i), lift = Math.max(0, -z - .4); P.setY(i, P.getY(i) - .06 + .5 * lift * lift); }
  g.computeVertexNormals(); return g;
}
// A foil: a thin swept blade with a section, span across x, chord along z.
function blade(span, chord, sweep, droop) {
  const g = new THREE.BoxGeometry(span, .016, chord, 16, 1, 4), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const s = 2 * P.getX(i) / span, c = P.getZ(i) / chord, round = Math.sqrt(Math.max(.02, 1 - .9 * s * s)), thick = 1 - (2 * c) ** 2 * .85;
    P.setXYZ(i, P.getX(i), P.getY(i) * (.4 + 1.2 * thick) - droop * s * s, c * chord * round + sweep * s * s);
  }
  g.computeVertexNormals(); return g;
}
export function buildBoard() {
  const board = new THREE.Group(); board.name = 'board'; const top = new THREE.Group(); top.position.y = DECK; board.add(top);
  const hull = paint(FOAM, {roughness: .3}), pad = paint(TEAL, {roughness: .9}), stripe = paint(CORAL), carbon = paint(CARBON, {roughness: .25, metalness: .3});
  top.add(mesh(deck(), hull, 'hull'));
  const grip = mesh(new THREE.BoxGeometry(.46, .006, .82), pad, 'pad'); grip.position.set(0, .032, .12); top.add(grip);
  const line = mesh(new THREE.BoxGeometry(.08, .006, .4), stripe, 'stripe'); line.position.set(0, .032, -.45); top.add(line);
  const mast = mesh(new THREE.BoxGeometry(.018, MAST, .11), carbon, 'mast'); mast.position.set(0, -MAST / 2 - .08, .28); top.add(mast);
  const low = -MAST - .08, fuselage = bar(new THREE.Vector3(0, low, .08), new THREE.Vector3(0, low, .86), .022, carbon, 'fuselage'); top.add(fuselage);
  const front = mesh(blade(.9, .17, .1, .05), carbon, 'front-foil'); front.position.set(0, low - .01, .12); const rear = mesh(blade(.4, .09, .05, -.03), carbon, 'rear-foil'); rear.position.set(0, low, .84); top.add(front, rear);
  return board;
}

// --- Rider --------------------------------------------------------------------
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
// Turns the two bones of a limb so that its end reaches `target`, its middle joint bent towards `pole`; all in the frame of the body's root.
function reach(body, [upper, lower, end], target, pole) {
  const J = body.joints, root = body.root, inRoot = o => root.worldToLocal(o.getWorldPosition(V())), turnOf = o => root.getWorldQuaternion(Q()).invert().multiply(o.getWorldQuaternion(Q()));
  J[upper].quaternion.identity(); J[lower].quaternion.identity(); root.updateWorldMatrix(true, true);
  const from = inRoot(J[upper]), a = J[lower].position.length(), b = J[end].position.length(), way = V().subVectors(target, from), d = THREE.MathUtils.clamp(way.length(), Math.abs(a - b) + .01, a + b - .005);
  way.normalize(); const side = V().copy(pole).addScaledVector(way, -pole.dot(way)).normalize(), cos = (a * a + d * d - b * b) / (2 * a * d);
  const first = V().copy(way).multiplyScalar(cos).addScaledVector(side, Math.sqrt(Math.max(0, 1 - cos * cos))), second = V().copy(way).multiplyScalar(d).addScaledVector(first, -a).normalize();
  const set = (name, child, dir) => { const above = turnOf(J[name].parent), world = Q().setFromUnitVectors(J[child].position.clone().normalize().applyQuaternion(above), dir).multiply(above); J[name].quaternion.copy(above.invert().multiply(world)); J[name].updateWorldMatrix(false, true); };
  set(upper, lower, first); set(lower, end, second);
}

/* Where each part of the rider goes, by stance, the wing downwind on the side `q` (-1 left, 1 right): turn of the body from
   the nose towards the wing (share of a right angle), height of the hips above the deck, lean of the back, feet as
   [across, above the deck, along] for the front and the back one, direction the knees point. */
const STANCES = {
  kneel: {turn: .25, hips: .52, lean: .25, feet: [[.14, .1, .3], [.14, .1, .52]], knee: [.15, -.5, -1]},
  stand: {turn: .7, hips: .84, lean: .18, feet: [[.03, .08, -.26], [-.03, .08, .34]], knee: [.8, 0, -.5]},
  fly: {turn: .72, hips: .74, lean: .3, feet: [[.03, .08, -.22], [-.03, .08, .4]], knee: [.8, 0, -.5]},
};
// 0 to 1 as `x` goes from a to b, without a corner.
const ease = (x, a = 0, b = 1) => THREE.MathUtils.smoothstep(x, a, b);

/* Poses a body of src/figure.js, child of the board, its wrists on `hands` {L, R} (positions in the frame of the board).
   `q`: side of the wing, -1 to 1; `from` and `pass`: the side left and how far the wing is to the other; `shift`: how far each
   hand is from the front handle to the back one, 0 to 1, for elbows; `crouch` 0-1 for the pump. */
export function poseRider(body, {stance, q = 1, from = q, pass = 0, shift, crouch = 0, t = 0}, hands) {
  if (!body.limbs) return;
  const S = STANCES[stance] || STANCES.stand, J = body.joints, root = body.root, yaw = -q * S.turn * Math.PI / 2, over = Math.sin(Math.PI * pass), kneel = stance === 'kneel';
  root.position.set(-q * .04, DECK + .03, .05); root.rotation.set(0, yaw, 0); body.tilt.position.set(0, 0, 0); body.tilt.rotation.set(0, 0, 0);
  for (const j of Object.values(J)) j.quaternion.identity();
  const hip = J.hips, rest = body.restHips ??= hip.position.y;
  hip.position.y = S.hips - .12 * crouch - .1 * over * (kneel ? 0 : 1) + .008 * Math.sin(2.2 * t) * (stance === 'fly' ? 1 : .3); hip.rotation.set(-S.lean * .4, 0, 0); J.spine.rotation.x = -S.lean * .35; J.chest.rotation.x = -S.lean * .25; J.head.rotation.x = S.lean * .6; J.head.rotation.y = q * S.turn * .9;
  root.updateWorldMatrix(true, true);
  // Board frame to the body's.
  const own = p => V().copy(p).applyMatrix4(root.matrix.clone().invert()), dir = d => V().copy(d).applyQuaternion(root.quaternion.clone().invert()).normalize();
  // The body faces the wing: its left is forward when the wing is on the right. The feet change places in a pass.
  const lead = from > 0 ? 'L' : 'R', step = ease(pass, .15, .85);
  // Place k of the stance (front, back), the wing on side `w`.
  const place = (k, w) => { const [across, up, along] = S.feet[k]; return V().set(kneel ? w * (k ? across : -across) : w * across, DECK + .03 + up - (kneel ? .03 : 0), along); };
  for (const side of ['L', 'R']) {
    const k = side === lead ? 0 : 1, at = place(k, from).lerp(place(1 - k, -from), step);
    // Each foot goes round on its own side of the board, lifted.
    at.x += (side === 'L' ? -.14 : .14) * Math.sin(Math.PI * step); at.y += .06 * Math.sin(Math.PI * step);
    const knee = THREE.MathUtils.lerp(k ? 1 : -1, k ? -1 : 1, step);
    reach(body, [`thigh.${side}`, `shin.${side}`, `foot.${side}`], own(at), dir(V().set(q * S.knee[0] + (kneel ? q * knee * .1 : 0), S.knee[1], S.knee[2])));
    // Soles on the deck, toes towards the wing.
    const foot = J[`foot.${side}`], above = root.getWorldQuaternion(Q()).invert().multiply(foot.parent.getWorldQuaternion(Q()));
    foot.quaternion.copy(above.invert()); if (kneel) foot.quaternion.multiply(Q().setFromAxisAngle(V().set(1, 0, 0), -1.2));
  }
  root.updateWorldMatrix(true, true);
  for (const side of ['L', 'R']) {
    // Elbows down, and out to their own side while the wing is overhead.
    reach(body, [`upperarm.${side}`, `forearm.${side}`, `hand.${side}`], own(hands[side]), dir(V().set(-q * .4 + (side === 'L' ? -over : over), -1, shift[side] - .5)));
    for (const finger of ['fingers', 'tips']) J[`${finger}.${side}`]?.quaternion.setFromAxisAngle(body.limbs.find(L => L.side === side).curl, 1.2);
  }
  hip.userData.rest = rest;
}

// --- The whole ----------------------------------------------------------------
/* Wing, board and, if given, the body that rides it. `pose(state)`: {stance: 'kneel'|'stand'|'fly'|'fall', wingSide: -1|1,
   sheet: 0..1, pass: 0..1, crouch: 0..1, fall: 0..1, t}; `wingSide` may lie between -1 and 1. The caller moves `root` and `board` (height, lean, pitch). */
export function buildFoil() {
  const root = new THREE.Group(), board = buildBoard(), wing = buildWing(); root.name = 'wingfoil'; board.add(wing); root.add(board);
  const foil = {root, board, wing, rider: null};
  // One rides barefoot.
  foil.mount = body => { foil.rider = body; body.barefoot?.(); board.add(body.root); return foil; };
  foil.pose = ({stance = 'stand', wingSide = 1, sheet = 1, pass = 0, crouch = 0, fall = 0, t = 0} = {}) => {
    // In a tack or a gybe the wing rolls over the head, nearly flat, to the other side, and the hands change one after the other.
    // `q` runs from -1 to 1 without a jump; the body turns with its sign.
    const q = wingSide * (1 - 2 * pass), over = Math.sin(Math.PI * pass), side = q < 0 ? -1 : 1, clamped = THREE.MathUtils.clamp(q, -1, 1), kneeling = stance === 'kneel' ? 1 : 0, low = stance === 'kneel' ? .42 : 0;
    const flat = 1 - sheet;
    // Span rising towards the wind over the rider's head; the strut aft, turned out as the wing is let go.
    const span = V().set(.74 + .16 * flat, -q * (.52 - .36 * flat), 0).normalize();
    const aft = V().set(q * .22 * flat, -.1, 1).normalize(); aft.addScaledVector(span, -aft.dot(span)).normalize();
    // The canopy arches downwind, or up: x, then y = the belly, then z = aft.
    const belly = V().crossVectors(aft, span);
    wing.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(span, belly, aft));
    wing.position.set(q * (.55 + .12 * flat - .2 * kneeling), DECK + 1.56 - .6 * low - .1 * kneeling + (stance === 'fly' ? .1 : .2) * over + .1 * flat + .012 * Math.sin(3 * t), -.42 + .1 * flat + .1 * kneeling + .08 * over);
    wing.userData.billow(.25 + .75 * sheet + .03 * Math.sin(17 * t) * flat);
    // In a fall the wing drops flat on the water on its side.
    if (stance === 'fall') { wing.position.x += q * .9 * fall; wing.position.y = THREE.MathUtils.lerp(wing.position.y, DECK + .12, fall); wing.quaternion.slerp(Q().setFromAxisAngle(UP, q * .5), fall); }
    wing.updateMatrix();
    if (foil.rider) {
      // The hand that led goes from the front handle to the back one, the other the opposite way, the latter first; they
      // take turns, and the one that arrives holds beside the front handle until it is free.
      const lead = wingSide > 0 ? 'L' : 'R', trail = wingSide > 0 ? 'R' : 'L', aft = flat > .7 ? HANDLES.front.clone().setX(wingSide * .08) : HANDLES.back;
      const beside = new THREE.Vector3((trail === 'L' ? -1 : 1) * 0.07, -0.1, 0.02).lerp(HANDLES.front, ease(pass, .8, 1));
      const come = ease(pass, .08, .4), go = ease(pass, .46, .78), at = {[lead]: V().lerpVectors(HANDLES.front, aft, go), [trail]: V().lerpVectors(aft, beside, come)};
      if (pass >= 1) at[trail].copy(HANDLES.front);
      const hands = {L: at.L.applyMatrix4(wing.matrix), R: at.R.applyMatrix4(wing.matrix)};
      poseRider(foil.rider, {stance, q: clamped, from: wingSide, pass, shift: {[lead]: go, [trail]: 1 - come}, crouch, t}, hands);
      // Thrown off: tipping away from the wing, then upright in the water to the chest beside the board.
      if (stance === 'fall') { const r = foil.rider.root; r.position.x -= side * 1.1 * fall; r.position.y -= 1.35 * fall * fall; r.rotation.z = side * 1.4 * Math.sin(Math.PI * fall); }
    }
  };
  foil.pose();
  return foil;
}

/* Water thrown up where the rider falls: `at(x, y, t)` shows it at a place, t seconds after the fall. Fine drops fly, drawn
   out along their fall, and a ring of foam spreads on the water; all gone after 1.2 s. */
export function splash(scene) {
  const N = 480, o = new THREE.Object3D(), water = (opacity, o = {}) => paint(0xdcecf0, {transparent: true, opacity, roughness: .2, depthWrite: false, ...o});
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(.016, 5, 3), water(.75), N), ring = new THREE.Mesh(new THREE.RingGeometry(.72, 1, 40, 1).rotateX(-Math.PI / 2), water(.4));
  const rnd = (k, n) => { const v = Math.sin(k * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
  m.name = 'foil-splash'; ring.name = 'foil-splash-ring'; m.frustumCulled = false; m.visible = ring.visible = false; scene.add(m, ring);
  return {mesh: m, at(x, y, t) {
    m.visible = ring.visible = t >= 0 && t < 1.2; if (!m.visible) return;
    for (let k = 0; k < N; k++) {
      // Most drops stay low and near: the square of a share gathers them in.
      const a = 6.283 * rnd(k, 1), far = rnd(k, 2), out = .2 + 1.7 * far * far, up = .8 + 3.4 * rnd(k, 3) * (1 - .6 * far), h = up * t - 4.9 * t * t, r = .15 + .35 * rnd(k, 5) + out * t;
      o.position.set(x + Math.cos(a) * r, WATER + Math.max(0, h), -y + Math.sin(a) * r); const size = h < -.05 ? 0 : (.5 + rnd(k, 4)) * (1 - t / 1.2); o.scale.set(size, size * (1 + .6 * Math.abs(up - 9.8 * t)), size); o.updateMatrix(); m.setMatrixAt(k, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    ring.position.set(x, WATER + .02, -y); ring.scale.setScalar(.4 + 1.9 * t); ring.material.opacity = .4 * (1 - t / 1.2);
  }};
}
