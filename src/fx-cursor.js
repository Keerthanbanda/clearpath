// The liquid glass drop that travels with the pointer, and the light it leaves
// behind. The normal pointer always stays visible, so nothing gets harder to use.
import { Spring, clamp, pointer, start } from './fx.js';
import { allows, roomForCursor, settings } from './motion-setting.js';

const SIZE = 24;
const PRECISE = 'input:not([type=checkbox],[type=radio]), textarea, select, #drawing, [data-precise]';
const CONTROL = 'a, button, label, summary, [role=button]';
const MOST_SPARKS = 90;
const SPARK_COLORS = ['#c39a51', '#a5b69b', '#e9d9b8', '#123728'];
const SVG = 'http://www.w3.org/2000/svg';

// A picture that tells the browser how far to bend each point: nothing in the
// middle, and more and more toward the edge, like the rim of a lens.
function addLens() {
  const canvas = Object.assign(document.createElement('canvas'), { width: SIZE * 2, height: SIZE * 2 });
  const c = canvas.getContext('2d');
  const pixels = c.createImageData(SIZE * 2, SIZE * 2);
  for (let y = 0; y < SIZE * 2; y++) for (let x = 0; x < SIZE * 2; x++) {
    const [dx, dy] = [x / SIZE - 1, y / SIZE - 1];
    const far = Math.hypot(dx, dy);
    const bend = far < 1 ? far ** 3 : 0;
    pixels.data.set([128 - (dx / (far || 1)) * bend * 127, 128 - (dy / (far || 1)) * bend * 127, 128, 255], (y * SIZE * 2 + x) * 4);
  }
  c.putImageData(pixels, 0, 0);
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'visually-hidden');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<filter id="lens" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feImage href="${canvas.toDataURL()}" x="0" y="0" width="${SIZE}" height="${SIZE}" preserveAspectRatio="none" result="map"/>
    <feDisplacementMap in="SourceGraphic" in2="map" scale="11" xChannelSelector="R" yChannelSelector="G"/></filter>`;
  document.body.append(svg);
}

export function startCursor() {
  addLens();
  const drop = document.createElement('div');
  drop.className = 'glass-drop';
  drop.setAttribute('aria-hidden', 'true');
  drop.innerHTML = '<i></i>';
  document.body.append(drop);
  const at = { x: new Spring(0, { stiffness: 170, damping: 0.62 }), y: new Spring(0, { stiffness: 170, damping: 0.62 }) };
  const size = new Spring(0, { stiffness: 260, damping: 0.55 });
  let shown = false;

  const frame = (elapsed) => {
    const { target } = pointer;
    const usable = pointer.mouse && allows('cursor') && roomForCursor() && !target?.closest?.(PRECISE);
    if (usable && !shown) { at.x.value = pointer.x; at.y.value = pointer.y; }
    shown = usable;
    const control = target?.closest?.(CONTROL);
    at.x.goal = pointer.x;
    at.y.goal = pointer.y;
    // Near a control, the drop leans toward its middle and spreads out over it.
    if (control && usable) {
      const box = control.getBoundingClientRect();
      if (box.width < 420) {
        at.x.goal += (box.left + box.width / 2 - pointer.x) * 0.12;
        at.y.goal += (box.top + box.height / 2 - pointer.y) * 0.16;
      }
    }
    size.goal = !usable ? 0 : pointer.down ? 0.7 : control ? 1.45 : 1;
    const [x, y, s] = [at.x.step(elapsed), at.y.step(elapsed), Math.max(size.step(elapsed), 0)];
    const speed = Math.hypot(at.x.speed, at.y.speed);
    const pull = clamp(speed / 1900, 0, 0.75) * settings().intensity;
    const turn = Math.atan2(at.y.speed, at.x.speed);
    drop.style.transform = `translate(${x}px, ${y}px) rotate(${turn}rad) scale(${s * (1 + pull)}, ${s * (1 - pull * 0.55)})`;
    drop.style.setProperty('--turn', `${-turn}rad`);
    drop.classList.toggle('over', Boolean(control));
    return !(at.x.resting && at.y.resting && size.resting);
  };
  window.addEventListener('pointermove', () => start(frame), { passive: true });
  window.addEventListener('pointerdown', () => start(frame));
  window.addEventListener('pointerup', () => start(frame));
  document.documentElement.addEventListener('pointerleave', () => { pointer.mouse = false; start(frame); });
}

export function startTrail() {
  const canvas = Object.assign(document.createElement('canvas'), { className: 'fx-layer' });
  canvas.setAttribute('aria-hidden', 'true');
  const c = canvas.getContext('2d');
  let sparks = [];
  let owed = 0;
  const frame = (elapsed) => {
    if (!canvas.isConnected) document.body.append(canvas);
    const ratio = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.round(innerWidth * ratio) || canvas.height !== Math.round(innerHeight * ratio)) {
      canvas.width = Math.round(innerWidth * ratio);
      canvas.height = Math.round(innerHeight * ratio);
    }
    const usable = pointer.mouse && allows('trail') && roomForCursor() && !pointer.target?.closest?.(PRECISE);
    // Faster movement breaks off more light. Standing still makes none.
    owed += usable && pointer.speed > 90 ? clamp(pointer.speed / 26, 0, 70) * settings().intensity * elapsed : 0;
    const fresh = Math.min(Math.floor(owed), MOST_SPARKS - sparks.length);
    owed -= Math.floor(owed);
    const made = Array.from({ length: Math.max(fresh, 0) }, () => ({
      x: pointer.x - pointer.vx * elapsed * Math.random(), y: pointer.y - pointer.vy * elapsed * Math.random(),
      vx: pointer.vx * 0.12 + (Math.random() - 0.5) * 70, vy: pointer.vy * 0.12 + (Math.random() - 0.5) * 70,
      age: 0, life: 0.45 + Math.random() * 0.55, size: 1.2 + Math.random() * 2.8, turn: Math.random() * 6.3,
      color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
    }));
    const slow = Math.exp(-elapsed * 3.2);
    sparks = [...sparks, ...made].map((s) => ({
      ...s, age: s.age + elapsed, x: s.x + s.vx * elapsed, y: s.y + s.vy * elapsed, vx: s.vx * slow, vy: s.vy * slow + 26 * elapsed, turn: s.turn + elapsed * 4,
    })).filter((s) => s.age < s.life);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, innerWidth, innerHeight);
    sparks.forEach((s) => {
      const left = 1 - s.age / s.life;
      c.save();
      c.translate(s.x, s.y);
      c.rotate(s.turn);
      c.globalAlpha = left * 0.85;
      c.fillStyle = s.color;
      const r = s.size * (0.4 + left * 0.6);
      c.beginPath(); // a small shard of glass
      c.moveTo(-r, -r * 0.5); c.lineTo(r, -r * 0.8); c.lineTo(r * 0.5, r); c.closePath();
      c.fill();
      c.restore();
    });
    if (sparks.length > 0 || pointer.speed > 20) return true;
    canvas.remove();
    return false;
  };
  window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && allows('trail')) start(frame); }, { passive: true });
}
