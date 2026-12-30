// Works out how much soft light reaches every point, by sending rays from it.
// This is far too slow to do live, so it happens once and is saved in the model.
import { randomizer } from './furnish.mjs';

const LEAF_SIZE = 4;

// A tree of boxes, so each ray only has to test a few triangles.
export class Tracer {
  constructor(corners, materials) {
    const count = corners.length / 9;
    Object.assign(this, { corners, materials, order: Uint32Array.from({ length: count }, (_, i) => i), nodes: [] });
    this.middles = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) this.middles[i * 3 + k] = (corners[i * 9 + k] + corners[i * 9 + 3 + k] + corners[i * 9 + 6 + k]) / 3;
    this.split(0, count);
    this.boxes = new Float32Array(this.nodes.flatMap((n) => n.box));
    this.links = new Int32Array(this.nodes.flatMap((n) => [n.first, n.count, n.right]));
    this.nodes = null;
  }

  split(first, count) {
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    const mid = [...box];
    for (let i = first; i < first + count; i++) {
      const t = this.order[i];
      for (let k = 0; k < 9; k++) {
        const v = this.corners[t * 9 + k];
        if (v < box[k % 3]) box[k % 3] = v;
        if (v > box[3 + (k % 3)]) box[3 + (k % 3)] = v;
      }
      for (let k = 0; k < 3; k++) {
        const v = this.middles[t * 3 + k];
        if (v < mid[k]) mid[k] = v;
        if (v > mid[3 + k]) mid[3 + k] = v;
      }
    }
    const node = { box, first, count, right: -1 };
    const id = this.nodes.push(node) - 1;
    if (count <= LEAF_SIZE) return id;
    const spans = [0, 1, 2].map((k) => mid[3 + k] - mid[k]);
    const axis = spans.indexOf(Math.max(...spans));
    const sorted = this.order.slice(first, first + count).sort((a, b) => this.middles[a * 3 + axis] - this.middles[b * 3 + axis]);
    this.order.set(sorted, first);
    const half = count >> 1;
    node.count = 0;
    this.split(first, half);
    node.right = this.split(first + half, count - half);
    return id;
  }

  // The nearest triangle a ray hits, or -1.
  hit(ox, oy, oz, dx, dy, dz, far, any = false) {
    const { boxes, links, corners, order } = this;
    const [ix, iy, iz] = [1 / dx, 1 / dy, 1 / dz];
    const stack = this.stack ??= new Int32Array(64);
    let top = 1; stack[0] = 0;
    let best = -1; let nearest = far;
    while (top > 0) {
      const node = stack[--top];
      const b = node * 6;
      const [x0, x1] = [(boxes[b] - ox) * ix, (boxes[b + 3] - ox) * ix];
      const [y0, y1] = [(boxes[b + 1] - oy) * iy, (boxes[b + 4] - oy) * iy];
      const [z0, z1] = [(boxes[b + 2] - oz) * iz, (boxes[b + 5] - oz) * iz];
      const enter = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0);
      const leave = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), nearest);
      if (enter > leave) continue;
      const count = links[node * 3 + 1];
      if (count === 0) { stack[top++] = links[node * 3 + 2]; stack[top++] = node + 1; continue; }
      for (let i = links[node * 3]; i < links[node * 3] + count; i++) {
        const c = order[i] * 9;
        const e1x = corners[c + 3] - corners[c], e1y = corners[c + 4] - corners[c + 1], e1z = corners[c + 5] - corners[c + 2];
        const e2x = corners[c + 6] - corners[c], e2y = corners[c + 7] - corners[c + 1], e2z = corners[c + 8] - corners[c + 2];
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-9) continue;
        const inv = 1 / det;
        const tx = ox - corners[c], ty = oy - corners[c + 1], tz = oz - corners[c + 2];
        const u = (tx * px + ty * py + tz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
        const v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (t > 1e-4 && t < nearest) { nearest = t; best = order[i]; if (any) return best; }
      }
    }
    this.distance = nearest;
    return best;
  }
}

// Light at points `from`..`to`: [sky red, green, blue, lamp light] for each.
export function lightPoints({ tracer, places, normals, from, to, colors, sun, lamps, rays, skyColor, seed }) {
  const random = randomizer(seed);
  const result = new Float32Array((to - from) * 4);
  const { corners, materials } = tracer;
  for (let i = from; i < to; i++) {
    const n = [normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]];
    const at = [0, 1, 2].map((k) => places[i * 3 + k] + n[k] * 0.03);
    const helper = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let a = [n[1] * helper[2] - n[2] * helper[1], n[2] * helper[0] - n[0] * helper[2], n[0] * helper[1] - n[1] * helper[0]];
    const l = Math.hypot(...a); a = a.map((v) => v / l);
    const b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
    const sum = [0, 0, 0, 0];
    for (let r = 0; r < rays; r++) {
      const [u, turn] = [(r + random()) / rays, random() * Math.PI * 2];
      const [side, up] = [Math.sqrt(u), Math.sqrt(1 - u)];
      const d = [0, 1, 2].map((k) => a[k] * side * Math.cos(turn) + b[k] * side * Math.sin(turn) + n[k] * up);
      const hit = tracer.hit(...at, ...d, 40);
      if (hit < 0) {
        const bright = d[1] > 0 ? 0.75 + 0.45 * d[1] : 0.62; // the ivory room around the model
        for (let k = 0; k < 3; k++) sum[k] += skyColor[k] * bright;
        continue;
      }
      // Light that bounced: whatever color the ray hit, lit by the sun or the room.
      const color = colors[materials[hit]];
      const spot = at.map((v, k) => v + d[k] * tracer.distance * 0.995);
      const c = hit * 9;
      const e1 = [3, 4, 5].map((k) => corners[c + k] - corners[c + k - 3]);
      const e2 = [6, 7, 8].map((k) => corners[c + k] - corners[c + k - 6]);
      let m = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const ml = Math.hypot(...m) || 1;
      const flip = m[0] * d[0] + m[1] * d[1] + m[2] * d[2] > 0 ? -1 : 1;
      m = m.map((v) => (v / ml) * flip);
      const facingSun = m[0] * sun[0] + m[1] * sun[1] + m[2] * sun[2];
      const lit = facingSun > 0 && tracer.hit(...spot.map((v, k) => v + m[k] * 0.02), ...sun, 40, true) < 0 ? facingSun * 1.7 : 0;
      for (let k = 0; k < 3; k++) sum[k] += color[k] * (lit * [1, 0.93, 0.8][k] + 0.42);
    }
    for (const [x, y, z, power] of lamps) {
      const d = [x - at[0], y - at[1], z - at[2]];
      const far = Math.hypot(...d);
      const facing = (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / far;
      if (facing <= -0.2 || far > 7) continue;
      const lampHit = tracer.hit(...at, ...d.map((v) => v / far), far - 0.3, true);
      if (lampHit < 0) sum[3] += (rays * power * (facing * 0.8 + 0.2)) / (0.6 + far * far);
    }
    result.set(sum.map((v) => v / rays), (i - from) * 4);
  }
  return result;
}
