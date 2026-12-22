// Painted surfaces: rubble masonry, tiles, whitewash relief, facades.
import * as THREE from 'three';
import {hash} from './world.js';

export const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', {willReadFrequently: true}), w, h); return c; };
export const texture = (c, color = true) => { const t = new THREE.CanvasTexture(c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const rgb = (c, k) => `rgb(${c.map(v => Math.min(255, v * k) | 0).join(',')})`;
// Rough block of stone: rounded corners, a lit upper edge, a shaded lower one, pits.
export function block(g, x, y, w, h, c, s) {
  const k = .82 + .36 * hash(s, 1), r = Math.min(w, h) * .12; g.fillStyle = rgb(c, k); g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  g.fillStyle = 'rgba(255,240,210,.14)'; g.fillRect(x + r, y, w - 2 * r, Math.max(1, h * .1)); g.fillStyle = 'rgba(20,12,5,.2)'; g.fillRect(x + r, y + h * .88, w - 2 * r, Math.max(1, h * .12));
  for (let q = 0; q < w * h / 160; q++) { g.fillStyle = hash(s, q, 2) < .5 ? 'rgba(25,18,10,.16)' : 'rgba(255,240,215,.13)'; g.fillRect(x + hash(s, q, 3) * (w - 3), y + hash(s, q, 4) * (h - 3), 1 + 3 * hash(s, q, 5), 1 + 2 * hash(s, q, 6)); }
}
// Rubble wall in uneven courses, repeating.
export const masonry = (tones, joint, n = 1024) => canvas(n, n, g => {
  g.fillStyle = joint; g.fillRect(0, 0, n, n); let y = 0, s = 0;
  while (y < n) { let h = 26 + 34 * hash(s, 7); if (n - y - h < 26) h = n - y; const from = -40 * hash(s, 8); for (let x = from; x < n + from - 1;) { let w = h * (.7 + 1.5 * hash(s, 9)); if (n + from - x - w < 26) w = n + from - x; const c = tones[Math.floor(hash(s, 10) * tones.length)], j = 5 * (hash(s, 11) - .5); for (const o of [0, n]) block(g, x + o + 2, y + 2 + j, w - 4, h - 4 - Math.abs(j), c, s); s++; x += w; } y += h; }
});
// Field stones of every size sunk in mortar, repeating.
export const fieldstone = (tones, mortar, n = 1024) => canvas(n, n, g => {
  const M = 24, u = n / M, im = g.createImageData(n, n), P = (i, j, k) => (k ? j : i) * u + u * (.5 + .9 * (hash((i + M) % M, (j + M) % M, 31 + k) - .5));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let a = 1e9, b = 1e9, w = 0; const wx = x + 5 * Math.sin(y * Math.PI / 32) + 2 * Math.sin(y * Math.PI / 8), wy = y + 4 * Math.sin(x * Math.PI / 32), I = Math.floor(x / u), J = Math.floor(y / u);
    for (let j = J - 1; j <= J + 1; j++) for (let i = I - 1; i <= I + 1; i++) { const q = (i + M) % M * 31 + (j + M) % M, d = Math.hypot((P(i, j, 0) - wx) * .8, (P(i, j, 1) - wy) * 1.25) - 11 * hash(q, 33); if (d < a) { b = a; a = d; w = q; } else if (d < b) b = d; }
    const e = b - a, set = Math.max(0, Math.min(1, (e - 3 - 7 * hash(w, 34)) / 3)), grain = .88 + .24 * hash(x, y, 35) * hash(x >> 2, y >> 2, 36) + .06 * hash(x >> 4, y >> 4, 37), c = tones[Math.floor(hash(w, 38) * tones.length)], k = 4 * (y * n + x);
    for (let q = 0; q < 3; q++) im.data[k + q] = ((c[q] * (.8 + .4 * hash(w, 39)) * (.85 + .02 * Math.min(12, e))) * set + mortar[q] * (.8 + .2 * Math.min(1, e / 3)) * (1 - set)) * grain; im.data[k + 3] = 255;
  }
  g.putImageData(im, 0, 0);
});
// Curved clay tiles in rows, eaves down.
export const tiles = () => canvas(512, 512, g => {
  g.fillStyle = '#6e3017'; g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 8; r++) for (let k = 0; k < 16; k++) { const v = .8 + .4 * hash(r, k, 3), q = g.createLinearGradient(k * 32, 0, k * 32 + 32, 0); q.addColorStop(0, rgb([120, 50, 24], v)); q.addColorStop(.45, rgb([226, 122, 70], v)); q.addColorStop(1, rgb([130, 56, 28], v)); g.fillStyle = q; g.beginPath(); g.roundRect(k * 32 + 1, r * 64 - 6, 30, 66, 13); g.fill(); }
});
// Height of hand-laid whitewash: hand-sized stones and trowel strokes, their edges softened by many coats of lime.
export const relief = (n = 512) => canvas(n, n, g => {
  const im = g.createImageData(n, n), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
  const noise = (x, y, M, k) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j), h = (a, b) => hash((a % M + M) % M, (b % M + M) % M, k); return mix(mix(h(i, j), h(i + 1, j), u), mix(h(i, j + 1), h(i + 1, j + 1), u), v); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, bend = .6 * noise(u * 14, v * 14, 14, 41), lump = noise(u * 26 + bend, v * 40 + bend, 520, 42), wide = noise(u * 7, v * 7, 7, 43), fine = noise(u * 96, v * 128, 768, 44), q = ease(Math.max(0, Math.min(1, (lump - .3) * 2.6)));
    const a = 255 * (.12 + .46 * q + .26 * wide + .16 * fine), k = 4 * (y * n + x); im.data[k] = im.data[k + 1] = im.data[k + 2] = a; im.data[k + 3] = 255;
  }
  g.putImageData(im, 0, 0);
});

// Openings, one per cell of CELL x STOREY metres, on bare wash. Rows from the top: ground and upper floor of Chora
// (dressed sandstone frames), ground and upper floor of the rest of the island (painted bands, shutters).
export const STOREY = 3.1, COLS = 12, CELL = 24.8 / COLS;
// Kinds of openings by row: [doors from 0, windows from here]; the upper rows have balcony doors for doors.
export const ROWS = [5, 3, 5, 4];
// A spot of the sheet with bare wash.
export const PLAIN = [.2499, .2501];
// A pane of the sheet lit at night, for the lanterns.
export const LIT = [.4511, .8766];
export function facades() {
  const W0 = 4096, H0 = 512, K = W0 / COLS / CELL;
  const lit = canvas(W0 / 2, 2 * H0, g => { g.fillStyle = '#000'; g.fillRect(0, 0, W0 / 2, 2 * H0); g.scale(.5, .5); }), n = lit.getContext('2d');
  const day = canvas(W0, 4 * H0, g => {
    g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, W0, 4 * H0); let s = 0;
    const sand = [[200, 172, 128], [180, 154, 116], [152, 138, 116], [126, 114, 98], [190, 160, 122]];
    // A dressed stone, sharp-edged: grain, a lit arris above, a shaded one below.
    const dressed = (x, y, w, h, c) => {
      g.fillStyle = rgb(c, .93 + .14 * hash(s++, 1)); g.fillRect(x, y, w, h);
      for (let q = 0; q < w * h / 60; q++) { g.fillStyle = hash(s, q, 2) < .55 ? 'rgba(50,36,20,.13)' : 'rgba(255,244,220,.13)'; g.fillRect(x + hash(s, q, 3) * (w - 3), y + hash(s, q, 4) * (h - 2), 1 + 2 * hash(s, q, 5), 1 + hash(s, q, 6)); }
      g.fillStyle = 'rgba(255,246,225,.3)'; g.fillRect(x, y, w, 1.5); g.fillStyle = 'rgba(40,28,14,.4)'; g.fillRect(x, y + h - 1.5, w, 1.5);
    };
    // Frame of straight jambs, a lintel and its moulded cap.
    const surround = (X, Y, W, H, tone, door, cap) => {
      const t = .135 * K, c = sand[tone], rows = door ? 4 : 2, l = .17 * K;
      for (const x of [X - t, X + W]) for (let q = 0; q < rows; q++) dressed(x, Y + H * q / rows, t, H / rows, c);
      dressed(X - t, Y - l, W + 2 * t, l, c); if (!door) dressed(X - t * 1.2, Y + H, W + 2.4 * t, .12 * K, c);
      if (cap) { dressed(X - t * 1.35, Y - l - .05 * K, W + 2.7 * t, .05 * K, c); dressed(X - t * 1.7, Y - l - .11 * K, W + 3.4 * t, .06 * K, c); g.fillStyle = 'rgba(40,34,40,.3)'; g.fillRect(X - t * 1.35, Y - l, W + 2.7 * t, .035 * K); }
      g.strokeStyle = 'rgba(60,50,40,.35)'; g.lineWidth = 1.5; g.strokeRect(X - t, Y - l, W + 2 * t, H + l);
    };
    // Shadow of the reveal over what is set back in the wall.
    const reveal = (X, Y, W, H) => { g.fillStyle = 'rgba(10,8,12,.5)'; g.fillRect(X, Y, W, .06 * K); g.fillRect(X, Y, .035 * K, H); g.fillStyle = 'rgba(10,8,12,.2)'; g.fillRect(X, Y + .06 * K, W, .04 * K); };
    const panes = (X, Y, W, H, frame, rows, on) => {
      g.fillStyle = frame; g.fillRect(X, Y, W, H); const e = .05 * K, w = (W - 3 * e) / 2, h = (H - e - rows * e * .6) / rows;
      for (let i = 0; i < 2; i++) for (let j = 0; j < rows; j++) { const x = X + e + i * (w + e), y = Y + e + j * (h + e * .6), q = g.createLinearGradient(x, y, x + w, y + h); q.addColorStop(0, '#5e676b'); q.addColorStop(.5, '#363c3f'); q.addColorStop(1, '#25292b'); g.fillStyle = q; g.fillRect(x, y, w, h); if (on) { n.fillStyle = '#ffb45c'; n.fillRect(x, y, w, h); } }
      g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(X + W / 2 - 1, Y, 2, H);
    };
    const panels = (X, Y, W, H, c) => {
      g.fillStyle = c; g.fillRect(X, Y, W, H);
      for (const i of [0, 1]) for (const [a, b] of [[.05, .36], [.45, .24], [.73, .22]]) { const x = X + W * (.06 + .5 * i), w = W * .38, y = Y + H * a, h = H * b; g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x + 3, y + 3, w - 3, h - 3); g.fillStyle = c; g.fillRect(x + 6, y + 6, w - 12, h - 12); }
      g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(X + W / 2 - 1.5, Y, 3, H); g.fillStyle = '#a8905a'; g.fillRect(X + W / 2 + 9, Y + H * .5, 5, 12);
    };
    const slats = (X, Y, W, H, c) => { g.fillStyle = c; g.fillRect(X, Y, W, H); for (const x of [X + 8, X + W / 2 + 6]) for (let y = Y + 10; y < Y + H - 8; y += 8) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, y, W / 2 - 14, 3); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x, y + 3, W / 2 - 14, 2); } g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(X + W / 2 - 1.5, Y, 3, H); };
    const BAND = ['', '#d6b168', '#cbbfa6', '#dfc894'];
    // Openings: kind, joinery colour, tone of the frame, width, height, sill.
    const D = (c, tone, w = 1.02, h = 2.08) => ['door', c, tone, w, h, 0], W = (c, tone, w = .8, h = 1.25, up = .95) => ['window', c, tone, w, h, up], S = (c, tone, w = .95, h = 1.3) => ['shut', c, tone, w, h, .9], B = (c, tone) => ['window', c, tone, 1.05, 2.1, 0], G = (c, tone) => ['bars', c, tone, .78, 1.2, .95];
    const sheet = [
      [D('#2f7192', 2), D('#6b4530', 0), D('#4a2a1c', 3), D('#8fa79c', 1), D('#7d5a40', 0, .95), W('#6a4430', 1), G('#4d4036', 0), W('#8fb4c2', 2), W('#e4e1d6', 0), W('#6d4029', 3, .55, .75, 1.3), W('#7a5038', 0), G('#6a5a48', 4)],
      [B('#6a4430', 0), B('#e4e1d6', 1), B('#8fb4c2', 2), W('#6a4430', 0), W('#8fb4c2', 2), W('#e4e1d6', 1), W('#7a5038', 0), W('#6d4029', 3, .6, .85, 1.15), W('#5d7f8d', 4), W('#e4e1d6', 0), S('#5f7f92', 1, .8, 1.25), W('#6a4430', 1, .75, 1.3)],
      [D('#80603f', 1), D('#3f7396', 0), D('#e6e2d6', 0, 1.3), D('#7a4a2a', 2), D('#4f7a86', 0), S('#7a4a2a', 1), W('#e9e7df', 0, .9), S('#3f7396', 0), S('#7d8f86', 2), W('#7a4a2a', 1, .6, .7, 1.4), W('#e9e7df', 3, 1.1), S('#5f7a63', 0)],
      [B('#e9e7df', 0), ['shut', '#3f7396', 0, 1.1, 2.1, 0], ['shut', '#7a4a2a', 1, 1.1, 2.1, 0], B('#80603f', 1), S('#7a4a2a', 1), W('#e9e7df', 0, .9), S('#3f7396', 0), W('#7a4a2a', 1, .9), S('#7d8f86', 0), W('#e9e7df', 2, 1.1), S('#5f7a63', 0), W('#e9e7df', 0, .7, .8, 1.3)]];
    sheet.forEach((row, r) => row.forEach(([kind, c, tone, w, h, up], k) => {
      const wide = w * K, H = h * K, X = (k + .5) * W0 / COLS - wide / 2, Y = (r + 1) * H0 - H - up * K;
      if (r < 2) surround(X, Y, wide, H, tone, !up, kind === 'door' || (k + r) % 3 === 0);
      else if (tone) { g.fillStyle = BAND[tone]; g.fillRect(X - .11 * K, Y - .11 * K, wide + .22 * K, H + (up ? .22 : .11) * K); }
      if (kind === 'door') panels(X, Y, wide, H, c); else if (kind === 'shut') slats(X, Y, wide, H, c); else panes(X, Y, wide, H, c, up ? h > 1.1 ? 3 : 2 : 4, k % 3 !== 1);
      reveal(X, Y, wide, H);
      if (kind === 'bars') { g.fillStyle = '#1d1c1a'; for (let q = 1; q < 6; q++) g.fillRect(X + wide * q / 6 - 1.5, Y, 3, H); for (let q = 1; q < 5; q++) g.fillRect(X, Y + H * q / 5 - 1.5, wide, 3); }
      // Rain streaks under the sill.
      if (up) for (let q = 0; q < 5; q++) { const x = X + hash(k, q, r) * wide, v = g.createLinearGradient(0, Y + H + .13 * K, 0, Y + H + .7 * K); v.addColorStop(0, 'rgba(120,112,100,.16)'); v.addColorStop(1, 'rgba(120,112,100,0)'); g.fillStyle = v; g.fillRect(x, Y + H + .13 * K, 4 + 8 * hash(k, q, 9), .57 * K); }
    }));
  });
  return [texture(day), texture(lit)];
}
// Ground coverings, repeating.
export function roadTexture(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = {tar: '#77746e', stone: '#a59a89', quay: '#b3aa9a', earth: '#a8977a'}[kind]; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 2600; k++) { const v = hash(k, 1); g.fillStyle = `rgba(${v < .5 ? '40,34,26' : '255,248,230'},${.05 + .1 * hash(k, 2)})`; g.fillRect(hash(k, 3) * 256, hash(k, 4) * 256, 1 + 3 * hash(k, 5), 1 + 3 * hash(k, 6)); }
  if (kind === 'stone') {
    // Small worn stones of uneven size, dark, close-set, their faces polished by steps.
    const n = 512, M = 16, u = n / M; c.width = c.height = n; const im = g.createImageData(n, n), P = (i, j, k) => (k ? j : i) * u + u * (.5 + .98 * (hash((i + M) % M, (j + M) % M, 7 + k) - .5));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let a = 1e9, b = 1e9, w = 0; const I = Math.floor(x / u), J = Math.floor(y / u), wx = x + 3 * Math.sin(y * .16), wy = y + 3 * Math.sin(x * .13);
      for (let j = J - 1; j <= J + 1; j++) for (let i = I - 1; i <= I + 1; i++) { const q = hash((i + M) % M, (j + M) % M, 12), d = Math.abs(P(i, j, 0) - wx) * (.6 + .5 * q) + Math.abs(P(i, j, 1) - wy) * (1.1 - .5 * q) - 6 * q; if (d < a) { b = a; a = d; w = (i + M) % M * 31 + (j + M) % M; } else if (d < b) b = d; }
      const k = 4 * (y * n + x), e = Math.min(1, Math.max(0, b - a - 3 * hash(x >> 3, y >> 3, 8)) / 3), t = (.84 + .16 * e) * (.9 + .18 * hash(w, 9)) * (.84 + .3 * hash(x, y, 5)) * (.9 + .2 * hash(x >> 2, y >> 2, 6)) * (.93 + .14 * hash(x >> 4, y >> 4, 10)), warm = hash(w, 11);
      im.data[k] = (140 + 10 * warm) * t; im.data[k + 1] = (131 + 5 * warm) * t; im.data[k + 2] = (119 - 4 * warm) * t; im.data[k + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
