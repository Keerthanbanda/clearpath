// Buttons that lean toward the pointer before it arrives, press in when clicked
// and spring back. They never move farther than a few pixels, and always toward
// the pointer, so a click that starts on a button also lands on it.
import { Spring, clamp, pointer, start } from './fx.js';
import { allows, settings } from './motion-setting.js';

const REACH = 62; // pixels around the button
const FARTHEST = 9;
const MAGNETS = '.button, .magnetic';
const HOLD_STILL = '[data-precise], form, fieldset, dialog'; // drawing tools and forms
const known = new WeakMap();
let boxes = [];
let measuredAt = 0;

const partsOf = (node) => {
  if (!known.has(node)) {
    known.set(node, {
      node, x: new Spring(0, { stiffness: 190, damping: 0.42 }), y: new Spring(0, { stiffness: 190, damping: 0.42 }),
      press: new Spring(1, { stiffness: 420, damping: 0.36 }), glow: new Spring(0, { stiffness: 140, damping: 1 }), down: false,
    });
  }
  return known.get(node);
};

// Where each button rests, without its own lean.
function measure(now) {
  if (now - measuredAt < 250) return;
  measuredAt = now;
  boxes = [...document.querySelectorAll(MAGNETS)].filter((node) => !node.closest(HOLD_STILL)).map((node) => {
    const part = partsOf(node);
    const box = node.getBoundingClientRect();
    const [w, h] = [node.offsetWidth, node.offsetHeight];
    return { part, w, h, x: box.left + box.width / 2 - part.x.value, y: box.top + box.height / 2 - part.y.value };
  }).filter(({ w, x, y }) => w > 0 && x > -200 && y > -200 && x < innerWidth + 200 && y < innerHeight + 200);
}

function frame(elapsed, now) {
  measure(now);
  let busy = false;
  boxes.forEach(({ part, w, h, x, y }) => {
    const { node } = part;
    const [dx, dy] = [pointer.x - x, pointer.y - y];
    const outside = Math.hypot(Math.max(Math.abs(dx) - w / 2, 0), Math.max(Math.abs(dy) - h / 2, 0));
    const pull = pointer.mouse && allows('magnetic') && !node.disabled ? clamp(1 - outside / REACH) ** 1.4 : 0;
    const strength = settings().intensity * FARTHEST;
    part.x.goal = clamp(dx / (w / 2 + REACH), -1, 1) * strength * pull;
    part.y.goal = clamp(dy / (h / 2 + REACH), -1, 1) * strength * pull;
    part.glow.goal = pull;
    part.press.goal = part.down && allows('magnetic') ? 0.93 : 1;
    [part.x, part.y, part.press, part.glow].forEach((spring) => spring.step(elapsed));
    if (part.x.resting && part.y.resting && part.press.resting && part.glow.resting && pull === 0) {
      if (node.style.transform) { node.style.transform = ''; node.style.removeProperty('--glow'); }
      return;
    }
    busy = true;
    const turn = part.x.value * 0.16 * clamp(120 / w, 0.3, 1);
    node.style.transform = `translate(${part.x.value.toFixed(2)}px, ${part.y.value.toFixed(2)}px) rotate(${turn.toFixed(3)}deg) scale(${part.press.value.toFixed(4)})`;
    node.style.setProperty('--glow', part.glow.value.toFixed(3));
    node.style.setProperty('--light-x', `${clamp(dx / w + 0.5, -0.3, 1.3) * 100}%`);
    node.style.setProperty('--light-y', `${clamp(dy / h + 0.5, -0.3, 1.3) * 100}%`);
  });
  return busy;
}

export function startMagnets() {
  window.addEventListener('pointermove', () => start(frame), { passive: true });
  window.addEventListener('scroll', () => { measuredAt = 0; }, { passive: true, capture: true });
  window.addEventListener('pointerdown', (e) => {
    const node = e.target.closest?.(MAGNETS);
    if (node && !node.closest(HOLD_STILL)) partsOf(node).down = true;
    start(frame);
  });
  ['pointerup', 'pointercancel'].forEach((type) => window.addEventListener(type, () => {
    boxes.forEach(({ part }) => { part.down = false; });
    start(frame);
  }));
}
