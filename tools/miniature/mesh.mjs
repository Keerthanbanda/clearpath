// Collects triangles, and knows how to make the simple shapes a building needs.
export const M = { shell: 0, floor: 1, wood: 2, frame: 3, glass: 4, soil: 5, rock: 6, lamp: 7, bookA: 8, sage: 9, board: 10, bark: 11, stone: 12, bookB: 13, bookC: 14, bookD: 15,
  metal: 16, lawn: 17, slats: 18, paving: 19 };
// Which part of the campus a triangle belongs to, so each can be shown or hidden.
export const PART = { building: 0, furniture: 1, garden: 2, inside: 3, people: 4 };
export const TAU = Math.PI * 2;
const sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const CELL = 0.36; // light is saved at corners, so big faces are cut into tiles this size
export const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((n) => n / l); };

export class Mesh {
  constructor() {
    Object.assign(this, { places: [], normals: [], materials: [], layers: [], parts: [], triangles: [], part: PART.building });
  }

  // Everything made inside `make` belongs to this part.
  as(part, make) {
    const before = this.part;
    this.part = part;
    make();
    this.part = before;
  }

  point(place, normal, material, layer) {
    this.places.push(place);
    this.normals.push(normal);
    this.materials.push(material);
    this.layers.push(layer);
    this.parts.push(this.part);
    return this.places.length - 1;
  }

  quad(corners, normal, material, layer) {
    const [a, b, c, d] = corners;
    const long = (p, q) => Math.hypot(...sub(p, q));
    const pieces = (n) => (n < CELL * 1.6 ? 1 : Math.ceil(n / CELL));
    const [across, up] = [pieces(Math.max(long(a, b), long(d, c))), pieces(Math.max(long(b, c), long(a, d)))];
    const start = this.places.length;
    for (let j = 0; j <= up; j++) for (let i = 0; i <= across; i++) {
      const [u, v] = [i / across, j / up];
      this.point(a.map((_, k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v), normal, material, layer);
    }
    for (let j = 0; j < up; j++) for (let i = 0; i < across; i++) {
      const at = start + j * (across + 1) + i;
      this.triangles.push(at, at + 1, at + across + 2, at, at + across + 2, at + across + 1);
    }
  }

  // A box standing at [x, y, z], turned around the up direction.
  box([x, y, z], [w, h, d], material, layer, turn = 0) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const at = (a, b, e) => [x + a * w / 2 * c + e * d / 2 * s, y + b * h, z - a * w / 2 * s + e * d / 2 * c];
    const n = (a, b, e) => [a * c + e * s, b, -a * s + e * c];
    this.quad([at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), at(-1, 1, -1)], n(0, 1, 0), material, layer);
    this.quad([at(-1, 0, 1), at(1, 0, 1), at(1, 1, 1), at(-1, 1, 1)], n(0, 0, 1), material, layer);
    this.quad([at(1, 0, -1), at(-1, 0, -1), at(-1, 1, -1), at(1, 1, -1)], n(0, 0, -1), material, layer);
    this.quad([at(1, 0, 1), at(1, 0, -1), at(1, 1, -1), at(1, 1, 1)], n(1, 0, 0), material, layer);
    this.quad([at(-1, 0, -1), at(-1, 0, 1), at(-1, 1, 1), at(-1, 1, -1)], n(-1, 0, 0), material, layer);
    this.quad([at(-1, 0, -1), at(1, 0, -1), at(1, 0, 1), at(-1, 0, 1)], n(0, -1, 0), material, layer);
  }

  // Spin an outline of [radius, height] points around the middle.
  spin([x, y, z], outline, material, layer, { sides = 28, stretch = 1 } = {}) {
    for (let i = 0; i + 1 < outline.length; i++) {
      const [[r0, y0], [r1, y1]] = [outline[i], outline[i + 1]];
      const slope = unit([y1 - y0, r0 - r1]);
      const ring = [[r0, y0], [r1, y1]].map(([r, up]) => Array.from({ length: sides + 1 }, (_, s) => {
        const turn = (s / sides) * TAU;
        const normal = unit([Math.cos(turn) * slope[0], slope[1], Math.sin(turn) * slope[0] / stretch]);
        return this.point([x + Math.cos(turn) * r, y + up, z + Math.sin(turn) * r * stretch], normal, material, layer);
      }));
      for (let s = 0; s < sides; s++) {
        this.triangles.push(ring[0][s], ring[1][s], ring[1][s + 1], ring[0][s], ring[1][s + 1], ring[0][s + 1]);
      }
    }
  }

  cylinder(place, radius, height, material, layer, options) {
    const soft = Math.min(radius, height) * 0.12;
    this.spin(place, [[radius - soft, 0], [radius, soft], [radius, height - soft], [radius - soft, height], [0, height]], material, layer, options);
  }

  ball([x, y, z], radius, material, layer, { wobble = () => 1, rows = 12, sides = 16 } = {}) {
    const start = this.places.length;
    for (let i = 0; i <= rows; i++) for (let s = 0; s <= sides; s++) {
      const [up, turn] = [(i / rows) * Math.PI, (s / sides) * TAU];
      const n = [Math.sin(up) * Math.cos(turn), Math.cos(up), Math.sin(up) * Math.sin(turn)];
      const r = radius * wobble(n);
      this.point([x + n[0] * r, y + n[1] * r, z + n[2] * r], n, material, layer);
    }
    const w = sides + 1;
    for (let i = 0; i < rows; i++) for (let s = 0; s < sides; s++) {
      const a = start + i * w + s;
      this.triangles.push(a, a + 1, a + w + 1, a, a + w + 1, a + w);
    }
  }

  // A bent pipe through a list of points, such as a branch.
  pipe(path, radii, material, layer, sides = 8) {
    const start = this.places.length;
    path.forEach((p, i) => {
      const along = unit(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]));
      const side = unit(cross(along, Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
      const other = cross(along, side);
      for (let s = 0; s <= sides; s++) {
        const turn = (s / sides) * TAU;
        const n = side.map((v, k) => v * Math.cos(turn) + other[k] * Math.sin(turn));
        this.point(p.map((v, k) => v + n[k] * radii[i]), n, material, layer);
      }
    });
    const w = sides + 1;
    for (let i = 0; i + 1 < path.length; i++) for (let s = 0; s < sides; s++) {
      const a = start + i * w + s;
      this.triangles.push(a, a + 1, a + w + 1, a, a + w + 1, a + w);
    }
  }

  // A standing sheet that follows a path, such as a window.
  sheet(path, low, high, material, layer) {
    for (let i = 0; i + 1 < path.length; i++) {
      const [[x0, z0], [x1, z1]] = [path[i], path[i + 1]];
      this.quad([[x0, low, z0], [x1, low, z1], [x1, high, z1], [x0, high, z0]], unit([z0 - z1, 0, x1 - x0]), material, layer);
    }
  }

  // A slab whose top follows four corner heights, such as a sloping roof.
  slab(corners, thick, { top, under, edge, layer }) {
    const lower = corners.map(([x, y, z]) => [x, y - thick, z]);
    const up = unit(cross(sub(corners[3], corners[0]), sub(corners[1], corners[0])));
    const facingUp = up[1] < 0 ? up.map((v) => -v) : up;
    this.quad(corners, facingUp, top, layer);
    this.quad(lower, facingUp.map((v) => -v), under, layer);
    corners.forEach((a, i) => {
      const j = (i + 1) % 4;
      const b = corners[j];
      const middle = corners.reduce((sum, p) => sum.map((v, k) => v + p[k] / 4), [0, 0, 0]);
      let n = unit([b[2] - a[2], 0, a[0] - b[0]]);
      if (n[0] * (a[0] - middle[0]) + n[2] * (a[2] - middle[2]) < 0) n = n.map((v) => -v);
      this.quad([lower[i], lower[j], b, a], n, edge, layer);
    });
  }

  // A flat shape with a rounded outline, given as points around its edge.
  plate(outline, y, material, layer, rings = 1) {
    const middle = outline.reduce((sum, p) => [sum[0] + p[0] / outline.length, sum[1] + p[1] / outline.length], [0, 0]);
    const start = this.places.length;
    for (let r = 0; r <= rings; r++) outline.forEach(([x, z]) => {
      const k = 1 - r / rings;
      this.point([middle[0] + (x - middle[0]) * k, y, middle[1] + (z - middle[1]) * k], [0, 1, 0], material, layer);
    });
    const n = outline.length;
    for (let r = 0; r < rings; r++) for (let i = 0; i < n; i++) {
      const [a, b] = [start + r * n + i, start + r * n + ((i + 1) % n)];
      this.triangles.push(a, b, b + n, a, b + n, a + n);
    }
  }

  // The upright side of a rounded outline.
  skirt(outline, low, high, material, layer) {
    const n = outline.length;
    const normals = outline.map((_, i) => {
      const [a, b] = [outline[(i + n - 1) % n], outline[(i + 1) % n]];
      return unit([b[1] - a[1], 0, a[0] - b[0]]);
    });
    outline.forEach((a, i) => {
      const j = (i + 1) % n;
      const b = outline[j];
      const ids = [[a, low, i], [b, low, j], [b, high, j], [a, high, i]].map(([p, y, k]) => this.point([p[0], y, p[1]], normals[k], material, layer));
      this.triangles.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
    });
  }
}
