// The 3D view, written directly in WebGL2 (the browser's graphics language).
// `flat` moves the camera from 3D (0) to straight above (1), and `build` runs the
// assembly: 0 is an empty page, 1 is the finished building.
import { WALL } from './school.js';
import { BASE_BOTTOM, GROUND_MARGIN, buildingItems, ease, part } from './building-items.js';
import { CrowdView } from './crowd-view.js';
import {
  createItems, createProgram, createSetter, createShadowMap, createTexture, drawItems, fillItems,
} from './gl.js';
import { isStill } from './motion-setting.js';
import { drawBlueprint, drawPaths, drawRoomNames, drawExitSigns } from './labels3d.js';
import { findFurniture, findLandscape } from './furnish.js';
import { COLORS, PAINT } from './materials.js';
import { findFacade, findPartitions, findRoof, findSolidWalls, findWalls } from './model3d.js';
import { APART, lookWithLayers, usualLayers } from './model-layers.js';
import { ORIGINAL, blendFinish, schoolFinish } from './model-materials.js';
import { getRoutes, walkingPath } from './routes.js';
import {
  DEPTH_FRAGMENT, DEPTH_VERTEX, FLOOR_FRAGMENT, FLOOR_VERTEX, SCHOOL_LIGHTS, SOLID_FRAGMENT, SOLID_VERTEX,
} from './shaders.js';
import { recoverGraphics } from './gl-recovery.js';
import { blendLook, lookOf, sameLook } from './view-styles.js';
import { boxShape, personShape, plantShape } from './shapes3d.js';
import { SIGN_PIXELS, SIGN_RED } from './signs.js';
import { lookAt, multiply, orthographic, perspective, project, slide } from './view3d-math.js';

const VIEW_DEGREES = 28;
const FLAT_DEGREES = 5; // nearly no perspective, like a drawing
const FROM_ABOVE = 1.5695; // just short of straight down, where "up" would be undefined
export const WALL_HEIGHT = 4.2; // cells, so 2.1 m: low enough to see over
const FLAT_WALL_HEIGHT = 0.4;
const PERSON = 3; // cells tall
const SHADOW_PIXELS = 2048;
const WALKING_WALL_HEIGHT = 5.4; // full height when you're inside
const WALKING_DEGREES = 68;
const CLOSEST = 1.6; // cells
const LOOK_AHEAD = 7; // cells
const HEAD_TURN = 3.5; // how fast the view turns to follow the route
const LOWEST_TILT = 0.3;
const HIGHEST_TILT = 1.5;
const FURNITURE_SPEED = 2.5;
const LEAST_SHARPNESS = 1.5; // drawn larger than the screen needs, so edges are smooth on any display
const LEAST_ZOOM = 0.7;
const MOST_ZOOM = 3;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const clamp = (value, low = 0, high = 1) => Math.min(Math.max(value, low), high);
const mix = (a, b, share) => a + (b - a) * share;
const blend = (from, to, share) => from.map((v, i) => mix(v, to[i], share));
const GLIDE = 9; // how fast the camera and the viewing style catch up
const CLEAR_WALLS = 0.2;
const { morning } = SCHOOL_LIGHTS;
// How bright a flat floor is in a certain light.
const onFloor = ({ sun, sky, from }) => sky.map((v, i) => v * 0.78 + sun[i] * (from[1] / Math.hypot(...from)));
const CLEAR_PANES = 0.26;
const LAYER_GLIDE = 5;
const PLAIN = schoolFinish(ORIGINAL);

export class Renderer3D {
  leastSharpness = LEAST_SHARPNESS;

  // `canvas` shows the building. `labels` sits on top and shows signs and names.
  constructor(canvas, labels, school, { turn = -0.46, tilt = 0.88, zoom = 1, showNames = true, signs = true, frame = [-0.96, 0.96, -0.76, 0.94], flatFrame = frame } = {}) {
    this.startView = { turn, tilt, zoom };
    Object.assign(this, { canvas, labels, showNames, signs, frame, flatFrame, flat: 0, build: 1, furniture: 1, look: lookOf('studio'), lookGoal: lookOf('studio'), layers: usualLayers(), layerGoal: usualLayers(), light: morning, lightGoal: morning, finish: PLAIN, finishGoal: PLAIN });
    this.context = labels.getContext('2d');
    this.openGraphics();
    if (this.gl) recoverGraphics(canvas, () => { this.openGraphics(); this.drawPlanPicture(); });
    this.setSchool(school);
  }

  // The parts that need a graphics card. SoftRenderer3D replaces these.
  openGraphics() {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true });
    if (!gl) throw new Error('3D view: this browser has no WebGL2');
    this.gl = gl;
    this.setSolid = createSetter(gl, createProgram(gl, SOLID_VERTEX, SOLID_FRAGMENT));
    this.setFloor = createSetter(gl, createProgram(gl, FLOOR_VERTEX, FLOOR_FRAGMENT));
    this.setDepth = createSetter(gl, createProgram(gl, DEPTH_VERTEX, DEPTH_FRAGMENT));
    this.boxes = createItems(gl, boxShape()); // ground, desks, exits, fire
    this.shell = createItems(gl, boxShape()); // walls, which can be see-through
    this.people = createItems(gl, personShape());
    this.panes = createItems(gl, boxShape()); // glass between rooms and hallways
    this.roofing = createItems(gl, boxShape());
    this.plants = createItems(gl, plantShape());
    this.itemsKey = null;
    this.plan = createTexture(gl, gl.NEAREST);
    this.heat = createTexture(gl, gl.LINEAR);
    this.shadow = createShadowMap(gl, SHADOW_PIXELS);
    this.floorShape = gl.createVertexArray();
    gl.bindVertexArray(this.floorShape);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  get stillPictures() {
    return isStill();
  }

  setSchool(school) {
    Object.assign(this, { school, changes: [], paths: [], fire: [], walker: null, eye: null }, this.startView);
    this.wallBoxes = findWalls(school);
    this.partitions = findPartitions(school);
    this.solidWalls = findSolidWalls(school, this.partitions);
    this.facade = findFacade(school);
    const simplify = (parts) => (this.simple ? parts.filter(({ fine }) => !fine) : parts);
    this.tables = simplify(findFurniture(school));
    this.landscape = findLandscape(school, this.facade);
    Object.assign(this, findRoof(school), { itemsKey: null });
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
    const { from } = this.light;
    this.toSun = from.map((n) => n / Math.hypot(...from));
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
    this.setSize(space.width, space.height, Math.min(Math.max(window.devicePixelRatio || 1, this.leastSharpness), 2));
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
    this.eyePlace = eye;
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

  setStyle(style, { now = this.stillPictures } = {}) {
    this.lookGoal = lookOf(style);
    if (now) this.look = this.wantedLook;
  }

  // Show or hide parts of the model: { roof: 1, furniture: 0 }.
  setLayers(shown, { now = this.stillPictures } = {}) {
    this.layerGoal = { ...this.layerGoal, ...shown };
    if (now) this.layers = { ...this.layerGoal };
  }

  get wantedLook() {
    const look = lookWithLayers(this.lookGoal, this.layerGoal);
    return { ...look, clear: Math.max(look.clear, this.finishGoal.clear) };
  }

  // Show the building in another material from the Material Studio.
  setMaterial(material, { now = this.stillPictures } = {}) {
    this.finishGoal = schoolFinish(material);
    if (now) Object.assign(this, { finish: this.finishGoal, look: this.wantedLook });
  }

  setLight(name) {
    this.lightGoal = SCHOOL_LIGHTS[name];
  }

  // Follow another view's camera, so two buildings turn together.
  follow({ turn, tilt, zoom }) {
    Object.assign(this, { turn, tilt, zoom });
  }

  // True while anything is still on its way somewhere.
  get moving() {
    const { eye } = this;
    return this.build < 1 || Boolean(this.walker) || !sameLook(this.look, this.wantedLook) || !sameLook(this.layers, this.layerGoal) || this.furniture % 1 !== 0 || this.light !== this.lightGoal || this.finish !== this.finishGoal
      || !eye || Math.abs(eye.turn - this.turn) + Math.abs(eye.tilt - this.tilt) + Math.abs(eye.zoom - this.zoom) > 0.001
      || (!this.stillPictures && this.fire.length + this.paths.length > 0);
  }

  // The camera and the look follow their goals a little behind, so nothing snaps.
  glide(elapsed) {
    const share = this.stillPictures ? 1 : 1 - Math.exp(-GLIDE * elapsed);
    const { turn, tilt, zoom } = this;
    const eye = this.eye ?? { turn, tilt, zoom };
    this.eye = { turn: mix(eye.turn, turn, share), tilt: mix(eye.tilt, tilt, share), zoom: mix(eye.zoom, zoom, share) };
    this.look = blendLook(this.look, this.wantedLook, share * 0.6);
    this.layers = blendLook(this.layers, this.layerGoal, this.stillPictures ? 1 : 1 - Math.exp(-LAYER_GLIDE * elapsed));
    this.finish = blendFinish(this.finish, this.finishGoal, share * 0.6);
    if (this.light === this.lightGoal) return;
    const next = Object.fromEntries(Object.entries(this.light).map(([name, value]) => [name, blend(value, this.lightGoal[name], share * 0.6)]));
    this.light = Math.max(...next.from.map((v, i) => Math.abs(v - this.lightGoal.from[i]))) < 0.004 ? this.lightGoal : next;
    this.placeSun();
  }

  updateCamera() {
    const { eye, look } = this;
    const flat = this.flat * this.flat * (3 - 2 * this.flat); // starts and ends gently
    const wholeTurns = Math.round(eye.turn / (Math.PI * 2)) * Math.PI * 2;
    const turn = mix(eye.turn, wholeTurns, flat);
    const tilt = mix(eye.tilt, FROM_ABOVE, flat);
    const degrees = mix(VIEW_DEGREES, FLAT_DEGREES, flat);
    const { width, height } = this.school;
    const direction = [
      Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt),
    ];
    const m = GROUND_MARGIN + look.explode * APART.outward * 0.5;
    const [bottom, top] = [BASE_BOTTOM + look.explode * APART.ground, WALL_HEIGHT + look.explode * APART.walls];
    const corners = [[-m, -m], [width + m, -m], [-m, height + m], [width + m, height + m]]
      .flatMap(([x, y]) => [this.toWorld(x, y, bottom), this.toWorld(x, y, top)]);
    const cameraAt = (away) => multiply(
      perspective(degrees, this.canvas.width / this.canvas.height, away / 12, away * 3),
      lookAt(direction.map((d) => d * away), [0, 0, 0]));
    const edgesAt = (away) => {
      const spots = corners.map((corner) => project(cameraAt(away), corner));
      const [xs, ys] = [spots.map((p) => p.x), spots.map((p) => p.y)];
      return { left: Math.min(...xs), right: Math.max(...xs), low: Math.min(...ys), high: Math.max(...ys), behind: spots.some((p) => p.depth <= 0) };
    };
    // Move back until the whole building fits its part of the picture.
    const [x0, x1, y0, y1] = this.frame.map((edge, i) => mix(edge, this.flatFrame[i], flat));
    let near = Math.max(width, height) * 0.6;
    let far = near * 60;
    for (let i = 0; i < 20; i++) {
      const middle = (near + far) / 2;
      const edges = edgesAt(middle);
      const fits = !edges.behind && edges.right - edges.left < x1 - x0 && edges.high - edges.low < y1 - y0;
      if (fits) far = middle;
      else near = middle;
    }
    const away = far / mix(eye.zoom, 1, flat);
    const edges = edgesAt(away);
    this.eyePlace = direction.map((d) => d * away);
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
    this.glide(elapsed);
    this.updateFurniture(simulation, elapsed);
    if (this.walker?.student.status === 'safe') this.walkWith(null);
    if (this.walker) this.updateWalkingCamera(elapsed);
    else this.updateCamera();
    this.updateItems(closedExits);
    this.paint({ ...this.items, extra: this.fireItems(now), people: this.peopleItems(simulation.students) });
    this.drawLabels(closedExits, simulation.seconds > 0 ? 0.45 : 1, now);
  }

  // The building only changes while something moves, so its shapes are kept until then.
  updateItems(closedExits) {
    const { build, flat, furniture, walker, look, layers } = this;
    const key = [build, flat, furniture, Boolean(walker), ...Object.values(look), ...Object.values(layers), ...closedExits].join();
    if (key === this.itemsKey && this.finish === this.finishDrawn) return;
    Object.assign(this, { itemsKey: key, finishDrawn: this.finish });
    this.items = buildingItems(this, closedExits);
    this.itemsAreNew = true;
  }

  paint({ base, shell, panes, plants, roof, extra, people }) {
    const { gl } = this;
    if (this.itemsAreNew || extra.length || this.hadExtra) fillItems(gl, this.boxes, [...base, ...extra]);
    this.hadExtra = extra.length > 0;
    if (this.itemsAreNew) [[this.shell, shell], [this.panes, panes], [this.plants, plants], [this.roofing, roof]].forEach(([items, numbers]) => fillItems(gl, items, numbers));
    this.itemsAreNew = false;
    fillItems(gl, this.people, people);
    gl.enable(gl.DEPTH_TEST);
    this.drawShadows();
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.drawSolids();
    this.drawFloor();
    this.drawShell();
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
    this.setDepth({ sun: this.sun });
    drawItems(gl, this.boxes);
    if (this.look.clear < 0.5) drawItems(gl, this.shell);
    if (this.layers.roof > 0.5) drawItems(gl, this.roofing);
    drawItems(gl, this.plants);
    drawItems(gl, this.people);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // Settings that both the solid shapes and the floor need.
  get shared() {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.shadow.texture);
    return { camera: this.camera, sun: this.sun, shadows: 2, paper: this.look.paper, clay: this.look.clay, eye: this.eyePlace };
  }

  drawSolids() {
    const { gl } = this;
    const lines = this.walker ? 0 : this.look.lines;
    this.setSolid({ ...this.shared, toSun: this.toSun, sunColor: this.light.sun, skyColor: this.light.sky, indoors: this.walker ? 1 : 0, lines, alpha: 1, people: 0 });
    drawItems(gl, this.boxes);
    this.setSolid({ lines: 0 }); // round shapes have no edges to draw
    drawItems(gl, this.plants);
    this.setSolid({ people: 1, lines });
    drawItems(gl, this.people);
  }

  // Walls come last. When they're see-through, only the nearest one is drawn, so
  // rows of walls don't pile up into fog.
  drawShell() {
    const { gl } = this;
    const clear = this.walker ? 0 : this.look.clear;
    this.setSolid({ ...this.shared, people: 0, alpha: mix(1, CLEAR_WALLS, clear) });
    if (clear > 0) this.drawClear(this.shell);
    else drawItems(gl, this.shell);
    if (this.panes.count > 0) {
      this.setSolid({ alpha: mix(CLEAR_PANES, 1, this.look.paper) });
      this.drawClear(this.panes);
    }
    if (this.roofing.count > 0) {
      this.setSolid({ alpha: this.layers.roof * mix(1, CLEAR_WALLS, clear) });
      this.drawClear(this.roofing);
    }
  }

  drawClear(items) {
    const { gl } = this;
    gl.colorMask(false, false, false, false);
    drawItems(gl, items);
    gl.colorMask(true, true, true, true);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    drawItems(gl, items);
    gl.disable(gl.BLEND);
    gl.depthFunc(gl.LESS);
  }

  drawFloor() {
    const { gl } = this;
    const shown = part(this.build, 0.38, 0.52) * this.layers.floor;
    if (shown === 0) return;
    this.setFloor({ ...this.shared, size: [this.school.width, this.school.height], shown, plan: 0, heat: 1, tone: onFloor(this.light).map((v, i) => v / onFloor(morning)[i]) });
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
