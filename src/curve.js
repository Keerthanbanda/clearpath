// The chart under the map: how many people are safe at each moment.
// The run before stays visible in gray so the two can be compared.
const WIDTH = 600;
const HEIGHT = 100;
const SHORTEST_SECONDS = 60;

const $ = (id) => document.getElementById(id);

export function curvePath(points, longest, people) {
  if (points.length === 0) return '';
  return points.map(({ seconds, safe }, i) =>
    `${i ? 'L' : 'M'}${((seconds / longest) * WIDTH).toFixed(1)} ${(HEIGHT - (safe / people) * HEIGHT).toFixed(1)}`).join('');
}

export class Curve {
  constructor() {
    this.clearAll();
  }

  clearAll() {
    this.points = [];
    this.before = [];
    this.people = 1;
    this.show();
  }

  // Begin a new run. A finished run becomes the one to compare with.
  start(people, keepLast) {
    if (keepLast && this.points.length > 1) this.before = this.points;
    this.points = [{ seconds: 0, safe: 0 }];
    this.people = Math.max(people, 1);
    this.show();
  }

  add(seconds, safe) {
    if (seconds - this.points.at(-1).seconds < 0.5) return;
    this.points = [...this.points, { seconds, safe }];
    this.show();
  }

  show() {
    const longest = Math.max(SHORTEST_SECONDS,
      this.points.at(-1)?.seconds ?? 0, this.before.at(-1)?.seconds ?? 0);
    const line = curvePath(this.points, longest, this.people);
    $('curve-now').setAttribute('d', line);
    $('curve-fill').setAttribute('d', this.points.length > 1
      ? `${line}L${(this.points.at(-1).seconds / longest) * WIDTH} ${HEIGHT}L0 ${HEIGHT}Z` : '');
    $('curve-before').setAttribute('d', curvePath(this.before, longest, this.people));
    $('curve-before-key').hidden = this.before.length === 0;
    $('curve-end').textContent = `${Math.round(longest)} s`;
  }
}
