// Shows a floor plan being read. The scan line is only decoration. Everything
// drawn in green is something the reader really found.
import { element, symbol } from './format.js';
import { isStill } from './motion-setting.js';
import { drawFound, wallPicture } from './trace-show.js';

const STAGES = [
  ['prepare', 'Straightening and cleaning the picture'],
  ['walls', 'Following the walls'],
  ['names', 'Reading the room names'],
  ['review', 'Ready for you to check'],
];
const SWEEP_MS = 1600;
const DOT = 5;
const $ = (id) => document.getElementById(id);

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
    const start = performance.now();
    const id = Symbol('sweep');
    this.sweepId = id;
    const draw = (share) => drawFound(canvas, { walls, found, width, height }, share, DOT * (width / box.width));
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
}
