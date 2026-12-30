// Triangle shapes for the 3D view. Each corner is a position and a direction
// (which way the surface faces), so light can fall on it.
function face(corners, normal) {
  return [0, 1, 2, 0, 2, 3].flatMap((i) => [...corners[i], ...normal]);
}

// A box one unit wide, tall and deep, standing on the floor.
export function boxShape() {
  const [a, b] = [-0.5, 0.5];
  return new Float32Array([
    ...face([[a, 1, a], [a, 1, b], [b, 1, b], [b, 1, a]], [0, 1, 0]),
    ...face([[a, 0, b], [b, 0, b], [b, 1, b], [a, 1, b]], [0, 0, 1]),
    ...face([[b, 0, a], [a, 0, a], [a, 1, a], [b, 1, a]], [0, 0, -1]),
    ...face([[b, 0, b], [b, 0, a], [b, 1, a], [b, 1, b]], [1, 0, 0]),
    ...face([[a, 0, a], [a, 0, b], [a, 1, b], [a, 1, a]], [-1, 0, 0]),
  ]);
}

// Which way each point of an outline faces: halfway between the lines it joins.
function outlineNormals(outline) {
  const lines = outline.slice(1).map(([radius, y], i) => {
    const [fromRadius, fromY] = outline[i];
    const length = Math.hypot(y - fromY, radius - fromRadius) || 1;
    return [(y - fromY) / length, (fromRadius - radius) / length];
  });
  return outline.map((_, i) => {
    const near = [lines[i - 1], lines[i]].filter(Boolean);
    return [0, 1].map((k) => near.reduce((sum, line) => sum + line[k], 0) / near.length);
  });
}

// Spin an outline around the middle, like clay on a wheel.
function spin(outline, sides) {
  const normals = outlineNormals(outline);
  const corner = (point, side) => {
    const turn = (side / sides) * Math.PI * 2;
    const [radius, y] = outline[point];
    const [out, up] = normals[point];
    return [Math.cos(turn) * radius, y, Math.sin(turn) * radius, Math.cos(turn) * out, up, Math.sin(turn) * out];
  };
  return outline.slice(1).flatMap((_, i) => Array.from({ length: sides }, (__, side) => {
    const [a, b, c, d] = [corner(i, side), corner(i + 1, side), corner(i + 1, side + 1), corner(i, side + 1)];
    return [...a, ...b, ...c, ...a, ...c, ...d];
  }).flat());
}

// A simple person: a rounded body with a round head, one unit tall.
export function personShape(sides = 14) {
  const head = Array.from({ length: 7 }, (_, i) => {
    const turn = (i / 6) * Math.PI;
    return [Math.sin(turn) * 0.145, 0.855 - Math.cos(turn) * 0.145];
  });
  return new Float32Array([
    ...spin([[0.13, 0], [0.2, 0.42], [0.19, 0.6], [0.1, 0.69], [0, 0.71]], sides),
    ...spin(head, sides),
  ]);
}
