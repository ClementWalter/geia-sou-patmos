// Shape of the sea surface: a repeating tile of wind waves and foam lace, and how much wind each bay gets.

// Turns of the transform for each length.
const turns = new Map();
const turn = m => { if (!turns.has(m)) turns.set(m, Array.from({length: m / 2}, (_, k) => [Math.cos(2 * Math.PI * k / m), Math.sin(2 * Math.PI * k / m)])); return turns.get(m); };
// In-place inverse Fourier transform of n complex numbers, stride s from offset o.
function fft(re, im, n, o, s) {
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) for (const a of [re, im]) { const t = a[o + i * s]; a[o + i * s] = a[o + j * s]; a[o + j * s] = t; } }
  for (let m = 2; m <= n; m <<= 1) for (let k = 0; k < m / 2; k++) {
    const [c, d] = turn(m)[k];
    for (let i = k; i < n; i += m) { const p = o + i * s, q = p + m / 2 * s, x = re[q] * c - im[q] * d, y = re[q] * d + im[q] * c; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; }
  }
}
// Repeatable random numbers, so every visit sees the same sea.
const random = seed => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// Distance between the two nearest of m x m scattered points on a repeating n x n tile, in cells: thin walls between bubbles.
function lace(n, m, rnd) {
  const px = Float32Array.from({length: m * m}, rnd), py = Float32Array.from({length: m * m}, rnd), out = new Float32Array(n * n), u = m / n, X = new Float64Array(9), Y = new Float64Array(9);
  for (let J = 0; J < m; J++) for (let I = 0; I < m; I++) {
    // The points around one cell, the same for all of its pixels.
    for (let q = 0; q < 9; q++) { const i = I - 1 + q % 3, j = J - 1 + (q / 3 | 0), k = (j + m) % m * m + (i + m) % m; X[q] = i + px[k]; Y[q] = j + py[k]; }
    for (let y = Math.ceil(J / u); y < n && Math.floor(y * u) === J; y++) for (let x = Math.ceil(I / u); x < n && Math.floor(x * u) === I; x++) {
      const fx = x * u, fy = y * u; let a = 81, b = 81;
      for (let q = 0; q < 9; q++) { const dx = X[q] - fx, dy = Y[q] - fy, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      out[y * n + x] = Math.sqrt(b) - Math.sqrt(a);
    }
  }
  return out;
}

// Tile of n x n points, wind along +x: slopes along x and y, their squares summed, foam lace. The slopes have a mean square of 1.
export function waveTile(n = 256, seed = 7) {
  const rnd = random(seed), re = new Float64Array(n * n), im = new Float64Array(n * n), hr = new Float64Array(n * n), hi = new Float64Array(n * n), top = n / 3;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const kx = i < n / 2 ? i : i - n, ky = j < n / 2 ? j : j - n, k = Math.hypot(kx, ky); if (k < 2.5 || k > top) continue;
    // Wind sea: crests mostly across the wind, slopes spread evenly over the octaves.
    const across = kx / k, a = (.25 + .75 * across * across) / (k * k) * Math.exp(-((k / top) ** 4)), g = Math.sqrt(-2 * Math.log(1 - rnd())), t = 2 * Math.PI * rnd();
    hr[j * n + i] = a * g * Math.cos(t); hi[j * n + i] = a * g * Math.sin(t);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const kx = i < n / 2 ? i : i - n, ky = j < n / 2 ? j : j - n, p = j * n + i, q = (n - j) % n * n + (n - i) % n, r = hr[p] + hr[q], s = hi[p] - hi[q];
    // Slope x in the real part and slope y in the imaginary one: i kx h + i (i ky h).
    re[p] = -kx * s - ky * r; im[p] = kx * r - ky * s;
  }
  for (let j = 0; j < n; j++) fft(re, im, n, j * n, 1);
  for (let i = 0; i < n; i++) fft(re, im, n, i, n);
  let sum = 0; for (let p = 0; p < n * n; p++) sum += re[p] * re[p] + im[p] * im[p];
  const f = 1 / Math.sqrt(sum / (n * n)), big = lace(n, 9, rnd), small = lace(n, 23, rnd), out = new Float32Array(4 * n * n);
  for (let p = 0; p < n * n; p++) { const x = re[p] * f, y = im[p] * f; const o = 4 * p; out[o] = x; out[o + 1] = y; out[o + 2] = x * x + y * y; out[o + 3] = 1 - Math.min(1, big[p] * 1.7) * Math.min(1, .35 + small[p] * 1.5); }
  return out;
}

// Share, 0 to 1, of the northerly meltem and its swell that reaches a point of the sea.
const RAYS = Array.from({length: 16}, (_, k) => { const a = k * Math.PI / 8; return [Math.sin(a), Math.cos(a), .12 + .88 * Math.max(0, Math.cos(a + .3))]; }), ALL = RAYS.reduce((s, r) => s + r[2], 0);
export function openness(shore, x, y, reach = 1800) {
  let s = 0;
  for (const [dx, dy, w] of RAYS) { let t = 40; while (t < reach) { const d = -shore(x + dx * t, y + dy * t); if (d <= 0) break; t += Math.max(30, d); } s += w * Math.min(1, t / reach); }
  return s / ALL;
}

// Beaches whose photographs show more or less swell than their openness tells: x, y, radius, share.
const SEEN = [[960, 4900, 330, .45], [180, 3060, 330, .45], [-690, 1050, 330, .1], [-720, 2110, 380, .12], [-1470, -4965, 300, .5]];
// Swell at a point: as seen at the middle of a known beach, by openness away from it.
export function swell(shore, x, y) {
  let s = openness(shore, x, y);
  for (const [a, b, r, v] of SEEN) { const t = Math.min(1, 2 * Math.max(0, 1 - Math.hypot(x - a, y - b) / r)); s += (v - s) * t; }
  return s;
}
// Sands that go on far under shallow water, turquoise in the photographs: x, y, radius.
const BROAD = [[-1470, -4965, 260]];
// Shores of shingle under a wall, where the land has no strand: x, y, radius.
const LINED = [[-1831, 238, 130]];
export const lined = (x, y) => LINED.some(([a, b, r]) => Math.hypot(a - x, b - y) < r);
// Bays where seagrass grows from a metre down: x, y, radius.
export const MEADOW = [-125, -2160, 330];
// Shallow bay of Agriolivado: turquoise clearings between large fields of seagrass: x, y, radius.
export const FIELDS = [-690, 2140, 400];
// Bay of Meloi, whose bed falls away a few steps from the sand: x, y, radius.
export const FALL = [-690, 1050, 330];
export const broad = (x, y) => BROAD.some(([a, b, r]) => Math.hypot(a - x, b - y) < r);
