// The practice school behind the Create and Explore chapters. It is the same model
// and the same drill as in the simulator.
import { mix } from './fx.js';
import { isStill } from './motion-setting.js';
import { Recording } from './recording.js';
import { openRenderer3D } from './renderer3d-soft.js';
import { createSampleSchool } from './school.js';
import { Simulation, TICK_SECONDS } from './simulation.js';
import { turnByDragging } from './stage.js';

const SPEED = 4;
const WHEELCHAIRS = 4;
const FLAT_GLIDE = 6;
const RESTING = Object.freeze({ turn: 0, tilt: 0, zoom: 1 });

export class HomeSchool {
  constructor(space, canvas, labels) {
    const school = createSampleSchool();
    Object.assign(this, { space, canvas, labels, school, hand: RESTING, set: null, style: 'studio', byHandFlat: 0, playing: false, leftover: 0, orbiting: false });
    this.view = openRenderer3D(canvas, labels, school, { frame: [-0.9, 0.9, -0.8, 0.8] });
    this.empty = new Simulation({ school });
    this.empty.students = [];
    this.recording = new Recording({ school, wheelchairCount: WHEELCHAIRS });
    turnByDragging(labels, this.view, (e) => { const exit = this.view.exitAt(e.clientX, e.clientY); if (exit) this.onExit?.(exit.id); });
    labels.addEventListener('keydown', (e) => {
      const turn = { ArrowLeft: 30, ArrowRight: -30 }[e.key];
      if (!turn) return;
      e.preventDefault();
      e.stopPropagation();
      this.view.orbit(turn, 0);
    });
  }

  // `pose` comes from the scroll position. Dragging adds to it.
  pose(pose, hold, elapsed, { exact = false } = {}) {
    const { view, set } = this;
    if (set) this.hand = { turn: this.hand.turn + view.turn - set.turn, tilt: this.hand.tilt + view.tilt - set.tilt, zoom: this.hand.zoom * (view.zoom / set.zoom) };
    if (hold === 0) { this.hand = RESTING; this.orbiting = false; }
    if (this.orbiting && !isStill()) this.hand = { ...this.hand, turn: this.hand.turn + elapsed * 0.3 };
    const wantsFlat = this.style === 'top' && hold > 0.5 ? 1 : 0;
    this.byHandFlat = isStill() ? wantsFlat : mix(this.byHandFlat, wantsFlat, 1 - Math.exp(-FLAT_GLIDE * elapsed));
    const flat = Math.max(pose.flat, this.byHandFlat < 0.002 ? 0 : this.byHandFlat);
    this.place(pose, hold);
    Object.assign(view, { flat });
    this.set = { turn: view.turn, tilt: view.tilt, zoom: view.zoom };
    if (exact) view.eye = null;
  }

  place(pose, hold) {
    const { view, hand } = this;
    Object.assign(view, { ...pose, flatFrame: pose.frame, turn: pose.turn + hand.turn * hold, tilt: pose.tilt + hand.tilt * hold, zoom: pose.zoom * hand.zoom ** hold });
  }

  get started() { return this.recording.simulation.seconds > 0; }

  get done() { return this.recording.simulation.done; }

  // Something is moving on its own, so it needs drawing even without scrolling.
  get busy() { return this.playing || this.orbiting || this.view.moving || this.byHandFlat % 1 > 0.002; }

  letGo() {
    this.orbiting = false;
    this.hand = RESTING;
    this.set = null;
  }

  toggle() {
    if (this.done) this.restart();
    this.playing = !this.playing;
  }

  restart() {
    this.recording.seek(0);
    this.view.reset();
    this.playing = false;
  }

  setClosed(ids) {
    const { recording } = this;
    if (this.started) recording.setClosedExits(ids);
    else this.recording = new Recording({ ...recording.setup, closedExits: ids });
  }

  setStyle(style) {
    this.style = style;
    this.view.setStyle(style === 'top' ? 'studio' : style);
  }

  draw(elapsed, now) {
    const simulated = this.playing ? elapsed * SPEED : 0;
    this.leftover += simulated;
    while (this.leftover >= TICK_SECONDS) {
      if (!this.done) this.recording.step();
      this.leftover -= TICK_SECONDS;
    }
    if (this.done) this.playing = false;
    const crowd = this.view.build >= 1 ? this.recording.simulation : this.empty;
    if (crowd !== this.shown) this.view.reset(); // each has its own list of people
    this.shown = crowd;
    this.view.draw(crowd, this.recording.closedExits, simulated, now);
  }

  // The drawing as one flat picture, for the particles to land on.
  pictureAt(pose) {
    const { view, canvas, labels, hand } = this;
    this.hand = RESTING;
    this.place(pose, 0);
    view.eye = null;
    this.set = null;
    this.draw(0, performance.now());
    const copy = new OffscreenCanvas(canvas.width, canvas.height);
    const c = copy.getContext('2d');
    c.drawImage(canvas, 0, 0);
    c.drawImage(labels, 0, 0);
    this.hand = hand;
    return copy;
  }
}
