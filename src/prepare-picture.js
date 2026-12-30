// Gets a picture ready for reading: opened, shrunk and straightened.
import { findTilt } from './clean-picture.js';
import { sizeForClaude } from './image-size.js';

const SMALLEST_PICTURE = 200;
const JPEG_QUALITY = 0.9;
const SMALLEST_TILT = 0.1; // degrees

// Load a picture, shrink it to a size every reader can use, and straighten it.
export async function preparePicture(url) {
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    throw new Error('That file isn’t a picture I can open. Try a JPG or PNG.');
  }
  if (Math.min(image.naturalWidth, image.naturalHeight) < SMALLEST_PICTURE) {
    throw new Error('That picture is too small to read. Try a bigger one.');
  }
  const { width, height } = sizeForClaude(image.naturalWidth, image.naturalHeight);
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const draw = (degrees) => {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#fff'; // see-through pictures would turn black
    context.fillRect(0, 0, width, height);
    context.translate(width / 2, height / 2);
    context.rotate((-degrees * Math.PI) / 180);
    context.drawImage(image, -width / 2, -height / 2, width, height);
  };
  draw(0);
  const tilt = findTilt(context.getImageData(0, 0, width, height));
  if (Math.abs(tilt) >= SMALLEST_TILT) draw(tilt);
  return { width, height, url: canvas.toDataURL('image/jpeg', JPEG_QUALITY) };
}

// An empty sheet of paper, for drawing without a picture.
export function blankPicture({ width, height }) {
  const paper = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#fff"/></svg>`;
  return { width, height, url: `data:image/svg+xml,${encodeURIComponent(paper)}` };
}
