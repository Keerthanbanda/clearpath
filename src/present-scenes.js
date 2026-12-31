// What each part of the presentation shows. Every scene runs the real thing: the
// drill, the plan reader, the route finder and the 3D models from the app.
import { startAccess } from './home-access.js';
import { isStill } from './motion-setting.js';
import { MiniatureStage } from './miniature-stage.js';
import { createSampleSchool } from './school.js';
import { pictureOf } from './thumbnail.js';
import { drawFound, readSample } from './trace-show.js';
import { TwinView } from './twin-view.js';
import { showViewStatus } from './view-status.js';
import { STYLES } from './view-styles.js';

const $ = (id) => document.getElementById(id);
const SPEEDS = { 0: '4', 3: '12' }; // by part
const WHEELCHAIRS = 4;
const RAMP_AT = 6; // seconds into the part
const [SWEEP_FROM, SWEEP_SECONDS, BUILT_AT] = [2, 4, 7];
const DOT = 15; // picture pixels
const TOUR = [['studio', 0], ['blueprint', 3.5], ['clear', 7], ['exploded', 10.5]]; // style, seconds
const WIDE = innerWidth > 860;
const PLACE = WIDE ? { frame: [0.38, 0], fit: [0.57, 0.84] } : { frame: [0, 0.38], fit: [0.94, 0.5] };
const LAST_PLACE = WIDE ? PLACE : { frame: [0, 0.66], fit: [0.94, 0.3] }; // the last two parts have more to read

export class Scenes {
  constructor() {
    this.school = createSampleSchool();
    startAccess();
    this.steps = [...$('access-exits').querySelectorAll('input')].findLast((input) => !input.checked); // the west exit, next to the room
    this.twin = new TwinView($('twin'), $('playback'), { keys: false });
    Object.assign(this, { part: -1, into: 0, built: false });
  }

  // The big model and the plan reading arrive while the first part plays.
  async load() {
    await Promise.all([this.loadModel(), this.loadReading()]);
  }

  async loadModel() {
    try {
      this.model = await MiniatureStage.open($('miniature'));
      this.look = null; // so it's told where to stand
      this.showModel(this.part, this.into);
      this.model.arrive();
      requestAnimationFrame(() => $('show').classList.add('has-model'));
    } catch (error) {
      console.warn(error.message); // the still picture stays
    }
    showViewStatus($('view-status'), this.model);
  }

  async loadReading() {
    try {
      this.reading = await readSample();
      Object.assign($('found'), { width: this.reading.width, height: this.reading.height });
      $('built').src = pictureOf(this.reading.school, { width: 1000, height: 720 });
      await $('built').decode();
      this.built = true; // never swap the plan for a picture that isn't there yet
    } catch (error) {
      console.warn(error.message);
      $('read-result').textContent = 'The plan couldn’t be read in this browser.';
    }
  }

  // Called for every frame. `into` is how many seconds this part has been showing.
  show(part, into, playing) {
    this.into = into;
    if (part !== this.part) this.enter(part);
    this.model?.freeze(!playing);
    this.runDrill(part, playing);
    if (part === 2) this.showReading(into);
    if (part === 4 && this.steps.checked !== into >= RAMP_AT) this.steps.click();
    this.showModel(part, into);
  }

  enter(part) {
    this.cut = true; // the model is already standing right when the part appears
    this.part = part;
    $('show').classList.add('cut'); // start clean, even if this part was left halfway
    requestAnimationFrame(() => requestAnimationFrame(() => $('show').classList.remove('cut')));
    this.look = null;
    if (part !== 0 && part !== 3) return;
    $('playback').querySelector(`input[value="${SPEEDS[part]}"]`).checked = true;
    const setup = (closedExits) => ({ school: this.school, closedExits, wheelchairCount: WHEELCHAIRS });
    this.twin.prepare([setup([]), setup(part === 3 ? ['main'] : [])]);
    this.twin.share(part === 3 ? 50 : 100);
  }

  runDrill(part, playing) {
    const wanted = playing && (part === 0 || part === 3) && !this.twin.done;
    if (this.twin.playing !== wanted) this.twin.toggle();
  }

  showReading(into) {
    const { reading } = this;
    if (!reading) return;
    const share = isStill() ? 1 : Math.min(Math.max((into - SWEEP_FROM) / SWEEP_SECONDS, 0), 1);
    if (share !== this.swept) drawFound($('found'), reading, share, DOT);
    this.swept = share;
    $('show').classList.toggle('is-built', this.built && (isStill() || into >= BUILT_AT));
    if (share < 1) $('read-result').textContent = 'Reading a made-up plan in this browser.';
    else $('read-result').textContent = `Found ${reading.rooms} rooms, ${reading.found.doors.length} doors and ${reading.found.exits.length} exits in ${(reading.milliseconds / 1000).toFixed(2)} seconds.`;
  }

  showModel(part, into) {
    const style = part === 1 ? TOUR.findLast(([, from]) => into >= from)[0] : part === 5 ? 'blueprint' : 'studio';
    const look = `${part}-${style}`;
    if (look === this.look) return;
    this.look = look;
    if (part === 1) $('style-name').textContent = `${STYLES[style].name}. ${STYLES[style].about}.`;
    if (!this.model) return;
    this.model.paused = ![1, 5, 6].includes(part);
    const turn = part === 1 ? -0.3 + TOUR.findIndex(([name]) => name === style) * 0.22 : part === 5 ? 0.3 : -0.08;
    this.model.go({ ...(part >= 5 ? LAST_PLACE : PLACE), style, turn, tilt: part === 5 ? 0.5 : 0.2, light: part === 6 ? 'evening' : 'morning', build: 1 });
    if (this.cut) this.model.arrive();
    this.cut = false;
  }
}
