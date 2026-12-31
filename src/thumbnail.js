// Still pictures of a model, made with the real 3D view. One hidden view draws
// them all, because browsers only allow a few 3D canvases on a page.
import { Renderer } from './renderer.js';
import { openRenderer3D } from './renderer3d-soft.js';
import { Simulation } from './simulation.js';

const SHARPNESS = 2;
const PAUSE = 12; // milliseconds between pictures
let shared = null;

function flatPicture(school, width, height) {
  const holder = document.createElement('div');
  holder.style.cssText = `position:absolute;visibility:hidden;width:${width}px;height:${height}px`;
  const canvas = document.createElement('canvas');
  holder.append(canvas);
  document.body.append(holder);
  const view = new Renderer(canvas, school);
  view.draw(new Simulation({ school }), new Set(), 0, 0);
  holder.remove();
  return canvas.toDataURL();
}

// Draws one picture between frames, so a page full of them can be used right away.
let queue = Promise.resolve();
const pause = () => new Promise((done) => { setTimeout(done, PAUSE); });
export function pictureLater(school, options) {
  const picture = queue.then(pause).then(() => pictureOf(school, options));
  queue = picture.catch(() => {}); // one bad picture doesn't stop the rest
  return picture;
}

// An image that fills in when its picture has been drawn.
export function laterImage(school, name) {
  const image = Object.assign(document.createElement('img'), { alt: `3D model of ${name}`, width: 640, height: 420 });
  pictureLater(school).then((src) => { image.src = src; }, (error) => console.warn(error.message));
  return image;
}

export function pictureOf(school, { width = 640, height = 420, people = false } = {}) {
  try {
    shared ??= openRenderer3D(document.createElement('canvas'), document.createElement('canvas'), school,
      { showNames: false, signs: false, frame: [-0.95, 0.95, -0.93, 0.93] });
    shared.setSchool(school);
    shared.setSize(width, height, SHARPNESS);
    const simulation = new Simulation({ school });
    if (!people) simulation.students = [];
    shared.draw(simulation, new Set(), 0, 0);
    return shared.canvas.toDataURL();
  } catch (error) {
    console.warn(error.message);
    return flatPicture(school, width, height);
  }
}
