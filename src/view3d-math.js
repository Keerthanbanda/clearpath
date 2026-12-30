// The small amount of 3D math the 3D view needs. Matrices are 16 numbers,
// column by column, the way WebGL wants them.
const subtract = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const normalize = (v) => v.map((n) => n / Math.hypot(...v));

export function multiply(a, b) {
  return Array.from({ length: 16 }, (_, i) => {
    const column = Math.floor(i / 4) * 4;
    return [0, 1, 2, 3].reduce((sum, k) => sum + a[k * 4 + (i % 4)] * b[column + k], 0);
  });
}

export function perspective(degrees, aspect, near, far) {
  const f = 1 / Math.tan((degrees * Math.PI) / 360);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0,
    0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
}

export function lookAt(eye, target) {
  const back = normalize(subtract(eye, target));
  const right = normalize(cross([0, 1, 0], back));
  const up = cross(back, right);
  return [right[0], up[0], back[0], 0, right[1], up[1], back[1], 0,
    right[2], up[2], back[2], 0, -dot(right, eye), -dot(up, eye), -dot(back, eye), 1];
}

// Where a 3D point lands: x and y from -1 to 1, and how far away it is.
export function project(matrix, [x, y, z]) {
  const row = (i) => matrix[i] * x + matrix[i + 4] * y + matrix[i + 8] * z + matrix[i + 12];
  const w = row(3);
  return { x: row(0) / w, y: row(1) / w, depth: w };
}

// A camera without perspective, used for the sun.
export function orthographic(radius, near, far) {
  return [1 / radius, 0, 0, 0, 0, 1 / radius, 0, 0,
    0, 0, 2 / (near - far), 0, 0, 0, (far + near) / (near - far), 1];
}

// Slide the finished picture sideways or up, without changing the view.
export const slide = (camera, x, y) => multiply([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, 0, 1], camera);
