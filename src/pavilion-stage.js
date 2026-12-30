// Moves the pavilion between views: camera, viewing style, light and assembly all
// glide to wherever they are asked to go. Shared by the home page and Model Explorer.
import { clamp, mix, pointer, start } from './fx.js';
import { allows, hasFinePointer, isStill, quality } from './motion-setting.js';
import { PavilionView } from './pavilion-view.js';
import { STYLES, lookOf } from './view-styles.js';

export const LIGHTS = {
  morning: { name: 'Morning', light: { sun: 1, warmth: 0.5, sky: 1, lamps: 0.6, angle: 0, dapple: 1 } },
  noon: { name: 'Midday', light: { sun: 1.15, warmth: 0.05, sky: 1.12, lamps: 0.25, angle: 0.75, dapple: 0.55 } },
  evening: { name: 'Evening', light: { sun: 0.34, warmth: 1, sky: 0.38, lamps: 1.35, angle: -0.5, dapple: 1.1 } },
};
const GLIDE = 3.4; // higher gets there faster
const CAMERA = ['turn', 'tilt', 'zoom'];
const [LOWEST, HIGHEST] = [0.03, 1.36];
const BUILD_SECONDS = 4.2;
const SHARPNESS = { low: 1, medium: 1.5, high: 2 };

export class PavilionStage {
  static async open(canvas, options = {}) {
    const stage = new PavilionStage();
    Object.assign(stage, { canvas, orbiting: false, painted: false, sway: options.sway ?? true, onFrame: options.onFrame });
    stage.view = await PavilionView.open(canvas, options.onProgress);
    stage.goal = { turn: -0.12, tilt: 0.12, zoom: 1, frame: [0, 0], fit: [0.94, 0.88], build: 1, style: 'studio', light: 'morning' };
    stage.applyQuality();
    stage.listen();
    return stage;
  }

  applyQuality() {
    const level = quality();
    this.view.sharpness = SHARPNESS[level];
    this.view.leafShare = level === 'low' ? 0.45 : 1;
    this.view.resize();
    this.wake();
  }

  // Change any part of the goal. `now` jumps there instead of gliding.
  go(changes, { now = isStill() } = {}) {
    this.goal = { ...this.goal, ...changes };
    if (now) this.arrive();
    this.wake();
  }

  arrive() {
    const { view, goal } = this;
    Object.assign(view, { turn: goal.turn, tilt: this.goalTilt, zoom: goal.zoom, frame: [...goal.frame], fit: [...goal.fit], build: goal.build });
    view.look = lookOf(goal.style);
    view.light = { ...LIGHTS[goal.light].light };
  }

  get goalTilt() {
    return STYLES[this.goal.style].tilt ?? this.goal.tilt;
  }

  rebuild() {
    if (!isStill()) this.view.build = 0;
    this.go({ build: 1 });
  }

  wake() {
    this.painted = false;
    this.frame ??= (elapsed, now) => this.step(elapsed, now);
    start(this.frame);
  }

  step(elapsed, now) {
    if (!this.canvas.isConnected) return false;
    const { view, goal } = this;
    const share = 1 - Math.exp(-GLIDE * elapsed);
    let gap = 0;
    const glide = (from, to) => { gap = Math.max(gap, Math.abs(to - from)); return Math.abs(to - from) < 0.0005 ? to : mix(from, to, share); };
    if (this.orbiting && !isStill()) this.goal.turn += elapsed * 0.32;
    CAMERA.forEach((name) => { view[name] = glide(view[name], name === 'tilt' ? this.goalTilt : goal[name]); });
    ['frame', 'fit'].forEach((name) => { view[name] = view[name].map((v, i) => glide(v, goal[name][i])); });
    view.look = Object.fromEntries(Object.entries(view.look).map(([name, v]) => [name, glide(v, STYLES[goal.style].look[name])]));
    view.light = Object.fromEntries(Object.entries(view.light).map(([name, v]) => [name, glide(v, LIGHTS[goal.light].light[name])]));
    if (view.build !== goal.build) {
      const most = elapsed / BUILD_SECONDS;
      view.build += clamp(goal.build - view.build, -most * 2, goal.build === 1 ? most : most * 2);
      gap = 1;
    }
    const alive = allows('ambient') && quality() !== 'low';
    // The camera drifts a little on its own, and a little with the pointer.
    const { turn, tilt } = view;
    if (alive && this.sway) {
      const inside = pointer.mouse ? [(pointer.x / innerWidth - 0.5), (pointer.y / innerHeight - 0.5)] : [0, 0];
      this.follow = (this.follow ?? [0, 0]).map((v, i) => mix(v, inside[i], share * 0.6));
      view.turn += Math.sin(now / 5200) * 0.012 + this.follow[0] * 0.06;
      view.tilt = clamp(view.tilt + Math.sin(now / 7300) * 0.006 + this.follow[1] * 0.03, LOWEST, HIGHEST);
    }
    this.lightFollowsPointer(share);
    view.draw(allows('ambient') ? now : 0);
    Object.assign(view, { turn, tilt });
    this.onFrame?.(view, now);
    const busy = alive || this.orbiting || gap > 0.0005 || view.spot.power > 0.01;
    // One more frame after the last change, so the resting picture is exact.
    if (!busy && this.painted) return false;
    this.painted = !busy;
    return true;
  }

  lightFollowsPointer(share) {
    const { spot } = this.view;
    const box = this.canvas.getBoundingClientRect();
    const [x, y] = [(pointer.x - box.left) / box.width, (pointer.y - box.top) / box.height];
    const over = pointer.mouse && allows('ambient') && pointer.target === this.canvas;
    spot.x = mix(spot.x, x, over ? share * 3 : 0);
    spot.y = mix(spot.y, y, over ? share * 3 : 0);
    spot.power = mix(spot.power, over ? 0.85 : 0, share);
  }

  zoomBy(times) {
    this.go({ zoom: clamp(this.goal.zoom * times, 0.6, 4) });
  }

  turnBy(dx, dy) {
    const tilt = clamp(this.goalTilt + dy * 0.004, LOWEST, HIGHEST);
    // Dragging out of the top view returns to a normal camera.
    this.go({ turn: this.goal.turn - dx * 0.006, tilt, style: this.goal.style === 'top' && dy !== 0 ? 'studio' : this.goal.style });
  }

  listen() {
    const { canvas } = this;
    let last = null;
    const fingers = new Map();
    canvas.addEventListener('pointerdown', (e) => {
      fingers.set(e.pointerId, e);
      last = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!last || !fingers.has(e.pointerId)) return this.wake();
      const before = [...fingers.values()];
      fingers.set(e.pointerId, e);
      if (fingers.size === 2) {
        const gap = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        this.zoomBy(gap([...fingers.values()]) / (gap(before) || 1));
      } else if (e.shiftKey || e.buttons === 4) {
        this.pan((e.clientX - last.x) / canvas.clientWidth * 2, -(e.clientY - last.y) / canvas.clientHeight * 2);
      } else this.turnBy(e.clientX - last.x, e.pointerType === 'mouse' ? e.clientY - last.y : 0);
      last = { x: e.clientX, y: e.clientY };
      return undefined;
    });
    ['pointerup', 'pointercancel'].forEach((type) => canvas.addEventListener(type, (e) => { fingers.delete(e.pointerId); if (fingers.size === 0) last = null; }));
    canvas.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !e.metaKey) return; // leave normal scrolling alone
      e.preventDefault();
      this.zoomBy(Math.exp(-e.deltaY * 0.01));
    }, { passive: false });
    canvas.addEventListener('keydown', (e) => {
      const turn = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 25], ArrowDown: [0, -25] }[e.key];
      const zoom = { '+': 1.2, '=': 1.2, '-': 1 / 1.2 }[e.key];
      if (!turn && !zoom) return;
      e.preventDefault();
      e.stopPropagation(); // the arrow keys also change chapters elsewhere on the page
      if (turn) this.turnBy(...turn);
      else this.zoomBy(zoom);
    });
    new ResizeObserver(() => { this.view.resize(); this.wake(); }).observe(canvas.parentElement);
    window.addEventListener('clearpath-settings', () => this.applyQuality());
    if (hasFinePointer()) window.addEventListener('pointermove', () => this.wake(), { passive: true });
  }

  pan(x, y) {
    const { view } = this;
    view.pan = [clamp(view.pan[0] + x, -1.2, 1.2), clamp(view.pan[1] + y, -1.2, 1.2)];
    this.wake();
  }

  // A copy of just the building, without the room behind it.
  picture() {
    const { view } = this;
    view.room = false;
    view.draw(performance.now());
    const copy = new OffscreenCanvas(this.canvas.width, this.canvas.height);
    copy.getContext('2d').drawImage(this.canvas, 0, 0);
    view.room = true;
    return copy;
  }
}
