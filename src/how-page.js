// The distance map on the "How it works" page.
import { element } from './format.js';
import { nearestRoute } from './routes.js';
import { WALL, createSampleSchool } from './school.js';

const NEAR = [25, 115, 76];
const FAR = [226, 242, 233];
const PIXELS = 8; // per cell
const $ = (id) => document.getElementById(id);
const school = createSampleSchool();
let open = new Set(school.exits.map((exit) => exit.id));

function draw() {
  const { width, height, cells, exits } = school;
  const usable = exits.filter((exit) => open.has(exit.id));
  const distance = nearestRoute(school, usable);
  const farthest = Math.max(1, ...distance.filter(Number.isFinite));
  const canvas = $('distance');
  Object.assign(canvas, { width: width * PIXELS, height: height * PIXELS });
  const c = canvas.getContext('2d');
  c.fillStyle = '#14221b';
  c.fillRect(0, 0, canvas.width, canvas.height);
  distance.forEach((cellsAway, i) => {
    if (cells[i] === WALL) return;
    const share = Number.isFinite(cellsAway) ? cellsAway / farthest : 1;
    c.fillStyle = `rgb(${NEAR.map((n, k) => Math.round(n + (FAR[k] - n) * share)).join()})`;
    c.fillRect((i % width) * PIXELS, Math.floor(i / width) * PIXELS, PIXELS, PIXELS);
  });
  exits.filter((exit) => !open.has(exit.id)).forEach((exit) => {
    c.fillStyle = '#c4321f';
    c.fillRect(exit.x * PIXELS, exit.y * PIXELS, exit.w * PIXELS, exit.h * PIXELS);
  });
}

$('distance-exits').replaceChildren(...school.exits.map((exit) => {
  const label = element('label');
  const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: true });
  box.addEventListener('change', () => {
    open = new Set(box.checked ? [...open, exit.id] : [...open].filter((id) => id !== exit.id));
    draw();
  });
  label.append(box, exit.name);
  return label;
}));
draw();
