// A light line drawing of a building, from the same angle as its 3D picture. It's there at
// once, so a card is never empty while the picture is being drawn or downloaded.
const TURN = -0.46; // the same view as Renderer3D
const TILT = 0.88;
const MARGIN = 0.09; // of the picture, on each side
const INK = '#8a978c';
const PAPER = '#fbf7ee';
const EXIT = '#a4731a';

function flatten([x, y]) {
  const [sin, cos] = [Math.sin(TURN), Math.cos(TURN)];
  return [x * cos - y * sin, (x * sin + y * cos) * Math.sin(TILT)];
}

const corners = ({ x, y, w, h }) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(flatten);

export function sketchOf(school, { width = 640, height = 420 } = {}) {
  const outside = corners({ x: 0, y: 0, w: school.width, h: school.height });
  const [xs, ys] = [outside.map(([x]) => x), outside.map(([, y]) => y)];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [wide, high] = [Math.max(...xs) - left, Math.max(...ys) - top];
  const scale = Math.min(width * (1 - MARGIN * 2) / wide, height * (1 - MARGIN * 2) / high);
  const place = ([x, y]) => [(x - left - wide / 2) * scale + width / 2, (y - top - high / 2) * scale + height / 2].map((n) => n.toFixed(1)).join(' ');
  const shape = (box) => `M${corners(box).map(place).join('L')}Z`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`
    + `<g fill="none" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"><path fill="${PAPER}" fill-opacity=".7" d="${shape({ x: 0, y: 0, w: school.width, h: school.height })}"/>`
    + `<path d="${school.rooms.map(shape).join('')}"/><path stroke="${EXIT}" stroke-width="5" d="${school.exits.map(shape).join('')}"/></g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
