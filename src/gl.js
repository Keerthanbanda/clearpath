// Small WebGL2 helpers: programs, textures, and shapes that are drawn many times.
export const NUMBERS_PER_ITEM = 9; // position, size, color
export const TOO_SLOW = 120; // milliseconds for one small picture of the campus; above this, pictures feel better
const LOOK_AGAIN = 4; // milliseconds
const LONGEST_DRAWING = 6000;
const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });

function startProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(([type, source]) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  });
  gl.linkProgram(program);
  return program;
}

function finishProgram(gl, program) {
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`3D view: ${gl.getProgramInfoLog(program)}`);
  }
  return program;
}

export const createProgram = (gl, vertex, fragment) => finishProgram(gl, startProgram(gl, vertex, fragment));

// Asking whether a program is ready makes the page wait for it, and links stop working
// meanwhile. So this starts them all, and only asks in a way that doesn't wait.
export async function createPrograms(gl, sources) {
  const extra = gl.getExtension('KHR_parallel_shader_compile');
  const started = Object.entries(sources).map(([name, [vertex, fragment]]) => [name, startProgram(gl, vertex, fragment)]);
  const ready = ([, program]) => gl.getProgramParameter(program, extra.COMPLETION_STATUS_KHR);
  while (extra && !started.every(ready)) {
    if (gl.isContextLost()) throw new Error('3D view: the graphics card stopped');
    await pause(LOOK_AGAIN);
  }
  const finished = [];
  for (const [name, program] of started) {
    if (!extra) await pause(0); // lets a click through between two programs
    finished.push([name, finishProgram(gl, program)]);
  }
  return Object.fromEntries(finished);
}

// Milliseconds until the graphics card has really finished drawing. The page stays free.
export async function timeDrawing(gl, draw) {
  const from = performance.now();
  draw();
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
    if (performance.now() - from > LONGEST_DRAWING || gl.isContextLost()) return Infinity;
    await pause(LOOK_AGAIN);
  }
  gl.deleteSync(fence);
  return performance.now() - from;
}

export function createTexture(gl, filter) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((name) =>
    gl.texParameteri(gl.TEXTURE_2D, name, filter));
  [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((name) =>
    gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE));
  return texture;
}

// The sun's view of the building. Anything it can't see is in shadow.
export function createShadowMap(gl, size) {
  const texture = createTexture(gl, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0,
    gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { texture, frame, size };
}

// A shape that is drawn many times, each with its own place, size and color.
export function createItems(gl, shape) {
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
  return { array, buffer, corners: shape.length / 6, count: 0 };
}

export function fillItems(gl, items, numbers) {
  gl.bindBuffer(gl.ARRAY_BUFFER, items.buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(numbers), gl.DYNAMIC_DRAW);
  items.count = numbers.length / NUMBERS_PER_ITEM;
}

export function drawItems(gl, items) {
  gl.bindVertexArray(items.array);
  gl.drawArraysInstanced(gl.TRIANGLES, 0, items.corners, items.count);
}

// Sets a program's inputs by name: set({ time: 2, sun: matrix }).
export function createSetter(gl, program) {
  const known = new Map();
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name, type } = gl.getActiveUniform(program, i);
    known.set(name.replace('[0]', ''), { type, place: gl.getUniformLocation(program, name) });
  }
  return (values) => {
    gl.useProgram(program);
    Object.entries(values).forEach(([name, value]) => {
      const found = known.get(name);
      if (!found) return; // the graphics card drops inputs a program never uses
      const { type, place } = found;
      if (type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(place, false, value);
      else if (type === gl.FLOAT_VEC4) gl.uniform4fv(place, value);
      else if (type === gl.FLOAT_VEC3) gl.uniform3fv(place, value);
      else if (type === gl.FLOAT_VEC2) gl.uniform2fv(place, value);
      else if (type === gl.FLOAT) gl[Array.isArray(value) ? 'uniform1fv' : 'uniform1f'](place, value);
      else gl.uniform1i(place, value);
    });
  };
}

// A picture to draw into, with depth. Used to find the edges for line drawings.
export function createTarget(gl) {
  const color = createTexture(gl, gl.LINEAR);
  const depth = createTexture(gl, gl.NEAREST);
  const frame = gl.createFramebuffer();
  let size = '';
  return {
    color, depth, frame,
    resize(width, height) {
      if (size === `${width}x${height}`) return;
      size = `${width}x${height}`;
      gl.bindTexture(gl.TEXTURE_2D, color);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindTexture(gl.TEXTURE_2D, depth);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, width, height, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
  };
}

// Names of the programs that imitate a graphics card in software, far more slowly.
const IMITATIONS = /swiftshader|llvmpipe|software|basic render/i;
const ANYWAY = 'clearpath-live-3d';
let kind = null;

// What this browser can draw 3D with: 'card', 'software' or 'none'. It's asked once per
// page, and `again` asks once more. Lost and blocked graphics both count as none.
export function graphicsKind({ again = false } = {}) {
  if (kind !== null && !again) return kind;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const name = gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
    if (!gl) kind = 'none';
    else kind = IMITATIONS.test(name) ? 'software' : 'card';
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    kind = 'none';
  }
  return kind;
}

// The visitor can ask for live 3D even though it's slow here. It lasts until the tab closes.
export function wantsLiveAnyway() {
  try { return sessionStorage.getItem(ANYWAY) === 'yes'; } catch { return false; }
}
export function askForLiveAnyway() {
  try { sessionStorage.setItem(ANYWAY, 'yes'); } catch { /* storage is off, so the page just reloads */ }
}

// Worth using the graphics card for? Our own software drawing beats an imitation card.
export const canUseWebGL2 = () => graphicsKind() === 'card' || (graphicsKind() === 'software' && wantsLiveAnyway());
