// Trees, bushes, grasses, flowers and rocks. Leaves are kept apart from the mesh,
// because the graphics card draws each one as a copy of the same shape.
import { M, TAU } from './mesh.mjs';

export function randomizer(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LEAF_SIZE = 0.125;

export function gardener(mesh, leaves, random) {
  const spread = (n = 1) => (random() - 0.5) * 2 * n;
  const leaf = (place, direction, size, type, layer) => leaves.push({ place, direction, roll: random() * TAU, size, type, tint: random(), layer });

  const cluster = ([x, y, z], [rx, ry, rz], count, size, layer = 0) => {
    for (let i = 0; i < count; i++) {
      const up = Math.acos(1 - 2 * random());
      const turn = random() * TAU;
      const n = [Math.sin(up) * Math.cos(turn), Math.cos(up), Math.sin(up) * Math.sin(turn)];
      const r = 0.55 + 0.45 * Math.sqrt(random());
      leaf([x + n[0] * rx * r, y + n[1] * ry * r, z + n[2] * rz * r], [n[0] + spread(0.6), n[1] * 0.6 + 0.35 + spread(0.5), n[2] + spread(0.6)], size * (0.7 + random() * 0.6), 0, layer);
    }
  };
  const bush = (x, y, z, r, layer = 0) => cluster([x, y + r * 0.45, z], [r, r * 0.7, r], Math.round(190 * r + 26), 0.095, layer);
  const grass = (x, y, z, r, layer = 0) => {
    for (let i = 0; i < 20; i++) {
      const turn = random() * TAU;
      leaf([x + Math.cos(turn) * 0.04, y, z + Math.sin(turn) * 0.04], [Math.cos(turn), 1 + random() * 2, Math.sin(turn)], r * (0.7 + random() * 0.5), 1, layer);
    }
  };
  // Round white flower heads on a low bush.
  const flowers = (x, y, z, r, layer = 0) => {
    bush(x, y, z, r, layer);
    for (let i = 0; i < 9; i++) {
      const [turn, out] = [i * 2.4, Math.sqrt((i + 0.5) / 9) * r * 0.95];
      mesh.ball([x + Math.cos(turn) * out, y + r * (1.12 - 0.45 * (out / r) ** 2), z + Math.sin(turn) * out], 0.085 + random() * 0.03, M.board, layer, { rows: 6, sides: 8 });
    }
  };
  const tree = ([x, y, z], height, crown, { clusters = 13, layer = 0, size = LEAF_SIZE } = {}) => {
    const lean = [spread(0.12), spread(0.12)];
    const top = [x + lean[0], y + height * 0.6, z + lean[1]];
    const trunk = Array.from({ length: 6 }, (_, i) => {
      const t = i / 5;
      return [x + lean[0] * t * t + Math.sin(t * 5) * 0.012 * height, y + height * 0.6 * t, z + lean[1] * t * t];
    });
    mesh.pipe(trunk, trunk.map((_, i) => height * (0.022 - 0.002 * i)), M.bark, layer, 8);
    for (let i = 0; i < clusters; i++) {
      const turn = i * 2.4;
      const high = 0.36 + 0.64 * ((i * 0.618) % 1);
      const out = crown * (0.35 + 0.65 * Math.sqrt(random())) * Math.sqrt(1.15 - high);
      const end = [top[0] + Math.cos(turn) * out, y + height * (0.38 + high * 0.55), top[2] + Math.sin(turn) * out];
      const r = crown * (0.36 + random() * 0.14);
      cluster(end, [r, r * 0.66, r], Math.round(640 * r * r + 70), size, layer);
      if (i >= 8) continue;
      const from = trunk[2 + (i % 4)];
      const bend = [0, 1, 2].map((k) => from[k] + (end[k] - from[k]) * 0.55 + (k === 1 ? -0.06 : spread(0.05)));
      mesh.pipe([from, bend, end], [height * 0.009, height * 0.006, height * 0.0025], M.bark, layer, 5);
    }
  };
  const rock = (x, z, r) => {
    const a = random() * 9;
    mesh.ball([x, r * 0.3, z], r, M.rock, 0, { wobble: ([nx, ny, nz]) => (0.82 + 0.13 * Math.sin(nx * 3.1 + a) * Math.cos(nz * 2.7 + a) + 0.07 * Math.sin(ny * 6 + nx * 5 + a)) * (ny > 0 ? 0.8 : 1) });
  };
  // A planted bed: soil, then a mix of bushes, grasses and flowers.
  const bed = (x, z, rx, rz, { full = 9, flowering = 0.14 } = {}) => {
    mesh.spin([x, 0, z], [[rx, 0], [rx * 0.96, 0.05], [rx * 0.6, 0.09], [0, 0.1]], M.soil, 0, { stretch: rz / rx, sides: 32 });
    const count = Math.round(rx * rz * full * 1.6 + 5);
    for (let i = 0; i < count; i++) {
      const [turn, r] = [random() * TAU, Math.sqrt(random()) * 0.86];
      const [px, pz] = [x + Math.cos(turn) * rx * r, z + Math.sin(turn) * rz * r];
      const pick = random();
      if (pick < flowering) flowers(px, 0.05, pz, 0.24 + random() * 0.08);
      else if (pick < 0.45) grass(px, 0.05, pz, 0.42);
      else bush(px, 0.05, pz, 0.15 + random() * 0.16);
    }
  };
  return { cluster, bush, grass, flowers, tree, rock, bed };
}
