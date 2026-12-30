// The shell of the learning pavilion, described as distances: each function says
// how far a point is from a surface (negative means inside). Shapes described this
// way can melt into each other, which is what gives the walls their soft curves.
const smoothMin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const smoothMax = (a, b, k) => -smoothMin(-a, -b, k);
const cut = (shape, hole, k = 0.16) => smoothMax(shape, -hole, k);

// A stretched circle. A higher `power` makes it squarer.
const oval = (x, y, rx, ry, power = 2) => {
  const k = (Math.abs(x / rx) ** power + Math.abs(y / ry) ** power) ** (1 / power);
  return (k - 1) * Math.min(rx, ry);
};
const between = (y, low, high) => Math.abs(y - (low + high) / 2) - (high - low) / 2;

export const FLOOR = 3.3; // height of the upper floor
export const CEILING = 6.5;
export const LOWER = { left: [-5.7, -0.6, 4.1, 3.7], right: [5.9, -0.8, 4.1, 3.6], back: [0.2, -4, 4.6, 2.1] };
export const UPPER = { left: [-4.9, -1.1, 3.7, 3.2], right: [5.3, -1.2, 4.5, 3.5] };
export const OCULUS = [0.2, -1, 2.7, 1.8];
const WALL = 0.26;
const plan = ([cx, cz, rx, rz], x, z, shrink = 0) => oval(x - cx, z - cz, rx - shrink, rz - shrink, 2.3);

function lower(x, y, z) {
  const outline = smoothMin(smoothMin(plan(LOWER.left, x, z), plan(LOWER.back, x, z), 1.2), plan(LOWER.right, x, z), 1.2);
  let d = smoothMax(outline, between(y, 0, FLOOR), 0.3);
  d = cut(d, Math.max(plan(LOWER.left, x, z, WALL), between(y, 0.1, 2.95)));
  d = cut(d, Math.max(plan(LOWER.right, x, z, WALL), between(y, 0.1, 2.95)));
  d = cut(d, Math.max(plan(LOWER.back, x, z, WALL), between(y, 0.9, 2.95)));
  // Big arched openings: front, back, and toward the courtyard.
  d = cut(d, Math.max(oval(x + 5.4, y - 1.42, 3.15, 1.4, 3), -z - 0.4), 0.3);
  d = cut(d, Math.max(oval(x - 6.1, y - 1.42, 3.05, 1.38, 3), -z - 0.6), 0.3);
  d = cut(d, Math.max(oval(x - 0.2, y - 1.95, 3.5, 1.02, 3), -z - 4.2), 0.25);
  d = cut(d, Math.max(oval(z + 0.1, y - 1.42, 2.1, 1.32, 3), -x - 5.6, x + 1), 0.3);
  d = cut(d, Math.max(oval(z + 0.3, y - 1.42, 2.1, 1.32, 3), x - 5.8, 1 - x), 0.3);
  d = cut(d, Math.max(oval(x + 5.7, y - 1.6, 2.1, 0.95, 3), z + 1), 0.2);
  d = cut(d, Math.max(oval(x - 5.9, y - 1.6, 2.1, 0.95, 3), z + 1), 0.2);
  return d;
}

function upper(x, y, z) {
  let d = smoothMax(plan(UPPER.left, x, z), between(y, FLOOR, CEILING + 0.05), 0.26);
  d = Math.min(d, smoothMax(plan(UPPER.right, x, z), between(y, FLOOR, CEILING + 0.05), 0.26));
  d = cut(d, Math.max(plan(UPPER.left, x, z, WALL), between(y, FLOOR + 0.12, 6.25)));
  d = cut(d, Math.max(plan(UPPER.right, x, z, WALL), between(y, FLOOR + 0.12, 6.25)));
  d = cut(d, Math.max(oval(x + 4.7, y - 4.78, 2.95, 1.32, 2.8), -z - 1), 0.3);
  d = cut(d, Math.max(oval(x - 5.4, y - 4.8, 3.5, 1.32, 2.8), -z - 1), 0.3);
  d = cut(d, Math.max(oval(z + 0.7, y - 4.78, 1.9, 1.28, 2.8), -x - 4.8, x + 0.8), 0.3);
  d = cut(d, Math.max(oval(z + 0.8, y - 4.8, 2.1, 1.28, 2.8), x - 5.2, 0.6 - x), 0.3);
  d = cut(d, Math.max(oval(x + 4.9, y - 4.9, 2, 0.95, 3), z + 1.4), 0.2);
  d = cut(d, Math.max(oval(x - 5.3, y - 4.9, 2.5, 0.95, 3), z + 1.4), 0.2);
  // The curved bridge between the two sides.
  const ring = Math.abs(oval(x - 0.2, z - 0.6, 4.6, 4)) - 0.72;
  const bridge = smoothMax(Math.max(ring, z + 0.7, Math.abs(x - 0.2) - 4.2), between(y, FLOOR - 0.05, FLOOR + 0.16), 0.1);
  return smoothMin(d, bridge, 0.25);
}

// The roof lifts in the middle, like a sheet of paper held up over the tree. The
// front edge lifts most, so the wooden underside shows.
export const roofLift = (x, z) => {
  const middle = Math.exp(-(((x - 0.3) / 3.5) ** 2));
  const front = Math.min(Math.max((z + 4.6) / 6.2, 0), 1);
  return middle * (0.75 + 1.75 * front) + 0.14 * Math.sin(x * 0.55 + 1);
};
const THICK = 0.27;
export const roofTop = (x, z) => CEILING + THICK * 2 + roofLift(x, z);
export const roofOutline = (x, z) => smoothMin(
  smoothMin(plan([-4.9, -1.1, 4.15, 3.6], x, z), plan([0.2, -1.6, 4.4, 3.5], x, z), 2.2),
  plan([5.3, -1.2, 4.95, 3.95], x, z), 2.2);
function roof(x, y, z) {
  const middle = CEILING + THICK + roofLift(x, z);
  const d = smoothMax(roofOutline(x, z), Math.abs(y - middle) * 0.92 - THICK, 0.34);
  return cut(d, plan(OCULUS, x, z), 0.3);
}

export const LAYERS = [
  { layer: 1, distance: lower, box: [[-10.4, -0.1, -6.6], [10.6, 3.6, 3.6]] },
  { layer: 2, distance: upper, box: [[-9.2, 3, -5.2], [10.4, 6.8, 2.9]] },
  { layer: 3, distance: roof, box: [[-9.6, 6.1, -5.7], [10.8, 10.1, 3.3]] },
];

// The direction a surface faces is the direction its distance grows fastest.
export function facing(distance, [x, y, z], e = 0.02) {
  const n = [distance(x + e, y, z) - distance(x - e, y, z), distance(x, y + e, z) - distance(x, y - e, z), distance(x, y, z + e) - distance(x, y, z - e)];
  const length = Math.hypot(...n) || 1;
  return n.map((v) => v / length);
}
