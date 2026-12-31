// The same 3D buildings, for browsers where the graphics card is switched off.
// It keeps Renderer3D's camera, controls and model, but fills every face on an
// ordinary 2D canvas, from the farthest to the nearest.
import { WALL } from './school.js';
import { NUMBERS_PER_ITEM, canUseWebGL2 } from './gl.js';
import { isGlass } from './building-items.js';
import { COLORS, KINDS, splitKind } from './materials.js';
import { mergeCells } from './model3d.js';
import { Renderer3D } from './renderer3d.js';

const MOST_PIXELS = 1.5; // canvas pixels per page pixel; more is slow without a graphics card
const NEAR = 0.3;
const SKIN_FRONT = 0.6; // cells; how much nearer the outside counts than the wall behind it
const PIECE = 5; // cells; long walls are cut up so people can stand in front of one end
const LINE = [18, 47, 33];
const SHADE = 'rgb(70 52 34 / 0.2)';
const HEAT_SPREAD = 2.6; // cells
// Each face: which way it points, and its corners (0 is the low side, 1 the high side).
const FACES = [
  { normal: [0, 1, 0], corners: [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]] },
  { normal: [0, 0, 1], corners: [[0, 1, 1], [1, 1, 1], [1, 0, 1], [0, 0, 1]] },
  { normal: [0, 0, -1], corners: [[1, 1, 0], [0, 1, 0], [0, 0, 0], [1, 0, 0]] },
  { normal: [1, 0, 0], corners: [[1, 1, 1], [1, 1, 0], [1, 0, 0], [1, 0, 1]] },
  { normal: [-1, 0, 0], corners: [[0, 1, 0], [0, 1, 1], [0, 0, 1], [0, 0, 0]] },
];
const LEAVES = [[0.1, 0.22, 0.86, 0.66], [-0.32, 0.05, 0.6, 0.86], [0.34, -0.02, 0.58, 0.82], [-0.05, -0.28, 0.62, 1.06], [-0.2, -0.36, 0.34, 1.26]]; // x, y, size, brightness
const mix = (a, b, share) => a + (b - a) * share;

function readItems(numbers) {
  return Array.from({ length: numbers.length / NUMBERS_PER_ITEM }, (_, i) => {
    const [x, y, z, w, tall, d, r, g, b] = numbers.slice(i * NUMBERS_PER_ITEM, (i + 1) * NUMBERS_PER_ITEM);
    return { x, y, z, w, tall, d, ...splitKind([r, g, b]) };
  });
}

function cutUp(box) {
  const sideways = box.w > box.d;
  const count = Math.ceil((sideways ? box.w : box.d) / PIECE);
  if (count < 2) return [box];
  const size = (sideways ? box.w : box.d) / count;
  return Array.from({ length: count }, (_, i) => {
    const middle = (i + 0.5 - count / 2) * size;
    // The hidden faces between two pieces are never drawn.
    const inside = [...(i > 0 ? [sideways ? 4 : 2] : []), ...(i < count - 1 ? [sideways ? 3 : 1] : [])];
    return sideways ? { ...box, x: box.x + middle, w: size, inside } : { ...box, z: box.z + middle, d: size, inside };
  });
}

// The outline around a set of points on the floor.
function hull(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => list.reduce((line, p) => {
    const cross = () => { const [a, b] = line.slice(-2); return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); };
    while (line.length > 1 && cross() <= 0) line.pop();
    return [...line, p];
  }, []);
  return [...half(sorted).slice(0, -1), ...half(sorted.reverse()).slice(0, -1)];
}

function heatSprite() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 32, height: 32 });
  const c = canvas.getContext('2d');
  const glow = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  [[0, 'rgb(230 70 40 / 0.8)'], [0.5, 'rgb(240 110 50 / 0.4)'], [1, 'rgb(255 150 60 / 0)']].forEach(([at, color]) => glow.addColorStop(at, color));
  c.fillStyle = glow;
  c.fillRect(0, 0, 32, 32);
  return canvas;
}

export class SoftRenderer3D extends Renderer3D {
  leastSharpness = 1; // without a graphics card, speed matters more

  openGraphics() {
    this.page = this.canvas.getContext('2d');
    if (!this.page) throw new Error('3D view: this browser has no canvas');
    this.soft = true;
    this.simple = true; // fewer shapes, because this computer draws every one itself
    this.sprite = heatSprite();
  }

  setSize(width, height, ratio) {
    super.setSize(width, height, Math.min(ratio, MOST_PIXELS));
  }

  drawPlanPicture() {
    const { cells, rooms, width, height } = this.school;
    const hallways = mergeCells(width, height, (x, y) => cells[y * width + x] !== WALL);
    this.floors = [...hallways.map((r) => ({ ...r, color: COLORS.hallway })), ...rooms.map((r) => ({ ...r, color: COLORS.room }))];
    this.shadowKey = null;
  }

  // A point of the model on the canvas. `away` is how far it is from the camera.
  place([x, y, z]) {
    const m = this.camera;
    const away = m[3] * x + m[7] * y + m[11] * z + m[15];
    return {
      x: m[0] * x + m[4] * y + m[8] * z + m[12], y: m[1] * x + m[5] * y + m[9] * z + m[13], away,
    };
  }

  // Turns 3D corners into canvas points, cutting off anything behind the camera.
  outline(corners) {
    const spots = corners.map((corner) => this.place(corner));
    const cut = spots.some(({ away }) => away < NEAR) ? spots.flatMap((spot, i) => {
      const next = spots[(i + 1) % spots.length];
      const kept = spot.away >= NEAR ? [spot] : [];
      if ((spot.away < NEAR) === (next.away < NEAR)) return kept;
      const share = (NEAR - spot.away) / (next.away - spot.away);
      return [...kept, { x: mix(spot.x, next.x, share), y: mix(spot.y, next.y, share), away: NEAR }];
    }) : spots;
    const { width, height } = this.canvas;
    return cut.map(({ x, y, away }) => [((x / away + 1) / 2) * width, ((1 - y / away) / 2) * height]);
  }

  trace(points) {
    const { page } = this;
    points.forEach(([x, y], i) => (i ? page.lineTo(x, y) : page.moveTo(x, y)));
    page.closePath();
  }

  // Reads the building's shapes once, and again only when they change.
  readBuilding({ base, shell, panes, plants, roof, skin, skinSides }) {
    if (!this.itemsAreNew && this.read) return this.read;
    this.itemsAreNew = false;
    const boxes = readItems(base);
    const isUnder = ({ y, tall }) => y < -0.5 || (y < 0 && tall < 0.2);
    this.read = {
      under: boxes.filter(isUnder).sort((a, b) => a.y - b.y), // the lowest first, so the ground covers the base it stands on
      standing: boxes.filter((box) => !isUnder(box)),
      walls: readItems(shell), panes: readItems(panes), plants: readItems(plants), roof: readItems(roof),
      skin: readItems(skin).map((box, i) => ({ ...box, side: skinSides[i] })),
    };
    return this.read;
  }

  paint({ extra, people, ...items }) {
    const { page, look, layers } = this;
    page.setTransform(1, 0, 0, 1, 0, 0);
    page.clearRect(0, 0, this.canvas.width, this.canvas.height);
    page.lineJoin = 'round';
    const { under, standing: still, walls, panes, plants, roof, skin } = this.readBuilding(items);
    // The outside of a wall is only drawn when it faces you.
    const facing = skin.filter(({ x, z, side: [dx, dy] }) => (this.eyePlace[0] - x) * dx + (this.eyePlace[2] - z) * dy > 0);
    const standing = extra.length ? [...still, ...readItems(extra)] : still;
    const apart = look.explode > 0.2 && !this.walker;
    under.forEach((box) => this.drawBox(box));
    this.drawFloors();
    if (!apart) this.drawShade([...walls, ...skin, ...standing]);
    this.drawHeat();
    const clear = this.walker ? 0 : look.clear;
    const lines = this.walker ? 0 : look.lines;
    const wall = (box) => () => this.drawBox(box, { alpha: mix(1, 0.22, clear), lines });
    const cut = (box) => (lines > 0 ? [box] : cutUp(box));
    const things = [
      ...standing.map((box) => [box, () => this.drawBox(box, { lines })]),
      ...plants.map((plant) => [plant, () => this.drawPlant(plant)]),
      ...readItems(people).map((person) => [person, () => this.drawPerson(person)]),
    ];
    const solid = [
      ...walls.flatMap(cut).map((box) => [box, wall(box)]),
      ...facing.flatMap(cut).map((box) => [{ ...box, x: box.x + box.side[0] * SKIN_FRONT, z: box.z + box.side[1] * SKIN_FRONT }, wall(box)]),
      ...panes.flatMap(cut).map((box) => [box, () => this.drawBox(box, { alpha: mix(0.34, 1, look.paper), lines })]),
    ];
    const inOrder = (list) => list.map(([at, draw]) => ({ draw, away: this.place([at.x, at.y, at.z]).away }))
      .sort((a, b) => b.away - a.away).forEach(({ draw }) => draw());
    if (apart || clear > 0.5) { inOrder(things); inOrder(solid); } else inOrder([...things, ...solid]);
    if (roof.length) inOrder(roof.map((box) => [box, () => this.drawBox(box, { alpha: layers.roof * mix(1, 0.22, clear), lines })]));
  }

  // Leaves as a few soft circles: dark below, light on top.
  drawPlant({ x, y, z, w, tall, color }) {
    const [spot] = this.outline([[x, y + tall * 0.5, z]]);
    const { away } = this.place([x, y, z]);
    if (!spot || away < NEAR) return;
    const { page } = this;
    const size = (w * 0.5 * this.camera[5] * this.canvas.height) / 2 / away * 1.1;
    LEAVES.forEach(([dx, dy, radius, bright]) => {
      page.fillStyle = `rgb(${color.map((v) => Math.round(Math.min(v * bright, 1) * 255)).join(' ')})`;
      page.beginPath();
      page.arc(spot[0] + dx * size, spot[1] + dy * size, Math.max(size * radius, 0.6), 0, 7);
      page.fill();
    });
  }

  // The same light as the graphics card version: sky from above, sun from one side.
  tint(color, normal) {
    const { light, toSun, look } = this;
    const direct = Math.max(normal[0] * toSun[0] + normal[1] * toSun[1] + normal[2] * toSun[2], 0);
    return color.map((v, i) => {
      const lit = v * (light.sky[i] * (this.walker ? 0.86 : 0.68 + 0.1 * normal[1]) + light.sun[i] * direct);
      return Math.round(Math.min(mix(lit * 0.93, v, look.paper * 0.92), 1) * 255);
    });
  }

  drawBox({ x, y, z, w, tall, d, color, kind, inside = [] }, { alpha = 1, lines = 0 } = {}) {
    const { page, look } = this;
    FACES.forEach(({ normal, corners }, i) => {
      if (inside.includes(i)) return;
      const points = this.outline(corners.map(([cx, cy, cz]) => [x + (cx - 0.5) * w, y + cy * tall, z + (cz - 0.5) * d]));
      if (points.length < 3) return;
      const area = points.reduce((sum, [ax, ay], k) => { const [bx, by] = points[(k + 1) % points.length]; return sum + ax * by - bx * ay; }, 0);
      if (area <= 0) return; // it faces away
      const shine = isGlass(kind) && look.paper < 0.5 ? 1.16 : kind === KINDS.wood ? 1.04 : 1;
      const paint = `rgb(${this.tint(color.map((v) => v * shine), normal).join(' ')} / ${alpha})`;
      page.beginPath();
      this.trace(points);
      page.fillStyle = paint;
      page.fill();
      if (lines > 0 || alpha === 1) {
        page.strokeStyle = lines > 0 ? `rgb(${LINE.join(' ')} / ${lines * 0.8})` : paint; // the thin outline hides seams
        page.lineWidth = lines > 0 ? 0.9 * this.ratio : 0.7;
        page.stroke();
      }
    });
  }

  drawFloors() {
    const { page, look, build } = this;
    const shown = Math.min(Math.max((build - 0.38) / 0.14, 0), 1) * this.layers.floor;
    if (shown === 0) return;
    page.globalAlpha = shown;
    this.floors.forEach(({ x, y, w, h, color }) => {
      const [a, b] = [this.toWorld(x, y, 0.03), this.toWorld(x + w, y + h, 0.03)];
      const points = this.outline([a, [b[0], 0.03, a[2]], b, [a[0], 0.03, b[2]]]);
      if (points.length < 3) return;
      page.beginPath();
      this.trace(points);
      const share = Math.round(Math.max(look.paper, look.clay * 0.85) * 100);
      page.fillStyle = share ? `color-mix(in srgb, ${look.paper > 0 ? COLORS.paper : '#ccb599'} ${share}%, ${color})` : color;
      page.fill();
      page.strokeStyle = page.fillStyle;
      page.lineWidth = 0.7;
      page.stroke();
    });
    page.globalAlpha = 1;
  }

  // All shadows are one shape, so they never get darker where they overlap.
  drawShade(boxes) {
    const { page, look, toSun } = this;
    if (look.paper > 0.9 || this.walker) return;
    const key = [this.build, this.furniture, this.flat, look.explode, look.cut, look.clear > 0.5, toSun[0], this.layers.structure, this.layers.exterior].join();
    if (key !== this.shadowKey) {
      this.shadowKey = key;
      const [sx, sz] = [-toSun[0] / toSun[1], -toSun[2] / toSun[1]];
      this.shade = boxes.filter(({ tall }) => tall > 0.1 && look.clear <= 0.5).map(({ x, z, w, d, tall }) => {
        const low = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => [x + (i * w) / 2, z + (k * d) / 2]);
        return hull([...low, ...low.map(([px, pz]) => [px + sx * tall, pz + sz * tall])]);
      });
    }
    page.beginPath();
    this.shade.forEach((shape) => this.trace(this.outline(shape.map(([x, z]) => [x, 0.04, z]))));
    page.fillStyle = SHADE;
    page.globalAlpha = 1 - look.paper;
    page.fill();
    page.globalAlpha = 1;
  }

  drawHeat() {
    const { page, school: { width }, crowd: { heat } } = this;
    heat.forEach((value, i) => {
      if (value < 0.3) return;
      const at = this.toWorld((i % width) + 0.5, Math.floor(i / width) + 0.5, 0.05);
      const spot = this.place(at);
      if (spot.away < NEAR) return;
      const [[x, y], [right], [, low]] = [at, [at[0] + HEAT_SPREAD, at[1], at[2]], [at[0], at[1], at[2] + HEAT_SPREAD]].map((p) => this.outline([p])[0] ?? [0, 0]);
      const [w, h] = [Math.max(Math.abs(right - x), 2), Math.max(Math.abs(low - y), 2)];
      page.globalAlpha = Math.min(value / 9, 0.5);
      page.drawImage(this.sprite, x - w, y - h, w * 2, h * 2);
    });
    page.globalAlpha = 1;
  }

  drawPerson({ x, y, z, w, tall, color }) {
    const { page } = this;
    const [feet, head] = [this.place([x, y, z]), this.place([x, y + tall * 0.8, z])];
    if (feet.away < NEAR || head.away < NEAR) return;
    const [fx, fy, hx, hy] = [...this.outline([[x, y + tall * 0.12, z]])[0], ...this.outline([[x, y + tall * 0.84, z]])[0]];
    const size = (w * 0.24 * this.camera[5] * this.canvas.height) / 2 / feet.away * 1.15;
    const [r, g, b] = color.map((v) => Math.round(v * 255));
    page.strokeStyle = `rgb(${r} ${g} ${b})`;
    page.lineCap = 'round';
    page.lineWidth = Math.max(size * 1.7, 1.2);
    page.beginPath();
    page.moveTo(fx, fy);
    page.lineTo(mix(fx, hx, 0.62), mix(fy, hy, 0.62));
    page.stroke();
    page.fillStyle = `rgb(${[r, g, b].map((v) => Math.round(mix(v, 255, 0.38))).join(' ')})`;
    page.beginPath();
    page.arc(hx, hy, Math.max(size * 0.8, 0.8), 0, 7);
    page.fill();
  }
}

let cardFailed = false; // remembered, so the next model on the page doesn't try again

export function openRenderer3D(canvas, labels, school, options) {
  if (cardFailed || !canUseWebGL2()) return new SoftRenderer3D(canvas, labels, school, options);
  try {
    return new Renderer3D(canvas, labels, school, options);
  } catch (error) {
    console.warn(`Drawing the model without the graphics card. ${error.message}`);
    cardFailed = true;
  }
  // A canvas that has tried WebGL2 can't draw any other way, so a fresh copy takes its place.
  const fresh = canvas.cloneNode();
  canvas.replaceWith(fresh);
  return new SoftRenderer3D(fresh, labels, school, options);
}
