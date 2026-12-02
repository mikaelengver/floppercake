// Ritar bordet, DMD:n och alla rörliga delar på canvas.
import { TW, TH, LANE_X, PLUNGER_Y, LANES, MAJORITY } from './game.js';

export const DMD_H = 120;
export const VIEW_W = TW, VIEW_H = TH + DMD_H;
const mirror = (x) => 445 - x;

const COL = {
  red: '#e8112d', darkRed: '#7a0612', pink: '#ff8fb1', cream: '#fff4e6',
  chrome: '#d9d9e0', gold: '#ffcc33', green: '#1e9e4a', blue: '#1b4f9c', yellow: '#ffd400',
};

// Riksdagens 349 platser i en halvcirkel
function buildSeats(cx, cy) {
  const radii = [40, 48.5, 57, 65.5, 74, 82.5, 91];
  const sum = radii.reduce((a, b) => a + b, 0);
  const counts = radii.map((r) => Math.round((349 * r) / sum));
  counts[counts.length - 1] += 349 - counts.reduce((a, b) => a + b, 0);
  const seats = [];
  radii.forEach((r, i) => {
    const n = counts[i];
    for (let k = 0; k < n; k++) {
      const a = Math.PI + (Math.PI * (k + 0.5)) / n;
      seats.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, a });
    }
  });
  seats.sort((p, q) => p.a - q.a);
  return seats;
}
const SEATS = buildSeats(222.5, 612);

export class Renderer {
  constructor(canvas, game) {
    this.canvas = canvas; this.game = game;
    this.ctx = canvas.getContext('2d');
    this.bg = document.createElement('canvas');
    this.img = {};
    this.resize();
    // Bilder: frilagda porträtt och S-loggan (från images/). Saknas en fil ritas spelet utan den.
    const load = (key, src) => {
      const img = new Image();
      img.onload = () => { this.img[key] = img; this.resize(); };
      img.src = src;
    };
    load('mFace', 'images/magdalena-ansikte.png');
    load('mBody', 'images/magdalena-frilagd.png');
    load('bBody', 'images/baudin-frilagd.png');
    load('logo', 'images/S%20logga%20-%20Liggande%20Negativ.svg');
    load('cake', 'images/sossetarta-rund.png');
    // Högerblockets partiledare: läggs i images/ som frilagda PNG (valfritt, annars ritas partimärken)
    for (const key of Object.keys(POLITICIANS)) load(key, 'images/' + key + '.png');
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const w = window.innerWidth, h = window.innerHeight;
    // Fyll skärmens bredd; bordet scrollar i höjdled med en kamera som följer bollen.
    // På breda skärmar begränsas skalan så att minst ~600 enheter av bordet syns.
    const s = Math.min(w / VIEW_W, h / (DMD_H + 600));
    this.scale = s; this.dpr = dpr;
    const cw = Math.floor(VIEW_W * s), ch = Math.floor(Math.min(h, VIEW_H * s));
    this.vis = ch / s - DMD_H;                       // synlig bordshöjd i världsenheter
    if (this.camY === undefined) this.camY = Math.max(0, TH - this.vis);
    this.canvas.style.width = cw + 'px'; this.canvas.style.height = ch + 'px';
    this.canvas.width = Math.floor(cw * dpr); this.canvas.height = Math.floor(ch * dpr);
    this.bg.width = Math.floor(TW * s * dpr); this.bg.height = Math.floor(TH * s * dpr);
    const b = this.bg.getContext('2d');
    b.setTransform(s * dpr, 0, 0, s * dpr, 0, 0);
    this.drawBackground(b);
  }

  // ---------- Statisk bakgrund ----------
  drawBackground(c) {
    const g = this.game;
    c.fillStyle = '#16070a'; c.fillRect(0, 0, TW, TH);
    // spelfältets form
    c.save();
    c.beginPath();
    c.moveTo(20, TH); c.lineTo(20, 240); c.arc(240, 240, 220, Math.PI, Math.PI * 2); c.lineTo(460, TH); c.closePath();
    const grad = c.createLinearGradient(0, 0, 0, TH);
    grad.addColorStop(0, '#d01530'); grad.addColorStop(0.55, '#a00d22'); grad.addColorStop(1, '#5c0510');
    c.fillStyle = grad; c.fill();
    c.clip();
    // diagonala ränder
    c.globalAlpha = 0.06; c.strokeStyle = '#fff'; c.lineWidth = 14;
    for (let x = -TH; x < TW; x += 44) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + TH, TH); c.stroke(); }
    c.globalAlpha = 1;
    // solstrålar bakom rosen
    c.save(); c.translate(222.5, 470);
    for (let i = 0; i < 24; i++) {
      c.rotate(Math.PI / 12);
      c.fillStyle = i % 2 ? 'rgba(255,220,180,0.06)' : 'rgba(255,255,255,0.03)';
      c.beginPath(); c.moveTo(0, 0); c.lineTo(260, -30); c.lineTo(260, 30); c.closePath(); c.fill();
    }
    c.restore();
    // skjutarbanan
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(LANE_X, 250, 460 - LANE_X, TH);
    // ros
    if (!this.img.mFace) drawRose(c, 222.5, 455, 1.15);
    // texter
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = 'rgba(255,240,220,0.9)';
    c.font = 'bold 13px "Trebuchet MS", Arial, sans-serif';
    c.fillText('REGERINGS-', 222.5, 360);
    c.fillText('BILDNINGEN', 222.5, 374);
    c.font = 'bold 30px "Trebuchet MS", Arial, sans-serif';
    c.fillStyle = COL.gold; c.fillText('2026', 222.5, 398);
    c.font = 'bold 10px Arial, sans-serif'; c.fillStyle = 'rgba(255,255,255,0.75)';
    c.fillText('RIKSDAGEN  ' + MAJORITY + ' MANDAT FÖR MAJORITET', 222.5, 628);
    // etiketter längs fällmålen
    labelAlong(c, 'VÄNSTERPARTIET', 26, 372, 68, 492, 34, '#ffd1d1');
    labelAlong(c, 'SD-VARNING', mirror(26), 372, mirror(68), 492, -34, COL.yellow);
    c.save(); c.font = 'bold 11px Arial'; c.fillStyle = '#b8ffcf';
    c.fillText('CENTERN', 80, 286); c.restore();
    c.save(); c.font = 'bold 9px Arial'; c.fillStyle = '#fff';
    c.translate(37, 720); c.rotate(-Math.PI / 2); c.fillText('BAUDIN', 0, 0); c.restore();
    // pilar i inbanorna
    for (const x of [72, mirror(72)]) {
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.beginPath(); c.moveTo(x, 660); c.lineTo(x - 7, 648); c.lineTo(x + 7, 648); c.closePath(); c.fill();
    }
    // förkläde nederst
    c.fillStyle = '#20080c';
    c.beginPath(); c.moveTo(20, TH); c.lineTo(20, 850); c.lineTo(130, 820); c.lineTo(140, 860); c.lineTo(140, TH); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(LANE_X, TH); c.lineTo(LANE_X, 850); c.lineTo(mirror(130), 820); c.lineTo(mirror(140), 860); c.lineTo(mirror(140), TH); c.closePath(); c.fill();
    if (this.img && this.img.logo) {
      const lw = 104, lh = lw * 203.06 / 973;
      c.drawImage(this.img.logo, 28, 872, lw, lh);
    }
    c.font = 'bold 11px Arial'; c.fillStyle = 'rgba(255,255,255,0.8)'; c.textAlign = 'center';
    c.fillText('TÅRTFLOPPERN', mirror(80), 884);
    c.restore();

    // väggar
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const s of g.walls) {
      if (!s.draw || s.tag === 'vtarget' || s.tag === 'sdtarget' || s.tag === 'slingL' || s.tag === 'slingR') continue;
      c.strokeStyle = s.tag === 'arch' ? '#e8e8ee' : s.tag === 'blocker' ? '#ff2d4a' : '#c9c9d4';
      c.lineWidth = Math.max(3, s.r * 2 + 1);
      c.beginPath(); c.moveTo(s.ax, s.ay); c.lineTo(s.bx, s.by); c.stroke();
    }
    // fällmålens bakvägg
    c.strokeStyle = '#555'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(20, 360); c.lineTo(61, 500); c.stroke();
    c.beginPath(); c.moveTo(mirror(20), 360); c.lineTo(mirror(61), 500); c.stroke();
    // slangbellornas kroppar
    for (const sx of [1, -1]) {
      const X = (x) => (sx === 1 ? x : mirror(x));
      c.fillStyle = '#f3f3f3';
      c.beginPath(); c.moveTo(X(90), 642); c.lineTo(X(90), 728); c.lineTo(X(127), 748); c.closePath(); c.fill();
      c.fillStyle = COL.red; c.font = 'bold 14px Arial'; c.textAlign = 'center';
      c.fillText('S', X(101), 700);
    }
    // hål
    const h = g.hole;
    c.fillStyle = '#000'; c.beginPath(); c.arc(h.x, h.y, h.r + 2, 0, Math.PI * 2); c.fill();
  }

  // ---------- Bildruta ----------
  draw() {
    const g = this.game, c = this.ctx, s = this.scale * this.dpr;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#0b0405'; c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    // DMD
    c.imageSmoothingEnabled = true;
    // Kamera: följ den lägsta bollen (den som är närmast att gå förlorad)
    const now = performance.now(), dt = Math.min(0.05, (now - (this.lastDraw || now)) / 1000); this.lastDraw = now;
    const maxCam = Math.max(0, TH - this.vis);
    let target = maxCam;
    if (g.state === 'playing' && g.balls.length) {
      const by = Math.max(...g.balls.map((b) => b.y));
      target = by - this.vis * 0.62;
    }
    target = Math.max(0, Math.min(maxCam, target));
    this.camY += (target - this.camY) * Math.min(1, dt * 5);
    // parallax från telefonens lutning
    this.tilt = (this.tilt || 0) + ((this.tiltTarget || 0) - (this.tilt || 0)) * Math.min(1, dt * 6);
    // Bord (med skakning)
    const sh = g.shake;
    c.save();
    c.setTransform(s, 0, 0, s, 0, 0);
    c.beginPath(); c.rect(0, DMD_H, VIEW_W, this.vis); c.clip();
    c.setTransform(s, 0, 0, s, sh.x * s, (DMD_H - this.camY + sh.y) * s);
    c.drawImage(this.bg, 0, 0, TW, TH);
    this.drawDynamic(c);
    c.restore();
    // DMD överst (ritas sist så att inget hamnar ovanpå)
    c.setTransform(s, 0, 0, s, 0, 0);
    c.fillStyle = '#000'; c.fillRect(0, 0, VIEW_W, DMD_H);
    c.drawImage(g.dmd.render(), 0, 0, VIEW_W, DMD_H);
    // scrollindikator när hela bordet inte får plats
    if (maxCam > 1) {
      const vh = this.vis, barH = vh * (vh / TH), barY = DMD_H + (this.camY / TH) * vh;
      c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(VIEW_W - 4, barY, 3, barH);
    }
  }

  drawDynamic(c) {
    const g = this.game, t = g.time;
    const blink = (rate = 4) => Math.floor(t * rate) % 2 === 0;
    const recent = (k, d = 0.15) => g.flash[k] !== undefined && t - g.flash[k] < d;

    this.drawLights(c, t);
    // Statsministerkandidaten: den som leder mandatfördelningen just nu
    {
      const rightLeads = g.rightMandates > g.mandates;
      if (this.leaderRight !== rightLeads) { this.leaderRight = rightLeads; this.leaderSwap = t; }
      const k = this.leaderSwap === undefined ? 1 : Math.min(1, (t - this.leaderSwap) / 0.5);
      const r = 46 * (0.6 + 0.4 * (k < 1 ? Math.abs(Math.cos(k * Math.PI)) : 1));
      const showRight = k < 0.5 ? !rightLeads : rightLeads;
      const img = showRight ? this.img.kristersson : this.img.mFace;
      if (img) drawPortrait(c, img, 222.5, 462, r, 'STATSMINISTERKANDIDAT', showRight ? '#1b49dd' : '#e8112d');
    }
    // riksdagsplatser
    for (let i = 0; i < SEATS.length; i++) {
      const p = SEATS[i];
      let col;
      if (i < g.mandates) col = i < g.mandates - 1 || blink(3) ? '#ff3b55' : '#fff';
      else if (i >= SEATS.length - g.rightMandates) col = '#3d7dff';
      else col = 'rgba(0,0,0,0.35)';
      c.fillStyle = col;
      c.fillRect(p.x - 1.6, p.y - 1.6, 3.2, 3.2);
    }
    const mp = SEATS[MAJORITY - 1];
    c.strokeStyle = COL.gold; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(222.5, 612); c.lineTo(222.5, 612 - 96); c.stroke();
    c.font = 'bold 13px Arial'; c.textAlign = 'center'; c.fillStyle = '#fff';
    c.fillStyle = '#ffd0d6'; c.textAlign = 'right'; c.fillText('S ' + g.mandates, 214, 600);
    c.fillStyle = '#bcd3ff'; c.textAlign = 'left'; c.fillText(g.rightMandates + ' H', 231, 600);
    c.textAlign = 'center';
    void mp;

    // ROS-banornas lampor
    LANES.forEach((l, i) => {
      const lit = g.lanesLit[i];
      const skill = g.state === 'playing' && (g.time < g.skillUntil || g.balls.some((b) => b.onPlunger)) && i === g.skillLane;
      lamp(c, l.x, 160, 11, lit ? COL.red : '#4a0a12', lit || (skill && blink(6)), l.letter, skill && blink(6) ? COL.gold : null);
    });

    // multiplikatorlampor
    ['2', '3', '4', '5'].forEach((m, i) => {
      lamp(c, 177 + i * 30, 690, 10, COL.gold, g.multiplier >= i + 2, m + '*');
    });
    // kickback, räddning, tårtkalas, skjut igen
    lamp(c, 37, 770, 9, '#33ff88', g.kickback && (!recent('kickback', 1) || blink(8)), 'K');
    c.font = 'bold 6px Arial'; c.fillStyle = 'rgba(255,255,255,0.7)'; c.textAlign = 'center'; c.fillText('KICKBACK', 37, 786);
    lamp(c, 222.5, 735, 9, '#66ccff', g.ballSave > 0 && (g.ballSave > 3 || blink(6)), 'R');
    lamp(c, 222.5, 865, 9, COL.gold, g.extraBalls > 0, '+1');
    c.font = 'bold 7px Arial'; c.fillStyle = 'rgba(255,255,255,0.7)'; c.textAlign = 'center';
    c.fillText('BOLLRÄDDNING', 222.5, 752); c.fillText('SKJUT IGEN', 222.5, 882); c.fillText('BONUS', 222.5, 709);
    // tårtkalas-mätare
    const prog = g.cakeTimer > 0 ? 1 : Math.min(1, g.bumperHits / 25);
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(190, 330, 100, 7);
    c.fillStyle = g.cakeTimer > 0 ? (blink(8) ? COL.pink : '#fff') : COL.pink; c.fillRect(190, 330, 100 * prog, 7);
    c.font = 'bold 8px Arial'; c.fillStyle = '#fff'; c.fillText(g.cakeTimer > 0 ? 'TÅRTKALAS x2!' : 'TÅRTKALAS', 240, 346);

    // Vänsterpartiets fällmål
    const BN = [0.944, -0.33]; // normal mot spelfältet för vänstra banken
    for (const v of g.vTargets) {
      const mx = (v.ax + v.bx) / 2, my = (v.ay + v.by) / 2;
      if (v.down) {
        c.strokeStyle = '#3a0007'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(v.ax, v.ay); c.lineTo(v.bx, v.by); c.stroke();
      } else {
        c.lineCap = 'butt';
        c.strokeStyle = recent('v' + v.idx) ? COL.gold : '#fff4f4'; c.lineWidth = 10;
        c.beginPath(); c.moveTo(v.ax, v.ay); c.lineTo(v.bx, v.by); c.stroke();
        c.lineCap = 'round';
        c.fillStyle = '#b0001b'; c.font = 'bold 10px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('V', mx, my + 1);
      }
      lamp(c, mx + BN[0] * 17, my + BN[1] * 17, 5, '#ff4d4d', v.down);
    }
    // SD-varningsmål
    for (const sdt of g.sdTargets) {
      const mx = (sdt.ax + sdt.bx) / 2, my = (sdt.ay + sdt.by) / 2;
      c.lineCap = 'butt';
      c.strokeStyle = recent('sd' + sdt.idx) ? '#fff' : COL.yellow; c.lineWidth = 10;
      c.beginPath(); c.moveTo(sdt.ax, sdt.ay); c.lineTo(sdt.bx, sdt.by); c.stroke();
      c.lineCap = 'round';
      c.fillStyle = COL.blue; c.font = 'bold 9px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('!', mx, my + 1);
      warnTriangle(c, mx - BN[0] * 19, my + BN[1] * 19, 7, sdt.lit ? (blink(5) ? COL.yellow : '#ff9900') : '#5a4a00');
    }

    // Centerns hål
    const h = g.hole;
    const holeLit = g.balls.some((b) => b.captured > 0);
    c.strokeStyle = holeLit && blink(8) ? '#fff' : COL.green; c.lineWidth = 3;
    c.beginPath(); c.arc(h.x, h.y, h.r + 4, 0, Math.PI * 2); c.stroke();
    c.fillStyle = g.cState === 0 ? '#9dffb9' : '#ffb3b3'; c.font = 'bold 8px Arial';
    c.fillText(g.cState === 0 ? 'STÖD?' : 'SVEK!', h.x, h.y + 24 + 22);

    // tårtbumprar
    for (const b of g.bumpers) drawCake(c, b.x, b.y, b.r, recent('bumper' + b.idx, 0.12), g.cakeTimer > 0 && blink(6), this.img.cake);

    // slangbellornas gummi
    for (const sl of g.slings) {
      c.strokeStyle = recent(sl.tag) ? '#fff' : '#ff2d4a'; c.lineWidth = 6;
      c.beginPath(); c.moveTo(sl.ax, sl.ay); c.lineTo(sl.bx, sl.by); c.stroke();
    }
    // stolpar
    for (const p of g.posts) { c.fillStyle = '#ff2d4a'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill(); }

    // halvblockerare (den vänstra viks upp vid kickback)
    for (const bl of g.blockers) {
      c.save(); c.lineCap = 'round';
      c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 9;
      c.beginPath(); c.moveTo(bl.ax + 3, bl.ay + 4); c.lineTo(bl.bx + 3, bl.by + 4); c.stroke();
      c.strokeStyle = '#ff2d4a'; c.lineWidth = 9;
      c.beginPath(); c.moveTo(bl.ax, bl.ay); c.lineTo(bl.bx, bl.by); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(bl.ax - 1, bl.ay - 1); c.lineTo(bl.bx - 1, bl.by - 1); c.stroke();
      c.fillStyle = '#ffcc33'; c.beginPath(); c.arc(bl.hx, bl.hy, 4.5, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    // räddningsluckor: står längs väggen, roteras in över utbanan efter Baudins räddning
    for (const gt of g.gates) {
      const closing = g.gateTimer > 0;
      c.save();
      c.fillStyle = '#ffcc33'; c.beginPath(); c.arc(gt.hx, gt.hy, 4.5, 0, Math.PI * 2); c.fill();
      if (gt.k > 0.02 || closing) {
        if (gt.k > 0.5) { c.shadowColor = '#ff2d4a'; c.shadowBlur = 14 * gt.k; }
        c.strokeStyle = closing && g.gateTimer < 2 && !blink(6) ? '#7a0a18' : '#ff2d4a'; c.lineWidth = 8; c.lineCap = 'round';
        c.beginPath(); c.moveTo(gt.ax, gt.ay); c.lineTo(gt.bx, gt.by); c.stroke();
        c.shadowBlur = 0;
        c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(gt.ax, gt.ay - 2); c.lineTo(gt.bx, gt.by - 2); c.stroke();
      } else {
        c.strokeStyle = 'rgba(160,20,35,0.9)'; c.lineWidth = 6; c.lineCap = 'round';
        c.beginPath(); c.moveTo(gt.ax, gt.ay); c.lineTo(gt.bx, gt.by); c.stroke();
      }
      c.restore();
    }
    const px = (this.tilt || 0) * 9;
    c.save(); c.translate(px, 0);
    this.drawRamp(c, blink, recent, px);
    this.drawLoop(c, blink, recent, px);
    c.restore();
    this.drawRightTargets(c, blink, recent);
    // SD-bumpern med Denice Westerberg
    {
      const b = g.sdBumper, hit = recent('sdbumper', 0.12);
      c.save();
      if (hit) { c.shadowColor = '#ffe600'; c.shadowBlur = 22; }
      c.fillStyle = hit ? '#fff' : '#ffd400'; c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2); c.fill();
      c.shadowBlur = 0;
      c.fillStyle = '#1f5fa8'; c.beginPath(); c.arc(b.x, b.y, b.r - 3.5, 0, Math.PI * 2); c.fill();
      const face = this.img.westerberg;
      if (face) {
        c.save(); c.beginPath(); c.arc(b.x, b.y, b.r - 3.5, 0, Math.PI * 2); c.clip();
        const side = Math.min(face.width, face.height);
        c.drawImage(face, (face.width - side) / 2, 0, side, side, b.x - b.r + 3.5, b.y - b.r + 3.5, (b.r - 3.5) * 2, (b.r - 3.5) * 2);
        c.restore();
      } else {
        c.fillStyle = '#ffd400'; c.font = 'bold 13px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('SD', b.x, b.y + 1);
      }
      c.font = 'bold 7px Arial'; c.fillStyle = '#fff'; c.textAlign = 'center';
      c.fillText('STÖDRÖSTER', b.x, b.y + b.r + 8);
      c.restore();
    }

    // skjutare
    const pull = g.plunger.pull * 26;
    c.fillStyle = '#888'; c.fillRect(436, PLUNGER_Y + pull, 12, 30);
    c.fillStyle = '#ddd'; c.fillRect(430, PLUNGER_Y + pull, 24, 6);
    if (g.plunger.charging) {
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(429, 760, 26, 60);
      c.fillStyle = g.plunger.charge > 0.95 ? COL.gold : COL.red;
      c.fillRect(431, 818 - 56 * g.plunger.charge, 22, 56 * g.plunger.charge);
    }

    // flippers
    for (const f of g.flippers) drawFlipper(c, f);

    // bollar
    for (const b of g.balls) {
      for (let i = 0; i < b.trail.length - 1; i++) {
        const [x, y] = b.trail[i];
        c.fillStyle = `rgba(255,255,255,${0.04 * i})`;
        c.beginPath(); c.arc(x, y, b.r * 0.8, 0, Math.PI * 2); c.fill();
      }
      const br = b.ramp ? b.r * 1.25 : b.r, sh = b.ramp ? 9 : 3, bx = b.x + (b.ramp ? px : 0), by = b.y;
      c.fillStyle = 'rgba(0,0,0,0.35)';
      c.beginPath(); c.arc(b.x + sh, by + sh + 1, br, 0, Math.PI * 2); c.fill();
      const bg = c.createRadialGradient(bx - 3, by - 4, 1, bx, by, br);
      bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.35, '#d8dbe3'); bg.addColorStop(1, '#5d6270');
      c.fillStyle = bg; c.beginPath(); c.arc(bx, by, br, 0, Math.PI * 2); c.fill();
      // reflex av bordets ljus i kulan
      c.fillStyle = 'rgba(255,90,110,0.35)'; c.beginPath(); c.arc(bx + br * 0.35, by + br * 0.4, br * 0.35, 0, Math.PI * 2); c.fill();
    }

    // poängpopups
    c.font = 'bold 13px Arial';
    for (const f of g.fx) {
      c.globalAlpha = 1 - f.t / f.dur;
      c.fillStyle = f.color; c.fillText(f.text, f.x, f.y - f.t * 30);
    }
    c.globalAlpha = 1;

    this.drawVignette(c);
    // Stora händelsebilder centreras där kameran tittar
    const ov = Math.max(-200, Math.min(TH - 680, (this.camY || 0) + (this.vis || TH) / 2 - 460));
    c.save(); c.translate(0, ov);
    // Magdalena kliver fram när regeringen bildas
    if (this.img.mBody && g.flash.gov !== undefined && t - g.flash.gov < 3.5) {
      const k = Math.min(1, (t - g.flash.gov) / 0.4);
      c.fillStyle = `rgba(0,0,0,${0.5 * k})`; c.fillRect(20, 250, 405, 420);
      drawCutout(c, this.img.mBody, 222.5, 640, 330 * (0.6 + 0.4 * k), 'STATSMINISTER ANDERSSON');
    }
    // Tårtkalas: den riktiga sossetårtan snurrar fram
    if (this.img.cake && g.flash.cake !== undefined && t - g.flash.cake < 2.6) {
      const e = t - g.flash.cake;
      const k = e < 0.4 ? e / 0.4 : e > 2.2 ? (2.6 - e) / 0.4 : 1;
      const r = 115 * k;
      c.save();
      c.translate(222.5, 470); c.rotate((1 - k) * 3);
      c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 25;
      c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, r + 6, 0, Math.PI * 2); c.fill();
      c.shadowBlur = 0;
      c.drawImage(this.img.cake, -r, -r, r * 2, r * 2);
      c.restore();
      if (k > 0.9) {
        c.font = 'bold 22px Arial'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#000'; c.fillStyle = '#ffcc33';
        c.strokeText('TÅRTKALAS!', 222.5, 338); c.fillText('TÅRTKALAS!', 222.5, 338);
      }
    }
    c.restore();
    const top = this.camY || 0;
    // Högerpolitiker glider in uppe till höger
    const rightGovShowing = g.flash.rightGov !== undefined && t - g.flash.rightGov < 3.5;
    if (!rightGovShowing && g.flash.right !== undefined && t - g.flash.right < 2.4 && !(g.flash.gov !== undefined && t - g.flash.gov < 3.5)) {
      const e = t - g.flash.right;
      const slide = e < 0.3 ? e / 0.3 : e > 2.0 ? Math.max(0, (2.4 - e) / 0.4) : 1;
      const p = POLITICIANS[g.rightWho] || POLITICIANS.kristersson;
      const r = 42, x = 375, y = top - 70 + slide * 140;
      badge(c, x, y, r, p, this.img[g.rightWho]);
      if (slide > 0.9) speechLeft(c, x - r - 8, y + 28, g.rightText || '');
    }
    // Regeringen Kristersson: alla fyra partiledare
    c.save(); c.translate(0, ov);
    if (g.flash.rightGov !== undefined && t - g.flash.rightGov < 3.5) {
      const k = Math.min(1, (t - g.flash.rightGov) / 0.4);
      c.fillStyle = `rgba(0,10,40,${0.6 * k})`; c.fillRect(20, 250, 405, 420);
      ['kristersson', 'busch', 'mohamsson', 'thand-ringqvist'].forEach((key, i) => {
        const x = 75 + i * 98, y = 450;
        badge(c, x, y, 38 * k, POLITICIANS[key], this.img[key]);
      });
      c.font = 'bold 22px Arial'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#000'; c.fillStyle = '#7fb0ff';
      c.strokeText('REGERINGEN KRISTERSSON', 222.5, 560); c.fillText('REGERINGEN KRISTERSSON', 222.5, 560);
      c.font = 'bold 13px Arial'; c.fillStyle = '#fff';
      c.fillText('med stöd av SD, efter hemliga samtal på Stureplan', 222.5, 585);
    }
    c.restore();
    // Baudin dyker upp nere till vänster vid sina händelser
    const govShowing = g.flash.gov !== undefined && t - g.flash.gov < 3.5;
    const leftImg = g.leftWho === 'magdalena' ? this.img.mBody : this.img.bBody;
    if (leftImg && !govShowing && g.flash.baudin !== undefined && t - g.flash.baudin < 2.4) {
      const e = t - g.flash.baudin;
      const slide = e < 0.3 ? e / 0.3 : e > 2.0 ? Math.max(0, (2.4 - e) / 0.4) : 1;
      const h = g.leftWho === 'magdalena' ? 110 : 160, w = h * leftImg.width / leftImg.height;
      const x = g.leftWho === 'magdalena' ? 22 : 30, y = top - h + slide * (h + 25);
      c.save(); c.beginPath(); c.rect(20, top, TW, TH); c.clip();
      c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 14;
      c.drawImage(leftImg, x, y, w, h);
      c.restore();
      if (slide > 0.9) speech(c, x + w - 14, y + 30, g.baudinText || 'BAUDIN HÄR!');
    }
    if (g.tilted && blink(2)) {
      c.font = 'bold 72px Arial'; c.fillStyle = 'rgba(255,220,0,0.85)';
      c.strokeStyle = '#000'; c.lineWidth = 4;
      const ty = top + (this.vis || TH) / 2;
      c.strokeText('TILT', 222.5, ty); c.fillText('TILT', 222.5, ty);
    }
  }
}

// ---------- Ljussättning ----------
let GLOW = null;
function glowSprite() {
  if (GLOW) return GLOW;
  GLOW = document.createElement('canvas'); GLOW.width = GLOW.height = 64;
  const g = GLOW.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,230,180,0.6)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return GLOW;
}
const ARCH_BULBS = Array.from({ length: 34 }, (_, i) => {
  const a = Math.PI + 0.12 + (Math.PI - 0.24) * (i / 33);
  return [240 + Math.cos(a) * 211, 240 + Math.sin(a) * 211];
});
const SIDE_BULBS = [...Array.from({ length: 9 }, (_, i) => [27, 270 + i * 34]), ...Array.from({ length: 9 }, (_, i) => [418, 300 + i * 32])];

Renderer.prototype.drawLights = function (c, t) {
  const g = this.game;
  const glow = glowSprite();
  c.save();
  c.globalCompositeOperation = 'lighter';
  // två svepande strålkastare över bordet
  for (const [ox, oy, sp, col] of [[222, 420, 0.35, 'rgba(255,170,120,0.16)'], [222, 620, -0.27, 'rgba(140,170,255,0.12)']]) {
    const x = ox + Math.sin(t * sp * 2) * 150, y = oy + Math.cos(t * sp * 1.3) * 120;
    const gr = c.createRadialGradient(x, y, 0, x, y, 170);
    gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gr; c.fillRect(x - 170, y - 170, 340, 340);
  }
  // jagande glödlampor längs valvet: snabbare under multiball och tårtkalas
  const speed = g.balls.length > 1 || g.cakeTimer > 0 ? 18 : 7;
  const head = (t * speed) % ARCH_BULBS.length;
  ARCH_BULBS.forEach(([x, y], i) => {
    const d = (head - i + ARCH_BULBS.length) % ARCH_BULBS.length;
    const on = Math.max(0.18, 1 - d / 6);
    c.globalAlpha = on * 0.9;
    c.drawImage(glow, x - 9, y - 9, 18, 18);
  });
  // sidolampor som pulserar i S-rött respektive högerblått efter vem som leder
  const lead = g.mandates - g.rightMandates;
  SIDE_BULBS.forEach(([x, y], i) => {
    const left = i < 9;
    const pulse = 0.35 + 0.35 * Math.sin(t * 4 + i * 0.7);
    c.globalAlpha = Math.max(0.1, pulse + (left ? lead : -lead) / 120);
    c.drawImage(glow, x - 7, y - 7, 14, 14);
  });
  // ljusblixt när något träffas
  const hit = Object.entries(g.flash).some(([k, v]) => /bumper|sling|rt|sd|v\d/.test(k) && t - v < 0.08);
  if (hit) { c.globalAlpha = 0.07; c.fillStyle = '#fff'; c.fillRect(0, 0, TW, TH); }
  c.restore();
};

Renderer.prototype.drawVignette = function (c) {
  const top = this.camY || 0, vis = this.vis || TH;
  const cy = top + vis / 2;
  const gr = c.createRadialGradient(222, cy, vis * 0.3, 222, cy, vis * 0.75);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.38)');
  c.fillStyle = gr; c.fillRect(0, top, TW, vis);
};

Renderer.prototype.drawRightTargets = function (c, blink, recent) {
  const g = this.game;
  const labels = ['M', 'KD', 'L'], cols = ['#1b49dd', '#005ea1', '#006ab3'];
  for (const tg of g.rightTargets) {
    const mx = (tg.ax + tg.bx) / 2, my = (tg.ay + tg.by) / 2;
    c.lineCap = 'butt';
    c.strokeStyle = COL.gold; c.lineWidth = 12;
    c.beginPath(); c.moveTo(tg.ax, tg.ay); c.lineTo(tg.bx, tg.by); c.stroke();
    c.strokeStyle = recent('rt' + tg.idx) ? '#fff' : cols[tg.idx]; c.lineWidth = 8;
    c.beginPath(); c.moveTo(tg.ax, tg.ay); c.lineTo(tg.bx, tg.by); c.stroke();
    c.lineCap = 'round';
    c.fillStyle = '#fff'; c.font = 'bold 8px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(labels[tg.idx], mx, my + 1);
    // normal mot spelfältet (ned till vänster)
    lamp(c, mx - 15, my + 10, 5, '#7fb0ff', tg.lit);
  }
  c.save(); c.font = 'italic bold 10px Georgia, serif'; c.fillStyle = '#d6e4ff';
  c.translate(360, 215); c.rotate(Math.atan2(85, 55)); c.textAlign = 'center';
  c.fillText('TIDÖPARTIERNA', 0, -16); c.restore();
};

Renderer.prototype.drawLoop = function (c, blink, recent, px = 0) {
  const g = this.game, r = g.loop;
  drawTube(c, r.path, { tint: recent('loop', 0.5) ? 'rgba(255,230,150,0.5)' : 'rgba(60,100,220,0.28)', rail: ['#7a5a12', '#ffe08a'], width: 26, px });
  // champagneglas i loopen
  c.save(); c.translate(352, 292);
  c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.fillStyle = 'rgba(255,215,120,0.85)';
  c.beginPath(); c.moveTo(-7, -11); c.lineTo(7, -11); c.lineTo(2, 0); c.lineTo(-2, 0); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 9); c.moveTo(-5, 10); c.lineTo(5, 10); c.stroke();
  c.restore();
  const m = r.mouth, ax = (m.x0 + m.x1) / 2;
  c.fillStyle = 'rgba(255,215,120,0.9)';
  c.beginPath(); c.moveTo(m.x0, m.y1); c.lineTo(m.x1, m.y1); c.lineTo(m.x1 - 6, m.y1 + 8); c.lineTo(m.x0 + 6, m.y1 + 8); c.closePath(); c.fill();
  c.fillStyle = blink(3) ? '#7fb0ff' : '#1b3a7a';
  c.beginPath(); c.moveTo(ax, m.y1 + 14); c.lineTo(ax - 9, m.y1 + 28); c.lineTo(ax + 9, m.y1 + 28); c.closePath(); c.fill();
  for (let i = 0; i < 5; i++) lamp(c, ax - 26 + i * 13, m.y1 + 40, 5, '#7fb0ff', g.stureplan > i);
  c.font = 'italic bold 8px Georgia, serif'; c.fillStyle = '#d6e4ff'; c.textAlign = 'center';
  c.fillText('STUREPLAN', ax, m.y1 + 55);
};

Renderer.prototype.drawRamp = function (c, blink, recent, px = 0) {
  const g = this.game, r = g.ramp, p = r.path;
  drawTube(c, p, { tint: recent('ramp', 0.5) ? 'rgba(255,220,120,0.5)' : 'rgba(255,255,255,0.2)', rail: ['#5a5f6a', '#f4f6fb'], width: 28, px });
  // mynning
  const m = r.mouth;
  c.fillStyle = 'rgba(255,255,255,0.85)';
  c.beginPath(); c.moveTo(m.x0, m.y1); c.lineTo(m.x1, m.y1); c.lineTo(m.x1 - 6, m.y1 + 8); c.lineTo(m.x0 + 6, m.y1 + 8); c.closePath(); c.fill();
  // pil och lampor 1-2-3
  const ax = (m.x0 + m.x1) / 2;
  c.fillStyle = blink(3) ? '#ffcc33' : '#7a5a00';
  c.beginPath(); c.moveTo(ax, m.y1 + 14); c.lineTo(ax - 9, m.y1 + 28); c.lineTo(ax + 9, m.y1 + 28); c.closePath(); c.fill();
  for (let i = 0; i < 3; i++) lamp(c, ax - 16 + i * 16, m.y1 + 40, 6, '#ffcc33', g.balls.length > 1 ? blink(6) : g.rampCount > i, String(i + 1));
  c.font = 'bold 7px Arial'; c.fillStyle = '#fff'; c.textAlign = 'center';
  c.fillText(g.balls.length > 1 ? 'JACKPOTT' : 'VALVAKA', ax, m.y1 + 55);
  // Sveavägen 68: huset vid rampens topp
  const hx = 84, hy = 138;
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(hx - 24 + 4, hy - 20 + 4, 48, 30);
  c.fillStyle = '#e9e1d3'; c.fillRect(hx - 24, hy - 20, 48, 30);
  c.fillStyle = '#c33'; c.fillRect(hx - 24, hy - 24, 48, 5);
  c.fillStyle = '#3b4a66';
  for (let row = 0; row < 3; row++) for (let col = 0; col < 6; col++) c.fillRect(hx - 21 + col * 7.5, hy - 16 + row * 8, 4.5, 5);
  c.fillStyle = '#e8112d'; c.beginPath(); c.arc(hx + 18, hy - 30, 5, 0, Math.PI * 2); c.fill();
  c.font = 'bold 8px Arial'; c.fillStyle = '#fff'; c.textAlign = 'center';
  c.strokeStyle = '#000'; c.lineWidth = 3;
  c.strokeText('SVEAVÄGEN 68', hx, hy + 20); c.fillText('SVEAVÄGEN 68', hx, hy + 20);
  c.restore();
};

// ---------- Hjälpfunktioner för ritning ----------
// Upphöjd bana i "3D": skugga på bordet, stolpar, genomskinlig plastbotten, metallräcken med glans.
function drawTube(c, p, o) {
  const w = o.width, half = w / 2;
  const path = (dx = 0, dy = 0, side = 0) => {
    c.beginPath();
    for (let i = 0; i < p.length; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const x = p[i][0] - (b[1] - a[1]) / len * side + dx, y = p[i][1] + (b[0] - a[0]) / len * side + dy;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
  };
  c.save();
  c.lineJoin = 'round'; c.lineCap = 'round';
  // mjuk skugga som faller ned till höger (banan ligger högt)
  const sx = 9 - (o.px || 0) * 1.6, sy = 13;
  for (const [k, a] of [[14, 0.06], [10, 0.08], [7, 0.1]]) { c.strokeStyle = `rgba(0,0,0,${a})`; c.lineWidth = w + k; path(sx, sy); c.stroke(); }
  // stolpar ned till bordet
  let acc = 0;
  for (let i = 1; i < p.length; i++) {
    acc += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (acc > 75) {
      acc = 0;
      const [x, y] = p[i];
      c.strokeStyle = '#3a3d44'; c.lineWidth = 4; c.beginPath(); c.moveTo(x + sx, y + sy); c.lineTo(x, y); c.stroke();
      c.strokeStyle = '#9aa0ab'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + sx - 1, y + sy); c.lineTo(x - 1, y); c.stroke();
    }
  }
  // plastbotten
  c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = w; path(); c.stroke();
  c.strokeStyle = o.tint; c.lineWidth = w - 8; path(); c.stroke();
  // reflex mitt i banan
  c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 2; path(-2, -2, -half * 0.35); c.stroke();
  // räcken: mörk undersida + ljus ovansida
  for (const side of [-half + 1, half - 1]) {
    c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 5; path(1.5, 2, side); c.stroke();
    c.strokeStyle = o.rail[0]; c.lineWidth = 4; path(0, 0, side); c.stroke();
    c.strokeStyle = o.rail[1]; c.lineWidth = 1.6; path(-0.8, -0.8, side); c.stroke();
  }
  c.restore();
}

const POLITICIANS = {
  kristersson: { name: 'KRISTERSSON', party: 'M', color: '#1b49dd' },
  busch: { name: 'BUSCH', party: 'KD', color: '#005ea1' },
  mohamsson: { name: 'MOHAMSSON', party: 'L', color: '#006ab3' },
  'thand-ringqvist': { name: 'THAND RINGQVIST', party: 'C', color: '#009933' },
  westerberg: { name: 'WESTERBERG', party: 'SD', color: '#1f5fa8' },
};

function badge(c, x, y, r, p, img) {
  if (r < 6) return;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 10;
  c.fillStyle = COL.gold; c.beginPath(); c.arc(x, y, r + 3, 0, Math.PI * 2); c.fill();
  c.shadowBlur = 0;
  c.fillStyle = p.color; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (img) {
    c.save(); c.beginPath(); c.arc(x, y, r - 2.5, 0, Math.PI * 2); c.clip();
    c.drawImage(img, x - r + 2.5, y - r + 2.5, (r - 2.5) * 2, (r - 2.5) * 2);
    c.restore();
    // partimärke i hörnet
    const pr = Math.max(7, r * 0.3), px = x + r * 0.72, py = y + r * 0.72;
    c.fillStyle = p.color; c.beginPath(); c.arc(px, py, pr, 0, Math.PI * 2); c.fill();
    c.strokeStyle = COL.gold; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#fff'; c.font = `bold ${Math.round(pr * 0.9)}px Georgia, serif`; c.fillText(p.party, px, py + 1);
  } else {
    c.fillStyle = '#fff'; c.font = `bold ${Math.round(r * 0.8)}px Georgia, serif`;
    c.fillText(p.party, x, y + 1);
  }
  c.font = `bold ${Math.max(8, Math.round(r * 0.28))}px Arial`;
  c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 3;
  c.strokeText(p.name, x, y + r + 12); c.fillText(p.name, x, y + r + 12);
  c.restore();
}

function speechLeft(c, xRight, y, text) {
  c.save();
  c.font = 'bold 11px Arial'; c.textBaseline = 'middle'; c.textAlign = 'left';
  const w = Math.min(190, c.measureText(text).width + 16), h = 26, x = xRight - w;
  c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1.5;
  c.beginPath(); c.roundRect(x, y - h / 2, w, h, 8); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(x + w - 6, y + 6); c.lineTo(x + w + 8, y + 14); c.lineTo(x + w - 14, y + 10); c.closePath(); c.fill();
  c.fillStyle = '#123a8a'; c.fillText(text, x + 8, y + 1, w - 16);
  c.restore();
}

function drawCutout(c, img, cx, bottom, h, caption) {
  const w = h * img.width / img.height;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 18;
  c.drawImage(img, cx - w / 2, bottom - h, w, h);
  c.restore();
  c.save();
  c.font = 'bold 15px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const tw = c.measureText(caption).width + 20;
  c.fillStyle = '#e8112d'; c.fillRect(cx - tw / 2, bottom - 4, tw, 24);
  c.strokeStyle = '#ffcc33'; c.lineWidth = 2; c.strokeRect(cx - tw / 2, bottom - 4, tw, 24);
  c.fillStyle = '#fff'; c.fillText(caption, cx, bottom + 8);
  c.restore();
}

function speech(c, x, y, text) {
  c.save();
  c.font = 'bold 11px Arial'; c.textBaseline = 'middle'; c.textAlign = 'left';
  const w = Math.min(190, c.measureText(text).width + 16), h = 26;
  c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1.5;
  c.beginPath(); c.roundRect(x, y - h / 2, w, h, 8); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(x + 6, y + 6); c.lineTo(x - 8, y + 14); c.lineTo(x + 14, y + 10); c.closePath(); c.fill();
  c.fillStyle = '#b0001b'; c.fillText(text, x + 8, y + 1, w - 16);
  c.restore();
}

function drawPortrait(c, img, x, y, r, caption, col = '#e8112d') {
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(x + 4, y + 5, r + 5, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffcc33'; c.beginPath(); c.arc(x, y, r + 5, 0, Math.PI * 2); c.fill();
  c.fillStyle = col; c.beginPath(); c.arc(x, y, r + 2, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
  // beskär till kvadrat runt bildens övre mitt (där ansiktet brukar vara)
  const side = Math.min(img.width, img.height);
  const sx = (img.width - side) / 2, sy = Math.max(0, (img.height - side) * 0.2);
  c.drawImage(img, sx, sy, side, side, x - r, y - r, r * 2, r * 2);
  c.restore();
  c.save();
  c.font = `bold ${Math.max(8, Math.round(r / 5))}px Arial`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = c.measureText(caption).width + 12, h = Math.max(12, r / 3.5);
  c.fillStyle = col; c.fillRect(x - w / 2, y + r - h / 2, w, h);
  c.fillStyle = '#fff'; c.fillText(caption, x, y + r + 1);
  c.restore();
}

function lamp(c, x, y, r, color, on, label, ring) {
  c.save();
  if (on) { c.shadowColor = color; c.shadowBlur = 12; }
  c.fillStyle = on ? color : shade(color);
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.shadowBlur = 0;
  if (ring) { c.strokeStyle = ring; c.lineWidth = 2.5; c.stroke(); }
  if (label) {
    c.fillStyle = on ? '#fff' : 'rgba(255,255,255,0.45)';
    c.font = `bold ${Math.round(r * 1.1)}px Arial`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(label, x, y + 0.5);
  }
  c.restore();
}

function shade(color) {
  // mörk variant av lampans färg
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color);
  if (!m) return 'rgba(0,0,0,0.5)';
  const k = 0.3;
  return `rgb(${parseInt(m[1], 16) * k | 0},${parseInt(m[2], 16) * k | 0},${parseInt(m[3], 16) * k | 0})`;
}

function warnTriangle(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y + r * 0.8); c.lineTo(x - r, y + r * 0.8); c.closePath(); c.fill();
  c.fillStyle = '#000'; c.font = 'bold 9px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('!', x, y + 2);
}

function labelAlong(c, text, ax, ay, bx, by, off, color) {
  const ang = Math.atan2(by - ay, bx - ax);
  const len = Math.hypot(bx - ax, by - ay);
  const nx = (by - ay) / len, ny = -(bx - ax) / len; // normal
  const mx = (ax + bx) / 2 + nx * off, my = (ay + by) / 2 + ny * off;
  c.save(); c.translate(mx, my);
  c.rotate(off > 0 ? ang : ang + Math.PI);
  c.font = 'bold 10px Arial'; c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(text, 0, 0); c.restore();
}

function drawCake(c, x, y, r, hit, party, img) {
  if (img) {
    c.save();
    if (hit) { c.shadowColor = '#fff'; c.shadowBlur = 25; }
    c.fillStyle = hit ? '#fff' : party ? '#ffcc33' : '#ff2d4a';
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    c.shadowBlur = 0;
    c.drawImage(img, x - r + 3.5, y - r + 3.5, (r - 3.5) * 2, (r - 3.5) * 2);
    c.restore();
    return;
  }
  c.save();
  if (hit) { c.shadowColor = '#fff'; c.shadowBlur = 25; }
  // ring
  c.fillStyle = hit ? '#fff' : '#ff2d4a';
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.shadowBlur = 0;
  // tårtbotten
  c.fillStyle = '#f2d2a9';
  c.beginPath(); c.arc(x, y, r - 4, 0, Math.PI * 2); c.fill();
  // glasyr
  c.fillStyle = party ? '#fff' : '#ffb3c9';
  c.beginPath();
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rr = r - 7 + (i % 2 ? 2 : -1);
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.fill();
  // jordgubbar
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    c.fillStyle = '#d4001a';
    c.beginPath(); c.arc(x + Math.cos(a) * (r - 11), y + Math.sin(a) * (r - 11), 2.6, 0, Math.PI * 2); c.fill();
  }
  // ljus
  c.fillStyle = '#fff'; c.fillRect(x - 1.5, y - 6, 3, 9);
  c.fillStyle = hit || party ? '#ffdd00' : '#ff8800';
  c.beginPath(); c.arc(x, y - 8, 2.5, 0, Math.PI * 2); c.fill();
  c.restore();
}

function drawRose(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  // stjälk och blad
  c.strokeStyle = '#1f7a3a'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(0, 18); c.quadraticCurveTo(-4, 45, 2, 70); c.stroke();
  c.fillStyle = '#2a9a4c';
  c.beginPath(); c.ellipse(-12, 42, 12, 5, -0.5, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.ellipse(12, 52, 11, 5, 0.5, 0, Math.PI * 2); c.fill();
  // kronblad
  const petals = [[0, 0, 24, '#c4001f'], [-12, 2, 15, '#e8112d'], [12, 2, 15, '#e8112d'], [0, -8, 15, '#ff2d4a'], [-5, -2, 9, '#a3001a'], [5, -3, 8, '#ff5a6e']];
  for (const [px, py, r, col] of petals) { c.fillStyle = col; c.beginPath(); c.arc(px, py, r, 0, Math.PI * 2); c.fill(); }
  c.strokeStyle = 'rgba(80,0,10,0.6)'; c.lineWidth = 1.5;
  c.beginPath(); c.arc(0, -2, 6, 0.5, 5.2); c.stroke();
  c.restore();
}

function drawFlipper(c, f) {
  const ex = Math.cos(f.a), ey = Math.sin(f.a);
  const nx = -ey, ny = ex;
  const tx = f.px + ex * f.len, ty = f.py + ey * f.len;
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.translate(3, 4); flipperPath(c, f, tx, ty, nx, ny); c.fill();
  c.translate(-3, -4);
  flipperPath(c, f, tx, ty, nx, ny);
  c.fillStyle = '#fafafa'; c.fill();
  c.strokeStyle = '#e8112d'; c.lineWidth = 3.5; c.stroke();
  c.fillStyle = '#e8112d'; c.beginPath(); c.arc(f.px, f.py, 4, 0, Math.PI * 2); c.fill();
  c.restore();
}

function flipperPath(c, f, tx, ty, nx, ny) {
  c.beginPath();
  c.moveTo(f.px + nx * f.r0, f.py + ny * f.r0);
  c.lineTo(tx + nx * f.r1, ty + ny * f.r1);
  c.arc(tx, ty, f.r1, Math.atan2(ny, nx), Math.atan2(-ny, -nx), true);
  c.lineTo(f.px - nx * f.r0, f.py - ny * f.r0);
  c.arc(f.px, f.py, f.r0, Math.atan2(-ny, -nx), Math.atan2(ny, nx), true);
  c.closePath();
}
