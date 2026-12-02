// Syntetiserade ljudeffekter med WebAudio (inga ljudfiler behövs).

let ctx = null, master = null, musicGain = null;
export const audio = { muted: false, musicOn: true };
const samples = {};
const playing = {};

export function initAudio() {
  // iPhone: spela ljud även när ringknappen står på tyst (Safari 16.4+). Måste sättas före AudioContext.
  try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch { /* stöds inte */ }
  if (ctx) {
    // iOS kan lämna ljudet i läget "suspended" eller "interrupted": väck det vid varje tryck
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.35;
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = audio.musicOn ? 0.32 : 0;
  musicGain.connect(master);
  // äldre iOS: ett tyst ljud inne i knapptrycket låser upp WebAudio
  try { const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); } catch { /* ok */ }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  loadVoiceLines();
  // Egna ljudklipp (valfria): lägg filerna i sounds/ så används de i stället för syntljuden.
  for (const name of ['vansterpartiet', 'centerpartiet', 'internationalen']) loadSample(name);
}

const ALT_NAMES = {
  vansterpartiet: ['vansterpartiet', 'vänsterpartiet'],
  centerpartiet: ['centerpartiet', 'Centerpartiet_Annie_Loof'],
  internationalen: ['internationalen', 'Internationalen_Socialdemokraternas_Jubileumskor'],
};
async function loadSample(name) {
  for (const base of ALT_NAMES[name] || [name]) for (const ext of ['mp3', 'm4a', 'ogg', 'wav']) {
    try {
      const r = await fetch(`sounds/${encodeURIComponent(base)}.${ext}`);
      if (!r.ok) continue;
      samples[name] = await ctx.decodeAudioData(await r.arrayBuffer());
      // byt från chiptune till inspelningen om musiken redan har startat
      if (name === 'internationalen' && musicTimer) { music.stop(); music.start(); }
      return;
    } catch { /* filen finns inte eller går inte att avkoda */ }
  }
}

// ---------- Förinspelade repliker (sounds/repliker, skapade med tools/repliker.py) ----------
const voiceLines = {};
let voiceSrc = null, voiceGain = null;
async function loadVoiceLines() {
  try {
    const keys = await (await fetch('sounds/repliker/index.json')).json();
    await Promise.all(keys.map(async (k) => {
      try {
        const r = await fetch(`sounds/repliker/${encodeURIComponent(k)}.mp3`);
        if (r.ok) voiceLines[k] = await ctx.decodeAudioData(await r.arrayBuffer());
      } catch { /* hoppa över */ }
    }));
  } catch { /* inga förinspelade repliker */ }
}
function lineKey(who, text) {
  const t = text.toLowerCase().replace(/\d+\/\d+/g, '')
    .replace(/[åä]/g, 'a').replace(/ö/g, 'o').replace(/é/g, 'e');
  return who + '_' + t.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
function playVoiceLine(who, text) {
  const buf = voiceLines[lineKey(who, text)];
  if (!ctx || !buf) return false;
  if (voiceSrc) { try { voiceSrc.stop(); } catch { /* redan slut */ } }
  if (!voiceGain) { voiceGain = ctx.createGain(); voiceGain.gain.value = 2.4; voiceGain.connect(master); }
  const s = ctx.createBufferSource(); s.buffer = buf; s.connect(voiceGain); s.start();
  voiceSrc = s;
  duckMusic(true);
  s.onended = () => { if (voiceSrc === s) { voiceSrc = null; duckMusic(false); } };
  return true;
}

// Spelar ett eget ljudklipp om det finns. Returnerar false om det saknas.
export function playSample(name) {
  const buf = samples[name];
  if (!ctx || !buf) return false;
  if (audio.muted) return true;
  // Ett långt klipp startas inte om medan det redan spelas
  if (playing[name] && ctx.currentTime < playing[name]) return true;
  const s = ctx.createBufferSource(); s.buffer = buf; s.connect(master); s.start();
  playing[name] = ctx.currentTime + buf.duration;
  return true;
}

export function setMusic(on) { audio.musicOn = on; if (musicGain) musicGain.gain.value = on ? 0.32 : 0; }

export function suspendAudio(on) { if (!ctx) return; if (on) ctx.suspend(); else ctx.resume(); }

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
  // Signaturljud per partiledare
  politician(who) {
    if (who === 'kristersson') [392, 523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sawtooth', 0.12, null, i * 0.09)); // pampig mässing
    else if (who === 'busch') [262, 330, 392, 523].forEach((f) => tone(f, 0.9, 'sine', 0.1)); // orgelackord
    else if (who === 'mohamsson') [660, 620, 660, 560].forEach((f, i) => tone(f, 0.14, 'triangle', 0.15, null, i * 0.13)); // tvekande
    else if (who === 'thand-ringqvist') [880, 440, 880, 330].forEach((f, i) => tone(f, 0.12, 'square', 0.12, null, i * 0.1)); // vändning
    else if (who === 'westerberg') [1200, 900].forEach((f, i) => tone(f, 0.35, 'square', 0.1, f * 0.7, i * 0.25)); // larmklocka
  },
  elegant() { [1568, 1976, 2349].forEach((f, i) => tone(f, 0.25, 'sine', 0.18, null, i * 0.06)); },
  ramp() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.09, 'square', 0.15, null, i * 0.05)); },
  rampIn() { tone(220, 0.5, 'sawtooth', 0.12, 880); },
  rockets() { for (let i = 0; i < 3; i++) { noise(0.25, 0.25, 2500, i * 0.12); tone(300, 0.25, 'sawtooth', 0.08, 1400, i * 0.12); } },
  start() { [262, 330, 392, 523].forEach((f, i) => tone(f, 0.14, 'square', 0.15, null, i * 0.1)); },
};

// ---------- Bakgrundsmusik: Internationalen som chiptune ----------
// Melodin (Pierre Degeyter, 1888) är fri från upphovsrätt. Noterna är skrivna efter gehör i C-dur.
const G4 = 67, C5 = 72, B4 = 71, D5 = 74, E4 = 64, A4 = 69, F4 = 65, D4 = 62, C4 = 60, B3 = 59, FS4 = 66;
const PHRASE_A = [[G4, 1], [C5, 1.5], [B4, 0.5], [D5, 0.5], [C5, 0.5], [G4, 0.5], [E4, 0.5], [A4, 2], [F4, 2],
  [D4, 1], [G4, 0.5], [F4, 0.5], [E4, 0.5], [D4, 0.5], [C4, 0.5], [B3, 0.5], [C4, 3]];
const PHRASE_B = [[G4, 1], [C5, 1.5], [B4, 0.5], [D5, 0.5], [C5, 0.5], [G4, 0.5], [E4, 0.5], [A4, 2], [F4, 1], [A4, 1],
  [D5, 1.5], [C5, 0.5], [B4, 0.5], [A4, 0.5], [G4, 0.5], [FS4, 0.5], [G4, 3]];
const MELODY = [...PHRASE_A, ...PHRASE_B, ...PHRASE_A, [null, 1]];
// basackord per takt (4 slag), takten börjar efter upptakten
const BASS = [48, 53, 55, 48, 48, 53, 50, 43, 48, 53, 55, 48];
const BEAT = 0.55;

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
let musicTimer = null, musicT0 = 0, nextIdx = 0, loopLen = 0;

function musicTone(freq, t, dur, type, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.02);
  g.gain.setValueAtTime(vol, t + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(musicGain);
  o.start(t); o.stop(t + dur + 0.02);
}

const EVENTS = (() => {
  const ev = []; let t = 0;
  for (const [n, d] of MELODY) { if (n) ev.push({ t, f: midi(n), d: d * BEAT * 0.95, type: 'square', v: 0.16 }); t += d; }
  const total = t;
  for (let bar = 0; bar * 4 + 1 < total; bar++) {
    const root = BASS[bar % BASS.length];
    for (let k = 0; k < 4; k++) {
      const bt = 1 + bar * 4 + k;
      if (bt >= total) break;
      ev.push({ t: bt, f: midi(k % 2 ? root + 12 : root), d: BEAT * 0.8, type: 'triangle', v: 0.3 });
    }
  }
  ev.sort((a, b) => a.t - b.t);
  ev.total = total;
  return ev;
})();

let musicSrc = null;
export const music = {
  start() {
    if (!ctx || musicTimer || musicSrc) return;
    // Egen inspelning i sounds/internationalen.* används i stället för chiptune om den finns.
    if (samples.internationalen) {
      musicSrc = ctx.createBufferSource();
      musicSrc.buffer = samples.internationalen; musicSrc.loop = true;
      musicSrc.connect(musicGain); musicSrc.start();
      return;
    }
    loopLen = EVENTS.total * BEAT;
    musicT0 = ctx.currentTime + 0.3; nextIdx = 0;
    musicTimer = setInterval(() => {
      const horizon = ctx.currentTime + 0.4;
      while (true) {
        const e = EVENTS[nextIdx];
        const t = musicT0 + e.t * BEAT;
        if (t > horizon) break;
        if (t >= ctx.currentTime - 0.05) musicTone(e.f, t, e.d, e.type, e.v);
        nextIdx++;
        if (nextIdx >= EVENTS.length) { nextIdx = 0; musicT0 += loopLen; }
      }
    }, 100);
  },
  stop() {
    clearInterval(musicTimer); musicTimer = null;
    if (musicSrc) { try { musicSrc.stop(); } catch { /* redan stoppad */ } musicSrc = null; }
  },
};

// ---------- Upplästa pratbubblor (webbläsarens talsyntes, svensk röst om den finns) ----------
// Varje person får kvinno- eller mansröst, egen tonhöjd och takt. Vanliga syntetröster, ingen imitation.
const VOICE_STYLE = {
  baudin: { g: 'm', pitch: 0.35, rate: 0.85 },          // supermörk
  magdalena: { g: 'f', pitch: 0.95, rate: 1.0 },
  kristersson: { g: 'm', pitch: 0.8, rate: 0.95 },
  busch: { g: 'f', pitch: 1.25, rate: 1.08 },
  mohamsson: { g: 'f', pitch: 1.1, rate: 0.92 },
  'thand-ringqvist': { g: 'f', pitch: 1.15, rate: 1.12 },
  westerberg: { g: 'f', pitch: 1.35, rate: 1.1 },
};
const MALE = /oskar|mattias|bengt|erik|nils|lars|anders|magnus|karl|johan|\bmale|\bman\b|herr/i;
const FEMALE = /alva|klara|sofie|hedvig|astrid|elsa|ingrid|female|kvinna|google/i;
let voices = null;
function pickVoices() {
  if (!('speechSynthesis' in window)) return null;
  const sv = speechSynthesis.getVoices().filter((v) => /^sv/i.test(v.lang));
  if (!sv.length) return null;
  const m = sv.filter((v) => MALE.test(v.name));
  const f = sv.filter((v) => !MALE.test(v.name));
  return { m, f: f.length ? f : sv, all: sv };
}
if ('speechSynthesis' in window) speechSynthesis.addEventListener?.('voiceschanged', () => { voices = pickVoices(); });
// iOS/Android släpper bara fram talsyntes efter att den startats en gång inne i en knapptryckning
let speechUnlocked = false, currentUtt = null, speakTimer = null;
function unlockSpeech() {
  if (speechUnlocked || !('speechSynthesis' in window)) return;
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0; u.lang = 'sv-SE';
    speechSynthesis.speak(u);
    speechUnlocked = true;
    voices = pickVoices();
  } catch { /* talsyntes saknas */ }
}
function duckMusic(on) {
  if (!ctx || !musicGain || !audio.musicOn) return;
  musicGain.gain.setTargetAtTime(on ? 0.1 : 0.32, ctx.currentTime, 0.15);
}
export function say(text, who) {
  if (audio.muted) return;
  if (playVoiceLine(who, text)) return;
  // iPhone/iPad: webbläsarens talsyntes kan stänga av spelets övriga ljud, så den används inte där
  const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (iOS || !('speechSynthesis' in window)) return;
  if (!voices) voices = pickVoices();
  try {
    const u = new SpeechSynthesisUtterance(text.toLowerCase().replace(/\d+\/\d+/, ''));
    u.lang = 'sv-SE';
    const st = VOICE_STYLE[who] || { g: 'f', pitch: 1, rate: 1 };
    let pitch = st.pitch;
    if (voices) {
      const list = st.g === 'm' && voices.m.length ? voices.m : voices.f;
      u.voice = list[Math.abs(hash(who)) % list.length];
      // ingen mansröst installerad: sänk en kvinnoröst kraftigt
      if (st.g === 'm' && !voices.m.length) pitch = Math.max(0.3, pitch - 0.35);
    } else if (st.g === 'm') pitch = Math.max(0.3, pitch - 0.35);
    u.pitch = pitch; u.rate = st.rate; u.volume = 1;
    u.onstart = () => duckMusic(true);
    u.onend = u.onerror = () => { if (currentUtt === u) duckMusic(false); };
    currentUtt = u; // håll kvar en referens, annars kan Chrome slänga repliken innan den läses
    clearTimeout(speakTimer);
    if (speechSynthesis.speaking || speechSynthesis.pending) {
      speechSynthesis.cancel();
      // cancel + speak i samma ögonblick tappar repliken i vissa webbläsare
      speakTimer = setTimeout(() => { speechSynthesis.resume(); speechSynthesis.speak(u); }, 60);
    } else {
      speechSynthesis.resume();
      speechSynthesis.speak(u);
    }
  } catch { /* talsyntes saknas */ }
}
function hash(s) { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return h; }
