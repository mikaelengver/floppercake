// Enkel 2D-fysik för flipperbordet: kula mot segment (kapslar), cirklar och flippers.

export const GRAVITY = 1500; // enheter/s² längs bordets lutning
export const BALL_R = 10;
const MAX_V = 3200;

let ballIds = 0;
export function makeBall(x, y) {
  return {
    id: ++ballIds, x, y, vx: 0, vy: 0, r: BALL_R,
    captured: 0, ignoreHole: 0, inside: new Set(), stillTime: 0, onPlunger: false,
    launchedAt: -1, trail: [],
  };
}

export function seg(ax, ay, bx, by, o = {}) {
  const dx = bx - ax, dy = by - ay;
  let oneWay = null;
  if (o.oneWay) {
    // gör envägsnormalen exakt vinkelrät mot segmentet, åt samma håll som tipset
    const len = Math.hypot(dx, dy);
    let nx = -dy / len, ny = dx / len;
    if (nx * o.oneWay[0] + ny * o.oneWay[1] < 0) { nx = -nx; ny = -ny; }
    oneWay = [nx, ny];
  }
  return {
    type: 'seg', ax, ay, bx, by, dx, dy, len2: dx * dx + dy * dy,
    r: o.r || 0, e: o.e ?? 0.4, kick: o.kick || 0, minKick: o.minKick ?? 40,
    oneWay, onHit: o.onHit || null, active: true,
    tag: o.tag || null, draw: o.draw ?? true,
  };
}

export function circ(x, y, r, o = {}) {
  return { type: 'circle', x, y, r, e: o.e ?? 0.5, kick: o.kick || 0, onHit: o.onHit || null, active: true, tag: o.tag || null };
}

export function polyline(pts, o = {}) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) out.push(seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], o));
  return out;
}

export function arcPts(cx, cy, r, a0, a1, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * (i / n);
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

export class Flipper {
  constructor(px, py, len, restA, upA) {
    this.px = px; this.py = py; this.len = len;
    this.restA = restA; this.upA = upA; this.a = restA; this.w = 0;
    this.r0 = 11; this.r1 = 6; this.pressed = false; this.e = 0.3;
  }
  update(dt) {
    const target = this.pressed ? this.upA : this.restA;
    const speed = this.pressed ? 32 : 20;
    const diff = target - this.a;
    const step = speed * dt;
    if (Math.abs(diff) <= step) { this.w = diff / dt; this.a = target; }
    else { this.w = Math.sign(diff) * speed; this.a += this.w * dt; }
  }
  get tipX() { return this.px + Math.cos(this.a) * this.len; }
  get tipY() { return this.py + Math.sin(this.a) * this.len; }
}

function clamp01(t) { return t < 0 ? 0 : t > 1 ? 1 : t; }

export function collideSeg(b, s) {
  if (!s.active) return false;
  const t = clamp01(((b.x - s.ax) * s.dx + (b.y - s.ay) * s.dy) / s.len2);
  const cx = s.ax + s.dx * t, cy = s.ay + s.dy * t;
  let dx = b.x - cx, dy = b.y - cy;
  const min = b.r + s.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min) return false;
  if (s.oneWay && (b.x - s.ax) * s.oneWay[0] + (b.y - s.ay) * s.oneWay[1] < 0) return false;
  let d = Math.sqrt(d2);
  let nx, ny;
  if (d < 1e-6) { nx = s.oneWay ? s.oneWay[0] : 0; ny = s.oneWay ? s.oneWay[1] : -1; d = 0; }
  else { nx = dx / d; ny = dy / d; }
  b.x = cx + nx * min; b.y = cy + ny * min;
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    b.vx -= (1 + s.e) * vn * nx; b.vy -= (1 + s.e) * vn * ny;
    let kicked = false;
    if (s.kick && -vn > s.minKick) { b.vx += nx * s.kick; b.vy += ny * s.kick; kicked = true; }
    if (s.onHit) s.onHit(b, -vn, kicked, s);
  }
  return true;
}

export function collideCircle(b, c) {
  if (!c.active) return false;
  const dx = b.x - c.x, dy = b.y - c.y;
  const min = b.r + c.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min) return false;
  const d = Math.sqrt(d2) || 1e-6;
  const nx = dx / d, ny = dy / d;
  b.x = c.x + nx * min; b.y = c.y + ny * min;
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    b.vx -= (1 + c.e) * vn * nx; b.vy -= (1 + c.e) * vn * ny;
    let kicked = false;
    if (c.kick) { b.vx += nx * c.kick; b.vy += ny * c.kick; kicked = true; }
    if (c.onHit) c.onHit(b, -vn, kicked, c);
  }
  return true;
}

export function collideFlipper(b, f) {
  const ex = Math.cos(f.a) * f.len, ey = Math.sin(f.a) * f.len;
  const t = clamp01(((b.x - f.px) * ex + (b.y - f.py) * ey) / (f.len * f.len));
  const cx = f.px + ex * t, cy = f.py + ey * t;
  const rr = f.r0 + (f.r1 - f.r0) * t;
  const dx = b.x - cx, dy = b.y - cy;
  const min = b.r + rr;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min) return false;
  const d = Math.sqrt(d2) || 1e-6;
  const nx = dx / d, ny = dy / d;
  b.x = cx + nx * min; b.y = cy + ny * min;
  const qx = cx + nx * rr - f.px, qy = cy + ny * rr - f.py;
  const fvx = -f.w * qy, fvy = f.w * qx;
  let rvx = b.vx - fvx, rvy = b.vy - fvy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    rvx -= (1 + f.e) * vn * nx; rvy -= (1 + f.e) * vn * ny;
    // lite friktion längs flippern
    const tx = -ny, ty = nx;
    const vt = rvx * tx + rvy * ty;
    rvx -= vt * 0.02 * tx; rvy -= vt * 0.02 * ty;
    b.vx = rvx + fvx; b.vy = rvy + fvy;
  }
  return true;
}

export function collideBalls(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const min = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min || d2 === 0) return;
  const d = Math.sqrt(d2);
  const nx = dx / d, ny = dy / d;
  const overlap = (min - d) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const j = -rel * 0.95;
    a.vx -= nx * j; a.vy -= ny * j;
    b.vx += nx * j; b.vy += ny * j;
  }
}

export function integrate(b, dt) {
  b.vy += GRAVITY * dt;
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > MAX_V) { b.vx *= MAX_V / sp; b.vy *= MAX_V / sp; }
  // rullmotstånd
  const damp = 1 - 0.08 * dt;
  b.vx *= damp; b.vy *= damp;
  b.x += b.vx * dt; b.y += b.vy * dt;
}
