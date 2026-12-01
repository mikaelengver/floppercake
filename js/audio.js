// Syntetiserade ljudeffekter med WebAudio (inga ljudfiler behövs).

let ctx = null, master = null;
export const audio = { muted: false };

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.35;
  master.connect(ctx.destination);
}

export function setMuted(m) { audio.muted = m; if (master) master.gain.value = m ? 0 : 0.35; }

function tone(freq, dur, type = 'square', vol = 0.3, slideTo = null, delay = 0) {
  if (!ctx || audio.muted) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

let noiseBuf = null;
function noise(dur, vol = 0.3, filterFreq = 1200, delay = 0) {
  if (!ctx || audio.muted) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t0 = ctx.currentTime + delay;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(master);
  s.start(t0); s.stop(t0 + dur + 0.02);
}

export const sfx = {
  flipper() { noise(0.06, 0.25, 900); tone(120, 0.05, 'square', 0.12); },
  bumper() { tone(660, 0.12, 'square', 0.18, 220); noise(0.05, 0.15, 3000); },
  sling() { tone(440, 0.08, 'square', 0.15, 180); },
  target() { tone(980, 0.1, 'triangle', 0.25); },
  drop() { tone(520, 0.15, 'sawtooth', 0.15, 140); },
  lane() { tone(1320, 0.07, 'square', 0.12); tone(1760, 0.07, 'square', 0.12, null, 0.07); },
  hole() { tone(300, 0.4, 'triangle', 0.25, 80); },
  eject() { noise(0.1, 0.3, 600); tone(200, 0.12, 'square', 0.15, 500); },
  launch(p = 1) { noise(0.2, 0.3 * p, 2000); tone(150, 0.2, 'sawtooth', 0.1, 600); },
  drain() { tone(400, 0.7, 'sawtooth', 0.2, 60); },
  wall() { noise(0.03, 0.08, 1500); },
  nudge() { noise(0.12, 0.35, 300); },
  tiltWarn() { tone(180, 0.25, 'square', 0.25); tone(180, 0.25, 'square', 0.25, null, 0.3); },
  tilt() { tone(110, 1.2, 'sawtooth', 0.3, 50); },
  siren() { for (let i = 0; i < 6; i++) tone(i % 2 ? 660 : 880, 0.22, 'square', 0.15, null, i * 0.22); },
  fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.18, 'square', 0.18, null, i * 0.12)); },
  cake() { [784, 880, 988, 1047, 1175, 1319].forEach((f, i) => tone(f, 0.1, 'triangle', 0.2, null, i * 0.07)); },
  betray() { [600, 500, 400, 300, 200].forEach((f, i) => tone(f, 0.15, 'sawtooth', 0.15, null, i * 0.12)); },
  skill() { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.1, 'square', 0.15, null, i * 0.06)); },
  extra() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.15, 'square', 0.18, null, i * 0.1)); },
  start() { [262, 330, 392, 523].forEach((f, i) => tone(f, 0.14, 'square', 0.15, null, i * 0.1)); },
};
