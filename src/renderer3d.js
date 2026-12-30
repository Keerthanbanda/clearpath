// The 3D view, written directly in WebGL2 (the browser's graphics language).
// `flat` moves the camera from 3D (0) to straight above (1), and `build` runs the
// assembly: 0 is an empty page, 1 is the finished building.
import { WALL } from './school.js';
import { CrowdView } from './crowd-view.js';
import {
  createItems, createProgram, createShadowMap, createTexture, drawItems, fillItems,
} from './gl.js';
import { isStill } from './motion-setting.js';
import { drawBlueprint, drawPaths, drawRoomNames, drawExitSigns } from './labels3d.js';
import { findFacade, findFurniture, findWalls } from './model3d.js';
import { getRoutes, walkingPath } from './routes.js';
import {
  DEPTH_FRAGMENT, DEPTH_VERTEX, FLOOR_FRAGMENT, FLOOR_VERTEX, SOLID_FRAGMENT, SOLID_VERTEX, SUN,
} from './shaders.js';
import { boxShape, personShape } from './shapes3d.js';
import { SIGN_GREEN, SIGN_PIXELS, SIGN_RED } from './signs.js';
import { lookAt, multiply, orthographic, perspective, project, slide } from './view3d-math.js';

const VIEW_DEGREES = 28;
const FLAT_DEGREES = 5; // nearly no perspective, like a drawing
const FROM_ABOVE = 1.5695; // just short of straight down, where "up" would be undefined
export const WALL_HEIGHT = 4.2; // cells, so 2.1 m: low enough to see over
const FLAT_WALL_HEIGHT = 0.4;
const PERSON = 3; // cells tall
const GROUND_MARGIN = 5;
const SHADOW_PIXELS = 2048;
const WALKING_WALL_HEIGHT = 5.4; // full height when you're inside
const WALKING_DEGREES = 68;
const CLOSEST = 1.6; // cells
const LOOK_AHEAD = 7; // cells
const HEAD_TURN = 3.5; // how fast the view turns to follow the route
const LOWEST_TILT = 0.3;
const HIGHEST_TILT = 1.5;
const FURNITURE_SPEED = 2.5;
const LEAST_ZOOM = 0.7;
const MOST_ZOOM = 3;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const COLORS = {
  wall: '#f7faf8', room: '#fbfdfb', hallway: '#cfeadb', ground: '#e6ede8', slab: '#c3cfc8',
  facade: '#103d2e', panel: '#2b9468', table: '#dcc9a6', walk: '#1c4a39', chair: '#1f63d6',
};
const PAINT = Object.fromEntries(Object.entries(COLORS).map(([name, hex]) => [name, rgb(hex)]));
const clamp = (value, low = 0, high = 1) => Math.min(Math.max(value, low), high);
const ease = (t) => 1 - (1 - clamp(t)) ** 3;
const mix = (a, b, share) => a + (b - a) * share;
const part = (t, from, to) => clamp((t - from) / (to - from));

export class Renderer3D {
  // `canvas` shows the building. `labels` sits on top and shows signs and names.
  constructor(canvas, labels, school, { turn = -0.46, tilt = 0.88, zoom = 1, showNames = true, signs = true, frame = [-0.96, 0.96, -0.76, 0.94] } = {}) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
    if (!gl) throw new Error('3D view: this browser has no WebGL2');
    this.startView = { turn, tilt, zoom };
    Object.assign(this, { canvas, labels, gl, showNames, signs, frame, flat: 0, build: 1, furniture: 1 });
    this.context = labels.getContext('2d');
    this.solid = createProgram(gl, SOLID_VERTEX, SOLID_FRAGMENT);
    this.floor = createProgram(gl, FLOOR_VERTEX, FLOOR_FRAGMENT);
    this.depth = createProgram(gl, DEPTH_VERTEX, DEPTH_FRAGMENT);
    this.boxes = createItems(gl, boxShape());
    this.people = createItems(gl, personShape());
    this.plan = createTexture(gl, gl.NEAREST);
    this.heat = createTexture(gl, gl.LINEAR);
    this.shadow = createShadowMap(gl, SHADOW_PIXELS);
    this.floorShape = gl.createVertexArray();
    gl.bindVertexArray(this.floorShape);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.setSchool(school);
  }

  get stillPictures() {
    return isStill();
  }

  setSchool(school) {
    Object.assign(this, { school, changes: [], paths: [], fire: [], walker: null }, this.startView);
    this.wallBoxes = findWalls(school);
    this.facade = findFacade(school);
    this.tables = findFurniture(school);
    this.drawPlanPicture();
    this.placeSun();
    this.reset();
    this.resize();
  }

  reset() {
    this.crowd = new CrowdView(this.school);
  }

  // The floor is one picture with a pixel for each cell.
  drawPlanPicture() {
    const { gl } = this;
    const { width, height, cells, rooms } = this.school;
    const picture = Object.assign(document.createElement('canvas'), { width, height });
    const c = picture.getContext('2d');
    c.fillStyle = COLORS.hallway;
    cells.forEach((type, i) => { if (type !== WALL) c.fillRect(i % width, Math.floor(i / width), 1, 1); });
    c.fillStyle = COLORS.room;
    rooms.forEach((r) => c.fillRect(r.x, r.y, r.w, r.h));
    gl.bindTexture(gl.TEXTURE_2D, this.plan);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  }

  placeSun() {
    const radius = Math.hypot(this.school.width, this.school.height) / 2 + GROUND_MARGIN;
    const length = Math.hypot(...SUN);
    this.toSun = SUN.map((n) => n / length);
    this.sun = multiply(orthographic(radius, radius, radius * 5),
      lookAt(this.toSun.map((n) => n * radius * 3), [0, 0, 0]));
  }

  // Grid cells to 3D: the middle of the school is the middle of the world.
  toWorld(x, y, up = 0) {
    return [x - this.school.width / 2, up, y - this.school.height / 2];
  }

  resize() {
    const space = this.canvas.parentElement?.getBoundingClientRect() ?? { width: 0, height: 0 };
    if (space.width === 0 || space.height === 0) return;
    this.setSize(space.width, space.height, Math.min(window.devicePixelRatio || 1, 2));
  }

  setSize(width, height, ratio) {
    this.ratio = ratio;
    [this.canvas, this.labels].forEach((canvas) => {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    });
  }

  orbit(dx, dy) {
    if (this.flat > 0.5 || this.walker) return;
    this.turn -= dx * 0.006;
    this.tilt = clamp(this.tilt + dy * 0.005, LOWEST_TILT, HIGHEST_TILT);
  }

  zoomBy(factor) {
    this.zoom = clamp(this.zoom * factor, LEAST_ZOOM, MOST_ZOOM);
  }

  get wallHeight() {
    return this.walker ? WALKING_WALL_HEIGHT : mix(WALL_HEIGHT, FLAT_WALL_HEIGHT, ease(this.flat));
  }

  // See the drill through one person's eyes. `eyes` is their height in cells.
  walkWith(student, eyes) {
    this.walker = student ? { student, eyes, facing: null } : null;
  }

  updateWalkingCamera(elapsed) {
    const { walker, school } = this;
    const { student } = walker;
    const at = this.crowd.places.get(student.id);
    const next = this.routeAhead(student);
    const wanted = Math.atan2(next.x - at.x, next.y - at.y);
    walker.facing ??= wanted;
    const turn = Math.atan2(Math.sin(wanted - walker.facing), Math.cos(wanted - walker.facing));
    walker.facing += turn * Math.min(elapsed * HEAD_TURN, 1);
    const eye = this.toWorld(at.x, at.y, walker.eyes);
    const target = [eye[0] + Math.sin(walker.facing) * 10, eye[1] - 1.1, eye[2] + Math.cos(walker.facing) * 10];
    this.camera = multiply(perspective(WALKING_DEGREES, this.canvas.width / this.canvas.height, 0.3,
      Math.hypot(school.width, school.height) * 1.5), lookAt(eye, target));
  }

  routeAhead({ cell, route }) {
    const { neighbors } = getRoutes(this.school);
    let ahead = cell;
    for (let i = 0; i < LOOK_AHEAD; i++) {
      ahead = neighbors[ahead].reduce((best, next) => (route[next.cell] < route[best] ? next.cell : best), ahead);
    }
    return { x: (ahead % this.school.width) + 0.5, y: Math.floor(ahead / this.school.width) + 0.5 };
  }

  updateCamera() {
    const flat = this.flat * this.flat * (3 - 2 * this.flat); // starts and ends gently
    const wholeTurns = Math.round(this.turn / (Math.PI * 2)) * Math.PI * 2;
    const turn = mix(this.turn, wholeTurns, flat);
    const tilt = mix(this.tilt, FROM_ABOVE, flat);
    const degrees = mix(VIEW_DEGREES, FLAT_DEGREES, flat);
    const { width, height } = this.school;
    const direction = [
      Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt),
    ];
    const m = GROUND_MARGIN;
    const corners = [[-m, -m], [width + m, -m], [-m, height + m], [width + m, height + m]]
      .flatMap(([x, y]) => [this.toWorld(x, y, -1.6), this.toWorld(x, y, WALL_HEIGHT)]);
    const cameraAt = (away) => multiply(
      perspective(degrees, this.canvas.width / this.canvas.height, away / 12, away * 3),
      lookAt(direction.map((d) => d * away), [0, 0, 0]));
    const edgesAt = (away) => {
      const spots = corners.map((corner) => project(cameraAt(away), corner));
      const [xs, ys] = [spots.map((p) => p.x), spots.map((p) => p.y)];
      return { left: Math.min(...xs), right: Math.max(...xs), low: Math.min(...ys), high: Math.max(...ys), behind: spots.some((p) => p.depth <= 0) };
    };
    // Move back until the whole building fits its part of the picture.
    const [x0, x1, y0, y1] = this.frame;
    let near = Math.max(width, height) * 0.6;
    let far = near * 60;
    for (let i = 0; i < 20; i++) {
      const middle = (near + far) / 2;
      const edges = edgesAt(middle);
      const fits = !edges.behind && edges.right - edges.left < x1 - x0 && edges.high - edges.low < y1 - y0;
      if (fits) far = middle;
      else near = middle;
    }
    const away = far / mix(this.zoom, 1, flat);
    const edges = edgesAt(away);
    this.camera = slide(cameraAt(away), (x0 + x1 - edges.left - edges.right) / 2, (y0 + y1 - edges.low - edges.high) / 2);
  }

  toScreen(x, y, up) {
    const p = project(this.camera, this.toWorld(x, y, up));
    return { x: ((p.x + 1) / 2) * this.labels.width, y: ((1 - p.y) / 2) * this.labels.height, depth: p.depth };
  }

  signSpot(exit) {
    const out = { left: [-4, 0], right: [4, 0], top: [0, -4], bottom: [0, 4] }[exit.side];
    return this.toScreen(exit.x + exit.w / 2 + out[0], exit.y + exit.h / 2 + out[1], this.wallHeight);
  }

  exitAt(clientX, clientY) {
    if (!this.camera || !this.signs || this.walker) return undefined;
    const box = this.canvas.getBoundingClientRect();
    return this.school.exits.find((exit) => {
      const spot = this.signSpot(exit);
      return Math.hypot(spot.x / this.ratio - (clientX - box.left),
        spot.y / this.ratio - (clientY - box.top)) < SIGN_PIXELS;
    });
  }

  setPlanChanges(changes, routeSchool = this.school) {
    this.changes = changes;
    this.paths = changes.map(({ room, to }) => walkingPath(routeSchool, room,
      this.school.exits.find((exit) => exit.name === to).id));
  }

  draw(simulation, closedExits, simulatedSeconds, now) {
    if (!this.canvas.width || !this.ratio) return;
    this.crowd.update(simulation, simulatedSeconds);
    const elapsed = Math.min((now - (this.lastDraw ?? now)) / 1000, 0.1);
    this.lastDraw = now;
    this.updateFurniture(simulation, elapsed);
    if (this.walker?.student.status === 'safe') this.walkWith(null);
    if (this.walker) this.updateWalkingCamera(elapsed);
    else this.updateCamera();
    const { gl } = this;
    fillItems(gl, this.boxes, [...this.buildingItems(closedExits), ...this.fireItems(now)]);
    fillItems(gl, this.people, this.peopleItems(simulation.students));
    gl.enable(gl.DEPTH_TEST);
    this.drawShadows();
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.drawSolids();
    this.drawFloor();
    this.drawLabels(closedExits, simulation.seconds > 0 ? 0.45 : 1, now);
  }

  // Desks sink into the floor during a drill, because the crowd can't see them.
  updateFurniture(simulation, elapsed) {
    const wanted = simulation.seconds > 0 || this.flat > 0.5 ? 0 : 1;
    const step = elapsed * FURNITURE_SPEED;
    this.furniture = this.stillPictures ? wanted : clamp(wanted, this.furniture - step, this.furniture + step);
  }

  drawShadows() {
    const { gl, shadow } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.frame);
    gl.viewport(0, 0, shadow.size, shadow.size);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.depth);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.depth, 'sun'), false, this.sun);
    drawItems(gl, this.boxes);
    drawItems(gl, this.people);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // Settings that both the solid shapes and the floor need.
  use(program) {
    const { gl } = this;
    gl.useProgram(program);
    gl.uniformMatrix4fv(gl.getUniformLocation(program, 'camera'), false, this.camera);
    gl.uniformMatrix4fv(gl.getUniformLocation(program, 'sun'), false, this.sun);
    gl.uniform1i(gl.getUniformLocation(program, 'shadows'), 2);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.shadow.texture);
  }

  drawSolids() {
    const { gl, solid } = this;
    this.use(solid);
    gl.uniform3fv(gl.getUniformLocation(solid, 'toSun'), this.toSun);
    gl.uniform1f(gl.getUniformLocation(solid, 'indoors'), this.walker ? 1 : 0);
    gl.uniform1f(gl.getUniformLocation(solid, 'people'), 0);
    drawItems(gl, this.boxes);
    gl.uniform1f(gl.getUniformLocation(solid, 'people'), 1);
    drawItems(gl, this.people);
  }

  drawFloor() {
    const { gl, floor } = this;
    const shown = part(this.build, 0.38, 0.52);
    if (shown === 0) return;
    this.use(floor);
    gl.uniform2f(gl.getUniformLocation(floor, 'size'), this.school.width, this.school.height);
    gl.uniform1f(gl.getUniformLocation(floor, 'shown'), shown);
    gl.uniform1i(gl.getUniformLocation(floor, 'heat'), 1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.heat);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.crowd.heatPicture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.plan);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.floorShape);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
  }

  // Walls rise in a wave from left to right.
  riseAt(x) {
    return ease(part(this.build, 0.42 + 0.25 * (x / this.school.width), 0.62 + 0.25 * (x / this.school.width)));
  }

  buildingItems(closedExits) {
    const { school, facade } = this;
    const items = [];
    const box = ({ x, y, w, h }, up, tall, color) => {
      if (tall > 0.01) items.push(...this.toWorld(x + w / 2, y + h / 2, up), w, tall, h, ...color);
    };
    const ground = part(this.build, 0.38, 0.52);
    if (ground === 1) {
      const m = GROUND_MARGIN;
      box({ x: -m, y: -m, w: school.width + m * 2, h: school.height + m * 2 }, -1.6, 1.55, PAINT.ground);
    }
    const tall = this.wallHeight;
    this.wallBoxes.forEach((wall) => box(wall, 0, tall * this.riseAt(wall.x + wall.w / 2), PAINT.wall));
    facade.strips.forEach((strip) => box(strip, 0, tall * 0.94 * this.riseAt(strip.x + strip.w / 2), PAINT.facade));
    facade.panels.forEach((panel) => {
      const rise = this.riseAt(panel.x);
      box(panel, tall * 0.2 * rise, tall * 0.52 * rise, PAINT.panel);
    });
    const desks = ease(part(this.build, 0.84, 1)) * this.furniture;
    this.tables.forEach((table) => box(table, 0, table.tall * desks, PAINT.table));
    school.exits.forEach((exit) => {
      const blocked = closedExits.has(exit.id);
      box(exit, 0, (blocked ? tall : 0.25) * this.riseAt(exit.x), rgb(blocked ? SIGN_RED : SIGN_GREEN));
      if (this.walker) box(exit, tall - 1.2, 1.2, rgb(blocked ? SIGN_RED : SIGN_GREEN));
    });
    return items;
  }

  // Flames are thin boxes that jump up and down.
  fireItems(now) {
    return this.fire.flatMap((cell) => {
      const jump = this.stillPictures ? 0.5 : 0.5 + 0.5 * Math.sin(now / 110 + cell * 2.3);
      const at = this.toWorld((cell % this.school.width) + 0.5, Math.floor(cell / this.school.width) + 0.5);
      return [...at, 0.75, 0.6 + jump * 3.6, 0.75, 1, 0.35 + jump * 0.45, 0.1];
    });
  }

  peopleItems(students) {
    const stranded = rgb(SIGN_RED);
    const width = this.walker ? 0.92 : 1;
    return students.filter((s) => s.status !== 'safe' && !this.isTooClose(s)).flatMap((s) => {
      const at = this.crowd.places.get(s.id);
      const color = s.status === 'stranded' ? stranded : s.wheelchair ? PAINT.chair : PAINT.walk;
      const [wide, tall] = s.wheelchair ? [4.4, PERSON * 0.95] : [2.5, PERSON + (s.id % 5) * 0.1];
      return [...this.toWorld(at.x, at.y), wide * width, tall, wide * width, ...color];
    });
  }

  // When walking, hide yourself and anyone standing right against you.
  isTooClose(student) {
    if (!this.walker) return false;
    const [me, them] = [this.walker.student, student].map((s) => this.crowd.places.get(s.id));
    return Math.hypot(me.x - them.x, me.y - them.y) < CLOSEST;
  }

  drawLabels(closedExits, pathStrength, now) {
    this.context.clearRect(0, 0, this.labels.width, this.labels.height);
    if (this.walker) return;
    if (this.build < 0.9) drawBlueprint(this);
    drawPaths(this, pathStrength, now);
    const shown = part(this.build, 0.3, 0.45);
    if (this.showNames && shown > 0) drawRoomNames(this, shown);
    if (this.signs && this.build >= 1) drawExitSigns(this, closedExits);
  }
}
