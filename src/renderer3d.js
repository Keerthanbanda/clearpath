// The 3D view, written directly in WebGL2 (the browser's graphics language).
// It takes the same calls as the flat Renderer, so the page can swap them.
import { WALL } from './school.js';
import { CrowdView } from './crowd-view.js';
import { walkingPath } from './routes.js';
import { boxShape, personShape } from './shapes3d.js';
import { SIGN_GREEN, SIGN_RED, drawSign } from './signs.js';
import { lookAt, multiply, perspective, project } from './view3d-math.js';

const VIEW_DEGREES = 30;
const WALL_HEIGHT = 3.6; // cells, so 1.8 m: low enough to see over
const PERSON = 3; // cells tall
const FLOOR_THICKNESS = 0.8;
const SIGN_PIXELS = 30;
const LOWEST_TILT = 0.35;
const HIGHEST_TILT = 1.45;
const NUMBERS_PER_ITEM = 9; // position, size, color
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const THEMES = {
  light: { wall: '#a9bbb1', room: '#ffffff', hallway: '#c9ecd7', slab: '#aebbb4', walk: '#14201b', chair: '#1f6fe0', text: '#14201b' },
  green: { wall: '#f4fbf7', room: '#0a6a45', hallway: '#2f9d70', slab: '#004b2e', walk: '#ffcf3f', chair: '#ffffff', text: '#ffffff' },
};

const SOLID_VERTEX = `#version 300 es
layout(location=0) in vec3 corner; layout(location=1) in vec3 normal;
layout(location=2) in vec3 place; layout(location=3) in vec3 size; layout(location=4) in vec3 color;
uniform mat4 camera; out vec3 shade;
void main() {
  float light = 0.62 + 0.38 * max(dot(normalize(normal / size), normalize(vec3(0.35, 1.0, 0.55))), 0.0);
  shade = color * light;
  gl_Position = camera * vec4(corner * size + place, 1.0);
}`;
const SOLID_FRAGMENT = `#version 300 es
precision mediump float; in vec3 shade; out vec4 result;
void main() { result = vec4(shade, 1.0); }`;
const FLOOR_VERTEX = `#version 300 es
layout(location=0) in vec2 corner; uniform mat4 camera; uniform vec2 size; out vec2 at;
void main() { at = corner; gl_Position = camera * vec4((corner.x - 0.5) * size.x, 0.02, (corner.y - 0.5) * size.y, 1.0); }`;
const FLOOR_FRAGMENT = `#version 300 es
precision mediump float; in vec2 at; uniform sampler2D plan; uniform sampler2D heat; out vec4 result;
void main() {
  vec4 base = texture(plan, at);
  if (base.a < 0.5) discard;
  vec4 hot = texture(heat, at);
  result = vec4(mix(base.rgb, hot.rgb / max(hot.a, 0.001), hot.a), 1.0);
}`;

function createProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(([type, source]) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  });
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`3D view: ${gl.getProgramInfoLog(program)}`);
  }
  return program;
}

export class Renderer3D {
  // `canvas` shows the building. `labels` sits on top and shows signs and names.
  constructor(canvas, labels, school, { theme = 'light', turn = -0.32, tilt = 0.92, zoom = 1, showNames = true } = {}) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
    if (!gl) throw new Error('3D view: this browser has no WebGL2');
    this.startView = { turn, tilt, zoom };
    Object.assign(this, { canvas, labels, gl, showNames, colors: THEMES[theme], onGreen: theme === 'green' });
    this.context = labels.getContext('2d');
    this.solid = createProgram(gl, SOLID_VERTEX, SOLID_FRAGMENT);
    this.floor = createProgram(gl, FLOOR_VERTEX, FLOOR_FRAGMENT);
    this.boxes = this.createItems(boxShape());
    this.people = this.createItems(personShape());
    this.plan = this.createTexture(gl.NEAREST);
    this.heat = this.createTexture(gl.LINEAR);
    this.floorShape = gl.createVertexArray();
    gl.bindVertexArray(this.floorShape);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.stillPictures = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.setSchool(school);
  }

  // A shape that is drawn many times, each with its own place, size and color.
  createItems(shape) {
    const { gl } = this;
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    const attribute = (index, stride, offset, perItem) => {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, 3, gl.FLOAT, false, stride * 4, offset * 4);
      gl.vertexAttribDivisor(index, perItem);
    };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, shape, gl.STATIC_DRAW);
    attribute(0, 6, 0, 0);
    attribute(1, 6, 3, 0);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    [2, 3, 4].forEach((index, i) => attribute(index, NUMBERS_PER_ITEM, i * 3, 1));
    return { array, buffer, corners: shape.length / 6 };
  }

  createTexture(filter) {
    const { gl } = this;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((name) =>
      gl.texParameteri(gl.TEXTURE_2D, name, filter));
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((name) =>
      gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE));
    return texture;
  }

  setSchool(school) {
    this.school = school;
    this.changes = [];
    this.paths = [];
    this.fire = [];
    Object.assign(this, this.startView);
    this.wallBoxes = this.findWalls();
    this.drawPlanPicture();
    this.reset();
    this.resize();
  }

  reset() {
    this.crowd = new CrowdView(this.school);
  }

  // Turn wall cells into as few long boxes as possible.
  findWalls() {
    const { width, height, cells } = this.school;
    const isSpace = (x, y) => x >= 0 && y >= 0 && x < width && y < height && cells[y * width + x] !== WALL;
    const isWall = (x, y) => x < width && cells[y * width + x] === WALL
      && [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => isSpace(x + dx, y + dy)));
    const open = new Map(); // boxes that could still grow downward
    const done = [];
    for (let y = 0; y < height; y++) {
      const row = new Set();
      for (let x = 0; x < width; x++) {
        if (!isWall(x, y)) continue;
        const start = x;
        while (isWall(x + 1, y)) x++;
        const key = `${start}-${x}`;
        row.add(key);
        if (open.has(key)) open.get(key).h += 1;
        else open.set(key, { x: start, y, w: x - start + 1, h: 1 });
      }
      [...open.keys()].filter((key) => !row.has(key)).forEach((key) => {
        done.push(open.get(key));
        open.delete(key);
      });
    }
    return [...done, ...open.values()];
  }

  // The floor is one picture with a pixel for each cell.
  drawPlanPicture() {
    const { gl, colors } = this;
    const { width, height, cells, rooms } = this.school;
    const picture = Object.assign(document.createElement('canvas'), { width, height });
    const c = picture.getContext('2d');
    c.fillStyle = colors.hallway;
    cells.forEach((type, i) => { if (type !== WALL) c.fillRect(i % width, Math.floor(i / width), 1, 1); });
    c.fillStyle = colors.room;
    rooms.forEach((r) => c.fillRect(r.x, r.y, r.w, r.h));
    gl.bindTexture(gl.TEXTURE_2D, this.plan);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  }

  // Grid cells to 3D: the middle of the school is the middle of the world.
  toWorld(x, y, up = 0) {
    return [x - this.school.width / 2, up, y - this.school.height / 2];
  }

  resize() {
    const space = this.canvas.parentElement.getBoundingClientRect();
    if (space.width === 0 || space.height === 0) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.ratio = ratio;
    [this.canvas, this.labels].forEach((canvas) => {
      canvas.width = Math.round(space.width * ratio);
      canvas.height = Math.round(space.height * ratio);
    });
  }

  // Drag to turn the building, scroll or pinch to zoom.
  orbit(dx, dy) {
    this.turn -= dx * 0.006;
    this.tilt = Math.min(Math.max(this.tilt + dy * 0.005, LOWEST_TILT), HIGHEST_TILT);
  }

  updateCamera() {
    const aspect = this.canvas.width / this.canvas.height;
    const { width, height } = this.school;
    const direction = [
      Math.sin(this.turn) * Math.cos(this.tilt), Math.sin(this.tilt), Math.cos(this.turn) * Math.cos(this.tilt),
    ];
    const corners = [[0, 0], [width, 0], [0, height], [width, height]]
      .flatMap(([x, y]) => [this.toWorld(x, y), this.toWorld(x, y, WALL_HEIGHT * 2)]);
    const cameraAt = (away) => multiply(perspective(VIEW_DEGREES, aspect, away / 20, away * 4),
      lookAt(direction.map((d) => d * away), [0, 0, 0]));
    // Move back until every corner of the building fits.
    let near = Math.max(width, height) * 0.6;
    let far = near * 12;
    for (let i = 0; i < 18; i++) {
      const middle = (near + far) / 2;
      const camera = cameraAt(middle);
      const fits = corners.map((corner) => project(camera, corner))
        .every((p) => p.depth > 0 && Math.abs(p.x) < 0.94 && Math.abs(p.y) < 0.9);
      if (fits) far = middle;
      else near = middle;
    }
    this.camera = cameraAt(far / this.zoom);
  }

  toScreen(x, y, up) {
    const p = project(this.camera, this.toWorld(x, y, up));
    return { x: ((p.x + 1) / 2) * this.labels.width, y: ((1 - p.y) / 2) * this.labels.height };
  }

  signSpot(exit) {
    const out = { left: [-4, 0], right: [4, 0], top: [0, -4], bottom: [0, 4] }[exit.side];
    return this.toScreen(exit.x + exit.w / 2 + out[0], exit.y + exit.h / 2 + out[1], WALL_HEIGHT);
  }

  exitAt(clientX, clientY) {
    if (!this.camera) return undefined;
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
    const { gl } = this;
    this.crowd.update(simulation, simulatedSeconds);
    this.updateCamera();
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    this.drawFloor();
    this.drawItems(this.boxes, [...this.buildingItems(closedExits), ...this.fireItems(now)]);
    this.drawItems(this.people, this.peopleItems(simulation.students));
    this.drawLabels(closedExits, simulation.seconds > 0 ? 0.45 : 1, now);
  }

  drawFloor() {
    const { gl, floor } = this;
    gl.useProgram(floor);
    gl.uniformMatrix4fv(gl.getUniformLocation(floor, 'camera'), false, this.camera);
    gl.uniform2f(gl.getUniformLocation(floor, 'size'), this.school.width, this.school.height);
    gl.uniform1i(gl.getUniformLocation(floor, 'heat'), 1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.heat);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.crowd.heatPicture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.plan);
    gl.bindVertexArray(this.floorShape);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  buildingItems(closedExits) {
    const { colors } = this;
    const box = ({ x, y, w, h }, up, tall, color) =>
      [...this.toWorld(x + w / 2, y + h / 2, up), w, tall, h, ...rgb(color)];
    const { rooms, hallways, exits } = this.school;
    return [
      ...this.wallBoxes.flatMap((wall) => box(wall, -FLOOR_THICKNESS, WALL_HEIGHT + FLOOR_THICKNESS, colors.wall)),
      ...[...rooms, ...hallways].flatMap((space) => box(space, -FLOOR_THICKNESS, FLOOR_THICKNESS - 0.05, colors.slab)),
      ...exits.flatMap((exit) => box(exit, 0, closedExits.has(exit.id) ? WALL_HEIGHT : 0.3,
        closedExits.has(exit.id) ? SIGN_RED : SIGN_GREEN)),
    ];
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
    const colors = { walk: rgb(this.colors.walk), chair: rgb(this.colors.chair), stranded: rgb(SIGN_RED) };
    return students.filter((s) => s.status !== 'safe').flatMap((s) => {
      const at = this.crowd.places.get(s.id);
      const color = s.status === 'stranded' ? colors.stranded : s.wheelchair ? colors.chair : colors.walk;
      const [wide, tall] = s.wheelchair ? [4.6, PERSON * 0.95] : [2.5, PERSON + (s.id % 5) * 0.1];
      return [...this.toWorld(at.x, at.y), wide, tall, wide, ...color];
    });
  }

  drawItems(items, numbers) {
    const { gl, solid } = this;
    gl.useProgram(solid);
    gl.uniformMatrix4fv(gl.getUniformLocation(solid, 'camera'), false, this.camera);
    gl.bindVertexArray(items.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, items.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(numbers), gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, items.corners, numbers.length / NUMBERS_PER_ITEM);
  }

  drawLabels(closedExits, pathStrength, now) {
    const c = this.context;
    c.clearRect(0, 0, this.labels.width, this.labels.height);
    this.drawPaths(pathStrength, now);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    if (this.showNames) this.drawRoomNames();
    for (const exit of this.school.exits) {
      const spot = this.signSpot(exit);
      drawSign(c, {
        ...spot, size: SIGN_PIXELS * this.ratio, blocked: closedExits.has(exit.id), facingLeft: spot.x < this.labels.width / 2, onGreen: this.onGreen,
      });
      if (!this.showNames) continue;
      c.font = `800 ${13 * this.ratio}px Overpass, sans-serif`;
      c.fillStyle = closedExits.has(exit.id) ? SIGN_RED : SIGN_GREEN;
      c.strokeStyle = this.colors.room;
      c.lineWidth = 4 * this.ratio;
      const away = spot.y < this.labels.height / 2 ? -1 : 1; // keep names off the building
      const y = spot.y + away * SIGN_PIXELS * 0.8 * this.ratio;
      c.strokeText(exit.name, spot.x, y);
      c.fillText(exit.name, spot.x, y);
    }
  }

  drawPaths(strength, now) {
    const c = this.context;
    c.save();
    c.globalAlpha = strength;
    c.strokeStyle = SIGN_GREEN;
    c.lineWidth = 5 * this.ratio;
    c.lineCap = 'round';
    c.setLineDash([9 * this.ratio, 11 * this.ratio]);
    c.lineDashOffset = this.stillPictures ? 0 : -(now / 1000) * 24 * this.ratio;
    this.paths.forEach((points) => {
      c.beginPath();
      points.map((p) => this.toScreen(p.x, p.y, 0.2)).forEach((p) => c.lineTo(p.x, p.y));
      c.stroke();
    });
    c.restore();
  }

  drawRoomNames() {
    const c = this.context;
    const moved = new Set(this.changes.map((change) => change.room));
    for (const room of this.school.rooms) {
      const spot = this.toScreen(room.x + room.w / 2, room.y + room.h * 0.3, 0);
      const left = this.toScreen(room.x, room.y + room.h * 0.3, 0);
      const right = this.toScreen(room.x + room.w, room.y + room.h * 0.3, 0);
      c.font = `${moved.has(room.name) ? 800 : 600} ${12.5 * this.ratio}px Overpass, sans-serif`;
      if (c.measureText(room.name).width > Math.hypot(right.x - left.x, right.y - left.y) * 1.05) continue;
      c.strokeStyle = this.colors.room;
      c.lineWidth = 4 * this.ratio;
      c.strokeText(room.name, spot.x, spot.y);
      c.fillStyle = moved.has(room.name) ? SIGN_GREEN : this.colors.text;
      c.fillText(room.name, spot.x, spot.y);
    }
  }
}
