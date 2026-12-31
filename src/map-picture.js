// A still picture of a building's map with nobody in it, sharp enough to print.
import { Renderer } from './renderer.js';

export function mapPicture(school, { width = 640, height = 420, sharpness = 2, alt = '' } = {}) {
  const holder = document.createElement('div');
  holder.style.cssText = `position:absolute;visibility:hidden;width:${width}px;height:${height}px`;
  const canvas = document.createElement('canvas');
  holder.append(canvas);
  document.body.append(holder);
  const view = new Renderer(canvas, school);
  view.forPrint = true;
  view.resize(sharpness);
  view.draw({ students: [], waiting: new Float64Array(school.cells.length), seconds: 0 }, new Set(), 0, 0);
  holder.remove();
  return Object.assign(document.createElement('img'), { src: canvas.toDataURL(), alt, width: canvas.width / sharpness, height: canvas.height / sharpness });
}
