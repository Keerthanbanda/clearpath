// Collects triangles, and knows how to make the simple shapes furniture needs.
const TAU = Math.PI * 2;
const sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((n) => n / l); };

export class Mesh {
  constructor() {
    Object.assign(this, { places: [], normals: [], materials: [], layers: [], triangles: [] });
  }

  point(place, normal, material, layer) {
    this.places.push(place);
    this.normals.push(normal);
    this.materials.push(material);
    this.layers.push(layer);
    return this.places.length - 1;
  }

  quad(corners, normal, material, layer) {
    const [a, b, c, d] = corners.map((p) => this.point(p, normal, material, layer));
    this.triangles.push(a, b, c, a, c, d);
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

  ball([x, y, z], radius, material, layer, wobble = () => 1) {
    const [rows, sides] = [14, 20];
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

  // A standing sheet that follows a curve, such as a window.
  sheet(path, low, high, material, layer) {
    for (let i = 0; i + 1 < path.length; i++) {
      const [[x0, z0], [x1, z1]] = [path[i], path[i + 1]];
      this.quad([[x0, low, z0], [x1, low, z1], [x1, high, z1], [x0, high, z0]], unit([z1 - z0, 0, x0 - x1]), material, layer);
    }
  }
}
