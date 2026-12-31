// Glass panels that ripple like water when touched, cards that tilt with depth,
// and a ring that spreads from every click.
import { Spring, clamp, pointer, start } from './fx.js';
import { allows, quality, settings } from './motion-setting.js';

const CELL = 5; // pixels per bit of water
const TILT = 7; // degrees
const EXACT = '[data-precise]'; // drawing tools hold still

// Water in a grid: each cell is pulled toward the height of its neighbors.
class Water {
  constructor(panel) {
    this.panel = panel;
    this.canvas = Object.assign(document.createElement('canvas'), { className: 'water' });
    this.canvas.setAttribute('aria-hidden', 'true');
    panel.prepend(this.canvas);
    this.frame = this.frame.bind(this);
    this.fit();
  }

  fit() {
    this.w = Math.max(Math.ceil(this.panel.offsetWidth / CELL), 4);
    this.h = Math.max(Math.ceil(this.panel.offsetHeight / CELL), 4);
    Object.assign(this.canvas, { width: this.w, height: this.h });
    this.now = new Float32Array(this.w * this.h);
    this.old = new Float32Array(this.w * this.h);
    this.context = this.canvas.getContext('2d');
    this.sheet = this.context.createImageData(this.w, this.h);
  }

  touch(x, y, force) {
    if (Math.abs(this.w - this.panel.offsetWidth / CELL) > 1 || Math.abs(this.h - this.panel.offsetHeight / CELL) > 1) this.fit();
    const [cx, cy] = [Math.round(x / CELL), Math.round(y / CELL)];
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const [px, py] = [cx + i, cy + j];
      if (px > 0 && py > 0 && px < this.w - 1 && py < this.h - 1) this.now[py * this.w + px] -= force * Math.exp(-(i * i + j * j) / 3);
    }
    start(this.frame);
  }

  frame() {
    const { w, h, sheet } = this;
    let most = 0;
    for (let round = 0; round < 2; round++) {
      const next = this.old;
      const { now } = this;
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        next[i] = ((now[i - 1] + now[i + 1] + now[i - w] + now[i + w]) / 2 - next[i]) * 0.968;
        if (Math.abs(next[i]) > most) most = Math.abs(next[i]);
      }
      this.old = now;
      this.now = next;
    }
    // Light catches the slopes that face it, and the others fall into shade.
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const slope = (this.now[i - 1] - this.now[i + 1]) + (this.now[i - w] - this.now[i + w]);
      const bright = slope > 0;
      sheet.data.set(bright ? [255, 252, 240, Math.min(slope * 260, 210)] : [18, 47, 33, Math.min(-slope * 110, 90)], i * 4);
    }
    this.context.putImageData(sheet, 0, 0);
    if (most > 0.004) return true;
    this.context.clearRect(0, 0, w, h);
    this.now.fill(0);
    this.old.fill(0);
    return false;
  }
}

const waters = new WeakMap();
function ripplePanel(e, force) {
  const panel = e.target.closest?.('[data-liquid]');
  if (!panel || !allows('ripples') || quality() === 'low') return;
  if (!waters.has(panel)) waters.set(panel, new Water(panel));
  const box = panel.getBoundingClientRect();
  waters.get(panel).touch(e.clientX - box.left, e.clientY - box.top, force * settings().intensity);
}

const cards = new Map();
function tiltFrame(elapsed) {
  cards.forEach((card, node) => {
    const box = card.box;
    const over = pointer.mouse && allows('tilt') && (pointer.pretend ? node.contains(pointer.target) : node.matches(':hover'));
    const x = over ? clamp((pointer.x - box.left) / box.width, 0, 1) - 0.5 : 0;
    const y = over ? clamp((pointer.y - box.top) / box.height, 0, 1) - 0.5 : 0;
    card.x.goal = x;
    card.y.goal = y;
    card.lift.goal = over ? 1 : 0;
    const [sx, sy, lift] = [card.x.step(elapsed), card.y.step(elapsed), card.lift.step(elapsed)];
    const most = TILT * settings().intensity * clamp(420 / box.width, 0.35, 1);
    node.style.transform = `perspective(1000px) rotateX(${-sy * most * 2}deg) rotateY(${sx * most * 2}deg) translateZ(${lift * 14}px)`;
    node.style.setProperty('--light-x', `${(sx + 0.5) * 100}%`);
    node.style.setProperty('--light-y', `${(sy + 0.5) * 100}%`);
    node.style.setProperty('--lift', lift.toFixed(3));
    // Layers inside slide by different amounts, so the card looks deep.
    card.layers.forEach((layer) => { layer.style.transform = `translate(${-sx * layer.dataset.depth}px, ${-sy * layer.dataset.depth}px)`; });
    if (!over && card.x.resting && card.y.resting && card.lift.resting) {
      node.style.transform = '';
      card.layers.forEach((layer) => { layer.style.transform = ''; });
      cards.delete(node);
    }
  });
  return cards.size > 0;
}

function tiltCard(e) {
  const node = e.target.closest?.('[data-tilt]');
  if (!node || cards.has(node) || !allows('tilt')) return;
  const spring = () => new Spring(0, { stiffness: 150, damping: 0.5 });
  cards.set(node, { box: node.getBoundingClientRect(), x: spring(), y: spring(), lift: spring(), layers: [...node.querySelectorAll('[data-depth]')] });
  start(tiltFrame);
}

function ring(e) {
  const control = e.target.closest?.('button, .button, a.tile');
  if (!control || !allows('ripples') || control.disabled || control.closest(EXACT)) return;
  const box = control.getBoundingClientRect();
  const mark = document.createElement('i');
  mark.className = 'ring';
  mark.setAttribute('aria-hidden', 'true');
  // A key press has no position, so it spreads from the middle.
  const [x, y] = e.detail === 0 ? [box.width / 2, box.height / 2] : [e.clientX - box.left, e.clientY - box.top];
  const size = Math.hypot(box.width, box.height) * 2;
  mark.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px`;
  const holder = document.createElement('i');
  holder.className = 'ring-holder';
  holder.append(mark);
  control.append(holder);
  mark.addEventListener('animationend', () => holder.remove());
}

export function startSurfaces() {
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    tiltCard(e);
    if (pointer.speed > 60) ripplePanel(e, 0.16);
  }, { passive: true });
  window.addEventListener('pointerdown', (e) => ripplePanel(e, 1.3));
  document.addEventListener('click', ring);
}
