// Shows a floor plan being read. The scan line is only decoration. Everything
// drawn in green is something the reader really found.
import { element, symbol } from './format.js';
import { isStill } from './motion-setting.js';

const STAGES = [
  ['prepare', 'Straightening and cleaning the picture'],
  ['walls', 'Following the walls'],
  ['names', 'Reading the room names'],
  ['review', 'Ready for you to check'],
];
const SWEEP_MS = 1600;
const DOT = 5;
const $ = (id) => document.getElementById(id);

// The traced walls as a picture: green where the reader saw a wall.
function wallPicture(walls, { width, height }) {
  const canvas = new OffscreenCanvas(width, height);
  const c = canvas.getContext('2d');
  const pixels = c.createImageData(width, height);
  walls.forEach((isWall, i) => { if (isWall) pixels.data.set([25, 115, 76, 255], i * 4); });
  c.putImageData(pixels, 0, 0);
  return canvas;
}

export class ReadingView {
  constructor(editor) {
    this.editor = editor;
    this.notes = {};
  }

  clear() {
    this.sweepId = null;
    $('drawing-space').classList.remove('scanning');
    $('stages').replaceChildren();
    $('overlay').width = 0;
  }

  start() {
    this.clear();
    this.notes = {};
    this.showStage('prepare');
    $('drawing-space').classList.add('scanning');
  }

  // `progress` comes from the text reader itself.
  show({ stage, walls, found, progress, words }) {
    if (found) {
      const rooms = found.spaces.filter((space) => space.kind !== 'hallway').length;
      this.notes.walls = `${rooms} rooms, ${found.doors.length} doors, ${found.exits.length} exits`;
      this.sweep(wallPicture(walls, this.editor.picture), found);
    }
    if (progress !== undefined) this.notes.names = `${Math.round(progress * 100)}% of the words`;
    if (words !== undefined) this.notes.names = `${words} words`;
    this.showStage(stage);
  }

  // The text reader can win the race, so let the picture finish first.
  async finish() {
    await this.sweeping;
    this.clearOverlay();
    this.showStage('review');
  }

  clearOverlay() {
    this.sweepId = null;
    $('drawing-space').classList.remove('scanning');
    $('overlay').width = 0;
  }

  showStage(current) {
    const now = STAGES.findIndex(([id]) => id === current);
    $('stages').replaceChildren(...STAGES.map(([id, text], i) => {
      const isDone = i < now || current === 'review';
      const item = element('li', '', isDone ? 'done' : i === now ? 'now' : '');
      item.append(isDone ? symbol('check') : element('i'), element('span', text));
      if (this.notes[id]) item.append(element('small', this.notes[id]));
      return item;
    }));
  }

  // Uncover what was found from left to right: walls first, then doors and exits.
  sweep(walls, found) {
    const { width, height } = this.editor.picture;
    const box = $('drawing').getBoundingClientRect();
    const canvas = $('overlay');
    Object.assign(canvas, { width, height });
    canvas.style.width = `${box.width}px`;
    canvas.style.height = `${box.height}px`;
    const c = canvas.getContext('2d');
    const start = performance.now();
    const id = Symbol('sweep');
    this.sweepId = id;
    const draw = (share) => {
      const edge = share * width;
      c.clearRect(0, 0, width, height);
      c.save();
      c.beginPath();
      c.rect(0, 0, edge, height);
      c.clip();
      found.spaces.forEach((s) => {
        c.fillStyle = s.kind === 'hallway' ? '#c3974580' : '#122f211f';
        c.fillRect(s.left, s.top, s.right - s.left, s.bottom - s.top);
      });
      c.drawImage(walls, 0, 0);
      c.restore();
      const unit = width / box.width;
      found.doors.filter((door) => door.x < edge).forEach((door) => this.dot(c, door, DOT * unit, '#fff', '#192820'));
      found.exits.filter((exit) => exit.x < edge).forEach((exit) => this.dot(c, exit, DOT * 1.8 * unit, '#1d4a34', '#fff'));
    };
    let finish;
    this.sweeping = new Promise((resolve) => { finish = resolve; });
    setTimeout(finish, SWEEP_MS + 700); // also when the tab is hidden and nothing is drawn
    const frame = (time) => {
      if (this.sweepId !== id) return;
      const share = isStill() ? 1 : Math.min((time - start) / SWEEP_MS, 1);
      draw(share);
      if (share < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  dot(c, { x, y }, radius, fill, line) {
    c.beginPath();
    c.arc(x, y, radius, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = radius * 0.4;
    c.strokeStyle = line;
    c.stroke();
  }
}
