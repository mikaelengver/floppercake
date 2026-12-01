// Bordet "Regeringsbildningen 2026": geometri, regler, uppdrag och poäng.
import {
  makeBall, seg, circ, polyline, arcPts, Flipper,
  collideSeg, collideCircle, collideFlipper, collideBalls, integrate,
} from './physics.js';
import { Dmd } from './dmd.js';
import { sfx, playSample, music } from './audio.js';

export const TW = 480, TH = 900;           // bordets storlek i världsenheter
export const LANE_X = 425;                  // skjutarbanans innervägg
export const PLUNGER_Y = 872;               // skjutarens överkant i vila
export const MAJORITY = 175;
export const START_MANDATES = 100;
const SUBSTEPS = 10;
const BALLS_PER_GAME = 3;
const BALL_SAVE_TIME = 8;
const mirror = (x) => 445 - x;

export const LANES = [
  { x: 187.5, letter: 'R' }, { x: 242.5, letter: 'O' }, { x: 297.5, letter: 'S' },
];

export class Game {
  constructor() {
    this.dmd = new Dmd();
    this.dmd.idle = () => this.idleDisplay();
    this.highScore = loadHigh();
    this.time = 0;
    this.shake = { x: 0, y: 0, vx: 0, vy: 0 };
    this.fx = [];        // visuella effekter (popup-texter, blixtar)
    this.flash = {};     // tidsstämplar för blinkande objekt
    this.buildTable();
    this.state = 'attract';
    this.resetGame();
    this.state = 'attract';
    this.dmd.show('TÅRTFLOPPERN', 'REGERINGSBILDNINGEN 2026', 999, { prio: 0 });
  }

  // ---------- Bordet ----------
  buildTable() {
    const walls = [];
    const W = (a) => walls.push(...(Array.isArray(a) ? a : [a]));
    // Valvet överst
    W(polyline(arcPts(240, 240, 220, Math.PI, Math.PI * 2, 48), { e: 0.35, tag: 'arch' }));
    W(seg(20, 240, 20, 920, { e: 0.35 }));
    W(seg(460, 240, 460, 920, { e: 0.35 }));
    // Skjutarbana
    W(seg(LANE_X, 266, LANE_X, 920, { r: 2, e: 0.3, tag: 'lanewall' }));
    W(seg(LANE_X, 266, 460, 238, { r: 2, e: 0.3, oneWay: [-0.58, -0.81], tag: 'gate', draw: false }));
    // Ut-/inbanor
    W(polyline([[55, 628], [55, 745], [138, 790]], { r: 3, e: 0.3, tag: 'guide' }));
    W(polyline([[mirror(55), 628], [mirror(55), 745], [mirror(138), 790]], { r: 3, e: 0.3, tag: 'guide' }));
    // Halva blockerare ovanför utbanorna ("Magdalenas skydd")
    W(seg(20, 562, 40, 600, { r: 4, e: 0.45, tag: 'blocker' }));
    W(seg(mirror(20), 562, mirror(40), 600, { r: 4, e: 0.45, tag: 'blocker' }));
    // Slangbellor
    const slingHit = (b, sp, kicked, s) => { if (kicked) this.onSling(s); };
    this.slings = [
      seg(90, 642, 127, 748, { r: 3, e: 0.5, kick: 330, minKick: 60, onHit: slingHit, tag: 'slingL' }),
      seg(mirror(90), 642, mirror(127), 748, { r: 3, e: 0.5, kick: 330, minKick: 60, onHit: slingHit, tag: 'slingR' }),
    ];
    W(this.slings);
    W(polyline([[90, 642], [90, 728], [127, 748]], { r: 3, e: 0.3, tag: 'slingbody' }));
    W(polyline([[mirror(90), 642], [mirror(90), 728], [mirror(127), 748]], { r: 3, e: 0.3, tag: 'slingbody' }));
    // Rollover-banor (R O S) överst
    for (const x of [160, 215, 270, 325]) W(seg(x, 92, x, 140, { r: 3, e: 0.4, tag: 'laneguide' }));

    // Vänsterpartiets fällmål (vänster sida) och SD-varningsmål (höger sida)
    const bankL = [[26, 372], [68, 492]];
    const bankR = [[mirror(26), 372], [mirror(68), 492]];
    W(seg(20, 360, 61, 500, { e: 0.3, draw: false }));
    W(seg(mirror(20), 360, mirror(61), 500, { e: 0.3, draw: false }));
    this.vTargets = []; this.sdTargets = [];
    const spans = [[0.06, 0.29], [0.39, 0.61], [0.71, 0.94]];
    spans.forEach(([t0, t1], i) => {
      const L = (b, t) => [b[0][0] + (b[1][0] - b[0][0]) * t, b[0][1] + (b[1][1] - b[0][1]) * t];
      const [ax, ay] = L(bankL, t0), [bx, by] = L(bankL, t1);
      const v = seg(ax, ay, bx, by, { r: 4, e: 0.25, tag: 'vtarget', onHit: (ball, sp) => this.onVTarget(i, sp) });
      v.down = false; v.idx = i;
      this.vTargets.push(v);
      const [cx, cy] = L(bankR, t0), [dx, dy] = L(bankR, t1);
      const s = seg(cx, cy, dx, dy, { r: 4, e: 0.35, tag: 'sdtarget', onHit: (ball, sp) => this.onSDTarget(i, sp) });
      s.lit = false; s.idx = i;
      this.sdTargets.push(s);
    });
    W(this.vTargets); W(this.sdTargets);
    this.walls = walls;

    // Tårtbumprar
    const bump = (b, sp, kicked, c) => this.onBumper(c);
    this.bumpers = [
      circ(185, 215, 24, { e: 0.4, kick: 330, onHit: bump, tag: 'bumper' }),
      circ(295, 215, 24, { e: 0.4, kick: 330, onHit: bump, tag: 'bumper' }),
      circ(240, 296, 24, { e: 0.4, kick: 330, onHit: bump, tag: 'bumper' }),
    ];
    this.bumpers.forEach((b, i) => (b.idx = i));
    // Gummistolpar
    this.posts = [circ(55, 628, 6, { e: 0.6, tag: 'post' }), circ(mirror(55), 628, 6, { e: 0.6, tag: 'post' })];
    this.circles = [...this.bumpers, ...this.posts];

    // Flippers
    this.flippers = [
      new Flipper(140, 800, 66, 0.5, -0.45),
      new Flipper(mirror(140), 800, 66, Math.PI - 0.5, Math.PI + 0.45),
    ];

    // Centerpartiets hål (kickout)
    this.hole = { x: 80, y: 252, r: 13 };

    // Rampen till Sveavägen 68 (upphöjd bana som ritas ovanpå bordet)
    const path = [[151, 382], [149, 310], [143, 240], [126, 190], [100, 160], [70, 156], [48, 178], [38, 220],
      [36, 330], [37, 450], [42, 530], [56, 590], [68, 630], [72, 655]];
    const lens = [0];
    for (let i = 1; i < path.length; i++) lens.push(lens[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    this.ramp = { mouth: { x0: 130, x1: 172, y0: 366, y1: 398 }, path, lens, len: lens[lens.length - 1], speed: 620 };

    // Sensorer
    this.sensors = [];
    LANES.forEach((l, i) => this.sensors.push({ x0: l.x - 20, x1: l.x + 20, y0: 104, y1: 132, on: (b) => this.onLane(i, b) }));
    this.sensors.push({ x0: 58, x1: 87, y0: 676, y1: 700, on: () => this.onInlane(0) });
    this.sensors.push({ x0: mirror(87), x1: mirror(58), y0: 676, y1: 700, on: () => this.onInlane(1) });
    this.sensors.push({ x0: 22, x1: 53, y0: 760, y1: 792, on: (b) => this.onOutlane(0, b) });
    this.sensors.push({ x0: mirror(53), x1: mirror(22), y0: 760, y1: 792, on: (b) => this.onOutlane(1, b) });
  }

  // ---------- Spelstart ----------
  resetGame() {
    this.score = 0;
    this.ballNum = 1;
    this.extraBalls = 0;
    this.level = 1;
    this.mandates = START_MANDATES;
    this.governments = 0;
    this.gotExtraThisGame = false;
    this.cState = 0; // 0 = C lovar, 1 = C sviker
    this.resetBallState();
    this.balls = [];
  }

  resetBallState() {
    this.lanesLit = [false, false, false];
    this.multiplier = 1;
    this.bonus = 0;
    this.bumperHits = 0;
    this.cakeTimer = 0;
    this.vTargets.forEach((t) => { t.down = false; t.active = true; });
    this.vResetTimer = 0;
    this.sdTargets.forEach((t) => (t.lit = false));
    this.kickback = true;
    this.tilt = 0;
    this.tilted = false;
    this.ballSave = 0;
    this.pendingLaunch = 0;
    this.plunger = { charge: 0, charging: false, pull: 0 };
    this.skillLane = Math.floor(Math.random() * 3);
    this.skillUntil = 0;
    this.multiball = false;
    this.rampCount = 0;
  }

  startGame() {
    this.resetGame();
    this.state = 'playing';
    this.dmd.clear();
    sfx.start();
    music.start();
    this.dmd.show('VALVAKAN 2026', 'MAGDALENA ANDERSSON MOT ROSENBAD', 3.2, { prio: 2 });
    this.dmd.show('HÅLL OCH SLÄPP', 'FÖR ATT SKJUTA IN BOLLEN', 2.5);
    this.newBall();
  }

  newBall() {
    const b = makeBall(442, PLUNGER_Y - 10);
    b.onPlunger = true;
    this.balls.push(b);
    return b;
  }

  // ---------- Poäng ----------
  add(points, bonus = 0) {
    if (this.tilted || this.state !== 'playing') return;
    const mult = (this.cakeTimer > 0 ? 2 : 1) * this.level;
    this.score += points * mult;
    this.bonus += bonus;
  }

  addMandates(n) {
    if (this.tilted) return;
    this.mandates = Math.max(0, Math.min(349, this.mandates + n));
    if (this.mandates >= MAJORITY) this.formGovernment();
  }

  baudin(text) { this.flash.baudin = this.time; this.baudinText = text; }

  popup(x, y, text, color = '#fff') { this.fx.push({ x, y, text, color, t: 0, dur: 1.1 }); }

  // ---------- Händelser ----------
  onBumper(c) {
    if (this.tilted) return;
    this.flash['bumper' + c.idx] = this.time;
    sfx.bumper();
    this.add(100, 10);
    this.bumperHits++;
    this.popup(c.x, c.y - 30, this.cakeTimer > 0 ? '200' : '100', '#ffe3ef');
    if (this.bumperHits % 10 === 0) { this.addMandates(1); this.dmd.show('TÅRTBIT ' + this.bumperHits, '+1 MANDAT', 1.2); }
    if (this.bumperHits === 25) this.startCake();
  }

  startCake() {
    this.flash.cake = this.time;
    this.cakeTimer = 20;
    sfx.cake();
    this.add(10000, 1000);
    this.dmd.show('TÅRTKALAS!', 'FIRA FÖR TIDIGT! DUBBLA POÄNG', 3, { prio: 3, flash: true });
    this.dmd.show('BAUDIN:', 'BESTÄLL TÅRTAN, VI HAR VUNNIT!', 3, { prio: 2 });
    this.baudin('BESTÄLL TÅRTAN!');
  }

  onSling(s) {
    if (this.tilted) return;
    this.flash[s.tag] = this.time;
    sfx.sling();
    this.add(30, 2);
  }

  onLane(i, b) {
    sfx.lane();
    this.add(500, 50);
    if (this.time < this.skillUntil && i === this.skillLane) {
      this.skillUntil = 0;
      sfx.skill();
      this.add(25000, 1000);
      this.dmd.show('SKILLSHOT!', '25 000', 2.2, { prio: 3, flash: true });
      this.addMandates(3);
    }
    if (!this.lanesLit[i]) {
      this.lanesLit[i] = true;
      this.flash['lane' + i] = this.time;
    }
    if (this.lanesLit.every(Boolean)) {
      this.lanesLit = [false, false, false];
      if (this.multiplier < 5) this.multiplier++;
      this.add(5000, 500);
      this.addMandates(5);
      sfx.fanfare();
      this.dmd.show('ROSEN BLOMMAR', 'BONUS ' + this.multiplier + '* +5 MANDAT', 2.5, { prio: 2 });
    }
  }

  onInlane(side) { sfx.lane(); this.add(250, 20); }

  onOutlane(side, b) {
    if (side === 0 && this.kickback && !this.tilted) {
      this.kickback = false;
      b.vx = 20; b.vy = -1250;
      sfx.eject();
      this.flash.kickback = this.time;
      this.dmd.show('BAUDIN RÄDDAR!', 'BOLLEN TILLBAKA IN', 2, { prio: 3 });
      this.baudin('JAG RÄDDAR BOLLEN!');
      return;
    }
    this.add(1000, 0);
  }

  onVTarget(i, speed) {
    const t = this.vTargets[i];
    if (t.down || speed < 70 || this.tilted) return;
    t.down = true; t.active = false;
    this.flash['v' + i] = this.time;
    if (!playSample('vansterpartiet')) sfx.rockets(); else sfx.drop();
    this.add(750, 100);
    this.popup(t.ax + 20, (t.ay + t.by) / 2, 'V', '#ff6b6b');
    if (this.vTargets.every((v) => v.down)) {
      sfx.fanfare();
      this.add(15000, 1500);
      this.addMandates(12);
      this.kickback = true;
      this.dmd.show('BRÅK MED V!', 'MEN DE RÖSTAR JA: +12 MANDAT', 3, { prio: 3, flash: true });
      this.dmd.show('BAUDIN REDO', 'KICKBACK TÄND', 1.8);
      this.baudin('KICKBACKEN ÄR TÄND!');
      this.vResetTimer = 1.5;
    } else {
      this.dmd.show('VÄNSTERPARTIET', 'RAKETSÅNGEN IGEN!', 1.6, { prio: 2 });
    }
  }

  onSDTarget(i, speed) {
    if (speed < 60 || this.tilted) return;
    const t = this.sdTargets[i];
    this.flash['sd' + i] = this.time;
    sfx.target();
    this.add(400, 40);
    if (!t.lit) {
      t.lit = true;
      const n = this.sdTargets.filter((s) => s.lit).length;
      if (n < 3) this.dmd.show('SD-VARNING ' + n + '/3', 'TIDÖ HOTAR', 1.4, { prio: 2 });
    }
    if (this.sdTargets.every((s) => s.lit)) {
      this.sdTargets.forEach((s) => (s.lit = false));
      sfx.siren();
      this.add(20000, 2000);
      this.addMandates(8);
      this.dmd.show('VARNING!', 'SD-MINISTRAR!', 2.5, { prio: 4, flash: true });
      this.dmd.show('MOBILISERA!', 'MULTIBALL  +8 MANDAT', 2.5, { prio: 3 });
      this.startMultiball();
    }
  }

  startMultiball(n = 1) {
    const add = Math.min(n, 3 - this.balls.length - this.pendingLaunch);
    if (add <= 0) return;
    this.multiball = true;
    this.pendingLaunch += add;
    this.ballSave = Math.max(this.ballSave, 8);
  }

  rampPos(s) {
    const r = this.ramp;
    let i = 1;
    while (i < r.lens.length - 1 && r.lens[i] < s) i++;
    const t = Math.min(1, (s - r.lens[i - 1]) / (r.lens[i] - r.lens[i - 1]));
    const a = r.path[i - 1], b = r.path[i];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }

  onRampMade() {
    if (this.tilted) return;
    sfx.ramp();
    this.flash.ramp = this.time;
    this.add(5000, 500);
    this.addMandates(4);
    if (this.balls.length > 1) {
      this.add(50000, 2000);
      this.dmd.show('JACKPOT!', 'SVEAVÄGEN 68 JUBLAR', 2.2, { prio: 4, flash: true });
      return;
    }
    this.rampCount++;
    if (this.rampCount >= 3) {
      this.rampCount = 0;
      sfx.fanfare();
      this.dmd.show('VALVAKA PÅ', 'SVEAVÄGEN 68!', 2.2, { prio: 4, flash: true });
      this.dmd.show('MULTIBALL!', 'RAMPEN GER JACKPOT', 2.5, { prio: 3 });
      this.startMultiball(2);
    } else {
      this.dmd.show('SVEAVÄGEN 68', 'PARTILEDNINGEN ' + this.rampCount + '/3  +4 MANDAT', 2, { prio: 2 });
    }
  }

  captureHole(b) {
    b.captured = 1.8;
    b.x = this.hole.x; b.y = this.hole.y; b.vx = 0; b.vy = 0;
    if (!playSample('centerpartiet')) sfx.hole();
    this.flash.hole = this.time;
    this.dmd.show('ANNIE LÖÖF:', 'FÖRSTA TORSDAN I MARS', 1.6, { prio: 3 });
    this.add(2500, 250);
    if (this.cState === 0) {
      this.dmd.show('CENTERN LOVAR', 'STÖD! +18 MANDAT', 1.7, { prio: 3 });
      this.addMandates(18);
    } else {
      this.dmd.show('SVEKET!', 'C BYTER SIDA: -18 MANDAT', 1.7, { prio: 3, flash: true });
      sfx.betray();
      this.mandates = Math.max(0, this.mandates - 18);
      this.add(5000, 0);
    }
    this.cState = 1 - this.cState;
  }

  formGovernment() {
    this.flash.gov = this.time;
    this.governments++;
    sfx.fanfare();
    this.add(100000, 10000);
    this.dmd.show('REGERINGEN', 'ANDERSSON ÄR KLAR!', 3, { prio: 5, flash: true });
    this.dmd.show('STATSMINISTER', 'MAGDALENA ANDERSSON', 2.5, { prio: 4 });
    if (!this.gotExtraThisGame) {
      this.gotExtraThisGame = true;
      this.extraBalls++;
      this.dmd.show('EXTRABOLL!', 'SKJUT IGEN', 2, { prio: 4 });
      setTimeout(() => sfx.extra(), 900);
    }
    this.level++;
    this.mandates = START_MANDATES;
    this.dmd.show('NY MANDATPERIOD', 'POÄNG * ' + this.level, 2.2, { prio: 3 });
  }

  // ---------- Knuff och TILT ----------
  nudge(dx, dy, strength = 1) {
    if (this.state !== 'playing') return;
    const k = 170 * Math.min(strength, 2);
    for (const b of this.balls) {
      if (b.captured > 0 || b.onPlunger) continue;
      b.vx += dx * k; b.vy += dy * k;
    }
    this.shake.vx += dx * 260 * Math.min(strength, 2);
    this.shake.vy += dy * 260 * Math.min(strength, 2);
    sfx.nudge();
    if (this.tilted) return;
    this.tilt += strength >= 3 ? 10 : strength;
    if (this.tilt >= 3.5) this.doTilt();
    else if (this.tilt >= 1.8) {
      sfx.tiltWarn();
      if (navigator.vibrate) navigator.vibrate(80);
      this.dmd.show('VARNING', 'TILT', 1.2, { prio: 4, flash: true });
    }
  }

  doTilt() {
    this.tilted = true;
    this.flippers.forEach((f) => (f.pressed = false));
    this.kickback = false;
    this.ballSave = 0;
    this.pendingLaunch = 0;
    sfx.tilt();
    if (navigator.vibrate) navigator.vibrate([200, 80, 200]);
    this.dmd.clear();
    this.dmd.show('TILT', '', 3.5, { prio: 9, flash: true });
  }

  // ---------- Kontroller ----------
  setFlipper(side, down) {
    const f = this.flippers[side];
    if (this.state !== 'playing' || this.tilted) { f.pressed = false; return; }
    if (down && !f.pressed) {
      sfx.flipper();
      // Banbyte: flipprarna flyttar tända ROS-lampor
      const l = this.lanesLit;
      if (side === 0) this.lanesLit = [l[1], l[2], l[0]];
      else this.lanesLit = [l[2], l[0], l[1]];
      if (this.time < this.skillUntil || this.balls.some((b) => b.onPlunger)) {
        this.skillLane = (this.skillLane + (side === 0 ? 2 : 1)) % 3;
      }
    }
    f.pressed = down;
  }

  plungerDown() {
    if (this.state !== 'playing') return;
    if (this.balls.some((b) => b.onPlunger)) this.plunger.charging = true;
  }

  plungerUp() {
    if (!this.plunger.charging) return;
    this.plunger.charging = false;
    const c = this.plunger.charge;
    this.plunger.charge = 0;
    this.launch(750 + c * 1100, c);
  }

  launch(power, c = 1) {
    for (const b of this.balls) {
      if (!b.onPlunger) continue;
      b.onPlunger = false;
      b.vy = -power; b.vx = 0;
      b.launchedAt = this.time;
      sfx.launch(Math.max(0.3, c));
      if (this.ballSave <= 0 && !this.tilted) this.ballSave = BALL_SAVE_TIME;
      this.skillUntil = this.time + 4;
    }
  }

  // ---------- Simulering ----------
  update(dt) {
    this.time += dt;
    this.dmd.update(dt);
    // skakning av bordet (fjäder)
    const s = this.shake;
    s.vx += (-s.x * 900 - s.vx * 18) * dt; s.vy += (-s.y * 900 - s.vy * 18) * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    this.fx = this.fx.filter((f) => (f.t += dt) < f.dur);
    if (this.state !== 'playing') {
      this.flippers.forEach((f) => f.update(dt));
      return;
    }

    this.tilt = Math.max(0, this.tilt - dt * 0.55);
    for (const c of this.bumpers) c.kick = this.tilted ? 0 : 330;
    for (const sl of this.slings) sl.kick = this.tilted ? 0 : 330;
    if (this.cakeTimer > 0) {
      this.cakeTimer -= dt;
      if (this.cakeTimer <= 0) { this.bumperHits = 0; this.dmd.show('TÅRTAN ÄR SLUT', 'VALRESULTATET DRÖJER...', 2.2); }
    }
    if (this.ballSave > 0) this.ballSave -= dt;
    if (this.vResetTimer > 0) {
      this.vResetTimer -= dt;
      if (this.vResetTimer <= 0) this.vTargets.forEach((t) => { t.down = false; t.active = true; });
    }

    // skjutare
    const p = this.plunger;
    if (p.charging) p.charge = Math.min(1, p.charge + dt * 1.1);
    p.pull = p.charge;

    // automatisk utskjutning (multiball / räddad boll)
    if (this.pendingLaunch > 0 && !this.balls.some((b) => b.onPlunger || (b.x > LANE_X && b.y > 700))) {
      this.pendingLaunch--;
      const nb = this.newBall();
      nb.autoLaunch = 0.6;
    }
    for (const b of this.balls) {
      if (b.onPlunger && b.autoLaunch !== undefined) {
        b.autoLaunch -= dt;
        if (b.autoLaunch <= 0) {
          delete b.autoLaunch;
          b.onPlunger = false; b.vy = -(1550 + Math.random() * 200); b.launchedAt = this.time;
          sfx.launch(1);
        }
      }
    }

    const h = dt / SUBSTEPS;
    for (let step = 0; step < SUBSTEPS; step++) {
      for (const f of this.flippers) f.update(h);
      for (const b of this.balls) this.stepBall(b, h);
      for (let i = 0; i < this.balls.length; i++)
        for (let j = i + 1; j < this.balls.length; j++)
          if (!this.balls[i].ramp && !this.balls[j].ramp) collideBalls(this.balls[i], this.balls[j]);
    }

    // sensorer, hål, dränering
    for (const b of this.balls) {
      if (b.ramp) {
        b.ramp.s += dt * this.ramp.speed;
        if (b.ramp.s >= this.ramp.len) {
          b.ramp = null;
          [b.x, b.y] = this.ramp.path[this.ramp.path.length - 1];
          b.vx = 0; b.vy = 220;
          this.onRampMade(b);
        } else [b.x, b.y] = this.rampPos(b.ramp.s);
        b.trail.push([b.x, b.y]); if (b.trail.length > 6) b.trail.shift();
        continue;
      }
      const m = this.ramp.mouth;
      if (b.vy < -220 && b.x > m.x0 && b.x < m.x1 && b.y > m.y0 && b.y < m.y1 && !this.tilted) {
        b.ramp = { s: 0 }; b.vx = 0; b.vy = 0;
        sfx.rampIn();
        continue;
      }
      for (let i = 0; i < this.sensors.length; i++) {
        const s = this.sensors[i];
        const inside = b.x > s.x0 && b.x < s.x1 && b.y > s.y0 && b.y < s.y1;
        if (inside && !b.inside.has(i)) { b.inside.add(i); s.on(b); }
        else if (!inside) b.inside.delete(i);
      }
      if (b.ignoreHole > 0) b.ignoreHole -= dt;
      if (b.captured > 0) {
        b.captured -= dt;
        if (b.captured <= 0) {
          b.captured = 0; b.ignoreHole = 0.5;
          b.vx = 260 + Math.random() * 60; b.vy = 80 + Math.random() * 40;
          sfx.eject();
        }
      } else if (b.ignoreHole <= 0 && Math.hypot(b.x - this.hole.x, b.y - this.hole.y) < this.hole.r) {
        this.captureHole(b);
      }
      // trögrörlig boll: bollsök
      const sp = Math.hypot(b.vx, b.vy);
      if (sp < 12 && !b.onPlunger && b.captured <= 0) {
        b.stillTime += dt;
        if (b.stillTime > 3) { b.stillTime = 0; b.vx = (Math.random() - 0.5) * 400; b.vy = -380; }
      } else b.stillTime = 0;
      b.trail.push([b.x, b.y]); if (b.trail.length > 6) b.trail.shift();
    }

    const lost = this.balls.filter((b) => b.y > TH + 15);
    if (lost.length) {
      this.balls = this.balls.filter((b) => b.y <= TH + 15);
      for (const b of lost) this.onDrain(b);
    }
  }

  stepBall(b, h) {
    if (b.captured > 0 || b.ramp) return;
    if (b.onPlunger) {
      b.x = 442; b.y = PLUNGER_Y + this.plunger.pull * 26 - b.r; b.vx = 0; b.vy = 0;
      return;
    }
    integrate(b, h);
    for (const s of this.walls) collideSeg(b, s);
    for (const c of this.circles) collideCircle(b, c);
    for (const f of this.flippers) collideFlipper(b, f);
    // skjutarens topp som golv
    if (b.x > LANE_X && b.y + b.r > PLUNGER_Y + this.plunger.pull * 26) {
      b.y = PLUNGER_Y + this.plunger.pull * 26 - b.r;
      if (b.vy > 0) b.vy = -b.vy * 0.15;
      b.vx = 0;
      if (Math.abs(b.vy) < 40) { b.onPlunger = true; b.vy = 0; }
    }
    // säkerhetsnät om kulan skulle ha smitit ut
    if (b.x < 12 || b.x > 468 || b.y < 8) { b.x = 222; b.y = 420; b.vx = 0; b.vy = 0; }
  }

  onDrain(b) {
    if (this.state !== 'playing') return;
    if (this.ballSave > 0 && !this.tilted) {
      this.pendingLaunch++;
      this.dmd.show('BOLLEN RÄDDAD', 'BAUDIN FIXAR DET', 1.8, { prio: 3 });
      this.baudin('LUGN, JAG FIXAR DET!');
      return;
    }
    if (this.balls.length > 0 || this.pendingLaunch > 0) {
      if (this.balls.length === 1 && this.pendingLaunch === 0) this.multiball = false;
      return;
    }
    // sista bollen förlorad
    sfx.drain();
    const tilted = this.tilted;
    const bonus = tilted ? 0 : this.bonus * this.multiplier;
    this.score += bonus;
    this.dmd.clear();
    if (!tilted) this.dmd.show('BONUS ' + fmt(this.bonus) + ' * ' + this.multiplier, '= ' + fmt(bonus), 2, { prio: 2 });
    else this.dmd.show('TILT', 'INGEN BONUS', 2, { prio: 2 });
    this.state = 'between';
    this.betweenTimer = 2.3;
  }

  afterBall() {
    if (this.extraBalls > 0) {
      this.extraBalls--;
      this.dmd.show('SKJUT IGEN', 'SAMMA SPELARE', 1.8, { prio: 2 });
    } else {
      this.ballNum++;
    }
    if (this.ballNum > BALLS_PER_GAME) { this.gameOver(); return; }
    const keepMandates = this.mandates;
    this.resetBallState();
    this.mandates = keepMandates;
    this.state = 'playing';
    this.dmd.show('BOLL ' + this.ballNum, 'MANDAT ' + this.mandates + '/' + MAJORITY, 2, { prio: 2 });
    this.newBall();
  }

  gameOver() {
    this.state = 'gameover';
    music.stop();
    const isHigh = this.score > this.highScore;
    if (isHigh) { this.highScore = this.score; saveHigh(this.score); }
    this.dmd.clear();
    this.dmd.show('SLUTRÄKNAT', fmt(this.score), 3, { prio: 2 });
    if (isHigh) this.dmd.show('NYTT REKORD!', fmt(this.score), 3, { prio: 2, flash: true });
    this.dmd.show(this.governments > 0 ? 'REGERINGAR: ' + this.governments : 'INGEN REGERING', this.governments > 0 ? 'BRA JOBBAT!' : 'TÅRTAN VAR FÖR TIDIG...', 999, { prio: 0 });
    if (this.onGameOver) this.onGameOver(isHigh);
  }

  tickBetween(dt) {
    if (this.state === 'between') {
      this.betweenTimer -= dt;
      if (this.betweenTimer <= 0) this.afterBall();
    }
  }

  idleDisplay() {
    if (this.state === 'attract') {
      const phase = Math.floor(this.time / 3) % 3;
      if (phase === 0) return { l1: 'TÅRTFLOPPERN', l2: 'REGERINGSBILDNINGEN 2026' };
      if (phase === 1) return { l1: 'REKORD', l2: fmt(this.highScore) };
      return { l1: 'TRYCK START', l2: 'FÖR ATT SPELA' };
    }
    const onPl = this.balls.some((b) => b.onPlunger && b.autoLaunch === undefined);
    return {
      l1: fmt(this.score),
      l2: onPl && Math.floor(this.time * 1.5) % 2 ? 'HÅLL OCH SLÄPP: SKJUT!' : 'BOLL ' + this.ballNum + '   MANDAT ' + this.mandates + '/' + MAJORITY,
    };
  }
}

export function fmt(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }

function loadHigh() { try { return parseInt(localStorage.getItem('tartflippern-high') || '0', 10) || 0; } catch { return 0; } }
function saveHigh(v) { try { localStorage.setItem('tartflippern-high', String(v)); } catch { /* ignorera */ } }
