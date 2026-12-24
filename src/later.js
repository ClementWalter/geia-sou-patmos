// Work of the start put off until after the button: jobs done piece by piece, nearest to the walker first.
/* A job {x, y, reach, work, rank, first}: centre and half side of the square it fills, metres; `work(late)` a generator that yields after each small piece and shows its things only when it ends; `rank`: it waits for the jobs of a lower one that share its square, 0 if not given; `first` when it must stand before the button, `soon` when it comes before all that is not. */
const jobs = [], waiting = []; let current = null;
// Metres around the walker within which nothing may be missing.
export const NEAR = 800;
// The same as the start button opens: the walker has not moved, and what the camera faces is marked `first`.
export const AT_BUTTON = 300;
// Metres around the walker within which the plants too stand as the button opens, on every side.
export const PLANTED = 150;
export const gap = (j, x, y) => Math.hypot(Math.max(0, Math.abs(x - j.x) - j.reach), Math.max(0, Math.abs(y - j.y) - j.reach));
const share = (a, b) => Math.abs(a.x - b.x) < a.reach + b.reach && Math.abs(a.y - b.y) < a.reach + b.reach;
export const add = (...list) => { jobs.push(...list); };
export const left = () => jobs.length;
// Metres to the nearest thing still missing.
export const missing = (x, y) => jobs.reduce((d, j) => Math.min(d, gap(j, x, y)), Infinity);
// The job itself, or the one it must wait for.
function ready(j) { for (let k; (k = jobs.find(k => (k.rank ?? 0) < (j.rank ?? 0) && share(k, j)));) j = k; return j; }
const nearest = (x, y) => { const d = j => gap(j, x, y) - (j.soon ? 1e6 : 0), j = jobs.reduce((m, j) => !m || d(j) < d(m) ? j : m, null); return j && ready(j); };
// Settled once no job is left in a square: what is laid out around houses and places waits for it.
export const settled = (x, y, reach) => new Promise(done => { waiting.push({x, y, reach, done}); wake(); });
function wake() { for (const w of waiting.filter(w => !jobs.some(j => share(j, w)))) { waiting.splice(waiting.indexOf(w), 1); w.done(); } }
// One piece of a job. One that fails is given up, the others go on.
function piece(j, late) {
  try { j.run ||= j.work(late); if (!j.run.next().done) return; } catch (e) { console.error(e); }
  jobs.splice(jobs.indexOf(j), 1); if (current === j) current = null; wake();
}
// Everything within `near` metres of a spot, and what must stand `first`, at once.
export function finish(x, y, near = NEAR, late = false) { for (const j of jobs.filter(j => j.first || gap(j, x, y) < near)) while (jobs.includes(j)) piece(ready(j), late); }
// The squares of side `side` that come within `near` of a spot, built whole at once: what is laid out over one waits for all its jobs.
export function complete(x, y, near, side) {
  const lo = v => Math.floor((v - near) / side), hi = v => Math.floor((v + near) / side), reach = side / 2;
  for (let i = lo(x); i <= hi(x); i++) for (let k = lo(y); k <= hi(y); k++) for (const j of jobs.filter(j => share(j, {x: i * side + reach, y: k * side + reach, reach}))) while (jobs.includes(j)) piece(ready(j), false);
}
/* Pieces for about `budget` milliseconds. A job begun is ended first, unless it has fallen farther than `near`: then the nearest goes ahead. */
export function some(budget, x, y, near = NEAR, now = () => performance.now()) {
  const end = now() + budget; if (!current || gap(current, x, y) > near) current = nearest(x, y);
  while (current && now() < end) { piece(current, true); current ||= nearest(x, y); }
}
