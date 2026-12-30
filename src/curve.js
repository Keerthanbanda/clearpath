// Turns "how many people are out at each moment" into a line for an SVG chart.
const WIDTH = 600;
const HEIGHT = 100;

export function curvePath(points, longest, people) {
  if (points.length === 0) return '';
  return points.map(({ seconds, safe }, i) =>
    `${i ? 'L' : 'M'}${((seconds / longest) * WIDTH).toFixed(1)} ${(HEIGHT - (safe / people) * HEIGHT).toFixed(1)}`).join('');
}
