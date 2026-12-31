// TwinView: two drills in the same building, with one clock and one camera.
import { element, formatTime } from './format.js';
import { Playback } from './playback.js';
import { Recording } from './recording.js';
import { Renderer } from './renderer.js';
import { openRenderer3D } from './renderer3d-soft.js';
import { TICK_SECONDS } from './simulation.js';
import { turnByDragging } from './stage.js';
import { isStill } from './motion-setting.js';
import { everyStyle } from './view-styles.js';

const LONGEST_FRAME = 0.1;
const FLAT_SECONDS = 0.8;
const AWAKE_MILLISECONDS = 900;
const FRAME = [-0.93, 0.93, -0.8, 0.8];

function createLane(letter) {
  const figure = element('figure', '', `lane lane-${letter.toLowerCase()}`);
  const caption = element('figcaption');
  const [title, clock, out] = [element('span', `Setup ${letter}`), element('b', '0:00'), element('small')];
  caption.append(title, clock, out);
  const space = element('div', '', 'lane-map');
  const [canvas, labels] = [element('canvas'), element('canvas')];
  labels.tabIndex = 0;
  labels.setAttribute('role', 'img');
  labels.setAttribute('aria-label', `Setup ${letter} in 3D. Drag or use the arrow keys to turn both buildings.`);
  space.append(canvas, labels);
  figure.append(caption, space);
  return { figure, space, canvas, labels, clock, out, flatGoal: 0 };
}

// Each side can be drawn its own way. The drill is the same whatever the style.
function stylePicker(letter, onPick) {
  const label = element('label', '', 'lane-style');
  const select = element('select');
  select.append(...everyStyle.map(([id, { name }]) => new Option(name, id)));
  select.addEventListener('change', () => onPick(select.value));
  label.append(element('span', `View ${letter} as`), select);
  return label;
}

export class TwinView {
  // On a page that scrolls, `keys: false` leaves the space bar alone.
  constructor(box, bar, { keys = true, pickStyles = false } = {}) {
    this.lanes = ['A', 'B'].map(createLane);
    if (pickStyles) this.lanes.forEach((lane, i) => lane.figure.append(stylePicker('AB'[i], (style) => this.setStyle(style, [lane]))));
    this.divider = element('button', '', 'divider');
    this.divider.type = 'button';
    this.divider.setAttribute('role', 'separator');
    this.divider.setAttribute('aria-label', 'Size of each side');
    this.divider.setAttribute('aria-valuemin', '20');
    this.divider.setAttribute('aria-valuemax', '80');
    this.box = box;
    box.replaceChildren(this.lanes[0].figure, this.divider, this.lanes[1].figure);
    this.playing = false;
    this.leftover = 0;
    this.last = performance.now();
    this.bar = new Playback(bar, {
      lines: ['a', 'b'],
      keys,
      onPlay: () => (this.done ? this.replay() : this.toggle()),
      onReplay: () => this.replay(),
      onReset: () => this.seek(0),
      onSeek: (seconds) => this.seek(seconds),
    });
    this.share(50);
    this.listenToDivider();
    this.wake = () => { this.awakeUntil = performance.now() + AWAKE_MILLISECONDS; };
    ['pointermove', 'click', 'keydown', 'input', 'resize', 'clearpath-settings'].forEach((type) => window.addEventListener(type, this.wake, { passive: true }));
    this.wake();
    this.onScreen = true;
    new IntersectionObserver(([entry]) => { this.onScreen = entry.isIntersecting; this.wake(); }).observe(box);
    requestAnimationFrame((now) => this.frame(now));
  }

  createView(lane, school) {
    try {
      const view = openRenderer3D(lane.canvas, lane.labels, school, { showNames: false, frame: FRAME });
      lane.canvas = view.canvas; // a new one if the graphics card failed
      turnByDragging(lane.labels, view);
      lane.labels.addEventListener('pointermove', () => { this.leader = lane; });
      lane.labels.addEventListener('keydown', (e) => {
        const turn = { ArrowLeft: [30, 0], ArrowRight: [-30, 0], ArrowUp: [0, 20], ArrowDown: [0, -20] }[e.key];
        if (!turn) return;
        e.preventDefault();
        this.leader = lane;
        view.orbit(...turn);
      });
      return view;
    } catch (error) {
      console.warn(error.message); // draw both as flat plans
      lane.labels.hidden = true;
      return new Renderer(lane.canvas, school);
    }
  }

  // `setups` go straight to the simulation. `fireCells` are only for drawing.
  prepare(setups) {
    this.lanes.forEach((lane, i) => {
      const setup = setups[i];
      lane.recording = new Recording(setup);
      if (!lane.view) {
        lane.view = this.createView(lane, setup.school);
        new ResizeObserver(() => this.resizeLane(lane)).observe(lane.space);
      } else if (lane.view.school !== setup.school) {
        const { turn, tilt, zoom } = lane.view;
        lane.view.setSchool(setup.school);
        Object.assign(lane.view, { turn, tilt, zoom });
      }
      lane.view.fire = setup.fireCells ?? [];
    });
    this.leader = this.lanes[0];
    this.playing = false;
    this.seek(0);
  }

  // Changing a canvas's size clears it, so it's drawn again before anyone can see that.
  resizeLane({ view, recording }) {
    view.resize();
    view.draw(recording.simulation, recording.closedExits, 0, performance.now());
    this.wake();
  }

  get done() {
    return this.lanes.every(({ recording }) => recording.simulation.done);
  }

  get seconds() {
    return Math.max(...this.lanes.map(({ recording }) => recording.simulation.seconds));
  }

  toggle() {
    this.playing = !this.playing;
    this.show();
  }

  replay() {
    this.seek(0);
    this.toggle();
  }

  seek(seconds) {
    this.leftover = 0;
    this.lanes.forEach(({ recording, view }) => {
      let started = false;
      recording.seek(seconds, { watch: (moment) => {
        if (!started) { view.reset(); view.crowd.skipTo(moment); }
        started = true;
        view.crowd.update(moment, TICK_SECONDS);
      } });
      if (!started) { view.reset(); view.crowd.skipTo(recording.simulation); }
    });
    if (this.done || seconds === 0) this.playing = false;
    this.wake?.();
    this.show();
  }

  setStyle(style, lanes = this.lanes) {
    lanes.forEach((lane) => {
      lane.flatGoal = style === 'top' ? 1 : 0;
      lane.view.setStyle?.(style);
    });
    this.wake();
  }

  resetCamera() {
    this.lanes.forEach(({ view }) => Object.assign(view, view.startView));
  }

  zoom(times) {
    this.leader.view.zoomBy?.(times);
  }

  // How much of the width setup A gets, in percent. 100 or 0 shows only one.
  share(percent) {
    this.percent = percent;
    this.box.style.setProperty('--a', `${percent}fr`);
    this.box.style.setProperty('--b', `${100 - percent}fr`);
    this.box.classList.toggle('only-a', percent === 100);
    this.box.classList.toggle('only-b', percent === 0);
    this.divider.hidden = percent === 100 || percent === 0;
    this.divider.setAttribute('aria-valuenow', String(Math.round(percent)));
    this.lanes.forEach(({ figure }, i) => { figure.inert = percent === (i === 0 ? 0 : 100); });
  }

  listenToDivider() {
    const limit = (n) => Math.min(Math.max(n, 20), 80);
    this.divider.addEventListener('pointerdown', (e) => {
      this.divider.setPointerCapture(e.pointerId);
      this.box.classList.add('dragging');
    });
    this.divider.addEventListener('pointermove', (e) => {
      if (!this.box.classList.contains('dragging')) return;
      const box = this.box.getBoundingClientRect();
      this.share(limit(((e.clientX - box.left) / box.width) * 100));
    });
    ['pointerup', 'pointercancel'].forEach((type) => this.divider.addEventListener(type, () => this.box.classList.remove('dragging')));
    this.divider.addEventListener('keydown', (e) => {
      const by = { ArrowLeft: -5, ArrowRight: 5 }[e.key];
      if (by) { e.preventDefault(); this.share(limit(this.percent + by)); }
    });
  }

  frame(now) {
    const elapsed = Math.min((now - this.last) / 1000, LONGEST_FRAME);
    this.last = now;
    if (this.leader && this.onScreen) this.play(elapsed, now);
    requestAnimationFrame((next) => this.frame(next));
  }

  play(elapsed, now) {
    const simulated = this.playing ? elapsed * this.bar.speed : 0;
    this.leftover += simulated;
    while (this.leftover >= TICK_SECONDS) {
      this.lanes.filter(({ recording }) => !recording.simulation.done).forEach(({ recording }) => recording.step());
      this.leftover -= TICK_SECONDS;
    }
    const looking = this.lanes.filter(({ recording }) => recording.length === null);
    looking.forEach(({ recording }) => recording.findLength());
    if (this.playing && this.done) this.playing = false;
    if (this.playing || simulated > 0 || looking.length) this.show();
    const step = isStill() ? 1 : elapsed / FLAT_SECONDS;
    const moving = this.lanes.some(({ view, flatGoal }) => view.moving || (view.flat !== undefined && view.flat !== flatGoal));
    if (!this.playing && simulated === 0 && !moving && now > this.awakeUntil) return;
    this.lanes.forEach(({ view, recording, flatGoal }) => {
      if (view.follow) {
        if (view !== this.leader.view) view.follow(this.leader.view);
        view.flat = Math.min(Math.max(flatGoal, view.flat - step), view.flat + step);
      }
      view.draw(recording.simulation, recording.closedExits, simulated, now);
    });
    // A page can show a still picture until the first real one.
    if (this.lanes.some(({ view }) => view.ratio)) this.box.classList.add('has-drawn');
  }

  show() {
    this.lanes.forEach(({ recording: { simulation }, clock, out, figure }) => {
      clock.textContent = formatTime(simulation.done ? simulation.lastEscapeAt : simulation.seconds);
      const stranded = simulation.count('stranded');
      out.textContent = `${simulation.count('safe')} of ${simulation.students.length} out${stranded ? `, ${stranded} with no way out` : ''}`;
      figure.classList.toggle('finished', simulation.done);
    });
    const lengths = this.lanes.map(({ recording }) => recording.length);
    this.bar.show({
      seconds: this.seconds, length: lengths.includes(null) ? null : Math.max(...lengths), playing: this.playing, done: this.done,
      curves: this.lanes.map(({ recording }) => ({ points: recording.points, people: recording.simulation.students.length })),
      note: 'Green: A. Gold: B.',
    });
  }
}
