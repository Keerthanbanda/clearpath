// A chart of people getting out over time. Point at it, or use the arrow keys,
// to read the value at any moment.
import { curvePath } from './curve.js';
import { element, formatTime } from './format.js';

const [WIDTH, HEIGHT] = [600, 100]; // the same drawing units curvePath uses
const SVG = 'http://www.w3.org/2000/svg';

const valueAt = (points, seconds) => points.findLast((p) => p.seconds <= seconds)?.safe ?? 0;

// `lines` are { name, points: [{ seconds, safe }], people }.
export function lineChart(lines) {
  const box = element('figure', '', 'line-chart');
  const longest = Math.max(...lines.map(({ points }) => points.at(-1).seconds));
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${WIDTH} ${HEIGHT}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.append(...lines.map(({ points, people }, i) => {
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', curvePath(points, longest, people));
    path.setAttribute('class', `line line-${i}`);
    return path;
  }));

  const plot = element('div', '', 'plot');
  const marker = element('i', '', 'marker');
  const slider = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: Math.ceil(longest), step: 1 });
  slider.setAttribute('aria-label', 'Moment in the drill');
  plot.append(svg, marker, slider);

  const reading = element('p', '', 'reading');
  const show = () => {
    const seconds = Number(slider.value);
    marker.style.left = `${(seconds / Math.ceil(longest)) * 100}%`;
    reading.replaceChildren(element('b', formatTime(seconds)), ...lines.map(({ name, points, people }, i) =>
      element('span', `${name ? `${name}: ` : ''}${valueAt(points, seconds)} of ${people} out`, `key key-${i}`)));
    slider.setAttribute('aria-valuetext', reading.textContent);
  };
  slider.value = Math.round(longest / 2);
  slider.addEventListener('input', show);
  plot.addEventListener('pointermove', (e) => {
    const area = plot.getBoundingClientRect();
    slider.value = ((e.clientX - area.left) / area.width) * longest;
    show();
  });
  const axis = element('p', '', 'axis label');
  axis.append(element('span', '0:00'), element('span', formatTime(longest)));
  box.append(reading, plot, axis);
  show();
  return box;
}
