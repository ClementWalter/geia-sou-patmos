// The walker: a figure in linen shirt, shorts and straw hat that walks, runs, jumps, swims and rides.
// Local axes: feet at the origin, y up, facing -z.
import * as THREE from 'three';
import {hash} from './world.js';

const seeded = () => { let k = 0; return () => hash(++k, 17); };
function canvasTex(n, draw) { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const vlam = (color, more) => new THREE.MeshLambertMaterial({color, ...more});
// Leg segments, hip height and arm segments (m).
const FIG = {thigh: .43, shin: .43, ankle: .07, upper: .29, fore: .26, shoulder: .168};

export const avatar = (() => {
  const root = new THREE.Group(); root.name = 'avatar'; 
  // Woven linen: fine threads and a few soft vertical folds.
  const linen = canvasTex(256, (g, n) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, n, n);
    const r = seeded('linen');
    for (let k = 0; k < 26; k++) { const x = r() * n, w = 6 + r() * 16; const q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, 'rgba(90,80,70,0)'); q.addColorStop(.5, `rgba(90,80,70,${.05 + r() * .1})`); q.addColorStop(1, 'rgba(90,80,70,0)'); g.fillStyle = q; g.fillRect(x, 0, w, n); }
    for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(120,110,95,${r() * .09})`; r() < .5 ? g.fillRect(r() * n, r() * n, 20, 1) : g.fillRect(r() * n, r() * n, 1, 20); }
  });
  const straw = canvasTex(128, (g, n) => {
    g.fillStyle = '#e9dcb8'; g.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y += 4) for (let x = 0; x < n; x += 8) { g.fillStyle = (x / 8 + y / 4) % 2 ? 'rgba(120,90,40,.22)' : 'rgba(255,250,230,.35)'; g.fillRect(x, y, 7, 3); }
  });
  for (const t of [linen, straw]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  straw.repeat.set(6, 2);
  const m = {
    skin: vlam(0xb98a68), hair: vlam(0x3b2a1e), shirt: vlam(0xe9ecec, {map: linen, side: THREE.DoubleSide}), shorts: vlam(0x35506b, {map: linen, side: THREE.DoubleSide}),
    straw: vlam(0xffffff, {map: straw, side: THREE.DoubleSide}), ribbon: vlam(0x274a63), leather: vlam(0x6b4a2f),
  };
  const add = (parent, g, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
    const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = o.receiveShadow = true; parent.add(o); return o;
  };
  const joint = (parent, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j; };
  // Turned volume from [radius, height] pairs, smoothed along its length.
  const turned = (pairs, seg = 20) => {
    const c = new THREE.CatmullRomCurve3(pairs.map(([r, y]) => new THREE.Vector3(r, y, 0)));
    return new THREE.LatheGeometry(c.getPoints(pairs.length * 4).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)), seg);
  };
  const ball = r => new THREE.SphereGeometry(r, 18, 14);
  const tilt = joint(root, 0, .93, 0), hips = joint(tilt, 0, 0, 0), chest = joint(hips, 0, .08, 0);
  // Shorts' seat, belt, shirt hanging over it, neck.
  add(hips, turned([[.0, -.13], [.125, -.12], [.16, -.04], [.15, .03], [.1, .06]]), m.shorts, 0, 0, 0, 1, 1, .76);
  add(chest, turned([[.178, -.15], [.176, -.06], [.164, .04], [.162, .16], [.178, .28], [.176, .36], [.14, .425], [.075, .46], [.058, .47]], 28), m.shirt, 0, 0, 0, 1.04, 1, .78);
  add(chest, turned([[.052, .42], [.048, .5], [.05, .56]], 14), m.skin);
  const head = joint(chest, 0, .54, 0);
  add(head, ball(.1), m.skin, 0, .085, -.012, .8, 1.12, .98);
  add(head, ball(.104), m.hair, 0, .108, .012, .84, 1.02, .98);
  add(head, ball(.018), m.skin, 0, .075, -.112, .8, 1.2, 1);
  for (const s of [-1, 1]) add(head, ball(.024), m.skin, s * .083, .075, .004, .5, 1.25, .9);
  const hat = joint(head, 0, .135, .008); hat.rotation.x = .1;
  add(hat, turned([[.215, -.02], [.17, -.006], [.112, .004], [.106, .05], [.098, .1], [.07, .118], [0, .12]], 30), m.straw);
  add(hat, turned([[.1135, .008], [.111, .022], [.1085, .038]], 30), m.ribbon);
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const arm = joint(chest, s * FIG.shoulder, .385, 0);
    add(arm, turned([[.0, .046], [.034, .036], [.05, 0], [.053, -.09], [.058, -.19]], 16), m.shirt);
    add(arm, turned([[.046, -.1], [.043, -.2], [.036, -FIG.upper]], 12), m.skin);
    const elbow = joint(arm, 0, -FIG.upper, 0);
    add(elbow, ball(.037), m.skin);
    add(elbow, turned([[.036, 0], [.039, -.07], [.03, -.18], [.024, -FIG.fore]], 12), m.skin);
    add(elbow, ball(.036), m.skin, 0, -FIG.fore - .05, -.006, .6, 1.5, 1);
    add(elbow, ball(.014), m.skin, -s * .012, -FIG.fore - .035, -.036, .8, 2.2, .8);
    arms.push({arm, elbow, s});
    const leg = joint(hips, s * .085, -.04, 0);
    add(leg, turned([[.05, .05], [.092, .0], [.094, -.12], [.09, -.26], [.093, -.3]], 18), m.shorts);
    add(leg, turned([[.07, -.2], [.06, -.32], [.05, -FIG.thigh]], 14), m.skin);
    const knee = joint(leg, 0, -FIG.thigh, 0);
    add(knee, ball(.051), m.skin);
    // The calf bulges backwards.
    add(knee, turned([[.049, 0], [.054, -.09], [.05, -.19], [.034, -.34], [.032, -FIG.shin]], 14), m.skin, 0, 0, .008);
    const foot = joint(knee, 0, -FIG.shin, 0);
    add(foot, ball(.05), m.skin, 0, -.028, -.045, .82, .62, 2.1);
    const sandal = joint(foot, 0, 0, 0);
    add(sandal, new THREE.BoxGeometry(.088, .016, .25), m.leather, 0, -.062, -.045);
    for (const z of [-.02, -.1]) add(sandal, new THREE.TorusGeometry(.042, .008, 5, 12, Math.PI), m.leather, 0, -.05, z, 1.02, 1.05, 1);
    legs.push({leg, knee, foot, sandal, s});
  }
  return {root, tilt, hips, chest, head, hat, arms, legs, yaw: 0, swim: 0, pace: 0, stroke: 0, dist: 0, splash: 0};
})();

// Pose of the figure: walk cycle from the distance covered (`phase`), `run` 0-1, `swim` 0-1, `air` while jumping.
export function poseAvatar({phase, pace, run, swim, stroke, air, time, ride = 0}) {
  const A = avatar, mix = THREE.MathUtils.lerp, walk = Math.min(1, pace / 1.3), crawl = swim * Math.min(1, pace / .5), dry = 1 - swim;
  let low = 0;
  for (const {leg, knee, foot, s} of A.legs) {
    const p = phase + (s > 0 ? 0 : Math.PI), kick = Math.sin(stroke * 3 + (s > 0 ? 0 : Math.PI)), tread = Math.sin(time * 2.6 + (s > 0 ? 0 : Math.PI));
    let th = mix(.42, .62, run) * walk * Math.sin(p) + .06 * run * walk, kn = -.06 - walk * mix(.85, 1.35, run) * Math.max(0, Math.cos(p)) - .12 * walk * run;
    if (air) { th = mix(th, s > 0 ? .7 : .1, air); kn = mix(kn, s > 0 ? -1.1 : -.5, air); }
    const wetTh = mix(.35 + .35 * tread, .2 * kick, crawl), wetKn = mix(-.7 + .3 * tread, -.16 + .14 * kick, crawl);
    leg.rotation.x = mix(th, wetTh, swim); knee.rotation.x = mix(kn, wetKn, swim);
    foot.rotation.x = mix(-(th + kn) * .75, -.9, swim);
    const total = th + kn;
    low = Math.max(low, FIG.thigh * Math.cos(th) + FIG.shin * Math.cos(total) + FIG.ankle);
  }
  // Seated on the scooter: thighs forward, feet on the board.
  if (ride) { for (const {leg, knee, foot, s} of A.legs) { leg.rotation.x = 1.25; knee.rotation.x = -1.2; foot.rotation.x = .05; leg.rotation.z = s * .12; } low = .52; }
  else for (const {leg} of A.legs) leg.rotation.z = 0;
  const breath = Math.sin(time * 1.7) * .012, sway = walk * dry;
  for (const {arm, elbow, s} of A.arms) {
    const p = phase + (s > 0 ? Math.PI : 0), a = stroke + (s > 0 ? 0 : Math.PI), scull = Math.sin(time * 2.2 + (s > 0 ? 0 : .6));
    // Front crawl: the arm comes over the head from behind, then pulls under the chest.
    const over = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    arm.rotation.x = mix(mix(.03 + mix(.38, .75, run) * walk * Math.sin(p), .9, .5 * (air || 0)), mix(.75, -over, crawl), swim);
    arm.rotation.z = mix(s * (.09 + .02 * breath), s * mix(.75 + .25 * scull, .12, crawl), swim);
    elbow.rotation.x = mix(.16 + walk * mix(.25, 1.35, run) + walk * .2 * Math.max(0, Math.sin(p)), mix(.35, over < Math.PI ? 1.1 * Math.sin(over) : .25, crawl), swim);
  }
  if (ride) for (const {arm, elbow, s} of A.arms) { arm.rotation.set(.85, 0, s * .12); elbow.rotation.x = .5; }
  // Hips and shoulders turn against each other; a runner leans forward.
  A.hips.rotation.y = sway * .1 * Math.sin(phase); A.hips.rotation.z = sway * .035 * Math.cos(phase);
  A.chest.rotation.y = -sway * .2 * Math.sin(phase); A.chest.rotation.x = -.02 - sway * mix(.03, .16, run) + breath * .5;
  A.chest.rotation.z = -sway * .03 * Math.cos(phase);
  A.head.rotation.set(sway * .05 + crawl * .55, sway * .1 * Math.sin(phase) + crawl * .5 * Math.max(0, Math.sin(stroke)), 0);
  // In the water the body lies along the surface when it moves, stands in it when it rests.
  A.tilt.rotation.set(-mix(0, mix(.12, 1.42, crawl), swim), 0, crawl * .32 * Math.sin(stroke), 'YXZ');
  A.tilt.position.y = mix(low + .04, mix(.86, 1.24, crawl) + .025 * Math.sin(time * 1.9), swim);
  // Hat and sandals stay on the beach.
  A.hat.visible = swim < .5; for (const {sandal} of A.legs) sandal.visible = swim < .5;
}

