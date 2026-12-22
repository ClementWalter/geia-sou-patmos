// Sounds made on the spot: sea, wind, cicadas, bells, footsteps, the scooter's engine.
let ctx, out; const beds = {};
const noiseBuffer = () => { const b = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = (l + .04 * w) / 1.04; d[i] = l * 5 + w * .12; } return b; };
export function startSound() {
  if (ctx) return ctx.resume(); ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = .7; out.connect(ctx.destination); const buf = noiseBuffer();
  const bed = (name, type, f, q, rate, depth) => { const s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain(), swell = ctx.createGain(), l = ctx.createOscillator(), a = ctx.createGain(); s.buffer = buf; s.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; swell.gain.value = 1 - depth; l.frequency.value = rate; a.gain.value = depth; l.connect(a).connect(swell.gain); s.connect(k).connect(swell).connect(g).connect(out); s.start(0, Math.random() * 3); l.start(); beds[name] = g.gain; };
  bed('sea', 'lowpass', 900, .3, .11, .55); bed('wind', 'bandpass', 320, .8, .07, .5); bed('cicada', 'bandpass', 5200, 9, 11, .8);
  const o = ctx.createOscillator(), k = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = 50; k.frequency.value = 420; g.gain.value = 0; o.connect(k).connect(g).connect(out); o.start(); beds.engine = g.gain; beds.rev = o.frequency;
}
export function mix(levels) { if (ctx) for (const k in levels) beds[k].setTargetAtTime(levels[k], ctx.currentTime, .4); }
export function bell(size = 1) {
  if (!ctx) return; const t = ctx.currentTime, f = 420 + 260 * size;
  for (const [r, a, d] of [[.5, .25, 4.5], [1, .4, 3.5], [1.19, .22, 2.6], [1.5, .16, 2], [2, .2, 1.6], [2.74, .1, 1]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * r; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * .5, t + .004); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d); }
}
export function step(wet) { if (!ctx) return; const s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime; s.buffer = ctx.createBuffer(1, 2400, ctx.sampleRate); const d = s.buffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; k.type = 'bandpass'; k.frequency.value = (wet ? 700 : 1500) * (.8 + .4 * Math.random()); g.gain.value = wet ? .22 : .13; s.connect(k).connect(g).connect(out); s.start(t); }
