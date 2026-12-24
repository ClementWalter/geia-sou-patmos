// The tour of the Laertis: from its berth at Grikos to the rock of Kalikatsou, Petra, Diakofti and the cove of Psili Ammos,
// and stern first back to the quay; the long empty stretches between are left out. Metres, seconds, radians; no scene.
import {smooth, timed} from '../voyage.js';

// Stern to the spur of the eastern quay, bow to the south.
export const BERTH = {x: 7.5, y: -2209.8, a: -Math.PI / 2};
// Speeds of a wooden ketch under engine, ahead and astern; seconds of its turn before the quay; what it gains a second.
const TOP = 4.5, SLOW = 2.4, SPIN = 15, GAIN = .6;
// Where the bow turns before it backs in.
const AHEAD = [8, -2240];
// The stretches one sails, a short dark between two of them: out of the bay; past the rock of Kalikatsou and Petra; before the isthmus of Diakofti; into the cove of Psili Ammos; home.
const LEGS = [
  [[BERTH.x, BERTH.y], [8, -2238], [16, -2290], [20, -2315]],
  [[64, -2815], [66, -2860], [46, -2980], [40, -3015]],
  [[-90, -3700], [-97, -3785]],
  [[-1765, -4850], [-1690, -4868], [-1625, -4895]],
  [[48, -2300], [22, -2272], AHEAD],
];

// A curve through the points, a point every metre or two.
function through(pts) {
  const all = [pts[0], ...pts, pts.at(-1)], P = [];
  for (let i = 1; i < all.length - 2; i++) {
    const n = Math.ceil(Math.hypot(all[i + 1][0] - all[i][0], all[i + 1][1] - all[i][1]) / 2);
    for (let k = 0; k < n; k++) { const t = k / n, [p, q, r, s] = [-1, 0, 1, 2].map(o => all[i + o]); P.push([0, 1].map(e => .5 * (2 * q[e] + (r[e] - p[e]) * t + (2 * p[e] - 5 * q[e] + 4 * r[e] - s[e]) * t * t + (3 * q[e] - p[e] - 3 * r[e] + s[e]) * t ** 3))); }
  }
  return [...P, pts.at(-1)];
}
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// Each stretch, a point every metre or two: {t, x, y, a, v}.
export const legs = (() => {
  let t = 0; const all = LEGS.map((pts, i) => { const L = timed(smooth(through(pts)), TOP, t, 1, GAIN, [i === 0, i === LEGS.length - 1]); t = L.at(-1).t; return L; });
  const C = all.at(-1), last = C.at(-1), round = turn(last.a, BERTH.a); for (let k = 1; k <= 30; k++) { const s = k / 30; C.push({...last, v: 0, t: last.t + SPIN * s, a: last.a + round * s * s * (3 - 2 * s)}); }
  C.push(...timed(smooth(through([AHEAD, [BERTH.x, BERTH.y]])).map(([x, y]) => [x, y, BERTH.a]), SLOW, C.at(-1).t, -1, GAIN).slice(1)); return all;
})();
export const course = legs.flat(), LONG = course.at(-1).t;
// Seconds at which each stretch begins, and which one is sailed at t.
export const starts = legs.map(L => L[0].t);
export const legAt = t => Math.max(0, starts.findLastIndex(s => s <= t));
// Where the boat is t seconds after casting off: {x, y, a, v}, a the heading of the bow from east to north, v negative astern.
export function sailing(t) {
  if (t <= 0 || t >= LONG) return {...BERTH, v: 0};
  const L = legs[legAt(t)]; let i = 0, j = L.length - 1; while (j - i > 1) { const m = i + j >> 1; if (L[m].t <= t) i = m; else j = m; }
  const p = L[i], q = L[j], s = (t - p.t) / (q.t - p.t || 1), mix = k => p[k] + (q[k] - p[k]) * s;
  return {x: mix('x'), y: mix('y'), a: p.a + turn(p.a, q.a) * s, v: mix('v')};
}
// How dark the picture is at t, 0 to 1: whole while one stretch gives way to the next.
const DARK = .3, DIM = 1;
export const veil = t => starts.slice(1).reduce((v, s) => Math.max(v, Math.min(1, (DIM - Math.abs(t - s)) / (DIM - DARK))), 0);
// Seconds after casting off of a word {leg, at}: `at` seconds into a stretch, or once moored without one.
export const moment = ({leg, at = 0}) => (starts[leg] ?? LONG) + at;
// Metres between a spot and the course.
export const clearOf = (x, y) => course.reduce((m, p) => Math.min(m, Math.hypot(p.x - x, p.y - y)), 1e9);

// Half beam at the rail, u metres ahead of the middle: a curve to a point at each end.
export const half = u => { const s = u / 12 + .5; return 2 * (1 - Math.abs(s < .48 ? (.48 - s) / .48 : (s - .48) / .52) ** 2.25); };
// The open deck, in metres ahead of the middle of the boat and to port: what stands on it, and where the trip begins, to starboard, near the seat and clear of the wheel.
export const DECK = {u: [-5.3, 4.8], stands: [[-4.8, -4.5, .3], [-3.95, -2.2, 1.11], [-1.65, 2.5, 1.11]], start: [-1.9, -1.3]};
// Metres kept from the rail, whose foot the deck does not reach: legs stay inboard. Beside the wheelhouse that leaves no way aft.
const INBOARD = .36;
const onDeck = (u, v) => u > DECK.u[0] && u < DECK.u[1] && Math.abs(v) < half(u) - INBOARD && !DECK.stands.some(([a, b, w]) => u > a && u < b && Math.abs(v) < w);
// A step on the deck, along the gunwale or a wall when they are in the way; where the gunwale closes in on the way, along its curve.
export function pace([u, v], du, dv) {
  const along = [u + du, v - Math.sign(v) * Math.abs(du)];
  return [[u + du, v + dv], [u + du, v], along, [u, v + dv]].find(p => onDeck(...p)) ?? [u, v];
}
export const world = ({x, y, a}, [u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)];
