// The motion engine. Every effect shares one clock and one pointer, and the
// clock stops completely when nothing on the page is moving.
const LONGEST_FRAME = 0.05; // seconds; stops a jump after the tab was hidden
const SETTLED = 0.004;
const tasks = new Set();
let running = false;
let last = 0;

function tick(now) {
  const elapsed = Math.min((now - last) / 1000, LONGEST_FRAME);
  last = now;
  updatePointer(elapsed);
  // A task that returns false is finished until something starts it again.
  [...tasks].forEach((task) => { if (task(elapsed, now) === false) tasks.delete(task); });
  running = tasks.size > 0 && !document.hidden;
  if (running) requestAnimationFrame(tick);
}

export function start(task) {
  tasks.add(task);
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(tick);
}

export const stop = (task) => tasks.delete(task);
export const activeTasks = () => tasks.size;
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && tasks.size > 0) start([...tasks][0]);
});

export const pointer = { x: -999, y: -999, vx: 0, vy: 0, speed: 0, down: false, mouse: false, target: null };
let seen = { x: 0, y: 0 };
window.addEventListener('pointermove', (e) => {
  Object.assign(pointer, { x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse', target: e.target });
}, { passive: true });
window.addEventListener('pointerdown', () => { pointer.down = true; });
['pointerup', 'pointercancel'].forEach((type) => window.addEventListener(type, () => { pointer.down = false; }));

function updatePointer(elapsed) {
  if (elapsed <= 0) return;
  const keep = Math.exp(-elapsed * 14);
  pointer.vx = pointer.vx * keep + ((pointer.x - seen.x) / elapsed) * (1 - keep);
  pointer.vy = pointer.vy * keep + ((pointer.y - seen.y) / elapsed) * (1 - keep);
  pointer.speed = Math.hypot(pointer.vx, pointer.vy);
  seen = { x: pointer.x, y: pointer.y };
}

// A number that moves like it's on a spring. `damping` below 1 makes it bounce.
export class Spring {
  constructor(value = 0, { stiffness = 220, damping = 0.7 } = {}) {
    Object.assign(this, { value, goal: value, speed: 0, stiffness, friction: 2 * damping * Math.sqrt(stiffness) });
  }

  step(elapsed) {
    const steps = Math.max(1, Math.ceil(elapsed / 0.012));
    for (let i = 0; i < steps; i++) {
      this.speed += ((this.goal - this.value) * this.stiffness - this.speed * this.friction) * (elapsed / steps);
      this.value += this.speed * (elapsed / steps);
    }
    return this.value;
  }

  get resting() {
    return Math.abs(this.goal - this.value) < SETTLED && Math.abs(this.speed) < SETTLED * 10;
  }
}

export const clamp = (value, low = 0, high = 1) => Math.min(Math.max(value, low), high);
export const mix = (a, b, share) => a + (b - a) * share;
export const ease = (t) => 1 - (1 - clamp(t)) ** 3;
export const smooth = (t) => { const c = clamp(t); return c * c * (3 - 2 * c); };

// Run something over a fixed time. Resolves when it's done.
export function over(seconds, step) {
  return new Promise((done) => {
    let spent = 0;
    start((elapsed) => {
      spent += elapsed;
      step(Math.min(spent / seconds, 1));
      if (spent < seconds) return true;
      done();
      return false;
    });
  });
}
