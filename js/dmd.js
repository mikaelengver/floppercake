// Punktmatrisdisplay (DMD) 128x32 med egen 5x7-font, i stil med 90-talets flipperbord.

const G = {
  'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  'C': ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  'D': ['###..', '#..#.', '#...#', '#...#', '#...#', '#..#.', '###..'],
  'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  'F': ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  'G': ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
  'H': ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'I': ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  'J': ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  'K': ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  'L': ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  'M': ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  'N': ['#...#', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
  'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'P': ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  'Q': ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  'U': ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'V': ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  'W': ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  'X': ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  'Y': ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  'Z': ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  'Å': ['..#..', '.#.#.', '..#..', '.###.', '#...#', '#####', '#...#'],
  'Ä': ['.#.#.', '.....', '.###.', '#...#', '#####', '#...#', '#...#'],
  'Ö': ['.#.#.', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.....', '..#..'],
  ',': ['.....', '.....', '.....', '.....', '.....', '..#..', '.#...'],
  ':': ['.....', '..#..', '.....', '.....', '.....', '..#..', '.....'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '%': ['##..#', '##..#', '...#.', '..#..', '.#...', '#..##', '#..##'],
  "'": ['..#..', '..#..', '.....', '.....', '.....', '.....', '.....'],
  '*': ['.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '.....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
};
const MAP = { 'É': 'E', 'Ü': 'U', '×': '*' };

export const COLS = 128, ROWS = 32;

function glyph(ch) {
  ch = ch.toUpperCase();
  ch = MAP[ch] || ch;
  return G[ch] || G['?'];
}

export function textWidth(str, scale = 1) { return str.length * 6 * scale - scale; }

function drawText(buf, str, x, y, scale = 1, val = 1) {
  for (let i = 0; i < str.length; i++) {
    const g = glyph(str[i]);
    const gx = x + i * 6 * scale;
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
      if (g[r][c] !== '#') continue;
      for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) {
        const px = gx + c * scale + sx, py = y + r * scale + sy;
        if (px >= 0 && px < COLS && py >= 0 && py < ROWS) buf[py * COLS + px] = val;
      }
    }
  }
}

export class Dmd {
  constructor() {
    this.buf = new Uint8Array(COLS * ROWS);
    this.queue = [];
    this.cur = null;
    this.t = 0;
    this.idle = () => ({ l1: '', l2: '' });
    this.canvas = document.createElement('canvas');
    this.dot = 4;
    this.canvas.width = COLS * this.dot; this.canvas.height = ROWS * this.dot;
    this.ctx = this.canvas.getContext('2d');
    this.lastKey = '';
  }
  // Visa ett meddelande. prio: högre prio avbryter direkt.
  show(l1, l2 = '', dur = 2.2, opts = {}) {
    const m = { l1, l2, dur, flash: !!opts.flash, prio: opts.prio ?? 1, age: 0, anim: opts.anim || null };
    if (!this.cur || m.prio > this.cur.prio) { if (this.cur && this.cur.prio >= 1) this.queue.unshift(this.cur); this.cur = m; }
    else this.queue.push(m);
    if (this.queue.length > 4) this.queue.splice(0, this.queue.length - 4);
  }
  clear() { this.queue = []; this.cur = null; }
  update(dt) {
    this.t += dt;
    if (this.cur) {
      this.cur.age += dt;
      if (this.cur.age >= this.cur.dur) this.cur = this.queue.shift() || null;
    }
  }
  layoutLine(buf, str, y, preferBig, age) {
    if (!str) return;
    const big = preferBig && textWidth(str, 2) <= COLS;
    const s = big ? 2 : 1;
    const w = textWidth(str, s);
    let x;
    if (w <= COLS) x = Math.floor((COLS - w) / 2);
    else {
      const span = w + COLS;
      x = Math.floor(COLS - ((age * 50) % span));
    }
    drawText(buf, str, x, y, s);
  }
  render() {
    const buf = this.buf; buf.fill(0);
    const m = this.cur || { ...this.idle(), age: this.t, flash: false };
    const visible = !m.flash || Math.floor(m.age * 6) % 2 === 0;
    if (visible) {
      if (m.anim) m.anim(buf, m.age, COLS, ROWS, drawText);
      if (m.l1 && m.l2) {
        const big = textWidth(m.l1, 2) <= COLS;
        this.layoutLine(buf, m.l1, big ? 2 : 5, true, m.age);
        this.layoutLine(buf, m.l2, big ? 22 : 19, false, m.age);
      } else if (m.l1) {
        const big = textWidth(m.l1, 2) <= COLS;
        this.layoutLine(buf, m.l1, big ? 9 : 12, true, m.age);
      }
    }
    // rita bara om innehållet ändrats
    let key = '';
    for (let i = 0; i < buf.length; i += 1) if (buf[i]) key += i + ',';
    if (key === this.lastKey) return this.canvas;
    this.lastKey = key;
    const ctx = this.ctx, d = this.dot;
    ctx.fillStyle = '#120804'; ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.fillStyle = '#3a1a08';
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!buf[y * COLS + x]) ctx.fillRect(x * d + 0.5, y * d + 0.5, d - 1, d - 1);
    ctx.fillStyle = '#ff9a1f';
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (buf[y * COLS + x]) ctx.fillRect(x * d + 0.5, y * d + 0.5, d - 1, d - 1);
    return this.canvas;
  }
}
