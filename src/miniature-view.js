// The school miniature: a decorative model for the home page and Model Explorer.
// It was sculpted by tools/miniature and is lit and drawn live here. It isn't a
// floor plan and has nothing to do with the simulation.
import { recoverGraphics } from './gl-recovery.js';
import { createPrograms, createSetter, createShadowMap, createTarget, createTexture, timeDrawing } from './gl.js';
import { usualLayers } from './model-layers.js';
import { ORIGINAL, campusFinish } from './model-materials.js';
import * as shaders from './miniature-shaders.js';
import { DEGREES, MIDDLE, cameraFor } from './miniature-camera.js';
import { lookAt, multiply, orthographic, project } from './view3d-math.js';

const MODEL = new URL('../models/miniature.bin.gz', import.meta.url);
const [HEADER, BYTES] = [20, 16];
const SUN_REACH = 15.5;
const TRIAL = { width: 320, height: 200, leaves: 0.45, times: 3 };
const hex = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
const COLORS = ['#e6dac9', '#dcc09a', '#cfa476', '#1f4633', '#8fa78a', '#4b4526', '#a99f92', '#ffe2b0',
  '#5f7f69', '#6f8d6f', '#fbf7ee', '#51463a', '#d8cbb7', '#cbb089', '#9a6a42', '#e6dcc8',
  '#7d8588', '#8a9f50', '#c08a56', '#cfc1ab'].flatMap(hex);

const drawingOf = (size) => Object.assign(document.createElement('canvas'), { width: size, height: size }).getContext('2d');

// Soft leaf shadows, painted once. White means shade. The leaves are drawn sharp and blurred all
// together: blurring each of the 1,782 by itself kept the browser from drawing anything for seconds.
function foliagePicture() {
  const [size, edge] = [512, 16]; // the edge gives the blur something to mix in where the picture repeats
  const sharp = drawingOf(size + edge * 2);
  sharp.fillRect(0, 0, size + edge * 2, size + edge * 2);
  sharp.translate(edge, edge);
  sharp.fillStyle = '#fff';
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
        sharp.beginPath();
        sharp.ellipse(x + dx + Math.cos(turn + side) * far, y + dy + Math.sin(turn + side) * far, 15 * leaf, 6.5 * leaf, turn + side * open, 0, 7);
        sharp.fill();
      }));
    }
  }
  const soft = drawingOf(size);
  soft.filter = 'blur(4.5px)';
  soft.drawImage(sharp.canvas, -edge, -edge);
  return soft.canvas;
}

// Counts the bytes as they arrive, so the loading picture shows real progress.
async function loadModel(onProgress) {
  const reply = await fetch(MODEL);
  if (!reply.ok) throw new Error('The miniature model could not be loaded');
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

// The order the graphics card program lists them in.
const LAYER_ORDER = ['roof', 'exterior', 'structure', 'furniture', 'landscaping', 'floor'];

export class MiniatureView {
  static async open(canvas, onProgress = () => {}) {
    // The file comes first. If it can't load, the canvas is still free for the pictures.
    const model = await loadModel(onProgress);
    const view = new MiniatureView(canvas);
    await view.openGraphics();
    view.fill(model);
    await timeDrawing(view.gl, () => {}); // resizing before the card has caught up would freeze the page
    view.resize();
    return view;
  }

  constructor(canvas) {
    // Some computers refuse the fast settings but still draw with the plain ones.
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance' }) ?? canvas.getContext('webgl2', { alpha: true });
    if (!gl) throw new Error('3D view: this browser has no WebGL2');
    Object.assign(this, {
      canvas, gl, turn: -0.12, tilt: 0.16, zoom: 1, pan: [0, 0], frame: [0, 0], fit: [0.94, 0.86], build: 1, leafShare: 1, sharpness: 2,
      look: { paper: 0, clay: 0, clear: 0, explode: 0, cut: 0, lines: 0 },
      light: { sun: 1, warmth: 0.5, sky: 1, lamps: 0.6, angle: 0, dapple: 1 },
      spot: { x: 0.5, y: 0.5, power: 0 }, room: true, layers: usualLayers({ roof: 1 }), finish: campusFinish(ORIGINAL),
    });
    recoverGraphics(canvas, async () => { this.solid = null; await this.openGraphics(); this.fill(await loadModel(() => {})); this.resize(); });
  }

  async openGraphics() {
    const { gl } = this;
    const programs = await createPrograms(gl, {
      setSolid: [shaders.SOLID_VERTEX, shaders.SOLID_FRAGMENT],
      setLeaf: [shaders.LEAF_VERTEX, shaders.LEAF_FRAGMENT],
      setShadow: [shaders.SHADOW_VERTEX, shaders.SHADOW_FRAGMENT],
      setEdge: [shaders.SOLID_VERTEX, shaders.EDGE_FRAGMENT],
      setLines: [shaders.FULL_VERTEX, shaders.LINES_FRAGMENT],
      setRoom: [shaders.FULL_VERTEX, shaders.ROOM_FRAGMENT],
      setGround: [shaders.GROUND_VERTEX, shaders.GROUND_FRAGMENT],
    });
    Object.entries(programs).forEach(([name, made]) => { this[name] = createSetter(gl, made); });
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
  }

  resize() {
    const box = this.canvas.parentElement?.getBoundingClientRect();
    if (!box?.width || !box.height) return;
    this.setSize(box.width, box.height, Math.min(window.devicePixelRatio || 1, this.sharpness));
  }

  setSize(width, height, ratio) {
    const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    this.ratio = ratio;
  }

  // Milliseconds for one small picture with half the leaves.
  async timeOnePicture() {
    const { gl, leafShare } = this;
    this.timing = true;
    this.canvas.style.visibility = 'hidden'; // a small test picture, not one to look at
    this.leafShare = TRIAL.leaves;
    this.setSize(TRIAL.width, TRIAL.height, 1);
    const draw = () => { this.shadowKey = null; this.draw(0); };
    const times = [];
    for (let i = 0; i < TRIAL.times; i++) times.push(await timeDrawing(gl, draw));
    this.leafShare = leafShare;
    this.timing = false;
    this.resize();
    return Math.min(...times.slice(1)); // the first one also prepares the graphics card
  }

  placeCamera() {
    const { canvas: { width, height }, look } = this;
    Object.assign(this, cameraFor({ ...this, aspect: width / height, explode: look.explode }));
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
    const middle = [0, 2, -0.2];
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
    const key = [this.build, this.look.explode, this.look.cut, this.light.angle, this.leafShare, ...Object.values(this.layers)].join();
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
    if (!this.timing && this.canvas.style.visibility) this.canvas.style.visibility = '';
    const { gl, look, light, count, canvas } = this;
    if (!canvas.width || !this.solid) return;
    this.placeCamera();
    this.placeSun();
    const time = now / 1000;
    const warm = light.warmth;
    const shared = {
      camera: this.camera, sun: this.sun, toSun: this.toSun, eye: this.eye, time, build: this.build, explode: look.explode, cut: look.cut,
      sunColor: [2.45, 2.45 * (0.94 - 0.2 * warm), 2.45 * (0.83 - 0.5 * warm)].map((v) => v * light.sun),
      skyTint: [1, 0.965 - 0.03 * warm, 0.93 - 0.08 * warm].map((v) => v * light.sky * 0.56),
      lampPower: light.lamps * 1.7, dapple: light.dapple * 0.62 * (1 - look.paper), clay: look.clay, paper: look.paper, clear: look.clear,
      paperColor: [0.996, 0.973, 0.937], colors: [...this.finish.outside, ...COLORS.slice(3)], inside: this.finish.inside, tint: this.finish.tint, boards: this.finish.boards, panels: this.finish.panels, bigger: this.leafShare < 1 ? 1.35 : 1,
      spotlight: this.spotPlace(), spotPower: this.spot.power, shadows: 0, foliage: 1, forShadow: 0,
      shown: LAYER_ORDER.map((name) => this.layers[name]), landscaping: this.layers.landscaping,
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
    const night = Math.min((1 - Math.min(light.sky, 1)) / 0.7, 1);
    const toward = (color, dusk) => color.map((v, i) => v + (dusk[i] - v) * night);
    this.setRoom({
      night, behind: [(this.frame[0] + this.pan[0] + 1) / 2, (this.frame[1] + this.pan[1] + 0.9) / 2],
      foliage: 1, high: toward([0.957, 0.918, 0.866], [0.055, 0.135, 0.095]), low: toward([0.925, 0.866, 0.792], [0.105, 0.185, 0.130]), time,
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
