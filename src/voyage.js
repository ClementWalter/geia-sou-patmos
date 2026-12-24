// Course of the ferry: off the quay of Skala, round the bay and the open sea before it, back stern first to its berth. Metres, seconds, radians; no scene.
// Alongside the pier, port side to; it leaves and comes back sideways, by its thrusters, through the place OPEN abreast of the berth.
export const BERTH = {x: -1622.95, y: 21.75, a: 2.57};
const ASIDE = 11, SIDE = 26, OPEN = {...BERTH, x: BERTH.x + ASIDE * Math.sin(BERTH.a), y: BERTH.y - ASIDE * Math.cos(BERTH.a)};
const TOP = 8, GAIN = .22, SLOW = 2.4, EASE = 60;
// Off the berth: straight ahead, then to starboard on a circle until the bow is at OFF; the same way is taken astern on the return.
const CLEAR = 40, ROUND = 220, OFF = 1.75;
const SEA = [[-1744, 250], [-1702, 306], [-1605, 325], [-1510, 295], [-1425, 210], [-1330, 85], [-1240, -80], [-1120, -230], [-965, -360], [-815, -405], [-705, -340], [-695, -225], [-790, -145], [-960, -115], [-1100, -50], [-1215, 60], [-1310, 150], [-1430, 200], [-1570, 200]];

const bend = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
function off() {
  const {x, y, a} = OPEN, P = [], ahead = (p, d) => [p[0] + d * Math.cos(a), p[1] + d * Math.sin(a), a]; for (let d = 0; d < CLEAR; d += 2) P.push(ahead([x, y], d));
  const q = ahead([x, y], CLEAR), c = [q[0] + ROUND * Math.sin(a), q[1] - ROUND * Math.cos(a)]; for (let k = 0, n = 86; k <= n; k++) { const h = a + (OFF - a) * k / n; P.push([c[0] - ROUND * Math.sin(h), c[1] + ROUND * Math.cos(h), h]); } return P;
}
// Line through the points of the sea, from the end of the way off and back to it.
function round(from) {
  const pts = [from.at(-24), from.at(-1), ...SEA, from.at(-1)], P = [], n = 40; pts.push(pts.at(-1).map((v, k) => 2 * v - SEA.at(-1)[k]).slice(0, 2));
  for (let i = 1; i < pts.length - 2; i++) for (let k = 0; k < n; k++) { const t = k / n, [p, q, r, s] = [-1, 0, 1, 2].map(o => pts[i + o]); P.push([0, 1].map(e => .5 * (2 * q[e] + (r[e] - p[e]) * t + (2 * p[e] - 5 * q[e] + 4 * r[e] - s[e]) * t * t + (3 * q[e] - p[e] - 3 * r[e] + s[e]) * t ** 3))); }
  P.push(from.at(-1).slice(0, 2)); return P;
}
// Each point becomes the mean of its neighbours, fewer towards the ends, which stay; the bow lies along the line.
export function smooth(P) {
  const S = P.map((_, i) => { const w = Math.min(16, i, P.length - 1 - i); let x = 0, y = 0; for (let k = i - w; k <= i + w; k++) { x += P[k][0]; y += P[k][1]; } return [x / (2 * w + 1), y / (2 * w + 1)]; });
  return S.map((p, i) => { const b = S[Math.min(i + 1, S.length - 1)], a = S[Math.max(i - 1, 0)]; return [p[0], p[1], Math.atan2(b[1] - a[1], b[0] - a[0])]; });
}
// Times at the points of a leg, `top` at most; `rest` tells whether it starts, and ends, at rest.
export function timed(P, top, t0, way, gain = GAIN, rest = [true, true]) {
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const all = L.at(-1), pace = s => Math.min(top, Math.sqrt(2 * gain * Math.max(.05, Math.min(rest[0] ? s : 1e9, rest[1] ? all - s : 1e9)))); let t = t0; return P.map((p, i) => { if (i) t += (L[i] - L[i - 1]) / pace((L[i] + L[i - 1]) / 2); return {t, x: p[0], y: p[1], a: p[2], v: rest[0] && !i || rest[1] && i === P.length - 1 ? 0 : way * pace(L[i])}; });
}
export const course = (() => {
  const slide = (t0, p, q) => Array.from({length: 27}, (_, k) => { const s = k / 26, e = s * s * (3 - 2 * s); return {t: t0 + SIDE * s, x: p.x + (q.x - p.x) * e, y: p.y + (q.y - p.y) * e, a: BERTH.a, v: 0}; });
  const out = off(), C = [...slide(0, BERTH, OPEN), ...timed(smooth([...out, ...round(out).slice(1)]), TOP, SIDE, 1).slice(1)], last = C.at(-1);
  // Turns on the spot with its thrusters until the stern looks to the way back.
  const turn = bend(last.a, OFF); for (let k = 1; k <= 30; k++) { const s = k / 30; C.push({...last, v: 0, t: last.t + EASE * s, a: last.a + turn * s * s * (3 - 2 * s)}); }
  C.push(...timed([...out].reverse(), SLOW, C.at(-1).t, -1).slice(1)); C.push(...slide(C.at(-1).t, OPEN, BERTH).slice(1)); return C;
})();
export const LONG = course.at(-1).t;
// Where the ferry is t seconds after leaving: {x, y, a, v}, a the heading of the bow from east to north, v negative astern.
export function sailing(t) {
  if (t <= 0 || t >= LONG) return {...BERTH, v: 0}; let i = 0, j = course.length - 1; while (j - i > 1) { const m = i + j >> 1; if (course[m].t <= t) i = m; else j = m; }
  const p = course[i], q = course[j], s = (t - p.t) / (q.t - p.t || 1), mix = k => p[k] + (q[k] - p[k]) * s; return {x: mix('x'), y: mix('y'), a: p.a + bend(p.a, q.a) * s, v: mix('v')};
}
// Metres between a spot and the line of the ferry.
export const clearOf = (x, y) => course.reduce((m, p) => Math.min(m, Math.hypot(p.x - x, p.y - y)), 1e9);

// The open top deck, in metres ahead of the middle of the ferry and to port: its rails, and what stands on it.
export const DECK = {z: 14.93, u: [-29.3, 11.4], v: [-6.45, 6.45], stands: [[-29.4, -21.6, 3.35], [-22, -9.6, 2.75]], start: [2, -4]};
const onDeck = (u, v) => u > DECK.u[0] && u < DECK.u[1] && v > DECK.v[0] && v < DECK.v[1] && !DECK.stands.some(([a, b, w]) => u > a && u < b && Math.abs(v) < w);
// A step on the deck, along the rail or the wall when they are in the way.
export function pace([u, v], du, dv) { return onDeck(u + du, v + dv) ? [u + du, v + dv] : onDeck(u + du, v) ? [u + du, v] : onDeck(u, v + dv) ? [u, v + dv] : [u, v]; }
export const world = ({x, y, a}, [u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)];
