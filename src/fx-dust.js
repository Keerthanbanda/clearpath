// A little gold dust over the Reveal while the walls rise, and a few leaves when the
// trees arrive. Where each speck is depends only on how far the school has been built,
// so scrolling back up plays it in reverse.
import { portion } from './math.js';

const SPECKS = 64;
const LASTS = 0.13; // of the whole Reveal
const RISE = 1.7; // how far a speck floats up, in model units
const TALL = 7; // where the highest walls end
const WALLS = { from: 0.3, to: 0.6, colors: ['#c39a51', '#d8b775'] };
const LEAVES = { from: 0.66, to: 0.86, colors: ['#93a552', '#6d8a3f'] };
const random = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };

// Every speck that is in the air at this moment, in the model's own space.
export function dustAt(built) {
  return Array.from({ length: SPECKS }, (_, i) => {
    const [r1, r2, r3, r4] = [1, 2, 3, 4].map((n) => random(i * 7 + n));
    const kind = i % 3 === 0 ? LEAVES : WALLS;
    const born = kind.from + r1 * (kind.to - kind.from);
    const age = (built - born) / LASTS;
    if (age <= 0 || age >= 1) return null;
    const height = kind === WALLS ? portion(born, WALLS.from, WALLS.to) * TALL * (0.4 + 0.6 * r4) : 1 + r4 * 2.5;
    return {
      at: [-10 + r2 * 20 + Math.sin(age * 4 + i) * 0.4, height + age * RISE, -4 + r3 * 9],
      size: 1.3 + r4 * 2, alpha: Math.sin(age * Math.PI) * 0.8, color: kind.colors[i % 2], leaf: kind === LEAVES, turn: i + age * 5,
    };
  }).filter(Boolean);
}

export function drawDust(canvas, built, toScreen, strength = 1) {
  const specks = dustAt(built).slice(0, Math.round(SPECKS * strength));
  const [width, height, ratio] = [canvas.clientWidth, canvas.clientHeight, Math.min(devicePixelRatio, 2)];
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) Object.assign(canvas, { width: Math.round(width * ratio), height: Math.round(height * ratio) });
  const c = canvas.getContext('2d');
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, width, height);
  specks.forEach(({ at, size, alpha, color, leaf, turn }) => {
    const { x, y } = toScreen(at);
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x * width, y * height, leaf ? size * 1.7 : size, leaf ? size * 0.8 : size, turn, 0, Math.PI * 2);
    c.fill();
  });
}
