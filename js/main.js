// Start, spelloop och kontroller (tangentbord, pekskärm, rörelsesensor).
import { Game, fmt } from './game.js';
import { Renderer } from './render.js';
import { initAudio, setMuted, setMusic, suspendAudio, audio } from './audio.js';

const canvas = document.getElementById('game');
const overlay = document.getElementById('overlay');
const startBtn = document.getElementById('start');
const finalEl = document.getElementById('final');
const muteBtn = document.getElementById('mute');
const musicBtn = document.getElementById('music');
const motionChk = document.getElementById('motion');
const motionStatus = document.getElementById('motion-status');

const game = new Game();
window.game = game; // för felsökning i konsolen
const renderer = new Renderer(canvas, game);
window.__game = game; // för felsökning och automatiska tester

let paused = false;
const settings = loadSettings();
setMuted(settings.muted);
setMusic(settings.music);
motionChk.checked = settings.motion;
updateMuteBtn();

game.onGameOver = (isHigh) => {
  setTimeout(() => {
    finalEl.innerHTML = `Slutpoäng: <b>${fmt(game.score)}</b>${isHigh ? ' &mdash; nytt rekord!' : ''}<br>` +
      `Regeringen Andersson: <b>${game.governments}</b> &middot; Regeringen Kristersson: <b>${game.rightGovernments}</b><br>` +
      `Rekord: <b>${fmt(game.highScore)}</b>`;
    finalEl.hidden = false;
    startBtn.textContent = 'Spela igen';
    overlay.hidden = false;
  }, 2500);
};

// ---------- Start ----------
startBtn.addEventListener('click', async () => {
  initAudio();
  settings.motion = motionChk.checked; saveSettings();
  enableTilt();
  if (settings.motion) await enableMotion();
  overlay.hidden = true;
  game.startGame();
});

muteBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  settings.muted = !audio.muted; setMuted(settings.muted); saveSettings(); updateMuteBtn();
});
function updateMuteBtn() {
  muteBtn.textContent = audio.muted ? '🔇' : '🔊';
  musicBtn.textContent = '♫';
  musicBtn.style.opacity = audio.musicOn ? '1' : '0.4';
}
musicBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  settings.music = !audio.musicOn; setMusic(settings.music); saveSettings(); updateMuteBtn();
});

// ---------- Tangentbord ----------
const LEFT = ['ShiftLeft', 'KeyZ', 'ArrowLeft'];
const RIGHT = ['ShiftRight', 'KeyM', 'Slash', 'Minus', 'ArrowRight'];
const PLUNGE = ['Space', 'Enter', 'ArrowDown'];
window.addEventListener('keydown', (e) => {
  if (!overlay.hidden) {
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); startBtn.click(); }
    return;
  }
  if (e.repeat) { if ([...LEFT, ...RIGHT, ...PLUNGE].includes(e.code)) e.preventDefault(); return; }
  initAudio();
  if (LEFT.includes(e.code)) { game.setFlipper(0, true); e.preventDefault(); }
  else if (RIGHT.includes(e.code)) { game.setFlipper(1, true); e.preventDefault(); }
  else if (PLUNGE.includes(e.code)) {
    e.preventDefault();
    if (game.balls.some((b) => b.onPlunger)) game.plungerDown();
    else game.nudge(0, -1, 1);
  }
  else if (e.code === 'KeyA') game.nudge(1, 0, 1);      // knuff mot vänster kant: bollen åt höger
  else if (e.code === 'KeyD') game.nudge(-1, 0, 1);     // knuff mot höger kant: bollen åt vänster
  else if (e.code === 'KeyS') game.nudge(0, -1, 1);     // knuff mot underkanten: bollen uppåt
  else if (e.code === 'KeyL') muteBtn.click();
  else if (e.code === 'KeyN') musicBtn.click();
  else if (e.code === 'KeyP' || e.code === 'Escape') setPaused(!paused);
});
window.addEventListener('keyup', (e) => {
  if (LEFT.includes(e.code)) game.setFlipper(0, false);
  else if (RIGHT.includes(e.code)) game.setFlipper(1, false);
  else if (PLUNGE.includes(e.code)) game.plungerUp();
});

// ---------- Pekskärm: vänster halva = vänster flipper, höger halva = höger flipper ----------
const pointers = new Map();
function sideOf(e) { return e.clientX < window.innerWidth / 2 ? 0 : 1; }
function refreshFlippers() {
  const down = [false, false];
  for (const side of pointers.values()) down[side] = true;
  game.setFlipper(0, down[0]);
  game.setFlipper(1, down[1]);
}
document.addEventListener('pointerdown', (e) => {
  if (!overlay.hidden || e.target === muteBtn || e.target === musicBtn) return;
  initAudio();
  const side = sideOf(e);
  pointers.set(e.pointerId, side);
  if (side === 1 && game.balls.some((b) => b.onPlunger)) game.plungerDown();
  refreshFlippers();
  e.preventDefault();
}, { passive: false });
const release = (e) => {
  if (!pointers.has(e.pointerId)) return;
  const side = pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  if (side === 1 && ![...pointers.values()].includes(1)) game.plungerUp();
  refreshFlippers();
};
document.addEventListener('pointerup', release);
document.addEventListener('pointercancel', release);
document.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- Rörelsesensor: knacka på telefonens kanter för att knuffa ----------
let motionOn = false;
let lastNudge = 0;
const lp = { x: 0, y: 0, init: false };
async function enableMotion() {
  if (typeof DeviceMotionEvent === 'undefined') { motionStatus.textContent = 'Rörelsesensor saknas.'; return; }
  try {
    if (typeof DeviceMotionEvent.requestPermission === 'function') {
      const r = await DeviceMotionEvent.requestPermission();
      if (r !== 'granted') motionStatus.textContent = 'Rörelsesensorn nekades. Knuffa går inte på den här enheten.';
    }
  } catch { motionStatus.textContent = 'Kunde inte fråga om rörelsesensorn.'; }
  if (!motionOn) window.addEventListener('devicemotion', onMotion);
  motionOn = true;
  enableTilt();
}

// ---------- Parallax: vrid telefonen vänster-höger så rör sig ramperna ----------
let tiltOn = false, tiltBase = null;
async function enableTilt() {
  if (tiltOn || typeof DeviceOrientationEvent === 'undefined') return;
  try {
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      if (await DeviceOrientationEvent.requestPermission() !== 'granted') return;
    }
  } catch { return; }
  tiltOn = true;
  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma == null) return;
    const ang = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0);
    let v = e.gamma;
    if (ang === 90) v = e.beta; else if (ang === -90 || ang === 270) v = -e.beta; else if (ang === 180) v = -e.gamma;
    // långsamt glidande nolläge: så som man håller telefonen = rakt
    if (tiltBase === null) tiltBase = v;
    tiltBase += (v - tiltBase) * 0.01;
    renderer.tiltTarget = Math.max(-1, Math.min(1, (v - tiltBase) / 20));
  });
}
// dator: musen ger lite parallax
window.addEventListener('mousemove', (e) => {
  if (tiltOn) return;
  renderer.tiltTarget = Math.max(-1, Math.min(1, (e.clientX / innerWidth - 0.5) * 2));
});
function onMotion(e) {
  if (!settings.motion || game.state !== 'playing' || paused) return;
  let ax, ay;
  const a = e.acceleration;
  if (a && a.x != null) { ax = a.x; ay = a.y; }
  else {
    const g = e.accelerationIncludingGravity; if (!g || g.x == null) return;
    if (!lp.init) { lp.x = g.x; lp.y = g.y; lp.init = true; }
    lp.x += (g.x - lp.x) * 0.1; lp.y += (g.y - lp.y) * 0.1;
    ax = g.x - lp.x; ay = g.y - lp.y;
  }
  // enhetens axlar -> skärmens axlar (skärm-y pekar nedåt)
  const ang = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) * Math.PI / 180;
  const sx = ax * Math.cos(ang) + ay * Math.sin(ang);
  const sy = -(-ax * Math.sin(ang) + ay * Math.cos(ang));
  const mag = Math.hypot(sx, sy);
  const now = performance.now();
  if (mag < 5 || now - lastNudge < 280) return;
  lastNudge = now;
  // hård smäll (>25 m/s²) = omedelbar TILT
  const strength = mag > 25 ? 3 : Math.min(2, mag / 9);
  // telefonen accelererar bort från kanten man knackar på; bollen knuffas åt samma håll
  game.nudge(sx / mag, sy / mag, strength);
}

// ---------- Spelloop ----------
let last = performance.now();
function frame(now) {
  let dt = (now - last) / 1000; last = now;
  if (dt > 0.05) dt = 0.05;
  if (!paused) {
    game.update(dt);
    game.tickBetween(dt);
  }
  renderer.draw();
  if (paused) drawPaused();
  requestAnimationFrame(frame);
}
function drawPaused() {
  const c = canvas.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = '#fff'; c.font = `bold ${Math.round(canvas.width / 10)}px Arial`; c.textAlign = 'center';
  c.fillText('PAUS', canvas.width / 2, canvas.height / 2);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => renderer.resize());
function setPaused(p) { paused = p; suspendAudio(p); }
document.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'playing') setPaused(true); });
canvas.addEventListener('pointerdown', () => { if (paused) setPaused(false); });

function loadSettings() {
  try { return { muted: false, motion: true, music: true, ...JSON.parse(localStorage.getItem('tartflippern-settings') || '{}') }; }
  catch { return { muted: false, motion: true, music: true }; }
}
function saveSettings() { try { localStorage.setItem('tartflippern-settings', JSON.stringify(settings)); } catch { /* ignorera */ } }
