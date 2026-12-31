// Reads the made-up sample plan for real and shows what the reader found. Used by
// the home page, the presentation and the Technology Lab. Names are left out,
// because the text reader is a big download.
import { blueprintFromReading, buildSchool } from './blueprint.js';
import { evenLight } from './clean-picture.js';
import { describePlan } from './describe.js';
import { tracePlan } from './trace.js';

export const SAMPLE_PLAN = new URL('../samples/floor-plan.svg', import.meta.url).href;
const [WALL, HALL, ROOM] = [[18, 55, 40, 255], '#c39a5180', '#1237281f'];
let reading = null;

// The walls the reader followed, as a see-through picture.
export function wallPicture(walls, { width, height }) {
  const canvas = new OffscreenCanvas(width, height);
  const c = canvas.getContext('2d');
  const pixels = c.createImageData(width, height);
  walls.forEach((isWall, i) => { if (isWall) pixels.data.set(WALL, i * 4); });
  c.putImageData(pixels, 0, 0);
  return canvas;
}

function dot(c, { x, y }, radius, fill, line) {
  c.beginPath();
  c.arc(x, y, radius, 0, Math.PI * 2);
  Object.assign(c, { fillStyle: fill, strokeStyle: line, lineWidth: radius * 0.4 });
  c.fill();
  c.stroke();
}

// Uncovers what was found from left to right: walls first, then doors and
// exits. `share` runs from 0 to 1, and dots are measured in picture pixels.
export function drawFound(canvas, { walls, found, width, height }, share, dotSize) {
  const c = canvas.getContext('2d');
  const edge = share * width;
  c.clearRect(0, 0, width, height);
  c.save();
  c.beginPath();
  c.rect(0, 0, edge, height);
  c.clip();
  found.spaces.forEach((s) => {
    c.fillStyle = s.kind === 'hallway' ? HALL : ROOM;
    c.fillRect(s.left, s.top, s.right - s.left, s.bottom - s.top);
  });
  c.drawImage(walls, 0, 0);
  c.restore();
  found.doors.filter(({ x }) => x < edge).forEach((door) => dot(c, door, dotSize, '#fff', '#202822'));
  found.exits.filter(({ x }) => x < edge).forEach((exit) => dot(c, exit, dotSize * 1.8, '#1d5440', '#fff'));
}

async function read() {
  const image = Object.assign(new Image(), { src: SAMPLE_PLAN });
  await image.decode();
  const { naturalWidth: width, naturalHeight: height } = image;
  const c = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
  c.drawImage(image, 0, 0);
  const from = performance.now();
  const trace = tracePlan(evenLight(c.getImageData(0, 0, width, height)));
  if (!trace) throw new Error('The sample plan could not be read');
  const found = describePlan(trace, []);
  const milliseconds = performance.now() - from;
  const rooms = found.spaces.filter(({ kind }) => kind !== 'hallway').length;
  const { school } = buildSchool(blueprintFromReading(found, { width, height }));
  return { width, height, walls: wallPicture(trace.walls, { width, height }), found, milliseconds, rooms, school };
}

// Read once per page, however many places show it.
export const readSample = () => { reading ??= read(); return reading; };
