// Turns a distance shape into triangles ("surface nets"): find every small cube the
// surface passes through, put one point in it, and join neighboring points.
import { facing } from './shape.mjs';

const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

export function surfaceOf({ distance, box: [low, high] }, size) {
  const count = low.map((v, i) => Math.ceil((high[i] - v) / size) + 1);
  const [nx, ny, nz] = count;
  const index = (i, j, k) => i + nx * (j + ny * k);
  const values = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    values[index(i, j, k)] = distance(low[0] + i * size, low[1] + j * size, low[2] + k * size);
  }
  const pointAt = new Int32Array(values.length).fill(-1);
  const points = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const corner = Array.from({ length: 8 }, (_, c) => values[index(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]);
    const inside = corner.filter((v) => v < 0).length;
    if (inside === 0 || inside === 8) continue;
    const sum = [0, 0, 0];
    let crossed = 0;
    EDGES.forEach(([a, b]) => {
      if ((corner[a] < 0) === (corner[b] < 0)) return;
      const t = corner[a] / (corner[a] - corner[b]);
      [1, 2, 4].forEach((bit, axis) => { sum[axis] += (a & bit ? 1 : 0) * (1 - t) + (b & bit ? 1 : 0) * t; });
      crossed += 1;
    });
    pointAt[index(i, j, k)] = points.length;
    points.push([i, j, k].map((cell, axis) => low[axis] + (cell + sum[axis] / crossed) * size));
  }
  const triangles = [];
  const quad = (a, b, c, d, flip) => {
    if (Math.min(a, b, c, d) < 0) return;
    triangles.push(...(flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const here = values[index(i, j, k)] < 0;
    const at = (a, b, c) => pointAt[index(i - a, j - b, k - c)];
    if (here !== values[index(i + 1, j, k)] < 0) quad(at(0, 1, 1), at(0, 0, 1), at(0, 0, 0), at(0, 1, 0), !here);
    if (here !== values[index(i, j + 1, k)] < 0) quad(at(1, 0, 1), at(1, 0, 0), at(0, 0, 0), at(0, 0, 1), !here);
    if (here !== values[index(i, j, k + 1)] < 0) quad(at(1, 1, 0), at(0, 1, 0), at(0, 0, 0), at(1, 0, 0), !here);
  }
  return { points, normals: points.map((p) => facing(distance, p)), triangles };
}
