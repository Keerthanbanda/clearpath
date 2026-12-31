// The stage behind the home page. The scroll position decides which model is on it,
// where the camera stands and how far the particles have traveled.
import { clamp, mix, start } from './fx.js';
import { openDissolve } from './fx-dissolve.js';
import { HomeSchool } from './home-school.js';
import { momentAt } from './home-scroll.js';
import { allows, isStill } from './motion-setting.js';
import { MiniatureStage } from './miniature-stage.js';

const FOLLOW = 13; // how closely the scene follows the scroll position
const CLOSE = 0.3; // pixels
const HALF = 0.5;

export class HomeScene {
  static async open(parts, options) {
    const scene = new HomeScene(parts, options);
    scene.start();
    try {
      scene.stage = await MiniatureStage.open(parts.miniature, { onProgress: options.onProgress, onFrame: options.onMiniature });
      scene.stage.led = true;
      scene.dissolve = openDissolve(parts.dissolve);
      scene.fresh = true;
      scene.wake();
      parts.box.classList.add('ready');
      parts.box.classList.toggle('pictures', Boolean(scene.stage.view.isPictures));
      parts.miniature.addEventListener('webglcontextlost', () => { parts.box.classList.remove('ready'); });
      parts.miniature.addEventListener('recovered', () => parts.box.classList.add('ready'));
    } catch (error) {
      console.warn(error.message); // the still picture behind the canvas stays
      parts.box.classList.add('still-picture');
    }
    return scene;
  }

  constructor(parts, { measure, onMoment }) {
    Object.assign(this, { parts, measure, onMoment, y: scrollY, stage: null, dissolve: null, zone: null, school: null, fresh: true });
  }

  start() {
    this.frame = (elapsed, now) => this.step(elapsed, now);
    this.layout();
    window.addEventListener('scroll', () => this.wake(), { passive: true });
    window.addEventListener('resize', () => this.layout());
    window.addEventListener('clearpath-settings', () => { this.zone = null; this.wake(); });
    new ResizeObserver(() => this.layout()).observe(document.body);
  }

  layout() {
    this.zone = null;
    this.fresh = true;
    const measured = this.measure();
    Object.assign(this, measured);
    this.moment = momentAt(this.y, this.marks, this.tall, { phone: this.phone });
    this.school?.view.resize();
    this.wake();
  }

  wake() { start(this.frame); }

  // The practice school is only built once someone gets close to it.
  openSchool() {
    const { school: box, schoolCanvas, schoolLabels } = this.parts;
    box.hidden = false;
    this.school = new HomeSchool(box, schoolCanvas, schoolLabels);
    this.onSchool?.(this.school);
    return this.school;
  }

  get active() { return this.moment?.actor === 'school' ? this.school : this.stage; }

  step(elapsed, now) {
    const goal = clamp(scrollY, 0, Infinity);
    const far = Math.abs(goal - this.y);
    this.y = isStill() || far < CLOSE ? goal : mix(this.y, goal, 1 - Math.exp(-FOLLOW * elapsed));
    const settled = this.y === goal;
    const moment = momentAt(this.y, this.marks, this.tall, { phone: this.phone });
    this.moment = moment;
    this.onMoment(moment, this.y);
    if ((moment.actor === 'school' || moment.zone?.to.school || moment.chapter === 'create') && !this.school) this.openSchool();
    const flying = this.fly(moment);
    // Without particles, the middle of a change is where one model replaces the other.
    const landed = !flying && moment.zone?.share > HALF && moment.zone.to.school;
    const actor = flying ? null : landed ? 'school' : moment.actor;
    this.showMiniature(moment, !moment.covered && actor === 'miniature' && !moment.waiting && !(moment.zone?.from === null && moment.zone.share < 0.02));
    const schoolBusy = this.showSchool(landed ? { ...moment, school: moment.zone.to.school } : moment, !moment.covered && actor === 'school', elapsed, now);
    this.fresh = false;
    return !settled || schoolBusy;
  }

  // Tiles between two pictures. The pictures are taken once, on the way in.
  fly({ zone, covered }) {
    const { dissolve, parts } = this;
    const flying = Boolean(dissolve && zone && !covered && allows('pages') && allows('scroll'));
    parts.dissolve.hidden = !flying;
    if (!flying) { this.zone = null; return false; }
    if (this.zone !== zone.id) {
      const box = parts.box.getBoundingClientRect();
      dissolve.prepare(this.picture(zone.from), this.picture(zone.to), box);
      this.zone = zone.id;
    }
    dissolve.draw(zone.share);
    return true;
  }

  picture(who) {
    if (!who) return null;
    if (who.miniature) return this.stage.pictureAt(who.miniature);
    this.parts.school.style.visibility = 'hidden';
    return this.school.pictureAt(who.school);
  }

  showMiniature({ miniature, covered, hold }, shown) {
    const { stage } = this;
    if (!stage) return;
    stage.paused = covered;
    if (covered) return;
    const appeared = shown && stage.view.hidden;
    stage.view.hidden = !shown;
    stage.hold = hold;
    if (hold === 0 && !shown) stage.letGo();
    // While the school is on stage, only the room and its light are drawn here.
    stage.go(miniature ?? { build: 1 }, { now: isStill() || appeared || this.fresh });
    this.parts.miniature.tabIndex = shown ? 0 : -1;
  }

  showSchool({ school: pose, hold }, shown, elapsed, now) {
    const { school, parts } = this;
    if (!school) return false;
    const appeared = shown && parts.school.style.visibility !== 'visible';
    parts.school.style.visibility = shown ? 'visible' : 'hidden';
    if (!shown || !pose) { school.playing = false; return false; }
    school.pose(pose, hold, elapsed, { exact: appeared || this.fresh });
    school.draw(elapsed, now);
    return school.busy;
  }
}
