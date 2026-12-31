// The big model in the simulator. One camera moves between the 3D view and the
// flat plan, so switching never rebuilds anything or interrupts a drill.
import { allows, isStill } from './motion-setting.js';
import { Renderer } from './renderer.js';
import { openRenderer3D } from './renderer3d-soft.js';

const DRAG_PIXELS = 5; // less movement than this is a click
const SWITCH_SECONDS = 0.9;
const BUILD_SECONDS = 3.4;
const ZOOM_STEP = 1.25;
const EYES = { walking: 3, seated: 2.4 }; // cells, so 1.5 m and 1.2 m
const $ = (id) => document.getElementById(id);

export class Stage {
  constructor(school, onExitClick, { frame = [-0.94, 0.86, -0.76, 0.76], flatFrame = frame } = {}) {
    this.onExitClick = onExitClick;
    this.wantsFlat = false;
    this.last = null;
    try {
      this.view = openRenderer3D($('map3d'), $('labels3d'), school, { frame, flatFrame });
      this.solid = this.view;
    } catch (error) {
      // Not even a 2D canvas for the 3D view: show the flat plan.
      console.warn(error.message);
      this.view = new Renderer($('map'), school);
      this.solid = null;
    }
    $('map-space')?.classList.toggle('flat-only', !this.solid);
    if (this.solid) this.listen($('labels3d'));
    else $('map').addEventListener('click', (e) => this.click(e));
  }

  click(e) {
    const exit = this.view.exitAt(e.clientX, e.clientY);
    if (exit) this.onExitClick(exit.id);
  }

  listen(surface) {
    turnByDragging(surface, this.solid, (e) => this.click(e));
    surface.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !e.metaKey) return; // leave normal scrolling alone
      e.preventDefault();
      this.solid.zoomBy(Math.exp(-e.deltaY * 0.01));
    }, { passive: false });
    surface.addEventListener('keydown', (e) => {
      const turn = { ArrowLeft: [30, 0], ArrowRight: [-30, 0], ArrowUp: [0, 20], ArrowDown: [0, -20] }[e.key];
      if (!turn) return;
      e.preventDefault();
      this.solid.orbit(...turn);
    });
  }

  setStyle(style) {
    this.wantsFlat = style === 'top';
    this.stopWalking();
    this.solid?.setStyle(style);
  }

  // True while the picture is still changing by itself.
  get moving() {
    const goal = this.wantsFlat ? 1 : 0;
    return Boolean(this.solid) && (this.solid.moving || this.solid.flat !== goal);
  }

  zoom(direction) {
    this.solid?.zoomBy(direction > 0 ? ZOOM_STEP : 1 / ZOOM_STEP);
  }

  faceForward() {
    if (this.solid) Object.assign(this.solid, this.solid.startView);
  }

  // Draw the plan, then raise the building out of it.
  assemble() {
    if (this.solid && allows('assembly')) this.solid.build = 0;
  }

  get assembling() {
    return Boolean(this.solid) && this.solid.build < 1;
  }

  skipAssembly() {
    if (this.solid) this.solid.build = 1;
  }

  get walking() {
    return Boolean(this.solid?.walker);
  }

  walkWith(student) {
    this.solid?.walkWith(student, student.wheelchair ? EYES.seated : EYES.walking);
  }

  stopWalking() {
    this.solid?.walkWith(null);
  }

  setSchool(school) { this.view.setSchool(school); }

  setPlanChanges(changes, routeSchool) { this.view.setPlanChanges(changes, routeSchool); }

  setFire(cells) { this.view.fire = cells; }

  setNames(shown) { this.view.showNames = shown; }

  reset() {
    this.stopWalking();
    this.view.reset();
  }

  // Show the crowd at another moment. `watch` then builds up the lines at doors.
  skipTo(simulation) {
    this.reset();
    this.view.crowd.skipTo(simulation);
  }

  watch(simulation, seconds) { this.view.crowd.update(simulation, seconds); }

  resize() { this.view.resize(); }

  draw(simulation, closedExits, simulatedSeconds, now) {
    const elapsed = Math.min((now - (this.last ?? now)) / 1000, 0.1);
    this.last = now;
    if (this.solid) {
      const { solid } = this;
      const goal = this.wantsFlat ? 1 : 0;
      const step = isStill() ? 1 : elapsed / SWITCH_SECONDS;
      solid.flat = Math.min(Math.max(goal, solid.flat - step), solid.flat + step);
      solid.build = Math.min(solid.build + elapsed / BUILD_SECONDS, 1);
    }
    this.view.draw(simulation, closedExits, simulatedSeconds, now);
  }
}

export function turnByDragging(surface, view, onClick = () => {}) {
  let last = null;
  let moved = 0;
  surface.addEventListener('pointerdown', (e) => {
    last = { x: e.clientX, y: e.clientY };
    moved = 0;
    surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener('pointermove', (e) => {
    surface.classList.toggle('on-exit', Boolean(view.exitAt(e.clientX, e.clientY)));
    if (!last) return;
    const [dx, dy] = [e.clientX - last.x, e.clientY - last.y];
    moved += Math.hypot(dx, dy);
    if (moved > DRAG_PIXELS) {
      surface.classList.add('turning');
      view.orbit(dx, dy);
    }
    last = { x: e.clientX, y: e.clientY };
  });
  const stop = (e) => {
    if (last && moved <= DRAG_PIXELS && e.type === 'pointerup') onClick(e);
    last = null;
    surface.classList.remove('turning');
  };
  ['pointerup', 'pointercancel'].forEach((type) => surface.addEventListener(type, stop));
}
