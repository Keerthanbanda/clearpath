// The miniature without live 3D: pictures of the real model, taken ahead of time by
// tools/miniature/pictures.js. Moving through them quickly looks like the model
// turning. MiniatureStage uses this in place of MiniatureView, and the page says so.
import { cameraFor } from './miniature-camera.js';
import { isStill } from './motion-setting.js';
import { portion } from './math.js';
import { BUILD_STEPS, CENTER, OFFLINE_PICTURES, OPENING, PICTURE, SETS, SHARP, between, fadeBetween, nameOf, nearest, poseOf, range, sharesOf, stepsAround } from './picture-sets.js';
import { project } from './view3d-math.js';

const FOLDER = new URL('../models/miniature/', import.meta.url);
const SOFT_EDGE = 0.07;
const AT_ONCE = 2; // downloads, so other pages and files never wait behind these
const GIVE_UP = 12; // missing pictures before we stop asking for more
const PATIENCE = 12000; // milliseconds to wait for the first picture
const AHEAD = 0.75; // radians to either side that are fetched before they're needed
const FADE = 190; // milliseconds from one picture to the next

export class MiniaturePictures {
  static async open(canvas, onProgress = () => {}) {
    const view = new MiniaturePictures(canvas);
    const first = [OPENING, 'room-morning', 'room-evening'];
    let done = 0;
    const slow = new Promise((_, fail) => { setTimeout(() => fail(new Error('The pictures took too long to load')), PATIENCE); });
    await Promise.race([slow, Promise.all(first.map((name) => view.load(name).then(() => { done += 1; onProgress(done / first.length); })))]);
    view.resize();
    view.loadMore();
    return view;
  }

  constructor(canvas) {
    const page = canvas.getContext('2d');
    if (!page) throw new Error('The miniature pictures need a canvas');
    Object.assign(this, {
      canvas, page, turn: CENTER, tilt: PICTURE.tilt, zoom: 1, pan: [0, 0], nudge: [0, 0], frame: [0, 0], fit: [0.94, 0.86], build: 1,
      look: { paper: 0, clay: 0, clear: 0, explode: 0, cut: 0, lines: 0 }, light: { sky: 1 }, spot: { x: 0.5, y: 0.5, power: 0 }, room: true,
      isPictures: true, mixer: document.createElement('canvas'), pictures: new Map(), asked: new Set(), loading: 0, missing: 0, shown: [], before: [], since: 0,
      arriving: new Map(), leaving: false,
    });
    window.addEventListener('clearpath-leaving', () => this.stopLoading());
    window.addEventListener('pageshow', ({ persisted }) => { if (persisted) this.carryOn(); });
    window.addEventListener('clearpath-staying', () => this.carryOn());
  }

  // Someone clicked a link. The next page gets the whole connection.
  stopLoading() {
    this.leaving = true;
    this.arriving.forEach((image, name) => {
      image.onerror = null;
      image.removeAttribute('src');
      this.asked.delete(name);
    });
    this.arriving.clear();
    this.loading = 0;
  }

  carryOn() {
    if (!this.leaving) return;
    this.leaving = false;
    this.loadMore();
  }

  load(name, urgent = true) {
    this.asked.add(name);
    return new Promise((done, fail) => {
      const image = new Image();
      if (!urgent) {
        image.fetchPriority = 'low';
        this.arriving.set(name, image);
      }
      image.onload = () => { this.arriving.delete(name); this.pictures.set(name, image); this.onPicture?.(); done(image); };
      image.onerror = () => { this.arriving.delete(name); fail(new Error(`The picture ${name} could not be loaded`)); };
      image.src = new URL(`${name}.webp`, FOLDER);
    });
  }

  // The most useful picture we haven't asked for yet: one of every style, then the
  // pictures close to this view, then the building steps. The rest wait until they're near.
  nextWanted() {
    const fresh = (name) => !this.asked.has(name);
    const close = (set) => SETS[set].map((at, i) => ({ name: nameOf(set, i), far: between(at, this.turn) }))
      .filter(({ name, far }) => far < AHEAD && fresh(name)).sort((a, b) => a.far - b.far)[0]?.name;
    return [SHARP.name, ...OFFLINE_PICTURES].find(fresh) ?? sharesOf(this.look, this.light, this.tilt).map(([set]) => close(set)).find(Boolean)
      ?? range(BUILD_STEPS, (i) => nameOf('build', i)).filter(fresh).sort((a, b) => (Number(a.slice(-2)) % 3) - (Number(b.slice(-2)) % 3))[0];
  }

  loadMore() {
    while (!this.leaving && this.loading < AT_ONCE && this.missing < GIVE_UP) {
      const name = this.nextWanted();
      if (!name) return;
      this.loading += 1;
      this.load(name, false).catch(() => {
        this.missing += 1;
        if (this.missing === GIVE_UP) console.warn('Some pictures of the campus didn’t load, so it turns less smoothly.');
      }).finally(() => { this.loading -= 1; this.loadMore(); });
    }
  }

  resize() {
    const box = this.canvas.parentElement?.getBoundingClientRect();
    if (!box?.width || !box.height) return;
    this.setSize(box.width, box.height, Math.min(devicePixelRatio || 1, 2));
  }

  setSize(width, height, ratio) {
    this.ratio = ratio;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
  }

  layer(set, i, share) {
    const name = nameOf(set, i);
    return { name, share, explode: set === 'explode' ? 1 : 0, ...poseOf(set, i) };
  }

  // The pictures that belong to this moment, each with its share.
  chosen() {
    const ready = (name) => this.pictures.has(name);
    const steps = this.build < 1 ? stepsAround(this.build, ready) : [];
    if (steps.length) return steps.map(({ i, share }) => this.layer('build', i, share));
    const chosen = sharesOf(this.look, this.light, this.tilt).flatMap(([set, share]) => {
      const spot = nearest(set, this.turn, ready);
      return spot ? [this.layer(set, spot.i, share)] : [];
    });
    return chosen.length ? chosen : [this.layer('studio', 0, 1)];
  }

  // A new picture fades in over the one before it instead of jumping.
  layersNow(now) {
    const wanted = this.chosen();
    const names = (layers) => layers.map(({ name }) => name).join();
    if (names(wanted) !== names(this.shown)) {
      this.before = this.shown;
      this.since = this.shown.length ? now : -FADE;
      this.loadMore();
    }
    this.shown = wanted;
    const share = isStill() ? 1 : portion(now - this.since, 0, FADE);
    this.changing = share < 1;
    return fadeBetween(this.before, wanted, share);
  }

  // Where the picture goes so the building is as big as the live one would be.
  place({ tilt, explode, fit: photographed }) {
    const { canvas: { width, height }, zoom, frame, pan, nudge, fit, look } = this;
    const wanted = cameraFor({ turn: 0, tilt, zoom, fit, explode: look.explode, aspect: width / height }).away;
    const taken = cameraFor({ turn: 0, tilt, fit: photographed, explode, aspect: PICTURE.width / PICTURE.height }).away;
    const size = (height / wanted) / (PICTURE.height / taken);
    const [w, h] = [PICTURE.width * size, PICTURE.height * size];
    return { x: (width * (1 + frame[0] + pan[0] + nudge[0]) - w) / 2, y: (height * (1 - frame[1] - pan[1] - nudge[1]) - h) / 2, w, h };
  }

  imageOf(name) {
    return (name === SHARP.of && this.pictures.get(SHARP.name)) || this.pictures.get(name);
  }

  drawRoom() {
    const { page, canvas: { width, height }, nudge } = this;
    const [spareX, spareY] = [width * 0.02, height * 0.02]; // so moving it never shows an edge
    const place = [-spareX - nudge[0] * width * 0.25, -spareY + nudge[1] * height * 0.25, width + spareX * 2, height + spareY * 2];
    [['room-morning', 1], ['room-evening', portion(1 - this.light.sky, 0, 0.7)]].forEach(([name, share]) => {
      page.globalAlpha = share;
      page.drawImage(this.pictures.get(name), ...place);
    });
    page.globalAlpha = 1;
  }

  draw() {
    const { page, canvas: { width, height }, mixer } = this;
    if (!width) return;
    page.clearRect(0, 0, width, height);
    if (this.room) this.drawRoom();
    this.changing = false;
    if (this.hidden) return; // its pieces are flying across the page instead
    const layers = this.layersNow(performance.now());
    const places = layers.map((layer) => this.place(layer));
    if (mixer.width !== width || mixer.height !== height) Object.assign(mixer, { width, height });
    const c = mixer.getContext('2d');
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, width, height);
    c.globalCompositeOperation = 'lighter'; // so two half pictures make one whole one
    c.imageSmoothingQuality = 'high';
    layers.forEach(({ name, share }, i) => { const { x, y, w, h } = places[i]; c.globalAlpha = share; c.drawImage(this.imageOf(name), x, y, w, h); });
    this.softenEdges(c, places.reduce((small, place) => (place.w < small.w ? place : small)));
    page.drawImage(mixer, 0, 0);
  }

  // The shadow runs past the edge of a picture, so fade it out before it gets there.
  softenEdges(c, { x, y, w, h }) {
    const { width, height } = this.canvas;
    Object.assign(c, { globalAlpha: 1, globalCompositeOperation: 'destination-in' });
    const fade = (paint, stops) => {
      stops.forEach(([at, alpha]) => paint.addColorStop(at, `rgba(0, 0, 0, ${alpha})`));
      c.fillStyle = paint;
      c.fillRect(0, 0, width, height);
    };
    fade(c.createLinearGradient(x, 0, x + w, 0), [[0, 0], [SOFT_EDGE, 1], [1 - SOFT_EDGE, 1], [1, 0]]);
    fade(c.createLinearGradient(0, y, 0, y + h), [[0, 1], [1 - SOFT_EDGE, 1], [1, 0]]);
  }

  toScreen(point) {
    const { canvas: { width, height }, zoom, frame, pan, nudge, fit, look } = this;
    const { turn = CENTER, tilt = PICTURE.tilt } = this.shown.at(-1) ?? {};
    const { camera } = cameraFor({ turn, tilt, zoom, frame, pan: pan.map((v, i) => v + nudge[i]), fit, explode: look.explode, aspect: width / height });
    const p = project(camera, point);
    return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
  }
}
