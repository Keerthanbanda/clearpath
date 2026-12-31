// What stands in and around the buildings: desks, shelves, people, lamps and plants.
import { M, PART, TAU } from './mesh.mjs';

const SMALL = 0.5; // furniture is made in meters, then drawn at the size of the model

function chair(mesh, x, y, z, turn, layer) {
  const s = SMALL;
  const at = (a, b) => [x + (a * Math.cos(turn) + b * Math.sin(turn)) * s, z + (-a * Math.sin(turn) + b * Math.cos(turn)) * s];
  mesh.box([x, y + 0.42 * s, z], [0.42 * s, 0.05 * s, 0.42 * s], M.frame, layer, turn);
  const [bx, bz] = at(0, 0.2);
  mesh.box([bx, y + 0.56 * s, bz], [0.42 * s, 0.3 * s, 0.05 * s], M.frame, layer, turn);
  [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.18], [0.17, 0.18]].forEach(([a, b]) => { const [lx, lz] = at(a, b); mesh.box([lx, y, lz], [0.04 * s, 0.42 * s, 0.04 * s], M.frame, layer, turn); });
}

function desk(mesh, x, y, z, layer) {
  mesh.box([x, y + 0.35, z], [0.62, 0.04, 0.32], M.wood, layer);
  [-0.27, 0.27].forEach((a) => mesh.box([x + a, y, z], [0.03, 0.35, 0.26], M.frame, layer));
  [-0.15, 0.15].forEach((a) => chair(mesh, x + a, y, z + 0.27, 0, layer));
}

function roundTable(mesh, x, y, z, radius, seats, layer) {
  mesh.cylinder([x, y + 0.34, z], radius, 0.04, M.wood, layer, { sides: 24 });
  mesh.cylinder([x, y, z], 0.05, 0.35, M.wood, layer, { sides: 10 });
  for (let i = 0; i < seats; i++) { const turn = (i / seats) * TAU + 0.4; chair(mesh, x + Math.sin(turn) * (radius + 0.16), y, z + Math.cos(turn) * (radius + 0.16), turn, layer); }
}

function shelves(mesh, x, y, z, w, h, layer, random) {
  const [columns, rows] = [Math.round(w / 0.5), Math.round(h / 0.27)];
  mesh.box([x, y, z - 0.08], [w, h, 0.03], M.wood, layer);
  for (let i = 0; i <= columns; i++) mesh.box([x - w / 2 + (i * w) / columns, y, z], [0.03, h, 0.18], M.wood, layer);
  for (let j = 0; j <= rows; j++) mesh.box([x, y + (j * h) / rows, z], [w, 0.025, 0.18], M.wood, layer);
  for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) {
    let at = x - w / 2 + (i * w) / columns + 0.03;
    const end = at + (w / columns) * (0.55 + random() * 0.35);
    while (at < end) {
      const thick = 0.026 + random() * 0.03;
      mesh.box([at + thick / 2, y + (j * h) / rows + 0.025, z + 0.02], [thick * 0.88, 0.13 + random() * 0.08, 0.12], [M.bookA, M.bookB, M.bookC, M.bookD][Math.floor(random() * 4)], layer);
      at += thick;
    }
  }
}

// Simple figures with no faces. They only show how big things are.
function person(mesh, x, y, z, turn, [top, legs, skin], layer = 0) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (a, b) => [x + a * c + b * s, z - a * s + b * c];
  [[-0.055, 0.05], [0.055, -0.05]].forEach(([a, b]) => { const [lx, lz] = at(a, b); mesh.pipe([[lx, y, lz], [x + (lx - x) * 0.7, y + 0.42, z + (lz - z) * 0.2]], [0.036, 0.055], legs, layer, 8); });
  mesh.spin([x, y + 0.38, z], [[0.085, 0], [0.11, 0.08], [0.125, 0.27], [0.08, 0.35], [0, 0.37]], top, layer, { sides: 14 });
  [[-0.13, 0.05], [0.13, -0.05]].forEach(([a, b]) => { const [hx, hz] = at(a * 1.15, b); const [sx, sz] = at(a * 0.85, 0); mesh.pipe([[sx, y + 0.68, sz], [hx, y + 0.42, hz]], [0.036, 0.028], top, layer, 6); });
  mesh.ball([x, y + 0.85, z], 0.085, skin, layer, { rows: 8, sides: 12 });
  const [bx, bz] = at(0, 0.12);
  mesh.box([bx, y + 0.46, bz], [0.17, 0.24, 0.1], M.frame, layer, turn);
}

function classroom(mesh, lamps, x, y, z, w, d, layer) {
  const across = Math.max(Math.floor(w / 0.85), 1);
  const deep = Math.max(Math.floor((d - 1) / 0.8), 1);
  for (let i = 0; i < across; i++) for (let j = 0; j < deep; j++) desk(mesh, x + (i - (across - 1) / 2) * 0.82, y, z - d / 2 + 1.05 + j * 0.8, layer);
  mesh.box([x, y + 0.75, z - d / 2 + 0.1], [w * 0.56, 0.55, 0.03], M.sage, layer);
  mesh.box([x, y + 1.42, z], [w * 0.5, 0.035, 0.1], M.lamp, layer);
  lamps.push([x, y + 1.34, z, 0.75]);
}

function library(mesh, garden, random) {
  shelves(mesh, 0.9, 0.11, -2.2, 4.2, 1.9, 1, random);
  shelves(mesh, -2.5, 0.11, -2.2, 1.5, 1.9, 1, random);
  [-0.4, 1.7].forEach((x) => shelves(mesh, x, 0.11, -1.05, 1.6, 0.81, 1, random));
  // Curved sofas in the middle, and tables by the glass.
  [[2.1, 0.55, 0.62], [-0.2, 0.35, 0.5]].forEach(([x, z, r]) => {
    mesh.spin([x, 0.11, z], [[r, 0], [r, 0.2], [r - 0.05, 0.24], [r - 0.26, 0.24], [r - 0.28, 0]], M.sage, 1, { sides: 32 });
    mesh.cylinder([x, 0.11, z], 0.17, 0.2, M.wood, 1, { sides: 18 });
  });
  roundTable(mesh, -2.3, 0.11, 0.9, 0.36, 4, 1);
  roundTable(mesh, -2.1, 0.11, -0.7, 0.36, 4, 1);
  roundTable(mesh, 2.6, 0.11, 1.75, 0.28, 3, 1);
  [[-1.35, 1.5, 1.7], [1, 1.45, 1.8], [2.75, -0.5, 2.1]].forEach(([x, z, h]) => {
    mesh.cylinder([x, 0.11, z], 0.17, 0.26, M.stone, 1, { sides: 18 });
    garden.tree([x, 0.35, z], h, 0.42, { clusters: 7, layer: 1, size: 0.085 });
  });
}

function plantOutside(mesh, garden) {
  // Flower beds along the walls and around the entrance.
  [[-4.9, 2.75, 1.2, 0.5], [-3.75, 4.75, 1.05, 0.72], [-4.7, 6.2, 1.8, 0.62], [5.55, 5.35, 1.1, 0.7], [5.1, 3.45, 0.62, 0.42], [8.2, 2.35, 2.5, 0.42], [9.6, 4.2, 1.35, 0.62], [3.9, 6.45, 1.3, 0.45],
    [-11.3, 0.7, 0.55, 1.4], [-10.6, 4.7, 1.3, 0.75], [-8, -1.45, 2.6, 0.36], [11.65, -3.5, 0.3, 2.6], [-11.9, -4, 0.28, 2], [-1, -3.05, 3, 0.3], [-5.9, -7.1, 1.3, 0.4], [5.5, -7.35, 5, 0.25]]
    .forEach(([x, z, rx, rz]) => garden.bed(x, z, rx, rz));
  garden.bed(-8.4, 2.9, 0.8, 0.8, { full: 7 });
  garden.tree([-8.4, 0.1, 2.9], 3.6, 1.15, { clusters: 18 });
  [[-10.9, 3.6, 3.5, 1.05], [-5.2, 2.85, 2.7, 0.75], [-6.6, 0.5, 3.8, 1.05], [-11.5, 0.6, 3.2, 0.9], [7, 3.1, 3.5, 1.05], [11.2, 1.4, 3.7, 1.1], [10.4, 3.5, 2.6, 0.75],
    [-11.2, -6.9, 4.6, 1.3], [-7.8, -6.9, 4.9, 1.35], [-5.3, -6.9, 4.3, 1.1], [-1.4, -7.25, 5.6, 1.35], [2.4, -7.25, 5.9, 1.45], [4.75, -7.2, 5.2, 1.2], [-5.2, -2.6, 4.4, 1]]
    .forEach(([x, z, h, crown]) => garden.tree([x, 0.08, z], h, crown, { clusters: h > 4 ? 16 : 13 }));
  [[-4.6, 5.8, 0.3], [-4.05, 6.05, 0.22], [-5.5, 6.25, 0.24], [5.9, 5.9, 0.24], [10.2, 4.35, 0.26]].forEach(([x, z, r]) => garden.rock(x, z, r));
  // A picnic table on the lawn walk.
  mesh.box([-6.9, 0.38, 1.6], [0.9, 0.05, 0.4], M.wood, 0); mesh.box([-6.9, 0.05, 1.6], [0.1, 0.33, 0.3], M.frame, 0);
  [-0.36, 0.36].forEach((z) => { mesh.box([-6.9, 0.24, 1.6 + z], [0.9, 0.04, 0.16], M.wood, 0); mesh.box([-6.9, 0.05, 1.6 + z], [0.7, 0.19, 0.05], M.frame, 0); });
}

function outside(mesh, lamps, garden) {
  const bollard = (x, z) => {
    mesh.cylinder([x, 0.05, z], 0.06, 0.5, M.frame, 0, { sides: 12 });
    mesh.cylinder([x, 0.5, z], 0.05, 0.09, M.lamp, 0, { sides: 12 });
    lamps.push([x, 0.6, z, 0.35]);
  };
  [[-6.2, 4.7], [2.2, 6.3], [-2.6, 6.4], [8.4, 4.9], [-6.1, 0.4]].forEach(([x, z]) => bollard(x, z));
  mesh.as(PART.garden, () => plantOutside(mesh, garden));
  mesh.as(PART.people, () => peopleOutside(mesh));
}

function peopleOutside(mesh) {
  const colors = [[M.sage, M.bookA, M.bark], [M.bookB, M.frame, M.wood], [M.bookD, M.bookA, M.bookB], [M.metal, M.frame, M.bark]];
  [[0.75, 4.6, 2.9], [1.12, 4.75, 3.05], [-5.9, 3.6, 0.6], [-5.6, 3.85, 0.7], [-0.6, 3.4, 0.2], [-7.4, 5.1, 1.7], [-6.4, 1.1, 2.4], [7, 4.3, -1.4], [7.4, 4.5, -1.3], [9.4, 3.1, -2.2], [3, 5.5, -0.5]]
    .forEach(([x, z, turn], i) => person(mesh, x, 0.06, z, turn, colors[i % 4]));
  // Someone rolling up the level path to the front door.
  const [x, z] = [-1.5, 5];
  [-0.13, 0.13].forEach((a) => mesh.pipe(Array.from({ length: 17 }, (_, i) => [x + a, 0.2 + Math.sin((i / 16) * TAU) * 0.13, z + Math.cos((i / 16) * TAU) * 0.13]), Array(17).fill(0.014), M.frame, 0, 6));
  mesh.box([x, 0.24, z], [0.22, 0.04, 0.22], M.frame, 0); mesh.box([x, 0.28, z + 0.12], [0.22, 0.24, 0.03], M.frame, 0);
  mesh.spin([x, 0.28, z], [[0.08, 0], [0.11, 0.06], [0.12, 0.25], [0.07, 0.33], [0, 0.35]], M.bookB, 0, { sides: 14 });
  mesh.ball([x, 0.74, z], 0.085, M.bark, 0, { rows: 8, sides: 12 });
  mesh.box([x, 0.24, z - 0.12], [0.16, 0.06, 0.24], M.bookA, 0); mesh.box([x, 0.08, z - 0.24], [0.15, 0.18, 0.06], M.bookA, 0);
}

export function furnish(mesh, lamps, garden, random, sizes) {
  mesh.as(PART.furniture, () => furnishInside(mesh, lamps, garden, random, sizes));
  outside(mesh, lamps, garden);
}

function furnishInside(mesh, lamps, garden, random, { WINGS, STOREY }) {
  const rooms = (wing, count, floors) => {
    const w = (wing.x1 - wing.x0) / count;
    for (let i = 0; i < count; i++) for (let f = 0; f < floors; f++) classroom(mesh, lamps, wing.x0 + w * (i + 0.5), 0.11 + f * STOREY, (wing.z0 + wing.z1) / 2, w, wing.z1 - wing.z0, f + 1);
  };
  rooms(WINGS.classrooms, 3, 2);
  rooms(WINGS.back, 4, 2);
  rooms(WINGS.right, 3, 1);
  // The front office.
  mesh.box([-4.9, 0.11, 0.6], [1.4, 0.5, 0.3], M.wood, 1); mesh.box([-4.9, 0.61, 0.6], [1.5, 0.04, 0.4], M.board, 1);
  roundTable(mesh, -5.3, 0.11, -0.5, 0.26, 3, 1);
  shelves(mesh, -4.6, 0.11, -1.1, 1.5, 1.35, 1, random);
  mesh.box([-4.8, 1.9, 0.4], [1, 0.04, 0.1], M.lamp, 1); lamps.push([-4.8, 1.82, 0.4, 0.8]);
  mesh.box([-3.72, 1.1, 2.12], [0.11, 0.75, 0.08], M.lamp, 1); lamps.push([-3.72, 1.5, 2.35, 0.45]);
  library(mesh, garden, random);
}
