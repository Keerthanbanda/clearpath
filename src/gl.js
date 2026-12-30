// Small WebGL2 helpers: programs, textures, and shapes that are drawn many times.
export const NUMBERS_PER_ITEM = 9; // position, size, color

export function createProgram(gl, vertex, fragment) {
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
