// Everything in and around the shell: windows, furniture, lamps, rocks and plants.
import { FLOOR, LOWER, UPPER, roofOutline, roofTop } from './shape.mjs';

export const M = { shell: 0, floor: 1, wood: 2, frame: 3, glass: 4, soil: 5, rock: 6, lamp: 7, bookA: 8, sage: 9, board: 10, bark: 11, stone: 12, bookB: 13, bookC: 14, bookD: 15 };
const TAU = Math.PI * 2;

export function randomizer(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const arc = ([cx, cz, rx, rz], from, to, shrink, steps = 26) => Array.from({ length: steps + 1 }, (_, i) => {
  const turn = from + ((to - from) * i) / steps;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const k = (Math.abs(c) ** 2.3 + Math.abs(s) ** 2.3) ** (-1 / 2.3);
  return [cx + c * k * (rx - shrink), cz + s * k * (rz - shrink)];
});

function windows(mesh) {
  const pane = (path, low, high, layer, every = 4) => {
    mesh.sheet(path, low, high, M.glass, layer);
    path.filter((_, i) => i % every === 0).forEach(([x, z]) => mesh.box([x, low, z], [0.036, high - low, 0.036], M.frame, layer));
  };
  pane(arc(LOWER.left, 0.24 * Math.PI, 0.86 * Math.PI, 0.5), 0.08, 2.95, 1);
  pane(arc(LOWER.right, 0.12 * Math.PI, 0.7 * Math.PI, 0.5), 0.08, 2.95, 1);
  pane(arc(LOWER.back, 0.2 * Math.PI, 0.8 * Math.PI, 0.45), 0.9, 2.95, 1);
  pane(arc(UPPER.left, 0.3 * Math.PI, 0.9 * Math.PI, 0.5), FLOOR + 0.1, 6.28, 2);
  pane(arc(UPPER.right, 0.44 * Math.PI, 0.8 * Math.PI, 0.5), FLOOR + 0.1, 6.28, 2);
  [[LOWER.left, 1, 0.08, 2.95], [LOWER.right, 1, 0.08, 2.95], [UPPER.left, 2, 3.4, 6.28], [UPPER.right, 2, 3.4, 6.28]]
    .forEach(([ring, layer, low, high]) => pane(arc(ring, 1.28 * Math.PI, 1.72 * Math.PI, 0.3, 12), low, high, layer, 3));
  // Glass railings on the bridge and terrace.
  const railing = Array.from({ length: 31 }, (_, i) => {
    const turn = Math.PI * (1.13 + (0.74 * i) / 30);
    return [0.2 + Math.cos(turn) * 3.95, 0.6 + Math.sin(turn) * 3.35];
  });
  mesh.sheet(railing, FLOOR + 0.1, FLOOR + 0.98, M.glass, 2);
  mesh.pipe(railing.map(([x, z]) => [x, FLOOR + 1, z]), railing.map(() => 0.025), M.frame, 2, 6);
  railing.filter((_, i) => i % 5 === 0).forEach(([x, z]) => mesh.box([x, FLOOR + 0.1, z], [0.035, 0.9, 0.035], M.frame, 2));
}

// Wide wooden steps to sit on, like a small theater.
function steps(mesh) {
  const edge = (i, x) => {
    const across = (x - 0.3) / (2.3 + i * 0.78);
    return i < 0 || Math.abs(across) >= 1 ? -4.4 : -4.4 + (2 + i * 0.78) * Math.sqrt(1 - across * across);
  };
  const xs = Array.from({ length: 61 }, (_, i) => -3.45 + i * 0.122);
  for (let i = 0; i < 5; i++) for (let k = 0; k + 1 < xs.length; k++) {
    const [a, b] = [xs[k], xs[k + 1]];
    const [high, low] = [(5 - i) * 0.2, (4 - i) * 0.2];
    const [za, zb, ya, yb] = [edge(i, a), edge(i, b), edge(i - 1, a), edge(i - 1, b)];
    mesh.quad([[a, high, za], [b, high, zb], [b, high, yb], [a, high, ya]], [0, 1, 0], M.shell, 1);
    const length = Math.hypot(b - a, zb - za);
    mesh.quad([[a, low, za], [b, low, zb], [b, high, zb], [a, high, za]], [(za - zb) / length, 0, (b - a) / length], M.wood, 1);
  }
}

function chair(mesh, x, y, z, turn, layer) {
  const at = (a, b) => [x + a * Math.cos(turn) + b * Math.sin(turn), z - a * Math.sin(turn) + b * Math.cos(turn)];
  mesh.box([x, y + 0.42, z], [0.4, 0.05, 0.4], M.frame, layer, turn);
  const [bx, bz] = at(0, 0.19);
  mesh.box([bx, y + 0.58, bz], [0.4, 0.26, 0.035], M.frame, layer, turn);
  [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.18], [0.17, 0.18]].forEach(([a, b]) => {
    const [lx, lz] = at(a, b);
    mesh.box([lx, y, lz], [0.035, b > 0 ? 0.6 : 0.42, 0.035], M.frame, layer, turn);
  });
}

function table(mesh, [x, y, z], w, d, seats, layer) {
  mesh.box([x, y + 0.7, z], [w, 0.07, d], M.wood, layer);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => mesh.box([x + a * (w / 2 - 0.1), y, z + b * (d / 2 - 0.1)], [0.07, 0.7, 0.07], M.wood, layer));
  for (let i = 0; i < seats; i++) {
    const along = x - w / 2 + ((i + 0.5) * w) / seats;
    chair(mesh, along, y, z + d / 2 + 0.28, 0, layer);
    chair(mesh, along, y, z - d / 2 - 0.28, Math.PI, layer);
  }
}

function roundTable(mesh, [x, y, z], radius, seats, layer) {
  mesh.cylinder([x, y + 0.68, z], radius, 0.07, M.wood, layer);
  mesh.cylinder([x, y, z], 0.09, 0.7, M.wood, layer, { sides: 12 });
  for (let i = 0; i < seats; i++) {
    const turn = (i / seats) * TAU + 0.4;
    chair(mesh, x + Math.sin(turn) * (radius + 0.3), y, z + Math.cos(turn) * (radius + 0.3), turn, layer);
  }
}

function shelves(mesh, [x, y, z], w, h, layer, random) {
  const [columns, rows] = [Math.round(w / 0.62), Math.round(h / 0.45)];
  mesh.box([x, y, z - 0.14], [w, h, 0.03], M.wood, layer);
  for (let i = 0; i <= columns; i++) mesh.box([x - w / 2 + (i * w) / columns, y, z], [0.035, h, 0.28], M.wood, layer);
  for (let j = 0; j <= rows; j++) mesh.box([x, y + (j * h) / rows, z], [w, 0.035, 0.28], M.wood, layer);
  for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) {
    let at = x - w / 2 + (i * w) / columns + 0.05;
    const end = at + (w / columns) * (0.45 + random() * 0.4);
    while (at < end) {
      const thick = 0.03 + random() * 0.035;
      mesh.box([at + thick / 2, y + (j * h) / rows + 0.035, z + 0.02], [thick * 0.9, 0.2 + random() * 0.13, 0.18], [M.bookA, M.bookB, M.bookC, M.bookD][Math.floor(random() * 4)], layer);
      at += thick;
    }
  }
}

function furniture(mesh, lamps, random) {
  const lamp = (x, y, z, radius, ceiling, layer) => {
    mesh.box([x, y + radius, z], [0.015, ceiling - y - radius, 0.015], M.frame, layer);
    mesh.ball([x, y, z], radius, M.lamp, layer);
    lamps.push([x, y, z, radius * 7]);
  };
  // Lower left: the workshop.
  table(mesh, [-5, 0.1, 0.5], 2.3, 0.95, 4, 1);
  [[-5.4, 0.42], [-5.15, 0.55], [-4.7, 0.45], [-4.45, 0.6]].forEach(([x, z], i) => mesh.box([x, 0.88, z], [0.2, 0.16 + (i % 3) * 0.1, 0.2], M.board, 1, i));
  shelves(mesh, [-6.9, 0.1, -2.6], 2, 2.3, 1, random);
  shelves(mesh, [-4.5, 0.1, -3.4], 1.9, 2.3, 1, random);
  lamp(-5.9, 2.2, -0.4, 0.13, 2.95, 1);
  lamp(-4.4, 2.2, 0.1, 0.13, 2.95, 1);
  // Lower right: a round table under a ring of light.
  roundTable(mesh, [6.1, 0.1, 0.5], 0.85, 6, 1);
  mesh.spin([6.1, 2.35, 0.5], [[0.72, 0], [0.78, 0], [0.78, 0.07], [0.72, 0.07], [0.72, 0]], M.lamp, 1, { sides: 40 });
  [[0.75, 0], [-0.75, 0], [0, 0.75]].forEach(([a, b]) => mesh.box([6.1 + a, 2.4, 0.5 + b], [0.012, 0.55, 0.012], M.frame, 1));
  lamps.push([6.1, 2.3, 0.5, 1.5]);
  shelves(mesh, [4.3, 0.1, -3.2], 1.6, 2.2, 1, random);
  mesh.box([7.6, 0.75, -3.2], [1.7, 1.1, 0.05], M.sage, 1, -0.3);
  // Upper left: the classroom.
  table(mesh, [-5.7, FLOOR + 0.12, -0.2], 1.7, 0.75, 3, 2);
  table(mesh, [-3.5, FLOOR + 0.12, -0.2], 1.7, 0.75, 3, 2);
  mesh.box([-5, 4.35, -3.5], [2.2, 1.15, 0.05], M.frame, 2);
  mesh.box([-5, 4.4, -3.46], [2.1, 1.05, 0.05], M.board, 2);
  lamp(-5.7, 5.6, -0.4, 0.14, 6.25, 2);
  lamp(-3.6, 5.6, -0.4, 0.14, 6.25, 2);
  // Upper right: the library.
  shelves(mesh, [6.6, FLOOR + 0.12, -3.6], 3.2, 2.25, 2, random);
  mesh.box([3.4, 4.3, -3.5], [1.5, 1.15, 0.05], M.sage, 2, 0.25);
  roundTable(mesh, [5, FLOOR + 0.12, 0], 0.62, 3, 2);
  [[6.8, 0.6], [7.4, -0.3], [3.5, 0.7]].forEach(([x, z]) => mesh.cylinder([x, FLOOR + 0.12, z], 0.36, 0.42, M.sage, 2));
  lamp(4.4, 5.45, 0.2, 0.18, 6.25, 2);
  lamp(5.4, 5.2, 0, 0.18, 6.25, 2);
  // Behind the steps, and cushions on them.
  roundTable(mesh, [0.2, 0.95, -4.2], 0.55, 4, 1);
  lamp(0.2, 2.35, -4.2, 0.15, 2.95, 1);
  [[-1.5, 0.4, -0.9], [2.1, 0.2, -0.1], [-0.5, 0.2, 0.3], [1.6, 0.6, -1.9]].forEach(([x, y, z]) => mesh.cylinder([x, y, z], 0.27, 0.17, M.sage, 1));
}

// Plants. Leaves are kept apart from the mesh, because each one is drawn as a copy.
function garden(mesh, leaves, random) {
  const spread = (n = 1) => (random() - 0.5) * 2 * n;
  const leaf = (place, direction, size, type, layer) => leaves.push({ place, direction, roll: random() * TAU, size, type, tint: random(), layer });
  const cluster = ([x, y, z], [rx, ry, rz], count, size, layer) => {
    for (let i = 0; i < count; i++) {
      const up = Math.acos(1 - 2 * random());
      const turn = random() * TAU;
      const n = [Math.sin(up) * Math.cos(turn), Math.cos(up), Math.sin(up) * Math.sin(turn)];
      const r = 0.55 + 0.45 * Math.sqrt(random());
      leaf([x + n[0] * rx * r, y + n[1] * ry * r, z + n[2] * rz * r], [n[0] + spread(0.6), n[1] * 0.6 + 0.35 + spread(0.5), n[2] + spread(0.6)], size * (0.7 + random() * 0.6), 0, layer);
    }
  };
  const bush = (x, y, z, r, layer) => cluster([x, y + r * 0.45, z], [r, r * 0.7, r], Math.round(150 * r + 40), 0.15, layer);
  const fern = (x, y, z, r, layer) => {
    for (let i = 0; i < 26; i++) {
      const turn = random() * TAU;
      leaf([x + Math.cos(turn) * 0.05, y, z + Math.sin(turn) * 0.05], [Math.cos(turn), 0.55 + random() * 1.3, Math.sin(turn)], r * (0.7 + random() * 0.5), 1, layer);
    }
  };
  const tree = ([x, y, z], height, crown, clusters, layer, lean = [0, 0], leafSize = 0.16) => {
    const top = [x + lean[0], y + height * 0.62, z + lean[1]];
    const trunk = Array.from({ length: 7 }, (_, i) => {
      const t = i / 6;
      return [x + lean[0] * t * t + Math.sin(t * 5) * 0.05 * height * 0.3, y + height * 0.62 * t, z + lean[1] * t * t];
    });
    mesh.pipe(trunk, trunk.map((_, i) => height * (0.026 - 0.0022 * i)), M.bark, layer, 10);
    const branches = Math.min(clusters, 11);
    for (let i = 0; i < clusters; i++) {
      const turn = i * 2.4;
      const high = 0.4 + 0.6 * ((i * 0.618) % 1);
      const out = crown * (0.35 + 0.65 * Math.sqrt(random())) * Math.sqrt(1.15 - high);
      const end = [top[0] + Math.cos(turn) * out, y + height * (0.4 + high * 0.55), top[2] + Math.sin(turn) * out];
      const r = crown * (0.34 + random() * 0.14);
      cluster(end, [r, r * 0.62, r], Math.round(230 * r * r + 60), leafSize, layer);
      if (i >= branches) continue;
      const from = trunk[3 + (i % 4)];
      const bend = [0, 1, 2].map((k) => from[k] + (end[k] - from[k]) * 0.55 + (k === 1 ? -0.1 : spread(0.1)));
      mesh.pipe([from, bend, end], [height * 0.009, height * 0.006, height * 0.0025], M.bark, layer, 5);
    }
  };
  const bed = (x, y, z, rx, rz, layer) => mesh.spin([x, y, z], [[rx, 0], [rx * 0.96, 0.09], [rx * 0.6, 0.17], [0, 0.2]], M.soil, layer, { stretch: rz / rx, sides: 32 });
  const rock = (x, y, z, r) => {
    const a = random() * 9;
    mesh.ball([x, y + r * 0.35, z], r, M.rock, 0, ([nx, ny, nz]) => (0.82 + 0.13 * Math.sin(nx * 3.1 + a) * Math.cos(nz * 2.7 + a) + 0.07 * Math.sin(ny * 6 + nx * 5 + a)) * (ny > 0 ? 0.85 : 1));
  };

  // The tree in the middle, which grows up through the opening in the roof.
  bed(0.5, 0.35, -0.5, 1.15, 0.85, 1);
  tree([0.5, 0.4, -0.6], 9.6, 2.5, 34, 1, [0.1, 0.1], 0.18);
  for (let i = 0; i < 8; i++) (i % 2 ? fern : bush)(0.5 + Math.cos(i * 0.8) * 0.8, 0.5, -0.5 + Math.sin(i * 0.8) * 0.55, 0.42, 1);
  // Beds around the base.
  [[-0.9, 3.9, 1.9, 0.95], [6.9, 3.8, 2.1, 0.95], [-8.4, 3.1, 1.2, 0.8], [-10, -0.4, 0.6, 1.6], [10.7, 0.1, 0.55, 1.4], [3.1, 1.4, 0.7, 0.6]].forEach(([x, z, rx, rz]) => {
    bed(x, 0, z, rx, rz, 0);
    const count = Math.round(rx * rz * 9 + 5);
    for (let i = 0; i < count; i++) {
      const [turn, r] = [random() * TAU, Math.sqrt(random()) * 0.86];
      const [px, pz] = [x + Math.cos(turn) * rx * r, z + Math.sin(turn) * rz * r];
      if (random() < 0.42) fern(px, 0.13, pz, 0.62, 0);
      else bush(px, 0.1, pz, 0.24 + random() * 0.24, 0);
    }
  });
  rock(-0.7, 0.05, 4.1, 0.62); rock(0.35, 0.05, 4.25, 0.33); rock(6.6, 0.05, 4.1, 0.68); rock(7.7, 0.05, 3.9, 0.36); rock(3.2, 0.05, 1.6, 0.3);
  tree([-9.9, 0.1, -0.9], 4.3, 0.95, 9, 0); tree([10.7, 0.1, -0.4], 3.9, 0.85, 8, 0);
  tree([-2.7, 0.1, -6.3], 5.6, 1.3, 11, 0); tree([3.4, 0.1, -6.4], 5.2, 1.3, 11, 0);
  tree([-7.2, 0.1, -5.6], 5, 1.2, 9, 0); tree([8, 0.1, -5.5], 5, 1.2, 9, 0);
  // The terrace on top of the lower floor, with plants spilling over its edge.
  arc(LOWER.left, 0.62 * Math.PI, 1.12 * Math.PI, 0.34, 17).forEach(([x, z]) => {
    bush(x, FLOOR - 0.02, z, 0.36 + random() * 0.16, 1);
    if (random() < 0.7) cluster([x + (x + 5.7) * 0.07, FLOOR - 0.35 - random() * 0.4, z + (z + 0.6) * 0.09], [0.16, 0.5, 0.16], 46, 0.12, 1);
  });
  arc(LOWER.right, 0.36 * Math.PI, 0.62 * Math.PI, 0.26, 7).forEach(([x, z]) => bush(x, FLOOR - 0.02, z, 0.3, 1));
  // The roof garden follows the edge of the roof.
  for (let i = 0; i < 620; i++) {
    const [x, z] = [-9.2 + random() * 19.6, -5 + random() * 8];
    const inside = -roofOutline(x, z);
    if (inside < 0.32 || inside > 0.95 || (Math.abs(x - 0.3) < 3 && z > -2.5)) continue;
    const y = roofTop(x, z) - 0.03;
    bush(x, y, z, 0.24 + random() * 0.18, 3);
    if (z > 0 && x < -4 && random() < 0.35) cluster([x, y - 0.35, z + 0.5], [0.16, 0.42, 0.14], 40, 0.12, 3);
  }
  tree([-6.4, 6.85, -1.9], 2.6, 0.85, 8, 3); tree([-4.6, 6.9, -3.2], 2.9, 0.95, 9, 3); tree([7.6, 6.7, -2.4], 1.7, 0.6, 6, 3);
}

export function furnish(mesh) {
  const random = randomizer(28);
  const [lamps, leaves] = [[], []];
  mesh.spin([0.2, -0.75, -0.7], [[11.6, 0], [11.95, 0.08], [12, 0.3], [12, 0.58], [11.9, 0.71], [11.7, 0.75], ...Array.from({ length: 24 }, (_, i) => [11.7 * (1 - (i + 1) / 24), 0.75])], M.stone, 0, { sides: 180, stretch: 0.62 });
  windows(mesh);
  steps(mesh);
  furniture(mesh, lamps, random);
  garden(mesh, leaves, random);
  return { lamps, leaves };
}
