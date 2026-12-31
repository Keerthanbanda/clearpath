// The Technology Lab: the diagram of every part, and the distance map.
import { showTestReport } from './test-report-view.js';
import { startEvidence } from './evidence-panel.js';
import { element } from './format.js';
import { isStill } from './motion-setting.js';
import { PIPELINE, SOURCE } from './pipeline.js';
import { nearestRoute } from './routes.js';
import { WALL, createSampleSchool } from './school.js';
import { startTraceDemo } from './trace-demo.js';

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
  c.fillStyle = '#202822';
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
startTraceDemo();
startEvidence();

const TOUR_SECONDS = 5;
let touring = null;

function drawingOf(path) {
  const holder = document.createElement('template');
  holder.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true"><path pathLength="1" d="${path}"/></svg>`; // only the drawings in pipeline.js
  return holder.content.firstChild;
}

function pickStage(i) {
  const { name, short, more, files } = PIPELINE[i];
  $('stages').querySelectorAll('button').forEach((button, k) => button.setAttribute('aria-pressed', String(k === i)));
  const details = element('details');
  details.append(element('summary', 'How exactly?'), element('p', more));
  const source = element('p', 'Source: ', 'source');
  files.forEach((file, k) => {
    const link = element('a', file.split('/').at(-1));
    link.href = SOURCE + file;
    source.append(k > 0 ? ', ' : '', link);
  });
  $('stage-detail').replaceChildren(element('h2', name), element('p', short, 'lead'), details, source);
}

const stopTour = () => { clearInterval(touring); $('stages').classList.remove('touring'); $('stage-detail').setAttribute('role', 'status'); };

$('stages').replaceChildren(...PIPELINE.map(({ name, art }, i) => {
  const item = element('li');
  const button = element('button');
  button.type = 'button';
  button.append(drawingOf(art), element('span', name));
  button.addEventListener('click', () => { stopTour(); pickStage(i); });
  item.append(button);
  return item;
}));
pickStage(0);
// It steps through the parts by itself until someone picks one.
if (!isStill()) {
  let at = 0;
  $('stage-detail').removeAttribute('role'); // or a screen reader would read out every step
  $('stages').classList.add('touring');
  touring = setInterval(() => { at = (at + 1) % PIPELINE.length; pickStage(at); }, TOUR_SECONDS * 1000);
  ['pointerenter', 'focusin'].forEach((type) => $('pipeline').addEventListener(type, stopTour, { once: true }));
}
showTestReport();
