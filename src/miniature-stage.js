// Moves the miniature between views: camera, viewing style, light and assembly all
// glide to wherever they are asked to go. Shared by the home page and Model Explorer.
import { clamp, mix, pointer, start } from './fx.js';
import { allows, hasFinePointer, isStill, quality, settings } from './motion-setting.js';
import { TOO_SLOW, canUseWebGL2, graphicsKind, wantsLiveAnyway } from './gl.js';
import { MiniaturePictures } from './miniature-pictures.js';
import { MiniatureView } from './miniature-view.js';
import { lookWithLayers, usualLayers } from './model-layers.js';
import { ORIGINAL, blendFinish, campusFinish } from './model-materials.js';
import { STYLES, lookOf } from './view-styles.js';

export const LIGHTS = {
  morning: { name: 'Morning', light: { sun: 1, warmth: 0.55, sky: 1, lamps: 0.95, angle: 0, dapple: 1.15 } },
  noon: { name: 'Midday', light: { sun: 1.15, warmth: 0.05, sky: 1.12, lamps: 0.25, angle: 0.75, dapple: 0.55 } },
  evening: { name: 'Evening', light: { sun: 0.2, warmth: 0.8, sky: 0.3, lamps: 3.4, angle: -0.5, dapple: 1.1 } },
};
const GLIDE = 3.4; // higher gets there faster
const LED_GLIDE = 11; // the scroll position is already smooth, so stay close to it
const RESTING = Object.freeze({ turn: 0, tilt: 0, zoom: 1, style: null, light: null });
const CAMERA = ['turn', 'tilt', 'zoom'];
const [LOWEST, HIGHEST] = [0.03, 1.36];
const BUILD_SECONDS = 4.2;
const SHARPNESS = { low: 1, medium: 1.5, high: 2 };

const CLOSEST = { live: 4, pictures: 1.7 }; // zooming further would only blur a picture
const PARALLAX = [0.035, 0.02];

// The live model, or pictures of it when live 3D is missing, broken or too slow here.
// `why` is what the page tells the visitor. `milliseconds` and `problem` are for the
// graphics check in Settings.
async function openView(canvas, onProgress) {
  const { campus } = settings();
  const insists = campus === 'live' || wantsLiveAnyway();
  const wanted = campus !== 'pictures' && (canUseWebGL2() || (insists && graphicsKind() === 'software'));
  let why = campus === 'pictures' ? 'chosen' : graphicsKind() === 'software' ? 'slow' : 'none';
  let [free, milliseconds, problem] = [canvas, null, null];
  if (wanted) {
    try {
      const view = await MiniatureView.open(canvas, onProgress);
      milliseconds = await view.timeOnePicture();
      if (insists || milliseconds < TOO_SLOW) return Object.assign(view, { milliseconds });
      why = 'slow';
      view.gl.getExtension('WEBGL_lose_context')?.loseContext();
    } catch (error) {
      console.warn(`Showing pictures of the campus instead. ${error.message}`);
      why = 'failed';
      problem = error.message;
    }
    // A canvas that has been used for 3D can't show pictures, so a new one takes its place.
    free = canvas.cloneNode();
    free.style.visibility = '';
    canvas.replaceWith(free);
  }
  return Object.assign(await MiniaturePictures.open(free, onProgress), { why, milliseconds, problem });
}

export class MiniatureStage {
  static async open(canvas, options = {}) {
    const stage = new MiniatureStage();
    Object.assign(stage, { canvas, orbiting: false, painted: false, sway: options.sway ?? true, onFrame: options.onFrame });
    Object.assign(stage, { led: false, paused: false, hand: RESTING, hold: 0, calm: 1 });
    stage.view = await openView(canvas, options.onProgress);
    stage.canvas = stage.view.canvas;
    stage.view.onPicture = () => stage.wake(); // one more picture arrived
    stage.goal = { turn: -0.12, tilt: 0.12, zoom: 1, frame: [0, 0], fit: [0.94, 0.88], build: 1, style: 'studio', light: 'morning' };
    stage.layers = usualLayers({ roof: 1 });
    stage.finish = campusFinish(ORIGINAL);
    stage.view.finish = stage.finish;
    stage.applyQuality();
    stage.listen();
    return stage;
  }

  // Pictures can't be tilted, and there are none in midday light.
  get canTilt() { return !this.view.isPictures; }

  get lights() { return Object.keys(LIGHTS).filter((name) => this.canTilt || name !== 'noon'); }

  get closest() { return this.view.isPictures ? CLOSEST.pictures : CLOSEST.live; }

  // Which parts are showing, from 0 to 1 each. Only live 3D can take a model apart.
  setLayers(layers) {
    this.layers = layers;
    if (isStill() && this.canTilt) this.view.layers = { ...layers };
    this.wake();
  }

  // Show the campus in another material from the Material Studio. Pictures can't change.
  setMaterial(material, { now = isStill() } = {}) {
    this.finish = campusFinish(material);
    if (now) this.view.finish = this.finish;
    this.wake();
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
    this.pose(this.wanted());
    this.rebuilding = false;
    this.calm = 0;
  }

  pose({ turn, tilt, zoom, frame, fit, build, look, light }) {
    Object.assign(this.view, { turn, tilt, zoom, frame: [...frame], fit: [...fit], build, look: { ...look }, light: { ...light } });
  }

  // The goal, plus whatever the visitor changed by hand. `hold` fades the hand out.
  wanted(goal = this.goal, hold = this.hold) {
    const { hand } = this;
    const byHand = hold > 0.5;
    const style = (byHand && hand.style) || goal.style;
    return {
      ...goal,
      turn: goal.turn + hand.turn * hold,
      tilt: clamp(STYLES[style].tilt ?? goal.tilt + hand.tilt * hold, LOWEST, HIGHEST),
      zoom: Math.min(goal.zoom * hand.zoom ** hold, this.closest),
      look: this.withFinish(lookWithLayers(byHand && hand.style ? STYLES[hand.style].look : goal.look ?? lookOf(goal.style), this.layers)),
      light: LIGHTS[byHand && hand.light]?.light ?? goal.glow ?? LIGHTS[goal.light].light,
    };
  }

  withFinish(look) {
    return this.finish.clear ? { ...look, clear: Math.max(look.clear, this.finish.clear) } : look;
  }

  letGo() {
    this.orbiting = false;
    this.hand = RESTING;
    this.view.pan = [0, 0];
    this.wake();
  }

  get goalTilt() {
    return STYLES[this.goal.style].tilt ?? this.goal.tilt;
  }

  rebuild() {
    if (allows('assembly')) this.view.build = 0;
    this.rebuilding = true;
    this.go({ build: 1 });
  }

  wake() {
    this.painted = false;
    this.frame ??= (elapsed, now) => this.step(elapsed, now);
    start(this.frame);
  }

  // Holds everything still, for example while a presentation is paused.
  freeze(on) {
    if (on === Boolean(this.frozen)) return;
    this.frozen = on;
    this.wake();
  }

  step(elapsed, clock) {
    if (!this.canvas.isConnected || this.paused) return false;
    if (!this.frozen) this.time = clock;
    const now = this.time ?? clock;
    const { view } = this;
    if (this.orbiting && !isStill()) this.turnFor(elapsed * 0.32);
    const goal = this.wanted();
    const share = 1 - Math.exp(-(this.led ? LED_GLIDE : GLIDE) * elapsed);
    let gap = 0;
    const glide = (from, to) => { gap = Math.max(gap, Math.abs(to - from)); return Math.abs(to - from) < 0.0005 ? to : mix(from, to, share); };
    CAMERA.forEach((name) => { view[name] = glide(view[name], goal[name]); });
    ['frame', 'fit'].forEach((name) => { view[name] = view[name].map((v, i) => glide(v, goal[name][i])); });
    view.look = Object.fromEntries(Object.entries(view.look).map(([name, v]) => [name, glide(v, goal.look[name])]));
    view.light = Object.fromEntries(Object.entries(view.light).map(([name, v]) => [name, glide(v, goal.light[name])]));
    if (view.finish !== this.finish) {
      view.finish = blendFinish(view.finish, this.finish, share);
      gap = 1;
    }
    if (view.layers) view.layers = Object.fromEntries(Object.entries(view.layers).map(([name, v]) => [name, glide(v, this.layers[name])]));
    if (this.led && !this.rebuilding) view.build = glide(view.build, goal.build);
    else if (view.build !== goal.build) {
      const most = elapsed / BUILD_SECONDS;
      view.build += clamp(goal.build - view.build, -most * 2, goal.build === 1 ? most : most * 2);
      gap = 1;
    } else this.rebuilding = false;
    const alive = !this.frozen && allows('ambient') && quality() !== 'low' && !view.isPictures;
    // The camera drifts a little on its own, and a little with the pointer.
    const { turn, tilt } = view;
    this.calm = mix(this.calm, 1, share * 0.25); // the drift comes back slowly after a cut
    const follows = this.sway && !this.frozen && allows('ambient') && quality() !== 'low';
    if (follows) {
      const inside = pointer.mouse ? [(pointer.x / innerWidth - 0.5), (pointer.y / innerHeight - 0.5)] : [0, 0];
      this.follow = (this.follow ?? [0, 0]).map((v, i) => glide(v, mix(v, inside[i], 0.6)));
    }
    // Pictures slide a little against the room behind them, which gives them depth.
    if (view.isPictures) view.nudge = follows ? [-this.follow[0] * PARALLAX[0], this.follow[1] * PARALLAX[1]] : [0, 0];
    else if (follows) {
      view.turn += (Math.sin(now / 5200) * 0.012 + this.follow[0] * 0.06) * this.calm;
      view.tilt = clamp(view.tilt + (Math.sin(now / 7300) * 0.006 + this.follow[1] * 0.03) * this.calm, LOWEST, HIGHEST);
    }
    this.lightFollowsPointer(share);
    view.draw(allows('ambient') ? now : 0);
    Object.assign(view, { turn, tilt });
    this.onFrame?.(view, now);
    const busy = alive || this.orbiting || gap > 0.0005 || view.spot.power > 0.01 || view.changing;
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

  turnFor(angle) {
    if (this.led) this.hand = { ...this.hand, turn: this.hand.turn + angle };
    else this.goal = { ...this.goal, turn: this.goal.turn + angle };
  }

  zoomBy(times) {
    if (this.led) {
      this.hand = { ...this.hand, zoom: clamp(this.hand.zoom * times, 0.6, Math.min(this.closest, 3)) };
      this.wake();
    } else this.go({ zoom: clamp(this.goal.zoom * times, 0.6, this.closest) });
  }

  turnBy(dx, up) {
    const dy = this.canTilt ? up : 0;
    if (this.led) {
      this.hand = { ...this.hand, turn: this.hand.turn - dx * 0.006, tilt: clamp(this.hand.tilt + dy * 0.004, -0.4, 1.1) };
      this.wake();
      return;
    }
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
      if ((this.led || !this.canTilt) && turn?.[0] === 0) return; // up and down keep scrolling the page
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

  // A copy of just the building, without the room, as it would look at some goal.
  pictureAt(goal, size) {
    const { view } = this;
    if (size) view.setSize(size.width, size.height, size.ratio);
    const { turn, tilt, zoom, frame, fit, build, look, light, hidden, spot } = view;
    this.pose(this.wanted({ ...this.goal, ...goal }, 0));
    Object.assign(view, { room: false, hidden: false, spot: { ...spot, power: 0 } });
    view.draw(allows('ambient') ? performance.now() : 0);
    const copy = new OffscreenCanvas(this.canvas.width, this.canvas.height);
    copy.getContext('2d').drawImage(this.canvas, 0, 0);
    Object.assign(view, { turn, tilt, zoom, frame, fit, build, look, light, hidden, spot, room: true });
    if (size) view.resize();
    this.wake();
    return copy;
  }
}
