// Paints a small sample of each material, with the same idea as the model's own patterns.
import { materialById } from './model-materials.js';

const SIZE = 132; // canvas pixels
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const soft = (t) => t * t * (3 - 2 * t);
function noise(x, y) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [soft(x - i), soft(y - j)];
  const row = (k) => hash(i, k) * (1 - u) + hash(i + 1, k) * u;
  return row(j) * (1 - v) + row(j + 1) * v;
}
// How far a point is from the middle of its tile: 1 is the edge.
const toEdge = (value) => Math.abs(value - Math.floor(value) - 0.5) * 2;

// How much lighter or darker the material is at a point, both from 0 to 1.
const PATTERNS = {
  limestone(x, y) {
    const row = Math.floor(y * 3);
    const joint = Math.max(toEdge(x * 1.6 + (row % 2) * 0.5) > 0.975 ? 1 : 0, toEdge(y * 3) > 0.955 ? 1 : 0);
    return (0.94 + 0.09 * noise(x * 7, y * 7) - (noise(x * 34, y * 34) > 0.87 ? 0.08 : 0)) * (1 - joint * 0.16);
  },
  timber(x, y) {
    const board = Math.floor(x * 4);
    return (0.76 + 0.36 * noise(x * 52, y * 2.4 + board * 9)) * (0.92 + 0.16 * hash(board, 4)) * (toEdge(x * 4) > 0.95 ? 0.55 : 1);
  },
  concrete(x, y) {
    const mark = Math.hypot(Math.abs(x - 0.5) - 0.3, Math.abs(y - 0.5) - 0.3) < 0.035;
    return (0.94 + 0.11 * noise(x * 5, y * 5) + 0.03 * noise(x * 60, y * 60)) * (mark ? 0.74 : 1);
  },
  glass(x, y) {
    const streak = soft(Math.min(Math.max((noise((x + y * 0.8) * 3.2, 1) - 0.35) * 3, 0), 1));
    return 0.9 + 0.24 * streak;
  },
  sage: (x, y) => 0.95 + 0.05 * noise(x * 9, y * 9) + 0.05 * noise(x * 48, y * 48),
};

export function materialSample(id) {
  const material = materialById(id);
  const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE, className: 'sample' });
  canvas.setAttribute('aria-hidden', 'true');
  const page = canvas.getContext('2d');
  const picture = page.createImageData(SIZE, SIZE);
  const color = rgb(id === 'sage' ? material.inside : material.outside);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const [x, y] = [(i % SIZE) / SIZE, Math.floor(i / SIZE) / SIZE];
    const light = PATTERNS[id](x, y) * (1.03 - 0.07 * y); // a little light from above
    color.forEach((value, k) => { picture.data[i * 4 + k] = value * light; });
    picture.data[i * 4 + 3] = 255;
  }
  page.putImageData(picture, 0, 0);
  return canvas;
}
