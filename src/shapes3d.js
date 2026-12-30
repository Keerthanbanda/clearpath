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

// Spin an outline around the middle, like clay on a wheel.
function spin(outline, sides) {
  const ring = (radius, y, i) => {
    const turn = (i / sides) * Math.PI * 2;
    return [Math.cos(turn) * radius, y, Math.sin(turn) * radius];
  };
  return outline.slice(1).flatMap(([radius, y], step) => {
    const [oldRadius, oldY] = outline[step];
    const slope = Math.hypot(y - oldY, radius - oldRadius) || 1;
    return Array.from({ length: sides }, (_, i) => {
      const turn = ((i + 0.5) / sides) * Math.PI * 2;
      const out = (y - oldY) / slope;
      const normal = [Math.cos(turn) * out, (oldRadius - radius) / slope, Math.sin(turn) * out];
      return face([ring(oldRadius, oldY, i), ring(radius, y, i),
        ring(radius, y, i + 1), ring(oldRadius, oldY, i + 1)], normal);
    }).flat();
  });
}

// A simple person: a rounded body with a round head, one unit tall.
export function personShape(sides = 10) {
  const head = Array.from({ length: 7 }, (_, i) => {
    const turn = (i / 6) * Math.PI;
    return [Math.sin(turn) * 0.145, 0.855 - Math.cos(turn) * 0.145];
  });
  return new Float32Array([
    ...spin([[0.13, 0], [0.2, 0.42], [0.19, 0.6], [0.1, 0.69], [0, 0.71]], sides),
    ...spin(head, sides),
  ]);
}
