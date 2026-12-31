// Saves a picture of a model, with a caption that says what it is and what it isn't.
import { downloadBlob } from './download.js';

export const PICTURE = { width: 1600, height: 1000, ratio: 2 };
const CAPTION = 96; // page pixels
const [IVORY, WHITE, SAND, FOREST, MUTED] = ['#efe4d5', '#fbf5ec', '#d9c6a5', '#123728', '#4b5c50'];
export const PICTURE_NOTE = 'A made-up building from ClearPath, for learning. Not a construction drawing or a safety plan.';

export function fileNameOf(name) {
  const words = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^(clearpath)?-+|-+$/g, '');
  return `clearpath-${words || 'model'}.png`;
}

// `layers` are canvases of the same shape, drawn on top of each other.
export function captioned(layers, { name, facts, dark = false }) {
  const { width, height, ratio } = PICTURE;
  const canvas = Object.assign(document.createElement('canvas'), { width: width * ratio, height: (height + CAPTION) * ratio });
  const c = canvas.getContext('2d');
  c.scale(ratio, ratio);
  const room = c.createRadialGradient(width * 0.5, height * 0.4, 0, width * 0.5, height * 0.5, width * 0.7);
  (dark ? ['#1f4434', '#0c2118'] : [WHITE, IVORY]).forEach((color, i) => room.addColorStop(i, color));
  c.fillStyle = room;
  c.fillRect(0, 0, width, height);
  layers.forEach((layer) => c.drawImage(layer, 0, 0, width, height));
  c.fillStyle = WHITE;
  c.fillRect(0, height, width, CAPTION);
  c.fillStyle = SAND;
  c.fillRect(0, height, width, 1);
  c.textBaseline = 'middle';
  c.fillStyle = FOREST;
  c.font = '400 32px "DM Serif Display", Georgia, serif';
  c.fillText(name, 40, height + CAPTION / 2);
  c.fillStyle = MUTED;
  c.font = '500 19px Figtree, "Avenir Next", sans-serif';
  c.textAlign = 'right';
  c.fillText(facts, width - 40, height + CAPTION / 2 - 14);
  c.fillText(PICTURE_NOTE, width - 40, height + CAPTION / 2 + 14);
  return canvas;
}

export async function savePicture(canvas, name) {
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/png'); });
  if (!blob) throw new Error('This browser couldn’t make the picture.');
  downloadBlob(fileNameOf(name), blob);
}

// A smaller copy, light enough to keep many of in the browser.
const SMALL = 1200; // pixels wide
export async function smallCopy(canvas) {
  const copy = new OffscreenCanvas(SMALL, Math.round((SMALL * canvas.height) / canvas.width));
  copy.getContext('2d').drawImage(canvas, 0, 0, copy.width, copy.height);
  return copy.convertToBlob({ type: 'image/webp', quality: 0.86 });
}
