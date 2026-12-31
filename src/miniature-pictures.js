// The miniature without a graphics card: pictures of the real 3D model, taken ahead
// of time by tools/miniature/pictures.js. Moving through them quickly looks like the
// model turning. MiniatureStage uses this in place of MiniatureView.
import { cameraFor } from './miniature-camera.js';
import { project } from './view3d-math.js';

const FOLDER = new URL('../models/miniature/', import.meta.url);
export const PICTURE = { width: 1280, height: 800, tilt: 0.22, fit: [0.9, 0.84] };
export const BUILD_STEPS = 16;
const SOFT_EDGE = 0.07;
const CENTER = -0.12; // the turn the page opens with
const AT_ONCE = 4; // downloads
const GIVE_UP = 12; // missing pictures before we stop asking for more
const PATIENCE = 12000; // milliseconds to wait for the first picture
const range = (count, at) => Array.from({ length: count }, (_, i) => at(i));
const arc = range(9, (i) => CENTER + (i - 4) * 0.13);
// Which turns each set was photographed from. More where the page moves the most.
export const SETS = {
  studio: [...range(17, (i) => CENTER + (i - 8) * 0.0875), ...range(22, (i) => CENTER + 0.7 + 0.2217 * (i + 1))],
  evening: arc, paper: arc, clay: arc, clear: arc, cut: arc, explode: arc,
};
export const nameOf = (set, i) => `${set}-${String(i).padStart(2, '0')}`;
// One of each kind, so every viewing style still works without a connection.
export const OFFLINE_PICTURES = ['room-morning', 'room-evening', ...Object.keys(SETS).map((set) => nameOf(set, set === 'studio' ? 8 : 4))];
const wholeTurn = Math.PI * 2;
const between = (a, b) => Math.abs(((((a - b + Math.PI) % wholeTurn) + wholeTurn) % wholeTurn) - Math.PI);

// How much of each set belongs in the picture. The shares always add up to 1.
export function sharesOf(look, light) {
  const evening = Math.min(Math.max((1 - light.sky) / 0.7, 0), 1);
  const styled = ['paper', 'clay', 'clear', 'cut', 'explode'].map((name) => [name, look[name]]).filter(([, share]) => share > 0.01);
  const total = Math.max(styled.reduce((sum, [, share]) => sum + share, 0), 1);
  const plain = 1 - styled.reduce((sum, [, share]) => sum + share / total, 0);
  return [['studio', plain * (1 - evening)], ['evening', plain * evening], ...styled.map(([name, share]) => [name, share / total])].filter(([, share]) => share > 0.01);
}

export function nearest(set, turn, ready = () => true) {
  return SETS[set].map((at, i) => ({ i, at, far: between(at, turn) })).filter(({ i }) => ready(nameOf(set, i))).sort((a, b) => a.far - b.far)[0];
}

export class MiniaturePictures {
  static async open(canvas, onProgress = () => {}) {
    const view = new MiniaturePictures(canvas);
    const first = [nameOf('studio', 8), 'room-morning', 'room-evening'];
    let done = 0;
    const slow = new Promise((_, fail) => { setTimeout(() => fail(new Error('The pictures took too long to load')), PATIENCE); });
    await Promise.race([slow, Promise.all(first.map((name) => view.load(name).then(() => { done += 1; onProgress(done / first.length); })))]);
    view.resize();
    view.loadRest();
    return view;
  }

  constructor(canvas) {
    const page = canvas.getContext('2d');
    if (!page) throw new Error('The miniature pictures need a canvas');
    Object.assign(this, {
      canvas, page, turn: CENTER, tilt: 0.22, zoom: 1, pan: [0, 0], frame: [0, 0], fit: [0.94, 0.86], build: 1, pictures: new Map(),
      look: { paper: 0, clay: 0, clear: 0, explode: 0, cut: 0, lines: 0 }, light: { sky: 1 }, spot: { x: 0.5, y: 0.5, power: 0 }, room: true,
      isPictures: true, mixer: document.createElement('canvas'),
    });
  }

  load(name) {
    return new Promise((done, fail) => {
      const image = new Image();
      image.onload = () => { this.pictures.set(name, image); this.onPicture?.(); done(image); };
      image.onerror = () => fail(new Error(`The picture ${name} could not be loaded`));
      image.src = new URL(`${name}.webp`, FOLDER);
    });
  }

  // Everything else arrives a few at a time: every third picture first, then the gaps.
  async loadRest() {
    const first = (name) => (OFFLINE_PICTURES.includes(name) ? -1 : 0);
    let missing = 0;
    const names = [...Object.entries(SETS).flatMap(([set, turns]) => turns.map((_, i) => [nameOf(set, i), i % 3])),
      ...range(BUILD_STEPS, (i) => [nameOf('build', i), i % 3])]
      .filter(([name]) => !this.pictures.has(name)).sort((a, b) => first(a[0]) - first(b[0]) || a[1] - b[1]).map(([name]) => name);
    const worker = async () => {
      while (names.length && missing < GIVE_UP) await this.load(names.shift()).catch(() => { missing += 1; });
    };
    await Promise.all(range(AT_ONCE, worker));
    if (missing > 0) console.warn('Some pictures of the campus didn’t load, so it turns less smoothly.');
  }

  resize() {
    const box = this.canvas.parentElement?.getBoundingClientRect();
    if (!box?.width || !box.height) return;
    this.ratio = Math.min(devicePixelRatio || 1, 1.25); // more would only enlarge the pictures
    this.canvas.width = Math.round(box.width * this.ratio);
    this.canvas.height = Math.round(box.height * this.ratio);
  }

  // The pictures to blend, each with its share.
  chosen() {
    const ready = (name) => this.pictures.has(name);
    if (this.build < 1) {
      const wanted = Math.round(this.build * (BUILD_STEPS - 1));
      const near = range(BUILD_STEPS, (i) => i).filter((i) => ready(nameOf('build', i))).sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted))[0];
      if (near !== undefined) return [{ image: this.pictures.get(nameOf('build', near)), share: 1, turn: CENTER, explode: 0 }];
    }
    const chosen = sharesOf(this.look, this.light).flatMap(([set, share]) => {
      const spot = nearest(set, this.turn, ready);
      return spot ? [{ image: this.pictures.get(nameOf(set, spot.i)), share, turn: spot.at, explode: set === 'explode' ? 1 : 0 }] : [];
    });
    return chosen.length ? chosen : [{ image: this.pictures.get(nameOf('studio', 8)), share: 1, turn: CENTER, explode: 0 }];
  }

  // Where the picture goes so the building is as big as the live one would be.
  place(explode) {
    const { canvas: { width, height }, zoom, frame, pan, fit, look } = this;
    const wanted = cameraFor({ turn: 0, tilt: PICTURE.tilt, zoom, fit, explode: look.explode, aspect: width / height }).away;
    const taken = cameraFor({ turn: 0, tilt: PICTURE.tilt, fit: PICTURE.fit, explode, aspect: PICTURE.width / PICTURE.height }).away;
    const size = (height / wanted) / (PICTURE.height / taken);
    const [w, h] = [PICTURE.width * size, PICTURE.height * size];
    return { x: (width * (1 + frame[0] + pan[0]) - w) / 2, y: (height * (1 - frame[1] - pan[1]) - h) / 2, w, h };
  }

  draw() {
    const { page, canvas: { width, height }, mixer } = this;
    if (!width) return;
    page.clearRect(0, 0, width, height);
    if (this.room) {
      const evening = Math.min(Math.max((1 - this.light.sky) / 0.7, 0), 1);
      [['room-morning', 1], ['room-evening', evening]].forEach(([name, share]) => {
        page.globalAlpha = share;
        page.drawImage(this.pictures.get(name), 0, 0, width, height);
      });
      page.globalAlpha = 1;
    }
    if (this.hidden) return; // its pieces are flying across the page instead
    const layers = this.chosen();
    this.shownTurn = layers.at(-1).turn;
    const places = layers.map(({ explode }) => this.place(explode));
    Object.assign(mixer, { width, height });
    const c = mixer.getContext('2d');
    c.globalCompositeOperation = 'lighter'; // so two half pictures make one whole one
    layers.forEach(({ image, share }, i) => { const { x, y, w, h } = places[i]; c.globalAlpha = share; c.drawImage(image, x, y, w, h); });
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
    const { canvas: { width, height }, zoom, frame, pan, fit, look } = this;
    const { camera } = cameraFor({ turn: this.shownTurn ?? CENTER, tilt: PICTURE.tilt, zoom, frame, pan, fit, explode: look.explode, aspect: width / height });
    const p = project(camera, point);
    return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
  }
}
