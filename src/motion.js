// The motion every page shares: the droplet that follows the pointer, buttons
// that lean toward it, previews that tilt, and things that arrive on scroll.
import { hasFinePointer, isStill } from './motion-setting.js';
import { heal } from './particles.js';
import { TAP, play } from './sound.js';

const LEAN_PIXELS = 7;
const TILT_DEGREES = 5;
const FOLLOW = 0.2; // how quickly the droplet catches up each frame
const PRECISE = 'input, textarea, select, canvas, #drawing, [data-precise]'; // the droplet hides here
const INTERACTIVE = 'a, button, label, summary';

function startDroplet() {
  const drop = Object.assign(document.createElement('div'), { className: 'droplet' });
  drop.setAttribute('aria-hidden', 'true');
  document.body.append(drop);
  const target = { x: 0, y: 0 };
  const at = { x: 0, y: 0 };
  let moving = false;
  const frame = () => {
    const [dx, dy] = [target.x - at.x, target.y - at.y];
    at.x += dx * FOLLOW;
    at.y += dy * FOLLOW;
    // Stretch along the way it's going, like a drop of water.
    const speed = Math.min(Math.hypot(dx, dy) / 160, 0.45);
    drop.style.transform = `translate(${at.x}px, ${at.y}px) rotate(${Math.atan2(dy, dx)}rad) scale(${1 + speed}, ${1 - speed * 0.6})`;
    moving = Math.hypot(dx, dy) > 0.3;
    if (moving) requestAnimationFrame(frame);
  };
  window.addEventListener('pointermove', (e) => {
    const hidden = isStill() || e.pointerType !== 'mouse' || Boolean(e.target.closest?.(PRECISE));
    drop.classList.toggle('shown', !hidden);
    drop.classList.toggle('over', Boolean(e.target.closest?.(INTERACTIVE)));
    Object.assign(target, { x: e.clientX, y: e.clientY });
    if (!moving) {
      moving = true;
      requestAnimationFrame(frame);
    }
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => drop.classList.remove('shown'));
  window.addEventListener('pointerdown', () => drop.classList.add('pressed'));
  window.addEventListener('pointerup', () => drop.classList.remove('pressed'));
}

// Only the words move. The button itself stays put, so it's always easy to click.
function lean(e) {
  const button = e.target.closest?.('.button');
  if (!button || isStill()) return;
  const face = button.querySelector('span');
  if (!face) return;
  const box = button.getBoundingClientRect();
  const x = ((e.clientX - box.left) / box.width - 0.5) * 2 * LEAN_PIXELS;
  const y = ((e.clientY - box.top) / box.height - 0.5) * LEAN_PIXELS;
  face.style.transform = `translate(${x}px, ${y}px)`;
  button.addEventListener('pointerleave', () => { face.style.transform = ''; }, { once: true });
}

function tilt(e) {
  const item = e.target.closest?.('[data-tilt]');
  if (!item) return;
  const box = item.getBoundingClientRect();
  const [x, y] = [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height];
  item.style.setProperty('--light-x', `${x * 100}%`);
  item.style.setProperty('--light-y', `${y * 100}%`);
  if (isStill()) return;
  item.style.transform = `perspective(900px) rotateX(${(0.5 - y) * TILT_DEGREES}deg) rotateY(${(x - 0.5) * TILT_DEGREES}deg)`;
  item.addEventListener('pointerleave', () => { item.style.transform = ''; }, { once: true });
}

// Anything marked data-arrive slides in the first time it's seen.
export function watchArrivals(area = document) {
  const seen = new IntersectionObserver((entries) => entries.filter((e) => e.isIntersecting).forEach((e) => {
    e.target.classList.add('arrived');
    seen.unobserve(e.target);
  }), { threshold: 0.15 });
  area.querySelectorAll('[data-arrive]:not(.arrived)').forEach((item) => seen.observe(item));
}

// Count up to a real number. Screen readers and still mode get the answer right away.
export function countTo(node, value, format = Math.round, seconds = 0.8) {
  if (isStill()) {
    node.textContent = format(value);
    return;
  }
  const start = performance.now();
  const frame = (now) => {
    const t = Math.min((now - start) / 1000 / seconds, 1);
    node.textContent = format(value * (1 - (1 - t) ** 3));
    if (t < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

if (hasFinePointer()) {
  startDroplet();
  window.addEventListener('pointermove', (e) => { lean(e); tilt(e); }, { passive: true });
}
document.querySelector('.home-link')?.addEventListener('pointerenter', (e) => heal(e.currentTarget.querySelector('.logo')));
document.addEventListener('change', (e) => { if (e.target.matches('input, select')) play(TAP); });
document.documentElement.classList.add('can-arrive');
watchArrivals();
