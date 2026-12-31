// The stage behind the home page. The scroll position decides where the camera
// stands and how far the model has been built.
import { clamp, mix, start } from './fx.js';
import { drawDust } from './fx-dust.js';
import { openDissolve } from './fx-dissolve.js';
import { momentAt } from './home-scroll.js';
import { allows, isStill, settings } from './motion-setting.js';
import { MiniatureStage } from './miniature-stage.js';
import { showViewStatus } from './view-status.js';

const FOLLOW = 13; // how closely the scene follows the scroll position
const CLOSE = 0.3; // pixels

export class HomeScene {
  static async open(parts, options) {
    const scene = new HomeScene(parts, options);
    scene.start();
    try {
      scene.stage = await MiniatureStage.open(parts.miniature, { onProgress: options.onProgress });
      scene.stage.led = true;
      parts.miniature = scene.stage.canvas;
      scene.dissolve = openDissolve(parts.dissolve);
      scene.fresh = true;
      scene.wake();
      parts.box.classList.add('ready');
      parts.miniature.addEventListener('webglcontextlost', () => { parts.box.classList.remove('ready'); });
      parts.miniature.addEventListener('recovered', () => parts.box.classList.add('ready'));
    } catch (error) {
      console.warn(error.message); // the still picture behind the canvas stays
      parts.box.classList.add('still-picture');
    }
    showViewStatus(parts.status, scene.stage);
    return scene;
  }

  constructor(parts, { measure, onMoment }) {
    Object.assign(this, { parts, measure, onMoment, y: scrollY, stage: null, dissolve: null, zone: null, fresh: true });
  }

  start() {
    this.frame = (elapsed) => this.step(elapsed);
    this.layout();
    window.addEventListener('scroll', () => this.wake(), { passive: true });
    window.addEventListener('resize', () => this.layout());
    window.addEventListener('clearpath-settings', () => { this.zone = null; this.wake(); });
    new ResizeObserver(() => this.layout()).observe(document.body);
  }

  layout() {
    this.zone = null;
    this.fresh = true;
    Object.assign(this, this.measure());
    this.moment = momentAt(this.y, this.marks, this.tall, { phone: this.phone });
    this.wake();
  }

  wake() { start(this.frame); }

  step(elapsed) {
    const goal = clamp(scrollY, 0, Infinity);
    this.y = isStill() || Math.abs(goal - this.y) < CLOSE ? goal : mix(this.y, goal, 1 - Math.exp(-FOLLOW * elapsed));
    const moment = momentAt(this.y, this.marks, this.tall, { phone: this.phone });
    this.moment = moment;
    this.onMoment(moment, this.y);
    this.showModel(moment, this.gather(moment));
    this.showDust(moment);
    this.fresh = false;
    return this.y !== goal;
  }

  // The school coming together from small pieces. Its picture is taken once.
  gather({ zone, covered }) {
    const { dissolve, parts } = this;
    const flying = Boolean(dissolve && zone && !covered && allows('particles') && allows('scroll'));
    parts.dissolve.hidden = !flying;
    if (!flying) { this.zone = null; return false; }
    if (this.zone !== zone.id) {
      dissolve.prepare(null, this.stage.pictureAt(zone.to), parts.box.getBoundingClientRect());
      this.zone = zone.id;
    }
    dissolve.draw(zone.share);
    return true;
  }

  // Dust is only drawn where the school is being built, and never over the words.
  showDust({ chapter, covered, built }) {
    const { stage, parts: { dust } } = this;
    const floats = Boolean(stage) && chapter === 'reveal' && !covered && allows('particles');
    dust.hidden = !floats;
    if (floats) drawDust(dust, built, (at) => stage.view.toScreen(at), Math.min(settings().intensity, 1));
  }

  showModel({ pose, covered, hold, waiting }, flying) {
    const { stage } = this;
    if (!stage) return;
    stage.paused = covered;
    if (covered) return;
    const shown = !flying && !waiting;
    const appeared = shown && stage.view.hidden;
    stage.view.hidden = !shown;
    stage.hold = hold;
    if (hold === 0) stage.letGo();
    stage.go(pose, { now: isStill() || appeared || this.fresh });
    this.parts.miniature.tabIndex = shown ? 0 : -1;
  }
}
