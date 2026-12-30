// Builds models/pavilion.bin.gz. Run: node tools/pavilion/build.mjs [size] [rays]
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { gzipSync } from 'node:zlib';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { M, furnish, randomizer } from './furnish.mjs';
import { Tracer, lightPoints } from './light.mjs';
import { Mesh } from './mesh.mjs';
import { LAYERS } from './shape.mjs';
import { surfaceOf } from './surface.mjs';

const UNIT = 1500; // saved positions are whole numbers of 1/1500 meter
const LAMP_FULL = 2;
const SKY_FULL = 1.6;
const COLORS = [[0.93, 0.88, 0.8], [0.76, 0.6, 0.42], [0.66, 0.46, 0.28], [0.07, 0.18, 0.12], [0.6, 0.72, 0.62], [0.2, 0.26, 0.1], [0.55, 0.5, 0.45], [1, 0.85, 0.6],
  [0.3, 0.42, 0.33], [0.4, 0.5, 0.4], [0.95, 0.93, 0.88], [0.3, 0.2, 0.13], [0.88, 0.81, 0.72], [0.8, 0.7, 0.55], [0.6, 0.4, 0.25], [0.85, 0.82, 0.75], [0.28, 0.4, 0.1]];
const LEAF = 16;
const SUN = (() => { const v = [-0.55, 0.95, 0.62]; const l = Math.hypot(...v); return v.map((n) => n / l); })();

if (!isMainThread) {
  const tracer = new Tracer(workerData.corners, workerData.materials);
  parentPort.postMessage(lightPoints({ ...workerData, tracer, colors: COLORS, sun: SUN, skyColor: [1, 0.965, 0.9] }));
} else {
  const [size, rays] = [Number(process.argv[2] ?? 0.09), Number(process.argv[3] ?? 64)];
  const mesh = new Mesh();
  LAYERS.forEach((part) => {
    const { points, normals, triangles } = surfaceOf(part, size);
    const start = mesh.places.length;
    points.forEach((p, i) => {
      const under = part.layer === 3 && normals[i][1] < -0.55;
      const floor = part.layer < 3 && normals[i][1] > 0.8 && !(part.layer === 1 && (p[1] > 1.2 || Math.abs(p[0] - 0.2) < 2.6));
      mesh.point(p, normals[i], under ? M.wood : floor ? M.floor : M.shell, part.layer);
    });
    triangles.forEach((t) => mesh.triangles.push(t + start));
  });
  const shellCount = mesh.triangles.length; // the walls and roof come first
  const { lamps, leaves: grown } = furnish(mesh);
  // Mixed up, so drawing only the first half still gives whole plants.
  const shuffle = randomizer(5);
  const leaves = grown.map((leaf) => [shuffle(), leaf]).sort(([a], [b]) => a - b).map(([, leaf]) => leaf);
  const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((n) => n / l); };

  // For the light, each leaf is one triangle. Glass and lamps let light through.
  const solid = [];
  const solidMaterials = [];
  for (let t = 0; t < mesh.triangles.length; t += 3) {
    const ids = mesh.triangles.slice(t, t + 3);
    const material = mesh.materials[ids[0]];
    if (material === M.glass || material === M.lamp) continue;
    ids.forEach((id) => solid.push(...mesh.places[id]));
    solidMaterials.push(material);
  }
  leaves.forEach((leaf) => {
    const d = unit(leaf.direction);
    const side = unit([d[2] + Math.cos(leaf.roll) * 0.4, Math.sin(leaf.roll) * 0.4, -d[0]]);
    const w = leaf.size * (leaf.type ? 0.08 : 0.3);
    solid.push(...leaf.place.map((v, k) => v - side[k] * w), ...leaf.place.map((v, k) => v + side[k] * w), ...leaf.place.map((v, k) => v + d[k] * leaf.size));
    solidMaterials.push(LEAF);
  });
  const total = mesh.places.length + leaves.length;
  const places = new Float32Array([...mesh.places, ...leaves.map((l) => l.place.map((v, k) => v + unit(l.direction)[k] * l.size * 0.5))].flat());
  const normals = new Float32Array([...mesh.normals, ...leaves.map((l) => unit([l.direction[0], Math.abs(l.direction[1]) + 0.3, l.direction[2]]))].flat());
  console.log(`${mesh.places.length} points, ${mesh.triangles.length / 3} triangles, ${leaves.length} leaves`);

  const threads = Math.max(availableParallelism() - 2, 1);
  const shared = { corners: new Float32Array(solid), materials: new Uint8Array(solidMaterials), places, normals, lamps, rays };
  const parts = await Promise.all(Array.from({ length: threads }, (_, i) => new Promise((resolve, reject) => {
    const [from, to] = [i, i + 1].map((n) => Math.floor((n * total) / threads));
    new Worker(new URL(import.meta.url), { workerData: { ...shared, from, to, seed: i + 1 } })
      .on('message', (light) => resolve({ from, light })).on('error', reject);
  })));
  const light = new Float32Array(total * 4);
  parts.forEach(({ from, light: some }) => light.set(some, from * 4));

  const byte = (v, full) => Math.round(Math.min(Math.max(v / full, 0), 1) * 255);
  const lightBytes = (i) => [byte(light[i * 4], SKY_FULL), byte(light[i * 4 + 1], SKY_FULL), byte(light[i * 4 + 2], SKY_FULL), byte(light[i * 4 + 3], LAMP_FULL)];
  // Drawn in this order: things inside, then the shell, then glass over everything.
  const isGlass = (t) => mesh.materials[mesh.triangles[t]] === M.glass;
  const starts = Array.from({ length: mesh.triangles.length / 3 }, (_, i) => i * 3);
  const things = starts.filter((t) => t >= shellCount && !isGlass(t));
  const ordered = [...things, ...starts.filter((t) => t < shellCount), ...starts.filter(isGlass)];
  const [HEADER, POINT] = [20, 16];
  const file = new DataView(new ArrayBuffer(HEADER + mesh.places.length * POINT + ordered.length * 12 + leaves.length * POINT));
  [mesh.places.length, things.length * 3, shellCount, (ordered.length - things.length) * 3 - shellCount, leaves.length].forEach((n, i) => file.setUint32(i * 4, n, true));
  let at = HEADER;
  mesh.places.forEach((p, i) => {
    p.forEach((v, k) => file.setInt16(at + k * 2, Math.round(v * UNIT), true));
    file.setUint8(at + 6, mesh.materials[i]);
    file.setUint8(at + 7, mesh.layers[i]);
    mesh.normals[i].forEach((v, k) => file.setInt8(at + 8 + k, Math.round(v * 127)));
    lightBytes(i).forEach((v, k) => file.setUint8(at + 12 + k, v));
    at += POINT;
  });
  ordered.forEach((t) => { for (let k = 0; k < 3; k++) { file.setUint32(at, mesh.triangles[t + k], true); at += 4; } });
  leaves.forEach((leaf, i) => {
    leaf.place.forEach((v, k) => file.setInt16(at + k * 2, Math.round(v * UNIT), true));
    file.setUint8(at + 6, Math.min(Math.round(leaf.size * 255), 255));
    file.setUint8(at + 7, leaf.layer + leaf.type * 16);
    unit(leaf.direction).forEach((v, k) => file.setInt8(at + 8 + k, Math.round(v * 127)));
    file.setUint8(at + 11, Math.round((leaf.roll / (Math.PI * 2)) * 255));
    const [r, g, , lamp] = lightBytes(mesh.places.length + i);
    [r, g, Math.round(leaf.tint * 255), lamp].forEach((v, k) => file.setUint8(at + 12 + k, v));
    at += POINT;
  });
  const packed = gzipSync(new Uint8Array(file.buffer), { level: 9 });
  writeFileSync(new URL('../../models/pavilion.bin.gz', import.meta.url), packed);
  console.log(`models/pavilion.bin.gz: ${(packed.length / 1e6).toFixed(1)} MB`);
}
