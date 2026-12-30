// Turns one scene into another: the first picture breaks into thousands of
// pieces, they swirl across the page, and settle as the second picture.
import { createProgram, createSetter, createTexture } from './gl.js';
import { over } from './fx.js';
import { allows, quality, settings } from './motion-setting.js';

const SECONDS = 1.15;
const VERTEX = `#version 300 es
precision highp float;
uniform sampler2D before; uniform sampler2D after; uniform vec2 grid; uniform float share; uniform float direction; uniform float wild; uniform float pieceSize;
out vec4 paint;
float random(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  float id = float(gl_VertexID);
  vec2 cell = vec2(mod(id, grid.x), floor(id / grid.x));
  vec2 home = (cell + 0.5) / grid;
  float r1 = random(id), r2 = random(id + 71.7), r3 = random(id + 193.1);
  // The break-up sweeps across the page instead of happening everywhere at once.
  float front = direction > 0.0 ? 1.0 - home.x : home.x;
  float t = clamp((share * 1.65 - front * 0.4 - r3 * 0.25), 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  float loose = sin(t * 3.14159);
  vec2 away = vec2(-direction * (0.10 + 0.16 * r1), (r2 - 0.55) * 0.34);
  vec2 swirl = vec2(sin(home.y * 9.0 + t * 5.0 + r1 * 3.0), cos(home.x * 8.0 - t * 4.0 + r2 * 3.0)) * 0.05;
  vec2 at = home + (away * (1.0 - t) * 1.2 + away * t * -0.8 + swirl) * loose * wild;
  vec4 a = textureLod(before, home, 0.0), b = textureLod(after, home, 0.0);
  vec4 color = mix(a, b, smoothstep(0.35, 0.65, t));
  color.rgb = mix(color.rgb, vec3(0.765, 0.592, 0.271) * color.a, loose * 0.35 * step(0.72, r1));
  paint = color;
  gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0);
  gl_PointSize = color.a < 0.03 ? 0.0 : pieceSize * mix(1.0, 0.35 + 0.5 * r2, loose);
}`;
const FRAGMENT = `#version 300 es
precision highp float; in vec4 paint; out vec4 result;
void main() { result = paint; }`;

export class Dissolve {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true });
    if (!gl) throw new Error('Chapter change: this browser has no WebGL2');
    Object.assign(this, { canvas, gl, set: createSetter(gl, createProgram(gl, VERTEX, FRAGMENT)), pictures: [createTexture(gl, gl.LINEAR), createTexture(gl, gl.LINEAR)], points: gl.createVertexArray() });
  }

  load(slot, picture) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(gl.TEXTURE_2D, this.pictures[slot]);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  }

  // `before` and `after` are canvases the same shape as the page area.
  async play(before, after, direction = 1) {
    if (!allows('pages')) return;
    const { gl, canvas } = this;
    canvas.hidden = false; // a hidden canvas has no size to measure
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    this.load(0, before);
    this.load(1, after);
    const step = quality() === 'low' ? 7 : 4;
    const grid = [Math.floor(box.width / step), Math.floor(box.height / step)];
    await over(SECONDS, (share) => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.set({ before: 0, after: 1, grid, share, direction, wild: 0.6 + 0.6 * settings().intensity, pieceSize: step * ratio + 0.6 });
      gl.bindVertexArray(this.points);
      gl.drawArrays(gl.POINTS, 0, grid[0] * grid[1]);
    });
    canvas.hidden = true;
  }
}
