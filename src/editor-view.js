// Zooming and moving around the drawing. A view is the part of the picture on
// screen: { x, y, scale }, where scale 1 shows all of it.
export const WHOLE = Object.freeze({ x: 0, y: 0, scale: 1 });
const MOST_ZOOM = 6;
const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

function inside({ x, y, scale }, { width, height }) {
  return { scale, x: clamp(x, 0, width - width / scale), y: clamp(y, 0, height - height / scale) };
}

// Zoom so the point under the pointer stays where it is.
export function zoomAt(view, picture, times, point) {
  const scale = clamp(view.scale * times, 1, MOST_ZOOM);
  const keep = view.scale / scale;
  return inside({ scale, x: point.x - (point.x - view.x) * keep, y: point.y - (point.y - view.y) * keep }, picture);
}

export const panBy = (view, picture, dx, dy) => inside({ ...view, x: view.x + dx, y: view.y + dy }, picture);
export const viewBoxOf = ({ x, y, scale }, { width, height }) => `${x} ${y} ${width / scale} ${height / scale}`;
