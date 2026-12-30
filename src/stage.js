// Shows the school in 3D or as a flat map, and lets the page treat both the same.
import { Renderer } from './renderer.js';
import { Renderer3D } from './renderer3d.js';

const DRAG_PIXELS = 5; // less movement than this is a click
const $ = (id) => document.getElementById(id);

export class Stage {
  constructor(school, onExitClick) {
    this.onExitClick = onExitClick;
    this.flat = new Renderer($('map'), school);
    this.solid = this.create3D(school);
    this.view = this.flat;
    $('view-switch').hidden = !this.solid;
    $('view-switch').addEventListener('change', (e) => this.show(e.target.value));
    this.listenToFlat();
    if (this.solid) {
      this.listenTo3D($('labels3d'));
      document.querySelector('input[name="view"][value="3d"]').checked = true;
      this.show('3d');
    }
  }

  // Older browsers without WebGL2 still get the flat map.
  create3D(school) {
    try {
      return new Renderer3D($('map3d'), $('labels3d'), school);
    } catch (error) {
      console.warn(error.message);
      return null;
    }
  }

  get both() {
    return [this.flat, this.solid].filter(Boolean);
  }

  show(name) {
    this.view = name === '3d' ? this.solid : this.flat;
    $('map-space').classList.toggle('flat', name !== '3d');
    this.view.resize();
  }

  setSchool(school) { this.both.forEach((view) => view.setSchool(school)); }

  setPlanChanges(changes, routeSchool) {
    this.both.forEach((view) => view.setPlanChanges(changes, routeSchool));
  }

  setFire(cells) { this.both.forEach((view) => { view.fire = cells; }); }

  reset() { this.both.forEach((view) => view.reset()); }

  resize() { this.view.resize(); }

  draw(...details) { this.view.draw(...details); }

  listenToFlat() {
    const map = $('map');
    map.addEventListener('click', (e) => {
      const exit = this.flat.exitAt(e.clientX, e.clientY);
      if (exit) this.onExitClick(exit.id);
    });
    map.addEventListener('pointermove', (e) => {
      map.style.cursor = this.flat.exitAt(e.clientX, e.clientY) ? 'pointer' : 'default';
    });
  }

  listenTo3D(surface) {
    turnByDragging(surface, this.solid, (e) => {
      const exit = this.solid.exitAt(e.clientX, e.clientY);
      if (exit) this.onExitClick(exit.id);
    });
    surface.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !e.metaKey) return; // leave normal scrolling alone
      e.preventDefault();
      this.solid.zoom = Math.min(Math.max(this.solid.zoom * Math.exp(-e.deltaY * 0.01), 0.7), 3);
    }, { passive: false });
  }
}

export function turnByDragging(surface, view, onClick) {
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
