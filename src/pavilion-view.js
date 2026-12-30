// The learning pavilion: a decorative model for the home page and Model Explorer.
// It was sculpted by tools/pavilion and is lit and drawn live here. It isn't a
// floor plan and has nothing to do with the simulation.
import { createProgram, createSetter, createShadowMap, createTarget, createTexture } from './gl.js';
import * as shaders from './pavilion-shaders.js';
import { lookAt, multiply, orthographic, perspective, project, slide } from './view3d-math.js';

const MODEL = new URL('../models/pavilion.bin.gz', import.meta.url);
const [HEADER, BYTES] = [20, 16];
const DEGREES = 24;
const MIDDLE = [0.2, 3, -0.8];
const [HALF_WIDTH, HALF_HEIGHT] = [12.3, 5.9]; // meters that must fit in the picture
const SUN_REACH = 14.5;
const [NEAR, FAR] = [4, 120];
const hex = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
const COLORS = ['#efe4d6', '#dcc09a', '#cfa476', '#1f4633', '#8fa78a', '#4b4526', '#a99f92', '#ffe2b0',
  '#5f7f69', '#6f8d6f', '#fbf7ee', '#51463a', '#e6dac8', '#cbb089', '#9a6a42', '#e6dcc8'].flatMap(hex);

// Soft leaf shadows, painted once. White means shade.
function foliagePicture() {
  const size = 512;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const c = canvas.getContext('2d');
  c.fillStyle = '#000';
  c.fillRect(0, 0, size, size);
  c.filter = 'blur(4.5px)';
  c.fillStyle = '#fff';
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let branch = 0; branch < 9; branch++) {
    let [x, y, turn] = [random() * size, random() * size, random() * 6.3];
    const leaf = 0.7 + random() * 0.9;
    for (let i = 0; i < 22; i++) {
      turn += (random() - 0.5) * 0.5;
      const far = 11 + random() * 9;
      const open = 0.6 + random() * 0.7;
      const side = i % 2 ? 1 : -1;
      x += Math.cos(turn) * 9;
      y += Math.sin(turn) * 9;
      [-size, 0, size].forEach((dx) => [-size, 0, size].forEach((dy) => {
        c.beginPath();
        c.ellipse(x + dx + Math.cos(turn + side) * far, y + dy + Math.sin(turn + side) * far, 15 * leaf, 6.5 * leaf, turn + side * open, 0, 7);
        c.fill();
      }));
    }
  }
  return canvas;
}

// Counts the bytes as they arrive, so the loading picture shows real progress.
async function loadModel(onProgress) {
  const reply = await fetch(MODEL);
  if (!reply.ok) throw new Error('The pavilion model could not be loaded');
  const total = Number(reply.headers.get('content-length'));
  let arrived = 0;
  const counter = new TransformStream({
    transform(chunk, out) {
      arrived += chunk.length;
      if (total) onProgress(arrived / total);
      out.enqueue(chunk);
    },
  });
  return new Response(reply.body.pipeThrough(counter).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export class PavilionView {
  static async open(canvas, onProgress = () => {}) {
    const view = new PavilionView(canvas);
    view.fill(await loadModel(onProgress));
    return view;
  }

  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('3D view: this browser has no WebGL2');
    Object.assign(this, {
      canvas, gl, turn: -0.12, tilt: 0.16, zoom: 1, pan: [0, 0], frame: [0, 0], fit: [0.94, 0.86], build: 1, leafShare: 1, sharpness: 2,
      look: { paper: 0, clay: 0, clear: 0, explode: 0, lines: 0 },
      light: { sun: 1, warmth: 0.5, sky: 1, lamps: 0.6, angle: 0, dapple: 1 },
      spot: { x: 0.5, y: 0.5, power: 0 }, room: true,
    });
    const program = (vertex, fragment) => {
      const made = createProgram(gl, vertex, fragment);
      return createSetter(gl, made);
    };
    this.setSolid = program(shaders.SOLID_VERTEX, shaders.SOLID_FRAGMENT);
    this.setLeaf = program(shaders.LEAF_VERTEX, shaders.LEAF_FRAGMENT);
    this.setShadow = program(shaders.SHADOW_VERTEX, shaders.SHADOW_FRAGMENT);
    this.setEdge = program(shaders.SOLID_VERTEX, shaders.EDGE_FRAGMENT);
    this.setLines = program(shaders.FULL_VERTEX, shaders.LINES_FRAGMENT);
    this.setRoom = program(shaders.FULL_VERTEX, shaders.ROOM_FRAGMENT);
    this.setGround = program(shaders.GROUND_VERTEX, shaders.GROUND_FRAGMENT);
    this.shadow = createShadowMap(gl, 2048);
    this.target = createTarget(gl);
    this.foliage = createTexture(gl, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, foliagePicture());
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((name) => gl.texParameteri(gl.TEXTURE_2D, name, gl.REPEAT));
    this.empty = gl.createVertexArray();
  }

  fill(file) {
    const { gl } = this;
    const [points, things, shell, glass, leaves] = new Uint32Array(file, 0, 5);
    this.count = { things, shell, glass, leaves };
    const pointsEnd = HEADER + points * BYTES;
    const leavesStart = pointsEnd + (things + shell + glass) * 4;
    const buffer = (kind, data) => {
      gl.bindBuffer(kind, gl.createBuffer());
      gl.bufferData(kind, data, gl.STATIC_DRAW);
    };
    this.solid = gl.createVertexArray();
    gl.bindVertexArray(this.solid);
    buffer(gl.ARRAY_BUFFER, new Uint8Array(file, HEADER, points * BYTES));
    buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(file, pointsEnd, things + shell + glass));
    [0, 1, 2, 3].forEach((i) => gl.enableVertexAttribArray(i));
    gl.vertexAttribPointer(0, 3, gl.SHORT, true, BYTES, 0);
    gl.vertexAttribIPointer(1, 2, gl.UNSIGNED_BYTE, BYTES, 6);
    gl.vertexAttribPointer(2, 3, gl.BYTE, true, BYTES, 8);
    gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, BYTES, 12);

    this.leaf = gl.createVertexArray();
    gl.bindVertexArray(this.leaf);
    const rows = [0, 0.3, 0.65, 1];
    const corners = rows.flatMap((v) => [-1, v, 0, v, 1, v]);
    const triangles = rows.slice(1).flatMap((_, i) => [0, 1].flatMap((k) => {
      const a = i * 3 + k;
      return [a, a + 1, a + 4, a, a + 4, a + 3];
    }));
    this.leafCorners = triangles.length;
    buffer(gl.ARRAY_BUFFER, new Float32Array(corners));
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(triangles));
    buffer(gl.ARRAY_BUFFER, new Uint8Array(file, leavesStart, leaves * BYTES));
    [1, 2, 3, 4, 5].forEach((i) => { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); });
    gl.vertexAttribPointer(1, 3, gl.SHORT, true, BYTES, 0);
    gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, true, BYTES, 6);
    gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_BYTE, BYTES, 7);
    gl.vertexAttribPointer(4, 4, gl.BYTE, true, BYTES, 8);
    gl.vertexAttribPointer(5, 4, gl.UNSIGNED_BYTE, true, BYTES, 12);
    gl.bindVertexArray(null);
    this.resize();
  }

  resize() {
    const box = this.canvas.parentElement?.getBoundingClientRect();
    if (!box?.width || !box.height) return;
    this.setSize(box.width, box.height, Math.min(window.devicePixelRatio || 1, this.sharpness));
  }

  setSize(width, height, ratio) {
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.ratio = ratio;
  }

  placeCamera() {
    const { canvas: { width, height }, look, zoom, pan } = this;
    const aspect = width / height;
    const reach = Math.tan((DEGREES * Math.PI) / 360);
    const tall = HALF_HEIGHT + look.explode * 2.9;
    const fromAbove = Math.max(this.tilt - 0.3, 0) * 2.6; // looking down, the base needs more height
    const away = Math.max(HALF_WIDTH / (reach * aspect * this.fit[0]), (tall + fromAbove) / (reach * this.fit[1])) / zoom;
    const { turn, tilt } = this;
    const middle = [MIDDLE[0], MIDDLE[1] + look.explode * 2.5, MIDDLE[2]];
    const direction = [Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)];
    this.eye = direction.map((d, i) => middle[i] + d * away);
    this.camera = slide(multiply(perspective(DEGREES, aspect, Math.max(away - 24, 1), away + 40), lookAt(this.eye, middle)),
      this.frame[0] + pan[0], this.frame[1] + pan[1]);
    this.depthRange = [Math.max(away - 24, 1), away + 40];
    this.away = away;
  }

  // Where a point of the model lands on the page, from 0 to 1.
  toScreen(place) {
    const p = project(this.camera, place);
    return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
  }

  placeSun() {
    const { angle } = this.light;
    const direction = [-0.55 * Math.cos(angle) + 0.62 * Math.sin(angle), 0.95, 0.62 * Math.cos(angle) + 0.55 * Math.sin(angle)];
    const length = Math.hypot(...direction);
    this.toSun = direction.map((n) => n / length);
    const middle = [0, 3, -1];
    this.sun = multiply(orthographic(SUN_REACH, 1, 60), lookAt(this.toSun.map((n, i) => middle[i] + n * 30), middle));
  }

  drawMesh(from, count) {
    const { gl } = this;
    gl.bindVertexArray(this.solid);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, from * 4);
  }

  drawLeaves() {
    const { gl } = this;
    gl.bindVertexArray(this.leaf);
    gl.drawElementsInstanced(gl.TRIANGLES, this.leafCorners, gl.UNSIGNED_BYTE, 0, Math.round(this.count.leaves * this.leafShare));
  }

  drawPage(blended = true) {
    const { gl } = this;
    gl.disable(gl.DEPTH_TEST);
    if (blended) gl.enable(gl.BLEND);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
  }

  // The shadows only change when something moves, so they're kept between frames.
  drawShadows(shared) {
    const key = [this.build, this.look.explode, this.light.angle, this.leafShare].join();
    if (key === this.shadowKey) return;
    this.shadowKey = key;
    const { gl, shadow, count } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.frame);
    gl.viewport(0, 0, shadow.size, shadow.size);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    this.setShadow(shared);
    this.drawMesh(0, count.things + count.shell);
    this.setLeaf({ ...shared, forShadow: 1 });
    this.drawLeaves();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  bind(slot, texture) {
    this.gl.activeTexture(this.gl.TEXTURE0 + slot);
    this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
  }

  draw(now) {
    const { gl, look, light, count, canvas } = this;
    if (!canvas.width || !this.solid) return;
    this.placeCamera();
    this.placeSun();
    const time = now / 1000;
    const warm = light.warmth;
    const shared = {
      camera: this.camera, sun: this.sun, toSun: this.toSun, eye: this.eye, time, build: this.build, explode: look.explode,
      sunColor: [2.15, 2.15 * (0.95 - 0.2 * warm), 2.15 * (0.86 - 0.5 * warm)].map((v) => v * light.sun),
      skyTint: [1, 0.985 - 0.02 * warm, 0.97 - 0.06 * warm].map((v) => v * light.sky * 0.62),
      lampPower: light.lamps * 1.7, dapple: light.dapple * 0.62 * (1 - look.paper), clay: look.clay, paper: look.paper, clear: look.clear,
      paperColor: [0.996, 0.973, 0.937], colors: COLORS, bigger: this.leafShare < 1 ? 1.35 : 1,
      spotlight: this.spotPlace(), spotPower: this.spot.power, shadows: 0, foliage: 1, forShadow: 0,
    };
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.bind(0, null);
    this.drawShadows(shared);
    this.bind(0, this.shadow.texture);
    this.bind(1, this.foliage);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (this.room) this.drawRoom(time);
    if (this.hidden) return; // its pieces are flying across the page instead

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    this.setGround(shared);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);

    this.setSolid(shared);
    this.drawMesh(0, count.things);
    if (look.clear === 0) this.drawMesh(count.things, count.shell);
    this.setLeaf(shared);
    if (look.paper < 1) this.drawLeaves();
    this.setSolid(shared);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    if (look.clear > 0) this.drawMesh(count.things, count.shell);
    this.drawMesh(count.things + count.shell, count.glass);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    this.drawLineWork(shared);
  }

  drawRoom(time) {
    const { canvas, light, spot } = this;
    const night = 1 - Math.min(light.sky, 1);
    const tone = (color) => color.map((v, i) => v * (1 - night * [0.42, 0.40, 0.34][i]));
    this.setRoom({
      foliage: 1, high: tone([0.955, 0.918, 0.866]), low: tone([0.925, 0.868, 0.796]), time,
      shape: [canvas.width / canvas.height, 1], dapple: light.dapple * light.sun * (1 - this.look.paper * 0.8), light: [spot.x, 1 - spot.y], glow: spot.power,
    });
    this.drawPage(false);
    this.gl.clear(this.gl.DEPTH_BUFFER_BIT);
  }

  // Lines show during the assembly, and in the blueprint and clear styles.
  drawLineWork(shared) {
    const { gl, look, build, canvas, target, count } = this;
    const early = Math.min(Math.max((0.88 - build) / 0.3, 0), 1);
    const strength = Math.max(look.lines, early);
    if (strength === 0) return;
    target.resize(canvas.width, canvas.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.frame);
    gl.clearColor(0.5, 0.5, 0.5, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.setEdge({ ...shared, build: 1 });
    this.drawMesh(0, count.things + count.shell);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.bind(2, target.color);
    this.bind(3, target.depth);
    this.setLines({ normals: 2, depths: 3, lineColor: [0.07, 0.185, 0.13], strength, drawn: build >= 1 ? 1 : Math.min(Math.max((build - 0.04) / 0.26, 0), 1), width: 0.6 * this.ratio, near: this.depthRange[0], far: this.depthRange[1] });
    this.drawPage();
    this.bind(2, null);
    this.bind(3, null);
  }

  // The pointer light floats a little in front of the model.
  spotPlace() {
    const { spot, eye, canvas } = this;
    const reach = Math.tan((DEGREES * Math.PI) / 360) * this.away;
    const x = (spot.x * 2 - 1 - this.frame[0]) * reach * (canvas.width / canvas.height);
    const y = (1 - spot.y * 2 - this.frame[1]) * reach;
    const [c, s] = [Math.cos(this.turn), Math.sin(this.turn)];
    const flat = Math.hypot(eye[0] - MIDDLE[0], eye[2] - MIDDLE[2]) || 1;
    const front = [(eye[0] - MIDDLE[0]) / flat, (eye[2] - MIDDLE[2]) / flat];
    return [MIDDLE[0] + x * c + front[0] * 2.6, MIDDLE[1] + y, MIDDLE[2] - x * s + front[1] * 2.6];
  }
}
