// Breaks a picture into small pieces that move away from the pointer and then
// heal. Only used on decoration: logos and previews, never on words or controls.
import { clamp, pointer, start, stop } from './fx.js';
import { allows, quality, settings } from './motion-setting.js';

const REACH = 74; // how close the pointer has to be
const PUSH = 2600;
const SPRING = 95;
const FRICTION = 8.5;

export class Particles {
  // `picture` is any image or canvas. `spread` is the room around it for loose pieces.
  constructor(picture, { width, height, size = quality() === 'low' ? 5 : 3, spread = 46 }) {
    Object.assign(this, { width, height, size, spread });
    const sheet = new OffscreenCanvas(width, height);
    const c = sheet.getContext('2d');
    c.drawImage(picture, 0, 0, width, height);
    const colors = new Uint32Array(c.getImageData(0, 0, width, height).data.buffer);
    const kept = [];
    for (let y = 0; y < height; y += size) for (let x = 0; x < width; x += size) {
      if (colors[y * width + x] >>> 24 > 90) kept.push(x, y);
    }
    this.count = kept.length / 2;
    this.homes = Float32Array.from(kept);
    this.at = Float32Array.from(kept);
    this.speed = new Float32Array(kept.length);
    this.colors = colors;
    this.canvas = Object.assign(document.createElement('canvas'), { className: 'fx-pieces', width: width + spread * 2, height: height + spread * 2 });
    this.canvas.setAttribute('aria-hidden', 'true');
    this.context = this.canvas.getContext('2d');
    this.sheet = this.context.createImageData(this.canvas.width, this.canvas.height);
    this.pixels = new Uint32Array(this.sheet.data.buffer);
  }

  // Throw every piece outward, for a full break-up and rebuild.
  burst(strength = 420, from = { x: this.width / 2, y: this.height / 2 }) {
    for (let i = 0; i < this.count * 2; i += 2) {
      const [dx, dy] = [this.homes[i] - from.x, this.homes[i + 1] - from.y];
      const far = Math.hypot(dx, dy) || 1;
      const push = strength * (0.4 + Math.random());
      this.speed[i] += (dx / far) * push + (Math.random() - 0.5) * strength;
      this.speed[i + 1] += (dy / far) * push + (Math.random() - 0.5) * strength;
    }
  }

  // Moves everything one step. Returns true once every piece is home.
  step(elapsed, near) {
    const { at, homes, speed } = this;
    const strength = settings().intensity;
    const slow = Math.exp(-FRICTION * elapsed);
    const reach = REACH * (0.7 + 0.3 * strength);
    let loose = false;
    for (let i = 0; i < this.count * 2; i += 2) {
      let [vx, vy] = [speed[i], speed[i + 1]];
      if (near) {
        const [dx, dy] = [at[i] - near.x, at[i + 1] - near.y];
        const far = Math.hypot(dx, dy);
        if (far < reach) {
          // Pushed straight away, plus along the way the pointer is going.
          const push = (1 - far / reach) ** 1.6 * PUSH * strength * elapsed;
          const wild = 0.55 + ((i * 7919) % 97) / 97;
          vx += ((dx / (far || 1)) * push + near.vx * 0.05 * (1 - far / reach)) * wild;
          vy += ((dy / (far || 1)) * push + near.vy * 0.05 * (1 - far / reach)) * wild;
        }
      }
      vx = (vx + (homes[i] - at[i]) * SPRING * elapsed) * slow;
      vy = (vy + (homes[i + 1] - at[i + 1]) * SPRING * elapsed) * slow;
      at[i] += vx * elapsed;
      at[i + 1] += vy * elapsed;
      speed[i] = vx;
      speed[i + 1] = vy;
      loose ||= Math.abs(vx) + Math.abs(vy) > 3 || Math.abs(homes[i] - at[i]) + Math.abs(homes[i + 1] - at[i + 1]) > 0.6;
    }
    return !loose;
  }

  draw() {
    const { at, homes, pixels, colors, size, width, height, spread, count } = this;
    const wide = this.canvas.width;
    const tall = this.canvas.height;
    pixels.fill(0);
    for (let i = 0; i < count * 2; i += 2) {
      const [left, top] = [Math.round(at[i]) + spread, Math.round(at[i + 1]) + spread];
      const [hx, hy] = [homes[i], homes[i + 1]];
      // Pieces get smaller the farther they are from home.
      const far = Math.abs(at[i] - hx) + Math.abs(at[i + 1] - hy);
      const s = far > 14 ? Math.max(size - 1, 1) : size;
      for (let y = 0; y < s; y++) {
        const [py, sy] = [top + y, hy + y];
        if (py < 0 || py >= tall || sy >= height) continue;
        for (let x = 0; x < s; x++) {
          const [px, sx] = [left + x, hx + x];
          if (px >= 0 && px < wide && sx < width) pixels[py * wide + px] = colors[sy * width + sx];
        }
      }
    }
    this.context.putImageData(this.sheet, 0, 0);
  }
}

// Turns an <img>, <canvas> or <svg> on the page into pieces while the pointer is
// on it, then puts the original back.
async function pictureOf(node) {
  if (!(node instanceof SVGElement)) return node;
  const box = node.getBoundingClientRect();
  const copy = node.cloneNode(true);
  copy.querySelectorAll('use').forEach((use) => {
    const shape = document.querySelector(use.getAttribute('href'));
    const inside = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    inside.innerHTML = shape.innerHTML;
    use.replaceWith(inside);
  });
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', box.width);
  copy.setAttribute('height', box.height);
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(copy.outerHTML.replaceAll('currentColor', getComputedStyle(node).color))}`;
  await image.decode();
  return image;
}

export async function shatter(node, { size, burst = 0 } = {}) {
  if (!allows('particles') || node.dataset.pieces) return;
  node.dataset.pieces = 'yes';
  try {
    const box = node.getBoundingClientRect();
    const [width, height] = [Math.round(box.width), Math.round(box.height)];
    if (width < 4 || height < 4) return;
    const pieces = new Particles(await pictureOf(node), { width, height, size, spread: Math.round(clamp(width * 0.4, 30, 90)) });
    const { canvas, spread } = pieces;
    document.body.append(canvas);
    node.style.opacity = '0';
    if (burst) pieces.burst(burst);
    let entered = burst > 0;
    await new Promise((done) => {
      const frame = (elapsed) => {
        const now = node.getBoundingClientRect(); // it may tilt or scroll
        canvas.style.transform = `translate(${now.left + now.width / 2 - width / 2 - spread}px, ${now.top + now.height / 2 - height / 2 - spread}px)`;
        const near = pointer.mouse ? { x: pointer.x - now.left, y: pointer.y - now.top, vx: pointer.vx, vy: pointer.vy } : null;
        const inside = near && near.x > -REACH && near.y > -REACH && near.x < width + REACH && near.y < height + REACH;
        entered ||= Boolean(inside);
        const settled = pieces.step(elapsed, near);
        pieces.draw();
        if (!allows('particles') || !node.isConnected || (settled && entered && !inside)) {
          done();
          return false;
        }
        return true;
      };
      start(frame);
      window.addEventListener('pagehide', () => stop(frame), { once: true });
    });
    canvas.remove();
  } catch (error) {
    console.warn(error.message); // the picture simply stays whole
  } finally {
    node.style.opacity = '';
    delete node.dataset.pieces;
  }
}

export function startShattering() {
  document.addEventListener('pointerover', (e) => {
    const node = e.target.closest?.('[data-pieces-on]');
    if (!node || e.pointerType !== 'mouse') return;
    const picture = node.matches('img, canvas, svg') ? node : node.querySelector('img, canvas, svg');
    if (picture && !(picture instanceof HTMLImageElement && !picture.complete)) shatter(picture);
  });
}
