// What stays on screen while playing: the small map round the walker, the scooter's speed, the list of commands.
import {world, arrived} from './world.js';
import {picture} from './get.js';
import {steering} from './ways.js';
import {t} from './language.js';
import {PHONE} from './spare.js';

const $ = q => document.querySelector(q), TAU = 2 * Math.PI, KEPT = 'patmos-commandes';
const SEA = '#2c6f8c', ROAD = '#f3e6c4', HOUSE = '#fffdf6', MARK = '#ffd27d';
// Metres from the walker to the rim, on foot and riding; the drawn patch reaches 1.6 times further, so that it serves for a while.
const NEAR = 190, FAR = 420, WIDE = 1.6;
// The picture of the island for the small map: on a phone at half size, whole it would weigh 24 MB decoded.
const small = im => { if (!PHONE) return im; const c = document.createElement('canvas'); c.width = im.naturalWidth >> 1; c.height = im.naturalHeight >> 1; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c; };
let sheet = null; arrived.then(() => picture('world/island.jpg')).then(im => { sheet = small(im); }, e => console.warn(e.message));
const patch = document.createElement('canvas'), at = {x: 0, y: 0, reach: 0, px: 0};
let boxes, late = false;

// The patch of the island round x, y, north up: photograph, roads, houses.
function drawPatch(x, y, reach, px) {
  const half = reach * WIDE, k = px / 2 / reach, g = patch.getContext('2d'), [west, , , north] = world.bounds; patch.width = patch.height = Math.ceil(px * WIDE);
  g.fillStyle = SEA; g.fillRect(0, 0, patch.width, patch.height); g.scale(k, k); g.translate(half - x, half + y);
  if (sheet) { const m = (world.bounds[1] - west) / sheet.width; g.drawImage(sheet, west, -north, sheet.width * m, sheet.height * m); }
  g.fillStyle = 'rgba(20,44,52,.22)'; g.fillRect(x - half, -y - half, 2 * half, 2 * half);
  boxes ??= world.roads.map(r => { const X = r.p.filter((_, i) => i % 2 === 0), Y = r.p.filter((_, i) => i % 2); return [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)]; });
  g.strokeStyle = ROAD; g.lineJoin = g.lineCap = 'round';
  world.roads.forEach((r, i) => { const [a, b, c, d] = boxes[i]; if (b < x - half || a > x + half || d < y - half || c > y + half) return; g.lineWidth = Math.max(r.w, (r.w > 4 ? 2.6 : 1.2) / k * 1.6); g.beginPath(); for (let q = 0; q < r.p.length; q += 2) g.lineTo(r.p[q], -r.p[q + 1]); g.stroke(); });
  g.fillStyle = HOUSE; g.strokeStyle = 'rgba(20,44,52,.55)'; g.lineWidth = 1 / k;
  for (const b of world.houses) { if (Math.abs(b.x - x) > half || Math.abs(b.y - y) > half) continue; g.beginPath(); for (const [u, v] of b.pts) g.lineTo(u, -v); g.closePath(); g.fill(); g.stroke(); }
  Object.assign(at, {x, y, reach, px, whole: !!sheet});
}

// The small map: the way the walker looks is up. `marks` are {x, y, next}; the next goal stays on the rim when it is farther. On a phone it follows a leap one frame later, that of the leap being full.
export function minimap(me, marks) {
  const c = $('#mini canvas'), px = Math.round(c.clientWidth * Math.min(2, devicePixelRatio)); if (!px) return; if (c.width !== px) c.width = c.height = px;
  const reach = steering(me) ? FAR : NEAR; if (PHONE && at.reach && !late && Math.hypot(me.x - at.x, me.y - at.y) > 2 * FAR * WIDE) { late = true; return; } late = false; if (at.reach !== reach || at.px !== px || at.whole !== !!sheet || Math.hypot(me.x - at.x, me.y - at.y) > reach * (WIDE - 1)) drawPatch(me.x, me.y, reach, px);
  const g = c.getContext('2d'), r = px / 2, k = r / reach, u = px / 190, turn = (x, y) => { const X = (x - me.x) * k, Y = (me.y - y) * k, s = Math.sin(me.yaw), q = Math.cos(me.yaw); return [X * q - Y * s, X * s + Y * q]; };
  g.setTransform(1, 0, 0, 1, r, r); g.save(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip(); g.fillStyle = SEA; g.fillRect(-r, -r, px, px); g.save(); g.rotate(me.yaw); g.drawImage(patch, (at.x - me.x) * k - patch.width / 2, (me.y - at.y) * k - patch.height / 2); g.restore();
  for (const m of marks) { let [x, y] = turn(m.x, m.y); const d = Math.hypot(x, y), rim = r - 11 * u; if (d > rim) { if (!m.next) continue; x *= rim / d; y *= rim / d; } g.fillStyle = m.next ? MARK : '#fff'; g.strokeStyle = 'rgba(15,40,52,.9)'; g.lineWidth = 2 * u; g.beginPath(); g.arc(x, y, (m.next ? 7 : 4.5) * u, 0, TAU); g.fill(); g.stroke(); }
  g.rotate(me.yaw - me.face); g.fillStyle = '#e4572e'; g.strokeStyle = '#fff'; g.lineWidth = 2 * u; g.beginPath(); g.moveTo(0, -11 * u); g.lineTo(8 * u, 9 * u); g.lineTo(0, 4.5 * u); g.lineTo(-8 * u, 9 * u); g.closePath(); g.fill(); g.stroke(); g.restore();
  const n = $('#mini i'), R = c.clientWidth / 2; n.style.transform = `translate(${Math.sin(me.yaw) * R}px,${-Math.cos(me.yaw) * R}px)`;
}

// Speed in km/h while driving, and the commands that apply on foot, driving, or as a passenger.
export function speed(me) {
  $('#hud').classList.toggle('riding', steering(me)); $('#hud').classList.toggle('aboard', !!me.way && !steering(me)); const off = $('#pads [data-act=scooter]'), word = !me.way ? 'bScooter' : me.way === 'sit' ? 'do_stand' : 'bOff'; if (off.dataset.t !== word) { off.dataset.t = word; off.textContent = t(word); const f = $('#commands .board span'); f.dataset.t = me.way === 'sit' ? 'standUp' : 'dismount'; f.textContent = t(f.dataset.t); } $('#hud').dataset.way = me.way ?? 'foot'; if (steering(me)) { const v = String(Math.round(Math.abs(me.speed) * 3.6)), b = $('#speed b'); if (b.textContent !== v) b.textContent = v; }
}

// Opens or folds the list of commands, and remembers it for the next visit.
export function commands(open = $('#commands').hidden) {
  $('#commands').hidden = !open; $('#help').setAttribute('aria-expanded', open); try { localStorage.setItem(KEPT, open ? '1' : '0'); } catch { /* open again next time */ }
}
export function startCommands(touch) { let kept; try { kept = localStorage.getItem(KEPT); } catch { /* the usual state will do */ } commands(kept ? kept === '1' : !touch); }
