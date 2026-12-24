// The tour of the Laertis: from its berth at Grikos out of the bay, past the rock of Kalikatsou and Petra towards Diakofti,
// a wide turn, back up and stern first to the quay. Metres, seconds, radians; no scene.
import {smooth, timed} from '../voyage.js';

// Stern to the spur of the eastern quay, bow to the south.
export const BERTH = {x: 7.5, y: -2209.8, a: -Math.PI / 2};
const TOP = 13, SLOW = 4, SPIN = 16, GAIN = .6;
// Where the bow turns before it backs in.
const AHEAD = [8, -2240];
const SEA = [[8, -2238], [22, -2310], [45, -2440], [46, -2650], [66, -2860], [46, -2980], [31, -3085], [47, -3124], [86, -3140], [125, -3124], [141, -3085], [140, -2930], [125, -2650], [95, -2470], [55, -2350], [22, -2270], AHEAD];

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

export const course = (() => {
  const C = timed(smooth(through([[BERTH.x, BERTH.y], ...SEA])), TOP, 0, 1, GAIN), last = C.at(-1), round = turn(last.a, BERTH.a);
  for (let k = 1; k <= 30; k++) { const s = k / 30; C.push({...last, v: 0, t: last.t + SPIN * s, a: last.a + round * s * s * (3 - 2 * s)}); }
  const back = smooth(through([AHEAD, [BERTH.x, BERTH.y]])).map(([x, y]) => [x, y, BERTH.a]);
  C.push(...timed(back, SLOW, C.at(-1).t, -1, GAIN).slice(1)); return C;
})();
export const LONG = course.at(-1).t;
// Where the boat is t seconds after casting off: {x, y, a, v}, a the heading of the bow from east to north, v negative astern.
export function sailing(t) {
  if (t <= 0 || t >= LONG) return {...BERTH, v: 0};
  let i = 0, j = course.length - 1; while (j - i > 1) { const m = i + j >> 1; if (course[m].t <= t) i = m; else j = m; }
  const p = course[i], q = course[j], s = (t - p.t) / (q.t - p.t || 1), mix = k => p[k] + (q[k] - p[k]) * s;
  return {x: mix('x'), y: mix('y'), a: p.a + turn(p.a, q.a) * s, v: mix('v')};
}
// Metres between a spot and the course.
export const clearOf = (x, y) => course.reduce((m, p) => Math.min(m, Math.hypot(p.x - x, p.y - y)), 1e9);

// Half beam of the deck, u metres ahead of the middle: a curve to a point at each end.
export const half = u => { const s = u / 12 + .5; return 2 * (1 - Math.abs(s < .48 ? (.48 - s) / .48 : (s - .48) / .52) ** 2.25); };
// The open deck, in metres ahead of the middle of the boat and to port: what stands on it, and where one comes aboard.
export const DECK = {u: [-5.3, 4.8], stands: [[-4.8, -4.5, .15], [-3.95, -2.2, .98], [-1.65, 2.5, .98]], start: [-4.7, .45]};
const onDeck = (u, v) => u > DECK.u[0] && u < DECK.u[1] && Math.abs(v) < half(u) - .18 && !DECK.stands.some(([a, b, w]) => u > a && u < b && Math.abs(v) < w);
// A step on the deck, along the gunwale or a wall when they are in the way.
export function pace([u, v], du, dv) { return onDeck(u + du, v + dv) ? [u + du, v + dv] : onDeck(u + du, v) ? [u + du, v] : onDeck(u, v + dv) ? [u, v + dv] : [u, v]; }
export const world = ({x, y, a}, [u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)];
