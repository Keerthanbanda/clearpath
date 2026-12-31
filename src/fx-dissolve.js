// Turns one picture into another: it breaks into thousands of small tiles that
// swirl across the page and settle as the second picture. `share` (0 to 1) says how
// far along it is, so scrolling can drive it forward and backward.
import { clamp, smooth } from './fx.js';
import { canUseWebGL2, createProgram, createSetter, createTexture } from './gl.js';
import { recoverGraphics } from './gl-recovery.js';
import { quality, settings } from './motion-setting.js';

const VERTEX = `#version 300 es
precision highp float;
uniform vec2 grid; uniform float share; uniform float wild; uniform float pieceSize;
out vec2 home; out float changed; out float gold;
float random(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  float id = float(gl_VertexID);
  vec2 cell = vec2(mod(id, grid.x), floor(id / grid.x));
  home = (cell + 0.5) / grid;
  float r1 = random(id), r2 = random(id + 71.7), r3 = random(id + 193.1);
  // The break-up sweeps across the page instead of happening everywhere at once.
  float t = clamp(share * 1.65 - (1.0 - home.x) * 0.4 - r3 * 0.25, 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  float loose = sin(t * 3.14159);
  vec2 swirl = vec2(sin(home.y * 9.0 + t * 5.0 + r1 * 3.0), cos(home.x * 8.0 - t * 4.0 + r2 * 3.0)) * 0.06;
  vec2 away = vec2(-(0.12 + 0.2 * r1), (r2 - 0.55) * 0.4) * (1.2 - 2.0 * t);
  vec2 at = home + (away + swirl) * loose * wild;
  changed = smoothstep(0.35, 0.65, t);
  gold = loose * 0.45 * step(0.78, r1);
  gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0);
  gl_PointSize = pieceSize * mix(1.0, 0.3 + 0.55 * r2, loose);
}`;
// Each tile carries its own part of both pictures, so at rest the picture is whole.
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 home; in float changed; in float gold; out vec4 result;
uniform sampler2D before; uniform sampler2D after; uniform vec2 grid;
void main() {
  vec2 at = home + (gl_PointCoord - 0.5) / grid;
  vec4 color = mix(texture(before, at), texture(after, at), changed);
  if (color.a < 0.004) discard;
  color.rgb = mix(color.rgb, vec3(0.765, 0.592, 0.271) * color.a, gold);
  result = color;
}`;
const tileSize = () => (quality() === 'low' ? 8 : 5);
const wildness = () => 0.6 + 0.6 * settings().intensity;

class GraphicsDissolve {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true });
    if (!gl) throw new Error('The particle effect needs WebGL2');
    Object.assign(this, { canvas, gl });
    this.openGraphics();
    recoverGraphics(canvas, () => this.openGraphics(), { quiet: true });
  }

  openGraphics() {
    const { gl } = this;
    this.set = createSetter(gl, createProgram(gl, VERTEX, FRAGMENT));
    this.pictures = [createTexture(gl, gl.LINEAR), createTexture(gl, gl.LINEAR)];
    this.points = gl.createVertexArray();
  }

  // Pictures are canvases the same shape as this one. `null` means nothing there.
  prepare(before, after, { width, height }) {
    const { gl, canvas } = this;
    this.ratio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(width * this.ratio);
    canvas.height = Math.round(height * this.ratio);
    this.grid = [width, height].map((n) => Math.ceil(n / tileSize()));
    [before, after].forEach((picture, slot) => {
      gl.activeTexture(gl.TEXTURE0 + slot);
      gl.bindTexture(gl.TEXTURE_2D, this.pictures[slot]);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture ?? new ImageData(1, 1));
    });
  }

  draw(share) {
    const { gl, canvas, grid } = this;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.pictures.forEach((picture, slot) => { gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, picture); });
    this.set({ before: 0, after: 1, grid, share, wild: wildness(), pieceSize: Math.ceil(Math.max(canvas.width / grid[0], canvas.height / grid[1])) });
    gl.bindVertexArray(this.points);
    gl.drawArrays(gl.POINTS, 0, grid[0] * grid[1]);
  }
}

// The same tiles without a graphics card: copied pixel by pixel on a 2D canvas.
export class PlainDissolve {
  constructor(canvas) {
    Object.assign(this, { canvas, page: canvas.getContext('2d') });
  }

  prepare(before, after, { width, height }) {
    const [w, h] = [Math.round(width), Math.round(height)];
    Object.assign(this.canvas, { width: w, height: h });
    this.pixels = [before, after].map((picture) => {
      if (!picture) return new Uint32Array(w * h);
      const c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
      c.drawImage(picture, 0, 0, w, h);
      return new Uint32Array(c.getImageData(0, 0, w, h).data.buffer);
    });
    this.sheet = this.page.createImageData(w, h);
    this.tiles = this.findTiles(w, h);
  }

  // Only tiles with something on them, each with its own random numbers.
  findTiles(w, h) {
    const size = tileSize();
    const filled = (x, y) => this.pixels.some((p) => p[y * w + x] >>> 24 || p[Math.min(y + size - 1, h - 1) * w + Math.min(x + size - 1, w - 1)] >>> 24);
    const tiles = [];
    for (let y = 0; y < h; y += size) for (let x = 0; x < w; x += size) if (filled(x, y)) tiles.push(x, y, Math.random(), Math.random(), Math.random());
    this.size = size;
    return Float32Array.from(tiles);
  }

  draw(share) {
    const { canvas: { width: w, height: h }, tiles, sheet, size } = this;
    const out = new Uint32Array(sheet.data.buffer);
    out.fill(0);
    const wild = wildness();
    for (let i = 0; i < tiles.length; i += 5) {
      const [x, y, r1, r2, r3] = [tiles[i], tiles[i + 1], tiles[i + 2], tiles[i + 3], tiles[i + 4]];
      const [hx, hy] = [x / w, y / h];
      const t = smooth(clamp(share * 1.65 - (1 - hx) * 0.4 - r3 * 0.25));
      const loose = Math.sin(t * Math.PI) * wild;
      const back = 1.2 - 2 * t;
      const left = Math.round(x + (-(0.12 + 0.2 * r1) * back + Math.sin(hy * 9 + t * 5 + r1 * 3) * 0.06) * loose * w);
      const top = Math.round(y + ((r2 - 0.55) * 0.4 * back + Math.cos(hx * 8 - t * 4 + r2 * 3) * 0.06) * loose * h);
      const from = this.pixels[t < 0.5 ? 0 : 1];
      const shown = loose > 0.05 ? Math.max(Math.round(size * (1 - Math.min(loose, 1) * (0.7 - 0.55 * r2))), 1) : size;
      for (let dy = 0; dy < shown; dy++) {
        const [py, sy] = [top + dy, y + dy];
        if (py < 0 || py >= h || sy >= h) continue;
        for (let dx = 0; dx < shown; dx++) {
          const [px, sx] = [left + dx, x + dx];
          if (px < 0 || px >= w || sx >= w) continue;
          const color = from[sy * w + sx];
          if (color >>> 24) out[py * w + px] = color;
        }
      }
    }
    this.page.putImageData(sheet, 0, 0);
  }
}

export const openDissolve = (canvas) => (canUseWebGL2() ? new GraphicsDissolve(canvas) : new PlainDissolve(canvas));
