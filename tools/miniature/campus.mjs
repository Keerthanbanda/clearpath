// The ClearPath miniature: a made-up school campus, about 1 unit to 2 meters.
// Layer 0 is the ground, 1 the ground floors, 2 the upper floors and 3 the roofs,
// so the roofs can be lifted off. It is not based on any real school.
import { furnish } from './furniture.mjs';
import { M, PART, TAU } from './mesh.mjs';
import { gardener, randomizer } from './plants.mjs';

const THICK = 0.13;
const STOREY = 1.9;
const HALL = { x0: -3.4, x1: 3.3, z0: -2.5, z1: 2.4 };
const hallHeight = (x) => 3.35 + ((x - HALL.x0) / (HALL.x1 - HALL.x0)) * 1.65;

// Rounds the corners of an outline.
function rounded(corners, radius, steps = 10) {
  const n = corners.length;
  return corners.flatMap((p, i) => {
    const toward = (q) => { const d = [q[0] - p[0], q[1] - p[1]]; const l = Math.hypot(...d); return [p[0] + (d[0] / l) * radius, p[1] + (d[1] / l) * radius]; };
    const [a, b] = [toward(corners[(i + n - 1) % n]), toward(corners[(i + 1) % n])];
    const curve = Array.from({ length: steps + 1 }, (_, s) => { const t = s / steps; return [0, 1].map((k) => a[k] * (1 - t) ** 2 + 2 * p[k] * t * (1 - t) + b[k] * t * t); });
    const next = toward.call(null, corners[(i + 1) % n]);
    const end = corners[(i + 1) % n];
    const long = Math.hypot(end[0] - next[0], end[1] - next[1]) - radius;
    const straight = Math.max(Math.round(long / 0.5), 1);
    const step = [(end[0] - p[0]), (end[1] - p[1])].map((v) => v / Math.hypot(end[0] - p[0], end[1] - p[1]));
    return [...curve, ...Array.from({ length: straight - 1 }, (_, s) => [0, 1].map((k) => b[k] + step[k] * (long * (s + 1)) / straight))];
  });
}
const circle = (x, z, rx, rz = rx, count = 48) => Array.from({ length: count }, (_, i) => [x + Math.cos((-i / count) * TAU) * rx, z + Math.sin((-i / count) * TAU) * rz]);

// A straight wall with openings. Each opening is [middle, width, low, high].
function wall(mesh, [xa, za], [xb, zb], y, height, openings, { layer = 1, material = M.shell, panes = 3, spandrel = material } = {}) {
  const long = Math.hypot(xb - xa, zb - za);
  const [dx, dz] = [(xb - xa) / long, (zb - za) / long];
  const turn = Math.atan2(-dz, dx);
  const piece = (from, to, low, high, what, thick = THICK) => {
    if (to - from < 0.01 || high - low < 0.01) return;
    const m = (from + to) / 2;
    mesh.box([xa + dx * m, y + low, za + dz * m], [to - from, high - low, thick], what, layer, turn);
  };
  let at = 0;
  [...openings].sort((a, b) => a[0] - b[0]).forEach(([middle, width, low, high]) => {
    const [from, to] = [middle - width / 2, middle + width / 2];
    piece(at, from, 0, height, material);
    piece(from, to, 0, low, spandrel);
    piece(from, to, high, height, material);
    mesh.sheet([[xa + dx * from, za + dz * from], [xa + dx * to, za + dz * to]], y + low, y + high, M.glass, layer);
    const count = Math.max(Math.round((width / 0.5) * (panes / 3)), 1);
    for (let i = 0; i <= count; i++) { const x = from + (width * i) / count; piece(x - 0.02, x + 0.02, low, high, M.frame, 0.07); }
    [low, low + (high - low) * 0.68, high - 0.04].forEach((h) => piece(from, to, h, h + 0.04, M.frame, 0.07));
    at = to;
  });
  piece(at, long, 0, height, material);
}

function flatRoof(mesh, { x0, x1, z0, z1 }, y) {
  const [x, z, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  mesh.box([x, y, z], [w + 0.1, 0.1, d + 0.1], M.shell, 3);
  mesh.box([x, y + 0.1, z], [w - 0.12, 0.03, d - 0.12], M.metal, 3);
  [[x, z0, w + 0.16, 0.14], [x, z1, w + 0.16, 0.14], [x0, z, 0.14, d + 0.16], [x1, z, 0.14, d + 0.16]].forEach(([a, b, c, e]) => mesh.box([a, y + 0.02, b], [c, 0.2, e], M.metal, 3));
}

// A row of evenly spaced windows.
const row = (long, count, share, low, high) => Array.from({ length: count }, (_, i) => [((i + 0.5) * long) / count, (long / count) * share, low, high]);

// One floor of a rectangular building, with rooms behind its windows.
function floorOf(mesh, { x0, x1, z0, z1 }, y, height, layer, { front = 0, back = 0, left = 0, right = 0, rooms = 1, low = 0.45, share = 0.8, spandrel }) {
  const [w, d] = [x1 - x0, z1 - z0];
  const high = height - 0.32;
  const options = { layer, spandrel };
  mesh.box([(x0 + x1) / 2, y - 0.04, (z0 + z1) / 2], [w, 0.07, d], M.floor, layer);
  wall(mesh, [x0, z1], [x1, z1], y, height, row(w, front, share, low, high), options);
  wall(mesh, [x1, z0], [x0, z0], y, height, row(w, back, share, low, high), options);
  wall(mesh, [x0, z0], [x0, z1], y, height, row(d, left, share, low, high), options);
  wall(mesh, [x1, z1], [x1, z0], y, height, row(d, right, share, low, high), options);
  mesh.as(PART.inside, () => { for (let i = 1; i < rooms; i++) mesh.box([x0 + (w * i) / rooms, y + 0.03, (z0 + z1) / 2], [0.07, height - 0.05, d - THICK], M.shell, layer); });
}

function ground(mesh) {
  const edge = rounded([[-12.3, -7.7], [12.3, -7.7], [12.3, 3.6], [8.6, 7.3], [-7.9, 7.3], [-12.3, 4]].reverse(), 1.1);
  const grown = (by) => edge.map(([x, z]) => { const l = Math.hypot(x / 12.3, z / 7.5) || 1; return [x + (x / 12.3 / l) * by, z + (z / 7.5 / l) * by]; });
  mesh.skirt(edge, -0.75, -0.13, M.frame, 0);
  mesh.skirt(grown(0.07), -0.13, 0.05, M.stone, 0);
  mesh.plate(grown(0.07), 0.05, M.stone, 0, 60);
  mesh.plate(edge.map(([x, z]) => [x * 0.972, z * 0.957]), 0.056, M.paving, 0, 60);
  // Lawns, with a paved walk left open between them.
  [[-8.7, 2.7, 2.7, 2.1], [-9.6, -6.75, 2.2, 0.75], [0, -7.1, 4.2, 0.45], [11.3, 1.2, 0.8, 1.9]].forEach(([x, z, rx, rz]) => mesh.plate(circle(x, z, rx, rz), 0.075, M.lawn, 0, 10));
  // A round planter you can sit on, and two curved benches at the entrance.
  const bench = (x, z, r, from, to, thick = 0.24) => {
    const count = Math.ceil(((to - from) * r) / 0.16);
    for (let i = 0; i < count; i++) {
      const [a, b] = [i, i + 1].map((n) => from + ((to - from) * n) / count);
      const m = (a + b) / 2;
      mesh.box([x + Math.cos(m) * r, 0.05, z + Math.sin(m) * r], [thick, 0.27, (b - a) * r * 1.03], M.stone, 0, -m);
    }
  };
  bench(-8.4, 2.9, 0.95, 0, TAU);
  bench(-3.7, 4.9, 1.35, 0.95 * Math.PI, 1.62 * Math.PI);
  bench(5.4, 5.6, 1.2, 1.25 * Math.PI, 1.85 * Math.PI);
}

// The library hall: a glass front under one big sloping roof.
function hall(mesh, lamps) {
  const { x0, x1, z0, z1 } = HALL;
  mesh.box([(x0 + x1) / 2, 0.02, (z0 + z1) / 2], [x1 - x0, 0.09, z1 - z0], M.floor, 1);
  const columns = 11;
  const step = (x1 - x0) / columns;
  for (let i = 0; i < columns; i++) {
    const [a, b] = [x0 + i * step, x0 + (i + 1) * step];
    const [ha, hb] = [hallHeight(a), hallHeight(b)];
    mesh.quad([[a, 0.1, z1], [b, 0.1, z1], [b, hb, z1], [a, ha, z1]], [0, 0, 1], M.glass, 1);
    // The back wall is solid, with a band of windows near the roof.
    [[z0, -1], [z0 + THICK, 1]].forEach(([z, n]) => mesh.quad([[a, 0.05, z], [b, 0.05, z], [b, hb - 0.75, z], [a, ha - 0.75, z]], [0, 0, n], M.shell, 1));
    mesh.quad([[a, ha - 0.75, z0 + 0.06], [b, hb - 0.75, z0 + 0.06], [b, hb, z0 + 0.06], [a, ha, z0 + 0.06]], [0, 0, 1], M.glass, 1);
  }
  for (let i = 0; i <= columns; i++) {
    const x = x0 + i * step;
    mesh.box([x, 0.08, z1], [0.055, hallHeight(x) - 0.08, 0.1], M.frame, 1);
    mesh.box([x, hallHeight(x) - 0.75, z0 + 0.06], [0.04, 0.75, 0.06], M.frame, 1);
  }
  [0.1, 1.5, 2.35, 3.2].forEach((y) => mesh.box([(x0 + x1) / 2, y, z1], [x1 - x0, 0.05, 0.09], M.frame, 1));
  [[3.95, -1], [4.55, 1.5]].forEach(([y, from]) => mesh.box([(from + x1) / 2, y, z1], [x1 - from, 0.045, 0.09], M.frame, 1));
  // Doors: three wide leaves under a low canopy, level with the ground.
  [-0.65, 0, 0.65].forEach((x) => {
    [-0.31, 0.31].forEach((s) => mesh.box([x + s, 0.08, z1 + 0.04], [0.05, 1.42, 0.08], M.frame, 1));
    mesh.box([x + 0.2, 0.66, z1 + 0.1], [0.03, 0.3, 0.03], M.bookB, 1);
  });
  mesh.box([0, 1.48, z1 + 0.22], [2.4, 0.07, 0.5], M.frame, 1);
  // Side walls.
  wall(mesh, [x0, z0], [x0, z1], 0.05, hallHeight(x0) - 0.05, [[4.1, 0.9, 0.05, 2.9]], {});
  wall(mesh, [x1, z1], [x1, z0], 0.05, hallHeight(x1) - 0.05, [], {});
  // The roof, its beams and the two timber posts that carry it.
  const [left, right, back, front] = [-4.75, 3.45, -2.95, 4.3];
  const roof = 0.17;
  mesh.slab([[left, hallHeight(left) + roof, front], [right, hallHeight(right) + roof, front], [right, hallHeight(right) + roof, back], [left, hallHeight(left) + roof, back]], 0.15, { top: M.metal, under: M.wood, edge: M.metal, layer: 3 });
  [3.75, 0.9, -1.4].forEach((z) => mesh.slab([[left + 0.2, hallHeight(left + 0.2), z + 0.1], [right, hallHeight(right), z + 0.1], [right, hallHeight(right), z - 0.1], [left + 0.2, hallHeight(left + 0.2), z - 0.1]], 0.2, { top: M.wood, under: M.wood, edge: M.wood, layer: 3 }));
  [-3.1, 2.7].forEach((x) => {
    mesh.box([x, 0.05, 3.75], [0.46, 0.5, 0.46], M.shell, 1);
    mesh.box([x, 0.55, 3.75], [0.25, hallHeight(x) - 0.76, 0.25], M.wood, 1);
  });
  [[-1.6, 2.6], [0.4, 3], [2, 3.4]].forEach(([x, y]) => {
    mesh.spin([x, y, 0.3], [[0.56, 0], [0.62, 0], [0.62, 0.06], [0.56, 0.06], [0.56, 0]], M.lamp, 1, { sides: 32 });
    [0, 1, 2].forEach((k) => mesh.box([x + Math.cos(k * 2.1) * 0.59, y + 0.05, 0.3 + Math.sin(k * 2.1) * 0.59], [0.01, hallHeight(x) - y - 0.05, 0.01], M.frame, 1));
    lamps.push([x, y - 0.06, 0.3, 1.5]);
  });
}

// The bell tower, with a clock.
function tower(mesh, lamps) {
  const [x, z, w] = [4.15, 2.35, 1.4];
  const [open, top] = [5.1, 6.95];
  mesh.box([x, 0.05, z], [w, open - 0.05, w], M.shell, 1);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => {
    mesh.box([x + a * (w / 2 - 0.12), open, z + b * (w / 2 - 0.12)], [0.24, top - open, 0.24], M.shell, 1);
    mesh.box([x + a * (w / 2 - 0.27), open, z + b * (w / 2 - 0.27)], [0.09, top - open, 0.09], M.wood, 1);
  });
  mesh.box([x, top, z], [w + 0.06, 0.24, w + 0.06], M.shell, 1);
  mesh.box([x, top + 0.24, z], [w - 0.1, 0.03, w - 0.1], M.metal, 1);
  mesh.box([x, top - 0.12, z], [w - 0.3, 0.1, 0.12], M.wood, 1);
  mesh.spin([x, open + 0.6, z], [[0.36, 0], [0.33, 0.06], [0.24, 0.24], [0.21, 0.5], [0.15, 0.62], [0, 0.66]], M.bookB, 1, { sides: 28 });
  mesh.box([x, open + 1.24, z], [0.06, 0.5, 0.06], M.frame, 1);
  mesh.ball([x, open + 0.58, z], 0.08, M.bookB, 1, { rows: 6, sides: 8 });
  const face = z + w / 2 + 0.02;
  for (let i = 0; i < 12; i++) {
    const turn = (i / 12) * TAU;
    const long = i % 3 ? 0.09 : 0.15;
    const r = 0.44 - long / 2;
    // Thin bars that point at the middle, drawn as flat tiles.
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const at = (a, b) => [x + s * a + c * b, 4.1 + c * a - s * b, face];
    mesh.quad([at(r - long / 2, -0.016), at(r - long / 2, 0.016), at(r + long / 2, 0.016), at(r + long / 2, -0.016)], [0, 0, 1], M.frame, 1);
  }
  [[-1.05, 0.25, 0.026], [1.0, 0.36, 0.018]].forEach(([turn, long, thick]) => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const at = (a, b) => [x + s * a + c * b, 4.1 + c * a - s * b, face + 0.01];
    mesh.quad([at(-0.05, -thick), at(-0.05, thick), at(long, thick * 0.6), at(long, -thick * 0.6)], [0, 0, 1], M.frame, 1);
  });
  mesh.box([x, 1.15, face + 0.03], [0.11, 0.85, 0.08], M.lamp, 1);
  lamps.push([x, 1.6, face + 0.25, 0.5], [x, open + 1.4, z, 0.7]);
}

// The gym, behind the classrooms: timber walls and a curved roof.
function gym(mesh, lamps) {
  const [x0, x1, z0, z1, high, rise] = [5, 11.3, -6.9, -2, 3.2, 1.25];
  const middle = (x0 + x1) / 2;
  const half = (x1 - x0) / 2;
  const curve = (x, grow = 0) => high + (rise + grow) * Math.sqrt(Math.max(1 - (Math.abs(x - middle) / (half + 0.35 + grow)) ** 2.3, 0));
  mesh.box([middle, 0.01, (z0 + z1) / 2], [x1 - x0, 0.08, z1 - z0], M.floor, 1);
  [[[x0, z1], [x1, z1]], [[x1, z0], [x0, z0]], [[x0, z0], [x0, z1]], [[x1, z1], [x1, z0]]].forEach(([a, b]) => wall(mesh, a, b, 0.05, high - 0.05, [], { material: M.slats }));
  const steps = 26;
  for (let i = 0; i < steps; i++) {
    const [a, b] = [i, i + 1].map((n) => x0 - 0.22 + ((x1 - x0 + 0.44) * n) / steps);
    const [ya, yb] = [curve(a), curve(b)];
    const n = [ya - yb, b - a, 0].map((v) => v / Math.hypot(ya - yb, b - a));
    const [f, r] = [z1 + 0.28, z0 - 0.25];
    mesh.quad([[a, ya + 0.12, f], [b, yb + 0.12, f], [b, yb + 0.12, r], [a, ya + 0.12, r]], n, M.metal, 3);
    mesh.quad([[a, ya, f], [b, yb, f], [b, yb, r], [a, ya, r]], n.map((v) => -v), M.wood, 3);
    [[f, 1], [r, -1]].forEach(([z, s]) => mesh.quad([[a, ya, z], [b, yb, z], [b, yb + 0.12, z], [a, ya + 0.12, z]], [0, 0, s], M.metal, 3));
    if (a < x0 || b > x1) continue;
    [z0 + 0.06, z1 - 0.06].forEach((z) => mesh.quad([[a, high, z], [b, high, z], [b, yb, z], [a, ya, z]], [0, 0, z > -4 ? 1 : -1], M.glass, 3));
    if (i % 2) mesh.box([a, high, z1 - 0.06], [0.05, ya - high, 0.07], M.frame, 3);
  }
  mesh.box([middle, high, z1 - 0.06], [x1 - x0, 0.06, 0.1], M.frame, 3);
  // The court: painted lines, two hoops and a low bench.
  const line = (x, z, w, d) => mesh.box([x, 0.09, z], [w, 0.006, d], M.board, 1);
  line(middle, -4.45, 0.04, 3.9); [-2.75, 2.75].forEach((x) => line(middle + x, -4.45, 0.04, 3.9)); [-6.4, -2.5].forEach((z) => line(middle, z, 5.5, 0.04));
  mesh.spin([middle, 0.09, -4.45], [[0.6, 0], [0.6, 0.008], [0.56, 0.008], [0.56, 0]], M.board, 1, { sides: 32 });
  [-1, 1].forEach((s) => {
    mesh.box([middle + s * 2.85, 0.09, -4.45], [0.06, 1.5, 0.06], M.frame, 1);
    mesh.box([middle + s * 2.78, 1.35, -4.45], [0.03, 0.42, 0.62], M.board, 1);
    mesh.spin([middle + s * 2.62, 1.42, -4.45], [[0.13, 0], [0.15, 0], [0.15, 0.02], [0.13, 0.02]], M.bookC, 1, { sides: 16 });
  });
  for (let i = 0; i < 3; i++) mesh.box([middle, 0.09, -6.7 + i * 0.16], [4.6, 0.62 - i * 0.2, 0.15], M.wood, 1);
  [-1.8, 0, 1.8].forEach((x) => { mesh.box([middle + x, 2.9, -4.45], [0.9, 0.05, 0.16], M.lamp, 1); lamps.push([middle + x, 2.8, -4.45, 1]); });
}

export const WINGS = {
  classrooms: { x0: -11.4, x1: -5.5, z0: -5.9, z1: -2 },
  back: { x0: -4.9, x1: 4.3, z0: -6.8, z1: -3.6 },
  office: { x0: -6.3, x1: HALL.x0, z0: -1.3, z1: 2 },
  right: { x0: 4.85, x1: 10.9, z0: -1.6, z1: 1.7 },
};

export function buildCampus(mesh) {
  const random = randomizer(28);
  const [lamps, leaves] = [[], []];
  ground(mesh);
  hall(mesh, lamps);
  tower(mesh, lamps);
  gym(mesh, lamps);
  [['classrooms', { front: 3, back: 3, left: 2, right: 2, rooms: 3, spandrel: M.wood }], ['back', { front: 4, back: 4, right: 1, left: 1, rooms: 4, spandrel: M.wood }]].forEach(([name, options]) => {
    floorOf(mesh, WINGS[name], 0.08, STOREY, 1, options);
    floorOf(mesh, WINGS[name], 0.08 + STOREY, STOREY, 2, options);
    flatRoof(mesh, WINGS[name], 0.08 + STOREY * 2);
  });
  floorOf(mesh, WINGS.office, 0.08, 2.35, 1, { front: 1, left: 1, share: 0.46, low: 0.4 });
  floorOf(mesh, WINGS.right, 0.08, 2.35, 1, { front: 4, right: 2, rooms: 3, spandrel: M.wood });
  flatRoof(mesh, WINGS.office, 2.43);
  flatRoof(mesh, WINGS.right, 2.43);
  mesh.box([-9.2, 4.02, -4.1], [2, 0.32, 1.1], M.metal, 3);
  mesh.box([0.4, 4.02, -5.3], [2.4, 0.36, 1.1], M.metal, 3);
  const garden = gardener(mesh, leaves, random);
  furnish(mesh, lamps, garden, random, { WINGS, STOREY });
  return { lamps, leaves };
}
