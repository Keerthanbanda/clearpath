// Dashed lines and names for the exploded view, so you can see where each layer belongs.
import { APART } from './model-layers.js';

const SVG = 'http://www.w3.org/2000/svg';
const NAME_GAP = 18; // pixels; names never sit closer than this
const SHOWN_FROM = 0.55; // how far apart the layers are before the lines appear

// The campus: x, z, then the height a line starts at and the height it ends at. The layers
// move as in miniature-shaders.js: upper floors by 2.5 and roofs by 5.
export const CAMPUS_LEVELS = {
  lines: [[-11.4, -2, 1.98, 4.48], [-11.4, -2, 6.4, 8.9], [-5.5, -2, 1.98, 4.48], [-5.5, -2, 6.4, 8.9], [-6.3, 2, 2.43, 7.43], [3.3, 2.4, 5, 10], [10.9, 1.7, 2.43, 7.43], [4.85, 1.7, 2.43, 7.43]]
    .map(([x, z, from, to]) => [[x, from, z], [x, to, z]]),
  names: [['Roofs', [-11.9, 9.1, -2]], ['Upper floor', [-11.9, 5.4, -2]], ['Ground floor', [-11.9, 1, -2]]],
};

// A practice building has its ground below the floor and its walls above it.
export function schoolLevels({ width, height }, { roof }) {
  const corners = [[0, 0], [width, 0], [width, height], [0, height]];
  const lines = corners.flatMap(([x, y]) => [[[x, y, APART.ground], [x, y, 0]], [[x, y, 0], [x, y, APART.walls]], ...(roof ? [[[x, y, APART.walls + 4], [x, y, APART.roof + 4]]] : [])]);
  return { lines, names: [...(roof ? [['Roof', [0, height, APART.roof + 4]]] : []), ['Walls', [0, height, APART.walls + 2]], ['Floor', [0, height, 0]], ['Ground', [0, height, APART.ground]]] };
}

// `place` puts a point of the model on the page. `apart` goes from 0 to 1.
export function drawLevels(svg, { lines, names }, place, apart) {
  const shown = Math.min(Math.max((apart - SHOWN_FROM) / (1 - SHOWN_FROM), 0), 1);
  svg.style.opacity = shown;
  svg.toggleAttribute('hidden', shown === 0);
  if (shown === 0) return;
  while (svg.childElementCount < lines.length + names.length) svg.append(document.createElementNS(SVG, svg.childElementCount < lines.length ? 'line' : 'text'));
  if (svg.childElementCount > lines.length + names.length) { svg.replaceChildren(); drawLevels(svg, { lines, names }, place, apart); return; }
  lines.forEach((line, i) => {
    const [a, b] = line.map(place);
    Object.entries({ x1: a.x, y1: a.y, x2: b.x, y2: b.y }).forEach(([name, value]) => svg.children[i].setAttribute(name, value.toFixed(1)));
  });
  let lowest = -Infinity; // names go from the top layer down
  names.forEach(([name, at], i) => {
    const node = svg.children[lines.length + i];
    const { x, y: wanted } = place(at);
    const y = Math.max(wanted, lowest + NAME_GAP);
    lowest = y;
    node.setAttribute('x', (x - 14).toFixed(1));
    node.setAttribute('y', y.toFixed(1));
    if (node.textContent !== name) node.textContent = name;
  });
}
